// Utilitários partilhados
import { scene } from './renderer.js';

export function animarDestruicao(bloco) {
    // O chunk group está sempre em (0,0,0), por isso bloco.position é world pos.
    // Mover para a scene root garante que a animação permanece visível
    // mesmo que o chunk fique invisible ou seja removido.
    const wx = bloco.position.x, wy = bloco.position.y, wz = bloco.position.z;
    if (bloco.parent) bloco.parent.remove(bloco);
    bloco.position.set(wx, wy, wz);
    scene.add(bloco);

    let t = 0;
    function tick() {
        t += 0.055;
        bloco.scale.setScalar(Math.max(0, 1 - t));
        bloco.rotation.y += 0.16;
        bloco.position.y += 0.025;
        if (t >= 1) { scene.remove(bloco); }
        else requestAnimationFrame(tick);
    }
    tick();
}
