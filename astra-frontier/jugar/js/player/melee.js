// JUGADOR: Combos de espada. Cadena en tierra, elevación, cadena en el aire, corte de embestida y remate a quemarropa.
import { WEAPONS } from '../data.js';
import { angDiff, rand } from '../core.js';
import { D, UP, V, W } from '../scratch.js';
import { play } from '../audio.js';
import { calm } from '../blast.js';

const HIT = 0.4; // fracción del golpe en la que corta

export const Melee = {
  swing(dt, i) {
    const m = this.mech.melee;
    this.comboT = Math.max(0, (this.comboT || 0) - dt);
    this.want = i.melee ? 0.3 : Math.max(0, (this.want || 0) - dt);
    this.wantUp = i.jumpP ? 0.25 : Math.max(0, (this.wantUp || 0) - dt);
    const alt = i.alt && !this.altWas;
    this.altWas = !!i.alt;
    let a = this.melee;
    if (a?.hit) {
      if (alt) {
        this.pointBlank(m.blast);
        a = null;
      } else if (this.wantUp > 0 && this.grounded) this.strike('up');
      else if (this.want > 0 && a.t > m.link) this.strike(this.nextMove());
    } else if (!a && this.mode === 2 && this.want > 0 && this.trans <= 0 && !this.act) this.strike(this.nextMove());
    a = this.melee;
    if (a) this.cut(dt, a);
    const s = this.slashM;
    if (s.material.opacity > 0) {
      s.material.opacity = Math.max(0, s.material.opacity - dt * 4.5);
      s.rotateZ(-dt * 7);
      s.scale.multiplyScalar(1 + dt * 1.4);
    }
    s.visible = s.material.opacity > 0;
    s.material.uniforms.o.value = s.material.opacity;
  },

  // qué golpe toca: sigue la cadena, o la abre según vengas de un dash, del aire o del suelo
  nextMove() {
    const M = this.mech.melee.moves,
      last = this.melee || this.comboT > 0 ? this.lastMove : null,
      rush = this.dodge > 0 || this.burstT > 0 || this.boosting;
    if (this.grounded && rush && last !== 'rush') return 'rush';
    const id = last && M[last].next;
    return id && !!M[id].air === !this.grounded ? id : this.grounded ? 'l1' : 'a1';
  },

  strike(id) {
    const G = this.game,
      m = this.mech.melee,
      k = m.moves[id];
    let b = null,
      bd = k.lunge || m.lunge;
    this.forward(W);
    for (const t of G.targets()) {
      const d = t.p.distanceTo(this.pos) - t.r;
      V.copy(t.p).sub(this.pos).normalize();
      if (d < bd && V.dot(W) > 0.35) {
        bd = d;
        b = t;
      }
    }
    this.want = this.wantUp = 0;
    if (this.early) this.early.jump = 0;
    this.melee = { id, m: k, i: k.clip - 1, t: 0, hit: false, b };
    this.lastMove = id;
    this.slam = this.dive = false;
    if (k.lunge) this.ghosts.start(0.2);
    if (b) G.emit('golpe', id);
    play('slash');
  },
  // corta el golpe en curso sin perder la cadena
  endMelee() {
    if (!this.melee) return;
    this.melee = null;
    this.comboT = 0.7;
  },

  cut(dt, a) {
    const G = this.game,
      k = a.m;
    a.t += dt / k.time;
    if (a.b && a.t < HIT && a.b.e.alive) {
      V.copy(a.b.p).sub(this.pos);
      const d = V.length() - a.b.r;
      this.heading = this.yaw = this.yaw + angDiff(this.yaw, Math.atan2(-V.x, -V.z)) * (1 - Math.exp(-14 * dt));
      if (d > 6) {
        V.normalize().multiplyScalar(Math.min(d * 7, k.lunge ? 210 : 150));
        if (this.grounded && V.y > 0 && a.b.p.y < 20) V.y = 0;
        this.vel.copy(V);
      } else this.vel.multiplyScalar(0.7);
    } else if (!(k.rise && a.hit)) this.vel.multiplyScalar(0.9);
    if (!a.hit && a.t > HIT) {
      a.hit = true;
      this.forward(W);
      V.copy(this.pos).addScaledVector(W, 6);
      this.arc(k, W);
      G.clash.move = k;
      const n = G.splash(V, this.mech.melee.range, this.damage(k.damage) * this.up.melee, 'melee', true);
      G.clash.move = null;
      if (this.using('filo')) this.edge(this.forward(W));
      if (k.rise) {
        // sube con el enemigo para seguir el combo en el aire
        this.vel.set(this.vel.x * 0.3, k.rise, this.vel.z * 0.3);
        this.pos.y += 0.8;
        this.grounded = false;
        this.airJumps = 1;
      }
      if (n) {
        G.freeze = Math.max(G.freeze, k.stop);
        G.shake(k.big ? 0.8 : 0.4);
        // la cámara acompaña el corte, y en los golpes fuertes se cierra sobre el enemigo
        const p = (this.punch ||= { x: 0, y: 0, z: 0 }),
          f = k.big ? 0.05 : 0.026,
          cross = k.turn[0] ? (k.clip === 1 ? 1 : -1) : 0;
        p.y += cross * f;
        p.z += cross * f * 1.4;
        p.x += (cross ? 0.2 : k.rise ? 1 : -1) * f;
        this.focus = Math.max(this.focus || 0, k.big ? 1 : 0.4);
        this.forward(W);
        V.copy(this.pos).addScaledVector(W, 9);
        if (!calm()) G.fx.star(V, k.big ? 11 : 6, [2.8, 2.9, 3], 0.1);
        G.lamps.pulse(V, this.unit.paint.glow, k.big ? 420 : 220, 0.16, 70);
        if (k.big) G.fx.blast.wave(V, 26, [1.4, 2.2, 2.6], 0.4, 0.8);
        // esquirlas al rojo en la dirección del tajo y humo del metal cortado
        const sx = Math.cos(this.yaw) * -cross,
          sz = -Math.sin(this.yaw) * -cross;
        for (let i = 0; i < (k.big ? 16 : 9); i++)
          G.fx.add(3, V.x, V.y, V.z, sx * 70 + W.x * 26 + rand(-22, 22), (k.rise ? 60 : cross ? 12 : -30) + rand(-18, 22), sz * 70 + W.z * 26 + rand(-22, 22), rand(0.5, 1.1), -0.8, rand(0.2, 0.45), [3, 1.9, 0.7], { drag: 2.4, grav: 40 });
        for (let i = 0; i < (k.big ? 5 : 2); i++)
          G.fx.add(1, V.x, V.y, V.z, sx * 14 + rand(-6, 6), rand(1, 7), sz * 14 + rand(-6, 6), rand(1.2, 2.2), 5, rand(0.5, 0.9), [0.5, 0.46, 0.46], { to: [0.25, 0.23, 0.25], drag: 2 });
      }
      for (const b of G.shots.list)
        if (b.on && b.foe && b.pos.distanceTo(this.pos) < 17) {
          G.fx.spark(b.pos, 3, [2, 2.4, 2.6], 20, 0.6);
          G.shots.kill(b);
        }
    }
    if (a.t >= 1) this.endMelee();
  },
  // estela del filo, en el plano de cada golpe
  arc(k, dir) {
    const s = this.slashM;
    s.position.copy(this.pos).addScaledVector(dir, 1);
    s.rotation.set(0, this.yaw, 0, 'YXZ');
    s.rotateX(k.turn[0]);
    if (!k.turn[0]) s.rotateY(Math.PI / 2);
    s.rotateZ(k.turn[1] + 0.5);
    s.scale.setScalar(k.big ? 1.25 : 1);
    s.material.opacity = 1;
  },

  // remate a quemarropa: rompe guardias y te separa del enemigo
  pointBlank(b) {
    const G = this.game,
      c = this.spec.secondary,
      heavy = !WEAPONS[c].maxLock;
    if (heavy) {
      if (this.ammo[c] <= 0) return;
      this.ammo[c]--;
      this.regenT[c] = 0;
    }
    this.endMelee();
    this.aimT = 0.8;
    this.cool.s = b.cool;
    this.forward(W);
    V.copy(this.pos).addScaledVector(W, 11);
    G.fx.explode(V, 1.7);
    G.lamps.pulse(V, 0xffb060, 700, 0.22, 110);
    G.clash.move = b;
    if (G.splash(V, b.radius, this.damage(b.damage) * this.up.melee, 'blast', true)) G.freeze = Math.max(G.freeze, 0.08);
    G.clash.move = null;
    G.shake(0.9);
    this.kick = 1;
    this.recoilV += 50;
    this.vel.addScaledVector(this.forward(W), -b.recoil);
    play('canon');
  },

  // Ronin: cada corte lanza tres hojas en abanico
  edge(dir) {
    const G = this.game;
    for (const k of [-0.13, 0, 0.13]) {
      D.copy(dir).applyAxisAngle(UP, k);
      G.shots.fire({
        pos: V.copy(this.pos).addScaledVector(D, 8),
        vel: D.multiplyScalar(260),
        damage: this.damage(95),
        size: 4.5,
        color: 0xff5268,
        splash: 9,
        src: 'filo',
        life: 1.3,
      });
    }
    play('nova');
  },
};
