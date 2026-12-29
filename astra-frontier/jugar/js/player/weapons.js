// JUGADOR: Armas, asistencia de apuntado y fijación.
import * as THREE from 'three';
import { WEAPONS } from '../data.js';
import { angDiff, clamp, rand } from '../core.js';
import { D, F, V, W, v3 } from '../scratch.js';
import { play } from '../audio.js';
import { calm } from '../blast.js';

// objetivo elegido a mano: hasta dónde se elige, dentro de qué cono y cuándo se pierde
const CHOOSE = { range: 520, angle: 0.7, lose: 700 };

export const Weapons = {
  special() {
    if (this.gauge < 100 || this.overdrive > 0 || !this.alive) return;
    const G = this.game;
    const id = this.unit.special.id;
    this.gauge = 0;
    this.overdrive = this.mech.overdrive.time;
    this.energy = 100;
    this.invuln = Math.max(this.invuln, 1);
    this.pulse = 0;
    if (id === 'overdrive') this.nova = 0.55;
    if (id === 'acero') this.barrage();
    play('overdrive');
    const g = new THREE.Color(this.unit.paint.glow).multiplyScalar(2.6).toArray();
    G.fx.ring(this.pos, 60, g, 0.7);
    G.fx.flash(this.pos, 40, g, 0.4);
    G.shake(0.5);
    G.shots.clear(true);
    G.emit('overdrive', this.unit.special.name);
  },
  using(id) {
    return this.overdrive > 0 && this.unit.special.id === id;
  },
  // Bastion: reparte una descarga entre todos los objetivos cercanos
  barrage() {
    const G = this.game;
    const w = WEAPONS.misiles;
    for (let n = 0; n < 36; n++)
      G.later(0.3 + n * 0.05, () => {
        const list = G.targets().filter((t) => t.p.distanceTo(this.pos) < 520);
        if (!this.alive) return;
        const t = list.length ? list[n % list.length] : null;
        this.launchMissile(t, w, n, this.damage(62), 2);
      });
  },
  // Ignis: una onda de fuego por segundo
  specials(dt) {
    if (!this.using('corona')) return;
    if ((this.pulse -= dt) > 0) return;
    this.pulse = 1;
    const G = this.game;
    G.fx.ring(this.pos, 130, [3, 1.7, 0.4], 0.6);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 6.283;
      G.fx.explode(
        V.set(this.pos.x + Math.cos(a) * 26, Math.max(3, this.pos.y + rand(-6, 6)), this.pos.z + Math.sin(a) * 26),
        1.1,
      );
    }
    G.splash(this.pos, 62, this.damage(95), 'corona', true);
    G.shake(0.5);
    play('boom');
  },

  damage(d) {
    return (
      d *
      this.up.dmg *
      (this.bonus > 0 ? this.mech.transform.bonusDamage : 1) *
      (this.hunting() ? this.mech.chase.damage : 1) *
      (this.using('velo') ? 1.6 : this.overdrive > 0 ? 1.25 : 1)
    );
  },

  // objetivo elegido a mano: tiene prioridad en la mira asistida y en los misiles
  isChosen(t) {
    const c = this.chosen;
    return !!c && t.e === c.e && t.limb === c.limb && !!t.core === !!c.core;
  },
  // pasa al siguiente enemigo de los que tienes delante, del más centrado al más lejano de la mira
  cycleTarget() {
    const G = this.game,
      cam = G.view.cam;
    cam.getWorldDirection(D);
    const all = G.targets()
      .map((t) => {
        V.copy(t.p).sub(cam.position);
        return { t, d: V.length(), a: V.angleTo(D) };
      })
      .filter((o) => o.d < CHOOSE.range);
    let list = all.filter((o) => o.a < CHOOSE.angle).sort((x, y) => x.a - y.a);
    // sin nadie delante y con imán, elige al más cercano: la vista se gira sola hacia él
    if (!list.length && G.input.assist.pull[G.input.device]) list = all.sort((x, y) => x.d - y.d).slice(0, 1);
    list = list.map((o) => o.t);
    const next = list[(list.findIndex((t) => this.isChosen(t)) + 1) % list.length];
    // sin nadie delante, o con un único objetivo ya elegido, la tecla lo suelta
    this.chosen = next && !this.isChosen(next) ? { e: next.e, limb: next.limb, core: next.core } : null;
    play(this.chosen ? 'lock' : 'ui');
  },

  // imán: acerca la vista al enemigo que apuntas, o sigue al objetivo elegido. Cede en cuanto mueves la mira
  magnet(dt, inp, look) {
    const pull = inp.assist.pull[inp.device],
      last = this.mag;
    this.mag = null;
    if (!pull || this.trans > 0 || this.melee) return;
    const lock = this.chosen && this.game.targets().find((t) => this.isChosen(t)),
      t = lock || this.aimed,
      busy = this.in.fire || this.in.alt || Math.hypot(this.in.m.x, this.in.m.y) > 0.1 || look.x || look.y;
    if (!t || !t.e.alive || !(lock || busy)) return;
    V.copy(t.p).sub(this.game.view.cam.position);
    const d = V.length();
    // muy cerca, el Interceptor chocaría con lo que persigue
    if (d > CHOOSE.range || d < (this.mode === 0 ? 75 : 12)) return;
    const by = Math.atan2(-V.x, -V.z),
      bp = Math.atan2(V.y, Math.hypot(V.x, V.z)),
      y = angDiff(this.yaw, by),
      p = bp - this.pitch;
    if (!lock && Math.abs(y) > CHOOSE.angle * 2) return;
    const free = clamp(1 - Math.hypot(look.x, look.y) / dt / 1.6),
      k = 1 - Math.exp(-pull * (lock ? 1.6 : 1) * free * dt),
      max = 2.4 * dt,
      same = last?.e === t.e && last.limb === t.limb,
      turn = same ? inp.assist.turn * free : 0;
    this.mag = { e: t.e, limb: t.limb, y: by, p: bp };
    this.yaw += clamp(y * k + (same ? angDiff(last.y, by) * turn : 0), -max, max);
    // ni se le empuja contra el suelo
    if (this.mode === 0 && p < 0 && this.pos.y < 30) return;
    this.pitch = clamp(this.pitch + clamp(p * k + (same ? (bp - last.p) * turn : 0), -max, max), -1.35, 1.35);
  },

  aim() {
    // punto bajo la mira, con asistencia y anticipación
    const G = this.game,
      cam = G.view.cam;
    cam.getWorldDirection(D);
    W.copy(cam.position);
    let best = null,
      bs = (this.mode === 0 ? 0.075 : 0.06) * G.input.assist.cone[G.input.device];
    const spd = WEAPONS[this.spec.primary].speed;
    if (this.chosen && !G.targets().some((t) => this.isChosen(t) && t.p.distanceTo(this.pos) < CHOOSE.lose))
      this.chosen = null;
    for (const t of G.targets()) {
      V.copy(t.p).sub(W);
      const d = V.length();
      if (d < 8 || d > 460) continue;
      V.divideScalar(d);
      const a = V.angleTo(D);
      const lim = bs + t.r / d;
      if (a < lim) {
        const q = a / lim + d * 0.0012 - (t.core ? 0.15 : 0) - (this.isChosen(t) ? 10 : 0);
        if (!best || q < best.q) best = { q, t, d };
      }
    }
    this.aimed = best?.t || null;
    this.aimP ||= v3();
    if (best) {
      const t = best.t;
      this.aimP.copy(t.p).addScaledVector(t.e.vel, (t.p.distanceTo(this.pos) / spd) * 0.92);
      this.aimD = best.d;
    } else {
      const h = G.world.ray(W, D, 520);
      let k = h ? h.t : 520;
      if (k < this.camD + 10) k = 200;
      this.aimP.copy(W).addScaledVector(D, k);
      this.aimD = k;
    }
  },

  weapons(dt, i) {
    const G = this.game,
      rate = this.overdrive > 0 ? this.mech.overdrive.rate : 1;
    this.aim();
    this.cool.p -= dt * rate;
    this.cool.s -= dt * rate;
    for (const w in this.reloadT)
      if (this.reloadT[w] > 0 && (this.reloadT[w] -= dt * rate * this.up.reload) <= 0) {
        this.reloadT[w] = 0;
        this.ammo[w] = WEAPONS[w].mag;
      }
    for (const w of [this.spec.secondary, ...Object.keys(this.regenT).filter((k) => k !== this.spec.secondary)])
      if (this.ammo[w] < WEAPONS[w].mag && (this.regenT[w] += dt * rate) > WEAPONS[w].regen) {
        this.regenT[w] = 0;
        this.ammo[w]++;
      }
    if (this.nova > 0 && (this.nova -= dt) <= 0) {
      const w = WEAPONS.nova;
      this.model.muzzle.rifle.getWorldPosition(V);
      D.copy(this.aimP).sub(V).normalize();
      G.shots.fire({
        pos: V,
        vel: D.multiplyScalar(w.speed),
        damage: w.damage * this.up.dmg,
        size: w.size,
        color: w.color,
        splash: w.splash,
        src: 'nova',
        life: 2.6,
      });
      play('nova');
      G.fx.flash(V, 40, [1.5, 3, 3], 0.2);
      G.shake(1);
      this.recoilV += 60;
      this.vel.addScaledVector(D.normalize(), -46);
    }
    // en pleno cambio se puede seguir disparando desde que las piezas pasan la mitad
    if (this.trans > this.transDur * 0.5 || this.melee || this.shielding || this.act) {
      this.releaseLocks();
      return;
    }
    const p = this.spec.primary,
      w = WEAPONS[p];
    if (i.fire) {
      this.aimT = 1.4;
      if (this.reloadT[p] > 0) {
        /* recargando */
      } else if (this.ammo[p] <= 0) {
        this.reloadT[p] = w.reload;
        play('reload');
      } else if (this.cool.p <= 0) {
        this.shotN = (this.shotN || 0) + 1;
        this.cool.p = w.burst && this.shotN % w.burst === 0 ? w.pause : 1 / w.rate;
        if (!(this.overdrive > 0)) this.ammo[p]--;
        this.alt = !this.alt;
        const m = this.model.muzzle;
        (w.guns === 2 ? (this.alt ? m.foreR : m.foreL) : m.rifle).getWorldPosition(V);
        this.shoot(w, V, 'bala');
        this.kickBack(w);
      }
    }
    if (WEAPONS[this.spec.secondary].maxLock) this.lockOn(dt, i.alt);
    else if (i.alt && this.cool.s <= 0 && this.ammo[this.spec.secondary] > 0) {
      const c = WEAPONS[this.spec.secondary];
      this.aimT = 1;
      this.cool.s = 1 / c.rate;
      this.ammo[this.spec.secondary]--;
      this.regenT[this.spec.secondary] = 0;
      this.model.muzzle.cannon.getWorldPosition(V);
      this.shoot(c, V, 'canon');
      this.kick = 1;
      G.shake(0.45);
      this.recoilV += 34;
      V.copy(F).multiplyScalar(-14 - (c.damage > 200 ? 12 : 0));
      // con poca gravedad y sin apoyo, el cañón te lanza hacia atrás
      if (!this.grounded) V.multiplyScalar(1 + (1 - G.world.gravity) * WEAPONS.canon.drift);
      this.vel.add(V);
    }
  },

  // retroceso: empuja brazo y torso con un muelle y frena la unidad si no pisa suelo
  kickBack(w) {
    const k = w.kick || 0.5;
    const G = this.game;
    this.recoilV += 34 * k;
    this.sway = (this.sway || 0) + rand(-0.018, 0.018) * k;
    G.shake(0.05 + k * 0.05);
    if (!this.grounded) this.vel.addScaledVector(this.forward(D), -0.9 * k);
    if (!w.shell) return;
    const m = this.model.muzzle;
    (w.guns === 2 ? (this.alt ? m.foreR : m.foreL) : m.eject).getWorldPosition(V);
    const side = w.guns === 2 && !this.alt ? -1 : 1;
    D.copy(this.vel).multiplyScalar(0.75);
    D.x += Math.cos(this.yaw) * side * rand(11, 19);
    D.z -= Math.sin(this.yaw) * side * rand(11, 19);
    D.y += rand(9, 17);
    G.casings.eject(V, D, w.shell);
  },
  launchMissile(t, w, n, dmg, spread = 1, src = 'misil') {
    const G = this.game;
    const side = n % 2 ? -1 : 1;
    this.model.pods[n % 2].getWorldPosition(V);
    const dir = this.forward(v3());
    dir.x += rand(-0.45, 0.45) * spread;
    dir.y += rand(0, 0.5) * spread;
    dir.z += rand(-0.45, 0.45) * spread;
    D.copy(this.vel).multiplyScalar(0.92);
    D.x += Math.cos(this.yaw) * side * rand(9, 24);
    D.z -= Math.sin(this.yaw) * side * rand(9, 24);
    D.y += rand(12, 27);
    G.shots.fire({
      pos: V,
      vel: D,
      speed: w.speed,
      dir: dir.normalize(),
      ignite: rand(0.14, 0.3),
      kind: 'missile',
      damage: dmg * this.up.missile,
      target: t,
      turn: w.turn,
      splash: 7,
      life: 5.5,
      src,
    });
    G.fx.add(1, V.x, V.y, V.z, this.vel.x * 0.4, 6, this.vel.z * 0.4, 1.4, 5, 0.4, [0.9, 0.95, 1], {
      to: [0.25, 0.33, 0.42],
    });
    this.recoilV += 5;
    this.sway += side * 0.02;
    if (!this.grounded) this.vel.y -= 0.8;
  },

  // lanzamisiles activo (el último usado si el modo actual no lleva)
  rack() {
    if (WEAPONS[this.spec.secondary].maxLock) this.lastRack = this.spec.secondary;
    return this.lastRack || 'misiles';
  },

  shoot(w, from, src) {
    D.copy(this.aimP).sub(from).normalize();
    const s = this.hunting() ? 0 : w.spread || 0;
    D.x += rand(-s, s);
    D.y += rand(-s, s);
    D.z += rand(-s, s);
    W.copy(D).multiplyScalar(w.speed);
    this.game.shots.fire({
      pos: from,
      vel: W,
      damage: this.damage(w.damage) * (src === 'bala' ? this.up.gun : 1),
      size: w.size,
      color: w.color,
      splash: w.splash,
      src,
      life: 1.6,
    });
    if (src === 'bala') this.game.kit.twin(from, W, w);
    this.muzzle(from, w, src === 'canon');
    play(w.sound);
    this.shotsFired++;
  },

  // fogonazo: estrella y lengua de fuego del color del arma, humo y luz real sobre el robot y el suelo
  muzzle(from, w, heavy) {
    const G = this.game,
      fx = G.fx,
      k = heavy ? 2.6 : 0.7 + w.damage / 60,
      c = new THREE.Color(w.color),
      hot = [c.r * 2.6, c.g * 2.6, c.b * 2.6],
      v = this.vel;
    this.forward(W);
    fx.flash(from, 7 * k, hot, 0.07);
    if (!calm()) fx.star(from, 2.6 * k, [3, 2.9, 2.6], 0.05);
    for (let n = 0; n < (heavy ? 9 : 3); n++) {
      const s = rand(50, 110) * (heavy ? 1.3 : 1);
      fx.add(3, from.x, from.y, from.z, W.x * s + v.x + rand(-9, 9), W.y * s + v.y + rand(-9, 9), W.z * s + v.z + rand(-9, 9), 0.7 * k, -2, 0.09, hot, { drag: 4 });
    }
    if (heavy || this.shotN % 3 === 0)
      fx.add(1, from.x, from.y, from.z, v.x * 0.5 + W.x * 9, v.y * 0.5 + 3, v.z * 0.5 + W.z * 9, 0.7 * k, 4 * k, 0.32, [0.62, 0.66, 0.72], { to: [0.2, 0.26, 0.34] });
    if (heavy) {
      fx.blast.wave(from, 15, hot, 0.3, 1.2);
      fx.ring(from, 22, hot, 0.22);
    }
    G.lamps.pulse(from, w.color, heavy ? 900 : 130 + 130 * k, heavy ? 0.18 : 0.07, heavy ? 120 : 55);
  },

  lockOn(dt, held) {
    const G = this.game,
      id = this.rack(),
      w = WEAPONS[id];
    this.locks = this.locks.filter((l) => l.e.alive && !(l.limb && !l.limb.alive));
    if (!held) {
      this.releaseLocks();
      return;
    }
    if ((this.lockT += dt * this.up.lock * (this.hunting() ? this.mech.chase.lock : 1)) < w.lockTime || this.locks.length >= Math.min(w.maxLock, this.ammo[id]))
      return;
    const cam = G.view.cam;
    cam.getWorldDirection(D);
    let b = null,
      bs = 1e9;
    for (const t of G.targets()) {
      V.copy(t.p).sub(cam.position);
      const d = V.length();
      if (d > w.range * this.up.lock) continue;
      const a = V.angleTo(D);
      if (a > 0.34) continue;
      const n = this.locks.filter((l) => l.e === t.e && l.limb === t.limb && l.core === t.core).length;
      if (n > 3) continue;
      const q = a + n * 0.5 - (this.isChosen(t) ? 10 : 0);
      if (q < bs) {
        bs = q;
        b = t;
      }
    }
    if (b) {
      this.locks.push(b);
      this.lockT = 0;
      play('lock');
    } else this.lockT = w.lockTime;
  },

  releaseLocks() {
    if (!this.locks.length) {
      this.lockT = 0;
      return;
    }
    this.game.emit('salvo');
    const id = this.rack(),
      w = WEAPONS[id],
      G = this.game;
    this.locks.forEach((t, n) => {
      if (this.ammo[id] <= 0) return;
      this.ammo[id]--;
      this.regenT[id] = 0;
      this.shotsFired++;
      G.later(n * 0.035, () => {
        if (!this.alive) return;
        this.launchMissile(t, w, n, this.damage(w.damage));
        G.kit.salvo(t, w, n);
      });
    });
    this.locks = [];
  },
};
