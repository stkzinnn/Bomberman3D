import * as THREE from 'three';
import { MAP_ROWS, MAP_COLS, TAMANHO_CELULA, offsetX, offsetZ, DIRS4 } from './config.js';
import { G } from './estado.js';
import { scene } from './renderer.js';
import { animarDestruicao } from './utils.js';
import { matarInimigo } from './inimigos.js';
import { revelarPortal } from './portal.js';
import { somColocarBomba, somExplosao } from './som.js';
import { mostrarNumeroDano, atualizarHUD } from './ui.js';
import { flashDanoJogador, flashDanoJogador2 } from './jogador.js';

// ── Colocar bomba (pelo jogador) ──────────────────────────────────────────────
export function colocarBomba() {
    const { linha, col } = G.posJogador;
    if (G.bombas.find(b => !b.explodiu && b.linha === linha && b.col === col)) return;
    if (G.bombas.filter(b => !b.explodiu).length >= G.upgrades.maxBombas) return;

    const grupo = new THREE.Group();
    const esfera = new THREE.Mesh(
        new THREE.SphereGeometry(0.3, 16, 16),
        new THREE.MeshPhongMaterial({ color: 0x111111, shininess: 120, specular: 0x555555 })
    );
    esfera.castShadow = true;
    grupo.add(esfera);

    const mecha = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.03, 0.3, 8),
        new THREE.MeshStandardMaterial({ color: 0x8B4513 })
    );
    mecha.position.set(0.05, 0.35, 0);
    mecha.rotation.z = 0.3;
    grupo.add(mecha);

    grupo.position.set(offsetX + col * TAMANHO_CELULA, 0, offsetZ + linha * TAMANHO_CELULA);
    scene.add(grupo);

    const luzBomba = new THREE.PointLight(0xff6600, G.estadoLuzes.ponto ? 1.5 : 0, 4);
    luzBomba.position.copy(grupo.position);
    luzBomba.position.y += 0.5;
    scene.add(luzBomba);

    G.bombas.push({
        grupo, luz: luzBomba, linha, col, tempo: 0,
        // ════ CTRL+F: TIMER-BOMBA ════
        // 3.0s normal | 2.0s com upgrade timerRapido | 999s com bomba RC (detona manualmente)
        duracao: G.upgrades.bombaRC ? 999 : (G.upgrades.timerRapido ? 2.0 : 3.0),
        explodiu: false, rc: G.upgrades.bombaRC,
    });
    somColocarBomba();
}

// ── Explosão ──────────────────────────────────────────────────────────────────
export function explodirBomba(bomba) {
    bomba.explodiu = true;
    scene.remove(bomba.grupo);
    bomba.luz.intensity = G.estadoLuzes.ponto ? 8 : 0;
    bomba.luz.color.set(0xff4400);
    bomba.luz.distance = 8;

    const raios        = [];
    const raioExplosao = bomba.raio ?? G.upgrades.raio;
    const matRaio = new THREE.MeshStandardMaterial({ color: 0xff6600, emissive: 0xff3300, emissiveIntensity: 1 });
    const geoRaio = new THREE.BoxGeometry(TAMANHO_CELULA * 0.9, 0.2, TAMANHO_CELULA * 0.9);
    let killsNaExplosao = 0;

    const atingirCelula = (lR, cR) => {
        const raio = new THREE.Mesh(geoRaio, matRaio);
        raio.position.set(offsetX + cR * TAMANHO_CELULA, 0.1, offsetZ + lR * TAMANHO_CELULA);
        scene.add(raio);
        raios.push(raio);
        G.inimigos
            .filter(e => e.vivo && e.linha === lR && e.col === cR
                && !(bomba.deBoss && (e.tipo === 'golem' || e.tipo === 'rei')))
            .forEach(e => {
                e.hp--; e.flashTimer = 0.13;
                const pos = e.grupo.position.clone(); pos.y += 0.9;
                mostrarNumeroDano(pos, G.camaraAtiva, 1);
                if (e.hp <= 0) { matarInimigo(e); killsNaExplosao++; }
            });
        // Dano ao jogador se estiver na célula e não invencível
        if (G.posJogador.linha === lR && G.posJogador.col === cR && G.invencivelTimer <= 0 && !G.upgrades.escudo) {
            G.invencivelTimer = 1.5;
            G.vidas = Math.max(0, G.vidas - 1);
            flashDanoJogador();
            atualizarHUD();
        }
        // 1v1: dano ao jogador 2
        if (G.modo1v1 && G.posJogador2.linha === lR && G.posJogador2.col === cR && G.invencivelTimer2 <= 0) {
            G.invencivelTimer2 = 1.5;
            G.vidas2 = Math.max(0, G.vidas2 - 1);
            flashDanoJogador2();
        }
    };

    atingirCelula(bomba.linha, bomba.col);

    DIRS4.forEach(dir => {
        for (let r = 1; r <= raioExplosao; r++) {
            const lR = bomba.linha + dir.dl * r;
            const cR = bomba.col   + dir.dc * r;
            if (lR < 0 || lR >= MAP_ROWS || cR < 0 || cR >= MAP_COLS) break;
            if (G.mapaData[lR][cR] === 1) break;

            atingirCelula(lR, cR);

            if (G.mapaData[lR][cR] === 2) {
                G.mapaData[lR][cR] = 0;
                const bloco = G.blocosMapa[`${lR}_${cR}`];
                if (bloco) {
                    delete G.blocosMapa[`${lR}_${cR}`];
                    animarDestruicao(bloco);
                    if (G.posPortal && !G.portalGrupo && G.posPortal.linha === lR && G.posPortal.col === cR)
                        revelarPortal();
                    // Chance de largar power-up
                    if (Math.random() < 0.28) spawnPowerUp(lR, cR);
                }
                if (!G.upgrades.bombaPerfurante) break; // perfurante continua
            }
        }
    });

    // Combo de kills — bónus de pontos proporcional
    if (killsNaExplosao >= 2) {
        G.pontuacao += killsNaExplosao * 50;
        const _el = document.getElementById('hud-score');
        if (_el) _el.textContent = String(G.pontuacao).padStart(7, '0');
        mostrarCombo(killsNaExplosao);
    }

    const cx = offsetX + bomba.col   * TAMANHO_CELULA;
    const cz = offsetZ + bomba.linha * TAMANHO_CELULA;
    criarParticulasExplosao(cx, 0.5, cz);
    somExplosao();
    G.shakeTimer = 0.30;
    G.shakeMag   = 0.22;

    setTimeout(() => {
        raios.forEach(r => scene.remove(r));
        scene.remove(bomba.luz);
        const idx = G.bombas.indexOf(bomba);
        if (idx !== -1) G.bombas.splice(idx, 1);
    }, 800);
}

// ── Partículas de explosão ────────────────────────────────────────────────────
export function criarParticulasExplosao(cx, cy, cz) {
    const N         = 28;
    const positions = new Float32Array(N * 3);
    const colors    = new Float32Array(N * 3);
    const velocidades = [];

    for (let i = 0; i < N; i++) {
        positions[i*3] = cx; positions[i*3+1] = cy + 0.3; positions[i*3+2] = cz;

        const ang   = Math.random() * Math.PI * 2;
        const elev  = Math.random() * Math.PI * 0.6;
        const speed = 2.5 + Math.random() * 5.5;
        velocidades.push({
            x: Math.cos(ang) * Math.cos(elev) * speed,
            y: Math.sin(elev) * speed + 1.5,
            z: Math.sin(ang) * Math.cos(elev) * speed,
        });

        const t = Math.random();
        colors[i*3]   = 1.0;
        colors[i*3+1] = t < 0.4 ? 0.85 - t * 0.5 : 0.65 - (t - 0.4) * 1.0;
        colors[i*3+2] = t < 0.25 ? 0.6 - t * 2 : 0;
        colors[i*3+1] = Math.max(0, colors[i*3+1]);
        colors[i*3+2] = Math.max(0, colors[i*3+2]);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color',    new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
        size: 0.28, vertexColors: true,
        transparent: true, opacity: 1.0,
        depthWrite: false, sizeAttenuation: true,
    });

    const pts = new THREE.Points(geo, mat);
    scene.add(pts);
    G.particulasExplosao.push({ pts, vel: velocidades, pos: geo.attributes.position, vida: 0 });
}

// ── Detonar todas as bombas RC ────────────────────────────────────────────────
export function detonarRC() {
    G.bombas.filter(b => !b.explodiu && b.rc).forEach(b => explodirBomba(b));
}

// ── Bomba do Jogador 2 (modo 1v1) ─────────────────────────────────────────────
export function colocarBombaP2() {
    const { linha, col } = G.posJogador2;
    if (G.bombasP2.find(b => !b.explodiu && b.linha === linha && b.col === col)) return;
    if (G.bombasP2.filter(b => !b.explodiu).length >= G.upgradesP2.maxBombas) return;

    const grupo = new THREE.Group();
    const esfera = new THREE.Mesh(
        new THREE.SphereGeometry(0.3, 16, 16),
        new THREE.MeshPhongMaterial({ color: 0x330000, shininess: 120, specular: 0x885544 })
    );
    esfera.castShadow = true;
    grupo.add(esfera);

    const mecha = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.03, 0.3, 8),
        new THREE.MeshStandardMaterial({ color: 0xAA3311 })
    );
    mecha.position.set(0.05, 0.35, 0);
    mecha.rotation.z = 0.3;
    grupo.add(mecha);

    grupo.position.set(offsetX + col * TAMANHO_CELULA, 0, offsetZ + linha * TAMANHO_CELULA);
    scene.add(grupo);

    const luzBomba = new THREE.PointLight(0xff2200, G.estadoLuzes.ponto ? 1.5 : 0, 4);
    luzBomba.position.copy(grupo.position);
    luzBomba.position.y += 0.5;
    scene.add(luzBomba);

    G.bombasP2.push({
        grupo, luz: luzBomba, linha, col, tempo: 0,
        duracao: 3.0,
        explodiu: false, rc: false,
    });
    somColocarBomba();
}

export function explodirBombaP2(bomba) {
    bomba.explodiu = true;
    scene.remove(bomba.grupo);
    bomba.luz.intensity = G.estadoLuzes.ponto ? 8 : 0;
    bomba.luz.color.set(0xff4400);
    bomba.luz.distance = 8;

    const raios = [];
    const raioExplosao = bomba.raio ?? G.upgradesP2.raio;
    const matRaio = new THREE.MeshStandardMaterial({ color: 0xff3300, emissive: 0xff1100, emissiveIntensity: 1 });
    const geoRaio = new THREE.BoxGeometry(TAMANHO_CELULA * 0.9, 0.2, TAMANHO_CELULA * 0.9);

    const atingirCelula2 = (lR, cR) => {
        const raio = new THREE.Mesh(geoRaio, matRaio);
        raio.position.set(offsetX + cR * TAMANHO_CELULA, 0.1, offsetZ + lR * TAMANHO_CELULA);
        scene.add(raio);
        raios.push(raio);
        // Dano a inimigos
        G.inimigos
            .filter(e => e.vivo && e.linha === lR && e.col === cR)
            .forEach(e => {
                e.hp--; e.flashTimer = 0.13;
                const pos = e.grupo.position.clone(); pos.y += 0.9;
                mostrarNumeroDano(pos, G.camaraAtiva, 1);
                if (e.hp <= 0) matarInimigo(e);
            });
        // Dano ao jogador 1
        if (G.posJogador.linha === lR && G.posJogador.col === cR && G.invencivelTimer <= 0 && !G.upgrades.escudo) {
            G.invencivelTimer = 1.5;
            G.vidas = Math.max(0, G.vidas - 1);
            flashDanoJogador();
            atualizarHUD();
        }
        // Dano ao jogador 2 (auto-dano incluído)
        if (G.posJogador2.linha === lR && G.posJogador2.col === cR && G.invencivelTimer2 <= 0) {
            G.invencivelTimer2 = 1.5;
            G.vidas2 = Math.max(0, G.vidas2 - 1);
            flashDanoJogador2();
        }
    };

    atingirCelula2(bomba.linha, bomba.col);

    DIRS4.forEach(dir => {
        for (let r = 1; r <= raioExplosao; r++) {
            const lR = bomba.linha + dir.dl * r;
            const cR = bomba.col   + dir.dc * r;
            if (lR < 0 || lR >= MAP_ROWS || cR < 0 || cR >= MAP_COLS) break;
            if (G.mapaData[lR][cR] === 1) break;
            atingirCelula2(lR, cR);
            if (G.mapaData[lR][cR] === 2) {
                G.mapaData[lR][cR] = 0;
                const bloco = G.blocosMapa[`${lR}_${cR}`];
                if (bloco) {
                    delete G.blocosMapa[`${lR}_${cR}`];
                    animarDestruicao(bloco);
                }
                break;
            }
        }
    });

    const cx = offsetX + bomba.col   * TAMANHO_CELULA;
    const cz = offsetZ + bomba.linha * TAMANHO_CELULA;
    criarParticulasExplosao(cx, 0.5, cz);
    somExplosao();
    G.shakeTimer = 0.30;
    G.shakeMag   = 0.22;

    setTimeout(() => {
        raios.forEach(r => scene.remove(r));
        scene.remove(bomba.luz);
        const idx = G.bombasP2.indexOf(bomba);
        if (idx !== -1) G.bombasP2.splice(idx, 1);
    }, 800);
}

export function detonarRCP2() {
    G.bombasP2.filter(b => !b.explodiu && b.rc).forEach(b => explodirBombaP2(b));
}

// ── Combo de kills ────────────────────────────────────────────────────────────
function mostrarCombo(n) {
    const div = document.createElement('div');
    div.textContent = n >= 3 ? `🔥 ${n}x COMBO ULTRA!` : `✨ ${n}x COMBO!`;
    div.style.cssText = `
        position:fixed; left:50%; top:30%; transform:translate(-50%,-50%);
        color:${n >= 3 ? '#FF6600' : '#FFDD00'};
        font-size:${n >= 3 ? 34 : 26}px; font-weight:bold;
        font-family:'Courier New',monospace; pointer-events:none; z-index:250;
        text-shadow:0 0 18px ${n >= 3 ? '#FF3300' : '#FFAA00'},1px 1px 0 #000;
        animation:dano-float 1.1s ease-out forwards;
    `;
    document.body.appendChild(div);
    setTimeout(() => div.remove(), 1150);
}

// ── Spawn de power-up ─────────────────────────────────────────────────────────
const TIPOS_PU = ['coracao', 'bomba', 'vel'];
const COR_PU   = { coracao: 0xFF3366, bomba: 0x111111, vel: 0x44FFCC };
const EMOJI_PU = { coracao: '❤', bomba: '💣', vel: '⚡' };

function spawnPowerUp(l, c) {
    if (G.powerUps.some(p => p.linha === l && p.col === c)) return;
    const tipo = TIPOS_PU[Math.floor(Math.random() * TIPOS_PU.length)];
    const cor  = COR_PU[tipo];

    const grupo = new THREE.Group();
    const esfera = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 10, 8),
        new THREE.MeshStandardMaterial({ color: cor, emissive: new THREE.Color(cor), emissiveIntensity: 0.80, roughness: 0.2 })
    );
    grupo.add(esfera);
    // Anel externo
    const anel = new THREE.Mesh(
        new THREE.TorusGeometry(0.28, 0.04, 5, 14),
        new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: 0.70, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    anel.rotation.x = Math.PI / 2; grupo.add(anel);
    grupo.position.set(offsetX + c * TAMANHO_CELULA, 0.22, offsetZ + l * TAMANHO_CELULA);
    scene.add(grupo);
    G.powerUps.push({ grupo, linha: l, col: c, tipo });
}

export function atualizarPowerUps(t) {
    for (const p of G.powerUps) {
        p.grupo.position.y = 0.22 + Math.sin(t * 3.5 + p.col) * 0.08;
        p.grupo.rotation.y = t * 1.8;
    }
}

export function verificarPowerUps() {
    for (let i = G.powerUps.length - 1; i >= 0; i--) {
        const p = G.powerUps[i];
        if (p.linha !== G.posJogador.linha || p.col !== G.posJogador.col) continue;
        scene.remove(p.grupo);
        G.powerUps.splice(i, 1);
        // Aplicar efeito
        if (p.tipo === 'coracao') G.vidas = Math.min(G.vidas + 1, 5);
        if (p.tipo === 'bomba')   G.upgrades.maxBombas = Math.min(G.upgrades.maxBombas + 1, 4);
        if (p.tipo === 'vel')     G.upgrades.vel = Math.min(G.upgrades.vel * 1.15, 2.5);
        atualizarHUD();
        // Flash de recolha
        const div = document.createElement('div');
        div.textContent = `+${EMOJI_PU[p.tipo]}`;
        div.style.cssText = `position:fixed;left:50%;top:45%;transform:translate(-50%,-50%);color:#FFDD00;font-size:30px;font-weight:bold;font-family:'Courier New',monospace;pointer-events:none;z-index:250;text-shadow:0 0 12px #FFAA00;animation:dano-float 1s ease-out forwards;`;
        document.body.appendChild(div);
        setTimeout(() => div.remove(), 1050);
    }
}

// ── Ghost bomb (preview) ──────────────────────────────────────────────────────
let _ghost = null;

function _criarGhost() {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(
        new THREE.SphereGeometry(0.30, 14, 14),
        new THREE.MeshPhongMaterial({ color: 0x444444, transparent: true, opacity: 0.30, depthWrite: false })
    ));
    scene.add(g);
    _ghost = g;
}

export function atualizarGhostBomba(tempoTotal) {
    if (G.estadoJogo !== 'jogo') {
        if (_ghost) { _ghost.visible = false; } return;
    }
    const { linha, col } = G.posJogador;
    const ocupada  = G.bombas.some(b => !b.explodiu && b.linha === linha && b.col === col);
    const lotada   = G.bombas.filter(b => !b.explodiu).length >= G.upgrades.maxBombas;
    if (ocupada || lotada) { if (_ghost) _ghost.visible = false; return; }
    if (!_ghost) _criarGhost();
    _ghost.visible = true;
    _ghost.position.set(
        offsetX + col  * TAMANHO_CELULA,
        0.05 + Math.sin(tempoTotal * 4) * 0.04,
        offsetZ + linha * TAMANHO_CELULA
    );
    _ghost.scale.setScalar(0.90 + Math.sin(tempoTotal * 4) * 0.05);
}

export function atualizarParticulasExplosao(delta) {
    const MAX_VIDA = 0.90;
    for (let i = G.particulasExplosao.length - 1; i >= 0; i--) {
        const p = G.particulasExplosao[i];
        p.vida += delta;
        p.pts.material.opacity = Math.max(0, 1 - (p.vida / MAX_VIDA) ** 1.8);

        const arr = p.pos.array;
        for (let j = 0; j < p.vel.length; j++) {
            p.vel[j].y -= 12 * delta;
            arr[j*3]   += p.vel[j].x * delta;
            arr[j*3+1] += p.vel[j].y * delta;
            arr[j*3+2] += p.vel[j].z * delta;
        }
        p.pos.needsUpdate = true;

        if (p.vida >= MAX_VIDA) {
            scene.remove(p.pts);
            p.pts.geometry.dispose();
            p.pts.material.dispose();
            G.particulasExplosao.splice(i, 1);
        }
    }
}
