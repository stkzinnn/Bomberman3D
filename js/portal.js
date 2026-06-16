import * as THREE from 'three';
import { MAP_ROWS, MAP_COLS, TAMANHO_CELULA, offsetX, offsetZ } from './config.js';
import { G } from './estado.js';
import { scene } from './renderer.js';
import { somPortal } from './som.js';

export function escolherBlocoPortal() {
    // Preferir quadrante inferior-direito (oposto ao spawn do jogador em (1,1))
    const minL = Math.floor(MAP_ROWS * 0.55);
    const minC = Math.floor(MAP_COLS * 0.55);
    let cands = [];
    for (let l = minL; l < MAP_ROWS - 1; l++)
        for (let c = minC; c < MAP_COLS - 1; c++)
            if (G.mapaData[l][c] === 2) cands.push({ l, c });
    // Fallback para qualquer bloco destrutível se não houver no quadrante
    if (!cands.length) {
        for (let l = 1; l < MAP_ROWS - 1; l++)
            for (let c = 1; c < MAP_COLS - 1; c++)
                if (G.mapaData[l][c] === 2 && !(l <= 3 && c <= 3)) cands.push({ l, c });
    }
    if (!cands.length) return;
    const p = cands[Math.floor(Math.random() * cands.length)];
    G.posPortal = { linha: p.l, col: p.c };
}

// ════ CTRL+F: PORTAL-COR ════
// O portal usa dois objetos:
//   TorusGeometry(0.36, 0.10, ...) → anel exterior (cor 0x00FFCC = ciano)
//   CircleGeometry(0.28, ...)      → disco central semitransparente
//   PointLight(0x00FFCC, 4.5, 8)  → luz de ponto que pulsa em main.js
// Para mudar a cor do portal, alterar os três 0x00FFCC para outra cor hex.
// Para mudar o tamanho: primeiro argumento do TorusGeometry (raio) e do CircleGeometry.
export function revelarPortal() {
    if (G.portalGrupo) return;
    const wx = offsetX + G.posPortal.col   * TAMANHO_CELULA;
    const wz = offsetZ + G.posPortal.linha * TAMANHO_CELULA;

    G.portalGrupo = new THREE.Group();

    const anel = new THREE.Mesh(
        new THREE.TorusGeometry(0.36, 0.10, 10, 28),
        new THREE.MeshStandardMaterial({ color: 0x00FFCC, emissive: 0x00FFCC, emissiveIntensity: 1.5, roughness: 0.1 })
    );
    anel.rotation.x = Math.PI / 2;
    G.portalGrupo.add(anel);

    const disco = new THREE.Mesh(
        new THREE.CircleGeometry(0.28, 24),
        new THREE.MeshBasicMaterial({
            color: 0x00FFCC, transparent: true, opacity: 0.55,
            blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        })
    );
    disco.rotation.x = -Math.PI / 2;
    G.portalGrupo.add(disco);

    G.portalGrupo.position.set(wx, 0.05, wz);
    scene.add(G.portalGrupo);
    somPortal();

    G.portalLuz = new THREE.PointLight(0x00FFCC, 4.5, 8);
    G.portalLuz.position.set(wx, 0.9, wz);
    scene.add(G.portalLuz);
}

export function removerPortal() {
    if (G.portalGrupo) { scene.remove(G.portalGrupo); G.portalGrupo = null; }
    if (G.portalLuz)   { scene.remove(G.portalLuz);   G.portalLuz   = null; }
    G.posPortal = null;
}

// ════ CTRL+F: PORTAL-ANIMACAO ════
// O portal roda em torno do eixo Y a 2.2 rad/s e a luz pulsa com Math.sin().
// Para alterar a velocidade de rotação, mudar delta * 2.2.
// Para alterar o pulso da luz, mudar os valores 4.0 e 0.8 no Math.sin.
// Chamado a cada frame pelo loop principal
export function animarPortal(delta, tempoTotal) {
    if (!G.portalGrupo) return;
    G.portalGrupo.rotation.y += delta * 2.2;
    if (G.portalLuz) G.portalLuz.intensity = 4.0 + Math.sin(tempoTotal * 5) * 0.8;
}
