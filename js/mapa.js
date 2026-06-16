import * as THREE from 'three';
import {
    MAP_COLS, MAP_ROWS, TAMANHO_CELULA, offsetX, offsetZ,
    CHUNK_SIZE, RENDER_DIST, TEMAS,
} from './config.js';
import { G } from './estado.js';
import { scene } from './renderer.js';

// ════ CTRL+F: GERACAO-MAPA ════
// Geração procedural do mapa. Valores do array:
//   0 → célula livre   1 → bloco fixo (parede/pilar)   2 → bloco destrutível
// Regras:
//   - Borda exterior → sempre parede (tipo 1)
//   - Posições pares (l%2==0 && c%2==0) → pilares fixos (grelha de Bomberman)
//   - Resto → destrutível com probabilidade 0.22 + bónus de distância ao centro
//     (aumentar 0.22 → mais blocos destrutíveis; diminuir → mapa mais aberto)
// As 3×3 células do canto superior-esquerdo são sempre limpas (zona de spawn P1).
export function gerarMapa(cols, rows) {
    const m = Array.from({ length: rows }, () => new Array(cols).fill(0));
    for (let l = 0; l < rows; l++) {
        for (let c = 0; c < cols; c++) {
            if (l === 0 || l === rows - 1 || c === 0 || c === cols - 1) {
                m[l][c] = 1;
            } else if (l % 2 === 0 && c % 2 === 0) {
                m[l][c] = 1;
            } else {
                const dx = Math.abs(c - cols / 2) / (cols / 2);
                const dz = Math.abs(l - rows / 2) / (rows / 2);
                m[l][c] = Math.random() < 0.22 + (dx + dz) * 0.08 ? 2 : 0;
            }
        }
    }
    for (let l = 1; l <= 3; l++) for (let c = 1; c <= 3; c++) m[l][c] = 0;
    return m;
}

// ════ CTRL+F: PILARES-TEMA ════
// Obstáculos fixos decorativos — um modelo diferente por nível:
//   nível 1 → cristal de gelo (CylinderGeometry + ConeGeometry translúcidos)
//   nível 2 → árvore (tronco CylinderGeometry + copas ConeGeometry)
//   nível 3 → pirâmide egípcia (ConeGeometry 4 lados + capstone OctahedronGeometry)
//   nível 4 → pilar vulcânico com veios de lava (TorusGeometry emissivo)
//   nível 5 → obelisco de cristal galáctico (BoxGeometry + anéis TorusGeometry)
// Para mudar o tamanho de um pilar, alterar os parâmetros das geometrias dentro
// do if/else if correspondente ao nível (nivel === 1, 2, 3, 4, 5).
function criarPilarTematico(nivel, tema) {
    const grupo = new THREE.Group();

    // Base plana que cobre ~90% da célula — indica ao jogador que é obstáculo
    const BASE_W = TAMANHO_CELULA * 0.92;
    const _baseCor = tema?.blocoColor ?? tema?.geloColor ?? 0x4455AA;
    const matBase = new THREE.MeshStandardMaterial({
        color:             _baseCor,
        roughness:         tema?.pilarRough        ?? 0.85,
        metalness:         tema?.pilarMetalness     ?? 0.0,
        emissive:          new THREE.Color(tema?.pilarEmissive ?? 0x000000),
        emissiveIntensity: tema?.pilarEmissiveInt   ?? 0.0,
    });
    const base = new THREE.Mesh(new THREE.BoxGeometry(BASE_W, 0.40, BASE_W), matBase);
    base.position.y = -0.25;   // world y: -0.45 (flush w/ floor) → -0.05 (pedestal top)
    base.castShadow   = true;
    base.receiveShadow = true;
    grupo.add(base);

    if (nivel === 1) {
        // Cristal de gelo
        const matC = new THREE.MeshPhysicalMaterial({
            map: G.texBlocoTema, normalMap: G.texNormalTema, roughnessMap: G.texRoughnessTema,
            color: new THREE.Color(tema.geloColor), transmission: tema.geloTrans,
            roughness: tema.geloRough, metalness: tema.geloMetal ?? 0.0,
            thickness: tema.geloThick, ior: tema.geloIor,
            attenuationColor: new THREE.Color(tema.geloAttenCol), attenuationDistance: tema.geloAttenDist,
            emissive: new THREE.Color(tema.geloEmissive), emissiveIntensity: tema.geloEmissiveInt,
        });
        const corpo = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 1.05, 6), matC);
        corpo.position.y = 0.52; grupo.add(corpo);
        const ponta = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.52, 6), matC);
        ponta.position.y = 1.31; grupo.add(ponta);
        const offsets = [{ x: 0.28, z: 0.10, ry: 0.3 }, { x: -0.24, z: -0.08, ry: -0.4 }, { x: 0.06, z: -0.28, ry: 0.8 }];
        offsets.forEach(o => {
            const mini = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.38, 6), matC);
            mini.position.set(o.x, 0.30, o.z);
            mini.rotation.z = o.ry;
            grupo.add(mini);
        });

    } else if (nivel === 2) {
        // Árvore
        const matTronco = new THREE.MeshStandardMaterial({ color: 0x4A2810, roughness: 0.96 });
        const tronco = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 0.55, 8), matTronco);
        tronco.position.y = 0.27; grupo.add(tronco);
        const matFolha = new THREE.MeshStandardMaterial({ color: 0x1A6B1A, roughness: 0.88, emissive: new THREE.Color(0x0A2A0A), emissiveIntensity: 0.14 });
        [[0.55, 0.38, 0.48], [0.82, 0.30, 0.38], [1.06, 0.22, 0.28]].forEach(([y, r, h]) => {
            const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h + 0.08, 7), matFolha);
            cone.position.y = y; grupo.add(cone);
        });
        const matTopo = new THREE.MeshStandardMaterial({ color: 0x228B22, roughness: 0.85, emissive: new THREE.Color(0x0F3A0F), emissiveIntensity: 0.18 });
        const topo = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), matTopo);
        topo.position.y = 1.28; grupo.add(topo);

    } else if (nivel === 3) {
        // Pirâmide egípcia
        const matPedra = new THREE.MeshStandardMaterial({ color: 0xC8A84B, roughness: 0.92, emissive: new THREE.Color(0x3A2400), emissiveIntensity: 0.10 });
        const base = new THREE.Mesh(new THREE.BoxGeometry(TAMANHO_CELULA * 0.88, 0.10, TAMANHO_CELULA * 0.88), matPedra);
        base.position.y = 0.05; grupo.add(base);
        const piramide = new THREE.Mesh(new THREE.ConeGeometry(0.56, 1.10, 4), matPedra);
        piramide.position.y = 0.65; piramide.rotation.y = Math.PI / 4; grupo.add(piramide);
        const matOuro = new THREE.MeshStandardMaterial({ color: 0xFFDD00, roughness: 0.20, metalness: 0.80, emissive: new THREE.Color(0xAA6600), emissiveIntensity: 0.35 });
        const capstone = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), matOuro);
        capstone.position.y = 1.26; grupo.add(capstone);

    } else if (nivel === 4) {
        // Pilar de rocha vulcânica com lava
        const matRocha = new THREE.MeshStandardMaterial({ color: 0x1A0A00, roughness: 0.96, metalness: 0.04 });
        const matLava  = new THREE.MeshStandardMaterial({ color: 0xFF2200, roughness: 0.75, emissive: new THREE.Color(0xFF1100), emissiveIntensity: 1.2 });
        const corpo = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.42, 0.95, 7), matRocha);
        corpo.position.y = 0.47; grupo.add(corpo);
        const topo = new THREE.Mesh(new THREE.ConeGeometry(0.30, 0.35, 6), matRocha);
        topo.position.y = 1.12; grupo.add(topo);
        const veio = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 4, 10), matLava);
        veio.position.y = 0.52; veio.rotation.x = Math.PI / 2; grupo.add(veio);
        const veio2 = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.032, 4, 8), matLava);
        veio2.position.y = 0.82; veio2.rotation.x = Math.PI / 2; grupo.add(veio2);

    } else if (nivel === 5) {
        // Obelisco de cristal galáctico
        const matCristal = new THREE.MeshStandardMaterial({ color: 0x110033, roughness: 0.10, metalness: 0.70, emissive: new THREE.Color(0x6600FF), emissiveIntensity: 0.85 });
        const matAnel = new THREE.MeshBasicMaterial({ color: 0x8800FF, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false });
        const corpo = new THREE.Mesh(new THREE.BoxGeometry(0.26, 1.15, 0.26), matCristal);
        corpo.position.y = 0.57; corpo.rotation.y = Math.PI / 4; grupo.add(corpo);
        const cristalTopo = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), matCristal);
        cristalTopo.position.y = 1.32; grupo.add(cristalTopo);
        [0.45, 0.80].forEach(y => {
            const anel = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 5, 14), matAnel);
            anel.position.y = y; anel.rotation.x = Math.PI / 2; grupo.add(anel);
        });
    }

    grupo.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    return grupo;
}

// ── Geometrias partilhadas — criadas uma vez no carregamento do módulo ─────────
const _geoParede   = new THREE.BoxGeometry(TAMANHO_CELULA, TAMANHO_CELULA * 1.1, TAMANHO_CELULA);
const _geoDest     = new THREE.BoxGeometry(TAMANHO_CELULA * 0.96, TAMANHO_CELULA * 0.96, TAMANHO_CELULA * 0.96);
const _matFallback = new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.0 });

// ── Bloco individual ──────────────────────────────────────────────────────────
export function criarBlocoMesh(tipo, l, c) {
    const isParede = l === 0 || l === MAP_ROWS - 1 || c === 0 || c === MAP_COLS - 1;

    if (tipo === 1 && isParede) {
        const mesh = new THREE.Mesh(_geoParede, G.matParede ?? _matFallback);
        mesh.position.set(offsetX + c * TAMANHO_CELULA, 0.05, offsetZ + l * TAMANHO_CELULA);
        mesh.receiveShadow = true;
        mesh.userData = { tipo, linha: l, col: c, destrutivel: false };
        return mesh;
    }

    if (tipo === 1) {
        const grupo = criarPilarTematico(G.nivelAtual, TEMAS[G.nivelAtual]);
        grupo.position.set(offsetX + c * TAMANHO_CELULA, 0, offsetZ + l * TAMANHO_CELULA);
        grupo.userData = { tipo, linha: l, col: c, destrutivel: false };
        return grupo;
    }

    const mesh = new THREE.Mesh(_geoDest, G.matDest ?? _matFallback);
    mesh.position.set(offsetX + c * TAMANHO_CELULA, -0.05, offsetZ + l * TAMANHO_CELULA);
    mesh.receiveShadow = true;
    mesh.userData = { tipo, linha: l, col: c, destrutivel: true };
    return mesh;
}

// ── Sistema de chunks ─────────────────────────────────────────────────────────
export function criarChunk(cx, cz) {
    const key = `${cx}_${cz}`;
    if (G.chunks[key]) return;

    const grupo = new THREE.Group();
    const sC = cx * CHUNK_SIZE;
    const sL = cz * CHUNK_SIZE;

    for (let l = sL; l < sL + CHUNK_SIZE; l++) {
        for (let c = sC; c < sC + CHUNK_SIZE; c++) {
            if (l < 0 || l >= MAP_ROWS || c < 0 || c >= MAP_COLS) continue;
            const tipo = G.mapaData[l][c];
            if (tipo === 0) continue;
            const bloco = criarBlocoMesh(tipo, l, c);
            grupo.add(bloco);
            G.blocosMapa[`${l}_${c}`] = bloco;
        }
    }

    scene.add(grupo);
    G.chunks[key] = grupo;
}

export function atualizarChunks() {
    const playerCX = Math.floor(G.posJogador.col  / CHUNK_SIZE);
    const playerCZ = Math.floor(G.posJogador.linha / CHUNK_SIZE);

    // Em 1v1 também rastreamos o chunk do P2
    const p2CX = G.modo1v1 ? Math.floor(G.posJogador2.col  / CHUNK_SIZE) : playerCX;
    const p2CZ = G.modo1v1 ? Math.floor(G.posJogador2.linha / CHUNK_SIZE) : playerCZ;

    // Early-return: nenhum jogador mudou de chunk
    if (playerCX === G.ultimoCX && playerCZ === G.ultimoCZ &&
        p2CX    === G.ultimoCX2  && p2CZ    === G.ultimoCZ2) return;

    G.ultimoCX  = playerCX;  G.ultimoCZ  = playerCZ;
    G.ultimoCX2 = p2CX;      G.ultimoCZ2 = p2CZ;

    // Criar chunks em redor de P1
    for (let dz = -RENDER_DIST; dz <= RENDER_DIST; dz++) {
        for (let dx = -RENDER_DIST; dx <= RENDER_DIST; dx++) {
            const cx = playerCX + dx, cz = playerCZ + dz;
            if (cx >= 0 && cz >= 0) criarChunk(cx, cz);
        }
    }

    // Em 1v1, também criar chunks em redor de P2
    if (G.modo1v1) {
        for (let dz = -RENDER_DIST; dz <= RENDER_DIST; dz++) {
            for (let dx = -RENDER_DIST; dx <= RENDER_DIST; dx++) {
                const cx = p2CX + dx, cz = p2CZ + dz;
                if (cx >= 0 && cz >= 0) criarChunk(cx, cz);
            }
        }
    }

    // Visibilidade: visível se está perto de P1 OU (em 1v1) perto de P2
    for (const key in G.chunks) {
        const [cx, cz] = key.split('_').map(Number);
        const nearP1 = Math.abs(cx - playerCX) <= RENDER_DIST && Math.abs(cz - playerCZ) <= RENDER_DIST;
        const nearP2 = G.modo1v1 && Math.abs(cx - p2CX) <= RENDER_DIST && Math.abs(cz - p2CZ) <= RENDER_DIST;
        G.chunks[key].visible = nearP1 || nearP2;
    }
}

// ── Chão ──────────────────────────────────────────────────────────────────────
export function criarChao() {
    if (G.chaoMesh) {
        scene.remove(G.chaoMesh);
        G.chaoMesh.geometry.dispose();
        G.chaoMesh.material.dispose();
        G.chaoMesh = null;
    }
    const tema = TEMAS[G.nivelAtual] || null;
    const geo  = new THREE.PlaneGeometry(MAP_COLS * TAMANHO_CELULA + 4, MAP_ROWS * TAMANHO_CELULA + 4);

    let mat;
    const isRefletivo = G.nivelAtual === 1 || G.nivelAtual === 5;
    if (isRefletivo && tema) {
        mat = new THREE.MeshPhysicalMaterial({
            color: tema.chaoColor, roughness: 0.06, metalness: 0.80,
            emissive: new THREE.Color(tema.chaoEmissive || 0x000000),
            emissiveIntensity: tema.chaoEmissiveInt || 0,
            envMap: G.ambienteEnvMap || null,
            envMapIntensity: G.ambienteEnvMap ? 1.4 : 0,
            reflectivity: 0.9,
        });
    } else if (tema) {
        mat = new THREE.MeshStandardMaterial({
            color: tema.chaoColor, roughness: tema.chaoRough, metalness: tema.chaoMetal || 0,
            emissive: new THREE.Color(tema.chaoEmissive || 0x000000),
            emissiveIntensity: tema.chaoEmissiveInt || 0,
        });
    } else {
        mat = new THREE.MeshStandardMaterial({ roughness: 0.44, metalness: 0.0 });
    }

    G.chaoMesh = new THREE.Mesh(geo, mat);
    G.chaoMesh.rotation.x = -Math.PI / 2;
    G.chaoMesh.position.y = -0.5;
    G.chaoMesh.receiveShadow = true;
    scene.add(G.chaoMesh);
}

// ── Query de mapa (usada por jogador e inimigos) ───────────────────────────────
export function celulaLivre(linha, col) {
    if (linha < 0 || linha >= MAP_ROWS || col < 0 || col >= MAP_COLS) return false;
    return G.mapaData[linha][col] === 0;
}
