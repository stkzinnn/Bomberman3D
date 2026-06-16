import { NIVEL_CONFIG, OBJETIVOS, LISTA_UPGRADES, TAMANHO_CELULA, offsetX, offsetZ, MAP_ROWS, MAP_COLS, CAM_OFFSET_Y, CAM_OFFSET_Z } from './config.js';
import { G } from './estado.js';
import * as THREE from 'three';
import { scene, camaraPerspetiva, camaraCinematica } from './renderer.js';
import { gerarMapa, criarChao, atualizarChunks } from './mapa.js';
import { posicaoSpawnInimigo, posicaoSpawnPertoPortal, criarInimigo, criarBoss } from './inimigos.js';
import { escolherBlocoPortal, removerPortal } from './portal.js';
import { aplicarTema } from './temas.js';
import { atualizarHUD, atualizarUI, mostrarBonusNivel } from './ui.js';
import { flashDanoJogador, animarMorteJogador, animarMorteJogador2 } from './jogador.js';
import { somDanoJogador, somGameOver, somNivelCompleto } from './som.js';

// ── Reiniciar mapa (mantém nível) ─────────────────────────────────────────────
export function resetarMapa() {
    G.bombas.forEach(b => { scene.remove(b.grupo); scene.remove(b.luz); });
    G.bombas.length = 0;

    const novo = gerarMapa(MAP_COLS, MAP_ROWS);
    G.mapaOriginal = novo.map(l => [...l]);
    for (let l = 0; l < MAP_ROWS; l++)
        for (let c = 0; c < MAP_COLS; c++) G.mapaData[l][c] = novo[l][c];

    for (const k in G.chunks)    { scene.remove(G.chunks[k]); delete G.chunks[k]; }
    for (const k in G.blocosMapa) delete G.blocosMapa[k];

    G.powerUps.forEach(p => scene.remove(p.grupo));
    G.powerUps.length = 0;
    removerPortal();
    G.posJogador.linha = 1; G.posJogador.col = 1;
    G.posAlvo.set(offsetX + TAMANHO_CELULA, 0, offsetZ + TAMANHO_CELULA);
    G.grupoJogador.position.copy(G.posAlvo);
    G.ultimoCX = -999; G.ultimoCZ = -999; G.ultimoCX2 = -999; G.ultimoCZ2 = -999;
    atualizarChunks();
}

// ════ CTRL+F: NIVEL-TIMER ════
// Tempo inicial de cada nível (em segundos), definido em _carregarNivel():
//   Nível com rei (boss final) → 300s (5 minutos)
//   Nível com golem (mini boss) → 200s (3 min 20s)
//   Níveis normais (1, 2, 3)    → 150s (2 min 30s)
// Quando o timer chega a 0, o jogo faz gameOver().
// O timer aparece no HUD e fica vermelho pulsante abaixo de 20s (CTRL+F: HUD em ui.js).
// Para alterar os tempos, mudar os valores 300 / 200 / 150 abaixo.
// ── Iniciar nível ─────────────────────────────────────────────────────────────
function _carregarNivel(n) {
    G.nivelAtual = n;
    const cfg = NIVEL_CONFIG[n];
    G.timerNivel = cfg.boss ? (cfg.boss.tipo === 'rei' ? 300 : 200) : 150;
    G.timerAtivo = true;
    [...G.inimigos].forEach(ini => { ini.vivo = false; scene.remove(ini.grupo); });
    G.inimigos.length = 0;
    aplicarTema(n);
    resetarMapa();
    criarChao();

    if (cfg.portalEmBloco) escolherBlocoPortal();

    cfg.inis.forEach(grp => {
        for (let i = 0; i < grp.n; i++) {
            const pos = grp.perto ? posicaoSpawnPertoPortal() : posicaoSpawnInimigo();
            G.inimigos.push(criarInimigo(pos.l, pos.c, grp.tipo, grp.hp || 1, grp.escala || 1.0, grp.cor));
        }
    });

    let bossPos = null;
    if (cfg.boss) {
        const b  = cfg.boss;
        let bL   = Math.floor(MAP_ROWS / 2);
        let bC   = Math.floor(MAP_COLS / 2);
        if (bL % 2 === 0) bL++; if (bC % 2 === 0) bC++;
        if (G.mapaData[bL][bC] === 2) {
            G.mapaData[bL][bC] = 0;
            const k = `${bL}_${bC}`;
            if (G.blocosMapa[k]) { scene.remove(G.blocosMapa[k]); delete G.blocosMapa[k]; }
        }
        G.inimigos.push(criarBoss(bL, bC, b.tipo, b.hp, b.cor));
        bossPos = new THREE.Vector3(offsetX + bC * TAMANHO_CELULA, 0, offsetZ + bL * TAMANHO_CELULA);
    }

    const objEl = document.getElementById('hud-objetivo');
    if (objEl) objEl.textContent = OBJETIVOS[n] || '';
    atualizarHUD();

    if (bossPos) {
        // Câmara cinemática a orbitar o boss por 2.5s
        G.cinematicaTimer = 2.5;
        G.cinematicaAlvo  = bossPos;
        camaraCinematica.position.set(bossPos.x + 7, 5, bossPos.z + 7);
        camaraCinematica.lookAt(bossPos);
        G.estadoJogo = 'cinematica';
    } else {
        mostrarSplashNivel(n);
        G.estadoJogo = 'jogo';
    }
}

export function iniciarNivel(n) {
    const fade = document.getElementById('fade-overlay');
    if (!fade) { _carregarNivel(n); return; }
    fade.classList.add('escuro');
    setTimeout(() => {
        _carregarNivel(n);
        fade.classList.remove('escuro');
    }, 320);
}

// ── Splash de nível ───────────────────────────────────────────────────────────
export function mostrarSplashNivel(n) {
    const txt = n <= 3 ? `NÍVEL ${n}` : n === 4 ? 'MINI BOSS!' : 'GRANDE BOSS!';
    document.getElementById('overlay-nivel-texto').textContent = txt;
    const el = document.getElementById('overlay-nivel-inicio');
    el.classList.remove('hidden');
    setTimeout(() => el.classList.add('hidden'), 1600);
}

// ── Nível completo → mostrar upgrades ────────────────────────────────────────
export function nivelCompleto() {
    G.estadoJogo = 'pausa';
    G.timerAtivo = false;
    const bonus = 500 + Math.floor(G.timerNivel) * 10;
    G.pontuacao += bonus;
    if (G.pontuacao > G.highScore) {
        G.highScore = G.pontuacao;
        localStorage.setItem('bomberman-hs', String(G.highScore));
    }
    mostrarBonusNivel(bonus);
    somNivelCompleto();
    removerPortal();
    const el = document.getElementById('overlay-nivel-completo');
    el.classList.remove('hidden');
    setTimeout(() => { el.classList.add('hidden'); mostrarUpgrades(); }, 1500);
}

export function mostrarUpgrades() {
    G.estadoJogo = 'upgrade';
    const picks     = [...LISTA_UPGRADES].sort(() => Math.random() - 0.5).slice(0, 3);
    const container = document.getElementById('upgrade-opcoes');
    container.innerHTML = '';
    picks.forEach(upg => {
        const btn = document.createElement('button');
        btn.className = 'upgrade-btn';
        btn.innerHTML = `<span class="upg-label">${upg.label}</span><span class="upg-desc">${upg.desc}</span>`;
        btn.addEventListener('click', () => aplicarUpgrade(upg.id));
        container.appendChild(btn);
    });
    document.getElementById('overlay-upgrade').classList.remove('hidden');
}

// ════ CTRL+F: UPGRADES-LISTA ════
// Upgrades disponíveis entre níveis (definidos em LISTA_UPGRADES em config.js):
//   'raio'            → aumenta o raio da explosão (+1 célula, máx 6)
//   'maxBombas'       → aumenta o número de bombas simultâneas (+1, máx 3)
//   'vel'             → aumenta a velocidade do jogador (×1.2, máx 2.5)
//   'escudo'          → absorve 1 hit de dano sem perder vida
//   'timerRapido'     → bombas explodem em 2.0s em vez de 3.0s
//   'bombaPerfurante' → a explosão atravessa blocos destrutíveis
//   'bombaRC'         → modo controlo remoto (espaço de novo detona)
// São sorteados 3 aleatoriamente (LISTA_UPGRADES.sort(() => Math.random() - 0.5).slice(0, 3)).
// Para alterar os upgrades disponíveis, editar LISTA_UPGRADES em config.js.
export function aplicarUpgrade(id) {
    if (document.activeElement) document.activeElement.blur();
    if (id === 'raio')            G.upgrades.raio            = Math.min(G.upgrades.raio + 1, 6);
    if (id === 'maxBombas')       G.upgrades.maxBombas       = Math.min(G.upgrades.maxBombas + 1, 3);
    if (id === 'vel')             G.upgrades.vel             = Math.min(G.upgrades.vel * 1.2, 2.5);
    if (id === 'escudo')          G.upgrades.escudo          = true;
    if (id === 'timerRapido')     G.upgrades.timerRapido     = true;
    if (id === 'bombaPerfurante') G.upgrades.bombaPerfurante = true;
    if (id === 'bombaRC')         G.upgrades.bombaRC         = true;
    document.getElementById('overlay-upgrade').classList.add('hidden');
    iniciarNivel(G.nivelAtual + 1);
}

// ── Fim de jogo ───────────────────────────────────────────────────────────────
export function gameOver() {
    G.estadoJogo = 'game-over';
    G.timerAtivo = false;
    if (G.pontuacao > G.highScore) {
        G.highScore = G.pontuacao;
        localStorage.setItem('bomberman-hs', String(G.highScore));
    }
    const goScore = document.getElementById('gameover-score');
    const goHs    = document.getElementById('gameover-hs');
    if (goScore) goScore.textContent = `PONTUAÇÃO: ${String(G.pontuacao).padStart(7, '0')}`;
    if (goHs)    goHs.textContent    = `RECORDE: ${String(G.highScore).padStart(7, '0')}`;
    somGameOver();
    document.getElementById('overlay-game-over').classList.remove('hidden');
}

export function vitoria() {
    G.estadoJogo = 'vitoria';
    G.timerAtivo = false;
    if (G.pontuacao > G.highScore) {
        G.highScore = G.pontuacao;
        localStorage.setItem('bomberman-hs', String(G.highScore));
    }
    const vitScore = document.getElementById('vitoria-score');
    if (vitScore) vitScore.textContent = `PONTUAÇÃO FINAL: ${String(G.pontuacao).padStart(7, '0')}`;
    const vitHs = document.getElementById('vitoria-hs');
    if (vitHs) vitHs.textContent = `RECORDE: ${String(G.highScore).padStart(7, '0')}`;
    document.getElementById('overlay-vitoria').classList.remove('hidden');
}

export function saltarNivel() {
    if (G.nivelAtual >= 5) { vitoria(); return; }
    document.getElementById('overlay-upgrade').classList.add('hidden');
    document.getElementById('overlay-nivel-completo').classList.add('hidden');
    iniciarNivel(G.nivelAtual + 1);
}

// ── Verificar colisões jogador/inimigo ────────────────────────────────────────
export function verificarColisoes() {
    if (G.invencivelTimer > 0 || G.jogadorMorrendo) return;
    for (const ini of G.inimigos) {
        if (!ini.vivo) continue;
        if (ini.linha !== G.posJogador.linha || ini.col !== G.posJogador.col) continue;
        if (G.upgrades.escudo) {
            G.upgrades.escudo = false; atualizarHUD();
        } else {
            G.vidas--;
            atualizarHUD();
            flashDanoJogador();
            somDanoJogador();
            const df = document.getElementById('damage-flash');
            if (df) { df.classList.remove('ativo'); void df.offsetWidth; df.classList.add('ativo'); }
            if (G.vidas <= 0) { gameOver(); return; }
            G.jogadorMorrendo  = true;
            G.invencivelTimer  = 1.5;
            animarMorteJogador(() => {
                G.jogadorMorrendo = false;
                G.posJogador.linha = 1; G.posJogador.col = 1;
                G.posAlvo.set(offsetX + TAMANHO_CELULA, 0, offsetZ + TAMANHO_CELULA);
                G.grupoJogador.position.copy(G.posAlvo);
            });
        }
        break;
    }
}

// ── Verificar entrada no portal ───────────────────────────────────────────────
export function verificarPortal() {
    if (!G.portalGrupo || !G.posPortal) return;
    if (G.posJogador.linha === G.posPortal.linha && G.posJogador.col === G.posPortal.col)
        nivelCompleto();
}

// ════ CTRL+F: INICIAR-JOGO ════
// iniciarJogo() é chamado quando o jogador clica "JOGAR" no menu principal.
// Reinicia todo o estado global (G): vidas=3, pontuação=0, upgrades em branco, modo1v1=false.
// Valores iniciais de upgrades: raio=2, maxBombas=1, vel=1.0, escudo/timerRapido/bombaPerfurante/bombaRC=false.
// Para mudar as vidas iniciais, alterar G.vidas = 3 abaixo (ver também CTRL+F: VIDAS-INICIAL em estado.js).
// Para mudar o nível de início, alterar iniciarNivel(1) para outro número.
// ── Iniciar jogo (a partir do menu) ──────────────────────────────────────────
export function iniciarJogo() {
    G.modo1v1 = false;
    G.vidas = 3;
    G.upgrades.raio = 2; G.upgrades.maxBombas = 1; G.upgrades.vel = 1.0;
    G.upgrades.escudo = false; G.upgrades.timerRapido = false;
    G.upgrades.bombaPerfurante = false; G.upgrades.bombaRC = false;
    G.invencivelTimer = 0; G.powerUps = [];
    G.pontuacao  = 0;
    G.timerNivel = 0;
    G.timerAtivo = false;
    G.pausado    = false;
    // Esconder HUD 1v1 caso venha de um duelo
    document.getElementById('hud-p1-1v1')?.classList.add('hidden');
    document.getElementById('hud-p2-1v1')?.classList.add('hidden');
    document.getElementById('separador-1v1')?.classList.add('hidden');
    if (G.grupoJogador2) G.grupoJogador2.visible = false;

    const menuEl = document.getElementById('menu');
    menuEl.classList.add('escondido');
    setTimeout(() => { menuEl.style.display = 'none'; }, 520);
    document.getElementById('ui').classList.remove('menu-mode');
    if (document.activeElement) document.activeElement.blur();

    camaraPerspetiva.position.set(
        offsetX + TAMANHO_CELULA, CAM_OFFSET_Y, offsetZ + TAMANHO_CELULA + CAM_OFFSET_Z
    );
    iniciarNivel(1);
}

// ════ CTRL+F: MODO-1V1 ════
// iniciarDuelo() configura o modo 2 jogadores no mesmo PC (split-screen).
// P1 começa em (linha=1, col=1)  → canto superior-esquerdo.
// P2 começa em (linha=1, col=MAP_COLS-2) → canto superior-direito.
// Ambos começam com raio=2, maxBombas=1, vel=1.0 e sem upgrades especiais.
// O mapa usa o tema 3 (deserto) — para mudar, alterar aplicarTema(3) abaixo.
// Vence quem eliminar todas as vidas do adversário (vidas iniciais = 3).
// Para mudar as vidas do duelo, alterar G.vidas = 3 e G.vidas2 = 3 abaixo.
// Controles P1: W/A/S/D + espaço | Controles P2: setas + Enter (ver main.js CTRL+F: CONTROLOS).
// ── Modo 1v1 ──────────────────────────────────────────────────────────────────
export function iniciarDuelo() {
    G.modo1v1 = true;
    G.vidas   = 3;
    G.vidas2  = 3;
    G.invencivelTimer  = 0;
    G.invencivelTimer2 = 0;
    G.jogadorMorrendo  = false;
    G.jogadorMorrendo2 = false;
    G.tempoCooldown    = 0;
    G.tempoCooldown2   = 0;
    G.upgrades   = { raio: 2, maxBombas: 1, vel: 1.0, escudo: false, timerRapido: false, bombaPerfurante: false, bombaRC: false };
    G.upgradesP2 = { raio: 2, maxBombas: 1, vel: 1.0 };
    G.pausado    = false;
    G.timerAtivo = false;
    G.shakeTimer = 0;

    // Limpar bombas
    G.bombas.forEach(b => { scene.remove(b.grupo); scene.remove(b.luz); });
    G.bombas.length = 0;
    G.bombasP2.forEach(b => { scene.remove(b.grupo); scene.remove(b.luz); });
    G.bombasP2.length = 0;

    // Limpar power-ups e inimigos
    G.powerUps.forEach(p => scene.remove(p.grupo));
    G.powerUps.length = 0;
    [...G.inimigos].forEach(ini => { ini.vivo = false; scene.remove(ini.grupo); });
    G.inimigos.length = 0;

    removerPortal();

    // Gerar mapa com tema arena (tema 3 = deserto)
    aplicarTema(3);
    const novo = gerarMapa(MAP_COLS, MAP_ROWS);
    G.mapaOriginal = novo.map(l => [...l]);
    G.mapaData = novo;
    for (const k in G.chunks)    { scene.remove(G.chunks[k]); delete G.chunks[k]; }
    for (const k in G.blocosMapa) delete G.blocosMapa[k];
    G.ultimoCX = -999; G.ultimoCZ = -999; G.ultimoCX2 = -999; G.ultimoCZ2 = -999;
    criarChao();
    atualizarChunks();

    // Colocar P1 no canto superior-esquerdo (1,1) — limpar células à volta
    G.posJogador.linha = 1; G.posJogador.col = 1;
    G.posAlvo.set(offsetX + TAMANHO_CELULA, 0, offsetZ + TAMANHO_CELULA);
    G.grupoJogador.position.copy(G.posAlvo);
    [[1,2],[2,1],[1,3],[3,1]].forEach(([l,c]) => {
        if (l < MAP_ROWS && c < MAP_COLS && G.mapaData[l][c] === 2) {
            G.mapaData[l][c] = 0;
            const k = `${l}_${c}`;
            if (G.blocosMapa[k]) { scene.remove(G.blocosMapa[k]); delete G.blocosMapa[k]; }
        }
    });

    // Colocar P2 no canto superior-direito (mesmo row que P1, lado oposto)
    // → câmara fica dentro do mapa e olha para sul, igual à câmara do P1
    const p2L = 1, p2C = MAP_COLS - 2;   // linha 1, coluna 39
    G.posJogador2.linha = p2L; G.posJogador2.col = p2C;
    G.posAlvo2.set(offsetX + p2C * TAMANHO_CELULA, 0, offsetZ + p2L * TAMANHO_CELULA);
    G.grupoJogador2.position.copy(G.posAlvo2);
    [[1,p2C-1],[2,p2C],[1,p2C-2],[3,p2C]].forEach(([l,c]) => {
        if (l >= 0 && c >= 0 && l < MAP_ROWS && c < MAP_COLS && G.mapaData[l][c] === 2) {
            G.mapaData[l][c] = 0;
            const k = `${l}_${c}`;
            if (G.blocosMapa[k]) { scene.remove(G.blocosMapa[k]); delete G.blocosMapa[k]; }
        }
    });
    if (G.grupoJogador2) G.grupoJogador2.visible = true;

    // Mostrar UI 1v1 (HUD fora do #ui → não afetado por menu-mode)
    const menuEl = document.getElementById('menu');
    if (menuEl) { menuEl.classList.add('escondido'); setTimeout(() => { menuEl.style.display = 'none'; }, 520); }
    // Manter #ui em menu-mode (esconde todos os elementos normais do jogo)
    // O HUD 1v1 está fora do #ui, por isso vai aparecer na mesma
    document.getElementById('hud-p1-1v1')?.classList.remove('hidden');
    document.getElementById('hud-p2-1v1')?.classList.remove('hidden');
    document.getElementById('separador-1v1')?.classList.remove('hidden');
    _atualizarHUD1v1();

    G.estadoJogo = 'jogo';

    // Splash VS
    const txt = document.getElementById('overlay-nivel-texto');
    if (txt) txt.textContent = '⚔️  VS  ⚔️';
    const el = document.getElementById('overlay-nivel-inicio');
    if (el) { el.classList.remove('hidden'); setTimeout(() => el.classList.add('hidden'), 1800); }
}

function _atualizarHUD1v1() {
    const p1v = document.getElementById('hud-1v1-vidas-p1');
    const p2v = document.getElementById('hud-1v1-vidas-p2');
    if (p1v) p1v.textContent = '❤'.repeat(Math.max(0, G.vidas));
    if (p2v) p2v.textContent = '❤'.repeat(Math.max(0, G.vidas2));
}
export { _atualizarHUD1v1 as atualizarHUD1v1 };

export function fimDuelo(vencedor) {
    if (G.estadoJogo !== 'jogo') return;
    G.estadoJogo = 'game-over';
    G.modo1v1    = false;
    const el  = document.getElementById('overlay-1v1-fim');
    const txt = document.getElementById('overlay-1v1-txt');
    if (txt) txt.textContent = vencedor === 1 ? '🎉 JOGADOR 1 VENCE!' : '🎉 JOGADOR 2 VENCE!';
    if (el) el.classList.remove('hidden');
    // Limpar HUD 1v1
    document.getElementById('hud-p1-1v1')?.classList.add('hidden');
    document.getElementById('hud-p2-1v1')?.classList.add('hidden');
    document.getElementById('separador-1v1')?.classList.add('hidden');
}

export function verificarColisoes1v1() {
    // P2 respawn após morte com inimigos (se houver)
    if (G.invencivelTimer2 <= 0 && !G.jogadorMorrendo2) {
        for (const ini of G.inimigos) {
            if (!ini.vivo) continue;
            if (ini.linha !== G.posJogador2.linha || ini.col !== G.posJogador2.col) continue;
            G.vidas2--;
            G.invencivelTimer2 = 1.5;
            _atualizarHUD1v1();
            if (G.vidas2 <= 0) { fimDuelo(1); return; }
            G.jogadorMorrendo2 = true;
            animarMorteJogador2(() => {
                G.jogadorMorrendo2 = false;
                // Respawn no canto superior-direito (igual ao início do duelo)
                // para a câmara não sair fora do mapa
                const p2L = 1, p2C = MAP_COLS - 2;
                G.posJogador2.linha = p2L; G.posJogador2.col = p2C;
                G.posAlvo2.set(offsetX + p2C * TAMANHO_CELULA, 0, offsetZ + p2L * TAMANHO_CELULA);
                G.grupoJogador2.position.copy(G.posAlvo2);
            });
            break;
        }
    }
}

// ── Reiniciar (morte) ─────────────────────────────────────────────────────────
export function reiniciar() {
    G.bombas.forEach(b => { scene.remove(b.grupo); scene.remove(b.luz); });
    G.bombas.length = 0;
    G.powerUps.forEach(p => scene.remove(p.grupo));
    G.powerUps.length = 0;

    for (let l = 0; l < MAP_ROWS; l++)
        for (let c = 0; c < MAP_COLS; c++) G.mapaData[l][c] = G.mapaOriginal[l][c];

    for (const key in G.chunks)    { scene.remove(G.chunks[key]); delete G.chunks[key]; }
    for (const key in G.blocosMapa) delete G.blocosMapa[key];

    G.posJogador.linha = 1; G.posJogador.col = 1;
    G.posAlvo.set(offsetX + TAMANHO_CELULA, 0, offsetZ + TAMANHO_CELULA);
    G.grupoJogador.position.copy(G.posAlvo);
    G.ultimoCX = -999; G.ultimoCZ = -999; G.ultimoCX2 = -999; G.ultimoCZ2 = -999;
    atualizarChunks();
}
