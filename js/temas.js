import * as THREE from 'three';
import { TEMAS } from './config.js';
import { G } from './estado.js';
import { scene, renderer, bloomPass, luzAmbiente, luzDirecional, luzHemisferica, luzNeonRoxo, luzNeonCiano } from './renderer.js';
import { criarTexturasParaNivel } from './textures.js';

// ── Aplicar tema visual a um nível ───────────────────────────────────────────
export function aplicarTema(n) {
    const tema = TEMAS[n];
    if (!tema) return;

    if (G.ambienteEnvMap)  { G.ambienteEnvMap.dispose();   G.ambienteEnvMap  = null; scene.environment = null; }
    if (G.grupoFundo)      { scene.remove(G.grupoFundo);   G.grupoFundo      = null; }
    if (G.partSistema)     { scene.remove(G.partSistema.grupo); G.partSistema = null; }
    if (G.texBlocoTema)    { G.texBlocoTema.dispose();    G.texBlocoTema    = null; }
    if (G.texNormalTema)   { G.texNormalTema.dispose();   G.texNormalTema   = null; }
    if (G.texRoughnessTema){ G.texRoughnessTema.dispose(); G.texRoughnessTema = null; }
    if (G.matParede)       { G.matParede.dispose();        G.matParede       = null; }
    if (G.matDest)         { G.matDest.dispose();          G.matDest         = null; }

    const tex = criarTexturasParaNivel(n);
    G.texBlocoTema     = tex.bloco;
    G.texNormalTema    = tex.normalMap;
    G.texRoughnessTema = tex.roughnessMap;

    // Materiais partilhados — criados UMA vez por nível (evita centenas de shader compilations)
    if (tema.useFisico) {
        const baseGelo = {
            map: G.texBlocoTema, normalMap: G.texNormalTema, roughnessMap: G.texRoughnessTema,
            color: new THREE.Color(tema.geloColor), transmission: tema.geloTrans,
            roughness: tema.geloRough, metalness: tema.geloMetal ?? 0.0, ior: tema.geloIor,
            attenuationColor: new THREE.Color(tema.geloAttenCol), attenuationDistance: tema.geloAttenDist,
            emissive: new THREE.Color(tema.geloEmissive), emissiveIntensity: tema.geloEmissiveInt,
        };
        G.matParede = new THREE.MeshPhysicalMaterial({ ...baseGelo, thickness: tema.geloThick * 1.30 });
        G.matDest   = new THREE.MeshPhysicalMaterial({ ...baseGelo, thickness: tema.geloThick * 0.65 });
    } else {
        G.matParede = new THREE.MeshStandardMaterial({
            map: G.texBlocoTema, normalMap: G.texNormalTema, roughnessMap: G.texRoughnessTema,
            color: new THREE.Color(tema.blocoColor ?? 0xFFFFFF),
            roughness: tema.paredeRough, metalness: tema.paredeMetalness ?? 0.0,
            emissive: new THREE.Color(tema.paredeEmissive), emissiveIntensity: tema.paredeEmissiveInt,
        });
        G.matDest = new THREE.MeshStandardMaterial({
            map: G.texBlocoTema, normalMap: G.texNormalTema, roughnessMap: G.texRoughnessTema,
            color: new THREE.Color(tema.blocoColor ?? 0xFFFFFF),
            roughness: tema.destRough, metalness: tema.destMetalness ?? 0.0,
            emissive: new THREE.Color(tema.destEmissive), emissiveIntensity: tema.destEmissiveInt,
        });
    }

    scene.background = new THREE.Color(tema.corFundo);
    scene.fog = new THREE.Fog(tema.corNevoa, tema.nevaStart, tema.nevaEnd);

    luzAmbiente.color.set(tema.luzAmb.cor);   luzAmbiente.intensity = tema.luzAmb.int;
    luzDirecional.color.set(tema.luzDir.cor); luzDirecional.intensity = tema.luzDir.int;
    luzHemisferica.color.set(tema.luzHemi.ceu);
    luzHemisferica.groundColor.set(tema.luzHemi.chao);
    luzHemisferica.intensity = tema.luzHemi.int;
    luzNeonRoxo.color.set(tema.neonA.cor);
    luzNeonCiano.color.set(tema.neonB.cor);

    // Environment map para o nível de gelo (transmission precisa de reflexos)
    if (n === 1) {
        const cv = document.createElement('canvas');
        cv.width = 1024; cv.height = 512;
        const ctx = cv.getContext('2d');
        const gd  = ctx.createLinearGradient(0, 0, 0, 512);
        gd.addColorStop(0,    '#3A8EC8');
        gd.addColorStop(0.35, '#70B8E0');
        gd.addColorStop(0.60, '#B8DFF5');
        gd.addColorStop(0.78, '#DFF0FA');
        gd.addColorStop(1,    '#F0F8FF');
        ctx.fillStyle = gd; ctx.fillRect(0, 0, 1024, 512);
        const sg = ctx.createRadialGradient(720, 80, 0, 720, 80, 130);
        sg.addColorStop(0,   'rgba(255,255,235,0.95)');
        sg.addColorStop(0.3, 'rgba(255,245,200,0.40)');
        sg.addColorStop(1,   'rgba(150,210,240,0)');
        ctx.fillStyle = sg; ctx.fillRect(0, 0, 1024, 512);
        const rf = ctx.createLinearGradient(0, 400, 0, 512);
        rf.addColorStop(0, 'rgba(200,240,255,0)');
        rf.addColorStop(1, 'rgba(220,248,255,0.55)');
        ctx.fillStyle = rf; ctx.fillRect(0, 0, 1024, 512);
        const envTex = new THREE.CanvasTexture(cv);
        envTex.mapping = THREE.EquirectangularReflectionMapping;
        const pmrem   = new THREE.PMREMGenerator(renderer);
        G.ambienteEnvMap = pmrem.fromEquirectangular(envTex).texture;
        envTex.dispose(); pmrem.dispose();
        scene.environment = G.ambienteEnvMap;
    }

    if (tema.bloomStrength !== undefined) {
        bloomPass.strength  = tema.bloomStrength;
        bloomPass.radius    = tema.bloomRadius;
        bloomPass.threshold = tema.bloomThreshold;
    }

    G.grupoFundo = criarFundoNivel(n);
    scene.add(G.grupoFundo);

    G.partSistema = criarParticulasNivel(n);
    if (G.partSistema) scene.add(G.partSistema.grupo);
}

// ════ CTRL+F: TEMAS-FUNDO ════
// Cenário 3D de fundo por nível (montanhas, árvores, dunas, vulcões, estrelas).
// Cada if/else if corresponde a um nível (n===1 a n===5).
// Os objetos são adicionados a um THREE.Group e colocados na cena via aplicarTema().
// Para mudar a cor do fundo/céu alterar tema.corFundo em TEMAS[n] no config.js.
export function criarFundoNivel(n) {
    const g = new THREE.Group();

    if (n === 1) {
        const matMont = new THREE.MeshStandardMaterial({ color: 0xBEDFF5, roughness: 0.88 });
        const matNeve = new THREE.MeshStandardMaterial({ color: 0xF4FAFF, roughness: 0.80 });
        const matIce  = new THREE.MeshPhysicalMaterial({ color: 0x88CCEE, roughness: 0.12, metalness: 0.15, transmission: 0.45, thickness: 1.2, ior: 1.31 });

        // Crista principal (atrás do mapa, z negativo) — visível dentro da névoa
        const backPositions = [[-68,0],[-46,-6],[-22,-2],[4,-8],[28,-4],[52,-7],[76,-2]];
        backPositions.forEach(([x, dz], i) => {
            const h = 18 + (i % 4) * 9;
            const r = 7 + (i % 3) * 3;
            const mt = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), matMont);
            mt.position.set(x, h / 2 - 12, -46 + dz);
            g.add(mt);
            const capH = h * 0.30, capR = r * 0.38;
            const cap = new THREE.Mesh(new THREE.ConeGeometry(capR, capH, 7), matNeve);
            cap.position.set(x, h - 12 - capH * 0.25, -46 + dz);
            g.add(cap);
        });

        // Crista lateral esquerda
        [[-78,-14],[-88,2],[-82,16],[-76,-28]].forEach(([x, z], i) => {
            const h = 14 + i * 5;
            const r = 6 + i * 2;
            const mt = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), matMont);
            mt.position.set(x, h / 2 - 10, z);
            g.add(mt);
            const capH = h * 0.28, capR = r * 0.35;
            const cap = new THREE.Mesh(new THREE.ConeGeometry(capR, capH, 6), matNeve);
            cap.position.set(x, h - 10 - capH * 0.25, z);
            g.add(cap);
        });

        // Crista lateral direita
        [[78,-12],[88,4],[82,20],[76,-26]].forEach(([x, z], i) => {
            const h = 16 + i * 4;
            const r = 6 + i * 2;
            const mt = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), matMont);
            mt.position.set(x, h / 2 - 10, z);
            g.add(mt);
            const capH = h * 0.28, capR = r * 0.35;
            const cap = new THREE.Mesh(new THREE.ConeGeometry(capR, capH, 6), matNeve);
            cap.position.set(x, h - 10 - capH * 0.25, z);
            g.add(cap);
        });

        // Cristais de gelo translúcidos mais próximos e numerosos
        for (let i = 0; i < 22; i++) {
            const ang  = (i / 22) * Math.PI * 2;
            const dist = 36 + Math.random() * 22;
            const h    = 4 + Math.random() * 15;
            const ib   = new THREE.Mesh(new THREE.ConeGeometry(1.2 + Math.random() * 3.2, h, 5), matIce);
            ib.position.set(Math.cos(ang) * dist, h / 2 - 10, Math.sin(ang) * dist);
            ib.rotation.y = Math.random() * Math.PI;
            g.add(ib);
        }

        const oceano = new THREE.Mesh(new THREE.PlaneGeometry(500, 500),
            new THREE.MeshStandardMaterial({ color: 0x1A6AAA, roughness: 0.04, metalness: 0.55 }));
        oceano.rotation.x = -Math.PI / 2; oceano.position.y = -10; g.add(oceano);

    } else if (n === 2) {
        const matTronco = new THREE.MeshStandardMaterial({ color: 0x2A1508, roughness: 0.94 });
        const matFolha  = new THREE.MeshStandardMaterial({ color: 0x1A4010, roughness: 0.90 });
        for (let i = 0; i < 22; i++) {
            const ang  = (i / 22) * Math.PI * 2;
            const dist = 48 + Math.random() * 45;
            const h    = 22 + Math.random() * 38;
            const tr   = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 2.2, h, 7), matTronco);
            tr.position.set(Math.cos(ang) * dist, h / 2 - 6, Math.sin(ang) * dist);
            g.add(tr);
            for (let k = 0; k < 3; k++) {
                const cp = new THREE.Mesh(new THREE.ConeGeometry(10 - k * 2.5, 9 + k * 3.5, 7), matFolha);
                cp.position.set(Math.cos(ang) * dist, h - 3 - k * 6, Math.sin(ang) * dist);
                g.add(cp);
            }
        }
        const matPedra = new THREE.MeshStandardMaterial({ color: 0x404830, roughness: 0.94 });
        [-75, 80].forEach(x => {
            for (let c2 = 0; c2 < 5; c2++) {
                const ph = 6 + Math.random() * 12;
                const p  = new THREE.Mesh(new THREE.BoxGeometry(2.5, ph, 2.5), matPedra);
                p.position.set(x + c2 * 6, ph / 2 - 7, -70 + Math.random() * 25); g.add(p);
            }
        });
        const chaoF = new THREE.Mesh(new THREE.PlaneGeometry(500, 500),
            new THREE.MeshStandardMaterial({ color: 0x1C2B0E, roughness: 0.99 }));
        chaoF.rotation.x = -Math.PI / 2; chaoF.position.y = -9; g.add(chaoF);

    } else if (n === 3) {
        const matPir   = new THREE.MeshStandardMaterial({ color: 0xAA8028, roughness: 0.80 });
        const pir      = new THREE.Mesh(new THREE.ConeGeometry(28, 44, 4), matPir);
        pir.position.set(-85, 14, -105); pir.rotation.y = Math.PI / 4; g.add(pir);
        const matRuina = new THREE.MeshStandardMaterial({ color: 0xB89040, roughness: 0.84 });
        [65, 85, -65, -85].forEach((x, i) => {
            const ph = 7 + i * 3;
            const p  = new THREE.Mesh(new THREE.BoxGeometry(3.5, ph, 3.5), matRuina);
            p.position.set(x, ph / 2 - 8, -75); g.add(p);
        });
        const matDuna = new THREE.MeshStandardMaterial({ color: 0xCC9A40, roughness: 0.97 });
        for (let i = 0; i < 14; i++) {
            const ang  = (i / 14) * Math.PI * 2;
            const dist = 52 + Math.random() * 35;
            const duna = new THREE.Mesh(new THREE.SphereGeometry(12 + Math.random() * 18, 8, 5), matDuna);
            duna.scale.y = 0.22 + Math.random() * 0.18;
            duna.position.set(Math.cos(ang) * dist, -10, Math.sin(ang) * dist); g.add(duna);
        }
        const chaoD = new THREE.Mesh(new THREE.PlaneGeometry(600, 600),
            new THREE.MeshStandardMaterial({ color: 0xD4A830, roughness: 0.97 }));
        chaoD.rotation.x = -Math.PI / 2; chaoD.position.y = -10; g.add(chaoD);

    } else if (n === 4) {
        const matVulc = new THREE.MeshStandardMaterial({ color: 0x180500, roughness: 0.92 });
        const matLava = new THREE.MeshStandardMaterial({ color: 0xFF2200, emissive: 0xFF1100, emissiveIntensity: 0.75, roughness: 0.55 });
        [-85, 85, 10].forEach((x, i) => {
            const h    = 32 + i * 12;
            const v    = new THREE.Mesh(new THREE.ConeGeometry(16 + i * 5, h, 8), matVulc);
            v.position.set(x, h / 2 - 12, -90 + i * 12); g.add(v);
            const crat = new THREE.Mesh(new THREE.CircleGeometry(6 + i * 1.5, 8), matLava);
            crat.rotation.x = -Math.PI / 2;
            crat.position.set(x, h - 13, -90 + i * 12); g.add(crat);
        });
        const lavaPlano = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), matLava);
        lavaPlano.rotation.x = -Math.PI / 2; lavaPlano.position.y = -10; g.add(lavaPlano);
        const matRocha = new THREE.MeshStandardMaterial({ color: 0x1A0600, roughness: 0.90 });
        for (let i = 0; i < 10; i++) {
            const ang = (i / 10) * Math.PI * 2;
            const dist = 42 + Math.random() * 30;
            const pr   = new THREE.Mesh(new THREE.BoxGeometry(5 + Math.random() * 7, 2.5, 5 + Math.random() * 7), matRocha);
            pr.position.set(Math.cos(ang) * dist, -4 + Math.random() * 6, Math.sin(ang) * dist); g.add(pr);
        }
        [[0,0],[20,20],[20,-20],[-20,20],[-20,-20]].forEach(([ox,oz]) => {
            const ll = new THREE.PointLight(0xFF2200, 6.0, 40);
            ll.position.set(ox, -8, oz); g.add(ll);
        });

    } else if (n === 5) {
        const matEst = new THREE.MeshBasicMaterial({ color: 0xFFFFFF });
        for (let i = 0; i < 250; i++) {
            const a1   = Math.random() * Math.PI * 2;
            const a2   = (Math.random() - 0.5) * Math.PI;
            const dist = 85 + Math.random() * 65;
            const s    = new THREE.Mesh(new THREE.SphereGeometry(0.08 + Math.random() * 0.32, 4, 4), matEst);
            s.position.set(Math.cos(a1)*Math.cos(a2)*dist, Math.sin(a2)*dist, Math.sin(a1)*Math.cos(a2)*dist);
            g.add(s);
        }
        const planeta = new THREE.Mesh(new THREE.SphereGeometry(22, 20, 16),
            new THREE.MeshStandardMaterial({ color: 0x3344AA, roughness: 0.82, emissive: 0x110033, emissiveIntensity: 0.35 }));
        planeta.position.set(-95, 32, -125); g.add(planeta);
        const anel = new THREE.Mesh(new THREE.TorusGeometry(36, 4.5, 4, 36),
            new THREE.MeshBasicMaterial({ color: 0x8866AA, transparent: true, opacity: 0.60, side: THREE.DoubleSide }));
        anel.position.copy(planeta.position); anel.rotation.x = Math.PI / 3; g.add(anel);
        const matNeb1 = new THREE.MeshBasicMaterial({ color: 0x5511CC, transparent: true, opacity: 0.11, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false });
        g.add(new THREE.Mesh(new THREE.SphereGeometry(210, 16, 12), matNeb1));
        const matNeb2 = new THREE.MeshBasicMaterial({ color: 0xCC1188, transparent: true, opacity: 0.07, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false });
        const neb2    = new THREE.Mesh(new THREE.SphereGeometry(185, 16, 12), matNeb2);
        neb2.rotation.y = 0.6; g.add(neb2);
        const matNeb3 = new THREE.MeshBasicMaterial({ color: 0x0044CC, transparent: true, opacity: 0.08, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false });
        const neb3    = new THREE.Mesh(new THREE.SphereGeometry(195, 16, 12), matNeb3);
        neb3.rotation.z = 0.4; g.add(neb3);
        [[0,4,0],[18,3,18],[18,3,-18],[-18,3,18],[-18,3,-18]].forEach(([ox,oy,oz]) => {
            const lg = new THREE.PointLight(0x6600FF, 3.5, 28);
            lg.position.set(ox, oy, oz); g.add(lg);
        });
    }

    return g;
}

// ════ CTRL+F: PARTICULAS-AMBIENTE ════
// Sistema de partículas ambiente por nível:
//   nível 1 → neve (110 flocos, caem de y=18 para y=-0.6)
//   nível 2 → pirilampos (28, brilham sinusoidalmente)
//   nível 3 → areia (70 grãos, movem-se horizontalmente)
//   nível 4 → brasas (65, sobem e desaparecem — opacity diminui com delta)
//   nível 5 → poeira estelar (90, flutuam com variação de opacidade)
// Para mudar o número de partículas alterar o limite do for (ex: i < 110).
// Para mudar a cor das partículas alterar o 'color' no MeshBasicMaterial.
export function criarParticulasNivel(n) {
    const grupo     = new THREE.Group();
    const particulas = [];

    if (n === 1) {
        for (let i = 0; i < 110; i++) {
            const p = new THREE.Mesh(
                new THREE.SphereGeometry(0.04 + Math.random() * 0.10, 4, 4),
                new THREE.MeshBasicMaterial({ color: 0xEEF8FF, transparent: true, opacity: 0.65 + Math.random() * 0.35 })
            );
            p.position.set((Math.random()-0.5)*55, 1+Math.random()*18, (Math.random()-0.5)*55);
            grupo.add(p);
            particulas.push({ mesh: p, tipo: 'neve', vel: { x:(Math.random()-0.5)*0.25, y:-(0.4+Math.random()*1.2), z:(Math.random()-0.5)*0.25 } });
        }
    } else if (n === 2) {
        for (let i = 0; i < 28; i++) {
            const p = new THREE.Mesh(
                new THREE.SphereGeometry(0.07, 6, 6),
                new THREE.MeshBasicMaterial({ color: Math.random()>0.4?0xAAFF44:0x44FFAA, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending })
            );
            p.position.set((Math.random()-0.5)*38, 0.4+Math.random()*3.5, (Math.random()-0.5)*38);
            grupo.add(p);
            particulas.push({ mesh: p, tipo: 'pirilampo', vel: { x:(Math.random()-0.5)*0.40, y:(Math.random()-0.5)*0.18, z:(Math.random()-0.5)*0.40 }, fase: Math.random()*Math.PI*2 });
        }
    } else if (n === 3) {
        for (let i = 0; i < 70; i++) {
            const p = new THREE.Mesh(
                new THREE.SphereGeometry(0.03+Math.random()*0.07, 3, 3),
                new THREE.MeshBasicMaterial({ color: 0xD4A850, transparent: true, opacity: 0.35+Math.random()*0.40 })
            );
            p.position.set((Math.random()-0.5)*48, 0.2+Math.random()*2.5, (Math.random()-0.5)*48);
            grupo.add(p);
            particulas.push({ mesh: p, tipo: 'areia', vel: { x: 1.2+Math.random()*2.2, y:0, z:(Math.random()-0.5)*0.4 } });
        }
    } else if (n === 4) {
        for (let i = 0; i < 65; i++) {
            const isAceso = Math.random() > 0.35;
            const p = new THREE.Mesh(
                new THREE.SphereGeometry(0.04+Math.random()*0.11, 4, 4),
                new THREE.MeshBasicMaterial({ color: isAceso?(Math.random()>0.5?0xFF4400:0xFF8800):0x441100, transparent: true, opacity: isAceso?0.85:0.50, blending: THREE.AdditiveBlending })
            );
            p.position.set((Math.random()-0.5)*42, 0.3+Math.random()*5, (Math.random()-0.5)*42);
            grupo.add(p);
            particulas.push({ mesh: p, tipo: 'brasa', vel: { x:(Math.random()-0.5)*1.0, y:0.8+Math.random()*2.2, z:(Math.random()-0.5)*1.0 } });
        }
    } else if (n === 5) {
        for (let i = 0; i < 90; i++) {
            const p = new THREE.Mesh(
                new THREE.SphereGeometry(0.03+Math.random()*0.07, 4, 4),
                new THREE.MeshBasicMaterial({ color: Math.random()>0.5?0xAA88FF:0x88AAFF, transparent: true, opacity: 0.35+Math.random()*0.55, blending: THREE.AdditiveBlending })
            );
            p.position.set((Math.random()-0.5)*52, 0.2+Math.random()*5, (Math.random()-0.5)*52);
            grupo.add(p);
            particulas.push({ mesh: p, tipo: 'estrela', vel: { x:(Math.random()-0.5)*0.45, y:(Math.random()-0.5)*0.28, z:(Math.random()-0.5)*0.45 }, fase: Math.random()*Math.PI*2 });
        }
    }

    return particulas.length ? { grupo, particulas } : null;
}

// ── Atualizar partículas ambiente ─────────────────────────────────────────────
export function atualizarParticulas(delta) {
    if (!G.partSistema) return;
    const LX = 30, LY = 22, LZ = 30;
    for (const p of G.partSistema.particulas) {
        p.mesh.position.x += p.vel.x * delta;
        p.mesh.position.y += p.vel.y * delta;
        p.mesh.position.z += p.vel.z * delta;
        switch (p.tipo) {
            case 'neve':
                if (p.mesh.position.y < -0.6) p.mesh.position.y = 18;
                if (Math.abs(p.mesh.position.x) > LX) p.mesh.position.x = -p.mesh.position.x * 0.9;
                if (Math.abs(p.mesh.position.z) > LZ) p.mesh.position.z = -p.mesh.position.z * 0.9;
                break;
            case 'pirilampo':
                p.fase += delta * (0.9 + Math.random() * 0.3);
                p.mesh.material.opacity = 0.25 + Math.abs(Math.sin(p.fase * 1.8)) * 0.75;
                if (Math.abs(p.mesh.position.x) > LX) p.vel.x *= -1;
                if (p.mesh.position.y > 4.2 || p.mesh.position.y < 0.2) p.vel.y *= -1;
                if (Math.abs(p.mesh.position.z) > LZ) p.vel.z *= -1;
                break;
            case 'areia':
                if (p.mesh.position.x > LX) p.mesh.position.x = -LX;
                if (Math.abs(p.mesh.position.z) > LZ) p.vel.z *= -1;
                break;
            case 'brasa':
                p.mesh.material.opacity = Math.max(0, p.mesh.material.opacity - delta * 0.28);
                if (p.mesh.position.y > LY || p.mesh.material.opacity <= 0) {
                    p.mesh.position.set((Math.random()-0.5)*42, 0.3+Math.random()*3, (Math.random()-0.5)*42);
                    p.mesh.material.opacity = 0.85;
                }
                break;
            case 'estrela':
                p.fase += delta * 0.55;
                p.mesh.material.opacity = 0.18 + Math.abs(Math.sin(p.fase)) * 0.55;
                if (Math.abs(p.mesh.position.x) > LX) p.vel.x *= -1;
                if (p.mesh.position.y > 5.5 || p.mesh.position.y < 0.15) p.vel.y *= -1;
                if (Math.abs(p.mesh.position.z) > LZ) p.vel.z *= -1;
                break;
        }
    }
}
