// ENEMIGOS: IA por estados y ataque por fichas.
import * as THREE from 'three';
import { ENEMIES, SHIELD } from '../data.js';
import { clamp, damp, lerp, rand, pick, angDiff } from '../core.js';
import { V, W, D, v3 } from '../scratch.js';
import { play } from '../audio.js';
import { assemble } from '../gfx.js';
import { armor, hurt } from '../armor.js';
import { geo, MODEL } from './models.js';

let uid = 0;
export const nextId = () => ++uid;
export class Enemy {
  constructor(game, type, pos) {
    const d = (this.d = ENEMIES[type]);
    Object.assign(this, {
      game,
      type,
      id: nextId(),
      hp: d.hp * game.diff.hp,
      radius: d.radius,
      alive: true,
      state: 'APPROACH',
      t: rand(1),
      cd: rand(1.2, d.shot?.cd || 3),
      mcd: rand(3, 6),
      burst: 0,
      side: pick([1, -1]),
      yaw: 0,
      flash: 0,
      phase: rand(6),
      stun: 0,
      broken: 0,
      guard: d.guard * game.diff.hp || 0,
      guardMax: d.guard * game.diff.hp || 0,
      lift: 0,
      lv: 0,
      drop: 0,
    });
    this.max = this.hp;
    this.g = new THREE.Group();
    this.mat = armor({ panel: 0.4, emissive: 0xffffff, emissiveIntensity: 0 });
    assemble(geo(type, MODEL[type].body), this.mat, this.g);
    this.body = this.g;
    this.pos = this.g.position.copy(pos);
    this.vel = v3();
    this.legs = [];
    if (MODEL[type].leg) {
      const L = geo(type + 'L', MODEL[type].leg);
      for (let i = 0; i < 4; i++) {
        const h = new THREE.Group(),
          a = Math.PI / 4 + (i * Math.PI) / 2;
        assemble(L, this.mat, h);
        h.rotation.y = a;
        h.position.set(Math.sin(a) * 1.8, 0, Math.cos(a) * 1.8);
        this.g.add(h);
        this.legs.push(h);
      }
    }
    if (d.shield) {
      this.plate = new THREE.Group();
      assemble(geo(type + 'E', MODEL[type].plate), this.mat, this.plate);
      this.plate.position.z = -SHIELD.ahead;
      this.g.add(this.plate);
    }
    this.alt = d.fly ? rand(...d.alt) : 6.5;
    this.slot = rand(6.28);
    game.scene.add(this.g);
  }
  center(o) {
    return o.copy(this.pos);
  }
  // ---------- escudo frontal ----------
  // ¿el golpe viene de donde cubre la placa? Desde arriba o por detrás, no
  blocks(from) {
    if (!this.d.shield || this.broken > 0) return false;
    const x = from.x - this.pos.x,
      z = from.z - this.pos.z,
      f = Math.hypot(x, z);
    if (from.y - this.pos.y > f * SHIELD.over + 6) return false;
    if (f < 5.5) return false; // encima o pegado al cuerpo: ya se pasó la placa
    return (-Math.sin(this.yaw) * x - Math.cos(this.yaw) * z) / f > SHIELD.arc;
  }
  // distancia a la que un disparo choca con la placa, o -1. Cubre también a quien va detrás
  wall(o, d, max) {
    if (!this.d.shield || this.broken > 0) return -1;
    const nx = -Math.sin(this.yaw),
      nz = -Math.cos(this.yaw),
      k = d.x * nx + d.z * nz;
    if (k > -0.05) return -1; // sale o va de lado
    const u = ((this.pos.x + nx * SHIELD.ahead - o.x) * nx + (this.pos.z + nz * SHIELD.ahead - o.z) * nz) / k;
    if (u < 0 || u > max) return -1;
    const x = o.x + d.x * u - this.pos.x,
      y = o.y + d.y * u - this.pos.y,
      z = o.z + d.z * u - this.pos.z;
    return Math.abs(x * nz - z * nx) < SHIELD.half && y > -7 && y < SHIELD.top ? u : -1;
  }
  clang(at) {
    this.game.fx.spark(at, 4, [1, 2.2, 3], 30, 0.8);
    if (this.t - (this.clangT ?? -9) < 0.25 && this.t >= this.clangT) return;
    this.clangT = this.t;
    this.game.fx.ring(at, 12, [0.8, 1.8, 2.4], 0.25);
    play('shield', this.pos);
  }
  // un golpe lo lanza hacia arriba, o contra el suelo si es negativo
  toss(v) {
    if (this.d.fly) {
      this.vel.y = v;
      if (v < 0) this.drop = 0.7;
    } else {
      this.lv = v;
      this.lift = Math.max(this.lift, 0.1);
    }
  }
  target() {
    const G = this.game;
    if (this.d.target === 'reactor') {
      const p = G.player;
      if (p.alive && p.pos.distanceTo(this.pos) < 62) return p.pos;
      let b = null,
        m = 1e9;
      for (const r of G.world.reactors)
        if (r.alive) {
          const q = r.pos.distanceTo(this.pos);
          if (q < m) {
            m = q;
            b = r;
          }
        }
      if (b) return b.pos;
    }
    return G.player.pos;
  }
  update(dt) {
    const G = this.game,
      d = this.d,
      P = this.pos;
    this.t += dt;
    this.flash = Math.max(0, this.flash - dt * 7);
    this.mat.emissiveIntensity = this.flash * 0.8;
    this.mat.emissive.setRGB(1, 0.85, 0.7);
    if (this.stun > 0) {
      this.stun -= dt;
      if (Math.random() < 0.3) G.fx.spark(P, 1, [1, 2, 2.6], 14, 0.6);
    }
    if (this.plate) {
      // guardia rota: la placa cae a un lado y deja el cuerpo al aire
      const o = this.broken > 0 ? 1 : 0;
      this.plate.rotation.y = damp(this.plate.rotation.y, o * 1.3, 12, dt);
      this.plate.position.x = damp(this.plate.position.x, o * 6, 12, dt);
      this.plate.position.y = damp(this.plate.position.y, o * -3, 12, dt);
    }
    const T = this.target(),
      aura = G.aura,
      sp = d.speed * (aura > 1 ? 1.12 : 1) * (this.stun > 0 ? 0.15 : 1);
    D.subVectors(T, P);
    const dist = D.length(),
      flat = Math.hypot(D.x, D.z),
      goal = Math.atan2(-D.x, -D.z);
    // estados
    if (this.state === 'APPROACH' && dist < d.far) {
      this.state = 'ATTACK';
      this.t = 0;
    } else if (this.state === 'ATTACK') {
      if (dist > d.far * 1.3) this.state = 'APPROACH';
      else if (d.pass ? dist < d.near : dist < d.near * 0.55) {
        this.state = 'RETREAT';
        this.t = 0;
        this.slot = rand(6.28);
      }
    } else if (this.state === 'RETREAT' && this.t > (d.pass ? 2.3 : 1.6)) {
      this.state = 'APPROACH';
      this.side *= -1;
    } else if (this.state === 'EVADE' && this.t > 0.45) this.state = 'ATTACK';
    // movimiento
    const escort = this.form?.on && this.form.lead !== this && this.stun <= 0;
    let want = W.set(0, 0, 0);
    if (escort) this.form.steer(this, want, dt);
    else if (d.pass) {
      const y = this.state === 'RETREAT' ? this.slot : goal,
        py = this.state === 'RETREAT' ? 0.16 : clamp(Math.atan2(T.y + 2 - P.y, flat), -0.6, 0.6);
      const o = this.yaw;
      this.yaw += clamp(angDiff(this.yaw, y), -1.9 * dt, 1.9 * dt);
      this.pit = damp(this.pit || 0, P.y < 16 ? 0.4 : py, 2.5, dt);
      want
        .set(-Math.sin(this.yaw) * Math.cos(this.pit), Math.sin(this.pit), -Math.cos(this.yaw) * Math.cos(this.pit))
        .multiplyScalar(sp);
      this.g.rotation.set(
        this.pit,
        this.yaw,
        damp(this.g.rotation.z, clamp((angDiff(o, this.yaw) / Math.max(dt, 0.001)) * 0.55, -1.2, 1.2), 5, dt),
        'YXZ',
      );
    } else {
      const f = D.clone().setY(0).normalize(),
        side = v3(-f.z, 0, f.x).multiplyScalar(this.side),
        k = this.state === 'APPROACH' ? 1 : this.state === 'RETREAT' ? -1 : clamp((flat - d.near) / 60, -0.5, 0.8);
      want
        .copy(f)
        .multiplyScalar(k)
        .addScaledVector(side, this.state === 'ATTACK' ? 0.65 : 0.2);
      if (this.state === 'EVADE') want.copy(side).multiplyScalar(3.4);
      if (want.lengthSq() > 1 && this.state !== 'EVADE') want.normalize();
      want.multiplyScalar(sp);
      const turn = d.turn || 2.6;
      this.yaw += clamp(angDiff(this.yaw, goal), -turn * dt, turn * dt);
      if (d.fly) {
        const ty = clamp(
          (d.target === 'player' ? T.y : 0) * 0.6 + this.alt + Math.sin(this.t * 1.1 + this.id) * 4,
          9,
          G.world.ceil - 60,
        );
        want.y = clamp((ty - P.y) * 1.2, -sp, sp);
        this.g.rotation.set(
          damp(this.g.rotation.x, clamp(-this.vel.length() * 0.006, -0.4, 0), 4, dt),
          this.yaw,
          damp(this.g.rotation.z, -this.side * (this.state === 'EVADE' ? 0.7 : 0.18), 5, dt),
          'YXZ',
        );
      } else this.g.rotation.y = this.yaw;
    }
    this.vel.lerp(want, 1 - Math.exp(-(this.state === 'EVADE' ? 9 : 2.6) * dt));
    P.addScaledVector(this.vel, dt);
    for (const o of G.enemies)
      if (o !== this && o.alive) {
        V.subVectors(P, o.pos);
        const l = V.length(),
          m = this.radius + o.radius + 3;
        if (l < m && l > 0.01) P.addScaledVector(V, ((m - l) / l) * dt * 3);
      }
    const c = {};
    G.world.collide(P, this.radius * 0.8, d.fly ? this.radius : 6.5, c);
    if (c.hit) {
      if (d.fly) ((this.vel.y = 30), (P.y += 26 * dt));
      else
        ((this.side *= Math.random() < 0.02 ? -1 : 1),
          P.addScaledVector(V.set(-Math.cos(this.yaw), 0, Math.sin(this.yaw)).multiplyScalar(this.side), sp * dt));
    }
    if (this.lift > 0) {
      this.lv -= 62 * G.world.gravity * dt;
      this.lift = Math.max(0, this.lift + this.lv * dt);
      if (!this.lift && this.lv < -40) this.drop = 0.01;
    }
    this.drop = Math.max(0, this.drop - dt);
    if (this.drop > 0 && (d.fly ? c.hit || P.y < 9 : !this.lift)) {
      this.drop = 0;
      G.clash.crash(this);
      if (!this.alive) return;
    }
    if (!d.fly) {
      P.y = this.lift + 6.5 + Math.sin(this.t * 5) * 0.15;
      this.legs.forEach((l, i) => {
        const s = Math.sin(this.t * (3 + sp * 0.25) + i * Math.PI * (i % 2 ? 1 : 0.5)) * clamp(this.vel.length() / 5);
        l.rotation.x = -Math.max(0, s) * 0.22;
        l.rotation.y = Math.PI / 4 + (i * Math.PI) / 2 + s * 0.16;
      });
    } else P.y = clamp(P.y, 7 + (G.world.abyss || 0), G.world.ceil - 15);
    if (this.stun > 0 && this.tok) (G.tokens--, (this.tok = false), (this.burst = 0));
    // ataque: limitado por fichas para que no disparen todos a la vez
    if (this.stun > 0 || (!G.player.alive && d.target === 'player')) return;
    // con el Velo o dentro de una nube pierden al jugador; siguen atacando los reactores
    if (T === G.player.pos && G.player.unseen()) {
      if (this.tok) (G.tokens--, (this.tok = false), (this.burst = 0));
      return;
    }
    const rate = dt * aura;
    if (this.burst > 0) {
      this.gap -= dt;
      if (this.gap <= 0) {
        this.gap = d.shot.gap;
        this.burst--;
        this.shoot(T);
        if (!this.burst && this.tok) (G.tokens--, (this.tok = false));
      }
    } else if (
      d.shot &&
      !escort &&
      (this.cd -= rate) <= 0 &&
      dist < d.far * 1.15 &&
      this.state !== 'RETREAT' &&
      (!d.pass || Math.abs(angDiff(this.yaw, goal)) < 0.35)
    ) {
      if (G.tokens < G.tokenCap) {
        G.tokens++;
        this.tok = true;
        this.burst = d.shot.burst;
        this.gap = 0.25;
        this.cd = d.shot.cd * rand(0.8, 1.3);
        G.fx.flash(P, 9, [2.6, 0.4, 0.6], 0.25);
        if (this.form?.on) this.form.volley();
      } else this.cd = 0.4;
    }
    if (d.missiles && (this.mcd -= rate) <= 0 && dist < d.far * 1.4) {
      this.mcd = d.missiles.cd * rand(0.85, 1.2);
      G.foeMissiles(P, d.missiles.count, d.missiles.damage);
    }
    if (d.mortar && (this.mcd -= rate) <= 0 && dist < d.far * 1.4) {
      this.mcd = d.mortar.cd * rand(0.85, 1.2);
      for (let i = 0; i < d.mortar.count; i++)
        G.later(
          i * 0.35,
          () =>
            this.alive &&
            G.mortar(
              V.copy(P)
                .setY(P.y + 9)
                .clone(),
              T,
              d.mortar,
            ),
        );
    }
  }
  shoot(T) {
    const G = this.game,
      s = this.d.shot,
      L = T === G.player.pos ? G.player.vel : null,
      o = this.pos,
      t = o.distanceTo(T) / s.speed;
    D.copy(T);
    if (L) D.addScaledVector(L, t * 0.75);
    D.sub(o).normalize();
    D.x += rand(-0.03, 0.03);
    D.y += rand(-0.025, 0.025);
    D.z += rand(-0.03, 0.03);
    V.copy(o).addScaledVector(D, this.radius + 1);
    G.shots.fire({
      pos: V,
      vel: D.multiplyScalar(s.speed),
      foe: true,
      damage: s.damage,
      kind: 'orb',
      size: 1,
      color: 0xff3a5c,
      life: 4,
    });
    G.fx.flash(V, 5, [2.6, 0.5, 0.7], 0.08);
    play('enemy', this.pos);
  }
  hit(dmg, at, src) {
    if (!this.alive) return 0;
    this.hp -= dmg;
    // el impacto empuja
    if (src !== 'melee' && src !== 'blast' && src !== 'aliado')
      this.vel.addScaledVector(
        V.subVectors(this.pos, this.game.player.pos).normalize(),
        Math.min(34, (dmg * 0.9) / this.radius),
      );
    this.flash = 1;
    hurt(this.mat, clamp(1 - this.hp / this.max));
    if (src === 'melee' || src === 'blast') this.game.clash.stagger(this);
    if (this.d.evade && this.state === 'ATTACK' && Math.random() < 0.22) {
      this.state = 'EVADE';
      this.t = 0;
      this.side *= -1;
    }
    if (this.hp <= 0) this.die(src);
    return dmg;
  }
  die(src) {
    this.alive = false;
    if (this.tok) this.game.tokens--;
    const s = this.radius / 3;
    this.game.fx.explode(this.pos, Math.min(3.4, 0.8 + s * 0.7));
    if (s > 1.7)
      this.game.later(0.18, () => this.game.fx.explode(this.pos.clone().add(v3(rand(-4, 4), 3, rand(-4, 4))), s));
    play(s > 1.7 ? 'bigboom' : 'boom', this.pos);
    this.game.killed(this, src);
    this.form?.lost(this, src);
    this.remove();
  }
  remove() {
    this.game.scene.remove(this.g);
    this.mat.dispose();
  }
}
