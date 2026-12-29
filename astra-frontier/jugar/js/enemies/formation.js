// FORMACIONES: un líder decide y los demás mantienen su puesto y disparan con él. Sin líder, se dispersan.
import { V, W, D } from '../scratch.js';
import { damp, rand, angDiff } from '../core.js';

// puesto de cada escolta respecto al líder: [derecha, arriba, detrás]
const SHAPES = {
  cuna: (i) => [(i % 2 ? 1 : -1) * 13 * Math.ceil(i / 2), -1.5 * Math.ceil(i / 2), 12 * Math.ceil(i / 2)],
  linea: (i) => [(i % 2 ? 1 : -1) * 16 * Math.ceil(i / 2), 0, 2],
  diamante: (i) => [[-14, 0, 13], [14, 0, 13], [0, 0, 26], [0, 12, 13]][(i - 1) % 4],
  muro: (i) => [[-15, 0, 3], [15, 0, 3], [-8, 13, 3], [8, 13, 3]][(i - 1) % 4],
};
export class Formation {
  constructor(game, shape, members) {
    this.game = game;
    this.all = members;
    this.lead = members[0];
    this.on = true;
    this.size = members.length;
    this.off = members.map((_, i) => (i ? SHAPES[shape](i) : [0, 0, 0]));
    members.forEach((m, i) => {
      m.form = this;
      m.slotN = i;
    });
  }
  // posición del puesto n en el mundo
  slot(n, o, l = this.lead) {
    const [x, y, z] = this.off[n],
      c = Math.cos(l.yaw),
      s = Math.sin(l.yaw);
    return o.set(l.pos.x + c * x + s * z, l.pos.y + y, l.pos.z - s * x + c * z);
  }
  // velocidad deseada de una escolta
  steer(m, want, dt) {
    const l = this.lead;
    this.slot(m.slotN, V).sub(m.pos).multiplyScalar(1.9);
    want.copy(l.vel).add(V);
    const max = Math.max(m.d.speed, l.d.speed) * 1.45;
    if (want.length() > max) want.setLength(max);
    m.yaw += angDiff(m.yaw, l.yaw) * (1 - Math.exp(-5 * dt));
    m.g.rotation.set(
      l.type === m.type ? damp(m.g.rotation.x, l.g.rotation.x, 6, dt) : 0,
      m.yaw,
      damp(m.g.rotation.z, l.g.rotation.z, 5, dt),
      'YXZ',
    );
  }
  // el líder abre fuego: toda la formación dispara una ráfaga corta
  volley() {
    for (const m of this.all)
      if (m !== this.lead && m.alive && m.burst <= 0 && m.stun <= 0) {
        m.burst = Math.max(2, Math.round(m.d.shot.burst / 2));
        m.gap = rand(0.25, 0.5);
      }
  }
  lost(m, src) {
    const G = this.game,
      left = this.all.filter((e) => e.alive).length;
    this.t0 ??= G.time;
    if (this.on && m === this.lead) {
      this.on = false;
      for (const e of this.all)
        if (e.alive) {
          e.state = 'RETREAT';
          e.t = 0;
          e.slot = rand(6.28);
          e.stun = 0.7;
          e.cd = rand(2, 3.5);
          e.vel.add(W.set(rand(-40, 40), rand(-14, 24), rand(-40, 40)));
        }
      if (left && src) G.bonus('Líder derribado: formación rota', 500);
    }
    if (!left && src && this.size > 2 && G.time - this.t0 < 9) G.bonus('Escuadrilla completa', 900);
  }
}
// coloca la formación mirando al centro del combate
export function placeFormation(n, shape, at, yaw) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  return Array.from({ length: n }, (_, i) => {
    const [x, y, z] = i ? SHAPES[shape](i) : [0, 0, 0];
    return D.set(at.x + c * x + s * z, at.y + y, at.z - s * x + c * z).clone();
  });
}
