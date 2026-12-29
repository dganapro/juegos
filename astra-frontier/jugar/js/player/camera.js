// JUGADOR: Cámara de seguimiento y de cabina.
import { clamp, damp, save } from '../core.js';
import { V, W, D, R, UP, v3 } from '../scratch.js';

export const Camera = {
  camera(dt, shake) {
    const cam = this.game.view.cam,
      s = this.spec.cam,
      k = 1 - Math.exp(-5 * dt);
    this.forward(D);
    this.zoom = this.in?.alt && this.mode === 2;
    const C = this.byStick ? this.mech.stick : null;
    this.cam.dist += ((C ? C.dist : s.dist) * (this.zoom ? 0.62 : this.melee ? 0.88 : 1) - this.cam.dist) * k;
    this.cam.up += (s.up - this.cam.up) * k;
    this.cam.side += (s.side - this.cam.side) * k;
    this.fov = damp(
      this.fov,
      (this.zoom ? 46 : s.fov) + clamp(this.vel.length() / 150) * 15 + (this.launch > 0 || this.rushT > 0 ? 14 : 0) - (this.focus || 0) * 9 - (this.mode === 0 ? this.hunt * 7 : 0) + (this.tightK || 0) * 6 + (C && this.boosting ? 8 : 0),
      5,
      dt,
    );
    // al transformar, la cámara se acerca y centra la unidad, sin mover la mira
    const morph = this.trans > 0 && !save.settings.calm ? Math.sin(this.tk * Math.PI) : 0;
    this.morph = damp(this.morph || 0, morph, 14, dt);
    const fp = this.fp && this.alive;
    this.root.visible = this.alive && !fp && !(this.using('velo') && !save.settings.calm && ((performance.now() / 45) | 0) % 3 === 0);
    this.cockpit.visible = fp;
    if (fp) {
      V.set(0, this.mode === 0 ? 1.5 : 2.2, this.mode === 0 ? -3 : -0.8)
        .applyAxisAngle(UP, this.heading)
        .add(this.pos);
      this.camPos.copy(V);
      cam.position.copy(V);
    } else {
      // retardo suave: la unidad se adelanta al acelerar y se desplaza en los giros
      R.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      // es un muelle: al frenar en seco la cámara se pasa un poco y vuelve, como si tuviera masa
      this.lag ||= v3();
      this.lagV ||= v3();
      V.copy(this.vel).multiplyScalar(this.mode === 0 ? -0.062 : -0.055);
      if (this.dodge > 0) V.addScaledVector(this.dodgeV, (-0.04 * this.dodge) / this.mech.dodge.time);
      V.clampLength(0, 9);
      // el avión se va hacia el lado del viraje y la cámara lo alcanza después
      if (C) V.addScaledVector(R, -this.sx * 4.2).addScaledVector(UP, -this.sy * 1.8);
      const st = Math.min(dt, 0.05);
      this.lagV.addScaledVector(V.sub(this.lag), 46 * st).multiplyScalar(Math.exp(-8.5 * st));
      this.lag.addScaledVector(this.lagV, st);
      W.copy(this.pos);
      W.y += this.cam.up * (1 - this.morph * 0.4) * (1 - Math.abs(this.pitch) * 0.25);
      // junto a un muro el hombro se recoge: la cámara nunca parte de dentro de un edificio
      const want = this.cam.side * (1 - this.morph),
        wall = want > 0.1 && this.game.world.ray(W, R, want + 2.5);
      const side = wall?.box ? Math.max(0, wall.t - 2.5) : want;
      this.shoulder = damp(this.shoulder ?? side, side, side < this.shoulder ? 18 : 5, dt);
      W.addScaledVector(R, this.shoulder);
      V.copy(D).multiplyScalar(-1);
      const h = this.game.world.ray(W, V, this.cam.dist + 2);
      let d = this.cam.dist;
      if (h && h.box) d = Math.min(d, Math.max(5, h.t - 1.5));
      this.camD = d < this.camD ? damp(this.camD, d, 20, dt) : damp(this.camD, d, 4, dt);
      cam.position.copy(W).addScaledVector(V, this.camD * (1 - this.morph * 0.24)).add(this.lag);
      // sin sitio detrás, sube para que la unidad no tape la vista
      cam.position.y += Math.max(0, 13 - this.camD) * 0.55;
      cam.position.y = Math.max(1.6, cam.position.y);
      // de pie en una cubierta o azotea, la cámara no baja de su nivel
      for (const b of this.game.world.boxes)
        if (
          b.alive &&
          this.pos.y - this.foot > b.h - 3 &&
          cam.position.y < b.h + 1.6 &&
          Math.abs(cam.position.x - b.x) < b.hw + 1 &&
          Math.abs(cam.position.z - b.z) < b.hd + 1 &&
          Math.abs(this.pos.x - b.x) < b.hw + 4 &&
          Math.abs(this.pos.z - b.z) < b.hd + 4
        )
          cam.position.y = b.h + 1.6;
      this.camPos.copy(cam.position);
    }
    // golpe de suspensión al aterrizar
    this.dip = damp(this.dip, 0, 7, dt);
    if (!fp) cam.position.y = Math.max(1.6, cam.position.y + this.dip * save.settings.shake);
    // sacudida continua, no a saltos: se nota la masa y no marea
    const n = shake * save.settings.shake,
      T = (this.camT = (this.camT || 0) + dt),
      wob = (a, b, p) => (Math.sin(T * a + p) * 0.6 + Math.sin(T * b + p * 2.3) * 0.4) * n,
      P = (this.punch ||= { x: 0, y: 0, z: 0 }),
      hit = save.settings.shake * (save.settings.calm ? 0.3 : 1);
    for (const a in P) P[a] = damp(P[a], 0, 9, dt);
    this.focus = damp(this.focus || 0, 0, 6, dt);
    // inclinación al moverse de lado en Asalto y Titán
    this.roll = damp(this.roll || 0, this.mode === 0 ? 0 : clamp(this.vel.dot(R.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw))) / 60, -1, 1) * -0.035, 5, dt);
    const rush = this.rushT > 0 || this.launch > 0 ? 0.14 : this.boosting ? 0.04 : 0;
    this.smear = damp(this.smear || 0, fp ? rush * 0.4 : rush, this.smear < rush ? 22 : 6, dt);
    this.game.view.blur = this.smear * save.settings.shake;
    cam.rotation.set(
      this.pitch + wob(41, 67, 0) * 0.02 + P.x * hit,
      this.yaw + wob(37, 59, 1.7) * 0.02 + P.y * hit,
      (fp ? this.bank * 0.75 : this.bank * (this.mode === 0 ? (C ? 0.32 : 0.24) + (this.tightK || 0) * 0.2 : 0.12) * save.settings.shake) +
        wob(33, 71, 4.1) * 0.02 +
        (this.roll + P.z) * hit,
      'YXZ',
    );
    if (Math.abs(cam.fov - this.fov) > 0.02) {
      cam.fov = this.fov;
      cam.updateProjectionMatrix();
    }
    cam.updateMatrixWorld();
    // el desenfoque deja nítida la unidad y arrastra lo que la rodea
    V.copy(this.pos).project(cam);
    this.game.view.focus.set(clamp(0.5 + V.x * 0.35, 0.2, 0.8), clamp(0.5 + V.y * 0.35, 0.2, 0.8));
  },
};
