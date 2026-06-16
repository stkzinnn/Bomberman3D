import * as THREE from 'three';

const loader = new THREE.TextureLoader();

// ════ CTRL+F: TEXTURAS-POR-NIVEL ════
// Tabela de ficheiros de textura usados nos blocos de cada nível.
// Cada entrada tem três mapas:
//   color     → textura de cor base (albedo / diffuse)
//   normal    → normal map para relevo (sem geometria extra)
//   roughness → mapa de rugosidade (branco=rugoso, preto=liso)
// Para mudar a textura de um nível, alterar o caminho do ficheiro correspondente.
// Para mudar a repetição da textura (scaling), alterar tex.repeat.set(2,2) em carregarTextura().
const NIVEL_TEXTURAS = [
    null,
    { // Nível 1 — Gelo
        color:     './js/texturas/Ice002_1K-JPG_Color.jpg',
        normal:    './js/texturas/Ice002_1K-JPG_NormalGL.jpg',
        roughness: './js/texturas/Ice002_1K-JPG_Roughness.jpg',
    },
    { // Nível 2 — Floresta
        color:     './js/texturas/Rock015_1K-JPG_Color.jpg',
        normal:    './js/texturas/Rock015_1K-JPG_NormalGL.jpg',
        roughness: './js/texturas/Rock015_1K-JPG_Roughness.jpg',
    },
    { // Nível 3 — Deserto
        color:     './js/texturas/Rock022_1K-JPG_Color.jpg',
        normal:    './js/texturas/Rock022_1K-JPG_NormalGL.jpg',
        roughness: './js/texturas/Rock022_1K-JPG_Roughness.jpg',
    },
    { // Nível 4 — Inferno
        color:     './js/texturas/Lava004_1K-JPG_Color.jpg',
        normal:    './js/texturas/Lava004_1K-JPG_NormalGL.jpg',
        roughness: './js/texturas/Lava004_1K-JPG_Roughness.jpg',
    },
    { // Nível 5 — Galáxia
        color:     './js/texturas/Rock035_1K-JPG_Color.jpg',
        normal:    './js/texturas/Rock035_1K-JPG_NormalGL.jpg',
        roughness: './js/texturas/Rock035_1K-JPG_Roughness.jpg',
    },
];

function carregarTextura(path) {
    const tex = loader.load(path);
    tex.wrapS  = THREE.RepeatWrapping;
    tex.wrapT  = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    return tex;
}

// ── API pública ───────────────────────────────────────────────────────────────
export function criarTexturasParaNivel(n) {
    const cfg = NIVEL_TEXTURAS[n];
    if (!cfg) return { bloco: null, normalMap: null, roughnessMap: null };
    return {
        bloco:        carregarTextura(cfg.color),
        normalMap:    carregarTextura(cfg.normal),
        roughnessMap: carregarTextura(cfg.roughness),
    };
}
