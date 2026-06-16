

// ════ CTRL+F: TAMANHO-MAPA ════
// Número de colunas e linhas do mapa.
// Aumentar → mapa maior; devem ser números ímpares para o padrão de blocos funcionar.
export const MAP_COLS       = 41;
export const MAP_ROWS       = 33;   // ← CTRL+F: TAMANHO-MAPA (número de linhas)

// ════ CTRL+F: TAMANHO-CELULA ════
// Cada célula do mapa ocupa TAMANHO_CELULA unidades em X e Z no mundo 3D.
// Aumentar → tudo fica mais espaçado; jogadores, bombas e câmara escalam automaticamente.
export const TAMANHO_CELULA = 1.2;
export const offsetX = -(MAP_COLS * TAMANHO_CELULA) / 2 + TAMANHO_CELULA / 2;
export const offsetZ = -(MAP_ROWS * TAMANHO_CELULA) / 2 + TAMANHO_CELULA / 2;

export const DIRS4 = [{ dl: -1, dc: 0 }, { dl: 1, dc: 0 }, { dl: 0, dc: -1 }, { dl: 0, dc: 1 }];

// ════ CTRL+F: VELOCIDADE-JOGADOR ════
// VELOCIDADE_MOV → pixels/s de interpolação suave entre células (animação de deslize).
// COOLDOWN_MOV   → segundos entre cada passo; menor = jogador move mais depressa.
export const VELOCIDADE_MOV = TAMANHO_CELULA * 10;
export const COOLDOWN_MOV   = 0.11;

// ════ CTRL+F: CAMARA-OFFSET ════
// CAM_OFFSET_Y → altura da câmara acima do jogador (aumentar = vista mais aérea).
// CAM_OFFSET_Z → distância da câmara atrás do jogador (aumentar = câmara mais afastada).
export const CAM_OFFSET_Y   = 16;
export const CAM_OFFSET_Z   = 13;

// ════ CTRL+F: CHUNK-RENDER ════
// O mapa é dividido em chunks de CHUNK_SIZE×CHUNK_SIZE células.
// Só os chunks dentro de RENDER_DIST chunks do jogador são visíveis (otimização).
// Em 1v1 aplica-se aos dois jogadores — ver mapa.js atualizarChunks().
export const CHUNK_SIZE     = 11;
export const RENDER_DIST    = 2;

// ════ CTRL+F: INIMIGOS-POR-NIVEL ════
// Cada entrada define os inimigos que aparecem nesse nível.
// tipo: 'random' | 'perseguidor' | 'explosivo' | 'fantasma' | 'blindado' | 'golem' | 'rei'
// n: quantidade   hp: pontos de vida   perto: true → spawna perto do portal
export const NIVEL_CONFIG = [
    null,
    // Nível 1: 4 goblins azuis, todos a guardar o portal no fundo
    { portalEmBloco: true,  inis: [{ tipo: 'random',      n: 4, cor: 0x88CCFF, hp: 1, perto: true }], boss: null },
    // Nível 2: 4 vagueiam livremente, 4 guardam o portal
    { portalEmBloco: true,  inis: [{ tipo: 'random',      n: 4, cor: 0x55FF33, hp: 1 },
                                   { tipo: 'random',      n: 4, cor: 0xFF3333, hp: 1, perto: true }], boss: null },
    // Nível 3: 5 goblins vagueiam + 4 perseguidores + 3 blindados (estes últimos guardam o portal)
    { portalEmBloco: true,  inis: [{ tipo: 'random',      n: 5, cor: 0xFF8822, hp: 1 },
                                   { tipo: 'perseguidor', n: 2, cor: 0xFF5500, hp: 2 },
                                   { tipo: 'perseguidor', n: 2, cor: 0xFF3300, hp: 2, perto: true },
                                   { tipo: 'blindado',    n: 3, cor: 0xC0C0FF, hp: 2, perto: true }], boss: null },
    // Nível 4: 5 goblins + 4 explosivos + golem boss no centro
    { portalEmBloco: false, inis: [{ tipo: 'random',      n: 5, cor: 0xFFDD00, hp: 1 },
                                   { tipo: 'explosivo',   n: 4, cor: 0xFF6600, hp: 1 }],
      boss: { tipo: 'golem', hp: 5,  cor: 0x888888 } },
    // Nível 5: 4 perseguidores + 4 fantasmas + rei do caos
    { portalEmBloco: false, inis: [{ tipo: 'perseguidor', n: 4, cor: 0xFFDD00, hp: 2 },
                                   { tipo: 'fantasma',    n: 4, cor: 0x88FFFF, hp: 1 }],
      boss: { tipo: 'rei',   hp: 12, cor: 0xAA00FF } },
];

export const OBJETIVOS = [
    null,
    '💣  Destrói blocos para encontrar o portal!',
    '👾  Elimina os inimigos ou encontra o portal!',
    '⚠️  Cuidado com os perseguidores — encontra o portal!',
    '⚔️  Derrota o Mini Boss para abrir o portal!',
    '👑  Derrota o Rei do Caos para vencer!',
];

export const LISTA_UPGRADES = [
    { id: 'raio',             label: '💣 Raio da Bomba +1',    desc: 'A explosão alcança mais células' },
    { id: 'maxBombas',        label: '💣 +1 Bomba Simultânea', desc: 'Podes colocar mais bombas ao mesmo tempo' },
    { id: 'vel',              label: '⚡ Velocidade +20%',      desc: 'O Bomberman move-se mais depressa' },
    { id: 'escudo',           label: '🛡 Escudo',               desc: 'Sobrevives a 1 toque de inimigo (uso único)' },
    { id: 'timerRapido',      label: '🔥 Bomba Rápida',         desc: 'Timer da bomba reduz para 2 segundos' },
    { id: 'bombaPerfurante',  label: '💥 Bomba Perfurante',     desc: 'A explosão atravessa blocos destrutíveis' },
    { id: 'bombaRC',          label: '📡 Bomba RC',             desc: 'Detona manualmente com a tecla E' },
];

// ════ CTRL+F: TEMAS-COR ════
// Tabela de temas visuais: um objeto por nível (índice 1-5).
// Cada campo controla cores, rugosidade, emissive, bloom, névoa, etc.
// Para mudar a cor de um nível basta alterar o campo correspondente aqui:
//   corFundo    → cor do céu / fundo da cena
//   chaoColor   → cor do chão
//   blocoColor  → cor dos blocos (paredes e destrutíveis)
//   geloColor   → cor dos cristais de gelo (nível 1)
//   luzAmb.cor  → cor da luz ambiente
//   luzDir.cor  → cor da luz direcional (sol)
//   neonA/neonB → cores das luzes neon que seguem o jogador
//   bloomStrength/bloomRadius/bloomThreshold → intensidade do bloom
//   nevaStart/nevaEnd → distâncias de início/fim da névoa  ← CTRL+F: NEVOA
export const TEMAS = [null,
    {
        useFisico: true,
        corFundo: 0x8EC8F8, corNevoa: 0x9ACFF9, nevaStart: 22, nevaEnd: 105,
        luzAmb:  { cor: 0xAAD8FF, int: 0.55 },
        luzDir:  { cor: 0xF8FCFF, int: 2.40 },
        luzHemi: { ceu: 0xCCEEFF, chao: 0x5588CC, int: 0.70 },
        neonA: { cor: 0x44CCFF, int: 3.5 }, neonB: { cor: 0x88DDFF, int: 3.0 },
        geloColor: 0x88CCEE, geloTrans: 0.15, geloRough: 0.2, geloMetal: 0.1, geloThick: 1.8,
        geloIor: 1.31, geloAttenCol: 0x1A6AAA, geloAttenDist: 1.4,
        geloEmissive: 0x001840, geloEmissiveInt: 0.08,
        chaoColor: 0xA8C8D8, chaoRough: 0.04, chaoMetal: 0.30, chaoEmissive: 0x001144, chaoEmissiveInt: 0.06,
        pilarGeo: 'sphere',
        bloomStrength: 0.60, bloomRadius: 0.40, bloomThreshold: 0.82,
    },
    {
        corFundo: 0x0E1A08, corNevoa: 0x121E0C, nevaStart: 16, nevaEnd: 80,
        luzAmb:  { cor: 0x55AA22, int: 0.60 },
        luzDir:  { cor: 0xFFEE88, int: 1.20 },
        luzHemi: { ceu: 0x33AA11, chao: 0x1A3A08, int: 0.50 },
        neonA: { cor: 0x44FF22, int: 2.8 }, neonB: { cor: 0x88FF44, int: 2.2 },
        blocoColor: 0x557733,
        paredeRough: 0.80, paredeMetalness: 0.0, paredeEmissive: 0x002200, paredeEmissiveInt: 0.10,
        pilarRough:  0.96, pilarMetalness:  0.0, pilarEmissive:  0x001100, pilarEmissiveInt:  0.06,
        destRough:   0.80, destMetalness:   0.0, destEmissive:   0x001500, destEmissiveInt:   0.08,
        pilarGeo: 'sphere',
        chaoColor: 0x2A3A15, chaoRough: 0.98, chaoMetal: 0.0, chaoEmissive: 0x000000, chaoEmissiveInt: 0.0,
        bloomStrength: 0.45, bloomRadius: 0.38, bloomThreshold: 0.80,
    },
    {
        corFundo: 0xE8C860, corNevoa: 0xDEC055, nevaStart: 26, nevaEnd: 115,
        luzAmb:  { cor: 0xFFDD88, int: 1.10 },
        luzDir:  { cor: 0xFFEE44, int: 2.20 },
        luzHemi: { ceu: 0xFFCC44, chao: 0xAA8822, int: 0.72 },
        neonA: { cor: 0xFFAA00, int: 2.8 }, neonB: { cor: 0xFFDD55, int: 2.2 },
        blocoColor: 0xC8A040,
        paredeRough: 0.90, paredeMetalness: 0.0, paredeEmissive: 0x553300, paredeEmissiveInt: 0.25,
        pilarRough:  0.86, pilarMetalness:  0.0, pilarEmissive:  0x442200, pilarEmissiveInt:  0.18,
        destRough:   0.90, destMetalness:   0.0, destEmissive:   0x442200, destEmissiveInt:   0.22,
        pilarGeo: 'box',
        chaoColor: 0xD4A830, chaoRough: 0.96, chaoMetal: 0.0, chaoEmissive: 0x221100, chaoEmissiveInt: 0.06,
        bloomStrength: 0.55, bloomRadius: 0.40, bloomThreshold: 0.78,
    },
    {
        corFundo: 0x080000, corNevoa: 0x100000, nevaStart: 20, nevaEnd: 115,
        luzAmb:  { cor: 0x1A0000, int: 0.30 },
        luzDir:  { cor: 0xFFCC66, int: 2.60 },
        luzHemi: { ceu: 0xFF2200, chao: 0x220800, int: 0.30 },
        neonA: { cor: 0x00FFCC, int: 3.0 }, neonB: { cor: 0xFFFFFF, int: 2.5 },
        blocoColor: 0xFF4400,
        paredeRough: 0.70, paredeMetalness: 0.0,  paredeEmissive: 0xFF2200, paredeEmissiveInt: 0.30,
        pilarRough:  0.82, pilarMetalness:  0.05, pilarEmissive:  0x330000, pilarEmissiveInt:  0.04,
        destRough:   0.70, destMetalness:   0.0,  destEmissive:   0xFF2200, destEmissiveInt:   0.30,
        pilarGeo: 'box',
        chaoColor: 0x1A0500, chaoRough: 0.88, chaoMetal: 0.0, chaoEmissive: 0x880000, chaoEmissiveInt: 0.14,
        bloomStrength: 0.45, bloomRadius: 0.40, bloomThreshold: 0.82,
    },
    {
        corFundo: 0x070018, corNevoa: 0x090022, nevaStart: 35, nevaEnd: 130,
        luzAmb:  { cor: 0x5500CC, int: 0.70 },
        luzDir:  { cor: 0xCCAAFF, int: 1.40 },
        luzHemi: { ceu: 0x7700DD, chao: 0xDD0077, int: 0.75 },
        neonA: { cor: 0x8800FF, int: 3.0 }, neonB: { cor: 0x00CCFF, int: 2.8 },
        blocoColor: 0x220044,
        paredeRough: 0.40, paredeMetalness: 0.60, paredeEmissive: 0x440088, paredeEmissiveInt: 0.20,
        pilarRough:  0.16, pilarMetalness:  0.60, pilarEmissive:  0x4400CC, pilarEmissiveInt:  0.75,
        destRough:   0.40, destMetalness:   0.60, destEmissive:   0x440088, destEmissiveInt:   0.20,
        pilarGeo: 'sphere',
        chaoColor: 0x04000E, chaoRough: 0.12, chaoMetal: 0.45, chaoEmissive: 0x3300BB, chaoEmissiveInt: 0.55,
        bloomStrength: 0.45, bloomRadius: 0.44, bloomThreshold: 0.82,
    },
];
