// AUDIO: efectos grabados en archivo con posición 3D, bucles de motor y música por capas según la intensidad.
import { save, clamp } from './core.js';

const DIR = 'assets/audio/';
const VARIANTS = { vulcan: 3, boom: 3, step: 3, hit: 3, enemy: 3 };
const SINGLE = [
  'rifle',
  'canon',
  'nova',
  'missile',
  'lock',
  'hurt',
  'shield',
  'bigboom',
  'transform',
  'slash',
  'dodge',
  'land',
  'overdrive',
  'alarm',
  'reload',
  'wave',
  'ui',
  'talk',
  'laser',
  'victoria',
  'derrota',
];
const LOOPS = ['motor', 'postcombustion', 'viento'];
// duración exacta de cada bucle musical (compases / tempo)
const MUSIC = {
  combate_base: (128 * 60) / 146,
  combate_plena: (128 * 60) / 146,
  jefe: (84 * 60) / 126,
  hangar: (64 * 60) / 78,
};
const VOLUME = {
  vulcan: 0.34,
  rifle: 0.5,
  hit: 0.3,
  enemy: 0.34,
  lock: 0.35,
  ui: 0.4,
  talk: 0.35,
  step: 0.62,
  reload: 0.5,
  missile: 0.42,
  alarm: 0.5,
  wave: 0.55,
  dodge: 0.6,
  boom: 0.75,
  bigboom: 1,
  victoria: 0.9,
  derrota: 0.9,
};
const GAP = {
  vulcan: 0.05,
  enemy: 0.05,
  hit: 0.045,
  boom: 0.06,
  step: 0.12,
  lock: 0.05,
  missile: 0.05,
  bigboom: 0.12,
};
const MAX_VOICES = 36;

let ctx;
let sfxBus;
let musBus;
let voices = 0;
let level = 0;
let heat = 0;
let current = '';
const buffers = {};
const last = {};
const loops = {};
const tracks = {};
const ear = { x: 0, y: 0, z: 0, rx: 1, rz: 0 };

export function initAudio() {
  if (ctx) {
    ctx.resume();
    return;
  }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch {
    return;
  }
  const master = ctx.createDynamicsCompressor();
  master.threshold.value = -12;
  master.ratio.value = 5;
  master.connect(ctx.destination);
  sfxBus = ctx.createGain();
  musBus = ctx.createGain();
  sfxBus.connect(master);
  musBus.connect(master);
  applyVolume();
  const names = [...SINGLE, ...LOOPS, ...Object.keys(VARIANTS).flatMap((n) => [0, 1, 2].map((i) => n + i))];
  names.forEach(load);
  // la música del menú primero; el resto, después
  load('hangar').then(() => {
    refresh();
    ['combate_base', 'combate_plena', 'jefe'].forEach((n) => load(n).then(refresh));
  });
}

async function load(name) {
  if (buffers[name]) return;
  try {
    const r = await fetch(`${DIR}${name}.mp3`);
    if (!r.ok) throw new Error(r.status);
    buffers[name] = await ctx.decodeAudioData(await r.arrayBuffer());
  } catch (e) {
    console.warn('Audio no disponible:', name, e);
  }
}

export function applyVolume() {
  if (!ctx) return;
  sfxBus.gain.value = save.settings.sfx * 0.9;
  musBus.gain.value = save.settings.music * 0.8;
}
export function pauseAudio(p) {
  if (ctx) p ? ctx.suspend() : ctx.resume();
}

// ---------- efectos ----------
export function listener(cam) {
  const e = cam.matrixWorld.elements;
  Object.assign(ear, { x: cam.position.x, y: cam.position.y, z: cam.position.z, rx: e[0], rz: e[2] });
}
export function play(name, pos) {
  if (!ctx || ctx.state !== 'running' || voices > MAX_VOICES) return;
  const t = ctx.currentTime;
  if (t - (last[name] ?? -9) < (GAP[name] ?? 0.03)) return;
  const buf = buffers[VARIANTS[name] ? name + ((Math.random() * VARIANTS[name]) | 0) : name];
  if (!buf) return;
  let gain = VOLUME[name] ?? 0.7;
  let pan = 0;
  let cut = 0;
  if (pos) {
    const dx = pos.x - ear.x;
    const dy = pos.y - ear.y;
    const dz = pos.z - ear.z;
    const d = Math.hypot(dx, dy, dz);
    gain *= 1 / (1 + Math.max(0, d - 30) / 90);
    if (gain < 0.02) return;
    pan = clamp(((dx * ear.rx + dz * ear.rz) / Math.max(d, 12)) * 0.85, -0.85, 0.85);
    cut = clamp(14000 * Math.exp(-d / 220), 700, 14000); // lo lejano llega más apagado
  }
  last[name] = t;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = ['victoria', 'derrota', 'alarm', 'ui', 'lock'].includes(name)
    ? 1
    : 0.94 + Math.random() * 0.12;
  const g = ctx.createGain();
  g.gain.value = gain;
  let node = src;
  if (cut) {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = cut;
    node = node.connect(f);
  }
  if (pan && ctx.createStereoPanner) {
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    node = node.connect(p);
  }
  node.connect(g).connect(sfxBus);
  voices++;
  src.onended = () => voices--;
  src.start(t);
}

function startLoop(name, bus, dur, at) {
  const buf = buffers[name];
  if (!buf) return null;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  const from = bus === musBus ? 0.36 : 0.12; // zona que se repite idéntica al final del archivo
  src.loopStart = from;
  src.loopEnd = from + dur;
  const g = ctx.createGain();
  g.gain.value = 0;
  src.connect(g).connect(bus);
  src.start(at ?? ctx.currentTime, from);
  return { src, g };
}
// motor del jugador: volumen y tono siguen al empuje y a la velocidad
export function engine(thrust, boost, speed) {
  if (!ctx || ctx.state !== 'running') return;
  const set = (name, v, rate) => {
    const l = (loops[name] ||= startLoop(name, sfxBus, 4));
    if (!l) return;
    l.g.gain.setTargetAtTime(v, ctx.currentTime, 0.09);
    l.src.playbackRate.setTargetAtTime(rate, ctx.currentTime, 0.12);
  };
  set('motor', 0.05 + thrust * 0.2, 0.72 + thrust * 0.35 + speed / 700);
  set('postcombustion', boost ? 0.42 : 0, 0.9 + speed / 900);
  set('viento', clamp((speed - 40) / 160) * 0.22, 0.8 + speed / 300);
}
export function engineOff() {
  if (!ctx) return;
  for (const l of Object.values(loops)) l?.g.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
}

// ---------- música ----------
export function music(l) {
  level = l; // 0 silencio, 1 hangar, 2 combate, 3 jefe
  refresh();
}
export function intensity(v) {
  heat = v;
  if (tracks.combate_plena)
    tracks.combate_plena.g.gain.setTargetAtTime(level === 2 ? v * 0.95 : 0, ctx.currentTime, 0.8);
}
function refresh() {
  if (!ctx) return;
  const want = { 0: '', 1: 'hangar', 2: 'combate', 3: 'jefe' }[level];
  const names = want === 'combate' ? ['combate_base', 'combate_plena'] : want ? [want] : [];
  if (names.some((n) => !buffers[n])) return;
  if (want === current) return;
  current = want;
  const t = ctx.currentTime;
  for (const [n, k] of Object.entries(tracks)) {
    k.g.gain.setTargetAtTime(0, t, 0.35);
    k.src.stop(t + 2.2);
    delete tracks[n];
  }
  const at = t + 0.08;
  for (const n of names) {
    const k = startLoop(n, musBus, MUSIC[n], at);
    if (!k) continue;
    k.g.gain.setTargetAtTime(n === 'combate_plena' ? heat * 0.95 : 0.9, at, 0.25);
    tracks[n] = k;
  }
}
export const audioState = () => ({
  loaded: Object.keys(buffers).length,
  tracks: Object.keys(tracks),
  voices,
  state: ctx?.state,
});
