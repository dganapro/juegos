// JEFE: OBSIDIAN-01, fases, extremidades y patrones.
import * as THREE from 'three';
import { BOSS } from '../data.js';
import { clamp, damp, lerp, smooth, rand, angDiff } from '../core.js';
import { V, W, D, R, v3 } from '../scratch.js';
import { play } from '../audio.js';
import { calm } from '../blast.js';
import { ARENA } from '../world.js';
import { Builder } from '../gfx.js';
import { armor, hurt } from '../armor.js';
import { BONE } from './models.js';
import { nextId } from './enemy.js';

// ---------- caída de un jefe en tierra: explosiones sueltas y el estallido final ----------
export function finale(b, dt) {
  const G = b.game,
    P = b.pos;
  b.dying += dt;
  if (Math.random() < dt * 9) {
    G.fx.explode(V.copy(P).add(v3(rand(-15, 15), rand(-12, 16), rand(-10, 10))), rand(1.2, 2.6));
    play('boom', P);
    G.shake(0.25);
  }
  if (b.dying <= 3.6) return;
  for (let i = 0; i < 6; i++) G.fx.explode(V.copy(P).add(v3(rand(-12, 12), rand(-10, 12), rand(-12, 12))), 4.5);
  G.fx.blast.debris(P, 60, 3.6, 95, 20);
  G.fx.blast.wave(P, 230, [3, 1.5, 0.8], 1.5, 0.3);
  G.fx.ring(P, 260, [3, 1.5, 0.8], 1.4);
  G.fx.flash(P, 120, calm() ? [0.5, 0.4, 0.3] : [1.5, 1.2, 0.9], 0.22);
  play('bigboom');
  G.shake(2);
  b.alive = false;
  G.killed(b, 'boss');
  b.remove();
}

// ---------- OBSIDIAN-01 ----------
export class Boss {
  constructor(game, pos) {
    Object.assign(this, {
      game,
      boss: true,
      id: nextId(),
      type: 'boss',
      d: { name: BOSS.name, subtitle: BOSS.subtitle, score: BOSS.score },
      hp: BOSS.hp * game.diff.hp,
      radius: 13,
      alive: true,
      phase: 0,
      t: 0,
      cd: 3,
      act: null,
      at: 0,
      yaw: 0,
      flash: 0,
      idx: 0,
      stun: 0,
      broken: 0,
      guard: BOSS.guard * game.diff.hp,
      guardMax: BOSS.guard * game.diff.hp,
      spin: 0,
      dying: 0,
    });
    this.max = this.hp;
    this.g = new THREE.Group();
    this.pos = this.g.position.copy(pos);
    this.vel = v3();
    this.mat = armor({ panel: 0.2, emissive: 0xffffff, emissiveIntensity: 0 });
    const O = 0x1d1a2b,
      O2 = 0x37304f,
      R = 0xff2440;
    this.body = new THREE.Group();
    this.g.add(this.body);
    new Builder()
      .loft(
        [
          [-12, 5, 5],
          [-5, 13, 11],
          [5, 19, 14],
          [11, 13, 10],
          [14, 5, 5],
        ],
        O,
        { axis: 'y', c: 0.32 },
      )
      .loft(
        [
          [-3, 16, 3, 0, 5.4],
          [8, 19, 3.4, 0, 6.4],
        ],
        O2,
        { axis: 'y' },
      )
      .loft(
        [
          [12, 4, 5, 0, 2],
          [17, 5.4, 7, 0, 3.4],
          [23, 1, 1.4, 0, -1.5],
        ],
        BONE,
        { axis: 'y' },
      )
      .loft(
        [
          [15.4, 4.2, 0.6, 0, 6.6],
          [16.8, 5, 0.6, 0, 7],
        ],
        R,
        { axis: 'y', glow: 2 },
      )
      .loft(
        [
          [2, 2, 2, 8],
          [16, 0.5, 0.5, 13, -4],
        ],
        BONE,
        { axis: 'y' },
      )
      .loft(
        [
          [2, 2, 2, -8],
          [16, 0.5, 0.5, -13, -4],
        ],
        BONE,
        { axis: 'y' },
      )
      .loft(
        [
          [-30, 0.6, 0.6, 0, -7],
          [-20, 2.4, 2.6, 0, -2],
          [-11, 4.6, 4.6],
        ],
        O2,
        { axis: 'y' },
      )
      .torus(5.6, 0.9, BONE, { p: [0, 1, -8.2] })
      .build(this.mat, this.body);
    this.core = new THREE.Group();
    this.core.position.set(0, 1, -8);
    new Builder().ball(3.7, 0xff4058, { glow: 1.6 }, 2).build(this.mat, this.core);
    this.body.add(this.core);
    this.shell = [];
    for (let i = 0; i < 4; i++) {
      const p = new THREE.Group();
      new Builder()
        .plate(
          [
            [-4.6, -4.6],
            [0, -5.2],
            [0.3, 0.3],
            [-5.2, 0],
          ],
          1.4,
          O2,
          { r: [Math.PI / 2, 0, 0] },
        )
        .build(this.mat, p);
      p.position.z = -3.6;
      p.rotation.z = (i * Math.PI) / 2;
      const h = new THREE.Group();
      h.add(p);
      this.core.add(h);
      this.shell.push(p);
    }
    this.limbs = [
      [1, 8, 0.4],
      [-1, 8, 0.4],
      [1, -4, -0.35],
      [-1, -4, -0.35],
    ].map(([s, y, tilt], i) => {
      const mat = armor({ panel: 0.2, emissive: 0xffffff, emissiveIntensity: 0 }),
        a = new THREE.Group(),
        f = new THREE.Group(),
        c = new THREE.Group();
      a.position.set(9 * s, y, 0);
      f.position.set(15 * s, 0, 0);
      c.position.set(17 * s, 0, 0);
      new Builder()
        .ball(3.4, O2, {}, 1)
        .loft(
          [
            [0, 4, 4],
            [7, 5.4, 5],
            [15, 2.6, 3],
          ],
          O,
          { axis: 'x', r: [0, s > 0 ? 0 : Math.PI, 0] },
        )
        .loft(
          [
            [3, 3, 1.4, 0, 3],
            [12, 1.4, 1, 0, 2.6],
          ],
          BONE,
          { axis: 'x', r: [0, s > 0 ? 0 : Math.PI, 0] },
        )
        .build(mat, a);
      new Builder()
        .ball(2.4, R, { glow: 1.6 }, 1)
        .loft(
          [
            [1, 3.4, 3.4],
            [9, 4.6, 4.4],
            [17, 2.4, 2.6],
          ],
          O2,
          { axis: 'x', r: [0, s > 0 ? 0 : Math.PI, 0] },
        )
        .build(mat, f);
      const cb = new Builder();
      for (let k = 0; k < 3; k++)
        cb.loft(
          [
            [0, 1.6, 1.4],
            [5, 1.4, 1.2, 0, -0.4],
            [11, 0.2, 0.3, 0, -2.4],
          ],
          BONE,
          { axis: 'x', r: [k * 2.1, s > 0 ? 0 : Math.PI, 0] },
        );
      cb.ball(1.3, 0xff7a3c, { glow: 2 }).build(mat, c);
      f.add(c);
      a.add(f);
      this.body.add(a);
      return {
        s,
        a,
        f,
        c,
        mat,
        tilt,
        hp: BOSS.limbHp * game.diff.hp,
        max: BOSS.limbHp * game.diff.hp,
        alive: true,
        flash: 0,
        pose: [0, 0, 0],
        up: y > 0,
      };
    });
    this.laser = new THREE.Mesh(
      new THREE.CylinderGeometry(1, 1, 1, 10, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(3, 0.5, 0.7),
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.laser.visible = false;
    game.scene.add(this.laser);
    game.scene.add(this.g);
    this.g.scale.setScalar(1.35);
    this.dir = v3(0, 0, -1);
    this.pose(1, 0);
  }
  center(o) {
    return this.core.getWorldPosition(o);
  }
  get P() {
    return BOSS.phases[this.phase];
  }
  spheres() {
    // cada blanco conserva su vector: lo que lo tenga fijado lo sigue mientras el jefe se mueve
    const o = [
      { p: this.center((this.cp ||= v3())), r: 7.6, core: true },
      { p: (this.bp ||= v3()).copy(this.pos).setY(this.pos.y + 3), r: 14.5 },
    ];
    for (const l of this.limbs) if (l.alive) o.push({ p: l.f.getWorldPosition((l.p ||= v3())), r: 6.5, limb: l });
    return o;
  }
  // la guardia rota corta el ataque en curso
  interrupt() {
    this.act = null;
    this.laser.visible = false;
  }
  hit(dmg, at, src, part) {
    if (!this.alive || this.dying || this.intro) return 0;
    let k = part?.core ? this.P.core : part?.limb ? 1 : 0.35;
    if (part?.limb) {
      const l = part.limb;
      l.hp -= dmg;
      l.flash = 1;
      hurt(l.mat, clamp(1 - l.hp / l.max));
      if (l.hp <= 0) {
        l.alive = false;
        const p = l.f.getWorldPosition(v3());
        this.game.fx.explode(p, 3);
        this.game.fx.blast.debris(p, 10, 2.6, 46, 16);
        this.game.freeze = 0.08;
        play('bigboom');
        this.game.shake(0.8);
        l.f.visible = false;
        this.stun = 2.4;
        this.interrupt();
        dmg = BOSS.hp * 0.045 * this.game.diff.hp;
        this.game.stats.limbs++;
        this.game.bonus('Extremidad destruida', 1000, p);
      }
    } else this.flash = part?.core ? 1 : 0.35;
    dmg *= k;
    this.hp -= dmg;
    const f = this.hp / this.max;
    hurt(this.mat, clamp(1 - f) * 0.9);
    while (this.phase < 3 && f <= BOSS.phases[this.phase + 1].from) this.next();
    if (this.hp <= 0) {
      this.hp = 0;
      this.dying = 0.001;
      this.act = null;
      this.laser.visible = false;
      this.game.emit('bossDying');
    }
    return dmg;
  }
  next() {
    this.phase++;
    this.act = null;
    this.laser.visible = false;
    this.cd = 2.2;
    this.game.shots.clear(true);
    this.game.fx.ring(this.pos, 90, [2.8, 0.5, 0.8], 0.9);
    this.game.fx.blast.wave(this.pos, 140, [2.8, 0.5, 0.8], 1, 0.4);
    this.game.shake(0.9);
    play('alarm');
    this.game.emit('bossPhase', this.P.name, this.phase);
  }
  pose(k, dt) {
    // extremidades: reposo, ataque
    const T = this.t,
      A = this.act;
    this.limbs.forEach((l, i) => {
      const w = Math.sin(T * 1.6 + i * 1.7) * 0.1;
      let z = l.s * (l.tilt + w),
        y = l.s * (0.25 + w),
        fz = l.s * (l.up ? -0.75 : -0.5),
        fy = l.s * 0.55;
      if (A === 'golpe') {
        const u = this.at < 1 ? smooth(this.at) : 1 - smooth(clamp((this.at - 1) / 0.22)) * 1.7;
        z = l.s * (0.4 + u * 0.8);
        fz = l.s * (-0.3 + u * 0.4);
      }
      if (A === 'embestida') {
        y = l.s * 1.05;
        fy = l.s * (this.at < 1 ? 0.2 : 0.9);
        z = l.s * (l.up ? 0.5 : -0.4);
      }
      if (A === 'espiral' || A === 'abanico') {
        y = l.s * -0.2;
        z = l.s * (l.up ? 0.75 : -0.75);
        fz = 0;
        fy = l.s * 0.15;
      }
      if (this.stun > 0) {
        z = l.s * -0.6;
        fz = l.s * -0.5;
      }
      if (this.furl > 0) {
        // capullo: extremidades plegadas alrededor del núcleo
        z = lerp(z, l.s * (l.up ? -1.15 : 0.35), this.furl);
        y = lerp(y, l.s * 0.8, this.furl);
        fz = lerp(fz, l.s * (l.up ? -0.5 : 0.9), this.furl);
        fy = lerp(fy, l.s * 1.5, this.furl);
      }
      if (this.roar > 0) {
        // rugido: se abren al máximo y tiemblan
        const tr = Math.sin(T * 55 + i) * 0.03;
        z = lerp(z, l.s * (l.up ? 0.85 : -0.8) + tr, this.roar);
        y = lerp(y, l.s * -0.25, this.roar);
        fz = lerp(fz, l.s * (l.up ? 0.3 : -0.2) + tr, this.roar);
        fy = lerp(fy, 0, this.roar);
      }
      const q = dt ? 1 - Math.exp(-((A === 'golpe' && this.at > 1) || this.staged ? 26 : 5) * dt) : 1;
      l.a.rotation.z = lerp(l.a.rotation.z, z, q);
      l.a.rotation.y = lerp(l.a.rotation.y, y, q);
      l.f.rotation.z = lerp(l.f.rotation.z, fz, q);
      l.f.rotation.y = lerp(l.f.rotation.y, fy, q);
      l.c.rotation.x += dt * 2 * l.s;
      l.flash = Math.max(0, l.flash - dt * 7);
      l.mat.emissiveIntensity = l.flash * 0.7;
    });
    const o = this.phase >= 2 ? 1 : 0;
    this.open = damp(this.open || 0, o, 3, dt || 1);
    this.shell.forEach((p) => {
      p.position.set(0, 0, -3.6);
      p.position.x = Math.cos(p.rotation.z + 2.35) * this.open * 0;
      p.scale.setScalar(1 - this.open * 0.45);
      p.position.applyAxisAngle(V.set(0, 0, 1), 0);
      p.translateX(-this.open * 4.6);
      p.translateY(-this.open * -4.6);
    });
    this.core.children[0].scale.setScalar(1 + Math.sin(T * 6) * 0.05 + this.open * 0.22);
    this.core.children[1] && (this.core.rotation.z += dt * (0.2 + this.phase * 0.5));
  }
  update(dt) {
    const G = this.game,
      P = this.pos,
      pl = G.player,
      ph = this.P;
    this.t += dt;
    this.flash = Math.max(0, this.flash - dt * 7);
    this.mat.emissiveIntensity = this.flash * 0.55;
    this.pose(1, dt);
    if (this.dying) {
      this.vel.multiplyScalar(0.95);
      P.y -= dt * 5;
      this.body.rotation.z += dt * 0.12;
      finale(this, dt);
      return;
    }
    if (this.intro) {
      // la escena de entrada mueve al jefe
      if (!this.staged) P.y = 40;
      this.g.rotation.y = this.yaw;
      return;
    }
    if (this.stun > 0) {
      this.stun -= dt;
      this.vel.multiplyScalar(0.9);
      if (Math.random() < 0.4) G.fx.spark(this.center(V), 2, [2.6, 1.2, 1], 30, 1);
      return;
    }
    D.subVectors(pl.pos, P);
    const dist = D.length(),
      goal = Math.atan2(-D.x, -D.z),
      rate = this.act === 'laser' && this.at > 1.2 ? 0.42 : 1.6;
    this.yaw += clamp(angDiff(this.yaw, goal), -rate * dt, rate * dt);
    this.g.rotation.y = this.yaw;
    this.body.rotation.x = damp(this.body.rotation.x, clamp(Math.atan2(D.y, Math.hypot(D.x, D.z)), -0.5, 0.5), 3, dt);
    // desplazamiento
    if (this.act !== 'embestida') {
      const f = D.clone().setY(0).normalize(),
        k = clamp((dist - ph.dist) / 40, -1, 1);
      W.copy(f)
        .multiplyScalar(k * ph.speed)
        .addScaledVector(V.set(-f.z, 0, f.x), ph.speed * 0.45 * Math.sin(this.t * 0.35));
      W.y = ((this.act === 'golpe' ? 31 : clamp(pl.pos.y, 34, 90)) + Math.sin(this.t) * 3 - P.y) * 1.1;
      if (['laser', 'espiral'].includes(this.act)) W.multiplyScalar(0.25);
      this.vel.lerp(W, 1 - Math.exp(-2 * dt));
    }
    P.addScaledVector(this.vel, dt);
    P.y = Math.max(P.y, 30);
    const r = Math.hypot(P.x, P.z);
    if (r > ARENA - 60) {
      P.x *= (ARENA - 60) / r;
      P.z *= (ARENA - 60) / r;
    }
    for (const b of G.world.boxes)
      if (
        b.alive &&
        !b.reactor &&
        Math.abs(P.x - b.x) < b.hw + 12 &&
        Math.abs(P.z - b.z) < b.hd + 12 &&
        P.y - 22 < b.h
      )
        G.world.hurt(b, 1e4, false);
    if (!pl.alive) {
      this.act = null;
      this.laser.visible = false;
      return;
    }
    if (!this.act) {
      if (!G.player.using('velo') && (this.cd -= dt) <= 0) {
        this.act = ph.attacks[this.idx++ % ph.attacks.length];
        this.at = 0;
        this.n = 0;
        this.wave = null;
        if (this.act === 'golpe' && dist > 95) this.act = 'embestida';
        G.emit('bossAct', this.act);
      }
      return;
    }
    const a0 = this.at;
    this.at += dt;
    this.attack(dt, a0, dist);
    if (!this.act) this.cd = ph.gap * rand(0.8, 1.2);
  }
  attack(dt, a0, dist) {
    const G = this.game,
      pl = G.player,
      C = this.center(v3()),
      t = this.at,
      cross = (x) => a0 < x && t >= x,
      orb = (d, s, dmg, c = 0xff3a5c, z = 1.4) =>
        G.shots.fire({
          pos: C,
          vel: d.clone().multiplyScalar(s),
          foe: true,
          damage: dmg,
          kind: 'orb',
          size: z,
          color: c,
          life: 5,
        });
    switch (this.act) {
      case 'abanico':
        if (cross(0.05)) G.fx.flash(C, 26, [3, 0.5, 0.8], 0.6);
        while (this.n < 5 && t > 0.7 + this.n * 0.42) {
          const o = this.n++ % 2;
          D.copy(pl.pos)
            .addScaledVector(pl.vel, (dist / 120) * 0.5)
            .sub(C)
            .normalize();
          for (let i = -4; i <= 4; i++)
            for (const y of [-0.09, 0.09]) {
              V.copy(D).applyAxisAngle(W.set(0, 1, 0), (i + (o ? 0.5 : 0)) * 0.115);
              V.y += y;
              orb(V, 118, 32);
            }
          play('enemy', C);
        }
        if (t > 3) this.act = null;
        break;
      case 'misiles':
        if (cross(0.4)) G.foeMissiles(C, 7, 52);
        if (cross(1.1)) G.foeMissiles(C, 7, 52);
        if (t > 2) this.act = null;
        break;
      case 'drones':
        if (cross(0.4) && G.enemies.filter((e) => e.alive && !e.boss).length < 5)
          for (let i = 0; i < 4; i++) G.spawn('scout', C.clone().add(v3(rand(-14, 14), 6, rand(-14, 14))));
        if (t > 1) this.act = null;
        break;
      case 'laser': {
        // línea de aviso y luego haz barrido
        const L = this.laser;
        if (cross(0.01)) {
          this.dir.copy(pl.pos).sub(C).normalize();
          play('alarm');
          L.visible = true;
        }
        const fire = t > 1.2;
        if (cross(1.2)) {
          play('laser');
          G.shake(0.4);
        }
        if (cross(2.2)) play('laser');
        D.copy(pl.pos).sub(C).normalize();
        this.dir.lerp(D, 1 - Math.exp(-(fire ? 1.15 : 5) * dt)).normalize();
        L.position.copy(C);
        L.lookAt(V.copy(C).add(this.dir));
        const w = fire ? 2.6 * (1 + Math.sin(t * 60) * 0.12) * clamp((3.3 - t) * 4) : 0.18,
          hit = G.world.ray(C, this.dir, 700),
          len = hit ? hit.t : 700;
        L.scale.set(w, w, len);
        L.material.opacity = fire ? 0.95 : 0.55;
        if (fire) {
          V.copy(C).addScaledVector(this.dir, len);
          G.fx.explode(V, 0.5);
          if (hit?.box && !hit.box.reactor) G.world.hurt(hit.box, 500 * dt, true);
          W.copy(pl.pos).sub(C);
          const pr = W.dot(this.dir);
          if (pr > 0 && pr < len + 3 && W.addScaledVector(this.dir, -pr).length() < w + 3) pl.hurt(260 * dt, C, true);
        }
        if (t > 3.3) {
          L.visible = false;
          this.act = null;
        }
        break;
      }
      case 'espiral':
        if (t > 0.7 && t < 4.6) {
          this.spin += dt * 1.7;
          this.n += dt;
          while (this.n > 0.085) {
            this.n -= 0.085;
            for (let i = 0; i < 6; i++) {
              const a = this.spin + (i / 6) * 6.283;
              V.set(
                Math.cos(a),
                clamp((pl.pos.y - C.y) / Math.max(40, dist), -0.5, 0.5) + Math.sin(this.spin * 2.3) * 0.06,
                Math.sin(a),
              ).normalize();
              orb(V, 74, 34, i % 2 ? 0xff3a5c : 0xffa03c, 1.6);
            }
          }
        } else if (cross(0.05)) G.fx.ring(C, 40, [3, 0.8, 0.5], 0.7);
        if (t > 5.2) this.act = null;
        break;
      case 'embestida':
        if (t < 1) {
          this.vel.multiplyScalar(0.93);
          if (cross(0.05)) {
            play('alarm');
            G.fx.flash(C, 34, [3, 0.6, 0.3], 0.9);
          }
        } else if (cross(1)) {
          D.copy(pl.pos).addScaledVector(pl.vel, 0.3).sub(this.pos).normalize();
          this.vel.copy(D).multiplyScalar(165);
          this.done = false;
          play('dodge');
        } else {
          G.fx.add(
            1,
            this.pos.x + rand(-8, 8),
            this.pos.y + rand(-8, 8),
            this.pos.z + rand(-8, 8),
            0,
            0,
            0,
            7,
            8,
            0.5,
            [2.4, 0.5, 0.5],
            { to: [0.1, 0.02, 0.06] },
          );
          if (!this.done && this.pos.distanceTo(pl.pos) < 21) {
            this.done = true;
            pl.hurt(190, this.pos);
            pl.push(this.pos, 95);
          }
          if (t > 1.9) {
            this.vel.multiplyScalar(0.2);
            this.act = null;
          }
        }
        break;
      case 'golpe':
        if (cross(0.05)) play('alarm');
        if (cross(1.15)) {
          V.copy(this.pos).setY(1);
          G.fx.dust(V.x, V.z, 30, 3.5);
          G.fx.ring(V, 120, [3, 0.9, 0.6], 0.8);
          G.shake(1.2);
          play('bigboom');
          this.wave = { p: V.clone(), r: 8, hit: false };
        }
        if (this.wave) {
          const w = this.wave;
          w.r += 105 * dt;
          for (let i = 0; i < 9; i++) {
            const a = rand(6.28);
            G.fx.add(
              1,
              w.p.x + Math.cos(a) * w.r,
              2,
              w.p.z + Math.sin(a) * w.r,
              0,
              14,
              0,
              5,
              3,
              0.4,
              [2.8, 0.8, 0.5],
              { to: [0.2, 0.05, 0.08] },
            );
          }
          const d = Math.hypot(pl.pos.x - w.p.x, pl.pos.z - w.p.z);
          if (!w.hit && Math.abs(d - w.r) < 6 && pl.pos.y - pl.foot < 9) {
            w.hit = true;
            pl.hurt(130, w.p);
            pl.push(w.p, 45);
          }
          if (w.r > 115) {
            this.wave = null;
            this.act = null;
          }
        }
        break;
    }
  }
  remove() {
    this.game.scene.remove(this.g, this.laser);
  }
}
