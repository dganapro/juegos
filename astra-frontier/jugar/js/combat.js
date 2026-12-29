// CHOQUE: guardia de los enemigos grandes, golpes seguidos y reacción a cada golpe de espada.
import { GUARD, HITS } from './data.js';
import { V } from './scratch.js';
import { play } from './audio.js';
import { calm } from './blast.js';

const PLAIN = { push: 60, stun: 0.8 }; // golpes de cerca que no son del combo, como la caída de meteoro
const GOLD = [3, 2.2, 0.7];

export class Clash {
  constructor(game) {
    this.game = game;
    this.move = null; // golpe del combo que está impactando ahora mismo
    this.gunT = 0;
    this.rank = 0;
    game.hits = { n: 0, t: 0, pulse: 0, name: '' };
  }

  // antes de aplicar el daño: desgasta la guardia y devuelve el daño real
  strike(e, d, src) {
    if (e.broken > 0) return d * (e.boss ? GUARD.boss.bonus : GUARD.bonus);
    if (!e.guardMax || e.intro || e.dying) return d;
    e.guard -= d * (GUARD.src[src] ?? 1) * (this.move?.guard || 1);
    e.guardT = GUARD.rest;
    if (e.guard <= 0) this.crack(e);
    return d;
  }
  crack(e) {
    const G = this.game,
      fx = G.fx,
      p = e.center(V).clone();
    e.broken = e.boss ? GUARD.boss.broken : GUARD.broken;
    e.stun = Math.max(e.stun, e.broken);
    if (e.boss) {
      e.interrupt();
      e.guardMax *= GUARD.boss.grow;
    }
    fx.ring(p, e.radius * 5 + 14, GOLD, 0.4);
    fx.blast.wave(p, e.radius * 4 + 14, GOLD, 0.6, 0.5);
    fx.spark(p, 18, GOLD, 60, 1.3);
    if (!calm()) fx.star(p, e.radius * 1.4 + 6, [2, 1.8, 1.3], 0.12);
    G.freeze = Math.max(G.freeze, 0.09);
    G.shake(0.7);
    G.stats.breaks++;
    if (e.d.shield) G.stats.walls++;
    G.player.gauge = Math.min(100, G.player.gauge + GUARD.gauge);
    G.pops.push({ p, txt: 'Guardia rota', t: 0, x: 0 });
    G.emit('guardia', e);
    play('shield');
    play('boom', p);
  }

  // reacción física a un golpe de cerca
  stagger(e) {
    const m = this.move || PLAIN,
      free = !e.guardMax || e.broken > 0;
    e.stun = Math.max(e.stun, free ? m.stun : 0.25);
    V.subVectors(e.pos, this.game.player.pos);
    if (m !== PLAIN) V.y *= 0.2;
    e.vel.addScaledVector(V.normalize(), m.push * (free ? 1 : 0.25));
    if (free && m.lift) e.toss(m.lift);
  }
  // un enemigo lanzado contra el suelo
  crash(e) {
    const G = this.game,
      p = e.pos.clone();
    G.fx.ring(p, 30, [1.8, 1.9, 2], 0.4);
    G.fx.dust(p.x, p.z, 12, 1.6, p.y - e.radius);
    G.shake(0.5);
    play('land');
    e.stun = Math.max(e.stun, 1.2);
    G.damage(e, 45 * G.player.up.dmg, p, 'impacto');
  }

  // después del daño: suma al contador
  count(src) {
    const H = this.game.hits,
      gun = src === 'bala' || src === 'misil';
    H.t = HITS.time;
    if (gun && this.gunT > 0) return;
    if (gun) this.gunT = HITS.gun;
    H.n++;
    H.pulse = 1;
    const S = this.game.stats;
    S.maxHits = Math.max(S.maxHits, H.n);
    const next = HITS.names[this.rank];
    if (next && H.n >= next[0]) {
      this.rank++;
      H.name = next[1];
      const P = this.game.player;
      P.gauge = Math.min(100, P.gauge + HITS.gauge);
      this.game.emit('racha', next[1]);
    }
  }

  update(dt) {
    const H = this.game.hits;
    this.gunT = Math.max(0, this.gunT - dt);
    H.pulse = Math.max(0, H.pulse - dt * 6);
    if (H.t > 0 && (H.t -= dt) <= 0) {
      if (H.n >= HITS.min) this.game.bonus(`${H.n} golpes seguidos`, H.n * HITS.score);
      H.n = this.rank = 0;
      H.name = '';
    }
    for (const e of this.game.enemies) {
      if (!e.alive || !e.guardMax) continue;
      if (e.broken > 0) {
        if ((e.broken -= dt) <= 0) e.guard = e.guardMax;
      } else if ((e.guardT = (e.guardT || 0) - dt) <= 0) e.guard = Math.min(e.guardMax, e.guard + e.guardMax * GUARD.regen * dt);
    }
  }
}
