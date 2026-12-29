// LUCES: focos reales que iluminan robots y escenario al disparar, chocar y estallar.
// Siempre existen los mismos, porque cambiar su número obligaría a recompilar los sombreadores en mitad del combate.
import * as THREE from 'three';
import { save } from './core.js';
import { calm } from './blast.js';

const COUNT = 3;

export class Lamps {
  constructor(scene) {
    this.list = Array.from({ length: save.settings.quality === 'baja' ? 0 : COUNT }, () => {
      const l = new THREE.PointLight(0xffffff, 0, 60, 1.4);
      scene.add(l);
      return { l, t: 0, max: 1, k: 0 };
    });
  }
  // el foco más apagado toma el destello nuevo
  pulse(p, color, k, life = 0.1, range = 60) {
    if (!this.list.length) return;
    if (calm()) k *= 0.3;
    let b = null;
    for (const o of this.list) if (!b || o.l.intensity < b.l.intensity) b = o;
    if (b.l.intensity > k * 1.5) return;
    b.l.position.copy(p);
    if (Array.isArray(color)) b.l.color.setRGB(...color);
    else b.l.color.set(color);
    b.l.distance = range;
    b.l.intensity = b.k = k;
    b.t = b.max = life;
  }
  update(dt) {
    for (const o of this.list) {
      if (o.t <= 0) continue;
      o.t = Math.max(0, o.t - dt);
      o.l.intensity = o.k * (o.t / o.max) ** 1.5;
    }
  }
}
