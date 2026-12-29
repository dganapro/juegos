// NAVE CAPITAL: BASALTO-07. Baterías, generadores y núcleo; su Lanza amenaza a los transportes.
import * as THREE from 'three';
import { SHIP } from '../data.js';
import { clamp, lerp, smooth, rand, damp } from '../core.js';
import { V, W, D, v3 } from '../scratch.js';
import { play } from '../audio.js';
import { calm } from '../blast.js';
import { Builder, assemble } from '../gfx.js';
import { armor, hurt } from '../armor.js';
import { BONE } from './models.js';
import { nextId } from './enemy.js';

const HULL = 0x342b42;
const HULL2 = 0x5a4c6b;
const RED = 0xff2440;
const HOT = 0xff8a3c;
const TOP = 13; // altura de la cubierta sobre el centro
export const ALT = 122;
// [x, y, z, misiles]
const TURRETS = [
  [13, TOP + 3.4, -84, 0],
  [-13, TOP + 3.4, -58, 1],
  [13, TOP + 3.4, -26, 0],
  [-13, TOP + 3.4, 34, 0],
  [12, -16.5, -48, 1],
  [-12, -16.5, 22, 0],
];
const GENS = [
  [31, 1, 18],
  [-31, 1, 18],
  [0, TOP + 36, 76],
];
const CORE = [0, TOP + 5, 4];

export class CapitalShip {
  constructor(game) {
    Object.assign(this, {
      game,
      boss: true,
      ship: true,
      id: nextId(),
      type: 'boss',
      d: { name: SHIP.name, subtitle: SHIP.subtitle, score: SHIP.score },
      radius: 30,
      alive: true,
      phase: 0,
      t: 0,
      act: null,
      stun: 0,
      dying: 0,
      firing: 0,
      open: 0,
      lanceT: 9,
      droneT: 8,
      spin: 0,
    });
    const k = game.diff.hp;
    this.g = new THREE.Group();
    this.pos = this.g.position.set(0, -80, -10);
    this.vel = v3();
    this.mat = armor({ panel: 0.1, emissive: 0xffffff, emissiveIntensity: 0 });
    this.hull();
    const part = (kind, g, r, hp, o = {}) => {
      this.g.add(g);
      return { kind, g, p: v3(), r, hp: hp * k, max: hp * k, alive: true, flash: 0, s: o.i ?? 0, up: kind, limb: null, ...o };
    };
    this.turrets = TURRETS.map(([x, y, z, mis], i) => {
      const mat = armor({ panel: 0.2, emissive: 0xffffff, emissiveIntensity: 0 }),
        g = new THREE.Group(),
        head = new THREE.Group(),
        b = new Builder().loft(
          [
            [-2.4, 9, 9],
            [1.6, 7, 7],
            [3.4, 4.4, 5],
          ],
          HULL2,
          { axis: 'y' },
        );
      if (mis)
        for (const s of [1, -1])
          b.loft(
            [
              [-4, 3.4, 3],
              [3, 3.4, 3],
            ],
            BONE,
            { p: [3.6 * s, 3.6, 0] },
          ).cyl(1.1, 1.1, 0.4, HOT, { p: [3.6 * s, 3.6, -4.1], glow: 1.8 }, 8);
      else
        for (const s of [1, -1])
          b.loft(
            [
              [-11, 0.8, 0.8],
              [-9.6, 1.3, 1.3],
              [0, 1.2, 1.2],
            ],
            BONE,
            { p: [1.6 * s, 2, 0] },
          );
      b.ball(1.3, RED, { p: [0, 3.4, -2.2], glow: 2 }).build(mat, head);
      if (y < 0) g.rotation.z = Math.PI;
      g.position.set(x, y, z);
      g.add(head);
      return part('torreta', g, 6.4, SHIP.turret.hp, { i, mat, head, mis, cd: rand(2, 5) });
    });
    this.gens = GENS.map(([x, y, z], i) => {
      const mat = armor({ panel: 0.2, emissive: 0xffffff, emissiveIntensity: 0 }),
        g = new THREE.Group();
      new Builder()
        .torus(7, 1.1, BONE, { r: [0, Math.PI / 2, 0] })
        .torus(7, 0.9, HULL2, { r: [Math.PI / 2, 0, 0] })
        .ball(4.4, 0x5b8cff, { glow: 1.5 }, 2)
        .build(mat, g);
      g.position.set(x, y, z);
      return part('generador', g, 8, SHIP.generator, { i, mat });
    });
    const cg = new THREE.Group();
    this.orb = new Builder().ball(6.6, 0xff4a58, { glow: 1.6 }, 2).build();
    cg.add(this.orb);
    // jaula de hueso alrededor del núcleo
    new Builder()
      .torus(8.4, 0.7, BONE, { r: [0, 0.5, 0] })
      .torus(8.4, 0.7, BONE, { r: [0, -0.9, 0] })
      .torus(8.9, 0.5, HULL2, { r: [Math.PI / 2, 0, 0] })
      .build(this.mat, cg);
    cg.position.set(...CORE);
    this.core = part('nucleo', cg, 9.5, SHIP.core, { mat: this.mat });
    // compuertas que cubren el núcleo hasta la última fase
    this.doors = [1, -1].map((s) => {
      const g = new Builder()
        .loft(
          [
            [-13, 9, 11],
            [13, 9, 11],
          ],
          HULL2,
          { c: 0.2 },
        )
        .loft(
          [
            [-12, 1.2, 1],
            [12, 1.2, 1],
          ],
          RED,
          { p: [-2.4 * s, 5.4, 0], glow: 1.5 },
        )
        .build();
      g.position.set(4.6 * s, TOP + 4.4, CORE[2]);
      g.userData.s = s;
      this.g.add(g);
      return g;
    });
    const lg = new THREE.Group();
    this.eye = new Builder().ball(4.6, HOT, { glow: 1.7 }, 2).build();
    lg.add(this.eye);
    lg.position.set(0, -2, -124);
    this.lens = part('lanza', lg, 9, 1, { mat: this.mat });
    this.lens.alive = false;
    this.max = this.hp = [...this.turrets, ...this.gens, this.core].reduce((a, p) => a + p.hp, 0);
    this.beam = new THREE.Mesh(
      new THREE.CylinderGeometry(1, 1, 1, 12, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(3, 0.9, 0.5),
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.beam.visible = false;
    game.scene.add(this.g, this.beam);
    // casco sólido: se puede aterrizar en Titán y sirve de cobertura
    this.boxes = [
      [0, 0, 0, 23, 108, -12, TOP],
      [0, 0, 76, 9, 15, TOP, TOP + 28],
      [0, 0, -112, 10, 10, -8, 7],
    ].map(([x, , z, hw, hd, lo, hi]) => ({ dx: x, dz: z, lo, hi, hw, hd, x, z, y0: 0, h: 0, alive: true, solid: true, vel: this.vel }));
    game.world.boxes.push(...this.boxes);
    this.list = [];
    this.place();
  }
  hull() {
    const b = new Builder();
    // quilla y casco en tres cuerpos, con costillas de hueso
    b.loft(
      [
        [-116, 10, 8, 0, -2],
        [-104, 26, 17, 0, -1],
        [-60, 42, 24, 0, 0.6],
        [40, 46, 25, 0, 0.4],
        [92, 36, 22, 0, 0.6],
        [112, 20, 14, 0, 1],
      ],
      HULL,
      { c: 0.3 },
    )
      .loft(
        [
          [-96, 14, 6, 0, 10],
          [-70, 34, 3, 0, 11.6],
          [96, 34, 3, 0, 11.6],
        ],
        HULL2,
        { c: 0.12 },
      )
      .loft(
        [
          [-90, 4, 7, 0, -13],
          [-20, 11, 12, 0, -16],
          [70, 9, 10, 0, -15],
          [100, 3, 4, 0, -10],
        ],
        HULL2,
      );
    for (let i = 0; i < 9; i++) {
      const z = -84 + i * 21;
      for (const s of [1, -1]) {
        b.loft(
          [
            [-15, 1.4, 1.6, 15 * s],
            [-5, 2.6, 3.4, 23.6 * s],
            [6, 2.4, 3, 23.4 * s],
            [17, 0.7, 1, 19 * s, 3],
          ],
          BONE,
          { axis: 'y', p: [0, 0, z] },
        ).loft(
          [
            [z + 5, 0.6, 1.4, 22.8 * s, -1.6],
            [z + 15, 0.6, 1.4, 22.8 * s, -1.6],
          ],
          RED,
          { glow: 1.5 },
        );
      }
    }
    // mandíbulas de proa que enmarcan la Lanza
    for (const s of [1, -1]) {
      b.loft(
        [
          [-158, 0.8, 1.2, 7 * s, -3],
          [-138, 5, 6, 14 * s, -2],
          [-108, 9, 11, 12 * s, -1],
          [-92, 5, 7, 11 * s, 0],
        ],
        HULL2,
      ).loft(
        [
          [-152, 0.5, 0.5, 6 * s, 0],
          [-128, 1.4, 1.4, 11 * s, 2.4],
        ],
        BONE,
      );
      // brazos de los generadores
      b.loft(
        [
          [18, 4, 9],
          [27, 3, 6],
        ],
        HULL2,
        { axis: 'x', p: [0, 1, 18], r: [0, s > 0 ? 0 : Math.PI, 0] },
      );
      // góndolas de motor
      b.loft(
        [
          [58, 7, 7],
          [74, 13, 12],
          [104, 14, 13],
          [118, 9, 9],
        ],
        HULL2,
        { p: [28 * s, -5, 0] },
      )
        .cyl(5.4, 4.4, 2, HOT, { p: [28 * s, -5, 118.6], glow: 1.9 }, 14)
        .loft(
          [
            [70, 0.8, 15, 0, 9],
            [100, 0.8, 24, 0, 13],
            [108, 0.8, 7, 0, 21],
          ],
          0x7c1f35,
          { p: [30 * s, -3, 0] },
        );
    }
    b.cyl(6, 5, 2, HOT, { p: [0, 1, 112], glow: 1.9 }, 14)
      // puente de mando
      .loft(
        [
          [TOP, 22, 32],
          [TOP + 10, 17, 27],
          [TOP + 24, 13, 19],
          [TOP + 28, 7, 11],
        ],
        HULL,
        { axis: 'y', p: [0, 0, 76] },
      )
      .loft(
        [
          [TOP + 16, 15.6, 1, 0, 10.6],
          [TOP + 19, 14.6, 1, 0, 9.8],
        ],
        RED,
        { axis: 'y', p: [0, 0, 76], glow: 1.8 },
      );
    for (let i = 0; i < 4; i++)
      b.loft(
        [
          [TOP, 1.4, 1.4],
          [TOP + 14 - i * 2, 0.3, 0.3, 0, -4],
        ],
        BONE,
        { axis: 'y', p: [i % 2 ? 5 : -5, 0, 92 + i * 4] },
      );
    assemble(b.geos(), this.mat, this.g);
    this.g.children[0].receiveShadow = true;
  }
  get P() {
    return { name: this.shield ? 'Lanza cargando' : SHIP.phases[this.phase] };
  }
  center(o) {
    return this.core.g.getWorldPosition(o);
  }
  // sitúa casco, cajas de colisión y blancos
  place() {
    const P = this.pos;
    this.g.updateMatrixWorld(true);
    for (const b of this.boxes) {
      b.x = P.x + b.dx;
      b.z = P.z + b.dz;
      b.y0 = P.y + b.lo;
      b.h = P.y + b.hi;
    }
    const L = (this.list = []);
    const put = (p, o) => {
      if (!p.alive) return;
      p.g.getWorldPosition(p.p);
      L.push({ p: p.p, r: p.r, limb: p, ...o });
    };
    if (this.phase === 0) for (const t of this.turrets) put(t);
    else for (const t of this.turrets) put(t, { minor: true });
    if (this.phase === 1) for (const g of this.gens) put(g);
    if (this.phase === 2) put(this.core, { core: true, limb: undefined });
    put(this.lens, { sub: true });
  }
  spheres() {
    return this.list;
  }
  hit(dmg, at, src, part) {
    if (!this.alive || this.dying || this.intro) return 0;
    const p = part?.core ? this.core : part?.limb;
    if (!p || !p.alive) return 0;
    const real = Math.min(p.hp, dmg);
    p.hp -= dmg;
    p.flash = 1;
    if (p.mat) hurt(p.mat, clamp(1 - p.hp / p.max));
    if (p !== this.lens) this.hp = Math.max(0, this.hp - real);
    if (p.hp <= 0) this.broken(p, src);
    return dmg;
  }
  broken(p) {
    const G = this.game;
    p.alive = false;
    G.fx.explode(p.p, 3.2);
    G.fx.blast.debris(p.p, 8, 2.4, 46, 14);
    G.freeze = 0.07;
    play('bigboom', p.p);
    G.shake(0.7);
    if (p === this.lens) {
      this.shield = null;
      this.beam.visible = false;
      this.lanceT = SHIP.lance.every;
      this.stun = SHIP.lance.stun;
      G.stats.lances++;
      G.bonus('Lanza interrumpida', 1500);
      return;
    }
    if (p === this.core) {
      this.hp = 0;
      this.dying = 0.001;
      this.endLance();
      G.emit('bossDying');
      return;
    }
    p.g.visible = false;
    G.bonus(p.kind === 'torreta' ? 'Batería destruida' : 'Generador destruido', p.kind === 'torreta' ? 600 : 1200);
    if (p.busy) this.firing--;
    p.busy = false;
    if (this.phase === 0 && this.turrets.filter((t) => t.alive).length <= 1) this.next();
    else if (this.phase === 1 && !this.gens.some((g) => g.alive)) this.next();
  }
  next() {
    const G = this.game;
    this.phase++;
    G.shots.clear(true);
    G.fx.ring(this.pos, 190, [2.8, 0.7, 0.6], 1.1);
    G.shake(1);
    play('alarm');
    if (this.phase === 1) this.lanceT = Math.min(this.lanceT, 10);
    if (this.phase === 2) this.stun = 2;
    G.emit('bossPhase', SHIP.phases[this.phase], this.phase);
    G.say(
      this.phase === 1
        ? [['mira', 'Baterías fuera. Tres generadores alimentan el blindaje: dos a los costados y uno sobre el puente.']]
        : [['mira', '¡Las compuertas se abren! El núcleo está en la cubierta. Puedes aterrizar en Titán y usar la espada.']],
    );
  }
  update(dt) {
    const G = this.game,
      P = this.pos;
    this.t += dt;
    for (const p of [...this.turrets, ...this.gens]) {
      p.flash = Math.max(0, p.flash - dt * 7);
      p.mat.emissiveIntensity = p.flash * 0.7;
    }
    this.gens.forEach((g, i) => {
      g.g.rotation.x += dt * (1 + i * 0.3);
      g.g.rotation.y += dt * 0.7;
    });
    this.core.flash = Math.max(0, this.core.flash - dt * 6);
    this.orb.scale.setScalar(1 + Math.sin(this.t * 5) * 0.05 + this.core.flash * 0.08);
    this.open = damp(this.open, this.phase === 2 ? 1 : 0, 1.6, dt);
    for (const d of this.doors) {
      d.position.x = d.userData.s * (4.6 + this.open * 9.5);
      d.rotation.z = -d.userData.s * this.open * 0.9;
    }
    if (this.dying) {
      this.sink(dt);
      return;
    }
    if (this.intro) {
      if (!this.staged) P.y = ALT;
      this.place();
      return;
    }
    // deriva lenta de costado a costado
    W.set(Math.cos(this.t * 0.11) * SHIP.speed, (ALT + Math.sin(this.t * 0.4) * 2 - P.y) * 0.6, 0);
    this.vel.lerp(W, 1 - Math.exp(-1.2 * dt));
    P.addScaledVector(this.vel, dt);
    this.place();
    if (this.stun > 0) {
      this.stun -= dt;
      if (Math.random() < 0.4) G.fx.spark(V.copy(P).add(v3(rand(-20, 20), TOP, rand(-90, 90))), 2, [2.6, 1.4, 0.8], 30, 1);
      return;
    }
    this.batteries(dt);
    this.drones(dt);
    if (this.phase > 0 || this.t > 26) this.lance(dt);
    if (this.phase === 2) this.spiral(dt);
  }
  batteries(dt) {
    const G = this.game,
      pl = G.player,
      S = SHIP.turret;
    for (const t of this.turrets) {
      if (!t.alive) continue;
      D.subVectors(pl.pos, t.p);
      const dist = D.length();
      // cada batería apunta a su mitad del cielo
      const y = Math.atan2(-D.x, -D.z);
      t.head.rotation.y = damp(t.head.rotation.y, t.g.rotation.z ? -y : y, 4, dt);
      if (!pl.alive || pl.unseen()) {
        if (t.busy) ((t.busy = false), this.firing--, (t.burst = 0));
        continue;
      }
      if (t.burst > 0) {
        if ((t.gap -= dt) > 0) continue;
        t.gap = S.gap;
        if (!--t.burst) ((t.busy = false), this.firing--);
        D.copy(pl.pos).addScaledVector(pl.vel, (dist / S.speed) * 0.7).sub(t.p).normalize();
        D.x += rand(-0.035, 0.035);
        D.y += rand(-0.03, 0.03);
        D.z += rand(-0.035, 0.035);
        V.copy(t.p).addScaledVector(D, 9);
        G.shots.fire({
          pos: V,
          vel: D.normalize().multiplyScalar(S.speed),
          foe: true,
          damage: S.damage,
          kind: 'orb',
          size: 1.4,
          color: 0xff5a3c,
          life: 4,
        });
        play('enemy', t.p);
        continue;
      }
      if ((t.cd -= dt * G.pressure) > 0 || dist > 380) continue;
      if (this.firing >= S.active) {
        t.cd = 0.4;
        continue;
      }
      G.fx.flash(t.p, 14, [2.8, 0.8, 0.5], 0.3);
      if (t.mis) {
        t.cd = rand(...SHIP.missiles.cd);
        G.foeMissiles(t.p, SHIP.missiles.count, SHIP.missiles.damage);
      } else {
        t.cd = rand(...S.cd);
        t.burst = S.burst;
        t.gap = 0.35;
        t.busy = true;
        this.firing++;
      }
    }
  }
  drones(dt) {
    const G = this.game;
    if ((this.droneT -= dt) > 0) return;
    this.droneT = SHIP.drones.every;
    if (G.enemies.filter((e) => e.alive && !e.boss).length >= SHIP.drones.max) return;
    V.copy(this.pos).add(v3(0, -26, 70));
    if (this.phase === 1) G.spawnForm({ type: 'caza', n: 3, shape: 'cuna' }, V.clone());
    else for (let i = 0; i < 3; i++) G.spawn('scout', V.clone().add(v3(rand(-20, 20), rand(-6, 6), rand(-20, 20))));
  }
  // disparo contra un transporte: aviso largo, línea de puntería y haz
  lance(dt) {
    const G = this.game,
      L = SHIP.lance;
    if (!this.shield) {
      if ((this.lanceT -= dt) > 0) return;
      const r = G.world.reactors.filter((x) => x.alive).sort((a, b) => b.hp - a.hp)[0];
      if (!r) return;
      this.shield = { r, t: 0 };
      this.lens.alive = true;
      this.lens.hp = this.lens.max = L.break * G.diff.hp;
      play('alarm');
      G.emit('lance', r);
      return;
    }
    const s = this.shield;
    s.t += dt;
    const C = this.lens.p,
      fire = s.t > L.charge,
      B = this.beam;
    if (!s.r.alive) {
      this.endLance();
      return;
    }
    B.visible = true;
    B.position.copy(C);
    B.lookAt(s.r.pos);
    const w = fire ? 4.4 * clamp((L.charge + 1.3 - s.t) * 4) * (1 + Math.sin(s.t * 60) * 0.1) : 0.14 + (s.t / L.charge) * 0.3;
    B.scale.set(w, w, C.distanceTo(s.r.pos));
    B.material.opacity = fire ? 0.95 : 0.35 + 0.25 * Math.sin(s.t * (6 + s.t * 5));
    this.eye.scale.setScalar(1 + (s.t / L.charge) * 0.9 + Math.sin(s.t * 22) * 0.06);
    if (!fire && Math.random() < 26 * dt) {
      V.set(rand(-1, 1), rand(-1, 1), rand(-1, 0.3)).normalize().multiplyScalar(26);
      G.fx.add(3, C.x + V.x, C.y + V.y, C.z + V.z, -V.x * 3, -V.y * 3, -V.z * 3, 0.9, 0, 0.32, [3, 1.4, 0.6], { drag: 0 });
    }
    if (fire) {
      if (!s.shot) {
        s.shot = true;
        this.lens.alive = false;
        play('nova', C);
        play('laser');
        G.shake(0.8);
        G.world.hurt(s.r.box, (s.r.max * L.damage) / Math.max(0.6, G.objectiveDamage), true);
      }
      G.fx.explode(V.copy(s.r.pos).add(v3(rand(-9, 9), rand(-6, 6), rand(-9, 9))), 0.8);
      if (s.t > L.charge + 1.3) this.endLance();
    }
  }
  endLance() {
    this.shield = null;
    this.lens.alive = false;
    this.beam.visible = false;
    this.eye.scale.setScalar(1);
    this.lanceT = SHIP.lance.every;
  }
  // última fase: el núcleo gira y barre la cubierta con anillos de energía
  spiral(dt) {
    const G = this.game,
      C = this.core.p,
      pl = G.player,
      cycle = this.t % 7;
    if (cycle > 4 || pl.unseen() || !pl.alive) return;
    this.spin += dt * 1.5;
    this.sp = (this.sp || 0) + dt;
    while (this.sp > 0.12) {
      this.sp -= 0.12;
      const up = clamp((pl.pos.y - C.y) / Math.max(40, C.distanceTo(pl.pos)), -0.1, 0.75);
      for (let i = 0; i < 5; i++) {
        const a = this.spin + (i / 5) * 6.283;
        V.set(Math.cos(a), up + Math.sin(this.spin * 2.1) * 0.07, Math.sin(a)).normalize();
        G.shots.fire({
          pos: W.copy(C).addScaledVector(V, 10).setY(C.y + 4),
          vel: V.multiplyScalar(78),
          foe: true,
          damage: 30,
          kind: 'orb',
          size: 1.6,
          color: i % 2 ? 0xff3a5c : 0xffa03c,
          life: 4.5,
        });
      }
    }
  }
  sink(dt) {
    const G = this.game,
      P = this.pos;
    this.dying += dt;
    this.vel.set(0, -3 - this.dying * 4, 0);
    P.addScaledVector(this.vel, dt);
    this.g.rotation.z += dt * 0.035;
    this.g.rotation.x += dt * 0.022;
    if (this.dying > 1)
      for (const b of this.boxes) b.alive = false;
    this.place();
    if (Math.random() < dt * 11) {
      G.fx.explode(V.copy(P).add(v3(rand(-24, 24), rand(-10, 20), rand(-105, 105))), rand(1.6, 3.6));
      play('boom', P);
      G.shake(0.3);
    }
    if (this.dying > 5) {
      for (let i = 0; i < 9; i++) G.fx.explode(V.copy(P).add(v3(rand(-20, 20), rand(-6, 16), -100 + i * 25)), 5);
      for (let i = 0; i < 4; i++) G.fx.blast.debris(V.copy(P).add(v3(0, 6, -90 + i * 60)), 22, 5, 110, 24);
      G.fx.blast.wave(P, 420, [3, 1.6, 0.9], 1.8, 0.15);
      G.fx.ring(P, 420, [3, 1.6, 0.9], 1.6);
      G.fx.flash(P, 190, calm() ? [0.4, 0.3, 0.2] : [1.3, 1, 0.7], 0.25);
      play('bigboom');
      G.shake(2);
      this.alive = false;
      G.killed(this, 'boss');
      this.remove();
    }
  }
  remove() {
    this.game.scene.remove(this.g, this.beam);
    for (const b of this.boxes) b.alive = false;
  }
}
