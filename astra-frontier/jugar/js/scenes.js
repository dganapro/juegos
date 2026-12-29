// ESCENAS ENTRE PILOTOS: el escuadrón vuela en formación, la cámara busca a quien habla y sus caras entran en paneles.
// La unidad vuelve después al punto exacto donde estaba: una escena nunca cambia el combate.
import * as THREE from 'three';
import { clamp, lerp, smooth, save } from './core.js';
import { unitOf } from './data.js';
import { script } from './story.js';
import { play } from './audio.js';

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const Q = v3(),
  L = v3(),
  F = v3(),
  S = v3();
const RADIUS = 210; // vuelan en círculo sobre la zona de combate
const SPEED = 58;
const GAP = { x: 17, y: 1.5, z: 9 }; // puesto de los compañeros: al costado, arriba y detrás
const FIRST = 0.9; // plano general antes de la primera línea
const reading = (text) => 1.5 + text.length * 0.047;

// null si esa misión no tiene escena en ese momento o están apagadas
export function pilotScene(game, moment, done) {
  if (!save.settings.scenes) return null;
  const P = game.player,
    lines = script(game.mission.id, moment, P.unit.pilot, game.allies.map((a) => a.d.id));
  if (!lines) return null;
  if (!P.alive) P.spawn(game.world.start, 0);
  const keep = { pos: P.pos.clone(), vel: P.vel.clone(), camPos: P.camPos.clone() };
  for (const k of ['yaw', 'pitch', 'pit', 'heading', 'bank', 'mode', 'fp', 'thrust', 'grounded', 'invuln']) keep[k] = P[k];
  const wing = game.allies.map((a) => ({ pos: a.pos.clone(), vel: a.vel.clone(), yaw: a.yaw, pitch: a.pitch, bank: a.bank, mode: a.mode }));
  const jet = (m) => (m.setMode(0, 0), (m.k = 1));
  // cada unidad de la escena: quién la pilota, su puesto y la maniobra que está haciendo
  const crew = [
    { id: P.unit.pilot, unit: P.unit, pos: P.pos, x: 0, y: 0, z: 0 },
    ...game.allies.map((a) => ({ id: a.d.id, unit: unitOf(a.d.unit), ally: a, pos: a.pos, x: a.d.side * GAP.x, y: GAP.y, z: GAP.z })),
  ];
  for (const c of crew) Object.assign(c, { move: null, u: 0, roll: 0, out: 0 });
  P.mode = P.prev = 0;
  P.tk = 1;
  P.fp = false;
  P.invuln = 99;
  P.grounded = false;
  P.pitch = P.pit = 0;
  P.locks = [];
  P.dodge = 0;
  jet(P.model);
  for (const a of game.allies) {
    a.mode = 0;
    a.k = 1;
    a.burst = 0;
    jet(a.model);
  }
  game.shots.clear();
  game.marks = [];
  game.talk = [];
  game.talkT = 0;
  game.ui.say(null);
  const height = clamp((game.world.abyss ? 150 : 118), 40, game.world.ceil - 40),
    a0 = Math.atan2(P.pos.z, P.pos.x);

  let i = -1,
    from = 0, // cuándo empezó la línea actual
    next = FIRST;
  const at = v3();

  // coloca a los tres sobre el círculo, inclinados hacia dentro
  function fly(t, dt) {
    const w = SPEED / RADIUS,
      a = a0 - w * t,
      yaw = Math.atan2(-Math.sin(a), Math.cos(a)); // rumbo tangente al círculo
    at.set(Math.cos(a) * RADIUS, height + Math.sin(t * 0.5) * 2, Math.sin(a) * RADIUS);
    F.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    S.set(Math.cos(yaw), 0, -Math.sin(yaw));
    for (const [n, c] of crew.entries()) {
      if (c.move) {
        c.u += dt / (c.move === 'tonel' ? 1 : 1.3);
        const u = clamp(c.u);
        if (c.move === 'tonel') c.roll = smooth(u) * Math.PI * 2;
        else if (c.move === 'alas') c.roll = Math.sin(u * Math.PI * 4) * 0.55 * (1 - u);
        else c.out = Math.max(0, c.u - 0.35) ** 2;
        if (u >= 1 && c.move !== 'abanico') ((c.move = null), (c.roll = 0));
      }
      const side = Math.sign(c.x),
        rise = c.out * (side ? 16 : 34),
        bob = Math.sin(t * 1.3 + n * 2.1) * 0.7;
      c.pos
        .copy(at)
        .addScaledVector(S, c.x + side * c.out * 24)
        .addScaledVector(F, -c.z + c.out * 22);
      c.pos.y += c.y + bob + rise;
      const bank = 0.12 + Math.sin(t * 0.9 + n * 1.7) * 0.07 - side * clamp(c.out) * 1.1 + c.roll;
      if (c.ally) {
        const A = c.ally;
        A.vel.copy(F).multiplyScalar(SPEED);
        A.yaw = yaw;
        A.pitch = clamp(c.out) * 0.3;
        A.bank = bank;
        A.root.rotation.set(A.pitch, yaw, bank);
        A.model.update(dt, { speed: 0, grounded: false, thrust: 0.7, boost: c.out > 0, pitch: A.pitch });
      } else {
        P.vel.copy(F).multiplyScalar(SPEED);
        P.yaw = P.heading = yaw;
        P.pit = P.pitch = clamp(c.out) * 0.5;
        P.bank = bank;
        P.thrust = 0.7;
        P.boosting = c.out > 0;
      }
    }
  }
  // plano según quién habla: de cerca si vuela con el escuadrón, general si habla por radio
  function shoot(t, camera) {
    const l = lines[i],
      c = l && crew.find((c) => c.id === l.who),
      u = clamp((t - from) / Math.max(0.1, next - from));
    let fov = 50;
    if (l?.fly === 'abanico') {
      Q.copy(at).addScaledVector(F, -58).addScaledVector(S, 10);
      Q.y += 13;
      L.copy(at).addScaledVector(F, 40);
      L.y += 6 + u * 12;
      fov = 64;
    } else if (c) {
      // la cámara se queda por fuera de la formación, con los demás al fondo
      const s = Math.sign(c.x) || (i % 2 ? 1 : -1);
      Q.copy(c.pos)
        .addScaledVector(S, s * lerp(12, 10, u))
        .addScaledVector(F, lerp(16, 12, u));
      Q.y += lerp(2, 4.2, u);
      L.copy(c.pos).addScaledVector(S, -s * 2);
      L.y += 0.4;
      fov = 46;
    } else {
      Q.copy(at)
        .addScaledVector(F, lerp(40, 32, u))
        .addScaledVector(S, lerp(-20, -8, u));
      Q.y += 9;
      L.copy(at).addScaledVector(F, -5);
    }
    camera.position.copy(Q);
    camera.lookAt(L);
    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  }
  function line(t) {
    i++;
    from = t;
    if (i >= lines.length) return;
    const l = lines[i];
    next = t + reading(l.text) + (l.fly === 'abanico' ? 0.8 : 0);
    game.ui.duo(l);
    play('talk');
    if (!l.fly) return;
    for (const c of crew)
      if (l.fly === 'abanico' || c.id === l.who) {
        c.move = l.fly;
        c.u = 0;
      }
    play(l.fly === 'abanico' ? 'transform' : 'dodge');
  }
  let last = 0;
  const cine = {
    t: 0,
    dur: Infinity,
    pose: true,
    squad: true, // el escuadrón lo mueve la escena
    talk: true, // no cuenta para el tiempo de la misión
    start: () => game.ui.letter(true),
    // disparar o tocar pasa a la línea siguiente
    advance() {
      if (cine.t - from > 0.35) next = cine.t;
    },
    f(t, camera) {
      const dt = t - last;
      last = t;
      if (t >= next) line(t);
      if (i >= lines.length) cine.dur = 0;
      else {
        fly(t, dt);
        shoot(t, camera);
      }
    },
    end() {
      game.ui.duo(null);
      for (const k of ['yaw', 'pitch', 'pit', 'heading', 'bank', 'fp', 'thrust', 'grounded']) P[k] = keep[k];
      P.pos.copy(keep.pos);
      P.vel.copy(keep.vel);
      P.velOld.copy(keep.vel);
      P.camPos.copy(keep.camPos);
      P.boosting = false;
      P.mode = P.prev = keep.mode;
      P.model.setMode(keep.mode, keep.mode);
      P.model.k = 1;
      P.invuln = Math.max(keep.invuln, 2);
      game.allies.forEach((a, n) => {
        const w = wing[n];
        a.pos.copy(w.pos);
        a.vel.copy(w.vel);
        Object.assign(a, { yaw: w.yaw, pitch: w.pitch, bank: w.bank, mode: w.mode, k: 1 });
        a.model.setMode(w.mode, w.mode);
        a.model.k = 1;
      });
      done?.();
    },
  };
  fly(0, 0);
  return cine;
}
