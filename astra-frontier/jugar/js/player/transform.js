// JUGADOR: Componente único de transformación y técnicas de cambio.
import { WEAPONS } from '../data.js';
import { V } from '../scratch.js';
import { play } from '../audio.js';
import { calm } from '../blast.js';

export const Transform = {
  // una pieza encaja en su sitio: chispas en la junta
  lockPiece(g) {
    const fx = this.game.fx;
    g.getWorldPosition(V);
    fx.spark(V, 4, [2.8, 2.2, 1.2], 30, 0.4);
    if (!calm()) fx.flash(V, 3.6, [1.1, 1.9, 2.2], 0.09);
  },
  transform(to) {
    if (this.trans > 0 || this.act || (this.melee && !this.melee.hit) || to === this.mode || !this.alive) return;
    const T = this.mech.transform,
      G = this.game,
      quick = this.boosting || this.dodge > 0;
    this.endMelee();
    this.prev = this.mode;
    this.mode = to;
    this.tk = 0;
    this.slam = this.dive = false;
    this.airJumps = 1;
    this.turnT = 0;
    this.transDur = this.trans = quick ? T.quick : T.normal;
    this.model.setMode(this.prev, to);
    this.model.onLock = this.fp ? null : (g) => this.lockPiece(g);
    this.bonus = T.bonusTime + this.trans;
    play('transform');
    G.stats.transforms++;
    this.invuln = Math.max(this.invuln, this.trans);
    G.fx.ring(this.pos, 22, [0.8, 2.2, 2.6], 0.4);
    G.fx.spark(this.pos, 16, [1.2, 2.4, 2.8], 34, 0.9);
    G.emit('mode', to);
    const swarm = this.swarm();
    if (this.tech <= 0) {
      // técnica de cambio: la transformación también es un movimiento de combate
      const air = this.pos.y - this.foot > 16;
      this.tech = T.techCooldown;
      if (to === 2 && air) {
        this.slam = true;
        this.vel.y = -85;
        this.vel.x *= 0.5;
        this.vel.z *= 0.5;
        G.emit('tech', 'Caída de meteoro');
      } else if (to === 0) {
        this.launch = 0.75;
        if (this.grounded) this.pos.y += 3;
        this.heading = this.yaw;
        this.pit = Math.max(this.pitch, this.grounded ? 0.4 : -0.2);
        this.vel.copy(V.set(-Math.sin(this.yaw), 0.5, -Math.cos(this.yaw)).normalize().multiplyScalar(120));
        G.emit('tech', 'Despegue de catapulta');
      } else if (to === 1) {
        // con impulso sigue deslizándose; sin él, se clava en el aire
        this.vel.multiplyScalar(quick ? T.keep : 0.15);
        if (!quick) G.slow = 1.1;
        this.ammo[this.rack()] = Math.min(WEAPONS[this.rack()].mag, this.ammo[this.rack()] + 4);
        if (!swarm) G.emit('tech', 'Freno Astra');
      } else this.tech = 0;
    }
  },
};
