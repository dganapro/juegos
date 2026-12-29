// REFUERZOS: cartas que se eligen entre oleadas de supervivencia. Los datos, en BOOSTS de data.js.
import { BOOST, BOOSTS, CAREER, WEAPONS } from './data.js';
import { draw, levelOf, masteryOf } from './progress.js';
import { save, rand } from './core.js';
import { D, UP, V } from './scratch.js';
import { play } from './audio.js';

const ARC = [1.4, 2.4, 3];
const GUNS = new Set(['bala', 'gemelo', 'misil', 'extra', 'canon', 'melee', 'blast', 'tecnica', 'filo']);

export class Kit {
  constructor(game) {
    this.game = game;
    this.own = {};
    this.cards = [];
    this.due = 0; // cartas pendientes de elegir
    this.lucky = false;
    this.hits = 0;
    this.paid = 0;
    this.free = 0;
    game.player.ward = 0;
  }
  // al despegar: cambios gratis, reglas del día y cartas de salida
  prepare() {
    const G = this.game,
      P = G.player,
      m = masteryOf(save, P.unit.id).level;
    this.free = BOOST.free + (m >= CAREER.reroll ? 1 : 0);
    this.due = m >= CAREER.start ? 1 : 0;
    for (const r of G.mission.rules || []) {
      for (const k in r.up) P.up[k] *= r.up[k];
      if (r.gauge) this.gauge(r.gauge);
      this.due += r.start || 0;
    }
  }
  rule(k) {
    return (this.game.mission.rules || []).reduce((a, r) => a + (+r[k] || 0), 0);
  }
  n(id) {
    return this.own[id] || 0;
  }
  gauge(k) {
    const o = this.game.player.mech.overdrive;
    o.perDamage *= k;
    o.perKill *= k;
  }

  // ---------- elegir ----------
  deal(skip) {
    this.cards = draw({ own: this.own, level: levelOf(save).level, wave: this.game.cleared, lucky: this.lucky, skip });
    if (!this.cards.length) this.due = 0;
  }
  get price() {
    return this.free > 0 ? 0 : BOOST.price * 2 ** this.paid;
  }
  // cambia las tres cartas: primero las gratis, luego con créditos
  reroll() {
    const c = this.price;
    if (save.credits < c) return false;
    if (this.free > 0) this.free--;
    else {
      save.credits -= c;
      this.paid++;
    }
    this.deal(this.cards);
    return true;
  }
  take(i) {
    const id = this.cards[i],
      b = BOOSTS[id],
      G = this.game,
      P = G.player;
    if (!b) return false;
    this.own[id] = this.n(id) + 1;
    this.cards = [];
    this.due = Math.max(0, this.due - 1);
    this.lucky = false;
    for (const k in b.up) P.up[k] *= b.up[k];
    if (b.hp) {
      const was = P.max;
      P.max *= b.hp;
      P.hp = Math.min(P.max, P.hp + Math.max(0, P.max - was));
    }
    if (b.gauge) this.gauge(b.gauge);
    if (b.time) P.mech.overdrive.time *= b.time;
    if (b.life) G.lives += b.life;
    G.fx.ring(P.pos, 46, P.tint(2.4), 0.6);
    G.ui.toast(`${b.name}${this.own[id] > 1 ? ` ×${this.own[id]}` : ''}`, 1);
    return true;
  }

  // ---------- efectos ----------
  wave() {
    this.game.player.ward = this.n('campo') * BOOSTS.campo.ward;
  }
  mend() {
    const k = this.n('ingenieros') * BOOSTS.ingenieros.repair;
    if (k) for (const r of this.game.world.reactors) if (r.alive) r.hp = Math.min(r.max, r.hp + r.max * k);
  }
  boost(e, d) {
    const b = BOOSTS.remate;
    return this.n('remate') && e.hp < e.max * b.below ? d * (1 + b.bonus * this.n('remate')) : d;
  }
  hit(e, at, src) {
    const n = this.n('arco');
    if (!n || !GUNS.has(src)) return;
    const b = BOOSTS.arco,
      s = this.n('tormenta') ? BOOSTS.tormenta : b;
    if (++this.hits < s.every) return;
    this.hits = 0;
    const G = this.game,
      from = at.clone();
    G.targets()
      .filter((t) => t.e !== e && t.e.alive && t.p.distanceTo(from) < b.range)
      .sort((x, y) => x.p.distanceTo(from) - y.p.distanceTo(from))
      .slice(0, s.targets)
      .forEach((t, i) =>
        G.later(0.03 + i * 0.03, () => {
          if (!t.e.alive || (t.limb && !t.limb.alive)) return;
          this.bolt(from, t.p);
          G.damage(t.e, b.damage * n * G.player.up.dmg, t.p.clone(), 'arco', t.limb || t.core ? t : undefined);
          play('hit', t.p);
        }),
      );
  }
  // chispazo quebrado entre dos puntos
  bolt(a, b) {
    const fx = this.game.fx,
      L = Math.ceil(a.distanceTo(b) / 4);
    for (let i = 0; i <= L; i++) {
      V.lerpVectors(a, b, i / L);
      const j = i && i < L ? 1.6 : 0;
      fx.add(0, V.x + rand(-j, j), V.y + rand(-j, j), V.z + rand(-j, j), 0, 0, 0, 2.6, -3, 0.2, ARC);
    }
    fx.flash(b, 9, ARC, 0.12);
  }
  kill(e, src) {
    const G = this.game,
      P = G.player,
      at = e.pos.clone();
    const heal = this.n('sed') * BOOSTS.sed.heal + this.rule('heal');
    if (heal && P.alive) P.hp = Math.min(P.max, P.hp + P.max * heal);
    const c = this.n('cadena');
    if (c)
      G.later(0.12, () => {
        const b = BOOSTS.cadena;
        G.fx.blast.wave(at, b.radius, [3, 1.6, 0.5], 0.4, 0.8);
        G.fx.explode(at, 1.4);
        G.splash(at, b.radius, b.damage * c * P.up.dmg, 'cadena');
      });
    if (this.n('lluvia') && P.alive) {
      const b = BOOSTS.lluvia,
        near = G.targets()
          .filter((t) => t.e !== e && t.e.alive && t.p.distanceTo(at) < 260)
          .sort((x, y) => x.p.distanceTo(at) - y.p.distanceTo(at));
      if (near.length)
        for (let i = 0; i < b.missiles; i++)
          G.later(0.05 + i * 0.07, () => P.alive && this.missile(near[i % near.length], WEAPONS.misiles, i, P.damage(b.damage)));
    }
    if (this.n('eterno') && ['melee', 'blast', 'filo', 'dash'].includes(src)) {
      const b = BOOSTS.eterno;
      P.energy = Math.min(100, P.energy + b.energy);
      P.skillCd = P.skillCd.map((t) => Math.max(0, t - b.cd));
    }
  }
  missile(t, w, n, dmg) {
    this.game.player.launchMissile(t, w, n, dmg, 1.6, 'extra');
  }
  // Ojiva doble: un misil más por cada uno fijado
  salvo(t, w, n) {
    const P = this.game.player;
    for (let k = 0; k < this.n('ojiva'); k++) this.missile(t, w, n + k + 1, P.damage(w.damage) * BOOSTS.ojiva.share);
  }
  // Disparo gemelo: sale junto a la bala principal, un poco abierto
  twin(from, vel, w) {
    if (!this.n('gemelo')) return;
    const P = this.game.player;
    D.copy(vel).applyAxisAngle(UP, rand(-0.02, 0.02));
    this.game.shots.fire({
      pos: from,
      vel: D,
      damage: P.damage(w.damage) * P.up.gun * BOOSTS.gemelo.share,
      size: w.size * 0.8,
      color: P.unit.paint.glow,
      splash: w.splash,
      src: 'gemelo',
      life: 1.6,
    });
  }
  // Dash cortante: una vez por enemigo en cada dash
  slice() {
    const n = this.n('tajo'),
      P = this.game.player,
      G = this.game,
      b = BOOSTS.tajo;
    if (!n) return;
    for (const e of [...G.enemies]) {
      if (!e.alive || P.cutSeen.has(e)) continue;
      const s = G.spheresOf(e).find((o) => o.p.distanceTo(P.pos) - o.r < b.radius);
      if (!s) continue;
      P.cutSeen.add(e);
      const p = s.p.clone();
      G.damage(e, P.damage(b.damage * n) * P.up.melee, p, 'dash', s);
      G.fx.star(p, 7, P.tint(2.2), 0.1);
      G.fx.spark(p, 6, P.tint(2.2), 44, 1);
      play('slash', p);
    }
  }
}
