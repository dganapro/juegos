// JUGADOR: Técnicas con recarga. Cada unidad lleva dos, definidas por datos en UNITS[].skills.
import * as THREE from 'three';
import { rand, clamp } from '../core.js';
import { D, V, W, v3 } from '../scratch.js';
import { play } from '../audio.js';

const BEAM = { range: 420, radius: 8, tick: 0.1 };
const DASH = { time: 0.42, speed: 250, reach: 230, radius: 15 };
const WAVE = { speed: 200, life: 1.15, radius: 17 };

const glowMat = (color) =>
  new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    depthWrite: false,
    fog: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });

export const Skills = {
  // se crean al empezar, y se dibujan una vez, para que nada se compile en mitad del combate
  skillKit() {
    const c = new THREE.Color(this.unit.paint.glow);
    this.skillCd = [0, 0];
    this.act = null;
    this.waves = [];
    const tube = new THREE.CylinderGeometry(1, 1, 1, 18, 1, true).translate(0, 0.5, 0).rotateX(-Math.PI / 2);
    this.beam = new THREE.Group();
    this.beam.add(new THREE.Mesh(tube, glowMat(c.clone().multiplyScalar(0.9))), new THREE.Mesh(tube, glowMat(new THREE.Color(2.4, 2.6, 2.8))));
    this.beam.children[1].scale.set(0.42, 0.42, 1);
    this.crescent = new THREE.Mesh(new THREE.RingGeometry(9, 15, 40, 1, 0.35, 2.45), glowMat(c.clone().multiplyScalar(2.2)));
    for (const o of [this.beam, this.crescent]) {
      o.traverse((m) => (m.frustumCulled = false));
      o.visible = false;
      this.game.scene.add(o);
    }
  },
  skill(n) {
    const s = this.unit.skills[n];
    if (!this.alive || this.skillCd[n] > 0 || this.trans > 0 || this.act) return;
    const G = this.game,
      g = this.tint(2.4);
    this.skillCd[n] = s.cd * this.up.cd;
    this.endMelee();
    this.slam = this.dive = false;
    this.locks = [];
    this.invuln = Math.max(this.invuln, 0.25);
    G.fx.ring(this.pos, 34, g, 0.35);
    G.lamps.pulse(this.pos, this.unit.paint.glow, 380, 0.3, 80);
    G.emit('tech', s.name);
    this['do_' + s.kind](s);
  },
  tint(k) {
    return new THREE.Color(this.unit.paint.glow).multiplyScalar(k).toArray();
  },
  // golpea una vez a todo lo que toca una esfera; `seen` recuerda a quién ya se le dio
  sweep(at, r, d, seen, move) {
    const G = this.game;
    let n = 0;
    G.clash.move = move || null;
    for (const e of [...G.enemies]) {
      if (!e.alive || seen?.has(e)) continue;
      const s = G.spheresOf(e)
        .filter((o) => o.p.distanceTo(at) - o.r < r)
        .sort((a, b) => !!b.core - !!a.core || !!b.limb - !!a.limb)[0];
      if (!s) continue;
      seen?.add(e);
      const p = s.p.clone();
      G.damage(e, d, p, 'tecnica', s);
      if (e.alive && !e.boss) G.clash.stagger(e);
      G.fx.spark(p, 7, this.tint(2.2), 44, 1);
      n++;
    }
    G.clash.move = null;
    return n;
  },

  // --- cada técnica ---
  do_rayo(s) {
    this.act = { s, t: 0, tick: 0 };
    play('laser');
    play('nova');
  },
  do_carga(s) {
    const t = this.aimed && this.aimed.p.distanceTo(this.pos) < DASH.reach ? this.aimed : null;
    if (t) D.copy(t.p).sub(this.pos).normalize();
    else this.forward(D);
    if (this.grounded && D.y < 0.12) D.setY(0).normalize();
    this.act = { s, t: 0, dir: D.clone(), seen: new Set() };
    this.invuln = Math.max(this.invuln, DASH.time + 0.15);
    this.ghosts.start(DASH.time);
    this.game.fx.blast.wave(this.pos, 30, this.tint(1.8), 0.5, 0.6);
    play('dodge');
    play('slash');
  },
  do_agujas(s) {
    const G = this.game;
    for (let n = 0; n < s.count; n++)
      G.later(n * 0.045, () => {
        if (!this.alive) return;
        const list = G.targets().filter((t) => t.p.distanceTo(this.pos) < 460),
          first = this.aimed || list[0],
          t = n % 2 || !first ? list[(n * 3) % list.length] || first : first,
          side = n % 2 ? -1 : 1,
          a = 0.3 + ((n >> 1) % 5) * 0.16;
        this.forward(W);
        D.set(Math.cos(this.yaw) * side * a, 0.35 + (n % 3) * 0.2, -Math.sin(this.yaw) * side * a).add(W).normalize();
        V.copy(this.pos).addScaledVector(D, 5);
        G.shots.fire({
          pos: V,
          vel: D.multiplyScalar(230),
          speed: 230,
          damage: this.damage(s.damage),
          size: 1.7,
          color: this.unit.paint.glow,
          target: t || null,
          turn: 15,
          life: 2.6,
          src: 'tecnica',
        });
        G.fx.flash(V, 7, this.tint(1.6), 0.09);
        play('lock');
      });
  },
  do_pulso(s) {
    const G = this.game;
    this.sweep(this.pos, s.radius, this.damage(s.damage), null, { push: 30, stun: s.stun });
    // la parálisis alcanza también a los que conservan la guardia
    for (const e of G.enemies) if (!e.boss && e.pos.distanceTo(this.pos) < s.radius + e.radius) e.stun = Math.max(e.stun, s.stun);
    for (const b of G.shots.list) if (b.on && b.foe && b.pos.distanceTo(this.pos) < s.radius) G.shots.kill(b);
    for (const k of [1, 0.66, 0.33]) G.fx.blast.wave(this.pos, s.radius * k * 1.1, this.tint(1.8), 0.9 - k * 0.3, 0.7);
    G.fx.ring(this.pos, s.radius * 1.4, this.tint(2), 0.6);
    G.shake(0.5);
    play('overdrive');
  },
  do_sismo(s) {
    const G = this.game;
    this.act = { s, t: 0 };
    if (!this.grounded) this.vel.y = -40;
    G.later(0.24, () => {
      if (!this.alive) return;
      this.act = null;
      const y = this.pos.y - this.foot;
      V.copy(this.pos).setY(y + 1);
      const at = V.clone();
      this.sweep(at, s.radius, this.damage(s.damage), null, { push: 26, stun: 1.6, lift: 44, guard: 1.6 });
      for (const k of [1, 0.7, 0.4]) G.fx.blast.wave(at, s.radius * k * 1.15, this.tint(1.8), 0.85 - k * 0.2);
      G.fx.dust(at.x, at.z, 30, 3, y);
      G.fx.blast.debris(at, 12, 1.4, 44, 26);
      for (let n = 0; n < 8; n++) {
        const a = (n / 8) * 6.283;
        G.later(0.05 + (n % 3) * 0.04, () => G.fx.explode(v3(at.x + Math.cos(a) * 24, at.y + 2, at.z + Math.sin(a) * 24), 0.9));
      }
      G.lamps.pulse(at, this.unit.paint.glow, 900, 0.35, 140);
      G.freeze = Math.max(G.freeze, 0.08);
      G.shake(1.3);
      play('bigboom');
    });
  },
  do_metralla(s) {
    const G = this.game;
    this.model.muzzle.cannon.getWorldPosition(V);
    if (this.mode === 0) V.copy(this.pos).addScaledVector(this.forward(W), 5);
    const from = V.clone(),
      ahead = this.forward(W).clone(),
      // a corta distancia el punto de mira pasa por encima del hombro: se corrige hacia el blanco de delante
      t = this.aimed || G.targets().find((o) => D.copy(o.p).sub(from).length() < 110 && D.normalize().dot(ahead) > 0.94),
      to = (t ? t.p : this.aimP).clone();
    for (let n = 0; n < s.count; n++) {
      D.copy(to).sub(from).normalize();
      D.x += rand(-0.13, 0.13);
      D.y += rand(-0.08, 0.08);
      D.z += rand(-0.13, 0.13);
      G.shots.fire({
        pos: from,
        vel: D.normalize().multiplyScalar(rand(280, 380)),
        damage: this.damage(s.damage),
        size: s.splash ? 2.4 : 1.5,
        color: this.unit.paint.glow,
        splash: s.splash || 0,
        life: 0.42,
        src: 'tecnica',
      });
    }
    G.fx.flash(from, 34, this.tint(1.8), 0.14);
    G.lamps.pulse(from, this.unit.paint.glow, 800, 0.2, 110);
    G.shake(0.9);
    this.kick = 1;
    this.recoilV += 60;
    this.vel.addScaledVector(this.forward(W), -30);
    play('canon');
    play('boom');
  },
  do_columnas(s) {
    const G = this.game,
      from = this.pos.clone(),
      to = this.aimP.clone(),
      far = clamp(from.distanceTo(to), 70, 190);
    D.copy(to).sub(from).normalize();
    const dir = D.clone();
    for (let n = 0; n < s.count; n++)
      G.later(0.1 + n * 0.1, () => {
        const at = from.clone().addScaledVector(dir, 22 + ((far - 10) * n) / (s.count - 1));
        for (let k = 0; k < 7; k++)
          G.fx.add(1, at.x + rand(-4, 4), at.y - 8 + k * 6, at.z + rand(-4, 4), 0, rand(30, 70), 0, rand(5, 9), 12, rand(0.35, 0.6), [3, 1.7, 0.5], {
            to: [0.5, 0.1, 0.05],
          });
        G.fx.explode(at, 1.5);
        G.lamps.pulse(at, 0xffa040, 700, 0.3, 120);
        this.sweep(at, 24, this.damage(s.damage), null, { push: 12, stun: 0.8, lift: 26 });
        G.shake(0.5);
        play('boom', at);
      });
  },
  do_ola() {
    this.forward(D);
    const m = this.crescent;
    this.waves.push({ s: this.unit.skills.find((k) => k.kind === 'ola'), p: this.pos.clone().addScaledVector(D, 8), dir: D.clone(), t: 0, seen: new Set() });
    m.rotation.set(-Math.PI / 2 + this.pitch, 0, 0);
    m.rotation.set(0, this.yaw, 0, 'YXZ');
    m.rotateX(-Math.PI / 2 + this.pitch);
    this.game.shake(0.5);
    play('slash');
    play('nova');
  },

  // antes de mover la unidad: las técnicas en curso mandan sobre la velocidad
  acting(dt) {
    for (const n of [0, 1]) this.skillCd[n] = Math.max(0, this.skillCd[n] - dt);
    const G = this.game,
      a = this.act;
    this.beam.visible = false;
    if (a) {
      a.t += dt;
      if (a.s.kind === 'carga') this.charge(dt, a);
      else if (a.s.kind === 'rayo') this.lance(dt, a);
      else this.vel.multiplyScalar(0.92);
    }
    const c = this.crescent;
    c.visible = false;
    for (const w of this.waves) {
      w.t += dt;
      w.p.addScaledVector(w.dir, WAVE.speed * dt);
      if (this.sweep(w.p, WAVE.radius, this.damage(w.s.damage), w.seen, { push: 30, stun: 1, guard: 1.3 })) G.freeze = Math.max(G.freeze, 0.05);
      c.visible = true;
      c.position.copy(w.p);
      c.scale.setScalar(1 + w.t * 0.5);
      c.material.opacity = Math.min(1, (WAVE.life - w.t) * 3);
      G.fx.spark(w.p, 1, this.tint(2), 26, 0.8);
    }
    this.waves = this.waves.filter((w) => w.t < WAVE.life);
  },
  charge(dt, a) {
    const G = this.game,
      s = a.s,
      n = a.seen.size;
    this.vel.copy(a.dir).multiplyScalar(DASH.speed * (1 - (a.t / DASH.time) * 0.45));
    this.heading = Math.atan2(-a.dir.x, -a.dir.z);
    this.sweep(this.pos, DASH.radius, this.damage(s.damage), a.seen, { push: 14, stun: 1.2, guard: 1.5 });
    if (a.seen.size > n) {
      G.freeze = Math.max(G.freeze, 0.05);
      G.shake(0.6);
      this.arc({ turn: [-1.6, 0.32], big: true }, this.forward(W));
      if (s.hits > 1)
        for (const e of [...a.seen].slice(n))
          for (let k = 1; k < s.hits; k++)
            G.later(0.16 + k * 0.09, () => {
              if (!e.alive) return;
              const p = e.center(v3());
              G.damage(e, this.damage(s.damage), p, 'tecnica', e.boss ? G.spheresOf(e).find((o) => o.core) : undefined);
              G.fx.star(p, 9, this.tint(2.2), 0.1);
              G.fx.spark(p, 5, this.tint(2.4), 50, 1.2);
              play('slash', p);
            });
    }
    if (a.t >= DASH.time) {
      this.vel.multiplyScalar(0.3);
      this.act = null;
    }
  },
  lance(dt, a) {
    const G = this.game;
    this.vel.multiplyScalar(Math.exp(-2.5 * dt));
    this.aimT = 0.4;
    this.model.muzzle.rifle.getWorldPosition(V);
    if (this.mode === 0) V.copy(this.pos).addScaledVector(this.forward(W), 6);
    const from = V.clone();
    D.copy(this.aimP).sub(from).normalize();
    const dir = D.clone(),
      wall = G.world.ray(from, dir, BEAM.range),
      len = wall ? wall.t : BEAM.range,
      k = Math.min(1, a.t * 9, (a.s.time - a.t) * 6);
    this.beam.visible = k > 0;
    this.beam.position.copy(from);
    this.beam.lookAt(V.copy(from).sub(dir)); // la malla crece hacia -Z
    this.beam.scale.set(2.6 * k * rand(0.85, 1.1), 2.6 * k * rand(0.85, 1.1), len);
    G.shake(0.25);
    if ((a.tick -= dt) <= 0) {
      a.tick += BEAM.tick;
      const end = from.clone().addScaledVector(dir, len);
      G.lamps.pulse(from, this.unit.paint.glow, 420, 0.16, 90);
      G.fx.flash(from, 16, this.tint(1.6), 0.12);
      if (wall) G.fx.explode(end, 0.7);
      for (const e of [...G.enemies]) {
        if (!e.alive) continue;
        // el punto del rayo más cercano a cada parte
        const s = G.spheresOf(e)
          .filter((o) => {
            const u = clamp(V.copy(o.p).sub(from).dot(dir), 0, len);
            return V.copy(from).addScaledVector(dir, u).distanceTo(o.p) < o.r + BEAM.radius;
          })
          .sort((x, y) => !!y.core - !!x.core || !!y.limb - !!x.limb)[0];
        if (!s) continue;
        const p = s.p.clone();
        G.damage(e, this.damage(a.s.damage), p, 'tecnica', s);
        G.fx.spark(p, 5, this.tint(2.4), 46, 1);
        G.fx.flash(p, 12, this.tint(1.2), 0.1);
      }
      this.recoilV += 9;
    }
    if (a.t >= a.s.time) this.act = null;
  },
};
