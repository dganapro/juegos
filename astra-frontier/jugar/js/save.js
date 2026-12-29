// GUARDADO: esquema, validación y copias. Sin navegador ni Three.js, para poder probarlo solo.
import { ASSIST, PAD, PAD_BUTTONS, PAD_START, TOUCH_BUTTONS, TUNE } from './assist.js';
import { ACTIONS, CAREER, DIFFICULTY, JOBS, MISSIONS, MODULES, PAINTS, SCORING, UNITS, UPGRADE_COST } from './data.js';

export const SCHEMA = 4; // 1: v0.7 y anteriores, sin número. 2: v0.8. 3: medallas, módulo, supervivencia y tablas. 4: carrera y operación del día
export const KEY = 'astra-frontier-v1';
export const COPY = KEY + '-copia'; // última partida sana leída al abrir el juego
export const RESCUE = KEY + '-rescate'; // última partida que no se pudo leer entera, tal como estaba

export const fresh = () => ({
  schema: SCHEMA,
  credits: 0,
  paint: 0,
  unit: 'astra',
  difficulty: 'piloto',
  missions: {},
  played: false,
  checkpoint: null,
  medals: [], // desafíos cumplidos
  module: null,
  survival: {}, // oleadas superadas en cada zona
  tops: {}, // mejores partidas de cada misión o zona
  career: { xp: 0, units: {}, jobs: [], done: 0 }, // nivel de piloto, maestría y encargos
  daily: { day: '', best: 0, won: false, total: 0 }, // operación del día
  upgrades: { motores: 0, blindaje: 0, armamento: 0, energia: 0, sensores: 0 },
  settings: { sens: 1, invert: false, music: 0.5, sfx: 0.8, quality: 'alta', tv: false, adapt: true, shake: 1, calm: false, fps: false, tutorial: true, scenes: true, binds: {},
    assist: 'normal', autofire: false, raw: false, rumble: true, keycaps: true, easyTurn: true, planeStick: true, planeInvert: false, simple: true, pad: {}, layout: {},
    ...Object.fromEntries(Object.entries(TUNE).map(([k, t]) => [k, t[3]])) },
});

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isInt = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
const between = (v, a, b) => isNum(v) && v >= a && v <= b;
const known = (table, k) => typeof k === 'string' && Object.hasOwn(table, k);
const isUnit = (v) => UNITS.some((u) => u.id === v);

function validCheckpoint(c) {
  if (!isObj(c)) return null;
  // las versiones con una sola misión no guardaban misión, unidad ni presión
  const mission = c.mission ?? 0,
    unit = c.unit ?? 'astra',
    pressure = c.pressure ?? 1,
    m = Number.isInteger(mission) ? MISSIONS[mission] : null;
  const ok =
    m?.ready &&
    isUnit(unit) &&
    known(DIFFICULTY, c.difficulty) &&
    isInt(c.wave, 0, m.waves.length - 1) &&
    between(c.score, 0, 1e9) &&
    isInt(c.lives, 0, 99) &&
    isInt(c.continues, 0, 99) &&
    between(c.time, 0, 1e7) &&
    between(pressure, 0.1, 5) &&
    Array.isArray(c.reactors) &&
    c.reactors.length === 3 &&
    c.reactors.every(isNum) &&
    c.reactors.some((hp) => hp > 0);
  if (!ok) return null;
  const stats = Object.fromEntries(Object.entries(isObj(c.stats) ? c.stats : {}).filter(([, v]) => isNum(v)));
  return { ...c, mission, unit, pressure, stats, sync: between(c.sync, 0, 100) ? c.sync : 0 };
}

const validRun = (r) =>
  isObj(r) &&
  isNum(r.id) &&
  between(r.score, 0, 1e12) &&
  isInt(r.waves, 0, 1e6) &&
  between(r.time, 0, 1e7) &&
  isUnit(r.unit) &&
  known(DIFFICULTY, r.difficulty) &&
  ['', 'D', 'C', 'B', 'A', 'S'].includes(r.rank);

// Devuelve una partida que el juego siempre puede abrir y la lista de lo que hubo que descartar.
export function sanitize(raw) {
  const f = fresh();
  if (!isObj(raw)) return { save: f, lost: ['partida'] };
  const lost = [];
  // un campo ausente toma su valor inicial; uno presente pero inválido, además, se anota
  const take = (src, k, base, valid, name = k) => {
    if (src[k] === undefined) return base[k];
    if (valid(src[k])) return src[k];
    lost.push(name);
    return base[k];
  };
  const group = (k) => {
    if (raw[k] === undefined || isObj(raw[k])) return raw[k] || {};
    lost.push(k);
    return {};
  };
  const bool = (v) => typeof v === 'boolean';
  const s = { ...raw, schema: SCHEMA };
  if (raw.schema !== undefined && !isInt(raw.schema, 1, SCHEMA)) lost.push('schema');
  s.credits = take(raw, 'credits', f, (v) => between(v, 0, 1e12));
  s.paint = take(raw, 'paint', f, (v) => isInt(v, 0, PAINTS.length - 1));
  s.unit = take(raw, 'unit', f, isUnit);
  s.difficulty = take(raw, 'difficulty', f, (v) => known(DIFFICULTY, v));
  s.played = take(raw, 'played', f, bool);

  const up = group('upgrades');
  s.upgrades = {};
  for (const k in f.upgrades)
    s.upgrades[k] = take(up, k, f.upgrades, (v) => isInt(v, 0, UPGRADE_COST.length), `upgrades.${k}`);

  const st = group('settings');
  const rules = {
    sens: (v) => between(v, 0.2, 3),
    music: (v) => between(v, 0, 1),
    sfx: (v) => between(v, 0, 1),
    shake: (v) => between(v, 0, 1),
    quality: (v) => ['baja', 'media', 'alta'].includes(v),
    invert: bool,
    tv: bool,
    adapt: bool,
    calm: bool,
    fps: bool,
    tutorial: bool,
    scenes: bool,
    binds: isObj,
    assist: (v) => known(ASSIST, v),
    autofire: bool,
    raw: bool,
    rumble: bool,
    keycaps: bool,
    easyTurn: bool,
    planeStick: bool,
    planeInvert: bool,
    simple: bool,
    pad: isObj,
    layout: isObj,
    ...Object.fromEntries(Object.entries(TUNE).map(([k, [a, b]]) => [k, (v) => between(v, a, b)])),
  };
  s.settings = {};
  for (const k in rules) s.settings[k] = take(st, k, f.settings, rules[k], `settings.${k}`);
  // quien ya ganó la misión 01 antes de que existiera el tutorial no lo necesita
  if (st.tutorial === undefined && raw.missions?.m01?.done) s.settings.tutorial = false;
  // de una lista de controles se descarta solo la entrada que no se entiende
  const entries = (k, valid) =>
    (s.settings[k] = Object.fromEntries(
      Object.entries(s.settings[k]).filter(([id, v]) => {
        const ok = valid(id, v);
        if (!ok) lost.push(`${k}.${id}`);
        return ok;
      }),
    ));
  entries('binds', (k, v) => known(ACTIONS, k) && typeof v === 'string' && !!v);
  entries('pad', (k, v) => known(PAD, k) && isInt(v, 0, PAD_BUTTONS - 1) && v !== PAD_START);
  entries('layout', (k, v) => TOUCH_BUTTONS.includes(k) && isObj(v) && between(v.x, 0, 4000) && between(v.y, 0, 4000));

  // los récords de misiones que esta versión no conoce se conservan: no se muestran ni estorban
  s.missions = {};
  for (const [id, m] of Object.entries(group('missions'))) {
    if (isObj(m) && between(m.best, 0, 1e12) && ['-', 'D', 'C', 'B', 'A', 'S'].includes(m.rank))
      s.missions[id] = {
        ...m,
        done: !!m.done,
        ...(m.ranks !== undefined && {
          ranks: Object.fromEntries(Object.entries(isObj(m.ranks) ? m.ranks : {}).filter(([d, r]) => known(DIFFICULTY, d) && ['D', 'C', 'B', 'A', 'S'].includes(r))),
        }),
      };
    else lost.push(`missions.${id}`);
  }

  s.medals = [...new Set(take(raw, 'medals', f, (v) => Array.isArray(v) && v.every((x) => typeof x === 'string')))];
  // quien ya tenía un rango S antes de que hubiera medallas la recibe al abrir
  if (raw.medals === undefined)
    for (const id of ['m01', 'm02']) if (s.missions[id]?.rank === 'S') s.medals.push(`${id}-rango`);
  s.module = take(raw, 'module', f, (v) => v === null || known(MODULES, v));
  s.survival = {};
  for (const [id, n] of Object.entries(group('survival')))
    if (isInt(n, 0, 1e6)) s.survival[id] = n;
    else lost.push(`survival.${id}`);
  s.tops = {};
  for (const [id, list] of Object.entries(group('tops'))) {
    const ok = Array.isArray(list) ? list.filter(validRun) : [];
    if (!Array.isArray(list) || ok.length < list.length) lost.push(`tops.${id}`);
    s.tops[id] = ok.sort((a, b) => b.score - a.score).slice(0, SCORING.table);
  }

  const ca = group('career');
  s.career = {
    xp: take(ca, 'xp', f.career, (v) => isInt(v, 0, 1e9), 'career.xp'),
    done: take(ca, 'done', f.career, (v) => isInt(v, 0, 1e9), 'career.done'),
    units: {},
    jobs: [],
  };
  for (const [id, v] of Object.entries(isObj(ca.units) ? ca.units : {}))
    if (isInt(v, 0, 1e9)) s.career.units[id] = v;
    else lost.push(`career.units.${id}`);
  // un encargo de otra versión se cambia por uno nuevo, sin avisar
  if (Array.isArray(ca.jobs))
    for (const a of ca.jobs) {
      const j = isObj(a) && JOBS.find((o) => o.id === a.id);
      if (j && between(a.n, 0, j.n) && s.career.jobs.length < CAREER.jobs && !s.career.jobs.some((o) => o.id === a.id)) s.career.jobs.push({ id: a.id, n: a.n });
    }
  // lo que ya habías conseguido antes de que hubiera carrera también cuenta
  if (raw.career === undefined)
    s.career.xp = Object.values(s.missions).filter((m) => m.done).length * 900 + s.medals.length * 150 + Object.values(s.survival).reduce((a, n) => a + Math.min(n, 30) * 60, 0);
  const da = group('daily');
  s.daily = {
    day: take(da, 'day', f.daily, (v) => typeof v === 'string', 'daily.day'),
    best: take(da, 'best', f.daily, (v) => between(v, 0, 1e12), 'daily.best'),
    won: take(da, 'won', f.daily, bool, 'daily.won'),
    total: take(da, 'total', f.daily, (v) => isInt(v, 0, 1e6), 'daily.total'),
  };

  s.checkpoint = null;
  if (raw.checkpoint != null) {
    s.checkpoint = validCheckpoint(raw.checkpoint);
    if (!s.checkpoint) lost.push('checkpoint');
  }
  return { save: s, lost };
}

const parse = (text) => {
  try {
    const v = JSON.parse(text);
    return isObj(v) ? v : null;
  } catch {
    return null;
  }
};

// Lee la partida. Si está ilegible usa la copia; lo que no se entiende se aparta, nunca se borra sin más.
export function load(store) {
  try {
    const text = store.getItem(KEY);
    if (!text || text === 'null') return { save: fresh(), lost: [], from: 'nueva' };
    const raw = parse(text);
    if (raw) {
      const r = sanitize(raw);
      if (r.lost.length) put(store, RESCUE, text);
      else put(store, COPY, text);
      return { ...r, from: 'partida' };
    }
    put(store, RESCUE, text);
    const copy = parse(store.getItem(COPY));
    if (copy) return { save: sanitize(copy).save, lost: ['partida'], from: 'copia' };
    return { save: fresh(), lost: ['partida'], from: 'nueva' };
  } catch {
    // sin almacenamiento: se juega igual
    return { save: fresh(), lost: [], from: 'nueva' };
  }
}
export function put(store, key, text) {
  try {
    store.setItem(key, text);
    return true;
  } catch {
    return false;
  }
}

// ---------- copia en un archivo ----------
const GAME = 'astra-frontier';
export const pack = (save) => JSON.stringify({ juego: GAME, fecha: new Date().toISOString(), partida: save }, null, 1);
// devuelve la partida validada, o null si el archivo no es una partida de este juego
export function unpack(text) {
  const o = text.length < 1e6 ? parse(text) : null;
  if (o?.juego !== GAME || !isObj(o.partida)) return null;
  return sanitize(o.partida);
}
