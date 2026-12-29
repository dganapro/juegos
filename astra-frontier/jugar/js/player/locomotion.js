// JUGADOR: Vuelo, flotación, marcha, dash, saltos y caídas.
import { clamp, damp, lerp, angDiff, smooth, save } from '../core.js';
import { V, F, R, v3 } from '../scratch.js';
import { play } from '../audio.js';

export const Locomotion = {
  // dash con invulnerabilidad: sale de golpe y se apaga. Se encadena si se repite al final del anterior
  startDodge(x, y, roll) {
    const d = this.mech.dodge,
      chain = this.dodge > 0 && this.dodge < d.time * 0.55 && this.dashN < d.chain;
    if ((this.dodge > 0 || this.dodgeCd > 0) && !chain) return;
    if (!this.spend(d.cost)) return;
    if (this.early) this.early.jump = this.early.down = 0;
    this.dashN = chain ? this.dashN + 1 : 1;
    this.dodge = d.time;
    this.cutSeen = new Set();
    this.dodgeCd = d.time + d.cooldown;
    this.dodgeV = V.copy(R).multiplyScalar(x).addScaledVector(F, y).normalize().multiplyScalar(d.speed).clone();
    this.rollS = roll;
    this.invuln = Math.max(this.invuln, d.safe);
    this.dive = false;
    this.endMelee();
    if (!this.grounded) this.vel.y = Math.max(this.vel.y * 0.3, 0);
    this.rush(this.dodgeV, d.time * 0.8);
  },
  // desplazamiento del dash; al terminar deja parte de su velocidad
  dashing(dt) {
    if (this.dodge <= 0) return;
    const d = this.mech.dodge;
    this.pos.addScaledVector(this.dodgeV, (dt * this.dodge) / d.time);
    this.game.kit.slice();
    if (this.dodge <= dt) this.vel.addScaledVector(this.dodgeV, d.carry);
  },
  // arranque del impulso: tirón de velocidad que luego baja a la de crucero
  burst(dir, speed) {
    const b = this.mech.burst;
    if (this.burstT > 0 || this.dodge > 0 || this.energy < b.cost) return;
    if (!(this.overdrive > 0)) this.spend(b.cost);
    this.burstT = b.cooldown;
    this.vel.x = dir.x * speed * b.k;
    this.vel.z = dir.z * speed * b.k;
    if (this.mode === 1) this.vel.y = dir.y * speed * b.k;
    else if (!this.grounded) {
      this.vel.y = Math.max(0, this.vel.y * 0.3);
      this.hang = b.hang;
      this.dive = this.slam = false;
    }
    this.rush(dir, 0.2);
  },
  // lo que se ve y se oye al salir disparado
  rush(dir, time) {
    const G = this.game,
      g = this.tint(1.7);
    this.rushT = Math.max(this.rushT, time);
    this.ghosts.start(time);
    G.fx.ring(this.pos, 26, g, 0.3);
    V.copy(dir).normalize();
    for (let n = 0; n < 8; n++)
      G.fx.add(3, this.pos.x, this.pos.y + (n - 4) * 0.9, this.pos.z, -V.x * 60 - n, n - 4, -V.z * 60 + n, 0.9, -1, 0.3, g, { drag: 2 });
    G.lamps.pulse(this.pos, this.unit.paint.glow, 240, 0.25, 60);
    (this.rushDir ||= v3()).copy(V);
    if (this.grounded) G.fx.skirt(this.pos.x, this.pos.y - this.foot, this.pos.z, 1, V);
    G.shake(0.3);
    play('dodge');
  },

  // media vuelta en Interceptor: medio rizo y sales mirando atrás
  turnback() {
    const T = this.mech.turnback;
    if (this.turnT > 0 || this.dodgeCd > 0 || !this.spend(T.cost)) return;
    this.turnT = T.time;
    if (this.early) this.early.jump = 0;
    this.turnS = this.yr < 0 ? -1 : 1;
    this.dodgeCd = T.time + 0.2;
    this.invuln = Math.max(this.invuln, 0.3);
    this.rush(this.vel, T.time * 0.7);
  },

  // el avión entero con la palanca: a los lados vira, arriba sube y abajo baja. Al soltarla se endereza solo.
  // Mueve la mira y el avión se adelanta a ella, así apuntado, imán y persecución funcionan igual
  steer(dt, t, look) {
    const C = this.mech.stick,
      W = this.game.world,
      ease = (v) => Math.sign(v) * Math.abs(v) ** 1.35,
      up = save.settings.planeInvert ? -1 : 1,
      slow = this.aimed && !this.boosting ? 0.8 : 1;
    if (look.x || look.y) this.lookT = C.look;
    else this.lookT = Math.max(0, (this.lookT || 0) - dt);
    this.sx = damp(this.sx, ease(t.x), 16, dt);
    this.sy = damp(this.sy, ease(t.y) * up, 16, dt);
    const x = this.sx * C.yaw * slow * dt,
      y = this.sy * C.pitch * slow * dt;
    this.yaw -= x;
    const was = this.pitch;
    if (Math.abs(this.sy) > 0.04) this.pitch = clamp(was + y, -C.max, C.max);
    else if (!this.aimed && !this.chosen && !this.lookT) this.pitch = damp(this.pitch, 0, C.level, dt);
    // cerca del suelo o del techo la palanca pierde fuerza: no se estrella quien está aprendiendo
    const reach = Math.max(60, this.vel.length()) * 1.1,
      low = this.pos.y - this.foot - Math.max(this.floorY ?? 0, W.abyss ?? -1e4),
      high = W.ceil - this.pos.y;
    const lo = -Math.asin(clamp((low - 12) / reach, -0.2, 1)), // demasiado bajo, además sube un poco
      hi = Math.asin(clamp((high - 4) / reach));
    if (this.pitch < lo) this.pitch = Math.max(this.pitch, was);
    else if (this.pitch > hi) this.pitch = Math.min(this.pitch, was);
    this.pitch = damp(this.pitch, clamp(this.pitch, lo, hi), 9, dt);
    this.climb = Math.abs(this.sy) > 0.04 ? clamp((this.pitch - was) / Math.max(dt, 1e-3), -C.pitch, C.pitch) : 0;
    // el imán afloja mientras pilotas, igual que al mover la mira
    look.x += x;
    look.y -= y;
  },

  fly(dt, i, s, sp, mv) {
    const C = this.byStick ? this.mech.stick : null;
    if (i.jumpP && (i.loop || mv.y < -0.3)) this.turnback();
    else if (i.jumpP || i.downP) this.startDodge(mv.x || (this.bank > 0 ? -1 : 1), 0, 1);
    if (this.turnT > 0) {
      const T = this.mech.turnback.time,
        u = 1 - this.turnT / T,
        n = Math.min(1, u + dt / T),
        k = (smooth(n) - smooth(u)) * Math.PI * this.turnS;
      this.yaw += k;
      this.heading += k;
      this.pit = Math.sin(n * Math.PI) * 0.85;
      this.vel.multiplyScalar(Math.exp(-2.2 * dt));
      this.turnT = Math.max(0, this.turnT - dt);
      if (!this.turnT) {
        this.pit = this.pitch;
        this.launch = Math.max(this.launch, 0.3);
      }
    }
    const tight = this.hardTurn(dt, mv);
    let v =
      this.launch > 0
        ? s.boost * 1.1
        : tight
          ? this.mech.hardTurn.speed
          : this.boosting
            ? s.boost * (C ? C.boost : 1)
            : mv.y < -0.2
              ? s.brake
              : C
                ? s.speed
                : lerp(s.speed * 0.82, s.speed, clamp(mv.y));
    v = this.pace(v, s, mv);
    this.spd = damp(this.spd ?? s.speed, v * sp, s.accel, dt);
    if (this.trans > 0 || this.launch > 0.5) this.spd = Math.max(this.spd, this.vel.length());
    // picar acelera y trepar cuesta velocidad
    this.spd += -Math.sin(this.pit) * 38 * dt;
    // giro con inercia; frenar cierra el viraje
    const hard = tight ? this.mech.hardTurn.turn : mv.y < -0.2 ? 1.75 : this.boosting ? 0.82 : 1;
    // con la palanca, el morro entra en el viraje antes que la cámara
    const a = angDiff(this.heading, this.yaw - (C ? this.sx * C.yaw * C.lead : 0)),
      b = this.pitch - this.pit + (C ? (this.climb || 0) * C.lead : 0),
      [gain, max, grip] = C ? [7, 3, 14] : [4.4, 2, 7];
    this.yr = damp(this.yr, clamp(a * gain, -max * 1.05, max * 1.05) * hard, grip, dt);
    this.pr = damp(this.pr, clamp(b * gain, -max * 0.95, max * 0.95) * hard, grip, dt);
    if (this.turnT > 0) this.yr = this.pr = 0;
    this.heading += this.yr * dt;
    this.pit = clamp(this.pit + this.pr * dt, -1.4, 1.4);
    this.g = damp(this.g, (Math.hypot(this.yr, this.pr) * this.spd) / 100, 6, dt);
    this.bank = damp(this.bank, clamp(this.yr * 0.78 - mv.x * 0.6, -1.45, 1.45), 6, dt);
    if (this.g > 1.3) this.game.shake(Math.min(0.22, (this.g - 1.3) * 0.16));
    if (this.boosting && !this.wasBoost) {
      this.game.shake(0.3);
      this.game.fx.blast.wave(this.pos, 26, this.tint(1.6), 0.4, 0.9);
      this.spd += 28;
      this.rush(this.vel, 0.22);
    }
    this.wasBoost = this.boosting;
    V.set(
      -Math.sin(this.heading) * Math.cos(this.pit),
      Math.sin(this.pit),
      -Math.cos(this.heading) * Math.cos(this.pit),
    )
      .multiplyScalar(this.spd)
      .addScaledVector(R, mv.x * (C ? C.slip : 34) * sp);
    // la masa sigue su trayectoria: el morro gira antes que el vuelo
    this.vel.lerp(V, 1 - Math.exp(-(tight ? 6 : C ? 5.5 : this.boosting ? 2.6 : 3.6) * dt));
    this.thrust = damp(this.thrust, this.boosting || this.launch > 0 ? 1.1 : 0.55, 6, dt);
  },

  hover(dt, i, s, sp, mv) {
    const v = (this.boosting ? s.boost : s.speed) * sp,
      aim = (o) => {
        o.copy(F).multiplyScalar(mv.y).addScaledVector(R, mv.x);
        if (o.lengthSq() > 1) o.normalize();
        if (mv.y > 0.1) o.y += Math.sin(this.pitch) * mv.y * 0.7;
        return o;
      };
    if (i.downP && Math.hypot(mv.x, mv.y) > 0.3) this.startDodge(mv.x, mv.y, 0);
    else if (this.boosting && this.boostP) this.burst(aim(v3()), s.boost * sp);
    aim(V); // después: el dash usa el mismo vector temporal
    V.multiplyScalar(v);
    V.y += ((i.jump ? 1 : 0) - (i.down ? 1 : 0)) * 44 * sp;
    if (this.trans > 0 && this.prev === 2) V.y += 12;
    this.vel.lerp(V, 1 - Math.exp(-(V.lengthSq() > 4 ? 3.8 : 2.1) * dt));
    this.heading += angDiff(this.heading, this.yaw) * (1 - Math.exp(-s.turn * dt));
    this.pit = damp(this.pit, clamp(-mv.y * (this.boosting ? 0.6 : 0.16), -0.7, 0.35), 7, dt);
    this.bank = damp(this.bank, -mv.x * (this.boosting ? 0.6 : 0.24), 7, dt);
    this.thrust = damp(this.thrust, this.boosting ? 1 : 0.45 + (i.jump ? 0.3 : 0), 6, dt);
  },

  walk(dt, i, s, sp, mv) {
    const A = this.mech.air,
      moving = Math.hypot(mv.x, mv.y) > 0.3;
    this.landT = Math.max(0, this.landT - dt);
    // una caída fuerte frena un instante; el dash o el impulso la cancelan
    const stiff = this.landT > 0 && !this.boosting ? 0.3 : 1;
    const v = (this.boosting ? s.boost : s.speed) * sp * (this.shielding ? 0.55 : 1) * stiff;
    if (this.boosting && this.boostP) this.burst(v3().copy(F).multiplyScalar(mv.y).addScaledVector(R, mv.x).normalize(), s.boost * sp);
    V.copy(F).multiplyScalar(mv.y).addScaledVector(R, mv.x);
    if (V.lengthSq() > 1) V.normalize();
    V.multiplyScalar(this.melee ? 0 : v);
    const k = this.grounded ? (this.boosting ? 3.4 : s.accel) : 2.4;
    this.vel.x = damp(this.vel.x, V.x, k, dt);
    this.vel.z = damp(this.vel.z, V.z, k, dt);
    this.jumping(dt, i, s, sp, mv, A);
    if (!this.grounded) this.falling(dt, i, s, A);
    else {
      this.hoverT = 0;
      this.dive = false;
    }
    if (i.downP) {
      if (!this.grounded && !moving) this.plunge(A);
      else this.startDodge(mv.x, moving ? mv.y : -1, 0);
    }
    this.heading += angDiff(this.heading, this.yaw) * (1 - Math.exp(-s.turn * dt));
    // el cuerpo se vuelca hacia donde sale disparado
    let lean = this.boosting ? -mv.y * 0.12 : 0,
      tilt = this.boosting ? -mv.x * 0.24 : 0;
    if (this.dodge > 0) {
      const d = this.mech.dodge.speed;
      lean = (-this.dodgeV.dot(F) / d) * 0.42;
      tilt = (-this.dodgeV.dot(R) / d) * 0.42;
    } else if (this.dive) lean = -0.75;
    this.pit = damp(this.pit, lean, 12, dt);
    this.bank = damp(this.bank, tilt, 10, dt);
    this.thrust = damp(this.thrust, this.boosting || this.dodge > 0 ? 0.95 : this.hoverT ? 0.8 : 0, 12, dt);
  },

  // salto desde el suelo (con margen al salir de un borde) y segundo salto en el aire
  jumping(dt, i, s, sp, mv, A) {
    this.coyote = this.grounded ? A.coyote : Math.max(0, this.coyote - dt);
    if (this.grounded) this.airJumps = 1;
    if (this.melee) return;
    if (i.jumpP && this.coyote > 0) {
      this.vel.y = s.jump * Math.sqrt(sp);
      if (this.grounded) this.pos.y += 0.7;
      this.grounded = false;
      this.coyote = this.landT = 0;
      if (this.early) this.early.jump = 0;
      this.leap = true;
      this.game.fx.skirt(this.pos.x, this.pos.y - this.foot - 0.7, this.pos.z, 0.9);
      play('dodge');
    } else if (i.jumpP && !this.grounded && this.airJumps > 0 && !this.slam && this.spend(A.cost)) {
      this.airJumps--;
      if (this.early) this.early.jump = 0;
      this.leap = true;
      this.dive = false;
      this.vel.y = A.jump * Math.sqrt(sp);
      this.vel.addScaledVector(F, mv.y * A.kick).addScaledVector(R, mv.x * A.kick);
      V.copy(this.pos);
      V.y -= this.foot * 0.8;
      this.game.fx.blast.wave(V, 18, this.tint(1.8), 0.4);
      this.game.lamps.pulse(V, this.unit.paint.glow, 260, 0.2, 50);
      this.ghosts.start(0.16);
      play('dodge');
    }
  },
  // caída con peso: sube frenando, baja más rápido y soltar el botón acorta el salto
  falling(dt, i, s, A) {
    this.hoverT = 0;
    if (this.hang > 0 || this.dodge > 0 || this.melee || this.act) {
      this.hang = Math.max(0, this.hang - dt);
      return;
    }
    const hover = i.jump && this.energy > 1 && this.vel.y < 20 && !this.slam && !this.dive;
    if (this.vel.y <= 0) this.leap = false;
    const g = this.game.world.gravity;
    this.vel.y -= s.gravity * g * (hover ? 1 : this.vel.y < 0 ? A.fall : this.leap && !i.jump ? A.cut : 1) * dt;
    if (hover) {
      this.vel.y += (s.thrust - s.gravity * (1 - g)) * dt; // el empuje neto es el mismo en todas partes
      this.energy -= 24 * dt;
      this.eDelay = this.mech.energyDelay;
      this.hoverT = 1;
    }
    if (this.slam) this.vel.y = Math.min(this.vel.y, -85);
    else if (this.dive) this.vel.y = -A.dive;
    else this.vel.y = Math.max(this.vel.y, -A.terminal * Math.sqrt(g));
  },
  // picado: baja a plomo y golpea al tocar suelo
  plunge(A) {
    if (this.dive || this.slam) return;
    this.dive = true;
    if (this.early) this.early.down = 0;
    this.vel.set(this.vel.x * 0.4, -A.dive, this.vel.z * 0.4);
    this.ghosts.start(0.3);
    this.rushT = 0.3;
    play('dodge');
  },

  land(floor) {
    const G = this.game,
      A = this.mech.air,
      h = -this.vel.y;
    this.impact = h;
    this.dip = -clamp(h / 22, 0, 4);
    V.copy(this.pos).setY(floor + 1);
    if (this.slam) {
      this.slam = false;
      const T = this.mech.transform;
      G.fx.ring(V, T.slamRadius * 2.6, [1.4, 2.6, 3], 0.5);
      G.fx.blast.wave(V, T.slamRadius * 1.2, [1.2, 2.2, 2.6], 0.6);
      G.fx.skirt(V.x, floor, V.z, 2);
      G.fx.dust(V.x, V.z, 12, 2, floor);
      G.lamps.pulse(V, this.unit.paint.glow, 700, 0.3, 110);
      G.shake(1);
      play('bigboom');
      G.splash(V, T.slamRadius, T.slamDamage * this.up.dmg, 'melee');
    } else if (this.dive) {
      this.dive = false;
      G.fx.blast.wave(V, A.diveRadius * 1.3, this.tint(1.6), 0.5);
      G.fx.skirt(V.x, floor, V.z, 1.6);
      G.fx.dust(V.x, V.z, 8, 1.6, floor);
      G.lamps.pulse(V, this.unit.paint.glow, 420, 0.22, 80);
      G.shake(0.75);
      play('land');
      play('boom');
      this.landT = 0.12;
      G.splash(V, A.diveRadius, this.damage(A.diveDamage), 'melee');
    } else if (h > 12) {
      const heavy = h > A.heavy;
      G.fx.skirt(V.x, floor, V.z, heavy ? 1.4 : 0.8);
      if (heavy) {
        G.fx.ring(V, 24, [0.6, 0.75, 0.85], 0.35);
        this.landT = 0.18;
      }
      play('land');
      G.shake(clamp(h / 80));
    }
  },
};
