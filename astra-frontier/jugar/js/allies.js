// ESCUADRÓN: dos compañeros que obedecen órdenes: cubrirte, atacar tu objetivo o defender lo que hay que proteger.
import * as THREE from 'three';
import { AstraModel } from './mech.js';
import { unitOf, ORDERS, WEAPONS } from './data.js';
import { play } from './audio.js';
import { clamp, damp, rand, angDiff } from './core.js';
const V = new THREE.Vector3(),
  W = new THREE.Vector3(),
  D = new THREE.Vector3();
// acompañan dos pilotos cuya unidad no es la tuya
export function squadFor(mine) {
  return ['phantom', 'bastion', 'astra']
    .filter((u) => u !== mine)
    .slice(0, 2)
    .map((id, i) => {
      const u = unitOf(id);
      return { id: u.pilot, unit: id, side: i ? -1 : 1, color: u.paint.glow, paint: u.paint };
    });
}
// misil lanzado desde los contenedores de una unidad cualquiera del escuadrón
export function launch(G, unit, n, t, damage, src, splash) {
  const w = WEAPONS.misiles;
  unit.model.pods[n % 2].getWorldPosition(V);
  D.copy(t.p).sub(V).normalize();
  W.copy(unit.vel).multiplyScalar(0.8);
  W.y += rand(10, 24);
  W.x += rand(-16, 16);
  W.z += rand(-16, 16);
  G.shots.fire({
    pos: V,
    vel: W,
    speed: w.speed,
    dir: D,
    ignite: rand(0.14, 0.3),
    kind: 'missile',
    damage,
    target: t,
    turn: w.turn,
    life: 5.5,
    splash,
    src,
  });
  play('missile', V);
}
export class Ally {
  constructor(game, d) {
    Object.assign(this, {
      game,
      d,
      mode: 0,
      k: 1,
      cd: rand(1, 2),
      burst: 0,
      gap: 0,
      yaw: 0,
      pitch: 0,
      bank: 0,
      t: rand(9),
    });
    this.model = new AstraModel(d.paint, d.unit);
    this.root = this.model.root;
    this.root.rotation.order = 'YXZ';
    this.pos = this.root.position;
    this.vel = new THREE.Vector3();
    this.slot(this.pos);
    game.scene.add(this.root);
  }
  slot(o) {
    const P = this.game.player,
      y = P.yaw,
      x = this.d.side * 34,
      z = P.mode === 0 ? -14 : 8;
    o.set(Math.cos(y) * x + Math.sin(y) * z, 0, -Math.sin(y) * x + Math.cos(y) * z).add(P.pos);
    o.y = clamp(P.pos.y + 9 + Math.sin(this.t * 0.8) * 3, 20 + (this.game.world.abyss || 0), this.game.world.ceil - 20);
    return o;
  }
  // blanco según la orden; el objetivo marcado manda mientras siga vivo
  choose() {
    const G = this.game,
      f = G.focus;
    const list = G.targets().filter((t) => !t.e.intro && !t.e.dying);
    if (G.order === 'atacar') {
      const t = f && f.e.alive && list.find((t) => t.e === f.e && (!f.limb?.alive || t.limb === f.limb));
      if (t) return t;
      const a = G.player.aimed;
      G.focus = a ? { e: a.e, limb: a.limb } : null;
    }
    let from = this.pos,
      max = 270;
    if (G.order === 'defender' && this.ward) {
      from = this.ward.pos;
      max = 330;
    }
    let b = null;
    for (const t of list) {
      const d = t.p.distanceTo(from) * (G.order === 'defender' && t.e.d.target === 'reactor' ? 0.55 : 1);
      if (d < max) {
        max = d;
        b = t;
      }
    }
    return b;
  }
  // adónde ir según la orden
  station(o, b) {
    const G = this.game,
      k = this.t * 0.45 + (this.d.side > 0 ? 3.1 : 0);
    this.ward = null;
    if (G.squad.post(this, o)) return o;
    if (G.order === 'defender') {
      const r = G.world.reactors.filter((r) => r.alive).sort((a, c) => a.hp - c.hp)[0];
      if (r) {
        this.ward = r;
        return o.set(r.pos.x + Math.cos(k) * 52, r.pos.y + 34, r.pos.z + Math.sin(k) * 52);
      }
    }
    if (G.order === 'atacar' && b) {
      const d = 62 + b.r;
      return o.set(b.p.x + Math.cos(k) * d, Math.max(24 + (G.world.abyss || 0), b.p.y + 14 + this.d.side * 7), b.p.z + Math.sin(k) * d);
    }
    return this.slot(o);
  }
  // andanada al dar la orden de atacar
  salvo(t) {
    const G = this.game;
    for (let n = 0; n < 5; n++)
      G.later(0.25 + n * 0.09, () => {
        if (t.e.alive) launch(G, this, n, t, 46, 'aliado');
      });
  }
  update(dt) {
    const G = this.game,
      P = G.player;
    this.t += dt;
    const O = ORDERS[G.order],
      b = this.choose(),
      goal = this.station(V, b),
      far = goal.distanceTo(this.pos) > 190;
    const want = G.order === 'cubrir' ? (P.mode === 0 ? 0 : 1) : far ? 0 : 1;
    if (want !== this.mode && this.k >= 1) {
      this.model.setMode(this.mode, want);
      this.mode = want;
      this.k = 0;
    }
    if (this.k < 1) this.k = Math.min(1, this.k + dt / 0.7);
    this.model.k = this.k;
    V.copy(goal)
      .sub(this.pos)
      .multiplyScalar(1.5)
      .add(P.alive && G.order === 'cubrir' ? P.vel : W.set(0, 0, 0));
    const top = G.order === 'cubrir' || G.squad.active ? 230 : 140;
    if (V.length() > top) V.setLength(top);
    this.vel.lerp(V, 1 - Math.exp(-3 * dt));
    this.pos.addScaledVector(this.vel, dt);
    G.world.collide(this.pos, 4, 4, {});
    const bd = b ? b.p.distanceTo(this.pos) : 0;
    const old = this.yaw;
    let ty = G.order === 'cubrir' ? P.yaw : Math.atan2(-this.vel.x, -this.vel.z),
      tp = 0;
    if (this.mode && b) {
      D.subVectors(b.p, this.pos);
      ty = Math.atan2(-D.x, -D.z);
      tp = Math.atan2(D.y, Math.hypot(D.x, D.z));
    } else if (!this.mode) tp = P.pit || 0;
    this.yaw += angDiff(this.yaw, ty) * (1 - Math.exp(-4 * dt));
    this.pitch = damp(this.pitch, tp, 4, dt);
    this.bank = damp(this.bank, clamp((angDiff(old, this.yaw) / Math.max(dt, 0.001)) * 0.7, -1.1, 1.1), 4, dt);
    this.root.rotation.set(this.mode ? 0 : this.pitch, this.yaw, this.bank);
    this.model.update(dt, {
      speed: 0,
      grounded: false,
      thrust: P.boosting ? 1 : 0.5,
      boost: P.boosting,
      pitch: this.pitch,
      aiming: this.mode && this.burst > 0,
    });
    if (!b || this.k < 1 || bd > 300) return;
    if (this.burst > 0) {
      if ((this.gap -= dt) <= 0) {
        this.gap = 0.11;
        this.burst--;
        this.model.muzzle[this.mode ? 'rifle' : this.burst % 2 ? 'foreR' : 'foreL'].getWorldPosition(V);
        D.copy(b.p)
          .addScaledVector(b.e.vel, bd / 380)
          .sub(V)
          .normalize();
        if (!this.mode) {
          W.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
          if (W.dot(D) < 0.5) return;
        }
        D.x += rand(-0.012, 0.012);
        D.y += rand(-0.012, 0.012);
        G.shots.fire({
          pos: V,
          vel: D.multiplyScalar(380),
          damage: O.damage,
          size: 0.9,
          color: this.d.color,
          src: 'aliado',
          life: 1.2,
        });
      }
    } else if ((this.cd -= dt) <= 0) {
      this.cd = rand(...O.cd);
      this.burst = 7;
    }
  }
}
