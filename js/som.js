// ════ CTRL+F: SOM-SINTETIZADOR ════
// Todos os sons são gerados proceduralmente com a Web Audio API (sem ficheiros .mp3).
// Estrutura base de cada som:
//   AudioContext → contexto global (criado na 1ª interação do utilizador)
//   GainNode     → controla o volume da nota  (gain.value = amplitude)
//   OscillatorNode → gera a onda sonora (type: 'sine'|'square'|'sawtooth'|'triangle')
//   frequency    → frequência em Hz (ex: 440 = Lá 4, 880 = Lá 5)
//   exponentialRampToValueAtTime → faz o volume/frequência decair suavemente
// Para alterar o som de um efeito específico, editar a função correspondente abaixo.
// ════ CTRL+F: SOM-VOLUME ════ — volume global controlado por _vol (0.0 a 1.0)
// ── Web Audio API — efeitos sonoros procedurais ──────────────────────────────
let ctx = null;

function getCtx() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
}

function tocar(fn) {
    try { fn(getCtx()); } catch (_) {}
}

// Volume master (0–1)
let _vol = 0.55;
export function setVolume(v) { _vol = Math.max(0, Math.min(1, v)); }

function gain(ac, value) {
    const g = ac.createGain();
    g.gain.value = value * _vol;
    g.connect(ac.destination);
    return g;
}

function osc(ac, type, freq, dest) {
    const o = ac.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    o.connect(dest);
    return o;
}

// ── Colocar bomba ─────────────────────────────────────────────────────────────
export function somColocarBomba() {
    tocar(ac => {
        const g = gain(ac, 0.18);
        const o = osc(ac, 'square', 220, g);
        const now = ac.currentTime;
        g.gain.setValueAtTime(0.18 * _vol, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        o.frequency.setValueAtTime(220, now);
        o.frequency.exponentialRampToValueAtTime(110, now + 0.18);
        o.start(now); o.stop(now + 0.20);
    });
}

// ── Explosão ──────────────────────────────────────────────────────────────────
export function somExplosao() {
    tocar(ac => {
        const now = ac.currentTime;

        // Ruído branco (buffer curto)
        const bufLen = ac.sampleRate * 0.6;
        const buf = ac.createBuffer(1, bufLen, ac.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < bufLen; i++) data[i] = Math.random() * 2 - 1;
        const src = ac.createBufferSource();
        src.buffer = buf;

        // Filtro passa-baixo para som "grave" de explosão
        const filter = ac.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(800, now);
        filter.frequency.exponentialRampToValueAtTime(80, now + 0.5);

        const g = ac.createGain();
        g.gain.setValueAtTime(0.70 * _vol, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

        src.connect(filter);
        filter.connect(g);
        g.connect(ac.destination);
        src.start(now); src.stop(now + 0.60);

        // Punch tonal grave
        const punch = osc(ac, 'sine', 90, g);
        punch.frequency.setValueAtTime(90, now);
        punch.frequency.exponentialRampToValueAtTime(30, now + 0.25);
        punch.start(now); punch.stop(now + 0.28);
    });
}

// ── Dano no jogador ───────────────────────────────────────────────────────────
export function somDanoJogador() {
    tocar(ac => {
        const now = ac.currentTime;
        const g = gain(ac, 0.32);

        const o1 = osc(ac, 'sawtooth', 440, g);
        o1.frequency.setValueAtTime(440, now);
        o1.frequency.exponentialRampToValueAtTime(110, now + 0.22);
        g.gain.setValueAtTime(0.32 * _vol, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        o1.start(now); o1.stop(now + 0.24);
    });
}

// ── Morte de inimigo ──────────────────────────────────────────────────────────
export function somMorteInimigo() {
    tocar(ac => {
        const now = ac.currentTime;
        const g = gain(ac, 0.20);

        const o = osc(ac, 'square', 660, g);
        o.frequency.setValueAtTime(660, now);
        o.frequency.setValueAtTime(880, now + 0.05);
        o.frequency.exponentialRampToValueAtTime(220, now + 0.20);
        g.gain.setValueAtTime(0.20 * _vol, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        o.start(now); o.stop(now + 0.24);
    });
}

// ── Morte de boss ─────────────────────────────────────────────────────────────
export function somMorteBoss() {
    tocar(ac => {
        const now = ac.currentTime;
        [0, 0.10, 0.20, 0.32].forEach((dt, i) => {
            const freq = [220, 330, 440, 660][i];
            const g = gain(ac, 0.28);
            const o = osc(ac, 'sawtooth', freq, g);
            g.gain.setValueAtTime(0.28 * _vol, now + dt);
            g.gain.exponentialRampToValueAtTime(0.001, now + dt + 0.35);
            o.frequency.setValueAtTime(freq, now + dt);
            o.frequency.exponentialRampToValueAtTime(freq * 0.4, now + dt + 0.35);
            o.start(now + dt); o.stop(now + dt + 0.38);
        });
    });
}

// ── Nível completo ────────────────────────────────────────────────────────────
export function somNivelCompleto() {
    tocar(ac => {
        const now = ac.currentTime;
        const notas = [523, 659, 784, 1047];
        notas.forEach((freq, i) => {
            const g = gain(ac, 0.22);
            const o = osc(ac, 'sine', freq, g);
            const t = now + i * 0.12;
            g.gain.setValueAtTime(0.22 * _vol, t);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
            o.start(t); o.stop(t + 0.40);
        });
    });
}

// ── Game Over ─────────────────────────────────────────────────────────────────
export function somGameOver() {
    tocar(ac => {
        const now = ac.currentTime;
        const notas = [440, 392, 349, 262];
        notas.forEach((freq, i) => {
            const g = gain(ac, 0.24);
            const o = osc(ac, 'sawtooth', freq, g);
            const t = now + i * 0.18;
            g.gain.setValueAtTime(0.24 * _vol, t);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
            o.start(t); o.stop(t + 0.44);
        });
    });
}

// ── Portal encontrado ─────────────────────────────────────────────────────────
export function somPortal() {
    tocar(ac => {
        const now = ac.currentTime;
        const g = gain(ac, 0.16);
        const o = osc(ac, 'sine', 880, g);
        o.frequency.setValueAtTime(880, now);
        o.frequency.exponentialRampToValueAtTime(1760, now + 0.30);
        g.gain.setValueAtTime(0.16 * _vol, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
        o.start(now); o.stop(now + 0.34);
    });
}
