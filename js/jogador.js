import * as THREE from 'three';
import { TAMANHO_CELULA, offsetX, offsetZ } from './config.js';
import { G } from './estado.js';
import { scene } from './renderer.js';
import { celulaLivre } from './mapa.js';

// Refs privadas para animação — preenchidas por criarJogador()
let _aura, _matAura, _luzAura, _bracoEsq, _bracoDir, _pernaE, _pernaD;
let _matBranco, _matAzul, _playerFlashTimer = 0;
let _morrendoTimer = 0, _morrendoTotal = 0.55, _morrendoCb = null;

export function criarJogador() {
    const grupoJogador = new THREE.Group();

    // ════ CTRL+F: COR-JOGADOR-P1 ════
    // Materiais do Jogador 1. Mudar 'color' altera a cor da peça correspondente.
    // matBranco → capacete, torso, braços, mãos
    // matAzul   → calções, pernas
    // matPreto  → botas
    const matBranco = new THREE.MeshStandardMaterial({ color: 0xEEEEEE, roughness: 0.44, metalness: 0.0, emissive: 0x000000 });
    const matAzul   = new THREE.MeshStandardMaterial({ color: 0x1A44CC, roughness: 0.42, metalness: 0.0, emissive: 0x000000 });
    const matPreto  = new THREE.MeshStandardMaterial({ color: 0x080818, roughness: 0.36, metalness: 0.08 });

    // ════ CTRL+F: TAMANHO-JOGADOR ════
    // Para escalar o boneco inteiro de uma vez:  grupoJogador.scale.setScalar(1.5)
    // Cada peça é uma geometria independente — alterar os parâmetros muda só essa peça:
    //   SphereGeometry(raio, segH, segV)
    //   BoxGeometry(largura, altura, profundidade)
    //   CylinderGeometry(raioTopo, raioBase, altura, segmentos)
    const capacete = new THREE.Mesh(new THREE.SphereGeometry(0.30, 20, 16), matBranco);
    capacete.scale.set(1.05, 1.02, 1.05);
    capacete.position.y = 0.62;
    capacete.castShadow = true;
    grupoJogador.add(capacete);

    const viseira = new THREE.Mesh(
        new THREE.BoxGeometry(0.40, 0.14, 0.05),
        new THREE.MeshPhongMaterial({ color: 0x06060F, shininess: 230, specular: 0x2233BB })
    );
    viseira.position.set(0, 0.58, 0.27);
    grupoJogador.add(viseira);

    const geoOlho        = new THREE.SphereGeometry(0.08, 12, 10);
    const matOlhoBranco  = new THREE.MeshPhongMaterial({ color: 0xFFFFFF, shininess: 200, specular: 0xFFFFFF });
    const olhoE = new THREE.Mesh(geoOlho, matOlhoBranco);
    const olhoD = new THREE.Mesh(geoOlho, matOlhoBranco);
    olhoE.position.set(-0.11, 0.62, 0.23);
    olhoD.position.set( 0.11, 0.62, 0.23);
    grupoJogador.add(olhoE, olhoD);

    const matPupila = new THREE.MeshPhongMaterial({ color: 0x050510 });
    const pupilaE   = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), matPupila);
    const pupilaD   = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), matPupila);
    pupilaE.position.set(-0.11, 0.62, 0.30);
    pupilaD.position.set( 0.11, 0.62, 0.30);
    grupoJogador.add(pupilaE, pupilaD);

    const hasteAnt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.018, 0.20, 6),
        new THREE.MeshPhongMaterial({ color: 0xBBBBBB })
    );
    hasteAnt.position.set(0.09, 0.88, 0);
    grupoJogador.add(hasteAnt);

    const pontaAnt = new THREE.Mesh(
        new THREE.SphereGeometry(0.052, 8, 8),
        new THREE.MeshPhongMaterial({ color: 0xFF2244, emissive: 0xFF0033, emissiveIntensity: 0.8, shininess: 140 })
    );
    pontaAnt.position.set(0.09, 0.99, 0);
    grupoJogador.add(pontaAnt);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.36, 0.44), matBranco);
    torso.position.y = 0.20;
    torso.castShadow = true;
    grupoJogador.add(torso);

    const calcoes = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.22, 0.42), matAzul);
    calcoes.position.y = -0.04;
    calcoes.castShadow = true;
    grupoJogador.add(calcoes);

    const geoLeg  = new THREE.CylinderGeometry(0.09, 0.08, 0.22, 8);
    const pernaE  = new THREE.Mesh(geoLeg, matAzul);
    const pernaD  = new THREE.Mesh(geoLeg, matAzul);
    pernaE.position.set(-0.13, -0.26, 0);
    pernaD.position.set( 0.13, -0.26, 0);
    pernaE.castShadow = true; pernaD.castShadow = true;
    grupoJogador.add(pernaE, pernaD);

    const geoPe = new THREE.BoxGeometry(0.15, 0.09, 0.22);
    const peE   = new THREE.Mesh(geoPe, matPreto);
    const peD   = new THREE.Mesh(geoPe, matPreto);
    peE.position.set(-0.13, -0.41, 0.03);
    peD.position.set( 0.13, -0.41, 0.03);
    grupoJogador.add(peE, peD);

    const bracoEsq = new THREE.Group();
    bracoEsq.position.set(-0.33, 0.28, 0);
    bracoEsq.rotation.z = Math.PI / 9;
    const meshBracoE = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.080, 0.30, 8), matBranco);
    meshBracoE.position.y = -0.15;
    meshBracoE.castShadow = true;
    bracoEsq.add(meshBracoE);
    grupoJogador.add(bracoEsq);

    const bracoDir = new THREE.Group();
    bracoDir.position.set( 0.33, 0.28, 0);
    bracoDir.rotation.z = -Math.PI / 9;
    const meshBracoD = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.080, 0.30, 8), matBranco);
    meshBracoD.position.y = -0.15;
    meshBracoD.castShadow = true;
    bracoDir.add(meshBracoD);
    grupoJogador.add(bracoDir);

    const geoMao = new THREE.SphereGeometry(0.09, 10, 10);
    const maoE   = new THREE.Mesh(geoMao, matBranco);
    const maoD   = new THREE.Mesh(geoMao, matBranco);
    maoE.position.set(-0.38, 0.06, 0);
    maoD.position.set( 0.38, 0.06, 0);
    grupoJogador.add(maoE, maoD);

    const matAura = new THREE.MeshBasicMaterial({
        color: 0x00AAFF, transparent: true, opacity: 0.16,
        side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const aura = new THREE.Mesh(new THREE.SphereGeometry(0.92, 20, 20), matAura);
    aura.position.y = 0.15;
    grupoJogador.add(aura);

    const luzAura = new THREE.PointLight(0x00AAFF, 2.5, 4);
    luzAura.position.y = 0.3;
    grupoJogador.add(luzAura);

    // Posição de spawn
    G.posAlvo.set(offsetX + TAMANHO_CELULA, 0, offsetZ + TAMANHO_CELULA);
    grupoJogador.position.copy(G.posAlvo);
    scene.add(grupoJogador);

    // Guardar refs para animarJogador
    G.grupoJogador = grupoJogador;
    _aura    = aura;
    _matAura = matAura;
    _luzAura = luzAura;
    _bracoEsq = bracoEsq;
    _bracoDir = bracoDir;
    _pernaE   = pernaE;
    _pernaD   = pernaD;
    _matBranco = matBranco;
    _matAzul   = matAzul;
    _playerFlashTimer = 0;
}

export function flashDanoJogador() {
    _playerFlashTimer = 0.28;
}

// ── Jogador 2 ─────────────────────────────────────────────────────────────────
let _matRed, _matDarkRed, _bracoEsqP2, _bracoDirP2, _pernaEP2, _pernaDp2;
let _p2FlashTimer = 0, _p2MorrendoTimer = 0, _p2MorrendoCb = null;
const _p2MorrendoTotal = 0.55;

export function criarJogador2() {
    if (G.grupoJogador2) { scene.remove(G.grupoJogador2); G.grupoJogador2 = null; }

    const grupo = new THREE.Group();
    // ════ CTRL+F: COR-JOGADOR-P2 ════
    // Materiais do Jogador 2 (vermelho). Mudar 'color' altera a cor da peça.
    // matRed     → capacete, torso, braços, mãos
    // matDarkRed → calções, pernas
    // matBlack   → botas
    const matRed    = new THREE.MeshStandardMaterial({ color: 0xDD1100, roughness: 0.44, metalness: 0.0, emissive: 0x000000 });
    const matDarkRed= new THREE.MeshStandardMaterial({ color: 0x880800, roughness: 0.42, metalness: 0.0, emissive: 0x000000 });
    const matBlack  = new THREE.MeshStandardMaterial({ color: 0x080818, roughness: 0.36, metalness: 0.08 });

    const capacete = new THREE.Mesh(new THREE.SphereGeometry(0.30, 20, 16), matRed);
    capacete.scale.set(1.05, 1.02, 1.05); capacete.position.y = 0.62; capacete.castShadow = true; grupo.add(capacete);

    const viseira = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.14, 0.05),
        new THREE.MeshPhongMaterial({ color: 0x330000, shininess: 230, specular: 0xAA2200 }));
    viseira.position.set(0, 0.58, 0.27); grupo.add(viseira);

    const matOlhoV = new THREE.MeshPhongMaterial({ color: 0xFF2200, shininess: 200, specular: 0xFF4400, emissive: 0xFF0000, emissiveIntensity: 0.5 });
    [-1, 1].forEach(s => {
        const o = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), matOlhoV);
        o.position.set(s * 0.11, 0.62, 0.23); grupo.add(o);
    });

    const hasteAnt = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.20, 6),
        new THREE.MeshPhongMaterial({ color: 0x880000 }));
    hasteAnt.position.set(0.09, 0.88, 0); grupo.add(hasteAnt);
    const pontaAnt = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8),
        new THREE.MeshPhongMaterial({ color: 0xFF6600, emissive: 0xFF3300, emissiveIntensity: 0.8, shininess: 140 }));
    pontaAnt.position.set(0.09, 0.99, 0); grupo.add(pontaAnt);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.36, 0.44), matRed);
    torso.position.y = 0.20; torso.castShadow = true; grupo.add(torso);
    const calcoes = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.22, 0.42), matDarkRed);
    calcoes.position.y = -0.04; calcoes.castShadow = true; grupo.add(calcoes);

    const geoLeg = new THREE.CylinderGeometry(0.09, 0.08, 0.22, 8);
    const pernaE = new THREE.Mesh(geoLeg, matDarkRed);
    const pernaD = new THREE.Mesh(geoLeg, matDarkRed);
    pernaE.position.set(-0.13, -0.26, 0); pernaD.position.set(0.13, -0.26, 0);
    pernaE.castShadow = true; pernaD.castShadow = true; grupo.add(pernaE, pernaD);

    const geoPe = new THREE.BoxGeometry(0.15, 0.09, 0.22);
    [[-0.13, matBlack], [0.13, matBlack]].forEach(([x, m], i) => {
        const pe = new THREE.Mesh(geoPe, m); pe.position.set(x, -0.41, 0.03); grupo.add(pe);
    });

    const bracoEsq = new THREE.Group(); bracoEsq.position.set(-0.33, 0.28, 0); bracoEsq.rotation.z = Math.PI / 9;
    const meshBE = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.080, 0.30, 8), matRed);
    meshBE.position.y = -0.15; meshBE.castShadow = true; bracoEsq.add(meshBE); grupo.add(bracoEsq);

    const bracoDir = new THREE.Group(); bracoDir.position.set(0.33, 0.28, 0); bracoDir.rotation.z = -Math.PI / 9;
    const meshBD = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.080, 0.30, 8), matRed);
    meshBD.position.y = -0.15; meshBD.castShadow = true; bracoDir.add(meshBD); grupo.add(bracoDir);

    const geoMao = new THREE.SphereGeometry(0.09, 10, 10);
    const maoE = new THREE.Mesh(geoMao, matRed); maoE.position.set(-0.38, 0.06, 0); grupo.add(maoE);
    const maoD = new THREE.Mesh(geoMao, matRed); maoD.position.set( 0.38, 0.06, 0); grupo.add(maoD);

    const matAuraP2 = new THREE.MeshBasicMaterial({ color: 0xFF2200, transparent: true, opacity: 0.16, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false });
    const auraP2 = new THREE.Mesh(new THREE.SphereGeometry(0.92, 20, 20), matAuraP2);
    auraP2.position.y = 0.15; grupo.add(auraP2);
    const luzAuraP2 = new THREE.PointLight(0xFF2200, 2.5, 4); luzAuraP2.position.y = 0.3; grupo.add(luzAuraP2);

    grupo.position.copy(G.posAlvo2);
    scene.add(grupo);
    G.grupoJogador2 = grupo;

    _matRed     = matRed;
    _matDarkRed = matDarkRed;
    _bracoEsqP2 = bracoEsq;
    _bracoDirP2 = bracoDir;
    _pernaEP2   = pernaE;
    _pernaDp2   = pernaD;
    _p2FlashTimer = 0;
}

export function flashDanoJogador2() { _p2FlashTimer = 0.28; }

export function animarMorteJogador2(onComplete) {
    _p2MorrendoTimer = _p2MorrendoTotal;
    _p2MorrendoCb    = onComplete;
}

export function moverJogador2(dL, dC) {
    const novaL = G.posJogador2.linha + dL;
    const novaC = G.posJogador2.col   + dC;
    const bombaNoDestino = G.bombasP2.find(b => !b.explodiu && b.linha === novaL && b.col === novaC);
    if (bombaNoDestino) {
        const kickL = novaL + dL, kickC = novaC + dC;
        const livre = celulaLivre(kickL, kickC) && !G.bombasP2.find(b => !b.explodiu && b.linha === kickL && b.col === kickC);
        if (livre) { bombaNoDestino.linha = kickL; bombaNoDestino.col = kickC;
            bombaNoDestino.grupo.position.set(offsetX + kickC * TAMANHO_CELULA, 0, offsetZ + kickL * TAMANHO_CELULA);
            bombaNoDestino.luz.position.set(offsetX + kickC * TAMANHO_CELULA, 0.5, offsetZ + kickL * TAMANHO_CELULA);
        } else { return; }
    }
    if (!celulaLivre(novaL, novaC)) return;
    G.posJogador2.linha = novaL; G.posJogador2.col = novaC;
    G.posAlvo2.set(offsetX + novaC * TAMANHO_CELULA, 0, offsetZ + novaL * TAMANHO_CELULA);
    if (dC !== 0) G.grupoJogador2.rotation.y = dC > 0 ? 0 : Math.PI;
    if (dL !== 0) G.grupoJogador2.rotation.y = dL > 0 ? Math.PI / 2 : -Math.PI / 2;
}

export function animarJogador2(t, andando, delta) {
    if (!G.grupoJogador2) return;
    if (_p2MorrendoTimer > 0) {
        _p2MorrendoTimer -= delta;
        const prog = 1 - _p2MorrendoTimer / _p2MorrendoTotal;
        G.grupoJogador2.rotation.z = prog * Math.PI * 1.2;
        G.grupoJogador2.scale.setScalar(Math.max(0.05, 1 - prog * 0.92));
        G.grupoJogador2.position.y = prog * 0.5;
        if (_p2MorrendoTimer <= 0) {
            G.grupoJogador2.rotation.z = 0; G.grupoJogador2.scale.setScalar(1); G.grupoJogador2.position.y = 0;
            if (_p2MorrendoCb) { _p2MorrendoCb(); _p2MorrendoCb = null; }
        }
        return;
    }
    G.grupoJogador2.position.y = Math.sin(t * 3 + 1) * 0.05;
    if (_bracoEsqP2) _bracoEsqP2.rotation.x = andando ?  Math.sin(t * 9) * 0.42 :  Math.sin(t * 1.5) * 0.06;
    if (_bracoDirP2) _bracoDirP2.rotation.x = andando ? -Math.sin(t * 9) * 0.42 : -Math.sin(t * 1.5) * 0.06;
    if (_pernaEP2)  _pernaEP2.rotation.x    = andando ?  Math.sin(t * 9) * 0.22 : 0;
    if (_pernaDp2)  _pernaDp2.rotation.x    = andando ? -Math.sin(t * 9) * 0.22 : 0;
    if (G.invencivelTimer2 > 0) {
        G.grupoJogador2.visible = Math.floor(G.invencivelTimer2 / 0.08) % 2 === 0;
    } else if (!G.grupoJogador2.visible) { G.grupoJogador2.visible = true; }
    if (_p2FlashTimer > 0) {
        _p2FlashTimer -= delta;
        const i = (_p2FlashTimer / 0.28) * 1.8;
        if (_matRed)    { _matRed.emissive.setHex(0xFF4444);    _matRed.emissiveIntensity    = i; }
        if (_matDarkRed){ _matDarkRed.emissive.setHex(0xFF4444); _matDarkRed.emissiveIntensity = i; }
    } else if (_matRed && _matRed.emissiveIntensity > 0) {
        _matRed.emissiveIntensity = 0; _matDarkRed.emissiveIntensity = 0;
    }
}

export function animarMorteJogador(onComplete) {
    _morrendoTimer = _morrendoTotal;
    _morrendoCb    = onComplete;
}

export function moverJogador(dL, dC) {
    const novaL = G.posJogador.linha + dL;
    const novaC = G.posJogador.col   + dC;

    // ── Kick de bomba: se a célula destino tem uma bomba, tenta empurrá-la
    const bombaNoDestino = G.bombas.find(b => !b.explodiu && b.linha === novaL && b.col === novaC);
    if (bombaNoDestino) {
        const kickL = novaL + dL;
        const kickC = novaC + dC;
        const destinoLivre = celulaLivre(kickL, kickC) && !G.bombas.find(b => !b.explodiu && b.linha === kickL && b.col === kickC);
        if (destinoLivre) {
            bombaNoDestino.linha = kickL;
            bombaNoDestino.col   = kickC;
            bombaNoDestino.grupo.position.set(offsetX + kickC * TAMANHO_CELULA, 0, offsetZ + kickL * TAMANHO_CELULA);
            bombaNoDestino.luz.position.set(offsetX + kickC * TAMANHO_CELULA, 0.5, offsetZ + kickL * TAMANHO_CELULA);
        } else {
            return;
        }
    }

    if (!celulaLivre(novaL, novaC)) return;
    G.posJogador.linha = novaL;
    G.posJogador.col   = novaC;
    G.posAlvo.set(offsetX + novaC * TAMANHO_CELULA, 0, offsetZ + novaL * TAMANHO_CELULA);
    if (dC !== 0) G.grupoJogador.rotation.y = dC > 0 ? 0 : Math.PI;
    if (dL !== 0) G.grupoJogador.rotation.y = dL > 0 ? Math.PI / 2 : -Math.PI / 2;
}

// Chamado a cada frame pelo loop principal
export function animarJogador(tempoTotal, andando, delta) {
    // Animação de morte — substitui animação normal durante 0.55s
    if (_morrendoTimer > 0) {
        _morrendoTimer -= delta;
        const t = 1 - _morrendoTimer / _morrendoTotal;
        G.grupoJogador.rotation.z = t * Math.PI * 1.2;
        G.grupoJogador.scale.setScalar(Math.max(0.05, 1 - t * 0.92));
        G.grupoJogador.position.y = t * 0.5;
        if (_morrendoTimer <= 0) {
            G.grupoJogador.rotation.z = 0;
            G.grupoJogador.scale.setScalar(1);
            G.grupoJogador.position.y = 0;
            if (_morrendoCb) { _morrendoCb(); _morrendoCb = null; }
        }
        return;
    }

    G.grupoJogador.position.y = Math.sin(tempoTotal * 3) * 0.05;
    _aura.scale.setScalar(1 + Math.sin(tempoTotal * 6) * 0.08);
    _matAura.opacity   = 0.14 + Math.sin(tempoTotal * 8) * 0.06;
    _luzAura.intensity = 2.0  + Math.sin(tempoTotal * 5) * 0.8;
    _bracoEsq.rotation.x = andando ?  Math.sin(tempoTotal * 9) * 0.42 :  Math.sin(tempoTotal * 1.5) * 0.06;
    _bracoDir.rotation.x = andando ? -Math.sin(tempoTotal * 9) * 0.42 : -Math.sin(tempoTotal * 1.5) * 0.06;
    _pernaE.rotation.x   = andando ?  Math.sin(tempoTotal * 9) * 0.22 : 0;
    _pernaD.rotation.x   = andando ? -Math.sin(tempoTotal * 9) * 0.22 : 0;

    // Blink de invencibilidade — piscar a cada 0.08s
    if (G.invencivelTimer > 0) {
        G.grupoJogador.visible = Math.floor(G.invencivelTimer / 0.08) % 2 === 0;
    } else if (!G.grupoJogador.visible) {
        G.grupoJogador.visible = true;
    }

    // Flash de dano — emissive branco momentâneo
    if (_playerFlashTimer > 0) {
        _playerFlashTimer -= delta;
        const intensity = (_playerFlashTimer / 0.28) * 1.8;
        _matBranco.emissive.setHex(0xFF4444); _matBranco.emissiveIntensity = intensity;
        _matAzul.emissive.setHex(0xFF4444);   _matAzul.emissiveIntensity   = intensity;
    } else if (_matBranco && _matBranco.emissiveIntensity > 0) {
        _matBranco.emissiveIntensity = 0;
        _matAzul.emissiveIntensity   = 0;
    }
}
