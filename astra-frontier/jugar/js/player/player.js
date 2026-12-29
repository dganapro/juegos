// JUGADOR: estado, entrada, daño y presentación. El resto del comportamiento vive en los módulos de esta carpeta.
import * as THREE from 'three';
import { MODES, MECH, WEAPONS, PAINTS, MODULES, unitOf } from '../data.js';
import { clamp, damp, lerp, smooth, rand, pick, angDiff, save } from '../core.js';
import { unlocked } from '../progress.js';
import { F, R, UP, V, v3 } from '../scratch.js';
import { play } from '../audio.js';
import { Builder } from '../gfx.js';
import { detail } from '../blast.js';
import { AstraModel, flame } from '../mech.js';
import { Locomotion } from './locomotion.js';
import { Transform } from './transform.js';
import { Weapons } from './weapons.js';
import { Melee } from './melee.js';
import { Camera } from './camera.js';
import { Skills } from './skills.js';
import { Chase } from './chase.js';
import { Ghosts } from './ghosts.js';

// combina la ficha de la unidad con la configuración común
function configure(u) {
  const m = structuredClone(MECH);
  m.hp *= u.hp;
  m.energyRegen *= u.regen;
  m.dodge.cost *= u.dodge;
  m.overdrive.time = u.special.time;
  for (const k of [...Object.values(m.melee.moves), m.melee.blast]) {
    k.damage *= u.melee;
    if (k.time) k.time *= u.swing;
  }
  const g = MODULES[save.module]?.gauge || 1;
  m.overdrive.perDamage *= g;
  m.overdrive.perKill *= g;
  m.transform.normal *= u.morph;
  m.transform.quick *= u.morph;
  MODES.forEach((n, i) => {
    const k = m.modes[n];
    k.speed *= u.speed;
    k.boost *= u.speed;
    k.accel *= u.agility;
    k.turn *= Math.sqrt(u.agility);
    k.primary = u.primary[i];
    k.secondary = u.secondary[i];
  });
  return m;
}
const EARLY = 0.16; // segundos que se recuerda una pulsación adelantada
const STICK_TURN = 1.6; // radianes por segundo con la palanca a fondo
const AUTO_RANGE = 340; // distancia máxima del disparo automático
export const paintOf = (u) => (save.paint && unlocked(save, PAINTS[save.paint]) ? PAINTS[save.paint] : u.paint);

export class Player {
  constructor(game) {
    this.game = game;
    const u = save.upgrades;
    this.up = {
      speed: 1 + u.motores * 0.06,
      dmg: 1 + u.armamento * 0.08,
      regen: 1 + u.energia * 0.15,
      lock: 1 + u.sensores * 0.3,
      reload: MODULES[save.module]?.reload || 1,
      // los cambian los refuerzos y las reglas del día
      melee: 1,
      missile: 1,
      gun: 1,
      cd: 1,
      taken: 1,
    };
    const unit = (this.unit = unitOf(save.unit));
    this.model = new AstraModel(paintOf(unit), unit.id);
    this.root = this.model.root;
    this.root.rotation.order = 'YXZ';
    game.scene.add(this.root);
    this.pos = this.root.position;
    this.vel = v3();
    this.mech = configure(unit);
    this.up.dmg *= unit.damage;
    this.max = this.mech.hp * (1 + u.blindaje * 0.12);
    this.yaw = 0;
    this.pitch = 0;
    this.camPos = v3();
    this.fp = false;
    this.camD = 20;
    this.fov = 64;
    this.locks = [];
    this.chosen = null;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.overdrive = 0;
    this.gauge = 0;
    this.cam = { up: 5, side: 0, dist: 20 };
    this.ammo = Object.fromEntries(
      Object.entries(WEAPONS)
        .filter(([, w]) => w.mag)
        .map(([k, w]) => [k, w.mag]),
    );
    this.reloadT = {};
    this.regenT = Object.fromEntries(
      Object.entries(WEAPONS)
        .filter(([, w]) => w.regen)
        .map(([k]) => [k, 0]),
    );
    this.cool = { p: 0, s: 0 };
    // cabina para primera persona
    this.cockpit = new Builder()
      .loft(
        [
          [-0.05, 3.4, 0.5, 0, -1.12],
          [0.5, 3.6, 0.9, 0, -1.2],
        ],
        0x1b2838,
        { p: [0, 0, -1.6] },
      )
      .loft(
        [
          [-0.02, 2.6, 0.05, 0, -0.86],
          [0, 2.6, 0.05, 0, -0.86],
        ],
        0x4fe8ff,
        { p: [0, 0, -1.65], glow: 1.1 },
      )
      .loft(
        [
          [0, 0.09, 0.12],
          [2.4, 0.07, 0.1],
        ],
        0x26364a,
        { p: [-1.45, -0.95, -1.7], r: [-1.35, 0.1, -0.42] },
      )
      .loft(
        [
          [0, 0.09, 0.12],
          [2.4, 0.07, 0.1],
        ],
        0x26364a,
        { p: [1.45, -0.95, -1.7], r: [-1.35, -0.1, 0.42] },
      )
      .loft(
        [
          [0, 0.62, 0.4],
          [0.1, 0.62, 0.4],
        ],
        0x0b1626,
        { p: [-0.85, -0.82, -1.5], r: [-0.5, 0, 0] },
      )
      .loft(
        [
          [0, 0.62, 0.4],
          [0.1, 0.62, 0.4],
        ],
        0x0b1626,
        { p: [0.85, -0.82, -1.5], r: [-0.5, 0, 0] },
      )
      .loft(
        [
          [-0.01, 0.5, 0.02],
          [0, 0.5, 0.02],
        ],
        0xff7a2e,
        { p: [-0.85, -0.74, -1.48], glow: 1.2 },
      )
      .loft(
        [
          [-0.01, 0.5, 0.02],
          [0, 0.5, 0.02],
        ],
        0xff7a2e,
        { p: [0.85, -0.74, -1.48], glow: 1.2 },
      )
      .build();
    this.cockpit.visible = false;
    this.cockpit.children.forEach((c) => (c.castShadow = false));
    game.view.cam.add(this.cockpit);
    game.scene.add(game.view.cam);
    this.slashM = new THREE.Mesh(
      new THREE.RingGeometry(4, 15, 48, 1, 0, 2.7),
      // filo blanco delante y cola del color de la unidad que se deshilacha
      new THREE.ShaderMaterial({
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { c: { value: new THREE.Color(unit.paint.glow) }, o: { value: 0 } },
        vertexShader: 'varying vec2 p; void main(){ p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `uniform vec3 c; uniform float o; varying vec2 p;
        void main(){ float r=length(p), a=atan(p.y,p.x)/2.7, q=clamp(1.-a,0.,1.);
          float w=mix(1.2,5.2,q*q), e=1.-smoothstep(0.,w,abs(r-12.2)*(r>12.2?2.6:1.));
          float s=.75+.25*sin(r*7.+a*5.); float core=1.-smoothstep(0.,.9+q,abs(r-12.2));
          gl_FragColor=vec4((c*2.4*e*e*s+vec3(2.8)*core*q)*pow(q,1.3)*smoothstep(0.,.04,a)*o,1.); }`,
      }),
    );
    game.scene.add(this.slashM);
    // propulsores laterales: dos llamas en V hacia el lado contrario del dash
    this.vents = [1, -1].map((s) => {
      const f = flame(unit.paint.glow);
      f.userData.s = s;
      f.visible = false;
      game.scene.add(f);
      return f;
    });
    this.ghosts = new Ghosts(game.scene, this.model, unit.paint.glow);
    this.skillKit();
    this.spawn(v3(0, 30, 60), 0);
  }
  get spec() {
    return this.mech.modes[MODES[this.mode]];
  }
  get foot() {
    return lerp(this.mech.modes[MODES[this.prev]].foot, this.spec.foot, smooth(this.tk));
  }
  spawn(p, mode) {
    this.alive = true;
    this.root.visible = true;
    this.hp = this.max;
    this.energy = 100;
    this.eDelay = 0;
    this.pos.copy(p);
    this.vel.set(0, 0, 0);
    this.mode = this.prev = mode;
    this.tk = 1;
    this.trans = 0;
    this.model.setMode(mode, mode);
    this.model.k = 1;
    this.heading = this.yaw;
    this.hp2 = 0;
    this.bank = 0;
    this.invuln = 3;
    this.dodge = 0;
    this.dodgeCd = 0;
    this.bonus = 0;
    this.tech = 0;
    this.slam = this.dive = this.leap = false;
    this.grounded = false;
    this.melee = null;
    this.act = null;
    this.waves = [];
    this.lastMove = null;
    this.airJumps = 1;
    this.dashN = 0;
    this.hunt = this.tightK = 0;
    this.quarry = null;
    this.tight = false;
    this.burstT = this.rushT = this.turnT = this.hang = this.coyote = this.landT = this.dip = 0;
    this.aimT = 0;
    this.thrust = 0;
    this.launch = 0;
    this.pit = 0;
    this.recoil = 0;
    this.recoilV = 0;
    this.sway = 0;
    this.yr = this.pr = this.g = this.sx = this.sy = 0;
    this.byStick = false;
    this.acc = v3();
    this.velOld = v3();
    this.kick = 0;
    this.shielding = false;
    this.combo = 0;
    this.locks = [];
    this.lockT = 0;
    this.camPos.copy(p).add(v3(0, 8, 24));
    this.nova = 0;
    this.overdrive = 0;
    this.reloadT = {};
    this.fogged = this.hidden = false;
    this.hideT = 0;
    this.early = null;
  }
  forward(o) {
    return o.set(
      -Math.sin(this.yaw) * Math.cos(this.pitch),
      Math.sin(this.pitch),
      -Math.cos(this.yaw) * Math.cos(this.pitch),
    );
  }

  // --- TRANSFORMACIÓN ---
  control(dt, inp) {
    // con ayuda, la mira frena un poco al pasar sobre un enemigo
    const S = save.settings,
      l = inp.look(dt, !!this.aimed && inp.assist.pull[inp.device] > 0),
      z = (this.zoom ? S.sensAim : 1) * (this.aimed ? inp.assist.slow[inp.device] : 1);
    // giro fácil: en Interceptor, la palanca izquierda también vira
    const plane = (this.byStick = inp.touch.plane && this.mode === 0);
    if (!plane && S.easyTurn && inp.touch.on && this.mode === 0) l.x += inp.touch.x * STICK_TURN * dt;
    this.yaw -= l.x * z;
    this.pitch = clamp(this.pitch - l.y * z, -1.35, 1.35);
    if (plane) this.steer(dt, inp.touch, l);
    else this.sx = this.sy = 0;
    if (inp.pressed('camera')) {
      this.fp = !this.fp;
      play('ui');
    }
    if (inp.pressed('transform')) this.transform((this.mode + 1) % 3);
    ['m1', 'm2', 'm3'].forEach((m, i) => inp.pressed(m) && this.transform(i));
    if (inp.special()) this.special();
    if (inp.pressed('skill1')) this.skill(0);
    if (inp.pressed('skill2')) this.skill(1);
    if (inp.pressed('next')) this.cycleTarget();
    if (inp.pressed('reload')) {
      const w = this.spec.primary;
      if (this.ammo[w] < WEAPONS[w].mag && !this.reloadT[w]) {
        this.reloadT[w] = WEAPONS[w].reload;
        play('reload');
      }
    }
    // una pulsación un instante antes de poder saltar o esquivar no se pierde
    this.early ||= { jump: 0, down: 0 };
    for (const k in this.early) this.early[k] = inp.pressed(k) ? EARLY : Math.max(0, this.early[k] - dt);
    this.auto = S.autofire && !!this.aimed && this.aimD < AUTO_RANGE && !this.hidden;
    this.in = {
      m: plane ? { x: this.sx, y: 0 } : inp.move(), // en el avión la palanca no frena ni acelera
      loop: plane && this.sy > this.mech.stick.loop,
      jump: inp.down('jump'),
      jumpP: this.early.jump > 0,
      down: inp.down('down'),
      downP: this.early.down > 0,
      boost: inp.down('boost'),
      fire: inp.down('fire') || this.auto,
      alt: inp.down('alt'),
      melee: inp.pressed('melee'),
      shield: inp.down('shield'),
    };
    this.magnet(dt, inp, l);
  }
  spend(n) {
    if (this.energy < n) return false;
    this.energy -= n;
    this.eDelay = this.mech.energyDelay;
    return true;
  }

  update(dt) {
    const G = this.game,
      i = this.in,
      s = this.spec;
    if (!this.alive) return;
    for (const k of ['invuln', 'dodge', 'dodgeCd', 'bonus', 'tech', 'launch', 'overdrive', 'aimT', 'eDelay', 'hurtT', 'burstT', 'rushT'])
      this[k] = Math.max(0, (this[k] || 0) - dt);
    this.recoilV += (-this.recoil * 420 - this.recoilV * 23) * dt;
    this.recoil += this.recoilV * dt;
    this.sway = damp(this.sway, 0, 9, dt);
    this.kick = damp(this.kick, 0, 7, dt);
    if (this.trans > 0) {
      this.trans = Math.max(0, this.trans - dt);
      this.tk = 1 - this.trans / this.transDur;
      this.model.k = this.tk;
      if (!this.trans) {
        this.model.k = 1;
        // las piezas encajan: golpe seco con el color de la unidad
        const g = new THREE.Color(this.unit.paint.glow).multiplyScalar(2.2).toArray();
        G.fx.ring(this.pos, 34, g, 0.35);
        G.fx.spark(this.pos, 14, g, 46, 0.8);
        G.shake(0.22);
      }
    }
    if (this.eDelay <= 0)
      this.energy = Math.min(
        100,
        this.energy + this.mech.energyRegen * this.up.regen * dt * (this.mode === 2 && this.grounded ? 1.35 : 1),
      );
    const od = this.overdrive > 0 ? this.mech.overdrive.speed : 1,
      sp = this.up.speed * od;
    F.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    R.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const mv = i.m,
      moving = Math.hypot(mv.x, mv.y) > 0.1;
    // el impulso corta un golpe que ya ha dado, igual que el dash
    this.boostP = !!i.boost && !this.boostWas;
    this.boostWas = !!i.boost;
    if (this.boostP && moving && this.melee?.hit) this.endMelee();
    this.boosting = i.boost && this.energy > 1 && (this.mode === 0 || moving) && !this.melee && !this.act;
    if (this.boosting && !(this.overdrive > 0)) {
      this.energy -= s.boostCost * dt;
      this.eDelay = this.mech.energyDelay;
    }
    this.shielding = this.mode === 2 && i.shield && this.trans <= 0 && !this.melee && this.energy > 2;
    if (this.mode === 0) this.fly(dt, i, s, sp, mv);
    else if (this.mode === 1) this.hover(dt, i, s, sp, mv);
    else this.walk(dt, i, s, sp, mv);
    this.chase(dt);
    this.acting(dt);
    this.dashing(dt);
    this.pos.addScaledVector(this.vel, dt);
    // colisiones
    const c = (this.col ||= {}),
      foot = this.foot,
      floor = G.world.collide(this.pos, s.radius, foot, c);
    if (c.hit && this.mode === 0 && this.invuln <= 0 && this.vel.length() > 60) {
      this.hurt(70, this.pos);
      this.vel.multiplyScalar(0.4);
      G.shake(0.5);
      this.invuln = 0.8;
    }
    if (c.edge && !this.warned) {
      this.warned = 3;
      G.emit('edge');
    }
    this.warned = Math.max(0, (this.warned || 0) - dt);
    this.floorY = floor;
    const gy = floor + foot;
    if (this.pos.y <= gy + (this.mode === 2 && this.vel.y <= 0 && this.grounded ? 0.6 : 0)) {
      if (this.mode === 2 && !this.grounded) this.land(floor);
      this.pos.y = gy;
      if (this.vel.y < 0) this.vel.y = 0;
      this.grounded = true;
      if (this.mode === 0) {
        this.pit = Math.max(this.pit, 0.12);
        if (Math.random() < 0.5) G.fx.dust(this.pos.x, this.pos.z, 1, 1.2, floor);
      }
    } else this.grounded = false;
    // sobre una nave en marcha, la cubierta te lleva
    if (this.grounded && c.on?.vel) this.pos.addScaledVector(c.on.vel, dt);
    this.clouds(dt);
    if (this.pos.y > G.world.ceil) {
      this.pos.y = G.world.ceil;
      this.vel.y = Math.min(0, this.vel.y);
    }
    this.specials(dt);
    this.weapons(dt, i);
    this.swing(dt, i);
    this.visual(dt, moving);
  }

  // nubes: ocultan unos segundos; el fondo del mar de nubes te devuelve arriba
  clouds(dt) {
    const W = this.game.world;
    if (!W.abyss) return;
    this.fogged = W.cover(this.pos);
    const t = this.hideT ?? 0;
    this.hideT = clamp(t + (this.fogged ? dt : -dt * 0.8), 0, 7);
    const hid = this.fogged && (this.hidden ? this.hideT < 7 : this.hideT < 5 && this.hideT > 0.35);
    if (hid !== !!this.hidden) {
      this.hidden = hid;
      if (hid) this.game.emit('hidden');
      else if (this.fogged) this.game.emit('found');
    }
    if (this.pos.y < W.abyss) {
      this.pos.y = W.abyss;
      this.slam = this.dive = false;
      if (this.mode === 2) {
        if (this.trans <= 0) {
          this.melee = null;
          this.transform(1);
          this.vel.y = 62;
          this.game.emit('abyss');
        }
      } else if (this.mode === 0) this.pit = Math.max(this.pit, 0.25);
      this.vel.y = Math.max(this.vel.y, 24);
    }
  }
  unseen() {
    return this.using('velo') || !!this.hidden;
  }

  // --- DAÑO ---
  hurt(d, from, cont) {
    if (!this.alive || this.invuln > 0 || this.game.state !== 'play') return;
    const G = this.game;
    if (this.shielding) {
      V.copy(from).sub(this.pos).setY(0).normalize();
      if (V.dot(F.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw))) > 0.1) {
        this.energy -= d * this.mech.shield.cost;
        this.eDelay = 1;
        d *= 1 - this.mech.shield.reduce;
        if (!cont || Math.random() < 0.2) play('shield');
        this.model.root.localToWorld(V.set(-1, 0.6, -4.6));
        G.fx.ring(V, 9, [1, 2.6, 3], 0.2);
      }
    }
    d *= G.foeDamage * G.squad.guard * this.up.taken;
    if (this.ward > 0) {
      const w = Math.min(this.ward, d);
      this.ward -= w;
      d -= w;
      G.fx.ring(this.pos, 18, this.tint(2), 0.2);
      if (d <= 0) return;
    }
    if (this.hp > this.max * 0.4) this.low = false;
    this.hp -= d;
    G.stats.taken += d;
    this.hurtT = 0.5;
    G.waveHurt = true;
    this.gauge = Math.min(100, this.gauge + d * 0.03);
    if (!cont || Math.random() < 0.15) {
      play('hurt');
      G.shake(clamp(d / 130, 0.15, 0.8));
      G.fx.spark(this.pos, 8, [2.6, 1.5, 0.6], 30, 0.8);
    }
    G.emit('hurt', from);
    if (this.hp < this.max * 0.28 && !this.low) {
      this.low = true;
      play('alarm');
      G.emit('low');
    }
    if (this.hp <= 0) {
      const spare = MODULES[save.module]?.save;
      if (!spare || G.stats.spare) return this.die();
      G.stats.spare = 1; // se guarda con el punto de control: una vez por misión
      this.hp = this.max * spare;
      this.invuln = 2;
      G.fx.ring(this.pos, 40, [1, 2.6, 3], 0.5);
      play('shield');
      G.emit('spare');
    }
  }
  push(from, v) {
    V.copy(this.pos).sub(from).normalize();
    V.y = Math.max(V.y, 0.25);
    this.vel.addScaledVector(V, v);
    if (this.mode === 2) ((this.grounded = false), (this.pos.y += 0.8));
  }
  die() {
    this.hp = 0;
    this.alive = false;
    this.low = false;
    this.root.visible = false;
    this.cockpit.visible = false;
    for (const f of this.vents) f.visible = false;
    this.locks = [];
    this.chosen = null;
    const G = this.game;
    G.fx.explode(this.pos, 3.2);
    G.fx.explode(V.copy(this.pos).add(v3(3, 2, 1)), 2);
    play('bigboom');
    G.shake(1.5);
    G.emit('down');
  }

  // --- PRESENTACIÓN ---
  // con el casco bajo, la unidad humea y suelta chispas por las juntas
  wounds(dt) {
    const k = 1 - this.hp / this.max;
    if (k < 0.55 || (this.fp && this.alive) || this.using('velo')) return;
    if ((this.leak = (this.leak || 0) - dt) > 0) return;
    this.leak = lerp(0.24, 0.09, (k - 0.55) / 0.45);
    const n = pick(['body', 'armR', 'armL', 'legR', 'wingL']);
    this.model.nodes[n].g.getWorldPosition(V);
    this.game.fx.add(1, V.x, V.y, V.z, rand(-2, 2), rand(5, 9), rand(-2, 2), rand(0.5, 1), 2.4, 0.8, [0.13, 0.13, 0.16], {
      to: [0.05, 0.06, 0.09],
    });
    if (k > 0.72 && Math.random() < 0.3) this.game.fx.spark(V, 4, [2.8, 1.9, 0.8], 24, 0.45);
  }
  venting() {
    const k = this.mode && this.rushDir && this.alive && !this.fp ? clamp(this.rushT / 0.3) : 0;
    for (const f of this.vents) {
      f.visible = k > 0.02;
      if (!f.visible) continue;
      const s = f.userData.s;
      V.copy(this.rushDir).negate().setY(0).normalize().applyAxisAngle(UP, s * 0.42);
      V.y = 0.16;
      f.position.copy(this.pos).addScaledVector(V, 2.2);
      f.position.y += 2.4;
      f.scale.set(1.5, 1.5, 4 + 11 * k * rand(0.85, 1.1));
      f.lookAt(V.add(f.position));
      f.material.uniforms.t.value = this.model.time;
      f.material.uniforms.p.value = 1;
    }
  }
  // rebufo: volar o deslizarse cerca del suelo levanta polvo que se queda atrás
  wake(dt) {
    const low = this.mode === 0 ? 24 : 15,
      h = this.pos.y - this.foot - (this.floorY ?? -1e4),
      v = Math.hypot(this.vel.x, this.vel.z) + (this.dodge > 0 ? 80 : 0);
    if (h > low || !this.alive || v < 34 || !(this.boosting || this.dodge > 0 || this.launch > 0 || this.mode === 0)) return;
    this.wakeT = (this.wakeT || 0) + dt * (this.mode === 0 ? 40 : 34) * detail();
    for (; this.wakeT > 1; this.wakeT--) {
      const s = lerp(1.25, 0.5, h / low),
        w = this.mode === 0 ? rand(-6, 6) : rand(-2, 2),
        t = rand(0, dt) + 0.09; // nace detrás, sin tapar los propulsores
      this.game.fx.wake(this.pos.x + Math.cos(this.heading) * w - this.vel.x * t, this.floorY, this.pos.z - Math.sin(this.heading) * w - this.vel.z * t, this.vel, s);
    }
  }
  visual(dt, moving) {
    const h = Math.hypot(this.vel.x, this.vel.z),
      my = angDiff(this.heading, Math.atan2(-this.vel.x, -this.vel.z)),
      roll =
        this.dodge > 0 && this.rollS
          ? smooth(1 - this.dodge / this.mech.dodge.time) * Math.PI * 2 * -Math.sign(this.dodgeV.dot(R))
          : 0;
    this.root.rotation.set(this.pit, this.heading, this.bank + roll);
    // aceleración vista desde la unidad: mueve piernas, brazos y alas por inercia
    V.copy(this.vel)
      .sub(this.velOld)
      .divideScalar(Math.max(dt, 0.001))
      .clampLength(0, 190)
      .applyAxisAngle(UP, -this.heading);
    this.velOld.copy(this.vel);
    this.acc.lerp(V, 1 - Math.exp(-10 * dt));
    this.model.update(dt, {
      speed: h,
      moveYaw: h > 3 ? my : 0,
      grounded: this.grounded,
      boost: this.boosting || this.dodge > 0 || this.act?.s.kind === 'carga',
      pitch: this.pitch - (this.mode ? 0 : this.pit),
      aiming: this.aimT > 0 && this.mode > 0,
      melee: this.melee,
      shield: this.shielding,
      thrust: this.thrust,
      surge: this.rushT,
      overdrive: this.overdrive > 0,
      recoil: this.recoil,
      sway: this.sway,
      acc: this.acc,
      cannonKick: this.kick,
      vy: this.vel.y,
      impact: this.impact || 0,
      bank: this.bank,
      pull: this.pitch - this.pit,
      locks: this.locks.length,
      hurt: this.hurtT ? this.hurtT / 0.5 : 0,
      damage: 1 - this.hp / this.max,
      onStep: (s) => {
        // cada pisada pesa según la masa de la unidad y levanta polvo donde cae el pie
        this.game.shake(this.unit.id === 'bastion' ? 0.18 : clamp(h / 34) * 0.09);
        play('step');
        this.model.nodes['foot' + s].g.getWorldPosition(V);
        this.game.fx.dust(V.x, V.z, h > 15 ? 3 : 1, h > 15 ? 0.5 : 0.32, this.pos.y - this.foot);
      },
    });
    this.ghosts.update(dt, this.alive && !this.fp);
    this.wounds(dt);
    this.venting();
    this.wake(dt);
    if (this.boosting || this.launch > 0 || this.dodge > 0) {
      const n = 2;
      for (let k = 0; k < n; k++) {
        this.model.jets[this.mode === 0 ? k : k % 2].getWorldPosition(V);
        this.game.fx.add(
          0,
          V.x,
          V.y,
          V.z,
          rand(-3, 3),
          rand(-3, 3),
          rand(-3, 3),
          2.2,
          -3,
          0.3,
          this.overdrive > 0 ? [1.2, 0.9, 0.3] : this.tint(0.8),
        );
      }
    }
    if (this.mode === 0 && (this.g > 0.85 || Math.abs(this.bank) > 0.9))
      for (const s of [4.6, -4.6]) {
        V.set(s, 0.3, -1);
        this.root.localToWorld(V);
        this.game.fx.add(0, V.x, V.y, V.z, 0, 0, 0, 1.3, -1, 0.5, [0.7, 0.8, 0.9]);
      }
    if (this.overdrive > 0 && Math.random() < 0.5)
      this.game.fx.add(
        3,
        this.pos.x + rand(-4, 4),
        this.pos.y + rand(-6, 6),
        this.pos.z + rand(-4, 4),
        0,
        22,
        0,
        0.6,
        0,
        0.4,
        [1, 2.6, 2.8],
      );
  }
}

Object.assign(Player.prototype, Locomotion, Transform, Weapons, Melee, Skills, Chase, Camera);
