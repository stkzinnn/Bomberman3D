import * as THREE from 'three';

// Estado mutável partilhado por todos os módulos.
// Importar como: import { G } from './estado.js'
export const G = {
    // ── Mapa ─────────────────────────────────────────────────────────────────
    mapaData:    null,
    mapaOriginal: null,
    chunks:      {},
    blocosMapa:  {},
    ultimoCX:    -999,
    ultimoCZ:    -999,
    ultimoCX2:   -999,   // chunk do P2 (modo 1v1)
    ultimoCZ2:   -999,
    chaoMesh:    null,
    grupoFundo:  null,
    partSistema: null,
    ambienteEnvMap: null,
    texBlocoTema:    null,
    texNormalTema:   null,
    texRoughnessTema: null,
    matParede: null,
    matDest:   null,

    // ── Jogo ─────────────────────────────────────────────────────────────────
    estadoJogo:  'menu',
    nivelAtual:  0,
    vidas:       3,   // ════ CTRL+F: VIDAS-INICIAL ════ — número de vidas ao começar

    // ════ CTRL+F: RAIO-BOMBA ════
    // raio      → células afetadas pela explosão (2 = 2 células em cada direção)
    // maxBombas → quantas bombas simultâneas o jogador pode colocar
    // vel       → multiplicador de velocidade (1.0 = normal; upgrades somam 1.2×)
    upgrades: { raio: 2, maxBombas: 1, vel: 1.0, escudo: false, timerRapido: false, bombaPerfurante: false, bombaRC: false },
    estadoLuzes: { ambiente: true, direcional: true, ponto: true },

    // ── Jogador ───────────────────────────────────────────────────────────────
    grupoJogador: null,
    posJogador:   { linha: 1, col: 1 },
    posAlvo:      new THREE.Vector3(),

    // ── Entidades ─────────────────────────────────────────────────────────────
    inimigos: [],
    bombas:   [],

    // ── Portal ────────────────────────────────────────────────────────────────
    posPortal:  null,
    portalGrupo: null,
    portalLuz:   null,

    // ── Efeitos ───────────────────────────────────────────────────────────────
    shakeTimer:        0,
    shakeMag:          0,
    particulasExplosao: [],
    bossHPMax:         1,

    // ── Input ─────────────────────────────────────────────────────────────────
    keysHeld:     new Set(),
    tempoCooldown: 0,

    // ── Câmara ────────────────────────────────────────────────────────────────
    camaraAtiva:    null,
    modoPerspetiva: true,
    cinematicaTimer: 0,
    cinematicaAlvo:  null,

    // ── Tempo ─────────────────────────────────────────────────────────────────
    tempoTotal: 0,

    // ── Flags de animação ─────────────────────────────────────────────────────
    jogadorMorrendo:  false,
    invencivelTimer:  0,

    // ── Jogador 2 (modo 1v1) ──────────────────────────────────────────────────
    modo1v1:          false,
    posJogador2:      { linha: 1, col: 1 },
    posAlvo2:         new THREE.Vector3(),
    grupoJogador2:    null,
    vidas2:           3,
    invencivelTimer2: 0,
    jogadorMorrendo2: false,
    tempoCooldown2:   0,
    pontuacao2:       0,
    bombasP2:         [],
    upgradesP2:       { raio: 2, maxBombas: 1, vel: 1.0 },

    // ── Power-ups ─────────────────────────────────────────────────────────────
    powerUps: [],

    // ── Pontuação ─────────────────────────────────────────────────────────────
    pontuacao: 0,
    highScore: parseInt(localStorage.getItem('bomberman-hs') || '0'),

    // ── Timer de nível ────────────────────────────────────────────────────────
    timerNivel: 0,
    timerAtivo: false,

    // ── Pausa ─────────────────────────────────────────────────────────────────
    pausado: false,

    // ── Configurações ─────────────────────────────────────────────────────────
    configVolume:  parseFloat(localStorage.getItem('bomberman-vol')    ?? '0.55'),
    configBloom:   localStorage.getItem('bomberman-bloom')   !== '0',
    configSombras: localStorage.getItem('bomberman-sombras') !== '0',
};
