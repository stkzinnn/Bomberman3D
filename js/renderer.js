import * as THREE from 'three';
import { EffectComposer }  from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass }      from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass }      from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass }      from 'three/addons/postprocessing/ShaderPass.js';
import { FXAAShader }      from 'three/addons/shaders/FXAAShader.js';

// ── Renderer ──────────────────────────────────────────────────────────────────
const canvas = document.getElementById('canvas');
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

// ════ CTRL+F: SOMBRAS ════
// shadowMap.enabled → ligar/desligar sombras globalmente
// PCFSoftShadowMap  → sombras suaves (alternativas: BasicShadowMap, PCFShadowMap, VSMShadowMap)
// toneMappingExposure → brilho geral da cena (1.0 = neutro; < 1 mais escuro)
renderer.shadowMap.enabled = true;
renderer.shadowMap.type    = THREE.PCFSoftShadowMap;
renderer.toneMapping       = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.78;

// ── Cena ──────────────────────────────────────────────────────────────────────
export const scene = new THREE.Scene();
// ════ CTRL+F: COR-FUNDO ════
// Cor padrão (menu). Durante o jogo é substituída pelo tema de cada nível em temas.js.
scene.background = new THREE.Color(0x0D0020);
// ════ CTRL+F: NEVOA ════
// Fog(cor, início, fim) — os valores por nível estão em TEMAS[n].nevaStart / nevaEnd
scene.fog = new THREE.Fog(0x0D0020, 16, 40);

// ── Câmaras ───────────────────────────────────────────────────────────────────

// ════ CTRL+F: CAMARA-PERSPETIVA ════
// PerspectiveCamera(FOV, aspeto, near, far)
//   FOV  → campo de visão em graus (65°); aumentar → vista mais larga ("fish-eye")
//   near → objetos mais próximos que 0.1 não são renderizados
//   far  → objetos mais distantes que 150 não são renderizados
// A posição é atualizada em main.js seguindo o jogador via CAM_OFFSET_Y / CAM_OFFSET_Z.
export const camaraPerspetiva = new THREE.PerspectiveCamera(
    65, window.innerWidth / window.innerHeight, 0.1, 150
);
camaraPerspetiva.position.set(0, 16, 13);

// ════ CTRL+F: CAMARA-ORTOGONAL ════
// OrthographicCamera(left, right, top, bottom, near, far)
// Não tem perspetiva — objetos distantes têm o mesmo tamanho que próximos.
// Usada quando o jogador prime C para mudar para vista top-down.
// Os valores ±20 controlam quantas unidades do mundo cabem no ecrã.
export const camaraOrtografica = new THREE.OrthographicCamera(
    -20, 20,
    20 * (window.innerHeight / window.innerWidth),
    -20 * (window.innerHeight / window.innerWidth),
    0.1, 150
);
camaraOrtografica.position.set(0, 30, 0);
camaraOrtografica.up.set(0, 0, -1);

// ════ CTRL+F: CAMARA-CINEMATICA ════
// Câmara extra usada nas cutscenes de boss (FOV 55° = mais "cinematográfico").
// Orbita em torno do boss durante 2.5s antes de o nível começar.
export const camaraCinematica = new THREE.PerspectiveCamera(
    55, window.innerWidth / window.innerHeight, 0.1, 150
);

// ── Luzes ─────────────────────────────────────────────────────────────────────

// ════ CTRL+F: ILUMINACAO-AMBIENTE ════
// AmbientLight(cor, intensidade) — ilumina tudo uniformemente, sem direção nem sombras.
// É a "luz mínima" da cena. Valores por nível estão em TEMAS[n].luzAmb.
export const luzAmbiente = new THREE.AmbientLight(0x6600AA, 0.80);
scene.add(luzAmbiente);

// ════ CTRL+F: ILUMINACAO-HEMISFERICA ════
// HemisphereLight(corCéu, corChão, intensidade)
// Simula iluminação natural: luz diferente vinda de cima (céu) e de baixo (chão).
// Valores por nível estão em TEMAS[n].luzHemi.
export const luzHemisferica = new THREE.HemisphereLight(0x8800CC, 0xCC0066, 0.50);
scene.add(luzHemisferica);

// ════ CTRL+F: ILUMINACAO-DIRECIONAL ════
// DirectionalLight(cor, intensidade) — simula o sol; produz sombras paralelas.
// castShadow = true → esta luz projeta sombras.
// shadowMap 4096×4096 → alta resolução de sombra (pode baixar para 1024 se lento).
// shadow.camera define a área do mapa coberta pelas sombras (frustum ortogonal).
// Valores por nível estão em TEMAS[n].luzDir; posição animada em main.js (ângulo solar).
export const luzDirecional = new THREE.DirectionalLight(0xFFEEFF, 1.4);
luzDirecional.castShadow = true;
luzDirecional.shadow.mapSize.width  = 4096;  // ← resolução shadow map (CTRL+F: SOMBRAS)
luzDirecional.shadow.mapSize.height = 4096;
luzDirecional.shadow.camera.near   = 0.5;
luzDirecional.shadow.camera.far    = 55;
luzDirecional.shadow.camera.left   = -13;
luzDirecional.shadow.camera.right  = 13;
luzDirecional.shadow.camera.top    = 11;
luzDirecional.shadow.camera.bottom = -11;
luzDirecional.shadow.bias          = -0.0004;
luzDirecional.shadow.normalBias    = 0.02;
scene.add(luzDirecional);
scene.add(luzDirecional.target);

// ════ CTRL+F: ILUMINACAO-PONTO ════
// PointLight(cor, intensidade, alcance) — luz que irradia de um ponto em todas as direções.
// luzNeonRoxo / luzNeonCiano → seguem o jogador em main.js; cores definidas por tema.
// luzPonto → usada por efeitos especiais (bombas, portais, etc.)
export const luzNeonRoxo  = new THREE.PointLight(0x9900FF, 3.0, 22);
export const luzNeonCiano = new THREE.PointLight(0x00FFCC, 2.5, 22);
export const luzPonto     = new THREE.PointLight(0xFF6600, 0,   10);
scene.add(luzNeonRoxo, luzNeonCiano, luzPonto);

// ── Post-processing (Bloom) ───────────────────────────────────────────────────

// ════ CTRL+F: BLOOM ════
// UnrealBloomPass(resolução, strength, radius, threshold)
//   strength  → intensidade do brilho (0 = sem bloom; 1+ = muito bloom)
//   radius    → raio de espalhamento do halo luminoso
//   threshold → brilho mínimo de um pixel para "vazar" (0 = tudo; 1 = só pixels brancos)
// Valores específicos por nível estão em TEMAS[n].bloomStrength/bloomRadius/bloomThreshold.
// Em modo 1v1 o bloom é desativado (usa renderer.render direto por performance).
export const renderPass = new RenderPass(scene, camaraCinematica);
export const bloomPass   = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.55, 0.40, 0.85   // strength, radius, threshold (padrão do menu)
);
const outputPass = new OutputPass();

export const fxaaPass = new ShaderPass(FXAAShader);
fxaaPass.uniforms['resolution'].value.set(1 / window.innerWidth, 1 / window.innerHeight);

export const composer = new EffectComposer(renderer);
composer.addPass(renderPass);
composer.addPass(bloomPass);
composer.addPass(fxaaPass);
composer.addPass(outputPass);

// Vetor auxiliar para lerp da câmara (evita allocs no loop)
export const camAlvo = new THREE.Vector3();
