// PROGRESO: rangos, desafíos, premios y tablas de puntuación. Sin navegador ni Three.js, para poder probarlo solo.
import { BOOST, BOOSTS, CAREER, CHALLENGES, DAILY, DIFFICULTY, JOBS, MISSIONS, MODULES, PAINTS, REWARDS, RULES, SCORING, SURVIVAL } from './data.js';

export const RANKS = 'DCBAS';
const unit = (v) => Math.min(1, Math.max(0, v));

// misión de la campaña por su número, o zona de supervivencia por su id
export const missionAt = (k) => (k === DAILY.id ? daily() : MISSIONS[k]) || SURVIVAL.zones.find((z) => z.id === k);
export const zoneOpen = (save, z) => !!save.missions[z.needs]?.done;

// ---------- rango ----------
// r: score, accuracy, downs, safe (objetivos en pie), time. Devuelve letra, puntos sobre 100 y su desglose
export function rate(mission, diff, r) {
  const S = SCORING.rank,
    w = S.weights,
    par = { score: S.parScore, time: S.parTime, ...mission.par };
  const parts = [
    ['Puntuación', w.score, unit(r.score / (par.score * diff.score))],
    ['Unidades conservadas', w.lives, unit(1 - r.downs / 3)],
    ['Objetivos a salvo', w.reactors, r.safe / 3],
    ['Precisión', w.accuracy, unit(r.accuracy / 0.6)],
    ['Tiempo', w.time, unit(1.6 - (r.time / par.time) * 0.6)],
  ].map(([label, weight, f]) => ({ label, max: Math.round(weight * 100), got: weight * f * 100 }));
  const total = parts.reduce((a, p) => a + p.got, 0) / 100;
  const rank = ['S', 'A', 'B', 'C'].find((k) => total >= S.cuts[k]) || 'D';
  const next = rank === 'S' ? null : RANKS[RANKS.indexOf(rank) + 1];
  return { rank, parts, total, next, missing: next ? Math.max(1, Math.ceil((S.cuts[next] - total) * 100)) : 0 };
}
export const better = (a, b) => RANKS.indexOf(a) > RANKS.indexOf(b);

// ---------- desafíos ----------
export const medals = (save) => save.medals.filter((id) => CHALLENGES.some((c) => c.id === id)).length;
export const challengesOf = (id) => CHALLENGES.filter((c) => c.mission === id);
export const passes = (c, facts) => (c.min === undefined || facts[c.stat] >= c.min) && (c.max === undefined || facts[c.stat] <= c.max);
// anota los desafíos cumplidos que aún no tenías, paga su premio y dice qué se ha desbloqueado
export function award(save, id, facts) {
  const before = medals(save),
    won = challengesOf(id).filter((c) => !save.medals.includes(c.id) && passes(c, facts));
  for (const c of won) {
    save.medals.push(c.id);
    save.credits += REWARDS.credits;
  }
  const now = before + won.length;
  return { won, credits: won.length * REWARDS.credits, prizes: prizes().filter((p) => p.medals > before && p.medals <= now) };
}
// todo lo que se gana con medallas, en orden
export const prizes = () =>
  [
    ...PAINTS.filter((p) => p.medals).map((p) => ({ kind: 'Pintura', name: p.name, medals: p.medals })),
    ...Object.values(MODULES).map((m) => ({ kind: 'Módulo', name: m.label, text: m.desc, medals: m.medals })),
  ].sort((a, b) => a.medals - b.medals);
export const unlocked = (save, item) => medals(save) >= (item.medals || 0) && masteryOf(save, save.unit).level >= (item.mastery || 0);

// ---------- tablas de puntuación ----------
// run: { id, score, waves, time, unit, difficulty, rank }. La misma partida se actualiza, no se repite.
// Devuelve su puesto (1 = récord) o 0 si no entra
export function enter(save, id, run) {
  const list = (save.tops[id] || []).filter((r) => r.id !== run.id);
  list.push({ ...run });
  list.sort((a, b) => b.score - a.score);
  save.tops[id] = list.slice(0, SCORING.table);
  return save.tops[id].findIndex((r) => r.id === run.id) + 1;
}

// ---------- supervivencia ----------
// oleada i (desde 0): las cuatro primeras de cada ronda crecen en número; la quinta es el jefe
export function survivalWave(zone, i) {
  const S = SURVIVAL,
    n = zone.waves.length + 1,
    round = Math.floor(i / n),
    k = i % n;
  if (k === n - 1) return { name: zone.boss.name, boss: zone.boss.id, talk: round ? [] : zone.boss.talk };
  const w = zone.waves[k],
    many = Math.min(S.maxCount, 1 + round * S.count);
  return {
    name: w.name,
    talk: round ? [] : w.talk,
    spawn: [...w.spawn.map(([t, c, at]) => [t, Math.round(c * many * (zone.count || 1)), at]), ...(round ? w.elite : []), ...(zone.extra || [])],
    forms: w.forms || [],
  };
}
// dureza de los enemigos y presión de la oleada i
export const survivalHp = (diff, zone, i) => {
  const S = SURVIVAL,
    round = Math.floor(i / (zone.waves.length + 1));
  return diff.hp * (zone.hp || 1) * (i % (zone.waves.length + 1) === zone.waves.length ? (S.bossHp + round * S.bossGrow) * S.hp ** (i / 2) : S.hp ** i);
};
export const survivalPressure = (i) => Math.min(SURVIVAL.maxPressure, SURVIVAL.pressure[0] * SURVIVAL.pressure[1] ** i);
export const difficultyIndex = (k) => Object.keys(DIFFICULTY).indexOf(k);

// ---------- operación del día ----------
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, 0)}-${String(d.getDate()).padStart(2, 0)}`;
// la misma fecha da siempre la misma operación, en cualquier equipo y sin conexión
export function daily(day = dayKey()) {
  let h = 2166136261;
  for (const c of day) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const next = (n) => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h ^= h >>> 13;
    return (h >>> 0) % n;
  };
  const zone = SURVIVAL.zones[next(SURVIVAL.zones.length)],
    pool = Object.keys(RULES),
    ids = Array.from({ length: DAILY.rules }, () => pool.splice(next(pool.length), 1)[0]),
    rules = ids.map((id) => RULES[id]),
    all = (k) => rules.reduce((a, r) => a * (r[k] || 1), 1);
  return {
    ...zone,
    id: DAILY.id,
    code: 'Hoy',
    name: 'Operación del día',
    day,
    ids,
    rules,
    limit: DAILY.waves,
    from: DAILY.from,
    needs: 'm01',
    count: all('count'),
    hp: all('hp'),
    foe: all('foe'),
    score: all('score'),
    extra: rules.flatMap((r) => r.extra || []),
    win: 'Operación cumplida',
  };
}
// al cambiar de día se vacían la marca y la tabla de la operación anterior
export function today(save) {
  const day = dayKey();
  if (save.daily.day !== day) {
    save.daily = { day, best: 0, won: false, total: save.daily.total };
    delete save.tops[DAILY.id];
  }
  return daily(day);
}

// ---------- carrera ----------
const climb = (xp, [first, more], max) => {
  let level = 1,
    need = first;
  while (level < max && xp >= need) {
    xp -= need;
    level++;
    need += more;
  }
  return { level, into: level === max ? need : xp, need, max: level === max };
};
export const titleOf = (level) => CAREER.titles.filter(([l]) => l <= level).at(-1)[1];
export const levelOf = (save) => climb(save.career.xp, CAREER.need, CAREER.max);
export const masteryOf = (save, unit) => climb(save.career.units[unit] || 0, CAREER.unitNeed, CAREER.unitMax);
// lo que abre cada nivel de piloto, aparte de los créditos
export const opensAt = (level) => {
  const title = CAREER.titles.find(([l]) => l === level);
  return [...(title && level > 1 ? [`Rango ${title[1]}`] : []), ...Object.values(BOOSTS).filter((b) => b.level === level && level > 1).map((b) => `Refuerzo ${b.name}`)];
};
export const nextPrize = (level) => {
  for (let l = level + 1; l <= CAREER.max; l++) if (opensAt(l).length) return { level: l, items: opensAt(l) };
  return null;
};
export const MASTERY = [
  [CAREER.reroll, 'Un cambio de cartas más por partida'],
  [5, 'Pintura Veterana'],
  [CAREER.start, 'Empiezas supervivencia con un refuerzo'],
  [10, 'Pintura Leyenda'],
];
export const jobOf = (id) => JOBS.find((j) => j.id === id);
// encargos activos; rellena los huecos sin repetir los que tienes ni el que acabas de cumplir
export function jobs(save, skip = []) {
  const list = save.career.jobs;
  while (list.length < CAREER.jobs) {
    const free = JOBS.filter((j) => !skip.includes(j.id) && !list.some((a) => a.id === j.id));
    list.push({ id: free[(Math.random() * free.length) | 0].id, n: 0 });
  }
  return list;
}
export function gainXp(save, unit, xp) {
  const from = levelOf(save).level,
    was = masteryOf(save, unit).level;
  save.career.xp += xp;
  save.career.units[unit] = (save.career.units[unit] || 0) + xp;
  const to = levelOf(save).level;
  save.credits += (to - from) * CAREER.credits;
  return {
    xp,
    levels: Array.from({ length: to - from }, (_, i) => from + i + 1),
    mastery: MASTERY.filter(([l]) => l > was && l <= masteryOf(save, unit).level),
  };
}
// apunta lo hecho desde la última vez: now y last son los contadores de la partida
export function bank(save, unit, now, last, score = 1) {
  const diff = (k) => Math.max(0, (now[k] || 0) - (last[k] || 0)),
    done = [];
  let xp = Object.entries(CAREER.xp).reduce((a, [k, v]) => a + diff(k) * v, 0) * score;
  for (const a of [...jobs(save)]) {
    const j = jobOf(a.id);
    a.n = Math.min(j.n, j.top ? Math.max(a.n, diff(j.stat) ? now[j.stat] : 0) : a.n + diff(j.stat));
    if (a.n < j.n) continue;
    done.push(j);
    xp += j.xp;
    save.credits += j.credits;
    save.career.done++;
    save.career.jobs = save.career.jobs.filter((o) => o !== a);
  }
  jobs(save, done.map((j) => j.id));
  return { ...gainXp(save, unit, Math.round(xp)), jobs: done };
}

// ---------- refuerzos ----------
// reparte cartas distintas que aún se puedan coger.
export function draw({ own = {}, level = 1, wave = 0, lucky = false, rnd = Math.random, skip = [] }) {
  const n = (id) => own[id] || 0,
    open = Object.entries(BOOSTS).filter(([id, b]) => n(id) < b.max && level >= b.level && (b.needs || []).every(n)),
    fusion = open.filter(([, b]) => b.rare === 3).map(([id]) => id),
    weight = BOOST.weight.map((w, i) => Math.max(i ? w + BOOST.luck[i] * wave : BOOST.minCommon, w + BOOST.luck[i] * wave)),
    out = fusion.slice(0, 1);
  // si las cartas que quedan son pocas, se admiten también las recién descartadas
  let pool = open.filter(([id, b]) => b.rare < 3 && !skip.includes(id));
  if (pool.length < BOOST.cards - out.length) pool = open.filter(([, b]) => b.rare < 3);
  while (out.length < BOOST.cards && pool.length) {
    const good = lucky && out.length < 2 ? pool.filter(([, b]) => b.rare > 0) : pool,
      from = good.length ? good : pool,
      // el peso de una rareza se reparte entre sus cartas
      size = (r) => from.filter(([, b]) => b.rare === r).length,
      w = from.map(([, b]) => weight[b.rare] / size(b.rare));
    let r = rnd() * w.reduce((a, b) => a + b, 0),
      k = 0;
    while (k < w.length - 1 && (r -= w[k]) > 0) k++;
    out.push(from[k][0]);
    pool = pool.filter(([id]) => id !== from[k][0]);
  }
  return out;
}
