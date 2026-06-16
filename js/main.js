import * as THREE from 'three';
import { VELOCIDADE_MOV, COOLDOWN_MOV, CAM_OFFSET_Y, CAM_OFFSET_Z, TAMANHO_CELULA } from './config.js';
import { G } from './estado.js';
import {
    scene, renderer, composer, renderPass, fxaaPass, bloomPass,
    camaraPerspetiva, camaraOrtografica, camaraCinematica,
    luzNeonRoxo, luzNeonCiano, luzDirecional, camAlvo,
} from './renderer.js';
import { gerarMapa, criarChao, atualizarChunks } from './mapa.js';
import { criarJogador, criarJogador2, moverJogador, moverJogador2, animarJogador, animarJogador2 } from './jogador.js';
import { animarPortal } from './portal.js';
import { moverInimigo, atualizarBoss, atualizarFlashInimigos, atualizarArmaduraBlinados } from './inimigos.js';
import { colocarBomba, colocarBombaP2, explodirBomba, explodirBombaP2, atualizarParticulasExplosao, atualizarGhostBomba, detonarRC, detonarRCP2, atualizarPowerUps, verificarPowerUps } from './bombas.js';
import { atualizarParticulas } from './temas.js';
import { atualizarHUD, atualizarBossHPBar, toggleCamara, toggleLuz, atualizarUI, atualizarTimerHUD, desenharMinimapa } from './ui.js';
import { iniciarJogo, reiniciar, saltarNivel, verificarColisoes, verificarColisoes1v1, verificarPortal, mostrarSplashNivel, iniciarNivel, iniciarDuelo, fimDuelo, atualizarHUD1v1 } from './niveis.js';
import { setVolume } from './som.js';

// ── Inicialização do estado ───────────────────────────────────────────────────
const mapaInicial  = gerarMapa(41, 33);
G.mapaData         = mapaInicial;
G.mapaOriginal     = mapaInicial.map(l => [...l]);
G.camaraAtiva      = camaraPerspetiva;

criarJogador();
criarJogador2();
criarChao();
atualizarChunks();

// ── Câmara do Jogador 2 (1v1) ─────────────────────────────────────────────────
const camaraP2   = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 300);
const camAlvoP2  = new THREE.Vector3();
camaraP2.position.set(0, CAM_OFFSET_Y, CAM_OFFSET_Z);
if (G.grupoJogador2) G.grupoJogador2.visible = false; // escondido até duelo

atualizarUI('luz1', true);
atualizarUI('luz2', true);
atualizarUI('luz3', true);

// ── Aplicar configurações guardadas ──────────────────────────────────────────
setVolume(G.configVolume);
bloomPass.enabled          = G.configBloom;
renderer.shadowMap.enabled = G.configSombras;
const _volEl = document.getElementById('settings-volume');
if (_volEl) {
    _volEl.value = Math.round(G.configVolume * 100);
    document.getElementById('settings-volume-val').textContent = _volEl.value;
}
const _bloomEl   = document.getElementById('settings-bloom');
const _sombrasEl = document.getElementById('settings-sombras');
if (_bloomEl)   _bloomEl.checked   = G.configBloom;
if (_sombrasEl) _sombrasEl.checked = G.configSombras;

// ════ CTRL+F: CONTROLOS ════
// Mapeamento completo de teclas do jogo:
//   P1 (modo normal + 1v1):
//     W / ↑        → mover para cima (norte)
//     S / ↓        → mover para baixo (sul)
//     A / ←        → mover para esquerda (oeste)
//     D / →        → mover para direita (este)
//     Espaço       → colocar bomba
//     E            → detonar bomba RC (se upgrade ativo)
//   P2 (só em modo 1v1):
//     ↑↓←→  → movimento do P2
//     Enter        → colocar bomba P2
//     Backspace    → detonar bomba RC P2
//   Teclas de sistema (só fora de 1v1):
//     C            → alternar câmara perspetiva ↔ ortográfica
//     1 / 2 / 3    → ligar/desligar luz ambiente / direcional / ponto
//     R            → reiniciar nível atual
//     N            → saltar para o próximo nível
//     Esc          → abrir/fechar pausa
// Para mudar uma tecla, alterar o e.code correspondente abaixo (ex: 'Space' → 'KeyF').
// ── Input ─────────────────────────────────────────────────────────────────────
window.addEventListener('keydown', (e) => {
    G.keysHeld.add(e.code);

    // Pausa — funciona sempre que o jogo está a decorrer (não em 1v1)
    if (e.code === 'Escape' && G.estadoJogo === 'jogo' && !G.modo1v1) {
        G.pausado = !G.pausado;
        document.getElementById('overlay-pausa').classList.toggle('hidden', !G.pausado);
        if (G.pausado) document.getElementById('overlay-definicoes').classList.add('hidden');
        return;
    }

    if (G.estadoJogo !== 'jogo' || G.pausado) return;

    // Controlos partilhados (só fora de 1v1)
    if (!G.modo1v1) {
        if (e.code === 'KeyC')    toggleCamara();
        if (e.code === 'Digit1')  toggleLuz('ambiente');
        if (e.code === 'Digit2')  toggleLuz('direcional');
        if (e.code === 'Digit3')  toggleLuz('ponto');
        if (e.code === 'KeyR')    iniciarNivel(G.nivelAtual);
        if (e.code === 'KeyN')    saltarNivel();
    }

    // P1: bomba e RC (sempre)
    if (e.code === 'Space') { e.preventDefault(); colocarBomba(); }
    if (e.code === 'KeyE')  detonarRC();

    // P2 (1v1): bomba com Enter, RC com Backspace
    if (G.modo1v1) {
        if (e.code === 'Enter') { e.preventDefault(); colocarBombaP2(); }
    }
});
window.addEventListener('keyup', (e) => G.keysHeld.delete(e.code));

// ── Loop principal ────────────────────────────────────────────────────────────
const clock = new THREE.Clock();
let _frame = 0;
let _lastTimerSec = -1;

function animar() {
    requestAnimationFrame(animar);
    const delta = clock.getDelta();
    G.tempoTotal += delta;
    const t = G.tempoTotal;

    // ── Menu — câmara cinemática a orbitar
    if (G.estadoJogo === 'menu') {
        luzNeonRoxo.position.set(Math.cos(t * 0.40) * 10, 5, Math.sin(t * 0.40) * 10);
        luzNeonCiano.position.set(-Math.cos(t * 0.35) * 10, 5, -Math.sin(t * 0.35) * 10);
        luzNeonRoxo.intensity  = 2.5 + Math.sin(t * 1.3) * 0.7;
        luzNeonCiano.intensity = 2.0 + Math.sin(t * 1.7 + 1) * 0.6;
        camaraCinematica.position.set(Math.cos(t * 0.22) * 18, 12, Math.sin(t * 0.22) * 18);
        camaraCinematica.lookAt(0, 0, 0);
        renderPass.camera = camaraCinematica;
        composer.render();
        return;
    }

    // ── Câmara cinemática do boss
    if (G.estadoJogo === 'cinematica') {
        G.cinematicaTimer -= delta;
        const alvo = G.cinematicaAlvo;
        if (alvo) {
            const ang = t * 1.1;
            camaraCinematica.position.set(alvo.x + Math.cos(ang) * 7, 4.5, alvo.z + Math.sin(ang) * 7);
            camaraCinematica.lookAt(alvo.x, 1, alvo.z);
        }
        renderPass.camera = camaraCinematica;
        composer.render();
        if (G.cinematicaTimer <= 0) {
            G.estadoJogo = 'jogo';
            G.cinematicaAlvo = null;
            mostrarSplashNivel(G.nivelAtual);
        }
        return;
    }

    // ── Pausa — congela tudo, só renderiza
    if (G.pausado) {
        renderPass.camera = G.camaraAtiva;
        composer.render();
        return;
    }

    // ── Movimento por tecla (só durante jogo e sem animação de morte activa)
    if (G.estadoJogo === 'jogo' && !G.jogadorMorrendo) {
        G.tempoCooldown -= delta;
        if (G.tempoCooldown <= 0) {
            const cd = COOLDOWN_MOV / G.upgrades.vel;
            if      (G.keysHeld.has('KeyW'))                                           { moverJogador(-1,  0); G.tempoCooldown = cd; }
            else if (G.keysHeld.has('KeyS'))                                           { moverJogador( 1,  0); G.tempoCooldown = cd; }
            else if (G.keysHeld.has('KeyA'))                                           { moverJogador( 0, -1); G.tempoCooldown = cd; }
            else if (G.keysHeld.has('KeyD'))                                           { moverJogador( 0,  1); G.tempoCooldown = cd; }
            // Setas só para P1 em modo single-player
            else if (!G.modo1v1 && G.keysHeld.has('ArrowUp'))    { moverJogador(-1,  0); G.tempoCooldown = cd; }
            else if (!G.modo1v1 && G.keysHeld.has('ArrowDown'))  { moverJogador( 1,  0); G.tempoCooldown = cd; }
            else if (!G.modo1v1 && G.keysHeld.has('ArrowLeft'))  { moverJogador( 0, -1); G.tempoCooldown = cd; }
            else if (!G.modo1v1 && G.keysHeld.has('ArrowRight')) { moverJogador( 0,  1); G.tempoCooldown = cd; }
        }
    }

    // ── P2 movimento (1v1) — setas
    if (G.modo1v1 && G.estadoJogo === 'jogo' && !G.jogadorMorrendo2) {
        G.tempoCooldown2 -= delta;
        if (G.tempoCooldown2 <= 0) {
            const cd2 = COOLDOWN_MOV / G.upgradesP2.vel;
            if      (G.keysHeld.has('ArrowUp'))    { moverJogador2(-1,  0); G.tempoCooldown2 = cd2; }
            else if (G.keysHeld.has('ArrowDown'))  { moverJogador2( 1,  0); G.tempoCooldown2 = cd2; }
            else if (G.keysHeld.has('ArrowLeft'))  { moverJogador2( 0, -1); G.tempoCooldown2 = cd2; }
            else if (G.keysHeld.has('ArrowRight')) { moverJogador2( 0,  1); G.tempoCooldown2 = cd2; }
        }
    }

    // ── Deslizamento suave do jogador
    const dxMov   = G.posAlvo.x - G.grupoJogador.position.x;
    const dzMov   = G.posAlvo.z - G.grupoJogador.position.z;
    const distMov = Math.sqrt(dxMov * dxMov + dzMov * dzMov);
    if (distMov > 0.001) {
        const passo = Math.min(distMov, VELOCIDADE_MOV * delta);
        G.grupoJogador.position.x += (dxMov / distMov) * passo;
        G.grupoJogador.position.z += (dzMov / distMov) * passo;
    }

    // ── Animações do jogador
    animarJogador(t, distMov > 0.05, delta);

    // ── Deslizamento suave do P2 (1v1)
    if (G.modo1v1 && G.grupoJogador2) {
        const dx2 = G.posAlvo2.x - G.grupoJogador2.position.x;
        const dz2 = G.posAlvo2.z - G.grupoJogador2.position.z;
        const d2  = Math.sqrt(dx2 * dx2 + dz2 * dz2);
        if (d2 > 0.001) {
            const p2 = Math.min(d2, VELOCIDADE_MOV * delta);
            G.grupoJogador2.position.x += (dx2 / d2) * p2;
            G.grupoJogador2.position.z += (dz2 / d2) * p2;
        }
        animarJogador2(t, d2 > 0.05, delta);
        if (G.invencivelTimer2 > 0) G.invencivelTimer2 = Math.max(0, G.invencivelTimer2 - delta);
    }

    // ── Temporizador de invencibilidade
    if (G.invencivelTimer > 0) G.invencivelTimer = Math.max(0, G.invencivelTimer - delta);

    // ── Luzes neon seguem o jogador
    const jx = G.grupoJogador.position.x;
    const jz = G.grupoJogador.position.z;
    luzNeonRoxo.position.set(jx - 6, 5, jz - 6);
    luzNeonCiano.position.set(jx + 6, 5, jz + 6);
    luzNeonRoxo.intensity  = 2.5 + Math.sin(t * 1.3) * 0.7;
    luzNeonCiano.intensity = 2.0 + Math.sin(t * 1.7 + 1) * 0.6;
    // Dia/noite — ângulo solar que roda lentamente
    const anguloSolar = t * 0.03;
    luzDirecional.position.set(jx + Math.cos(anguloSolar) * 12, 20, jz + Math.sin(anguloSolar) * 12);
    luzDirecional.target.position.set(jx, 0, jz);
    luzDirecional.target.updateMatrixWorld();

    // ── Ghost bomb preview (só single-player)
    if (!G.modo1v1) atualizarGhostBomba(t);

    // ── Bombas P2 (1v1)
    if (G.modo1v1) {
        for (let i = G.bombasP2.length - 1; i >= 0; i--) {
            const b = G.bombasP2[i];
            if (b.explodiu) continue;
            b.tempo += delta;
            const restante = b.duracao - b.tempo;
            const esfera = b.grupo.children[0];
            if (restante <= 0.5 && esfera) {
                const freq = 22;
                b.grupo.scale.setScalar(1 + Math.sin(b.tempo * freq) * 0.14);
                if (G.estadoLuzes.ponto) b.luz.intensity = 2.5 + Math.sin(b.tempo * freq) * 1.2;
                b.luz.color.setHex(0xFF0000);
            } else {
                b.grupo.scale.setScalar(1 + Math.sin(b.tempo * 10) * 0.08);
                if (G.estadoLuzes.ponto) b.luz.intensity = 1.0 + Math.sin(b.tempo * 10) * 0.5;
            }
            if (b.tempo >= b.duracao) explodirBombaP2(b);
        }
    }

    // ── Bombas (pulso + aviso vermelho nos últimos 0.5s + explosão)
    for (let i = G.bombas.length - 1; i >= 0; i--) {
        const b = G.bombas[i];
        if (b.explodiu) continue;
        b.tempo += delta;
        const restante = b.duracao - b.tempo;
        const esfera = b.grupo.children[0];
        if (restante <= 0.5 && esfera) {
            const freq = 22;
            b.grupo.scale.setScalar(1 + Math.sin(b.tempo * freq) * 0.14);
            if (G.estadoLuzes.ponto) b.luz.intensity = 2.5 + Math.sin(b.tempo * freq) * 1.2;
            b.luz.color.setHex(0xFF0000);
            const blink = Math.sin(b.tempo * freq) > 0;
            esfera.material.color.setHex(blink ? 0xFF1100 : 0x880000);
            esfera.material.emissive.setHex(0xFF0000);
        } else {
            b.grupo.scale.setScalar(1 + Math.sin(b.tempo * 10) * 0.08);
            if (G.estadoLuzes.ponto) b.luz.intensity = 1.0 + Math.sin(b.tempo * 10) * 0.5;
        }
        if (b.tempo >= b.duracao) explodirBomba(b);
    }

    // ── Câmara follow
    if (G.modoPerspetiva) {
        camAlvo.set(jx, CAM_OFFSET_Y, jz + CAM_OFFSET_Z);
        camaraPerspetiva.position.lerp(camAlvo, 1 - Math.pow(0.88, delta * 60));
        camaraPerspetiva.lookAt(jx, 0, jz);
    } else {
        camaraOrtografica.position.set(jx, 30, jz);
        camaraOrtografica.lookAt(jx, 0, jz);
    }

    // ── P2 câmara follow (1v1)
    if (G.modo1v1 && G.grupoJogador2) {
        const j2x = G.grupoJogador2.position.x;
        const j2z = G.grupoJogador2.position.z;
        camAlvoP2.set(j2x, CAM_OFFSET_Y, j2z + CAM_OFFSET_Z);
        camaraP2.position.lerp(camAlvoP2, 1 - Math.pow(0.88, delta * 60));
        camaraP2.lookAt(j2x, 0, j2z);
    }

    // ── Chunks, partículas, explosões
    atualizarChunks();
    atualizarParticulas(delta);
    atualizarParticulasExplosao(delta);

    // ── Lógica de jogo (só estado 'jogo')
    if (G.estadoJogo === 'jogo') {
        if (G.timerAtivo && G.timerNivel > 0) G.timerNivel = Math.max(0, G.timerNivel - delta);
        const _tSec = Math.ceil(G.timerNivel);
        if (_tSec !== _lastTimerSec) { _lastTimerSec = _tSec; atualizarTimerHUD(); }

        animarPortal(delta, t);
        for (const ini of G.inimigos) {
            if (!ini.vivo) continue;
            moverInimigo(ini, delta);
            if (ini.posAlvo) {
                const _dx = ini.posAlvo.x - ini.grupo.position.x;
                const _dz = ini.posAlvo.z - ini.grupo.position.z;
                const _d2 = _dx * _dx + _dz * _dz;
                if (_d2 > 0.0001) {
                    const _dist = Math.sqrt(_d2);
                    const _step = Math.min(_dist, (TAMANHO_CELULA * 2 / ini.intervaloMov) * delta);
                    ini.grupo.position.x += (_dx / _dist) * _step;
                    ini.grupo.position.z += (_dz / _dist) * _step;
                }
            }
            ini.grupo.position.y = Math.sin(t * 3 + ini.col) * 0.04;
        }
        atualizarFlashInimigos(delta);
        atualizarArmaduraBlinados();
        const boss = G.inimigos.find(e => e.vivo && (e.tipo === 'golem' || e.tipo === 'rei'));
        if (boss) atualizarBoss(boss, delta);
        atualizarPowerUps(t);
        verificarPowerUps();
        verificarColisoes();
        verificarPortal();
        atualizarBossHPBar();

        // ── Condição de vitória 1v1
        if (G.modo1v1) {
            verificarColisoes1v1();
            if (G.vidas <= 0 && !G.jogadorMorrendo) { fimDuelo(2); }
            else if (G.vidas2 <= 0 && !G.jogadorMorrendo2) { fimDuelo(1); }
            else atualizarHUD1v1();
        }
    }

    // ── Screen shake
    if (G.shakeTimer > 0) {
        G.shakeTimer -= delta;
        const s = G.shakeMag * Math.max(0, G.shakeTimer / 0.30);
        if (!G.modo1v1) {
            G.camaraAtiva.position.x += (Math.random() - 0.5) * 2 * s;
            G.camaraAtiva.position.y += (Math.random() - 0.5) * 2 * s;
        } else {
            const sx = (Math.random() - 0.5) * 2 * s, sy = (Math.random() - 0.5) * 2 * s;
            camaraPerspetiva.position.x += sx; camaraPerspetiva.position.y += sy;
            camaraP2.position.x += sx;         camaraP2.position.y += sy;
        }
    }

    // ── Minimap (a cada 4 frames = ~15fps, suficiente para top-down)
    if (!G.modo1v1 && ++_frame % 4 === 0) desenharMinimapa();

    // ── Render: split-screen (1v1) ou full-screen (single-player)
    if (G.modo1v1) {
        _renderSplitScreen();
    } else {
        renderPass.camera = G.camaraAtiva;
        composer.render();
    }
}

// ── Snap instantâneo das câmaras quando o duelo começa ───────────────────────
function _snapCamerasParaDuelo() {
    // P1 — canto superior-esquerdo (linha 1, col 1)
    camaraPerspetiva.position.set(G.posAlvo.x, CAM_OFFSET_Y, G.posAlvo.z + CAM_OFFSET_Z);
    camaraPerspetiva.lookAt(G.posAlvo.x, 0, G.posAlvo.z);
    camAlvo.set(G.posAlvo.x, CAM_OFFSET_Y, G.posAlvo.z + CAM_OFFSET_Z);
    // P2 — canto superior-direito (linha 1, col MAP_COLS-2)
    camaraP2.position.set(G.posAlvo2.x, CAM_OFFSET_Y, G.posAlvo2.z + CAM_OFFSET_Z);
    camaraP2.lookAt(G.posAlvo2.x, 0, G.posAlvo2.z);
    camAlvoP2.set(G.posAlvo2.x, CAM_OFFSET_Y, G.posAlvo2.z + CAM_OFFSET_Z);
}

// ════ CTRL+F: CAMARA-SPLIT-SCREEN ════
// Render do modo 1v1: divide o ecrã em duas metades com viewport + scissor.
// Cada câmara tem o seu próprio viewport (metade do ecrã) e aspect ratio = (W/2)/H.
// autoClear=false + clear manual por viewport garante que cada metade é independente.
// A câmara P1 usa camaraPerspetiva; a câmara P2 usa camaraP2 (declarada neste ficheiro).
// ── Split-screen render (sem bloom/composer para performance) ─────────────────
function _renderSplitScreen() {
    const W = window.innerWidth;
    const H = window.innerHeight;

    // autoClear desativado: fazemos um único clear do buffer completo
    // antes dos dois renders. Cada render fica confinado ao seu viewport+scissor;
    // nenhum deles apaga o que o outro escreveu.
    renderer.autoClear = false;

    // 1) Clear completo (sem scissor) — color + depth
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, W, H);
    renderer.clear(true, true, false);

    renderer.setScissorTest(true);

    // 2) Metade esquerda — P1
    //    viewport e scissor: x=0, y=0, w=W/2, h=H
    renderer.setScissor(0, 0, W / 2, H);
    renderer.setViewport(0, 0, W / 2, H);
    camaraPerspetiva.aspect = (W / 2) / H;
    camaraPerspetiva.updateProjectionMatrix();
    renderer.render(scene, camaraPerspetiva);

    // 3) Metade direita — P2
    //    viewport e scissor: x=W/2, y=0, w=W/2, h=H
    //    O offset x=W/2 é screen-space; a câmara aponta para a posição
    //    world do P2, sem nenhum offset de ecrã nas coordenadas do mundo.
    renderer.setScissor(W / 2, 0, W / 2, H);
    renderer.setViewport(W / 2, 0, W / 2, H);
    camaraP2.aspect = (W / 2) / H;
    camaraP2.updateProjectionMatrix();
    renderer.render(scene, camaraP2);

    // 4) Restaurar estado normal para frames single-player
    renderer.setScissorTest(false);
    renderer.autoClear = true;
    renderer.setViewport(0, 0, W, H);
}

// ── Resize ────────────────────────────────────────────────────────────────────
window.addEventListener('resize', () => {
    const W = window.innerWidth, H = window.innerHeight;
    renderer.setSize(W, H);
    composer.setSize(W, H);
    fxaaPass.uniforms['resolution'].value.set(1 / W, 1 / H);
    if (!G.modo1v1) {
        camaraPerspetiva.aspect = W / H;
        camaraPerspetiva.updateProjectionMatrix();
    }
    camaraCinematica.aspect = W / H;
    camaraCinematica.updateProjectionMatrix();
    camaraP2.aspect = (W / 2) / H;
    camaraP2.updateProjectionMatrix();
    const nL = 20, nA = nL * (H / W);
    camaraOrtografica.left   = -nL; camaraOrtografica.right  = nL;
    camaraOrtografica.top    =  nA; camaraOrtografica.bottom = -nA;
    camaraOrtografica.updateProjectionMatrix();
});

// ── Event listeners do menu e UI ──────────────────────────────────────────────
document.getElementById('btn-jogar').addEventListener('click', iniciarJogo);
document.getElementById('btn-1v1').addEventListener('click', () => {
    if (G.grupoJogador2) G.grupoJogador2.visible = true;
    iniciarDuelo();
    _snapCamerasParaDuelo();
});
document.getElementById('btn-controlos').addEventListener('click', () => {
    document.getElementById('menu-overlay-controlos').classList.remove('hidden');
});
document.getElementById('btn-creditos').addEventListener('click', () => {
    document.getElementById('menu-overlay-creditos').classList.remove('hidden');
});
document.getElementById('btn-definicoes').addEventListener('click', () => {
    document.getElementById('overlay-definicoes').classList.remove('hidden');
});
document.getElementById('btn-voltar-controlos').addEventListener('click', () => {
    document.getElementById('menu-overlay-controlos').classList.add('hidden');
});
document.getElementById('btn-voltar-creditos').addEventListener('click', () => {
    document.getElementById('menu-overlay-creditos').classList.add('hidden');
});
document.getElementById('btn-voltar-definicoes').addEventListener('click', () => {
    document.getElementById('overlay-definicoes').classList.add('hidden');
});
document.getElementById('btn-saltar-nivel').addEventListener('click', saltarNivel);
window.__saltarNivel = saltarNivel;
document.getElementById('btn-retry').addEventListener('click', () => {
    document.getElementById('overlay-game-over').classList.add('hidden');
    iniciarJogo();
});
document.getElementById('btn-menu-vitoria').addEventListener('click', () => {
    document.getElementById('overlay-vitoria').classList.add('hidden');
    document.getElementById('menu').style.display = '';
    document.getElementById('menu').classList.remove('escondido');
    document.getElementById('ui').classList.add('menu-mode');
    G.estadoJogo = 'menu';
});

// ── Pausa ─────────────────────────────────────────────────────────────────────
document.getElementById('btn-continuar').addEventListener('click', () => {
    G.pausado = false;
    document.getElementById('overlay-pausa').classList.add('hidden');
});
document.getElementById('btn-pausa-reiniciar').addEventListener('click', () => {
    G.pausado = false;
    document.getElementById('overlay-pausa').classList.add('hidden');
    iniciarNivel(G.nivelAtual);
});
document.getElementById('btn-pausa-definicoes').addEventListener('click', () => {
    document.getElementById('overlay-definicoes').classList.remove('hidden');
});
document.getElementById('btn-pausa-menu').addEventListener('click', () => {
    G.pausado    = false;
    G.timerAtivo = false;
    document.getElementById('overlay-pausa').classList.add('hidden');
    document.getElementById('overlay-definicoes').classList.add('hidden');
    document.getElementById('menu').style.display = '';
    document.getElementById('menu').classList.remove('escondido');
    document.getElementById('ui').classList.add('menu-mode');
    G.estadoJogo = 'menu';
});

// ── Definições ────────────────────────────────────────────────────────────────
document.getElementById('settings-volume').addEventListener('input', (e) => {
    const v = e.target.value / 100;
    G.configVolume = v;
    setVolume(v);
    document.getElementById('settings-volume-val').textContent = e.target.value;
    localStorage.setItem('bomberman-vol', String(v));
});
document.getElementById('settings-bloom').addEventListener('change', (e) => {
    G.configBloom    = e.target.checked;
    bloomPass.enabled = G.configBloom;
    localStorage.setItem('bomberman-bloom', G.configBloom ? '1' : '0');
});
document.getElementById('settings-sombras').addEventListener('change', (e) => {
    G.configSombras          = e.target.checked;
    renderer.shadowMap.enabled = G.configSombras;
    localStorage.setItem('bomberman-sombras', G.configSombras ? '1' : '0');
});

// ── Fim de duelo (1v1) ────────────────────────────────────────────────────────
document.getElementById('btn-1v1-revanche').addEventListener('click', () => {
    document.getElementById('overlay-1v1-fim').classList.add('hidden');
    if (G.grupoJogador2) G.grupoJogador2.visible = true;
    iniciarDuelo();
    _snapCamerasParaDuelo();
});
document.getElementById('btn-1v1-menu').addEventListener('click', () => {
    document.getElementById('overlay-1v1-fim').classList.add('hidden');
    document.getElementById('hud-p1-1v1').classList.add('hidden');
    document.getElementById('hud-p2-1v1').classList.add('hidden');
    document.getElementById('separador-1v1').classList.add('hidden');
    if (G.grupoJogador2) G.grupoJogador2.visible = false;
    G.modo1v1 = false;
    camaraPerspetiva.aspect = window.innerWidth / window.innerHeight;
    camaraPerspetiva.updateProjectionMatrix();
    document.getElementById('menu').style.display = '';
    document.getElementById('menu').classList.remove('escondido');
    G.estadoJogo = 'menu';
});

animar();
