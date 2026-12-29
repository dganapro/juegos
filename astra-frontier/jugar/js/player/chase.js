// JUGADOR: Persecución en Interceptor, viraje cerrado y enjambre al cambiar de forma.
import { WEAPONS } from '../data.js';
import { angDiff, clamp, damp } from '../core.js';
import { D, V, W } from '../scratch.js';
import { play } from '../audio.js';

export const Chase = {
  // pegarse a la cola de un enemigo en vuelo llena `hunt`: al completarse, cañones sin dispersión,
  // más daño y fijación rápida. Se pierde al salirse del cono
  chase(dt) {
    const C = this.mech.chase,
      G = this.game,
      t = this.mode === 0 && this.trans <= 0 && this.alive ? this.prey(C) : null;
    if (t && this.quarry && t.e !== this.quarry.e) this.hunt *= 0.3;
    if (t) this.quarry = t;
    const was = this.hunt;
    this.hunt = clamp(this.hunt + (t ? dt / C.time : -dt / C.lose));
    if (!this.hunt || !this.quarry?.e.alive) {
      this.hunt = 0;
      this.quarry = null;
    }
    if (this.hunt === 1 && was < 1) {
      G.emit('caza', this.quarry.e);
      play('lock');
      G.lamps.pulse(this.pos, this.unit.paint.glow, 240, 0.25, 60);
    }
  },
  // el blanco en vuelo más centrado con el morro, dentro de la distancia de caza
  prey(C) {
    this.forward(W);
    let best = null,
      q = Math.cos(C.angle);
    for (const t of this.game.targets()) {
      if (!t.e.d?.fly || t.e.boss) continue;
      V.copy(t.p).sub(this.pos);
      const d = V.length();
      if (d < C.near || d > C.far) continue;
      const k = V.dot(W) / d + (t.e === this.quarry?.e ? 0.02 : 0);
      if (k > q) ((q = k), (best = t));
    }
    return best;
  },
  hunting() {
    return this.mode === 0 && this.hunt === 1;
  },
  // sin tocar la palanca, el caza iguala la velocidad de su presa para no pasarse de largo
  pace(v, s, mv) {
    if (this.boosting || this.launch > 0 || Math.abs(mv.y) > 0.2 || this.hunt < 0.35 || !this.quarry) return v;
    const e = this.quarry.e,
      C = this.mech.chase,
      gap = V.copy(e.pos).sub(this.pos).length() - C.hold;
    this.forward(D);
    return clamp(e.vel.dot(D) + gap * 0.9, s.brake, s.boost * 0.9);
  },

  // impulso y freno a la vez: viraje cerrado. Gasta energía y velocidad a cambio de girar mucho más
  hardTurn(dt, mv) {
    const T = this.mech.hardTurn,
      on = this.boosting && mv.y < -0.2 && this.turnT <= 0 && Math.abs(angDiff(this.heading, this.yaw)) + Math.abs(this.pitch - this.pit) > 0.06;
    if (on && !this.tight) {
      this.rush(this.vel, 0.25);
      this.game.emit('viraje');
    }
    this.tight = on;
    this.tightK = damp(this.tightK || 0, +on, 9, dt);
    if (on) this.energy = Math.max(0, this.energy - T.cost * dt);
    return on;
  },

  // cambiar de forma con blancos fijados suelta un enjambre sin parar el movimiento
  swarm() {
    const S = this.mech.swarm,
      G = this.game,
      list = this.locks.filter((t) => t.e.alive),
      id = this.rack(),
      w = WEAPONS[id];
    this.locks = [];
    if (!list.length) return 0;
    const n = Math.min(S.max, list.length * S.each);
    this.ammo[id] = Math.max(0, this.ammo[id] - list.length);
    this.regenT[id] = 0;
    for (let i = 0; i < n; i++)
      G.later(0.05 + i * S.gap, () => {
        if (!this.alive) return;
        const t = list[i % list.length],
          live = t.e.alive ? t : G.targets()[0] || null;
        this.launchMissile(live, w, i, this.damage(w.damage * S.damage), 2.2);
        if (i % 3 === 0) play('lock');
      });
    G.lamps.pulse(this.pos, this.unit.paint.glow, 500, 0.4, 90);
    G.emit('tech', 'Enjambre');
    G.stats.swarms = (G.stats.swarms || 0) + 1;
    return n;
  },
};
