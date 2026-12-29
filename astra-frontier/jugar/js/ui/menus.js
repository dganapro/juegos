// INTERFAZ: Menús, hangar, ajustes, informe y resultados.
import {
  MODES,
  MECH,
  WEAPONS,
  DIFFICULTY,
  MISSIONS,
  CAST,
  UNITS,
  PAINTS,
  UPGRADES,
  UPGRADE_COST,
  CHALLENGES,
  MODULES,
  REWARDS,
  SURVIVAL,
  ACTIONS,
  BOOST,
  BOOSTS,
  CAREER,
  DAILY,
  unitOf,
} from '../data.js';
import { ASSIST, PAD, TUNE, padName } from '../assist.js';
import { icon } from './icons.js';
import { fmt, save, persist, keyName } from '../core.js';
import { applyVolume } from '../audio.js';
import { MASTERY, challengesOf, jobOf, jobs, levelOf, masteryOf, medals, missionAt, nextPrize, opensAt, passes, prizes, titleOf, today, unlocked, zoneOpen } from '../progress.js';
import { portrait } from './portraits.js';
import { offline } from '../offline.js';
import { native } from '../native.js';

const $ = (s) => document.querySelector(s);

const clock = (t) => `${(t / 60) | 0}:${String((t % 60) | 0).padStart(2, 0)}`;
// cómo va un desafío a mitad de partida
const NOW = {
  time: (f) => `llevas ${clock(f.time)}`,
  downs: (f) => (f.downs ? `has perdido ${f.downs}` : 'intacta'),
  safe: (f) => `quedan ${f.safe}`,
  best: (f) => `llevas ×${f.best}`,
  rank: () => '',
  difficulty: () => DIFFICULTY[save.difficulty].label,
};

const TOUCH_KEYS = [
  ['Palanca', 'en Interceptor pilota el avión: a los lados vira, arriba sube y abajo baja'],
  ['Turbo', 'mantenlo para acelerar el avión'],
  ['En Asalto y Titán', 'la palanca mueve; hasta el borde, impulso'],
  ['Pulgar derecho', 'arrastrar para apuntar; déjalo a un lado y sigues girando'],
  ['Dos toques', 'a la derecha, sin botón: elegir objetivo y girar hacia él'],
  ['Dash', 'en Titán, mantenlo para el escudo'],
  ['Especial y Maniobra', 'aparecen cuando están listas'],
  ['Botón grande', 'disparar, y arrastrar para apuntar'],
  ['Misiles', 'mantener para fijar, soltar para lanzar'],
  ['Las tres formas', 'tocar una para transformarte'],
  ['La orden', 'tocarla cambia lo que hace el escuadrón'],
  ['El radar', 'tocarlo cambia su alcance'],
]
  .map(([k, t]) => `<p><kbd>${k}</kbd> ${t}</p>`)
  .join('');

// maniobras: k nombra el control en el dispositivo que se usa
const MOVES = (k) => [
  ['Combo', `${k('melee')} cuatro veces`],
  ['Elevar', `${k('melee')} y, al golpear, ${k('jump')}; sigue con ${k('melee')} en el aire`],
  ['Remate a quemarropa', `${k('melee')} y, al golpear, ${k('alt')}: rompe la guardia`],
  ['Corte de embestida', `${k('boost')} o ${k('down')} y ${k('melee')}`],
  ['Dash', `${k('down')} con una dirección; repítelo hasta tres veces`],
  ['Doble salto', `${k('jump')} otra vez en el aire`],
  ['Picado', `${k('down')} en el aire, sin dirección`],
  ['Viraje cerrado', `en Interceptor, ${k('boost')} y ${k('back')} a la vez mientras giras`],
  ['Persecución', 'en Interceptor, mantén a un enemigo en vuelo delante del morro: más daño y sin dispersión'],
  ['Enjambre', `fija blancos con ${k('alt')} y cambia de forma sin soltar`],
  ['Media vuelta', `en Interceptor, ${k('back')} y ${k('jump')}`],
];

const PICK_WAIT = 450; // ms antes de aceptar una carta recién mostrada

export const Menus = {
  // ---------- carrera ----------
  // barra de nivel; con xp, marca lo ganado en la última partida
  level(xp = 0) {
    const l = levelOf(save),
      now = l.into / l.need,
      was = Math.max(0, l.into - xp) / l.need;
    return `<div class="lvl"><b>${l.level}</b><div><p><span>${titleOf(l.level)}</span><em>${l.max ? 'Nivel máximo' : `${fmt(l.into)} de ${fmt(l.need)} XP`}</em></p><i class="xp"><i style="--a:${was};--b:${now}"></i></i></div></div>`;
  },
  jobs() {
    return `<ul class="jobs">${jobs(save)
      .map((a) => {
        const j = jobOf(a.id);
        return `<li><span>${j.text}</span><em>${Math.floor(a.n)} de ${j.n}</em><i class="xp"><i style="--a:0;--b:${a.n / j.n}"></i></i><small>${j.xp} XP y ${fmt(j.credits)} créditos</small></li>`;
      })
      .join('')}</ul>`;
  },
  coming() {
    const n = nextPrize(levelOf(save).level);
    return n ? `<p class="note">Nivel ${n.level}: ${n.items.join(', ')}</p>` : '';
  },
  career() {
    const level = levelOf(save).level;
    this.panel(
      `<div class="sheet wide"><h2>Carrera de piloto</h2>${this.level()}${this.coming()}<div class="cols"><div><h3>Encargos activos</h3>${this.jobs()}<p class="note">No caducan. Al cumplir uno llega otro. Llevas ${save.career.done}.</p><h3>Maestría por unidad</h3><ul class="jobs mast">${UNITS.map((u) => {
        const m = masteryOf(save, u.id);
        return `<li><span>${u.name}</span><em>${m.max ? 'Máxima' : `Nivel ${m.level}`}</em><i class="xp"><i style="--a:0;--b:${m.into / m.need}"></i></i></li>`;
      }).join('')}</ul>${MASTERY.map(([l, t]) => `<p class="note">Maestría ${l}: ${t.toLowerCase().replace('veterana', 'Veterana').replace('leyenda', 'Leyenda')}</p>`).join('')}</div><div><h3>Refuerzos de supervivencia</h3><ul class="goals">${Object.values(BOOSTS)
        .map((b) => {
          const open = b.needs ? true : level >= b.level;
          return `<li class="${open ? `got q${b.rare}` : ''}"><i aria-hidden="true"></i><span>${b.name}<small>${b.needs ? `${b.needs.map((k) => BOOSTS[k].name).join(' + ')}. ` : ''}${b.text}</small></span><em>${open ? BOOST.names[b.rare] : `Nivel ${b.level}`}</em></li>`;
        })
        .join('')}</ul></div></div><button class="back" data-go="menu">Volver</button></div>`,
    );
  },

  // ---------- cartas de refuerzo ----------
  fresh() {
    return performance.now() - (this.pickAt || 0) < PICK_WAIT;
  },
  pick(g) {
    const K = g.kit,
      touch = this.app.input.touch.on;
    this.guard = PICK_WAIT / 1000;
    this.pickAt = performance.now();
    this.panel(
      `<div class="deck"><h2>${K.lucky ? 'Botín del jefe' : 'Elige un refuerzo'}</h2><p>${g.cleared ? `Oleada ${g.cleared} superada. ` : ''}Dura toda la partida.</p><div class="cards">${K.cards
        .map((id, i) => {
          const b = BOOSTS[id],
            n = K.n(id),
            mix = Object.values(BOOSTS).find((f) => f.needs?.includes(id) && !K.n(id) && f.needs.every((k) => k === id || K.n(k)));
          return `<button class="bst q${b.rare}" data-go="boost" data-v="${i}" style="--i:${i}"><em>${BOOST.names[b.rare]}</em><b>${b.name}</b><span>${b.text}</span><small>${b.needs ? b.needs.map((k) => BOOSTS[k].name).join(' + ') : mix ? `Completa la fusión ${mix.name}` : n ? `Tienes ${n} de ${b.max}` : b.max > 1 ? `Se acumula hasta ${b.max}` : 'Única'}</small>${touch ? '' : `<kbd class="cap">${i + 1}</kbd>`}</button>`;
        })
        .join('')}</div><div class="row"><button data-go="reroll" ${save.credits < K.price ? 'disabled' : ''}>${K.price ? `Cambiar cartas: ${fmt(K.price)} créditos` : `Cambiar cartas gratis: ${K.free}`}</button></div>${this.kit(K)}</div>`,
      'dim picking',
    );
  },
  kit(K) {
    const l = Object.entries(K.own);
    return l.length ? `<p class="kit">${l.map(([id, n]) => `<span class="q${BOOSTS[id].rare}">${BOOSTS[id].name}${n > 1 ? ` ×${n}` : ''}</span>`).join('')}</p>` : '';
  },

  // desafíos de una misión o zona; con g, cómo van en la partida en curso
  goals(id, g) {
    const f = g?.facts();
    return `<ul class="goals">${challengesOf(id)
      .map((c) => {
        const got = save.medals.includes(c.id),
          now = got || !f ? '' : (NOW[c.stat] || ((x) => `llevas ${x[c.stat]} de ${c.min}`))(f),
          // un máximo ya superado no se puede arreglar en esta partida
          lost = !got && f && ((c.max !== undefined && !passes(c, f)) || (c.stat === 'safe' && !passes(c, f)));
        return `<li class="${got ? 'got' : lost ? 'lost' : ''}"><i aria-hidden="true"></i><span>${c.text}${now ? `<small>${now}</small>` : ''}</span><em>${got ? 'Cumplido' : ''}</em></li>`;
      })
      .join('')}</ul>`;
  },
  // mejores partidas guardadas en este equipo; mark señala la que acaba de terminar
  table(id, mark) {
    const list = save.tops[id] || [],
      wave = !!missionAt(id)?.survival;
    if (!list.length) return '<p class="note">Aún no hay partidas en la tabla.</p>';
    return `<table class="tops"><thead><tr><th>N.º</th><th>Puntos</th><th>${wave ? 'Oleadas' : 'Rango'}</th><th>Unidad</th><th>Dificultad</th></tr></thead><tbody>${list
      .map(
        (r, i) =>
          `<tr class="${r.id === mark ? 'me' : ''}"><td>${i + 1}</td><td>${fmt(r.score)}</td><td>${wave ? r.waves : r.rank || 'Derrota'}</td><td>${unitOf(r.unit).name}</td><td>${DIFFICULTY[r.difficulty].label}</td></tr>`,
      )
      .join('')}</tbody></table>`;
  },
  diffs() {
    return `<div class="diff" role="group" aria-label="Dificultad">${Object.entries(DIFFICULTY)
      .map(([k, d]) => `<button data-go="diff" data-v="${k}" aria-pressed="${save.difficulty === k}">${d.label}</button>`)
      .join('')}</div>`;
  },
  survival() {
    this.panel(
      `<div class="sheet"><h2>Supervivencia</h2><p>Oleadas sin final y un jefe cada cinco. Tras cada oleada eliges un refuerzo. Tres vidas, sin continuaciones. Cada jefe derrotado repara todo y te devuelve una vida.</p><ol class="missions">${SURVIVAL.zones
        .map((z) => {
          const open = zoneOpen(save, z),
            n = save.survival[z.id],
            top = save.tops[z.id]?.[0];
          return `<li><button data-go="brief" data-v="${z.id}" ${open ? '' : 'disabled'}><b>${z.code}</b><span>${z.name}<small>${open ? z.place : `Gana la misión ${MISSIONS.find((m) => m.id === z.needs).code} para abrirla`}</small></span><em>${open ? (top ? `${n || 0} oleadas · ${fmt(top.score)}` : 'Disponible') : 'Bloqueada'}</em></button></li>`;
        })
        .join('')}</ol><button class="back" data-go="menu">Volver</button></div>`,
    );
  },
  challenges() {
    const n = medals(save);
    this.panel(
      `<div class="sheet wide"><h2>Desafíos</h2><p>Tienes ${n} de ${CHALLENGES.length} medallas. Cada desafío da una medalla y ${fmt(REWARDS.credits)} créditos la primera vez.</p><div class="cols"><div>${[
        ...MISSIONS.filter((m) => m.ready),
        ...SURVIVAL.zones,
      ]
        .map((m) => `<h3>${m.survival ? 'Supervivencia' : `Misión ${m.code}`}: ${m.name}</h3>${this.goals(m.id)}`)
        .join('')}</div><div><h3>Premios</h3><ul class="goals prizes">${prizes()
        .map((p) => `<li class="${n >= p.medals ? 'got' : ''}"><i aria-hidden="true"></i><span>${p.kind} ${p.name}${p.text ? `<small>${p.text}</small>` : ''}</span><em>${n >= p.medals ? 'En el hangar' : `${p.medals} ${p.medals === 1 ? 'medalla' : 'medallas'}`}</em></li>`)
        .join('')}</ul></div></div><button class="back" data-go="missions">Volver</button></div>`,
    );
  },

  // menú principal: navegación a la izquierda, ficha y selector de unidad abajo
  menu() {
    const best = MISSIONS.filter((x) => save.missions[x.id]).map((x) => [x, save.missions[x.id]]);
    const k = save.checkpoint,
      day = today(save);
    const u = unitOf(save.unit);
    const c = CAST[u.pilot];
    const b = (g, t, x = '') => `<button data-go="${g}" ${x}>${t}</button>`;
    $('#hud').hidden = true;
    this.c.clearRect(0, 0, 9999, 9999);
    this.tint(u);
    this.panel(
      `<div class="left"><div class="title"><h1>Astra Frontier</h1><p>Variable War</p></div><button class="lvlgo" data-go="career" aria-label="Carrera de piloto">${this.level()}</button>
      <nav class="menu">${k ? b('resumeRun', `Continuar: misión ${MISSIONS[k.mission || 0].code}, oleada ${k.wave + 1}`) : ''}${b('brief', 'Nueva campaña', 'class="go" data-v="0" autofocus')}${b('brief', 'Misión 02: Sky Breaker', 'data-v="1"')}${b('missions', 'Misiones y desafíos')}${b('survival', 'Supervivencia')}${zoneOpen(save, { needs: 'm01' }) ? b('brief', `Operación del día<small>${day.rules.map((r) => r.name).join(' y ')}${save.daily.won ? ', cumplida' : ''}</small>`, `class="day" data-v="${DAILY.id}"`) : ''}${b('hangar', 'Hangar y mejoras')}${b('units', 'Pilotos')}${b('controls', 'Controles')}${b('settings', 'Configuración')}${b('credits', 'Créditos')}${native === 'windows' ? b('exit', 'Salir del juego') : ''}</nav><p id="offline" class="foot" hidden></p>
      ${best.length ? `<p class="foot best">${best.map(([x, m]) => `Misión ${x.code}: ${fmt(m.best)}, rango ${m.rank}`).join('<br>')}</p>` : ''}</div>
      <section class="card-unit"><h2>${u.name}</h2><p class="role">${u.code}. ${u.role}</p><p>${u.text}</p>${this.bars(u)}<p class="sp"><b>${u.special.name}</b>${u.special.text}</p>${u.skills.map((s) => `<p class="sp"><b>${s.name}</b>${s.text}</p>`).join('')}
      <div class="pilot">${portrait(u.pilot)}<p><b>${c.name}</b>${c.role}</p></div></section>${this.strip()}`,
      'main',
    );
    this.offline();
  },
  // estado de la descarga para jugar sin conexión
  offline() {
    const p = $('#offline');
    if (!p) return;
    const { state, part } = offline;
    const b = (go, t) => `<button data-go="${go}">${t}</button>`;
    p.innerHTML =
      {
        manual: b('download', 'Descargar para jugar sin conexión (31 MB)'),
        bajando: `Descargando para jugar sin conexión: ${Math.round(part * 100)} %`,
        listo: 'Listo para jugar sin conexión',
        nueva: b('update', 'Actualizar a la versión nueva'),
        error: `La descarga para jugar sin conexión falló. ${b('download', 'Reintentar')}`,
      }[state] || '';
    p.hidden = !p.innerHTML;
  },
  swatch(p) {
    const h = (n) => '#' + n.toString(16).padStart(6, '0');
    return `linear-gradient(110deg,${h(p.main)} 45%,${h(p.second)} 45% 75%,${h(p.accent)} 75%)`;
  },
  strip() {
    return `<div class="strip" role="group" aria-label="Elegir unidad">${UNITS.map((u) => `<button data-go="unit" data-v="${u.id}" aria-pressed="${save.unit === u.id}" style="--u:#${u.paint.accent.toString(16).padStart(6, 0)}"><img src="assets/img/${u.id}.webp" alt="" width="320" height="180"><span>${u.name}</span></button>`).join('')}</div>`;
  },
  bars(u) {
    const w = WEAPONS[u.primary[1]];
    const rows = [
      ['Blindaje', u.hp / 1.65],
      ['Velocidad', (u.speed - 0.5) / 0.76],
      ['Fuego', Math.min(1, ((w.damage * w.rate + (w.splash ? 90 : 0)) * u.damage) / 230)],
      ['Espada', u.melee / 1.75],
      ['Energía', u.regen / 1.5],
    ];
    return `<dl class="bars">${rows.map(([n, v]) => `<dt>${n}</dt><dd><i style="width:${Math.round(v * 100)}%"></i></dd>`).join('')}</dl>`;
  },
  tint(u) {
    const h = (n) => '#' + n.toString(16).padStart(6, '0');
    document.documentElement.style.setProperty('--ac', h(u.paint.accent));
    document.documentElement.style.setProperty('--glow', h(u.paint.glow));
  },
  busy(id) {
    const s = document.querySelector('.strip');
    if (s) s.dataset.busy = id ? `Cargando ${unitOf(id).name}…` : '';
  },
  loading() {
    this.panel(
      '<div class="sheet small"><h2>Preparando el escuadrón</h2><p>Cargando las unidades de la misión…</p></div>',
      'dim',
    );
  },
  fail() {
    this.panel(
      '<div class="sheet small"><h2>No se pudo cargar la unidad</h2><p>Revisa la conexión y vuelve a intentarlo.</p><button class="go" data-go="menu">Volver al menú</button></div>',
      'dim',
    );
  },

  missions() {
    this.panel(
      `<div class="sheet"><h2>Campaña</h2><div class="row">${this.diffs()}<button data-go="challenges">Desafíos y premios: ${medals(save)} de ${CHALLENGES.length}</button></div><ol class="missions">${MISSIONS.map((m, i) => {
        const s = save.missions[m.id];
        return `<li><button data-go="brief" data-v="${i}" ${m.ready ? '' : 'disabled'}><b>${m.code}</b><span>${m.name}<small>${m.place}</small></span><em>${m.ready ? (s ? `Rango ${s.rank} · ${fmt(s.best)}` : 'Disponible') : 'En desarrollo'}${m.ready ? `<small>${challengesOf(m.id).filter((c) => save.medals.includes(c.id)).length} de ${challengesOf(m.id).length} medallas</small>` : ''}</em></button></li>`;
      }).join('')}</ol><button class="back" data-go="menu">Volver</button></div>`,
    );
  },

  hangar() {
    this.tint(unitOf(save.unit));
    this.panel(
      `<div class="side"><h2>${unitOf(save.unit).code} ${unitOf(save.unit).name}</h2><p class="cr">${fmt(save.credits)} créditos</p><h3>Configuración</h3><div class="row">${MODES.map((m, i) => `<button data-go="hmode" data-v="${i}">${MECH.modes[m].label}</button>`).join('')}</div><h3>Pintura</h3><div class="row paints">${PAINTS.map((p, i) => `<button data-go="paint" data-v="${i}" aria-pressed="${save.paint === i}" ${unlocked(save, p) ? '' : 'disabled'}><i style="background:${this.swatch(p.main ? p : unitOf(save.unit).paint)}"></i>${p.name}${unlocked(save, p) ? '' : `<small>${p.mastery ? `Maestría ${p.mastery}` : `${p.medals} ${p.medals === 1 ? 'medalla' : 'medallas'}`}</small>`}</button>`).join('')}</div><h3>Módulo, uno a la vez</h3><div class="mods">${Object.entries(MODULES)
        .map(([k, m]) => `<button data-go="module" data-v="${k}" aria-pressed="${save.module === k}" ${unlocked(save, m) ? '' : 'disabled'}>${m.label}<small>${m.desc}${unlocked(save, m) ? '' : `. Con ${m.medals} medallas`}</small></button>`)
        .join('')}</div><h3>Mejoras</h3><ul class="ups">${Object.entries(
        UPGRADES,
      )
        .map(([k, u]) => {
          const l = save.upgrades[k],
            c = UPGRADE_COST[l];
          return `<li><span>${u.label}<small>${u.desc}</small></span><span class="pips" aria-label="Nivel ${l} de 3">${[0, 1, 2].map((i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</span><button data-go="upgrade" data-v="${k}" ${c === undefined || save.credits < c ? 'disabled' : ''}>${c === undefined ? 'Máximo' : fmt(c)}</button></li>`;
        })
        .join(
          '',
        )}</ul><div class="row"><button class="go" data-go="brief">Preparar misión</button><button data-go="menu">Volver</button></div></div>${this.strip()}`,
      'hang',
    );
  },

  units() {
    this.panel(
      `<div class="sheet wide"><h2>Pilotos</h2><div class="cast">${Object.entries(CAST)
        .map(([k, c]) => `<figure>${portrait(k)}<figcaption>${c.name}<small>${c.role}</small></figcaption></figure>`)
        .join('')}</div><button class="back" data-go="menu">Volver</button></div>`,
    );
  },

  credits() {
    this.panel(
      `<div class="sheet"><h2>Créditos</h2><p>Astra Frontier: Variable War es una obra original. Diseño del universo, personajes y documento de juego: GanaDev Games.</p><p>Unidades modeladas y animadas en Blender. Retratos, efectos y composición musical propios. No usa recursos de otras obras.</p><p>Motor gráfico: Three.js (licencia MIT). Tipografías Saira y Saira Condensed (SIL Open Font License). Instrumentos de la música: FluidR3 GM, de Frank Wen (licencia MIT).</p><button class="back" data-go="menu">Volver</button></div>`,
    );
  },

  settings(back = 'menu') {
    const s = save.settings,
      rng = (k, l, a, b, st) =>
        `<label>${l}<input type="range" id="s-${k}" min="${a}" max="${b}" step="${st}" value="${s[k]}"></label>`,
      chk = (k, l) => `<label>${l}<input type="checkbox" id="s-${k}" ${s[k] ? 'checked' : ''}></label>`,
      // la partida solo se sustituye desde el menú, nunca a mitad de una misión
      file = back === 'menu' ? '<p class="note">Copia de tu partida: guárdala en un archivo para pasarla a otro equipo.</p><div class="row"><button data-go="export">Exportar partida</button><button data-go="import">Importar partida</button></div>' : '';
    this.panel(
      `<div class="sheet wide"><h2>Configuración</h2><div class="cols"><div>${rng('music', 'Música', 0, 1, 0.05)}${rng('sfx', 'Efectos', 0, 1, 0.05)}${rng('shake', 'Vibración de cámara', 0, 1, 0.1)}${chk('adapt', 'Dificultad adaptativa')}${chk('tv', 'Imagen de TV retro')}${chk('calm', 'Reducir destellos')}${chk('fps', 'Mostrar FPS')}${chk('tutorial', 'Tutorial en la misión 01')}${chk('scenes', 'Escenas entre pilotos')}<label>Calidad gráfica<select id="s-quality">${['baja', 'media', 'alta'].map((q) => `<option ${q === s.quality ? 'selected' : ''}>${q}</option>`).join('')}</select></label><p class="note">El cambio de sombras se aplica al empezar la siguiente misión.${native === 'windows' ? ' F11 cambia entre pantalla completa y ventana.' : ''}</p>${file}</div><div><h3>Controles</h3><p>Nivel de ayuda, sensibilidad, teclas, botones del mando y posición de los botones del celular.</p><button data-go="controls">Abrir controles</button></div></div><div class="row"><button class="back" data-go="${back}">Volver</button></div></div>`,
    );
    for (const k of ['music', 'sfx', 'shake'])
      $('#s-' + k).oninput = (e) => {
        s[k] = +e.target.value;
        applyVolume();
        persist();
      };
    for (const k of ['adapt', 'tv', 'calm', 'fps', 'tutorial', 'scenes'])
      $('#s-' + k).onchange = (e) => {
        s[k] = e.target.checked;
        persist();
        if (k === 'tv' || k === 'calm') this.app.view.quality();
      };
    $('#s-quality').onchange = (e) => {
      s.quality = e.target.value;
      persist();
      this.app.view.quality();
    };
  },

  // controles: nivel de ayuda y ajustes a la izquierda; teclas, mando o celular a la derecha
  controls(tab) {
    const s = save.settings,
      I = this.app.input,
      back = this.app.game ? 'pause' : 'menu';
    this.tab = tab ||= this.tab || { touch: 'touch', pad: 'pad', mouse: 'keys' }[I.device];
    I.capture = I.capturePad = null;
    const range = (k, l, [a, b, st]) =>
        `<label>${l}<input type="range" id="s-${k}" min="${a}" max="${b}" step="${st}" value="${s[k]}"></label>`,
      check = (k, l) => `<label>${l}<input type="checkbox" id="s-${k}" ${s[k] ? 'checked' : ''}></label>`,
      bind = (kind, k, cap) => `<button data-${kind}="${k}">${icon(k)}<span>${ACTIONS[k][0]}</span>${cap}</button>`,
      side = {
        keys: () =>
          `<div class="binds">${Object.keys(ACTIONS)
            .map((k) => bind('bind', k, `<kbd class="cap">${keyName(I.code(k))}</kbd>`))
            .join('')}</div>`,
        pad: () =>
          `<p class="note">Stick izquierdo para mover, derecho para apuntar. ${I.pad ? 'Elige una acción y pulsa el botón nuevo.' : 'Conecta un mando y pulsa cualquier botón para cambiar la asignación.'} Maniobra del escuadrón: ${padName(I.padButton('boost'), I.pad?.id)} y ${padName(I.padButton('special'), I.pad?.id)} a la vez.</p><div class="binds">${Object.keys(PAD)
            .map((k) => bind('padbind', k, `<kbd class="cap" data-pad="${I.padButton(k)}">${padName(I.padButton(k), I.pad?.id)}</kbd>`))
            .join('')}</div>`,
        touch: () =>
          `${check('planeStick', 'Avión con la palanca')}${check('planeInvert', 'Palanca invertida: arriba baja')}${check('easyTurn', 'Giro fácil')}${check('simple', 'Menos botones')}${range('touchSize', 'Tamaño de los botones', TUNE.touchSize)}${range('touchAlpha', 'Opacidad', TUNE.touchAlpha)}<button class="go" data-go="edit">Mover los botones</button><div class="keys">${TOUCH_KEYS}</div>`,
      }[tab];
    this.panel(
      `<div class="sheet wide ctl"><h2>Controles</h2><div class="levels" role="group" aria-label="Nivel de ayuda">${Object.entries(ASSIST)
        .map(([k, a]) => `<button data-go="assist" data-v="${k}" aria-pressed="${s.assist === k}"><b>${a.label}</b><small>${a.text}</small></button>`)
        .join('')}</div><div class="cols"><div>${range('sens', 'Sensibilidad', [0.2, 3, 0.05])}${range('sensAim', 'Sensibilidad con zoom', TUNE.sensAim)}${check('autofire', 'Disparo automático al apuntar')}${check('invert', 'Invertir eje vertical')}${check('rumble', 'Vibración')}${
        {
          keys: check('raw', 'Ratón directo, sin aceleración') + check('keycaps', 'Mostrar teclas al jugar'),
          pad: range('curve', 'Precisión del stick', TUNE.curve) + range('dead', 'Zona muerta', TUNE.dead) + check('keycaps', 'Mostrar botones al jugar'),
          touch: '',
        }[tab]
      }</div><div><div class="tabs" role="group" aria-label="Dispositivo">${[
        ['keys', 'Teclado y ratón'],
        ['pad', 'Mando'],
        ['touch', 'Celular'],
      ]
        .map(([k, t]) => `<button data-go="controls" data-v="${k}" aria-pressed="${k === tab}">${t}</button>`)
        .join('')}</div>${side()}</div></div><div class="row"><button class="back" data-go="${back}">Volver</button><button data-go="resetbinds">Restablecer controles</button></div></div>`,
    );
    for (const el of document.querySelectorAll('.ctl input')) {
      const k = el.id.slice(2);
      el[el.type === 'range' ? 'oninput' : 'onchange'] = () => {
        s[k] = el.type === 'range' ? +el.value : el.checked;
        persist();
        if (tab === 'touch') this.app.touch.layout();
      };
    }
    // espera la tecla o el botón nuevo; si ya lo usaba otra acción, se intercambian
    const wait = (el, kind, k, slot, codeOf, store, all) =>
      (el.onclick = () => {
        el.classList.add('wait');
        el.querySelector('kbd').textContent = 'Pulsa…';
        setTimeout(() => {
          if (!el.isConnected) return;
          I[slot] = (c) => {
            if (c !== null) {
              for (const o of all) if (o !== k && codeOf(o) === c) store[o] = codeOf(k);
              store[k] = c;
              persist();
            }
            this.controls(tab);
            document.querySelector(`[data-${kind}="${k}"]`)?.focus({ preventScroll: true });
          };
        }, 30);
      });
    for (const el of document.querySelectorAll('[data-bind]'))
      wait(el, 'bind', el.dataset.bind, 'capture', (a) => I.code(a), s.binds, Object.keys(ACTIONS));
    for (const el of document.querySelectorAll('[data-padbind]'))
      wait(el, 'padbind', el.dataset.padbind, 'capturePad', (a) => I.padButton(a), s.pad, Object.keys(PAD));
  },
  editTouch() {
    this.panel(
      '<div><h2>Mover los botones</h2><p>Arrastra cada botón a donde te quede cómodo.</p><div class="row"><button class="go" data-go="controls" data-v="touch">Listo</button><button data-go="resetlayout">Restablecer</button></div></div>',
      'edit',
    );
  },

  importCheck(r) {
    this.panel(
      r
        ? `<div class="sheet small"><h2>Importar partida</h2><p>El archivo tiene ${fmt(r.save.credits)} créditos y ${Object.values(r.save.missions).filter((m) => m.done).length} misiones ganadas. Sustituirá tu partida actual.</p>${r.lost.length ? '<p>Una parte del archivo no se pudo leer y se perderá.</p>' : ''}<div class="stack"><button class="go" data-go="doimport">Sustituir mi partida</button><button data-go="settings" autofocus>Cancelar</button></div></div>`
        : '<div class="sheet small"><h2>Archivo no válido</h2><p>Ese archivo no es una partida de Astra Frontier.</p><button class="go" data-go="settings" autofocus>Volver</button></div>',
    );
  },

  brief() {
    today(save);
    const m = missionAt(this.app.mi || 0),
      ranks = save.missions[m.id]?.ranks || {},
      K = (k) => this.cap(k),
      keys = `<p>${K('fwd')}${K('left')}${K('back')}${K('right')} mover</p><p>${K('fire')} arma principal</p><p>${K('alt')} mantener: fijar misiles o cañón</p><p>${K('transform')} transformar, o ${K('m1')}${K('m2')}${K('m3')} directo</p><p>${K('boost')} impulso</p><p>${K('jump')} subir, saltar dos veces o tonel</p><p>${K('down')} dash, bajar o picado</p><p>${K('melee')} espada y ${K('shield')} escudo, en Titán</p><p>${K('special')} habilidad especial con la barra llena</p><p>${K('skill1')}${K('skill2')} técnicas</p><p>${K('next')} elegir objetivo</p><p>${K('camera')} vista de cabina</p><p>${K('order')} orden al escuadrón, o ${K('o1')}${K('o2')}${K('o3')}</p><p>${K('squad')} maniobra del escuadrón al 100 %</p>`;
    this.panel(
      `<div class="sheet wide brief"><h2>${m.day ? '' : `${m.survival ? 'Supervivencia' : `Misión ${m.code}`}: `}${m.name}</h2><p class="place">${m.place}. Dificultad ${DIFFICULTY[save.difficulty].label}${ranks[save.difficulty] ? `, tu mejor rango: ${ranks[save.difficulty]}` : ''}.</p>${m.survival ? this.diffs() : ''}<div class="cols"><div class="lines">${(m.brief || []).map(([w, t]) => `<div class="line">${portrait(w)}<p><b style="color:${CAST[w].color}">${CAST[w].name}</b>${t}</p></div>`).join('')}${m.day ? `<ul class="rules">${m.rules.map((r) => `<li><b>${r.name}</b>${r.text}</li>`).join('')}</ul><p>Cinco oleadas, con ${m.boss.name} al final. ${save.daily.won ? 'Ya la has cumplido hoy: puedes repetirla para mejorar tu marca.' : `La primera victoria de hoy da ${fmt(DAILY.credits)} créditos y ${DAILY.xp} XP.`} Mañana habrá otras reglas.</p>` : `<h3>Desafíos</h3>${this.goals(m.id)}`}<h3>Mejores partidas</h3>${this.table(m.id)}</div><div class="keys">${this.app.input.touch.on ? TOUCH_KEYS : keys}</div></div><div class="row"><button class="go" data-go="launch" autofocus>Despegar</button><button data-go="${m.survival && !m.day ? 'survival' : 'menu'}">Volver</button></div></div>`,
    );
  },

  pause() {
    this.panel(
      `<div class="sheet small"><h2>Pausa</h2><div class="stack"><button class="go" data-go="resume" autofocus>Seguir</button>${this.app.game?.tutorial?.step ? '<button data-go="skiptuto">Saltar tutorial</button>' : ''}<button data-go="moves">Maniobras y combos</button><button data-go="psettings">Configuración</button><button data-go="controls">Controles</button><button data-go="launch">Reiniciar ${this.app.game?.survival ? 'partida' : 'misión'}</button><button data-go="quit">Salir al menú</button></div>${this.app.game && !this.app.game.daily ? `<h3>Desafíos</h3>${this.goals(this.app.game.mission.id, this.app.game)}` : ''}${this.app.game?.survival && Object.keys(this.app.game.kit.own).length ? `<h3>Tus refuerzos</h3>${this.kit(this.app.game.kit)}` : ''}<h3>Encargos</h3>${this.jobs()}</div>`,
      'dim',
    );
  },

  moves() {
    const T = this.app.input,
      k = (a) => (T.touch.on ? `<kbd>${T.label(a)}</kbd>` : this.cap(a)),
      u = this.app.game.player.unit;
    this.panel(
      `<div class="sheet"><h2>Maniobras y combos</h2><div class="keys moves">${MOVES(k)
        .map(([n, t]) => `<p><b>${n}</b>${t}</p>`)
        .join('')}${u.skills.map((s, i) => `<p><b>${s.name}</b>${k('skill' + (i + 1))} ${s.text}</p>`).join('')}</div><button class="go back" data-go="pause" autofocus>Volver</button></div>`,
      'dim',
    );
  },

  continuePrompt(g) {
    this.guard = 0.6;
    this.panel(
      `<div class="sheet small"><h2>Unidad perdida</h2><p>Te ${g.continues === 1 ? 'queda 1 continuación' : `quedan ${g.continues} continuaciones`}. Sigues en esta oleada con tres vidas y pierdes el 40 % de la puntuación.</p><div class="stack"><button class="go" data-go="continue" autofocus>Continuar</button><button data-go="giveup">Rendirse</button></div></div>`,
      'dim',
    );
  },

  results(g, r) {
    const S = g.stats,
      sv = g.survival,
      t = clock(g.time),
      G = r.graded,
      E = r.earned,
      ups = [
        ...(r.first ? [['Primera victoria de hoy', `+${fmt(DAILY.credits)} créditos`]] : []),
        ...E.levels.map((l) => [`Nivel de piloto ${l}`, `+${fmt(CAREER.credits)} créditos`]),
        ...E.levels.flatMap((l) => opensAt(l).map((t) => [t, 'Nuevo'])),
        ...E.mastery.map(([l, t]) => [`Maestría ${l} de ${g.player.unit.name}`, t]),
        ...E.jobs.map((j) => [j.text, `+${fmt(j.credits)} créditos`]),
      ]
        .map(([a, b]) => `<li class="got prize"><i aria-hidden="true"></i><span>${a}</span><em>${b}</em></li>`)
        .join(''),
      news = [
        ...r.gain.won.map((c) => `<li class="got"><i aria-hidden="true"></i><span>${c.text}</span><em>+${fmt(REWARDS.credits)} créditos</em></li>`),
        ...r.gain.prizes.map((p) => `<li class="got prize"><i aria-hidden="true"></i><span>${p.kind} ${p.name}</span><em>En el hangar</em></li>`),
      ].join('');
    setTimeout(
      () => {
        this.guard = 0.6;
        $('#hud').hidden = true;
        this.c.clearRect(0, 0, 9999, 9999);
        this.panel(
          `<div class="sheet wide res"><div class="rank ${sv ? 'rS' : `r${r.rank}`}">${sv ? `${g.cleared}<small>${g.cleared === 1 ? 'oleada' : 'oleadas'}</small>` : r.rank}</div><div><h2>${r.win ? g.mission.win : sv ? 'Fin de la resistencia' : 'Misión fallida'}</h2>${r.why ? `<p>${r.why}</p>` : ''}<p class="big">${fmt(g.score)}${r.record ? ' <small>Nuevo récord</small>' : r.place ? ` <small>Puesto ${r.place} de tu tabla</small>` : ''}</p><h3>Carrera: +${fmt(r.earned.xp)} XP</h3>${this.level(r.earned.xp)}${ups ? `<ul class="goals">${ups}</ul>` : ''}${this.coming()}${news ? `<h3>Desafíos cumplidos</h3><ul class="goals">${news}</ul>` : ''}${G ? `<h3>${G.next ? `Te faltan ${G.missing} puntos para el rango ${G.next}` : 'Rango máximo'}</h3><dl class="bars grade">${G.parts.map((p) => `<dt>${p.label}</dt><dd><i style="width:${(p.got / p.max) * 100}%"></i></dd><dt>${Math.round(p.got)} de ${p.max}</dt>`).join('')}</dl>` : ''}<h3>Partida</h3><dl><dt>Tiempo</dt><dd>${t}</dd><dt>Bajas</dt><dd>${S.kills}</dd><dt>Multiplicador máximo</dt><dd>×${S.best}</dd><dt>Bajas en transformación</dt><dd>${S.tkills}</dd><dt>Oleadas perfectas</dt><dd>${S.perfect}</dd><dt>Maniobras de escuadrón</dt><dd>${S.maneuvers || 0}</dd>${r.rows.length ? r.rows.map((x) => `<dt>${x[0]}</dt><dd>${x[1]}, +${fmt(x[2])}</dd>`).join('') : `<dt>Precisión</dt><dd>${Math.round(r.acc * 100)} %</dd>`}<dt>Créditos ganados</dt><dd>+${fmt(r.credits)}</dd></dl><h3>Mejores partidas</h3>${this.table(g.mission.id, r.run)}${sv ? this.kit(g.kit) : ''}<h3>Encargos</h3>${this.jobs()}${r.win && g.mission.outro ? `<div class="lines">${g.mission.outro.map(([w, x]) => `<div class="line">${portrait(w)}<p><b style="color:${CAST[w].color}">${CAST[w].name}</b>${x}</p></div>`).join('')}</div>` : ''}<div class="row">${r.win && MISSIONS[g.mi + 1]?.ready ? `<button class="go" data-go="brief" data-v="${g.mi + 1}" autofocus>Misión ${MISSIONS[g.mi + 1].code}: ${MISSIONS[g.mi + 1].name}</button><button data-go="launch">Repetir misión</button>` : `<button class="go" data-go="launch" autofocus>${sv ? 'Otra partida' : r.win ? 'Repetir misión' : 'Reintentar'}</button>`}<button data-go="hangar">Hangar</button><button data-go="menu">Menú</button></div></div></div>`,
          'dim',
        );
      },
      r.win ? 900 : 1300,
    );
  },
};
