// JEFE: MAREA-03, el excavador. Viaja bajo tierra, sale bajo el jugador y solo tiene blando el vientre.
import * as THREE from 'three';
import { MAREA } from '../data.js';
import { angDiff, clamp, damp, lerp, rand, smooth } from '../core.js';
import { V, W, v3 } from '../scratch.js';
import { play } from '../audio.js';
import { ARENA } from '../world.js';
import { Builder } from '../gfx.js';
import { armor, hurt } from '../armor.js';
import { BONE, SH, SH2 } from './models.js';
import { nextId } from './enemy.js';
import { finale } from './boss.js';

export const UP = 24, // altura del centro cuando está fuera
  DOWN = -46;
const SEG = 10.5; // largo de cada anillo
const ROCK = [0.55, 0.55, 0.6];
const EMBER = [3, 1, 0.45];

export class Marea {
  constructor(game, at) {
    const k = game.diff.hp;
    Object.assign(this, {
      game,
      boss: true,
      id: nextId(),
      type: 'boss',
      d: { name: MAREA.name, subtitle: MAREA.subtitle, score: MAREA.score },
      quiet: true, // sus frases de fase las dice él, no el HUD
      hp: MAREA.hp * k,
      max: MAREA.hp * k,
      guard: MAREA.guard * k,
      guardMax: MAREA.guard * k,
      radius: 13,
      alive: true,
      phase: 0,
      t: 0,
      yaw: 0,
      stun: 0,
      broken: 0,
      dying: 0,
      flash: 0,
      mode: 'abierto',
      mt: 0,
      open: 0,
      lean: 0,
      slam: 0,
      tilt: 0,
      trips: 0,
      leaps: 0,
      idx: 0,
      cd: 1.6,
      act: null,
      at: 0,
      dust: 0,
    });
    this.pos = v3(at.x, UP, at.z);
    this.vel = v3();
    this.goal = v3();
    this.waves = [];
    this.g = new THREE.Group();
    this.mat = armor({ panel: 0.2, emissive: 0xffffff, emissiveIntensity: 0 });
    this.build();
    this.clear(this.pos, 20);
    this.pose(0);
    game.scene.add(this.g);
  }
  // cinco anillos encadenados: cada uno gira sobre el anterior y el cuerpo entero se dobla
  build() {
    this.rings = [];
    let at = this.g;
    for (let i = 0; i < 5; i++) {
      const r = new THREE.Group(),
        w = [23, 25, 24, 20, 15][i],
        b = new Builder();
      r.position.y = i ? SEG : 0;
      // caparazón: lomo y costados, desplazado hacia atrás para dejar el vientre al frente
      b.loft(
        [
          [-1.5, w * 0.94, w * 0.66, 0, -w * 0.13],
          [2, w * 1.08, w * 0.8, 0, -w * 0.13],
          [8, w, w * 0.72, 0, -w * 0.12],
          [SEG + 0.6, w * 0.8, w * 0.56, 0, -w * 0.1],
        ],
        i % 2 ? SH2 : SH,
        { axis: 'y', c: 0.34 },
      );
      // cresta del lomo
      b.loft(
        [
          [-2, 3, 3, 0, -w * 0.5],
          [4, 2.4, 6, 0, -w * 0.56],
          [11, 0.8, 1, 0, -w * 0.72],
        ],
        BONE,
        { axis: 'y' },
      );
      // vientre: costillas claras y carne al rojo
      b.loft(
        [
          [-0.5, w * 0.62, 3, 0, w * 0.25],
          [SEG - 0.6, w * 0.54, 3, 0, w * 0.23],
        ],
        0xa8323f,
        { axis: 'y' },
      );
      for (const y of [1.6, 5.2, 8.8])
        b.loft(
          [
            [y - 0.5, w * 0.7, 2.2, 0, w * 0.29],
            [y + 0.5, w * 0.7, 2.2, 0, w * 0.29],
          ],
          BONE,
          { axis: 'y' },
        );
      b.build(this.mat, r);
      at.add(r);
      this.rings.push(r);
      at = r;
    }
    // zarpas de excavar
    this.claws = [];
    for (const [i, z] of [
      [1, -7],
      [3, -5],
    ])
      for (const s of [1, -1]) {
        const h = new THREE.Group();
        new Builder()
          .loft(
            [
              [0, 5, 5],
              [9, 4, 4.4],
            ],
            SH2,
            { p: [0, 0, 0], r: [0, (Math.PI / 2) * s, 0] },
          )
          .loft(
            [
              [8, 6, 4],
              [15, 4.4, 2.6, 0, -1.4],
              [21, 0.7, 0.7, 0, -4],
            ],
            BONE,
            { r: [0, (Math.PI / 2) * s, 0] },
          )
          .build(this.mat, h);
        h.position.set([0, 11, 0, 9][i] * s, 5, z * 0.4);
        h.userData = { s, i };
        this.rings[i].add(h);
        this.claws.push(h);
      }
    // núcleo del vientre y las compuertas que lo tapan
    this.core = new THREE.Group();
    this.core.position.set(0, 5, -8.6);
    this.orb = new Builder().ball(4.8, 0xff5a46, { glow: 1.7 }, 2).build();
    this.core.add(this.orb);
    this.rings[2].add(this.core);
    this.doors = [1, -1].map((s) => {
      const p = new THREE.Group();
      new Builder()
        .loft(
          [
            [-6.5, 5, 1.6],
            [0, 8, 2.2],
            [6.5, 5, 1.6],
          ],
          SH2,
          { axis: 'y' },
        )
        .loft(
          [
            [-5, 0.8, 2.6],
            [5, 0.8, 2.6],
          ],
          BONE,
          { axis: 'y' },
        )
        .build(this.mat, p);
      p.userData.s = s;
      this.rings[2].add(p);
      return p;
    });
    // cabeza: tres mandíbulas que giran como una broca
    this.drill = new THREE.Group();
    this.drill.position.y = SEG;
    for (let i = 0; i < 3; i++) {
      const j = new THREE.Group();
      new Builder()
        .loft(
          [
            [0, 8, 5, 0, -4],
            [7, 6, 4, 0, -4.6],
            [16, 1, 1, 0, -0.6],
          ],
          i ? SH2 : SH,
          { axis: 'y' },
        )
        .loft(
          [
            [2, 1, 1.4, 0, -7],
            [12, 0.7, 1, 0, -3.8],
          ],
          0xff7a3c,
          { axis: 'y', glow: 1.5 },
        )
        .build(this.mat, j);
      j.rotation.y = (i * Math.PI * 2) / 3;
      this.drill.add(j);
    }
    this.rings[4].add(this.drill);
  }
  get P() {
    return MAREA.phases[this.phase];
  }
  get out() {
    return this.pos.y > -4;
  }
  get soft() {
    return this.open > 0.5;
  }
  center(o) {
    return this.core.getWorldPosition(o);
  }
  // bajo tierra no ofrece ningún blanco
  spheres() {
    if (!this.out) return [];
    const o = this.soft ? [{ p: this.center((this.cp ||= v3())), r: 7, core: true }] : [];
    for (const i of [0, 2, 4]) o.push({ p: this.rings[i].getWorldPosition(((this.bp ||= [])[i] ||= v3())), r: [11.5, 0, 11.5, 0, 9][i] });
    return o;
  }
  faces(p) {
    return -Math.sin(this.yaw) * (p.x - this.pos.x) - Math.cos(this.yaw) * (p.z - this.pos.z) > 0;
  }
  // guardia rota: suelta lo que esté haciendo y queda abierto
  interrupt() {
    if (this.mode === 'muerde') this.release();
    this.act = null;
    this.slam = 0;
  }
  release() {
    const G = this.game;
    this.go('abierto');
    this.mt = this.P.open - 1.2; // tras el aturdimiento vuelve a enterrarse
    this.stun = Math.max(this.stun, MAREA.gnaw.stun);
    G.stats.gnaws++;
    G.bonus('Generador liberado', 1000);
    play('bigboom', this.pos);
  }
  hit(dmg, at, src, part) {
    if (!this.alive || this.dying || this.intro || !this.out) return 0;
    const belly = part?.core && this.soft && (src === 'aliado' || this.faces(this.game.player.pos));
    if (!belly) {
      dmg *= MAREA.shell;
      this.flash = Math.max(this.flash, 0.25);
    } else {
      dmg *= this.P.core;
      this.flash = 1;
      if (this.mode === 'muerde' && (this.bite += dmg) > MAREA.gnaw.break * this.game.diff.hp) this.release();
    }
    this.hp -= dmg;
    const f = this.hp / this.max;
    hurt(this.mat, clamp(1 - f) * 0.9);
    while (this.phase < 2 && f <= MAREA.phases[this.phase + 1].from) this.next();
    if (this.hp <= 0) {
      this.hp = 0;
      this.dying = 0.001;
      this.act = null;
      this.waves = [];
      this.game.emit('bossDying');
    }
    return dmg;
  }
  next() {
    const G = this.game;
    this.phase++;
    this.act = null;
    G.shots.clear(true);
    G.fx.ring(this.pos, 90, EMBER, 0.9);
    G.fx.blast.wave(this.pos, 140, EMBER, 1, 0.4);
    G.shake(0.9);
    play('alarm');
    G.emit('bossPhase', this.P.name, this.phase);
    G.say(
      this.phase === 1
        ? [['lira', 'Golpea el suelo y la onda corre por toda la base. Salta: aquí sobra tiempo en el aire.']]
        : [
            ['nemesis', 'El primero también cavó hondo para no oírnos.'],
            ['mira', '¡Va a saltar entero fuera del suelo! En el aire no puede cubrirse el vientre.'],
          ],
    );
    if (this.mode === 'abierto') this.mt = Math.max(this.mt, this.P.open - 1);
  }
  go(mode) {
    this.mode = mode;
    this.mt = 0;
    this.act = null;
    this.slam = 0;
  }
  // aparta un punto de rocas, puerto y generadores
  clear(p, m) {
    for (const b of this.game.world.boxes) {
      if (!b.alive || !(b.solid || b.reactor)) continue;
      const dx = p.x - b.x,
        dz = p.z - b.z,
        ox = b.hw + m - Math.abs(dx),
        oz = b.hd + m - Math.abs(dz);
      if (ox <= 0 || oz <= 0) continue;
      if (ox < oz) p.x += (dx < 0 ? -1 : 1) * ox;
      else p.z += (dz < 0 ? -1 : 1) * oz;
    }
    const r = Math.hypot(p.x, p.z),
      lim = ARENA - 60;
    if (r > lim) {
      p.x *= lim / r;
      p.z *= lim / r;
    }
    return p;
  }
  // a quién va: al jugador, salvo que vuele alto o lejos, o que toque generador
  hunt() {
    const G = this.game,
      pl = G.player,
      B = MAREA.bait,
      live = G.world.reactors.filter((r) => r.alive);
    this.trips++;
    const away = pl.pos.y > B.high || Math.hypot(pl.pos.x - this.pos.x, pl.pos.z - this.pos.z) > B.far;
    this.prey = live.length && (away || this.trips % this.P.bait === 0) ? live.sort((a, b) => a.pos.distanceTo(this.pos) - b.pos.distanceTo(this.pos))[0] : null;
    this.leaps = this.prey ? 0 : this.P.leaps || 0;
    this.go('cava');
  }
  aim() {
    const pl = this.game.player;
    if (!this.prey?.alive) {
      this.prey = null;
      return this.clear(this.goal.copy(pl.pos).addScaledVector(pl.vel, 0.45).setY(0), 14);
    }
    // junto al generador, por el lado del jugador
    const r = this.prey.pos;
    V.subVectors(pl.pos, r).setY(0);
    if (V.lengthSq() < 1) V.set(0, 0, 1);
    return this.goal.copy(r).addScaledVector(V.normalize(), 33).setY(0);
  }
  mark(r, t) {
    this.game.marks.push({ p: v3(this.goal.x, 1, this.goal.z), r, t, max: t });
  }
  erupt(x, z, s) {
    const G = this.game,
      p = v3(x, 1.5, z);
    G.fx.explode(p, 2.6 * s, ROCK);
    G.fx.blast.debris(p, Math.round(20 * s), 2.8, 58, 26);
    G.fx.blast.wave(p, 70 * s, [1.6, 1.6, 1.8], 0.8);
    G.fx.skirt(x, 0, z, 2 * s);
    G.shake(clamp(1.3 - p.distanceTo(G.player.pos) / 220));
    play('bigboom', p);
    for (const b of G.world.boxes) if (b.alive && !b.solid && !b.reactor && Math.hypot(b.x - x, b.z - z) < 30) G.world.hurt(b, 1e5);
  }
  strike(x, z, radius, high, dmg) {
    const pl = this.game.player;
    if (!pl.alive || Math.hypot(pl.pos.x - x, pl.pos.z - z) > radius || pl.pos.y - pl.foot > high) return;
    pl.hurt(dmg, v3(x, 0, z));
    pl.push(v3(x, pl.pos.y - 14, z), 70);
  }
  update(dt) {
    const G = this.game,
      P = this.pos;
    this.t += dt;
    this.flash = Math.max(0, this.flash - dt * 7);
    this.mat.emissiveIntensity = this.flash * 0.55;
    if (this.dying) {
      this.vel.set(0, 0, 0);
      P.y = damp(P.y, UP - 5, 3, dt);
      this.tilt = damp(this.tilt, 0, 3, dt);
      this.lean = damp(this.lean, 1.1, 0.8, dt);
      this.open = 1;
      this.pose(dt);
      finale(this, dt);
      return;
    }
    if (this.intro) return this.pose(dt); // la escena de entrada lo mueve
    this.rolling(dt);
    if (this.stun > 0 && this.out && this.mode !== 'salta') {
      this.stun -= dt;
      this.vel.set(0, 0, 0);
      P.y = damp(P.y, UP, 6, dt);
      this.open = damp(this.open, 1, 8, dt);
      this.lean = damp(this.lean, 0.7, 4, dt);
      if (Math.random() < 0.4) G.fx.spark(this.center(V), 2, [2.6, 1.2, 1], 30, 1);
      return this.pose(dt);
    }
    this.mt += dt;
    this[this.mode](dt);
    this.pose(dt);
  }
  // ---------- estados ----------
  cava(dt) {
    const G = this.game,
      P = this.pos,
      q = this.aim();
    P.y = damp(P.y, DOWN, 5, dt);
    this.open = 0;
    if (!G.player.alive) return;
    V.set(q.x - P.x, 0, q.z - P.z);
    const d = V.length(),
      s = Math.min(d / Math.max(dt, 1e-3), MAREA.dig * (1 + this.phase * 0.14));
    this.vel.copy(V.normalize()).multiplyScalar(s);
    P.x += this.vel.x * dt;
    P.z += this.vel.z * dt;
    // surco: se ve por dónde viene
    this.dust += dt;
    while (this.dust > 0.045) {
      this.dust -= 0.045;
      G.fx.wake(P.x, 0, P.z, this.vel, 1.3);
    }
    if (Math.random() < dt * 7) G.fx.blast.debris(v3(P.x, 1, P.z), 2, 1, 22, 16);
    if (Math.random() < dt * 3) play('step', v3(P.x, 0, P.z));
    if ((d < 10 && this.mt > 1) || this.mt > 7) {
      if (this.mt > 7 && !this.prey) this.goal.copy(P).setY(0);
      this.go('avisa');
      this.mark(this.prey ? 16 : MAREA.burst.radius, MAREA.warn);
      this.vel.set(0, 0, 0);
      play('alarm', this.goal);
      G.emit('bossAct', this.prey ? 'muerde' : 'salida', this.prey?.name);
    }
  }
  avisa() {
    const G = this.game,
      P = this.pos,
      k = clamp(this.mt / MAREA.warn);
    P.set(this.goal.x, DOWN, this.goal.z);
    const a = rand(6.28),
      r = rand(4, 8 + 16 * k);
    G.fx.add(1, P.x + Math.cos(a) * r, 1, P.z + Math.sin(a) * r, rand(-4, 4), rand(10, 26) * k, rand(-4, 4), 2, 6, 0.8, ROCK, { drag: 1.4 });
    if (this.mt < MAREA.warn) return;
    const pl = G.player,
      B = MAREA.burst;
    this.yaw = Math.atan2(P.x - pl.pos.x, P.z - pl.pos.z);
    this.erupt(P.x, P.z, 1);
    if (!this.prey) this.strike(P.x, P.z, B.radius, B.high, B.damage);
    if (this.leaps > 0) return this.jump();
    this.go('sube');
  }
  sube(dt) {
    const k = clamp(this.mt / 0.6);
    this.pos.y = lerp(DOWN, UP, 1 - (1 - k) ** 3);
    this.lean = damp(this.lean, 0, 6, dt);
    if (k < 1) return;
    this.go(this.prey ? 'muerde' : 'abierto');
    this.bite = 0;
    this.gnawT = 0;
    this.cd = 0.9;
    const n = this.game.enemies.filter((e) => e.alive && !e.boss).length;
    if (this.P.drones && n < 3) for (let i = 0; i < this.P.drones; i++) this.game.spawn('scout', v3(this.pos.x + rand(-16, 16), 30, this.pos.z + rand(-16, 16)));
  }
  turn(dt, rate) {
    const p = this.game.player.pos;
    this.yaw += clamp(angDiff(this.yaw, Math.atan2(this.pos.x - p.x, this.pos.z - p.z)), -rate * dt, rate * dt);
  }
  abierto(dt) {
    const ph = this.P;
    this.pos.y = damp(this.pos.y, UP, 6, dt);
    this.open = damp(this.open, 1, 6, dt);
    this.turn(dt, 0.6);
    if (this.act) this.attack(dt);
    else {
      this.lean = damp(this.lean, 0.18 * Math.sin(this.t * 1.3), 3, dt);
      if (this.game.player.alive && this.mt < ph.open - 1 && (this.cd -= dt) <= 0) {
        this.act = ph.attacks[this.idx++ % ph.attacks.length];
        this.at = 0;
        this.n = 0;
        if (this.act !== 'rocas') this.game.emit('bossAct', 'golpe');
      } else if (this.mt > ph.open) this.go('baja');
    }
  }
  attack(dt) {
    const G = this.game,
      a0 = this.at,
      t = (this.at += dt),
      cross = (x) => a0 < x && t >= x;
    if (this.act === 'rocas') {
      this.lean = damp(this.lean, t < 0.5 ? -0.5 : 0.25, 7, dt);
      while (this.n < MAREA.rocks.count + this.phase && t > 0.5 + this.n * 0.3) {
        this.n++;
        this.drill.getWorldPosition(V);
        G.mortar(V.clone(), G.player.pos, MAREA.rocks);
      }
      if (t > 2) this.act = null;
    } else {
      // se echa atrás y descarga el cuerpo contra el suelo
      const hits = this.act === 'doble' ? [1.05, 1.95] : [1.05],
        next = hits.find((h) => t < h + 0.12);
      if (cross(0.05)) play('alarm', this.pos);
      this.slam = damp(this.slam, next === undefined ? 0 : t > next - 0.14 ? 1 : -0.45, next !== undefined && t > next - 0.14 ? 22 : 5, dt);
      this.lean = damp(this.lean, 0, 6, dt);
      for (const h of hits)
        if (cross(h)) {
          V.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).multiplyScalar(26).add(this.pos).setY(1);
          this.waves.push({ p: V.clone(), r: 6, hit: false });
          G.fx.skirt(V.x, 0, V.z, 2);
          G.fx.ring(V, 90, EMBER, 0.7);
          G.shake(1);
          play('bigboom', V);
        }
      if (t > hits.at(-1) + 0.7) {
        this.act = null;
        this.slam = 0;
      }
    }
    if (!this.act) this.cd = rand(0.7, 1.1);
  }
  // ondas que corren por el suelo: se saltan
  rolling(dt) {
    const G = this.game,
      pl = G.player,
      M = MAREA.wave;
    for (const w of this.waves) {
      w.r += M.speed * dt;
      for (let i = 0; i < 9; i++) {
        const a = rand(6.28);
        G.fx.add(1, w.p.x + Math.cos(a) * w.r, 1.5, w.p.z + Math.sin(a) * w.r, 0, 15, 0, 4.5, 3, 0.4, i % 3 ? [0.9, 0.85, 0.85] : [2.8, 0.9, 0.5], { to: [0.2, 0.18, 0.2] });
      }
      const d = Math.hypot(pl.pos.x - w.p.x, pl.pos.z - w.p.z);
      if (!w.hit && pl.alive && Math.abs(d - w.r) < 6 && pl.pos.y - pl.foot < M.high) {
        w.hit = true;
        pl.hurt(M.damage, w.p);
        pl.push(w.p, 45);
      }
    }
    this.waves = this.waves.filter((w) => w.r < M.reach);
  }
  // agarrado a un generador, con el vientre hacia fuera
  muerde(dt) {
    const G = this.game,
      M = MAREA.gnaw,
      r = this.prey;
    if (!r?.alive || this.mt > M.time) return this.go('baja');
    this.pos.y = damp(this.pos.y, UP, 6, dt);
    this.open = damp(this.open, 1, 6, dt);
    this.yaw += clamp(angDiff(this.yaw, Math.atan2(r.pos.x - this.pos.x, r.pos.z - this.pos.z)), -3 * dt, 3 * dt);
    this.lean = damp(this.lean, -0.8 + Math.sin(this.t * 9) * 0.12, 5, dt); // la cabeza cae sobre el generador
    if ((this.gnawT += dt) < M.every) return;
    this.gnawT -= M.every;
    G.world.hurt(r.box, M.dps * M.every, true);
    V.copy(r.pos).setY(26);
    G.fx.spark(V, 8, [1, 2.2, 3], 45, 1.1);
    G.fx.flash(V, 14, [0.8, 1.8, 2.6], 0.12);
    play('hit', V);
  }
  baja(dt) {
    const k = clamp(this.mt / 0.8);
    this.open = damp(this.open, 0, 10, dt);
    this.lean = damp(this.lean, 0, 6, dt);
    this.pos.y = lerp(UP, DOWN, k * k);
    if (Math.random() < 0.6) this.game.fx.dust(this.pos.x + rand(-9, 9), this.pos.z + rand(-9, 9), 1, 1.8);
    if (k >= 1) this.hunt();
  }
  // rompiente: sale entero del suelo y cae al otro lado del jugador
  jump() {
    const pl = this.game.player;
    this.leaps--;
    this.go('salta');
    this.from = this.pos.clone();
    V.subVectors(pl.pos, this.pos).setY(0);
    const d = V.length();
    if (d < 8) V.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    this.goal.copy(this.pos).addScaledVector(V.normalize(), clamp(d * 1.5, 90, 170)).setY(0);
    this.clear(this.goal, 14);
    this.yaw = Math.atan2(this.pos.x - this.goal.x, this.pos.z - this.goal.z);
    this.bumped = false;
    this.mark(22, MAREA.leap.time);
    play('nova', this.pos);
  }
  salta(dt) {
    const G = this.game,
      L = MAREA.leap,
      P = this.pos,
      pl = G.player,
      u = clamp(this.mt / L.time);
    W.copy(P);
    P.lerpVectors(this.from, this.goal, u);
    P.y = DOWN + (L.height - DOWN) * Math.sin(u * Math.PI);
    this.vel.subVectors(P, W).divideScalar(Math.max(dt, 1e-3));
    this.tilt = lerp(0.15, Math.PI - 0.15, smooth(u)); // de morro arriba a morro abajo
    this.open = damp(this.open, 1, 9, dt);
    this.lean = 0.35 * Math.sin(u * Math.PI);
    if (Math.random() < 0.7) G.fx.add(1, P.x + rand(-10, 10), P.y + rand(-14, 14), P.z + rand(-10, 10), 0, -6, 0, 3, 4, 0.9, ROCK);
    if (!this.bumped && pl.alive && P.distanceTo(pl.pos) < 19) {
      this.bumped = true;
      pl.hurt(L.damage, P);
      pl.push(P, 80);
    }
    if (u < 1) return;
    this.tilt = 0;
    this.open = 0;
    this.vel.set(0, 0, 0);
    this.erupt(P.x, P.z, 0.9);
    if (!this.bumped) this.strike(P.x, P.z, 22, 20, L.damage);
    if (this.leaps > 0) {
      this.go('cava');
      return;
    }
    // el último salto lo deja fuera y sin aliento
    P.y = DOWN;
    this.yaw = Math.atan2(P.x - pl.pos.x, P.z - pl.pos.z);
    this.go('sube');
  }
  // ---------- postura ----------
  pose(dt) {
    const T = this.t;
    this.g.visible = this.pos.y > DOWN + 6;
    this.g.rotation.set(-this.tilt, this.yaw, 0, 'YXZ');
    // pos es el centro del cuerpo: la base queda por debajo según la inclinación
    this.g.position.copy(this.pos).add(V.set(0, -2.4 * SEG, 0).applyEuler(this.g.rotation));
    const k = this.lean + this.slam * 1.25;
    this.rings.forEach((r, i) => {
      r.rotation.x = i ? -k * (0.16 + i * 0.05) + Math.sin(T * 1.7 - i * 0.7) * 0.025 : -k * 0.1;
      r.rotation.z = Math.sin(T * 1.1 - i * 0.6) * 0.03;
    });
    this.drill.rotation.y += dt * (this.mode === 'muerde' ? 16 : this.mode === 'sube' || this.mode === 'salta' ? 12 : 2.5);
    this.drill.children.forEach((j) => (j.rotation.x = -0.22 * (0.5 + 0.5 * Math.sin(T * 3)) - this.open * 0.1));
    for (const c of this.claws) {
      const { s, i } = c.userData;
      c.rotation.z = s * (0.3 + Math.sin(T * 2.2 + i) * 0.12 - this.open * 0.35 + this.slam * 0.5);
      c.rotation.y = s * (0.5 + Math.sin(T * 1.6 + i * 2) * 0.12);
    }
    for (const p of this.doors) {
      p.position.set(p.userData.s * (3.6 + this.open * 6.4), 5, -10.4 + this.open * 2.6);
      p.rotation.y = p.userData.s * (-0.2 - this.open * 0.9);
    }
    this.orb.scale.setScalar((0.55 + this.open * 0.5) * (1 + Math.sin(T * 7) * 0.05));
  }
  remove() {
    this.game.scene.remove(this.g);
    this.mat.dispose();
  }
}
