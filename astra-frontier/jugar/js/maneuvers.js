// MANIOBRAS COMBINADAS: con la Sincronía llena, los tres pilotos actúan a la vez. La orden activa decide cuál.
import * as THREE from 'three';
import { MANEUVERS, SYNC, WEAPONS } from './data.js';
import { clamp, rand, pick } from './core.js';
import { launch } from './allies.js';
import { calm } from './blast.js';
import { play } from './audio.js';

const V = new THREE.Vector3(),
  D = new THREE.Vector3();
const glow = (c, k) => new THREE.Color(c).multiplyScalar(k).toArray();

export class Maneuvers {
  constructor(game) {
    this.game = game;
    this.sync = 0;
    this.active = null;
    // campo de la Muralla: una malla de triángulos alrededor de tu unidad
    this.dome = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1, 2),
      new THREE.MeshBasicMaterial({
        wireframe: true,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        fog: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.dome.visible = false;
    game.scene.add(this.dome);
  }
  get spec() {
    return MANEUVERS[this.game.order];
  }
  get ready() {
    return this.sync >= 100 && !this.active;
  }
  // fracción del daño que recibes
  get guard() {
    return this.active?.id === 'muralla' ? this.active.guard : 1;
  }
  gain(n) {
    if (this.active || this.sync >= 100) return;
    this.sync = Math.min(100, this.sync + n);
    if (this.sync >= 100) {
      play('lock');
      this.game.ui.toast(`Maniobra lista: ${this.game.input.label('squad')}`, 1);
    }
  }
  // enemigos que la maniobra puede alcanzar, del más cercano al más lejano de un punto
  near(p, range) {
    return this.game
      .targets()
      .map((t) => ({ t, d: t.p.distanceTo(p) }))
      .filter((o) => o.d < range)
      .sort((a, b) => a.d - b.d)
      .map((o) => o.t);
  }
  ward() {
    return this.game.world.reactors.filter((r) => r.alive).sort((a, b) => a.hp / a.max - b.hp / b.max)[0];
  }
  use() {
    const G = this.game,
      P = G.player,
      m = this.spec;
    if (this.active || !P.alive) return;
    if (this.sync < 100) {
      G.ui.toast(`Sincronía al ${Math.floor(this.sync)} %`);
      return;
    }
    const a = { ...m, t: 0, id: m.id };
    if (m.id === 'tridente') {
      const f = P.aimed || P.locks[0] || (G.focus?.e.alive && G.targets().find((t) => t.e === G.focus.e && t.limb === G.focus.limb));
      a.target = f || this.near(P.pos, m.range)[0];
    } else if (m.id === 'tormenta') {
      a.ward = this.ward();
      a.list = this.near(a.ward?.pos || P.pos, m.range);
      if (!a.list.length) a.list = this.near(P.pos, m.range);
    }
    // sin nadie a quien golpear no se gasta
    if (m.id !== 'muralla' && !a.target && !a.list?.length) {
      G.ui.toast('Maniobra: ningún enemigo al alcance');
      return;
    }
    this.sync = 0;
    this.active = a;
    G.stats.maneuvers = (G.stats.maneuvers || 0) + 1;
    P.invuln = Math.max(P.invuln, 1.2);
    G.last = 0.45; // cámara lenta mientras entran las caras
    G.ui.trio(G, m, pick(G.allies.map((q) => [q.d.id, m.lines[q.d.id]])));
    play('overdrive');
    G.fx.ring(P.pos, 28, glow(P.unit.paint.glow, 2), 0.5);
    G.emit('maneuver', m.id);
    this[m.id](a);
  }
  get team() {
    const P = this.game.player;
    return [{ model: P.model, vel: P.vel, pos: P.pos, color: P.unit.paint.glow, me: true }, ...this.game.allies.map((a) => ({ model: a.model, vel: a.vel, pos: a.pos, color: a.d.color }))];
  }
  // el blanco si sigue en pie; si no, el más cercano a donde estaba
  still(a) {
    const t = a.target;
    if (t.e.alive && !t.e.dying && (!t.limb || t.limb.alive)) return t;
    return (a.target = this.near(t.p, 200)[0] || t);
  }
  // ATACAR: misiles desde tres lados y un disparo simultáneo que converge en el blanco
  tridente(a) {
    const G = this.game;
    this.team.forEach((u, k) => {
      for (let n = 0; n < a.missiles; n++)
        G.later(0.35 + n * 0.1 + k * 0.03, () => {
          const t = this.still(a);
          if (t.e.alive && (!u.me || G.player.alive)) launch(G, u, n, t, a.missileDamage, 'maniobra', 7);
        });
    });
    G.later(a.strike, () => {
      const t = this.still(a);
      if (!t.e.alive) return;
      for (const u of this.team) {
        if (u.me && !G.player.alive) continue;
        u.model.muzzle.rifle.getWorldPosition(V);
        D.copy(t.p).sub(V).normalize().multiplyScalar(a.speed);
        G.shots.fire({ pos: V, vel: D, damage: a.damage, size: 4, color: u.color, splash: a.splash, target: t, turn: 7, src: 'maniobra', life: 3 });
        G.fx.flash(V, 24, glow(u.color, 2.2), 0.16);
      }
      play('nova');
      G.shake(0.7);
    });
  }
  // CUBRIR: los dos se pegan a ti y el campo frena casi todo
  muralla() {
    this.dome.material.color.set(this.game.player.unit.paint.glow);
    this.dome.visible = true;
    play('shield');
  }
  // DEFENDER: lluvia de misiles sobre todo lo que rodea al objetivo más dañado
  tormenta(a) {
    const G = this.game;
    this.team.forEach((u, k) => {
      for (let n = 0; n < a.missiles; n++)
        G.later(0.35 + n * 0.08 + k * 0.025, () => {
          if (u.me && !G.player.alive) return;
          const live = a.list.filter((t) => t.e.alive && (!t.limb || t.limb.alive));
          const l = live.length ? live : this.near(a.ward?.pos || G.player.pos, a.range);
          if (l.length) launch(G, u, n, l[(n * 3 + k) % l.length], a.missileDamage, 'maniobra', 9);
        });
    });
    const r = a.ward;
    if (!r) return;
    r.hp = Math.min(r.max, r.hp + r.max * a.repair);
    G.fx.blast.wave(V.copy(r.pos), 90, [0.6, 2, 2.2], 1, 0);
    for (const e of G.enemies) if (e.alive && !e.boss && e.pos.distanceTo(r.pos) < a.stunRange) e.stun = Math.max(e.stun, a.stun);
  }
  // puesto de un compañero durante la maniobra; false si sigue la orden normal
  post(ally, o) {
    const a = this.active,
      G = this.game,
      s = ally.d.side;
    if (a?.id === 'muralla') {
      const y = G.player.yaw;
      o.set(Math.cos(y) * s * 15, 3, -Math.sin(y) * s * 15).add(G.player.pos);
      return true;
    }
    if (a?.id === 'tridente') {
      // cada uno por un flanco, para que los tres disparos lleguen de lados distintos
      D.subVectors(G.player.pos, a.target.p).setY(0).normalize();
      const r = a.target.r + 60;
      o.set(D.x * 0.35 - D.z * s, 0, D.z * 0.35 + D.x * s).normalize().multiplyScalar(r).add(a.target.p);
      o.y = Math.max(o.y + 22, 24 + (G.world.abyss || 0));
      return true;
    }
    return false;
  }
  update(dt) {
    const G = this.game,
      P = G.player,
      a = this.active;
    if (G.waveOn) this.gain(SYNC.second * dt);
    if (!a) return;
    a.t += dt;
    if (a.id === 'muralla') {
      const k = clamp(a.t / 0.3) * clamp((a.time - a.t) / 0.5);
      this.dome.position.copy(P.pos);
      this.dome.rotation.y += dt * 0.7;
      this.dome.scale.setScalar(17 * (0.6 + 0.4 * k));
      this.dome.material.opacity = k * (calm() ? 0.16 : 0.26 + 0.08 * Math.sin(a.t * 9));
      this.dome.visible = P.alive && !P.fp && !P.cockpit.visible;
      if (P.alive) P.hp = Math.min(P.max, P.hp + (P.max * a.heal * dt) / a.time);
      // los misiles revientan contra el campo
      for (const b of G.shots.list)
        if (b.on && b.foe && b.kind === 'missile' && b.pos.distanceTo(P.pos) < 22) {
          G.shots.kill(b);
          G.fx.explode(b.pos, 0.6);
        }
      if (rand() < 0.3) G.fx.spark(V.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().multiplyScalar(17).add(P.pos), 1, glow(P.unit.paint.glow, 2), 8, 0.7);
    }
    if (a.t >= a.time || (a.id === 'muralla' && !P.alive)) this.stop();
  }
  stop() {
    this.active = null;
    this.dome.visible = false;
  }
}
