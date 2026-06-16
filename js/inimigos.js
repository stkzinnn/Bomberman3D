import * as THREE from 'three';
import { MAP_ROWS, MAP_COLS, TAMANHO_CELULA, offsetX, offsetZ, DIRS4 } from './config.js';
import { G } from './estado.js';
import { scene } from './renderer.js';
import { animarDestruicao } from './utils.js';
import { revelarPortal } from './portal.js';
import { celulaLivre } from './mapa.js';
import { somMorteInimigo, somMorteBoss } from './som.js';

// ── Spawn ─────────────────────────────────────────────────────────────────────
export function posicaoSpawnInimigo() {
    for (let t = 0; t < 120; t++) {
        const l = 1 + Math.floor(Math.random() * (MAP_ROWS - 2));
        const c = 1 + Math.floor(Math.random() * (MAP_COLS - 2));
        if (G.mapaData[l][c] === 0 && !(l <= 3 && c <= 3)) return { l, c };
    }
    return { l: MAP_ROWS - 2, c: MAP_COLS - 2 };
}

export function posicaoSpawnPertoPortal(raio = 6) {
    if (!G.posPortal) return posicaoSpawnInimigo();
    const { linha: pl, col: pc } = G.posPortal;
    const cands = [];
    for (let dl = -raio; dl <= raio; dl++) {
        for (let dc = -raio; dc <= raio; dc++) {
            if (dl === 0 && dc === 0) continue;
            const l = pl + dl, c = pc + dc;
            if (l < 1 || l >= MAP_ROWS - 1 || c < 1 || c >= MAP_COLS - 1) continue;
            if (G.mapaData[l][c] === 0) cands.push({ l, c });
        }
    }
    if (!cands.length) return posicaoSpawnInimigo();
    return cands[Math.floor(Math.random() * cands.length)];
}

// ════ CTRL+F: TAMANHO-INIMIGOS ════
// Todos os inimigos usam o parâmetro 'sz' (= escala, default 1.0) como multiplicador.
// Cada geometria é multiplicada por sz: SphereGeometry(0.27 * sz, ...)
// Para tornar um tipo de inimigo maior/menor, mudar o campo 'escala' em NIVEL_CONFIG (config.js).
// Para alterar a cor base de um inimigo, mudar o campo 'cor' em NIVEL_CONFIG.
// ── Criação de inimigo ────────────────────────────────────────────────────────
export function criarInimigo(linha, col, tipo, hp, escala = 1.0, corBase = 0xFF3333) {
    const grupo = new THREE.Group();
    const sz = escala;

    if (tipo === 'fantasma') {
        const matCorp = new THREE.MeshStandardMaterial({
            color: corBase, roughness: 0.05, metalness: 0.0,
            transparent: true, opacity: 0.50,
            emissive: corBase, emissiveIntensity: 0.85,
        });
        const matHalo = new THREE.MeshBasicMaterial({ color: corBase, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
        const matAura = new THREE.MeshBasicMaterial({ color: corBase, transparent: true, opacity: 0.18, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false });

        const corpo = new THREE.Mesh(new THREE.SphereGeometry(0.27 * sz, 14, 10), matCorp);
        corpo.scale.set(1.0, 1.65, 1.0); corpo.position.y = 0.45 * sz; grupo.add(corpo);
        const aura = new THREE.Mesh(new THREE.SphereGeometry(0.38 * sz, 12, 8), matAura);
        aura.scale.y = 1.65; aura.position.y = 0.45 * sz; grupo.add(aura);
        const halo = new THREE.Mesh(new THREE.TorusGeometry(0.22 * sz, 0.022 * sz, 5, 18), matHalo);
        halo.position.y = 0.88 * sz; halo.rotation.x = Math.PI / 2; grupo.add(halo);

        for (let i = 0; i < 5; i++) {
            const ang = (i / 4 - 0.5) * 1.0;
            const tend = new THREE.Mesh(new THREE.ConeGeometry(0.062 * sz, 0.30 * sz, 4), matCorp);
            tend.position.set(Math.sin(ang) * 0.18 * sz, -0.16 * sz, 0);
            tend.rotation.z = ang * 0.5; tend.rotation.x = Math.PI; grupo.add(tend);
        }

        const matOlhoF = new THREE.MeshBasicMaterial({ color: 0xFFFFFF });
        const matPupF  = new THREE.MeshBasicMaterial({ color: 0x000033 });
        [[-0.10, 0.50, 0.23], [0.10, 0.50, 0.23], [0, 0.38, 0.25]].forEach(([x, y, z]) => {
            const o = new THREE.Mesh(new THREE.SphereGeometry(0.054 * sz, 7, 7), matOlhoF);
            o.position.set(x * sz, y * sz, z * sz); grupo.add(o);
            const p = new THREE.Mesh(new THREE.SphereGeometry(0.028 * sz, 5, 5), matPupF);
            p.position.set(x * sz, y * sz, (z + 0.04) * sz); grupo.add(p);
        });

        grupo.position.set(offsetX + col * TAMANHO_CELULA, 0, offsetZ + linha * TAMANHO_CELULA);
        grupo.scale.setScalar(0); scene.add(grupo);
        return {
            grupo, matCorpo: matCorp, linha, col, tipo, hp, maxHp: hp, escala,
            timerMov: Math.random() * 0.5, intervaloMov: 0.60,
            timerBomba: 99, intervaloBomba: 99,
            fase: 1, vivo: true, flashTimer: 0, spawnTimer: 0.45,
            _flashCor: corBase, _flashInt: 0.85,
            posAlvo: grupo.position.clone(),
        };
    }

    if (tipo === 'blindado') {
        const matCorp = new THREE.MeshStandardMaterial({
            color: corBase, roughness: 0.60, metalness: 0.10, emissive: corBase, emissiveIntensity: 0.15,
        });
        const matPlate = new THREE.MeshStandardMaterial({
            color: 0xBBCCDD, roughness: 0.18, metalness: 0.88,
            emissive: new THREE.Color(0x112244), emissiveIntensity: 0.30,
        });
        const matNucleo = new THREE.MeshBasicMaterial({ color: 0x44AAFF, transparent: true, opacity: 0.80, blending: THREE.AdditiveBlending, depthWrite: false });
        const matVisor  = new THREE.MeshPhongMaterial({ color: 0x002299, shininess: 220, specular: 0x3366FF, transparent: true, opacity: 0.72 });

        const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.20 * sz, 0.16 * sz, 0.34 * sz, 8), matCorp);
        torso.position.y = 0.22 * sz; grupo.add(torso);

        const armaduraGrupo = new THREE.Group();

        const capacete = new THREE.Mesh(new THREE.SphereGeometry(0.24 * sz, 14, 8), matPlate);
        capacete.scale.set(1.0, 0.84, 1.0); capacete.position.y = 0.54 * sz; armaduraGrupo.add(capacete);
        const visor = new THREE.Mesh(new THREE.BoxGeometry(0.30 * sz, 0.10 * sz, 0.06 * sz), matVisor);
        visor.position.set(0, 0.55 * sz, 0.22 * sz); armaduraGrupo.add(visor);

        const peitoral = new THREE.Mesh(new THREE.BoxGeometry(0.38 * sz, 0.28 * sz, 0.10 * sz), matPlate);
        peitoral.position.set(0, 0.22 * sz, 0.22 * sz); armaduraGrupo.add(peitoral);
        const nucleo = new THREE.Mesh(new THREE.CircleGeometry(0.075 * sz, 12), matNucleo);
        nucleo.position.set(0, 0.24 * sz, 0.28 * sz); armaduraGrupo.add(nucleo);
        const costas = new THREE.Mesh(new THREE.BoxGeometry(0.34 * sz, 0.26 * sz, 0.08 * sz), matPlate);
        costas.position.set(0, 0.22 * sz, -0.22 * sz); armaduraGrupo.add(costas);

        const ombros = new THREE.Mesh(new THREE.BoxGeometry(0.62 * sz, 0.13 * sz, 0.22 * sz), matPlate);
        ombros.position.y = 0.40 * sz; armaduraGrupo.add(ombros);

        // Escudo no braço esquerdo
        const escudoBraco = new THREE.Mesh(new THREE.BoxGeometry(0.24 * sz, 0.32 * sz, 0.06 * sz), matPlate);
        escudoBraco.position.set(-0.46 * sz, 0.22 * sz, 0.03 * sz); armaduraGrupo.add(escudoBraco);
        const cruzV = new THREE.Mesh(new THREE.BoxGeometry(0.06 * sz, 0.20 * sz, 0.05 * sz), new THREE.MeshBasicMaterial({ color: 0x4488FF }));
        cruzV.position.set(-0.46 * sz, 0.22 * sz, 0.07 * sz); armaduraGrupo.add(cruzV);
        const cruzH = new THREE.Mesh(new THREE.BoxGeometry(0.17 * sz, 0.06 * sz, 0.05 * sz), new THREE.MeshBasicMaterial({ color: 0x4488FF }));
        cruzH.position.set(-0.46 * sz, 0.24 * sz, 0.07 * sz); armaduraGrupo.add(cruzH);

        [-1, 1].forEach(s => {
            const perna = new THREE.Mesh(new THREE.BoxGeometry(0.13 * sz, 0.24 * sz, 0.13 * sz), matPlate);
            perna.position.set(s * 0.10 * sz, -0.12 * sz, 0); armaduraGrupo.add(perna);
            const pe = new THREE.Mesh(new THREE.BoxGeometry(0.14 * sz, 0.07 * sz, 0.19 * sz), matPlate);
            pe.position.set(s * 0.10 * sz, -0.27 * sz, 0.02 * sz); armaduraGrupo.add(pe);
        });

        grupo.add(armaduraGrupo);
        grupo.position.set(offsetX + col * TAMANHO_CELULA, 0, offsetZ + linha * TAMANHO_CELULA);
        grupo.scale.setScalar(0); scene.add(grupo);
        return {
            grupo, matCorpo: matCorp, armaduraGrupo, linha, col, tipo, hp, maxHp: hp, escala,
            timerMov: Math.random() * 0.7, intervaloMov: 0.80,
            timerBomba: 99, intervaloBomba: 99,
            fase: 1, vivo: true, flashTimer: 0, spawnTimer: 0.45,
            _flashCor: corBase, _flashInt: 0.15,
            posAlvo: grupo.position.clone(),
        };
    }

    if (tipo === 'explosivo') {
        const matCorp = new THREE.MeshStandardMaterial({
            color: 0x0C0C0C, roughness: 0.70, metalness: 0.05,
            emissive: corBase, emissiveIntensity: 0.28,
        });
        const matFissura = new THREE.MeshBasicMaterial({ color: corBase, transparent: true, opacity: 0.90, blending: THREE.AdditiveBlending, depthWrite: false });
        const matMecha   = new THREE.MeshStandardMaterial({ color: 0xCC4400, emissive: 0xFF3300, emissiveIntensity: 1.0, roughness: 0.35 });
        const matChama   = new THREE.MeshBasicMaterial({ color: 0xFFAA00, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false });
        const matOlhoE   = new THREE.MeshBasicMaterial({ color: 0xFF2200, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });

        const corpo = new THREE.Mesh(new THREE.SphereGeometry(0.32 * sz, 14, 10), matCorp);
        corpo.scale.y = 0.94; corpo.position.y = 0.30 * sz; grupo.add(corpo);

        [[0, 0], [55, 30], [110, 60]].forEach(([a, b]) => {
            const fiss = new THREE.Mesh(new THREE.TorusGeometry(0.26 * sz, 0.016 * sz, 4, 24), matFissura);
            fiss.position.y = 0.30 * sz;
            fiss.rotation.x = a * Math.PI / 180; fiss.rotation.z = b * Math.PI / 180;
            grupo.add(fiss);
        });

        [[-0.06, 0.60, 0.05, 0.24], [0.07, 0.58, -0.04, -0.26], [0.00, 0.61, -0.08, 0.06]].forEach(([x, y, z, rz], i) => {
            const m = new THREE.Mesh(new THREE.CylinderGeometry(0.024 * sz, 0.024 * sz, 0.22 * sz, 5), matMecha);
            m.position.set(x * sz, y * sz, z * sz); m.rotation.z = rz; grupo.add(m);
            const c = new THREE.Mesh(new THREE.SphereGeometry(0.050 * sz, 6, 6), matChama);
            c.position.set((x + Math.sin(rz) * 0.13) * sz, (y + 0.17) * sz, z * sz); grupo.add(c);
        });

        [-1, 1].forEach(s => {
            const olho = new THREE.Mesh(new THREE.SphereGeometry(0.062 * sz, 7, 5), matOlhoE);
            olho.scale.set(1.1, 0.38, 0.5);
            olho.position.set(s * 0.11 * sz, 0.36 * sz, 0.28 * sz);
            olho.rotation.z = s * 0.38; grupo.add(olho);
        });
        const boca = new THREE.Mesh(new THREE.TorusGeometry(0.09 * sz, 0.016 * sz, 4, 12, Math.PI), matOlhoE);
        boca.position.set(0, 0.22 * sz, 0.29 * sz);
        boca.rotation.x = Math.PI / 2; boca.rotation.y = Math.PI; grupo.add(boca);

        grupo.position.set(offsetX + col * TAMANHO_CELULA, 0, offsetZ + linha * TAMANHO_CELULA);
        grupo.scale.setScalar(0); scene.add(grupo);
        return {
            grupo, matCorpo: matCorp, linha, col, tipo, hp, maxHp: hp, escala,
            timerMov: Math.random() * 0.6, intervaloMov: 0.65,
            timerBomba: 99, intervaloBomba: 99,
            fase: 1, vivo: true, flashTimer: 0, spawnTimer: 0.45,
            _flashCor: corBase, _flashInt: 0.28,
            posAlvo: grupo.position.clone(),
        };
    }

    if (tipo === 'perseguidor') {
        const matCorpo = new THREE.MeshStandardMaterial({
            color: corBase, roughness: 0.14, metalness: 0.78, emissive: corBase, emissiveIntensity: 0.52,
        });
        const matLamina = new THREE.MeshStandardMaterial({
            color: corBase, roughness: 0.08, metalness: 0.92, emissive: corBase, emissiveIntensity: 0.88,
            transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false,
        });
        const matOlho = new THREE.MeshBasicMaterial({ color: 0xFF0000, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
        const matAura = new THREE.MeshBasicMaterial({ color: corBase, transparent: true, opacity: 0.12, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false });

        const nucleo = new THREE.Mesh(new THREE.OctahedronGeometry(0.28 * sz, 0), matCorpo);
        nucleo.position.y = 0.38 * sz; grupo.add(nucleo);

        for (let i = 0; i < 4; i++) {
            const ang = (i / 4) * Math.PI * 2;
            const lamina = new THREE.Mesh(new THREE.BoxGeometry(0.36 * sz, 0.30 * sz, 0.04 * sz), matLamina);
            lamina.position.set(Math.cos(ang) * 0.26 * sz, 0.38 * sz, Math.sin(ang) * 0.26 * sz);
            lamina.rotation.y = ang + Math.PI / 2; grupo.add(lamina);
        }

        const olho = new THREE.Mesh(new THREE.SphereGeometry(0.11 * sz, 12, 10), matOlho);
        olho.scale.z = 0.45; olho.position.set(0, 0.38 * sz, 0.30 * sz); grupo.add(olho);

        [0.14, 0.20, 0.28].forEach((r, i) => {
            const matR = new THREE.MeshBasicMaterial({ color: 0xFF2200, transparent: true, opacity: 0.42 - i * 0.12, blending: THREE.AdditiveBlending, depthWrite: false });
            const anel = new THREE.Mesh(new THREE.TorusGeometry(r * sz, 0.012 * sz, 4, 18), matR);
            anel.position.set(0, 0.38 * sz, 0.28 * sz); anel.rotation.x = Math.PI / 2; grupo.add(anel);
        });

        const auraM = new THREE.Mesh(new THREE.OctahedronGeometry(0.44 * sz, 0), matAura);
        auraM.position.y = 0.38 * sz; grupo.add(auraM);

        grupo.position.set(offsetX + col * TAMANHO_CELULA, 0, offsetZ + linha * TAMANHO_CELULA);
        grupo.scale.setScalar(0); scene.add(grupo);
        return {
            grupo, matCorpo, linha, col, tipo, hp, maxHp: hp, escala,
            timerMov: Math.random() * 0.4, intervaloMov: 0.52,
            timerBomba: 3.5, intervaloBomba: 5.0,
            fase: 1, vivo: true, flashTimer: 0, spawnTimer: 0.45,
            _flashCor: corBase, _flashInt: 0.52,
            posAlvo: grupo.position.clone(),
        };
    }

    // ── Goblin (random / normal / rapido) ────────────────────────────────────
    const matCorpo  = new THREE.MeshStandardMaterial({ color: corBase, roughness: 0.72, metalness: 0.0, emissive: corBase, emissiveIntensity: 0.20 });
    const matEscuro = new THREE.MeshStandardMaterial({ color: 0x0A0A14, roughness: 0.85 });
    const matOlho   = new THREE.MeshBasicMaterial({ color: 0xFFFF00 });
    const matPup    = new THREE.MeshBasicMaterial({ color: 0x060606 });

    // Cabeça
    const cabeca = new THREE.Mesh(new THREE.SphereGeometry(0.27 * sz, 14, 10), matCorpo);
    cabeca.scale.set(1.06, 0.94, 1.0); cabeca.position.y = 0.52 * sz; grupo.add(cabeca);

    // Orelhas pontiagudas
    [-1, 1].forEach(s => {
        const or = new THREE.Mesh(new THREE.ConeGeometry(0.072 * sz, 0.21 * sz, 5), matCorpo);
        or.position.set(s * 0.27 * sz, 0.60 * sz, 0); or.rotation.z = s * (Math.PI / 2 - 0.36); grupo.add(or);
    });
    const chifre = new THREE.Mesh(new THREE.ConeGeometry(0.036 * sz, 0.13 * sz, 5), matCorpo);
    chifre.position.set(0, 0.77 * sz, 0); grupo.add(chifre);

    // Olhos
    [-1, 1].forEach(s => {
        const o = new THREE.Mesh(new THREE.SphereGeometry(0.078 * sz, 8, 8), matOlho);
        o.position.set(s * 0.10 * sz, 0.54 * sz, 0.23 * sz); grupo.add(o);
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.040 * sz, 6, 6), matPup);
        p.position.set(s * 0.10 * sz, 0.54 * sz, 0.295 * sz); grupo.add(p);
    });

    // Torso (barril) + cintura
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * sz, 0.17 * sz, 0.26 * sz, 8), matCorpo);
    torso.position.y = 0.19 * sz; grupo.add(torso);
    const cintura = new THREE.Mesh(new THREE.CylinderGeometry(0.17 * sz, 0.14 * sz, 0.12 * sz, 8), matEscuro);
    cintura.position.y = 0.02 * sz; grupo.add(cintura);

    // Pernas + pés
    [-1, 1].forEach(s => {
        const perna = new THREE.Mesh(new THREE.CylinderGeometry(0.068 * sz, 0.052 * sz, 0.22 * sz, 6), matCorpo);
        perna.position.set(s * 0.10 * sz, -0.16 * sz, 0); grupo.add(perna);
        const pe = new THREE.Mesh(new THREE.BoxGeometry(0.11 * sz, 0.07 * sz, 0.18 * sz), matEscuro);
        pe.position.set(s * 0.10 * sz, -0.29 * sz, 0.03 * sz); grupo.add(pe);
    });

    // Braços + mãos + garras
    [-1, 1].forEach(s => {
        const braco = new THREE.Mesh(new THREE.CylinderGeometry(0.054 * sz, 0.040 * sz, 0.24 * sz, 6), matCorpo);
        braco.position.set(s * 0.36 * sz, 0.15 * sz, 0); braco.rotation.z = s * 0.62; grupo.add(braco);
        const mao = new THREE.Mesh(new THREE.SphereGeometry(0.058 * sz, 6, 6), matCorpo);
        mao.position.set(s * 0.48 * sz, 0.07 * sz, 0); grupo.add(mao);
        const garra = new THREE.Mesh(new THREE.ConeGeometry(0.020 * sz, 0.07 * sz, 4), matEscuro);
        garra.position.set(s * 0.54 * sz, 0.04 * sz, 0.04 * sz);
        garra.rotation.z = s * 0.5; garra.rotation.x = 0.6; grupo.add(garra);
    });

    grupo.position.set(offsetX + col * TAMANHO_CELULA, 0, offsetZ + linha * TAMANHO_CELULA);
    grupo.scale.setScalar(0); scene.add(grupo);
    return {
        grupo, matCorpo, linha, col, tipo, hp, maxHp: hp, escala,
        timerMov: Math.random() * 0.6, intervaloMov: 0.72,
        timerBomba: 99, intervaloBomba: 99,
        fase: 1, vivo: true, flashTimer: 0, spawnTimer: 0.45,
        _flashCor: corBase, _flashInt: 0.20,
        posAlvo: grupo.position.clone(),
    };
}

// ── Criação de boss ───────────────────────────────────────────────────────────
export function criarBoss(linha, col, tipo, hp, cor) {
    const grupo = new THREE.Group();
    const sz    = tipo === 'rei' ? 1.0 : 0.76;

    const matCorpo = new THREE.MeshStandardMaterial({
        color: cor, roughness: 0.28, metalness: 0.55, emissive: cor, emissiveIntensity: 0.50,
    });
    const corpo = new THREE.Mesh(new THREE.SphereGeometry(0.62 * sz, 22, 18), matCorpo);
    corpo.scale.y = 0.88;
    corpo.position.y = 0.64 * sz;
    corpo.castShadow = true;
    grupo.add(corpo);

    const matPico  = new THREE.MeshStandardMaterial({ color: cor, emissive: cor, emissiveIntensity: 0.90, roughness: 0.12, metalness: 0.70 });
    const nPicos   = tipo === 'rei' ? 7 : 5;
    for (let i = 0; i < nPicos; i++) {
        const ang  = (i / nPicos) * Math.PI * 2;
        const pico = new THREE.Mesh(new THREE.ConeGeometry(0.09 * sz, 0.44 * sz, 5), matPico);
        const r    = 0.44 * sz;
        pico.position.set(Math.cos(ang) * r, 1.10 * sz + (i % 2 === 0 ? 0.14 * sz : 0), Math.sin(ang) * r);
        pico.rotation.z = Math.cos(ang) * 0.28;
        pico.rotation.x = Math.sin(ang) * 0.28;
        grupo.add(pico);
    }

    const matOlho    = new THREE.MeshBasicMaterial({ color: 0xFFFF00 });
    const matPupBoss = new THREE.MeshBasicMaterial({ color: 0xFF1100 });
    [-1, 1].forEach(s => {
        const o = new THREE.Mesh(new THREE.SphereGeometry(0.13 * sz, 10, 10), matOlho);
        o.position.set(s * 0.23 * sz, 0.70 * sz, 0.55 * sz);
        grupo.add(o);
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.07 * sz, 8, 8), matPupBoss);
        p.position.set(s * 0.23 * sz, 0.70 * sz, 0.62 * sz);
        grupo.add(p);
    });

    const matAnel = new THREE.MeshStandardMaterial({ color: cor, emissive: cor, emissiveIntensity: 1.5, roughness: 0.08 });
    const anel    = new THREE.Mesh(new THREE.TorusGeometry(0.95 * sz, 0.065 * sz, 8, 36), matAnel);
    anel.position.y  = 0.60 * sz;
    anel.rotation.x  = Math.PI / 2.8;
    grupo.add(anel);

    const matAuraBoss = new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: 0.22, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false });
    const auraBoss    = new THREE.Mesh(new THREE.SphereGeometry(1.15 * sz, 20, 20), matAuraBoss);
    auraBoss.position.y = 0.60 * sz;
    grupo.add(auraBoss);

    const luzBoss = new THREE.PointLight(cor, 7.0, 16);
    luzBoss.position.y = 0.7 * sz;
    grupo.add(luzBoss);

    grupo.position.set(offsetX + col * TAMANHO_CELULA, 0, offsetZ + linha * TAMANHO_CELULA);
    grupo.scale.setScalar(0);
    scene.add(grupo);

    G.bossHPMax = hp;

    return {
        grupo, matCorpo, anel, auraBoss, luzBoss,
        linha, col, tipo, hp, maxHp: hp, escala: sz,
        timerMov: 1.5,
        intervaloMov: tipo === 'rei' ? 0.45 : 1.1,
        timerBomba: 3.5, intervaloBomba: tipo === 'rei' ? 2.8 : 5.0,
        fase: 1, vivo: true, flashTimer: 0, spawnTimer: 0.65,
        _flashCor: cor, _flashInt: 0.50,
        posAlvo: grupo.position.clone(),
    };
}

// ════ CTRL+F: PATHFINDING ════
// O pathfinding usa BFS (Breadth-First Search) no grid do mapa.
// Apenas inimigos do tipo 'perseguidor', 'golem' e 'rei' usam BFS.
// Os outros tipos (goblin/normal/rapido/explosivo/blindado) movem-se aleatoriamente.
// O fantasma move-se em direção ao jogador em linha reta (ignora paredes tipo 2).
// Para trocar um tipo para BFS, adicionar o seu tipo à condição em moverInimigo().
// Para desligar o BFS e tornar todos aleatórios, comentar o bloco 'if (ini.tipo === perseguidor...)'.
// ── Pathfinding BFS para perseguidores ────────────────────────────────────────
function bfsProxPasso(ini) {
    const sl = ini.linha, sc = ini.col;
    const tl = G.posJogador.linha, tc = G.posJogador.col;
    if (sl === tl && sc === tc) return null;

    const livre = (l, c) =>
        l >= 0 && l < MAP_ROWS && c >= 0 && c < MAP_COLS && G.mapaData[l][c] === 0;

    const visited = new Uint8Array(MAP_ROWS * MAP_COLS);
    visited[sl * MAP_COLS + sc] = 1;
    const queue = [];

    for (const d of DIRS4) {
        const nl = sl + d.dl, nc = sc + d.dc;
        if (nl === tl && nc === tc) return d;
        if (nl < 0 || nl >= MAP_ROWS || nc < 0 || nc >= MAP_COLS) continue;
        if (!livre(nl, nc) || visited[nl * MAP_COLS + nc]) continue;
        visited[nl * MAP_COLS + nc] = 1;
        queue.push([nl, nc, d.dl, d.dc]);
    }

    while (queue.length) {
        const [l, c, fdl, fdc] = queue.shift();
        for (const d of DIRS4) {
            const nl = l + d.dl, nc = c + d.dc;
            if (nl === tl && nc === tc) return { dl: fdl, dc: fdc };
            if (nl < 0 || nl >= MAP_ROWS || nc < 0 || nc >= MAP_COLS) continue;
            if (visited[nl * MAP_COLS + nc] || !livre(nl, nc)) continue;
            visited[nl * MAP_COLS + nc] = 1;
            queue.push([nl, nc, fdl, fdc]);
        }
    }
    return null;
}

// ════ CTRL+F: VELOCIDADE-INIMIGOS ════
// A velocidade de cada inimigo é controlada por 'intervaloMov' (segundos entre passos).
// Menor = mais rápido. Valores por tipo (definidos em criarInimigo/criarBoss):
//   goblin/normal  → intervaloMov: 0.72s
//   goblin/rapido  → intervaloMov: 0.52s  (perseguidor usa este, mas com BFS)
//   explosivo      → intervaloMov: 0.65s
//   blindado       → intervaloMov: 0.80s  (mais lento — tem armadura)
//   fantasma       → intervaloMov: 0.60s
//   perseguidor    → intervaloMov: 0.52s
//   boss golem     → intervaloMov: 1.10s
//   boss rei f1    → intervaloMov: 0.45s
//   boss rei f2    → intervaloMov: 0.36s  (muda em atualizarBoss quando hp≤6)
//   boss rei f3    → intervaloMov: 0.20s  (muda em atualizarBoss quando hp≤3)
// Para tornar TODOS os inimigos mais rápidos, reduzir intervaloMov aqui e em criarBoss.
// ── Movimento de inimigo ──────────────────────────────────────────────────────
export function moverInimigo(ini, delta) {
    ini.timerMov -= delta;
    if (ini.timerMov > 0) return;
    ini.timerMov = ini.intervaloMov;

    const livre    = (l, c) => l >= 0 && l < MAP_ROWS && c >= 0 && c < MAP_COLS && G.mapaData[l][c] === 0;
    const passavel = (l, c) => l >= 0 && l < MAP_ROWS && c >= 0 && c < MAP_COLS && G.mapaData[l][c] !== 1;

    let dl = 0, dc = 0;

    if (ini.tipo === 'perseguidor' || ini.tipo === 'golem' || ini.tipo === 'rei') {
        const passo = bfsProxPasso(ini);
        if (passo) { dl = passo.dl; dc = passo.dc; }
        else {
            const opts = DIRS4.filter(d => livre(ini.linha + d.dl, ini.col + d.dc));
            if (!opts.length) return;
            const r = opts[Math.floor(Math.random() * opts.length)];
            dl = r.dl; dc = r.dc;
        }
    } else if (ini.tipo === 'fantasma') {
        const dL = G.posJogador.linha - ini.linha;
        const dC = G.posJogador.col   - ini.col;
        if (Math.abs(dL) >= Math.abs(dC)) { dl = Math.sign(dL); dc = 0; }
        else                               { dl = 0; dc = Math.sign(dC); }
        if (!passavel(ini.linha + dl, ini.col + dc)) {
            const opts = DIRS4.filter(d => passavel(ini.linha + d.dl, ini.col + d.dc));
            if (!opts.length) return;
            const r = opts[Math.floor(Math.random() * opts.length)];
            dl = r.dl; dc = r.dc;
        }
    } else {
        const opts = DIRS4.filter(d => livre(ini.linha + d.dl, ini.col + d.dc));
        if (!opts.length) return;
        const r = opts[Math.floor(Math.random() * opts.length)];
        dl = r.dl; dc = r.dc;
    }

    const podeIr = ini.tipo === 'fantasma' ? passavel : livre;
    if (!podeIr(ini.linha + dl, ini.col + dc)) return;
    ini.linha += dl; ini.col += dc;
    const nx = offsetX + ini.col * TAMANHO_CELULA, nz = offsetZ + ini.linha * TAMANHO_CELULA;
    if (ini.posAlvo) ini.posAlvo.set(nx, 0, nz);
    else ini.grupo.position.set(nx, 0, nz);
    if (dc !== 0) ini.grupo.rotation.y = dc > 0 ? 0 : Math.PI;
    if (dl !== 0) ini.grupo.rotation.y = dl > 0 ? -Math.PI / 2 : Math.PI / 2;
}

// ════ CTRL+F: BOSS-FASES ════
// O boss 'rei' (nível 5) tem 3 fases, ativadas pela sua HP restante:
//   Fase 1 (hp > 6)  → cor original (definida em NIVEL_CONFIG), intervaloMov=0.45s, intervaloBomba=2.8s
//   Fase 2 (hp ≤ 6)  → cor 0xFF2200 (vermelho), intervaloMov=0.36s  (fica mais rápido)
//   Fase 3 (hp ≤ 3)  → cor 0xFFFFFF (branco brilhante), intervaloMov=0.20s, intervaloBomba=2.2s
// Para mudar quando muda de fase, alterar os limiares 'boss.hp <= 6' e 'boss.hp <= 3'.
// Para mudar a cor de cada fase, alterar os 0xFF2200 / 0xFFFFFF em atualizarBoss().
// O boss 'golem' (nível 4) não tem fases — apenas uma intensidade que pulsa com Math.sin.
// ── Atualização do boss ───────────────────────────────────────────────────────
export function atualizarBoss(boss, delta) {
    if (boss.anel) {
        boss.anel.rotation.z += delta * 2.4;
        boss.anel.rotation.y += delta * 1.2;
    }
    if (boss.auraBoss) {
        boss.auraBoss.material.opacity = 0.16 + Math.sin(G.tempoTotal * 4.5) * 0.10;
        boss.auraBoss.scale.setScalar(1 + Math.sin(G.tempoTotal * 3.2) * 0.07);
    }
    if (boss.luzBoss) {
        boss.luzBoss.intensity = 6.0 + Math.sin(G.tempoTotal * 6) * 2.5;
    }
    boss.grupo.position.y = Math.sin(G.tempoTotal * 1.8) * 0.22;

    boss.timerBomba -= delta;
    if (boss.timerBomba <= 0) {
        boss.timerBomba = boss.intervaloBomba;
        colocarBombaNaPosicao(boss.linha, boss.col);
    }

    if (boss.tipo === 'rei') {
        if (boss.hp <= 6 && boss.fase === 1) {
            boss.fase = 2;
            boss.matCorpo.color.set(0xFF2200); boss.matCorpo.emissive.set(0xFF1100);
            if (boss.anel)    { boss.anel.material.color.set(0xFF2200); boss.anel.material.emissive.set(0xFF2200); }
            if (boss.luzBoss)   boss.luzBoss.color.set(0xFF2200);
            boss.intervaloMov = 0.36;
            boss._flashCor    = 0xFF1100;
        }
        if (boss.hp <= 3 && boss.fase === 2) {
            boss.fase = 3;
            boss.matCorpo.color.set(0xFFFFFF); boss.matCorpo.emissive.set(0xFFFFFF);
            boss.matCorpo.emissiveIntensity = 1.0;
            if (boss.anel)    { boss.anel.material.color.set(0xFFFFFF); boss.anel.material.emissive.set(0xFFFFFF); }
            if (boss.luzBoss)   boss.luzBoss.color.set(0xFFFFFF);
            boss.intervaloMov  = 0.20;
            boss.intervaloBomba = 2.2;
            boss._flashCor     = 0xFFFFFF;
            boss._flashInt     = 1.0;
        }
    }
}

// Bomba colocada por boss (não chama nenhuma função de bombas.js)
export function colocarBombaNaPosicao(linha, col) {
    const grp = new THREE.Group();
    const esf = new THREE.Mesh(
        new THREE.SphereGeometry(0.20, 8, 8),
        new THREE.MeshPhongMaterial({ color: 0x330000, shininess: 80 })
    );
    grp.add(esf);
    grp.position.set(offsetX + col * TAMANHO_CELULA, 0, offsetZ + linha * TAMANHO_CELULA);
    scene.add(grp);
    const lB = new THREE.PointLight(0xFF3300, G.estadoLuzes.ponto ? 1.0 : 0, 4);
    lB.position.copy(grp.position); lB.position.y += 0.3;
    scene.add(lB);
    G.bombas.push({ grupo: grp, luz: lB, linha, col, tempo: 0, duracao: 2.5, explodiu: false, deBoss: true, raio: 2 });
}

function _particulasMorte(x, z, cor) {
    const N = 20;
    const c3 = new THREE.Color(cor);
    const positions  = new Float32Array(N * 3);
    const colors     = new Float32Array(N * 3);
    const velocidades = [];
    for (let i = 0; i < N; i++) {
        positions[i*3] = x; positions[i*3+1] = 0.35; positions[i*3+2] = z;
        const ang = Math.random() * Math.PI * 2;
        const spd = 1.8 + Math.random() * 4.0;
        velocidades.push({ x: Math.cos(ang) * spd, y: 1.8 + Math.random() * 3.0, z: Math.sin(ang) * spd });
        colors[i*3]   = Math.min(1, c3.r + (Math.random() - 0.5) * 0.4);
        colors[i*3+1] = Math.min(1, c3.g + (Math.random() - 0.5) * 0.4);
        colors[i*3+2] = Math.min(1, c3.b + (Math.random() - 0.5) * 0.4);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color',    new THREE.BufferAttribute(colors, 3));
    const mat = new THREE.PointsMaterial({ size: 0.20, vertexColors: true, transparent: true, opacity: 1.0, depthWrite: false, sizeAttenuation: true });
    const pts = new THREE.Points(geo, mat);
    scene.add(pts);
    G.particulasExplosao.push({ pts, vel: velocidades, pos: geo.attributes.position, vida: 0 });
}

// ════ CTRL+F: PONTOS-INIMIGO ════
// Pontos ganhos ao matar cada tipo de inimigo (tabela _PONTOS_INIMIGO abaixo):
//   normal / rapido  → 100 pts
//   perseguidor      → 150 pts
//   fantasma         → 150 pts
//   explosivo        → 150 pts
//   blindado         → 200 pts
//   golem (boss 4)   → 500 pts
//   rei   (boss 5)   → 1000 pts
// Para alterar os pontos de um tipo, mudar o valor na tabela _PONTOS_INIMIGO.
// Bónus de tempo ao terminar o nível: 500 + Math.floor(G.timerNivel) * 10 (em niveis.js).
// ── Morte de inimigo ──────────────────────────────────────────────────────────
const _PONTOS_INIMIGO = { normal: 100, rapido: 100, perseguidor: 150, fantasma: 150, blindado: 200, explosivo: 150, golem: 500, rei: 1000 };

export function matarInimigo(ini) {
    if (!ini.vivo) return;
    ini.vivo = false;
    G.pontuacao += _PONTOS_INIMIGO[ini.tipo] || 100;
    const _scoreEl = document.getElementById('hud-score');
    if (_scoreEl) _scoreEl.textContent = String(G.pontuacao).padStart(7, '0');
    _particulasMorte(ini.grupo.position.x, ini.grupo.position.z, ini._flashCor);
    animarDestruicao(ini.grupo);
    const idx = G.inimigos.indexOf(ini);
    if (idx !== -1) G.inimigos.splice(idx, 1);

    const _iniEl = document.getElementById('hud-inimigos');
    if (_iniEl) { const n = G.inimigos.filter(e => e.vivo).length; _iniEl.textContent = n > 0 ? `👾 ${n}` : ''; }

    if (ini.tipo === 'golem') {
        somMorteBoss();
        G.posPortal = { linha: ini.linha, col: ini.col };
        revelarPortal();
    } else if (ini.tipo === 'rei') {
        somMorteBoss();
        G.timerAtivo = false;
        if (G.pontuacao > G.highScore) {
            G.highScore = G.pontuacao;
            localStorage.setItem('bomberman-hs', String(G.highScore));
        }
        G.estadoJogo = 'vitoria';
        const _vs = document.getElementById('vitoria-score');
        if (_vs) _vs.textContent = `PONTUAÇÃO FINAL: ${String(G.pontuacao).padStart(7, '0')}`;
        const _vh = document.getElementById('vitoria-hs');
        if (_vh) _vh.textContent = `RECORDE: ${String(G.highScore).padStart(7, '0')}`;
        document.getElementById('overlay-vitoria')?.classList.remove('hidden');
    } else if (ini.tipo === 'explosivo') {
        somMorteInimigo();
        // Explosão em cadeia: shake + partículas extra
        G.shakeTimer = 0.35; G.shakeMag = 0.30;
        _particulasMorte(ini.grupo.position.x, ini.grupo.position.z, 0xFF4400);
        _particulasMorte(ini.grupo.position.x, ini.grupo.position.z, 0xFFAA00);
        // Dano ao jogador se estiver adjacente e não invencível
        const dL = Math.abs(G.posJogador.linha - ini.linha);
        const dC = Math.abs(G.posJogador.col   - ini.col);
        if (dL <= 1 && dC <= 1 && G.invencivelTimer <= 0 && G.estadoJogo === 'jogo') {
            G.invencivelTimer = 1.5;
            G.vidas--;
            if (G.vidas <= 0) G.estadoJogo = 'game-over';
        }
    } else {
        somMorteInimigo();
    }
}

export function atualizarArmaduraBlinados() {
    for (const ini of G.inimigos) {
        if (!ini.vivo || ini.tipo !== 'blindado') continue;
        if (ini.armaduraGrupo && ini.hp < ini.maxHp) {
            ini.armaduraGrupo.visible = false;
        }
    }
}

// Hit flash + spawn animation aplicados a cada frame
export function atualizarFlashInimigos(delta) {
    for (const ini of G.inimigos) {
        if (!ini.vivo) continue;

        // Spawn pop-in
        if (ini.spawnTimer > 0) {
            ini.spawnTimer -= delta;
            const t = 1 - Math.max(0, ini.spawnTimer) / 0.45;
            const s = t < 0.6 ? t / 0.6 : 1 + Math.sin((t - 0.6) / 0.4 * Math.PI) * 0.18;
            ini.grupo.scale.setScalar(Math.max(0, s));
        } else if (ini.grupo.scale.x < 1) {
            ini.grupo.scale.setScalar(1);
        }

        // Hit flash
        if (ini.flashTimer > 0) {
            ini.flashTimer -= delta;
            ini.matCorpo.emissive.setHex(0xFFFFFF);
            ini.matCorpo.emissiveIntensity = 2.2;
        } else {
            ini.matCorpo.emissive.setHex(ini._flashCor);
            ini.matCorpo.emissiveIntensity = ini._flashInt;
        }
    }
}
