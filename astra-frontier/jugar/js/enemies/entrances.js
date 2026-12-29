// ESCENAS DE JEFE: entradas por planos y caída final. Cada una devuelve { t, dur, f(t, cam), end() };
// end() deja la partida lista aunque la escena se corte a la mitad.
import * as THREE from 'three';
import { clamp, lerp, smooth, rand, save } from '../core.js';
import { play } from '../audio.js';
import { calm } from '../blast.js';

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const P = v3();
const L = v3();
const A = v3();
const V0 = v3();
const RED = [2.8, 0.5, 0.8];
const EMBER = [3, 1, 0.4];
const SOOT = [0.05, 0.05, 0.09];

// un plano va de t0 a t1; at(u, p, l) coloca cámara (p) y mirada (l) con u de 0 a 1
function shots(game, list) {
  let last = -1;
  return (t, cam) => {
    let i = list.findIndex((s) => t < s.to);
    if (i < 0) i = list.length - 1;
    const s = list[i];
    const from = i ? list[i - 1].to : 0;
    s.at(clamp((t - from) / (s.to - from)), P, L);
    const n = (s.shake || 0) * save.settings.shake;
    // ningún edificio tapa el plano: la cámara se acerca hasta quedar delante
    A.subVectors(P, L);
    const d = A.length();
    const h = s.free ? null : game.world.ray(L, A.divideScalar(d || 1), d);
    if (h?.box) P.copy(L).addScaledVector(A, Math.max(d * 0.35, h.t - 2));
    P.y = Math.max(2, P.y);
    cam.position.copy(P);
    cam.position.x += rand(-n, n);
    cam.position.y += rand(-n, n);
    cam.lookAt(L);
    if (s.roll) cam.rotateZ(s.roll);
    const fov = s.fov || 60;
    if (cam.fov !== fov) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
    if (i !== last) {
      last = i;
      s.cut?.();
    }
  };
}
// acciones que ocurren una sola vez al pasar por su instante
function cues(list) {
  let k = 0;
  return (t) => {
    while (k < list.length && t >= list[k][0]) list[k++][1]();
  };
}
const NONAME = { name: '', subtitle: '' };
const plume = (fx, x, y, z, s, hot = [0.5, 0.42, 0.42]) =>
  fx.add(1, x, y, z, rand(-9, 9) * s, rand(6, 24) * s, rand(-9, 9) * s, rand(3, 6) * s, 7 * s, rand(0.7, 1.3), hot, {
    to: SOOT,
    drag: 1.3,
  });

// OBSIDIAN-01: el suelo se abre, asciende plegado, despliega las extremidades y ruge
export function obsidianEntrance(game, boss) {
  const { fx } = game;
  const B = boss.pos;
  const g = v3(B.x, 0, B.z);
  const y = boss.yaw;
  const dir = v3(-Math.sin(y), 0, -Math.cos(y));
  const side = v3(dir.z, 0, -dir.x);
  const at = (o, f, s, h) => o.copy(g).addScaledVector(dir, f).addScaledVector(side, s).setY(h);
  const RISE = 1.7;
  const OPEN = 3.7;
  const ROAR = 5.1;
  const ground = v3(g.x, 1.5, g.z);
  boss.furl = 1;
  boss.staged = true;
  B.y = -46;
  const cue = cues([
    [0.1, () => play('bigboom')],
    [0.7, () => fx.blast.wave(ground, 34, RED, 0.8)],
    [1.2, () => fx.blast.wave(ground, 48, RED, 0.8)],
    [
      RISE,
      () => {
        play('bigboom');
        fx.explode(ground, 4, RED);
        fx.blast.wave(ground, 90, EMBER, 1.1);
        fx.blast.debris(ground, 34, 3.2, 62, 34);
        fx.dust(g.x, g.z, 24, 3.2);
      },
    ],
    [OPEN, () => play('transform')],
    [
      OPEN + 0.35,
      () => {
        play('shield');
        for (const l of boss.limbs) fx.spark(l.f.getWorldPosition(v3()), 8, [3, 1.2, 0.8], 40, 0.9);
      },
    ],
    [
      ROAR,
      () => {
        play('alarm');
        play('nova');
        game.ui.bossIntro(true, boss.d);
        const c = boss.center(v3());
        fx.ring(c, 120, RED, 0.9);
        fx.blast.wave(B, 90, RED, 1, 0.25);
        if (!calm()) fx.flash(c, 60, [3, 0.7, 0.9], 0.25);
        fx.dust(g.x, g.z, 20, 4);
      },
    ],
  ]);
  const film = shots(game, [
    // a ras de suelo: solo se ve temblar la tierra
    { to: RISE, shake: 0.35, fov: 52, at: (u, p, l) => (at(p, lerp(50, 42, u), lerp(-20, -14, u), 4), at(l, 0, -9, lerp(3, 9, u))) },
    // contrapicado: el capullo atraviesa el suelo
    { to: OPEN, shake: 0.5, fov: 68, roll: 0.09, at: (u, p, l) => (at(p, lerp(56, 66, u), lerp(24, 32, u), 6), l.copy(B).setY(Math.max(9, B.y))) },
    // primer plano: se abre
    { to: ROAR, fov: 50, roll: -0.06, at: (u, p, l) => (at(p, lerp(64, 72, u), lerp(-34, -12, smooth(u)), lerp(34, 46, u)), l.copy(B).setY(B.y + 5)) },
    // plano general con el nombre
    { to: 7, shake: 0.25, fov: 62, at: (u, p, l) => (at(p, lerp(76, 98, 1 - (1 - u) ** 3), lerp(8, 20, u), lerp(20, 26, u)), l.copy(B).setY(B.y + 2).addScaledVector(side, -14)) },
  ]);
  game.ui.bossIntro(true, NONAME);
  return {
    t: 0,
    dur: 7,
    f(t, cam) {
      boss.t = t;
      B.y = t < RISE ? -46 : lerp(-46, 40, 1 - (1 - clamp((t - RISE) / 1.9)) ** 3);
      boss.furl = 1 - smooth(clamp((t - OPEN) / 0.45));
      boss.roar = clamp((t - ROAR) / 0.2) * clamp((6.8 - t) / 0.5);
      cue(t);
      const k = clamp(t / RISE);
      if (t < RISE) {
        for (let i = 0; i < 2; i++) {
          const a = rand(6.28);
          const r = rand(2, 8 + 24 * k);
          plume(fx, g.x + Math.cos(a) * r, 1, g.z + Math.sin(a) * r, 0.35 + 0.5 * k, i ? [0.42, 0.45, 0.5] : [2.2, 0.4, 0.5]);
        }
        if (rand() < 0.25) fx.blast.debris(ground, 2, 1.1, 24, 18);
      } else if (t < OPEN) for (let i = 0; i < 2; i++) plume(fx, B.x + rand(-13, 13), Math.max(2, B.y - 26), B.z + rand(-13, 13), 0.9);
      film(t, cam);
    },
    end() {
      B.y = 40;
      boss.furl = boss.roar = 0;
      boss.staged = boss.intro = false;
      boss.t = 0;
      game.ui.bossIntro(false, boss.d);
      const pl = game.player;
      pl.yaw = Math.atan2(pl.pos.x - B.x, pl.pos.z - B.z);
      pl.pitch = 0.05;
      pl.invuln = Math.max(pl.invuln, 2);
    },
  };
}

// Acorazado: luces bajo las nubes, la proa rompe la superficie, paso junto al casco y mirada de la Lanza
export function shipEntrance(game, ship, alt) {
  const { fx } = game;
  const S = ship.pos;
  const BREAK = 1.8;
  const FLANK = 4.2;
  const EYE = 5.8;
  const sea = 18;
  const bow = v3(0, sea, -120);
  ship.staged = true;
  S.y = -95;
  const cue = cues([
    [0.1, () => play('bigboom')],
    [0.6, () => fx.blast.wave(bow, 60, EMBER, 1)],
    [
      BREAK,
      () => {
        play('bigboom');
        fx.blast.wave(v3(0, sea, -20), 150, [0.9, 0.5, 0.35], 1.4);
      },
    ],
    [FLANK, () => play('transform')],
    [
      EYE - 1.1,
      () => {
        play('lock');
        const c = ship.lens.g.getWorldPosition(v3());
        fx.ring(c, 34, EMBER, 0.6);
        if (!calm()) fx.flash(c, 40, [3, 0.9, 0.5], 0.35);
      },
    ],
    [
      EYE,
      () => {
        play('alarm');
        game.ui.bossIntro(true, ship.d);
        fx.blast.wave(S, 170, [1.6, 0.5, 0.2], 1.3, 0.1);
        for (const t of ship.turrets) {
          t.g.getWorldPosition(A);
          fx.flash(A, 12, [2.8, 0.8, 0.5], 0.3);
        }
      },
    ],
  ]);
  const film = shots(game, [
    { to: BREAK, free: true, shake: 0.3, fov: 58, at: (u, p, l) => (p.set(lerp(-74, -62, u), 40, -212), l.set(0, lerp(16, 24, u), -110)) },
    // la proa pasa junto a la cámara
    { to: FLANK, free: true, shake: 0.6, fov: 72, roll: -0.1, at: (u, p, l) => (p.set(lerp(-46, -58, u), lerp(34, 58, u), lerp(-196, -176, u)), l.set(0, Math.max(20, S.y + 2), lerp(-118, -84, u))) },
    // recorrido por el costado hasta la lente de la Lanza
    { to: EYE, free: true, shake: 0.12, fov: 56, at: (u, p, l) => (p.set(lerp(-62, -7, smooth(u)), S.y + lerp(20, 4, u), lerp(-60, -188, smooth(u))), l.set(0, S.y - 1, lerp(-40, -124, smooth(clamp(u * 1.4))))) },
    { to: 8, free: true, shake: 0.15, fov: 62, at: (u, p, l) => (p.set(lerp(-62, -84, 1 - (1 - u) ** 3), S.y + lerp(-14, -8, u), lerp(-206, -228, u)), l.set(-12, S.y + 6, -70)) },
  ]);
  game.ui.bossIntro(true, NONAME);
  return {
    t: 0,
    dur: 8,
    f(t, cam) {
      ship.t = t;
      S.y = lerp(-95, alt, smooth(clamp((t - 0.6) / 4.6)));
      ship.eye.scale.setScalar(1 + 0.6 * smooth(clamp((t - EYE + 1.3) / 0.5)) * clamp((7.6 - t) / 0.8));
      cue(t);
      // las nubes hierven por encima del casco y luego resbalan por los costados
      const boil = t < BREAK ? 3 : t < 6 ? 4 : 1;
      for (let i = 0; i < boil; i++)
        fx.add(1, rand(-36, 36), rand(8, sea + 2), rand(-150, 110), rand(-18, 18), rand(8, 30), rand(-9, 9), 10, 10, 1.3, [0.95, 0.74, 0.6], {
          to: [0.6, 0.42, 0.45],
          drag: 0.8,
        });
      if (t < BREAK && rand() < 0.3) fx.flash(P.set(rand(-16, 16), sea, rand(-130, 60)), 26, [1.6, 0.4, 0.3], 0.3);
      film(t, cam);
    },
    end() {
      S.y = alt;
      ship.staged = ship.intro = false;
      ship.t = 0;
      ship.eye.scale.setScalar(1);
      ship.place();
      game.ui.bossIntro(false, ship.d);
      const pl = game.player;
      pl.yaw = Math.atan2(pl.pos.x - S.x, pl.pos.z - S.z);
      pl.pitch = 0;
      pl.invuln = Math.max(pl.invuln, 2);
    },
  };
}

// MAREA-03: un surco cruza la explanada, el suelo revienta y el excavador se yergue y se abre
export function mareaEntrance(game, boss) {
  const { fx } = game;
  const B = boss.pos;
  const y = boss.yaw;
  const dir = v3(-Math.sin(y), 0, -Math.cos(y));
  const side = v3(dir.z, 0, -dir.x);
  const at = (o, f, s, h) => o.set(B.x, 0, B.z).addScaledVector(dir, f).addScaledVector(side, s).setY(h);
  const RISE = 2;
  const ROAR = 4.2;
  const ground = v3(B.x, 1.5, B.z);
  const head = v3();
  const top = B.y;
  B.y = -46;
  boss.open = 0;
  const cue = cues([
    [0.1, () => play('bigboom')],
    [RISE, () => boss.erupt(B.x, B.z, 1.5)],
    [RISE + 0.9, () => play('transform')],
    [
      ROAR,
      () => {
        play('alarm');
        play('nova');
        game.ui.bossIntro(true, boss.d);
        fx.ring(boss.center(v3()), 110, EMBER, 0.9);
        fx.blast.wave(B, 90, EMBER, 1, 0.25);
        fx.dust(B.x, B.z, 20, 4);
      },
    ],
  ]);
  const film = shots(game, [
    { to: RISE, shake: 0.4, fov: 54, at: (u, p, l) => (at(p, lerp(46, 40, u), -16, 4), l.copy(head)) },
    { to: ROAR, shake: 0.5, fov: 70, roll: 0.08, at: (u, p, l) => (at(p, lerp(52, 60, u), lerp(20, 30, u), 6), l.copy(B).setY(Math.max(8, B.y + 6))) },
    { to: 6.2, shake: 0.25, fov: 58, at: (u, p, l) => (at(p, lerp(66, 88, 1 - (1 - u) ** 3), lerp(-22, -14, u), lerp(16, 24, u)), l.copy(B).setY(B.y + 6).addScaledVector(side, 14)) },
  ]);
  game.ui.bossIntro(true, NONAME);
  return {
    t: 0,
    dur: 6.2,
    f(t, cam) {
      boss.t = t;
      B.y = t < RISE ? -46 : lerp(-46, top, 1 - (1 - clamp((t - RISE) / 1)) ** 3);
      boss.lean = -0.7 * clamp((t - RISE - 0.8) / 0.6) + 1.1 * clamp((t - ROAR) / 0.25);
      boss.open = smooth(clamp((t - ROAR) / 0.4));
      cue(t);
      if (t < RISE) {
        // el surco se acerca desde lejos
        at(head, lerp(-150, 0, t / RISE), lerp(50, 0, smooth(t / RISE)), 2);
        for (let i = 0; i < 2; i++) fx.wake(head.x, 0, head.z, V0, 1.5);
        if (rand() < 0.3) fx.blast.debris(head, 2, 1.1, 24, 18);
      } else if (t < ROAR) fx.dust(ground.x + rand(-12, 12), ground.z + rand(-12, 12), 1, 2);
      film(t, cam);
    },
    end() {
      B.y = top;
      boss.lean = 0;
      boss.open = 1;
      boss.intro = false;
      boss.t = 0;
      boss.go('abierto');
      boss.cd = 1.6;
      boss.pose(0);
      game.ui.bossIntro(false, boss.d);
      const pl = game.player;
      pl.yaw = Math.atan2(pl.pos.x - B.x, pl.pos.z - B.z);
      pl.pitch = 0.05;
      pl.invuln = Math.max(pl.invuln, 2);
    },
  };
}

// Caída: la cámara deja la cabina, recorre las explosiones y ve el estallido final con tu unidad delante
export function fallScene(game, boss) {
  const B = boss.pos;
  const pl = game.player;
  const big = !!boss.ship;
  const last = big ? 5 : 3.6; // instante del estallido final en boss.dying
  const R = big ? 150 : 62;
  const a0 = Math.atan2(pl.pos.x - B.x, pl.pos.z - B.z);
  const around = (p, a, r, h) => p.set(B.x + Math.sin(a) * r, Math.max(6, B.y + h), B.z + Math.cos(a) * r);
  const still = v3().copy(B);
  const film = shots(game, [
    { to: last * 0.36, free: big, shake: 0.3, fov: 46, at: (u, p, l) => (around(p, a0 + lerp(0.5, 0.85, u), R * lerp(1, 0.86, u), R * 0.16), l.copy(B)) },
    { to: last * 0.72, free: big, shake: 0.45, fov: 60, roll: 0.08, at: (u, p, l) => (around(p, a0 - lerp(0.9, 0.5, u), R * 1.1, -R * 0.22), l.copy(B)) },
    {
      to: last + 1.5,
      free: big,
      shake: 0.2,
      fov: 58,
      at: (u, p, l) => {
        if (boss.alive) still.copy(B);
        l.copy(still);
        A.subVectors(still, pl.pos).setY(0);
        if (A.lengthSq() < 1) A.set(0, 0, -1);
        A.normalize();
        p.copy(pl.pos).addScaledVector(A, -26 - u * 6);
        p.x += A.z * 9;
        p.z -= A.x * 9;
        p.y += 6;
        if (p.y < still.y - 70) p.y = still.y - 70;
      },
    },
  ]);
  game.ui.bossIntro(true, { name: boss.d.name, subtitle: 'Destruido' });
  return {
    t: 0,
    dur: last + 1.5,
    fall: last,
    f: film,
    end() {
      game.ui.bossIntro(false);
      pl.yaw = Math.atan2(pl.pos.x - still.x, pl.pos.z - still.z);
      pl.pitch = 0;
    },
  };
}
