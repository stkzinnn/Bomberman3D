import { G } from './estado.js';
import { camaraPerspetiva, camaraOrtografica, luzAmbiente, luzDirecional } from './renderer.js';
import { MAP_COLS, MAP_ROWS } from './config.js';

// ── HUD ───────────────────────────────────────────────────────────────────────
export function atualizarHUD() {
    document.getElementById('hud-vidas').textContent =
        '❤'.repeat(Math.max(0, G.vidas)) + '🖤'.repeat(Math.max(0, 3 - G.vidas));
    document.getElementById('hud-nivel').textContent = `NÍVEL ${G.nivelAtual} / 5`;
    document.getElementById('hud-score').textContent = String(G.pontuacao).padStart(7, '0');
    const escudo = document.getElementById('hud-escudo');
    if (escudo) escudo.classList.toggle('hidden', !G.upgrades.escudo);
    const rc = document.getElementById('hud-rc');
    if (rc) rc.classList.toggle('hidden', !G.upgrades.bombaRC);
    const iniEl = document.getElementById('hud-inimigos');
    if (iniEl) { const n = G.inimigos ? G.inimigos.filter(e => e.vivo).length : 0; iniEl.textContent = n > 0 ? `👾 ${n}` : ''; }
}

export function atualizarTimerHUD() {
    const el = document.getElementById('hud-timer');
    if (!el) return;
    if (!G.timerAtivo) { el.textContent = ''; return; }
    const s    = Math.ceil(Math.max(0, G.timerNivel));
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    el.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    el.classList.toggle('timer-aviso', G.timerNivel < 20 && G.timerNivel > 0);
}

// ════ CTRL+F: BOSS-HP-BAR ════
// A barra de HP do boss aparece no topo do ecrã quando há um boss vivo (golem ou rei).
// Fica vermelha pulsante ('boss-critico') quando a HP desce abaixo de 30%.
// É um elemento HTML (#boss-bar) com fill (#boss-bar-fill) e nome (#boss-bar-nome).
// Para mudar o limiar de 'crítico', alterar pct < 30 abaixo.
// Para estilizar a barra, editar o CSS de #boss-bar em style.css.
export function atualizarBossHPBar() {
    const bar    = document.getElementById('boss-bar');
    const fill   = document.getElementById('boss-bar-fill');
    const nomeEl = document.getElementById('boss-bar-nome');
    if (!bar) return;

    const boss = G.inimigos.find(e => e.vivo && (e.tipo === 'golem' || e.tipo === 'rei'));
    if (!boss || G.estadoJogo !== 'jogo') { bar.classList.add('hidden'); return; }

    bar.classList.remove('hidden');
    const pct = Math.max(0, (boss.hp / G.bossHPMax) * 100);
    if (fill)   fill.style.width = pct + '%';
    if (nomeEl) nomeEl.textContent = boss.tipo === 'rei' ? '👑  REI DO CAOS' : '💀  MINI BOSS';
    bar.classList.toggle('boss-critico', pct < 30);
}

// ════ CTRL+F: CAMARA-TOGGLE ════
// toggleCamara() alterna entre câmara Perspetiva e Ortográfica (tecla C no jogo).
// G.modoPerspetiva: true = perspetiva (3D com profundidade), false = ortográfica (isométrica 2D).
// A câmara ativa é armazenada em G.camaraAtiva e usada pelo loop de render em main.js.
// Para ver os parâmetros de cada câmara: CTRL+F: CAMARA-PERSPETIVA / CAMARA-ORTOGONAL em renderer.js.
// ── Câmara ────────────────────────────────────────────────────────────────────
export function toggleCamara() {
    G.modoPerspetiva = !G.modoPerspetiva;
    G.camaraAtiva    = G.modoPerspetiva ? camaraPerspetiva : camaraOrtografica;
    document.getElementById('camara-info').textContent =
        'Câmara: ' + (G.modoPerspetiva ? 'Perspetiva' : 'Ortográfica');
}

// ════ CTRL+F: TOGGLE-LUZES ════
// toggleLuz(tipo) liga/desliga cada tipo de luz individualmente (teclas 1/2/3 no jogo).
// Tipos disponíveis e o que controlam:
//   'ambiente'   → luzAmbiente.intensity   (tecla 1) — iluminação global suave
//   'direcional' → luzDirecional.intensity (tecla 2) — luz com sombras do "sol"
//   'ponto'      → bombas[].luz.intensity  (tecla 3) — ponto de luz laranja em cada bomba
// O estado de cada luz é guardado em G.estadoLuzes.{ ambiente, direcional, ponto }.
// Intensidades quando ativas: ambiente=0.8, direcional=1.4, ponto=1.5
// Para alterar intensidades, mudar os valores numéricos no if/if/if abaixo.
// Para ver parâmetros completos de cada luz: CTRL+F: ILUMINACAO-* em renderer.js.
// ── Luzes ─────────────────────────────────────────────────────────────────────
export function toggleLuz(tipo) {
    G.estadoLuzes[tipo] = !G.estadoLuzes[tipo];
    if (tipo === 'ambiente')   luzAmbiente.intensity   = G.estadoLuzes.ambiente   ? 0.8 : 0;
    if (tipo === 'direcional') luzDirecional.intensity = G.estadoLuzes.direcional ? 1.4 : 0;
    if (tipo === 'ponto')      G.bombas.forEach(b => { b.luz.intensity = G.estadoLuzes.ponto ? 1.5 : 0; });
    atualizarUI('luz' + (tipo === 'ambiente' ? 1 : tipo === 'direcional' ? 2 : 3), G.estadoLuzes[tipo]);
}

export function atualizarUI(id, ativa) {
    const el = document.getElementById(id);
    el.classList.toggle('ativa',   ativa);
    el.classList.toggle('inativa', !ativa);
}

// ── Números de dano flutuantes ─────────────────────────────────────────────────
export function mostrarNumeroDano(posicao3D, camara, valor) {
    const vec = posicao3D.clone().project(camara);
    if (vec.z > 1) return;
    const x = (vec.x *  0.5 + 0.5) * window.innerWidth;
    const y = (vec.y * -0.5 + 0.5) * window.innerHeight;
    const div = document.createElement('div');
    div.className = 'dano-flutuante';
    div.textContent = `-${valor}`;
    div.style.left = x + 'px';
    div.style.top  = y + 'px';
    document.body.appendChild(div);
    setTimeout(() => div.remove(), 900);
}

// ════ CTRL+F: MINIMAP-COR ════
// O minimapa é um <canvas id="minimapa"> desenhado a cada frame com a Canvas 2D API.
// Cada célula tem CS=4 píxeis de tamanho (4×4 px por célula do grid).
// Cores utilizadas:
//   '#3A2A44' → bloco indestrutível (tipo 1 — parede)
//   '#554466' → bloco destrutível (tipo 2 — caixa)
//   '#080012' → passagem livre (tipo 0)
//   '#FFDD00' → power-up no chão
//   '#00FFCC' → portal revelado (ciano — mesma cor do portal 3D)
//   '#008866' → posição do portal ainda oculto (escuro)
//   '#FF4444' → inimigos
//   '#44AAFF' → jogador P1 (azul)
// Para mudar uma cor, alterar a string hex correspondente em desenharMinimapa().
// Para mudar o tamanho de cada célula, alterar const CS = 4 abaixo.
// ── Minimap ───────────────────────────────────────────────────────────────────
export function desenharMinimapa() {
    const canvas = document.getElementById('minimapa');
    if (!canvas || !G.mapaData || G.estadoJogo === 'menu') return;
    const ctx2 = canvas.getContext('2d');
    const CS = 4;

    for (let l = 0; l < MAP_ROWS; l++) {
        for (let c = 0; c < MAP_COLS; c++) {
            const v = G.mapaData[l][c];
            ctx2.fillStyle = v === 1 ? '#3A2A44' : v === 2 ? '#554466' : '#080012';
            ctx2.fillRect(c * CS, l * CS, CS, CS);
        }
    }

    for (const p of G.powerUps) {
        ctx2.fillStyle = '#FFDD00';
        ctx2.fillRect(p.col * CS + 1, p.linha * CS + 1, 2, 2);
    }

    if (G.posPortal) {
        ctx2.fillStyle = G.portalGrupo ? '#00FFCC' : '#008866';
        const _px = G.posPortal.col * CS, _py = G.posPortal.linha * CS;
        ctx2.fillRect(_px, _py + 1, CS, 2);
        ctx2.fillRect(_px + 1, _py, 2, CS);
    }

    ctx2.fillStyle = '#FF4444';
    for (const ini of G.inimigos) {
        if (!ini.vivo) continue;
        ctx2.fillRect(ini.col * CS + 1, ini.linha * CS + 1, 2, 2);
    }

    ctx2.fillStyle = '#44AAFF';
    ctx2.fillRect(G.posJogador.col * CS, G.posJogador.linha * CS, CS, CS);
}

// ── Bónus de nível (flash na tela) ────────────────────────────────────────────
export function mostrarBonusNivel(pts) {
    const div = document.createElement('div');
    div.textContent = `+${pts} BÓNUS TEMPO!`;
    div.style.cssText = `position:fixed;left:50%;top:38%;transform:translate(-50%,-50%);` +
        `color:#FFDD00;font-size:26px;font-weight:bold;font-family:'Courier New',monospace;` +
        `pointer-events:none;z-index:250;text-shadow:0 0 16px #FFAA00,1px 1px 0 #000;` +
        `animation:dano-float 1.4s ease-out forwards;`;
    document.body.appendChild(div);
    setTimeout(() => div.remove(), 1450);
}
