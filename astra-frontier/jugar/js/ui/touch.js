// TÁCTIL: palanca flotante a la izquierda, zona de apuntado a la derecha y botones de acción.
// No conoce el juego: solo llena `input.touch`, que Input suma al teclado y al mando.
import { WEAPONS } from '../data.js';
import { clamp, save, persist } from '../core.js';
import { TOUCH_BUTTONS } from '../assist.js';
import { native } from '../native.js';
import { icon } from './icons.js';

const $ = (s) => document.querySelector(s);
const RADIUS = 52; // recorrido de la palanca, en píxeles
const TURN = { dead: 30, full: 90 }; // desde dónde el dedo sostenido sigue girando, y dónde gira al máximo
const TAP = { time: 220, gap: 340, move: 12 }; // toque corto y espera entre los dos toques
const GUARD = 0.22; // segundos con Dash pulsado para levantar el escudo
const RING = (w) => `<svg class="ring" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="${50 - w / 2}" stroke-width="${w}"/><circle cx="50" cy="50" r="${50 - w / 2}" stroke-width="${w}" pathLength="1" stroke-dasharray="1 1"/></svg>`;
const EDGE = 1.3; // empujarla más allá del borde activa el impulso

export class Touch {
  constructor(app) {
    this.app = app;
    this.t = app.input.touch;
    this.fingers = new Map();
    this.stick = $('#stick');
    this.last = {};
    document.querySelectorAll('#touch button[data-act]').forEach((b) => b.insertAdjacentHTML('afterbegin', (b.id === 't-pause' ? '' : RING(b.id === 't-fire' ? 5 : 7.5)) + icon(b.dataset.act)));
    this.layout();
    addEventListener('resize', () => this.layout());
    if (matchMedia('(hover:none) and (pointer:coarse)').matches) this.use(true);
    // manda el último dispositivo usado: un portátil táctil puede alternar
    addEventListener('pointerdown', (e) => this.use(e.pointerType !== 'mouse'), true);
    addEventListener('keydown', () => this.use(false), true);
    addEventListener('pointerdown', (e) => this.down(e));
    addEventListener('pointermove', (e) => this.move(e));
    for (const n of ['pointerup', 'pointercancel']) addEventListener(n, (e) => this.up(e));
    matchMedia('(orientation:portrait)').addEventListener('change', (e) => e.matches && this.t.on && app.pause());
  }
  // tamaño, opacidad y posiciones elegidas. --x y --y son el centro del botón desde la esquina inferior derecha
  layout() {
    const s = save.settings,
      box = $('#touch'),
      // en una pantalla baja, un tamaño mayor taparía el radar
      k = (this.k = Math.min(s.touchSize, Math.max(1, innerHeight / 330)));
    document.body.classList.toggle('simple', s.simple);
    box.style.setProperty('--k', k);
    box.style.setProperty('--alpha', s.touchAlpha);
    if (!s.planeStick) this.plane(false);
    for (const id of TOUCH_BUTTONS) {
      const b = $(`#t-${id}`),
        p = s.layout[id];
      if (!p) {
        b.style.removeProperty('--x');
        b.style.removeProperty('--y');
        if (id === 'down') for (const k of ['--x', '--y']) $('#t-boost').style.removeProperty(k);
        continue;
      }
      // guardado en otra pantalla: nunca queda fuera de esta
      const m = parseFloat(getComputedStyle(b).getPropertyValue('--d')) / 2;
      b.style.setProperty('--x', `${clamp(p.x, m, Math.max(m, innerWidth / k - m))}px`);
      b.style.setProperty('--y', `${clamp(p.y, m, Math.max(m, innerHeight / k - m))}px`);
      // Turbo ocupa el sitio de Dash: nunca se ven a la vez
      if (id === 'down') for (const k of ['--x', '--y']) $('#t-boost').style.setProperty(k, b.style.getPropertyValue(k));
    }
  }
  // editor: cada botón se arrastra a su sitio
  edit(on) {
    document.body.classList.toggle('edit', on);
    this.editing = on;
    this.drag = null;
    if (on) this.icons(1);
  }
  editDown(e) {
    const b = e.target.closest('#touch button');
    if (!b || !TOUCH_BUTTONS.includes(b.dataset.act)) return;
    e.preventDefault();
    const r = b.getBoundingClientRect();
    this.drag = { b, id: e.pointerId, dx: e.clientX - r.x - r.width / 2, dy: e.clientY - r.y - r.height / 2 };
    b.classList.add('on');
  }
  editMove(e) {
    const d = this.drag;
    if (d?.id !== e.pointerId) return;
    const right = parseFloat(getComputedStyle($('#t-inset')).width) || 0;
    save.settings.layout[d.b.dataset.act] = {
      x: Math.max(0, Math.round((innerWidth - right - e.clientX + d.dx) / this.k)),
      y: Math.max(0, Math.round((innerHeight - e.clientY + d.dy) / this.k)),
    };
    this.layout();
  }
  editUp(e) {
    if (this.drag?.id !== e.pointerId) return;
    this.drag.b.classList.remove('on');
    this.drag = null;
    persist();
  }
  // el gesto de «saltar» y «bajar» cambia con la forma
  icons(mode) {
    if (this.last.mode === mode) return;
    this.last.mode = mode;
    $('#t-jump .ic').outerHTML = icon(mode === 0 ? 'roll' : 'jump');
    $('#t-down .ic').outerHTML = icon(mode === 2 ? 'dash' : 'down');
  }
  // anillo de un botón: de 0 a 1
  ring(id, v) {
    v = Math.round(clamp(v) * 48) / 48;
    if (this.last[id] === v) return;
    this.last[id] = v;
    $(id).querySelector('.ring circle:last-child').setAttribute('stroke-dasharray', `${v} 1`);
  }
  show(id, on) {
    if (this.last['show' + id] === on) return;
    this.last['show' + id] = on;
    $(id).classList.toggle('show', on);
  }
  use(on) {
    if (this.t.on === on) return;
    this.t.on = on;
    document.body.classList.toggle('touch', on);
    if (!on) this.release();
  }
  down(e) {
    if (this.editing) return this.editDown(e);
    if (e.pointerType === 'mouse' || !this.app.input.active) return;
    if (e.target.closest('#screen,#hint button')) return;
    e.preventDefault();
    const act = e.target.closest('[data-act]')?.dataset.act,
      f = { x: e.clientX, y: e.clientY, act, ox: e.clientX, t: e.timeStamp, last: e.timeStamp, way: 0 };
    this.t.hit.add('tap');
    if (act === 'pause') return this.app.pause();
    if (act) {
      this.t.held.add(act);
      this.t.hit.add(act);
      this.app.input.rumble(0, 30);
      // el dedo del disparo también apunta
      f.aim = act === 'fire' || act === 'alt';
      // las formas usan esa misma clase para señalar la activa
      f.el = e.target.closest('#touch [data-act]');
      f.el?.classList.add('on');
    } else if (e.clientX < innerWidth * 0.42 && ![...this.fingers.values()].some((o) => o.stick)) {
      f.stick = true;
      f.x = clamp(f.x, RADIUS + 16, innerWidth);
      f.y = clamp(f.y, 0, innerHeight - RADIUS - 16);
      this.drawStick(f.x, f.y, 0, 0);
    } else f.aim = true;
    this.fingers.set(e.pointerId, f);
  }
  move(e) {
    if (this.editing) return this.editMove(e);
    const f = this.fingers.get(e.pointerId);
    if (!f) return;
    const dx = e.clientX - f.x,
      dy = e.clientY - f.y;
    if (f.stick) {
      const l = Math.hypot(dx, dy) / RADIUS,
        k = l > 1 ? 1 / l : 1;
      this.t.x = (dx / RADIUS) * k;
      this.t.y = (-dy / RADIUS) * k;
      if (l < 0.18) this.t.x = this.t.y = 0;
      // en el avión acelera su botón: llevar la palanca a fondo es virar a tope
      if (!this.t.plane) this.boost(l > EDGE);
      this.drawStick(f.x, f.y, dx * k, dy * k);
    } else if (f.aim) {
      const easy = save.settings.easyTurn,
        d = Math.hypot(dx, dy),
        // un gesto rápido gira más que uno lento del mismo largo
        gain = easy ? 1 + clamp((d / Math.max(8, e.timeStamp - f.last) - 0.35) / 1.2) * 0.8 : 1;
      this.t.dx += dx * gain;
      this.t.dy += dy * gain;
      f.x = e.clientX;
      f.y = e.clientY;
      f.last = e.timeStamp;
      f.way += d;
      // el punto de partida sigue al dedo: para cambiar de lado basta un recorrido corto
      f.ox = clamp(f.ox, f.x - TURN.full, f.x + TURN.full);
      const off = f.x - f.ox;
      f.turn = easy ? Math.sign(off) * clamp((Math.abs(off) - TURN.dead) / (TURN.full - TURN.dead)) : 0;
      this.turn();
    }
  }
  up(e) {
    if (this.editing) return this.editUp(e);
    const f = this.fingers.get(e.pointerId);
    if (!f) return;
    this.fingers.delete(e.pointerId);
    if (f.act) {
      this.t.held.delete(f.act);
      f.el?.classList.remove('on');
      if (f.act === 'down') this.t.held.delete('shield');
    } else if (f.aim) this.tap(f, e.timeStamp);
    this.turn();
    if (f.stick) {
      this.t.x = this.t.y = 0;
      if (!this.t.plane) this.boost(false);
      this.restStick();
    }
  }
  // giro sostenido del dedo que apunta; con dos, manda el que más se aparta
  turn() {
    this.t.turn = [...this.fingers.values()].reduce((a, f) => (Math.abs(f.turn || 0) > Math.abs(a) ? f.turn : a), 0);
  }
  // dos toques cortos en la zona de apuntar eligen objetivo
  tap(f, now) {
    if (now - f.t > TAP.time || f.way > TAP.move) return void (this.tapT = 0);
    if (this.tapT && now - this.tapT < TAP.gap) {
      this.t.hit.add('next');
      this.tapT = 0;
    } else this.tapT = now;
  }
  boost(on) {
    this.t.held[on ? 'add' : 'delete']('boost');
    this.stick.classList.toggle('boost', on);
  }
  // al pausar o morir, ningún dedo queda pulsando
  release() {
    for (const f of this.fingers.values()) f.el?.classList.remove('on');
    this.fingers.clear();
    this.t.held.delete('shield');
    this.t.turn = 0;
    this.boost(false);
    this.restStick();
  }
  // sin dedo, la palanca descansa tenue en su esquina: se ve dónde va el pulgar
  restStick() {
    this.stick.classList.add('rest');
    this.stick.style.transform = '';
    this.stick.firstElementChild.style.transform = '';
  }
  drawStick(x, y, dx, dy) {
    this.stick.classList.remove('rest');
    this.stick.style.transform = `translate(${x}px,${y}px)`;
    this.stick.firstElementChild.style.transform = `translate(${dx}px,${dy}px)`;
  }
  // en Interceptor la palanca pilota el avión entero y aparece Turbo
  plane(on) {
    if (this.t.plane === on) return;
    this.t.plane = on;
    document.body.classList.toggle('plane', on);
    this.boost([...this.fingers.values()].some((f) => f.act === 'boost'));
  }
  // rótulos y munición de los botones según la forma
  draw(ui, g) {
    const P = g.player,
      s = P.spec,
      n = (id) => (P.reloadT[id] > 0 ? '…' : P.ammo[id]);
    ui.set('#t-fire b', WEAPONS[s.primary].name);
    ui.set('#t-fire i', save.settings.autofire ? `Auto ${n(s.primary)}` : String(n(s.primary)));
    const load = (id) => (P.reloadT[id] > 0 ? 1 - P.reloadT[id] / WEAPONS[id].reload : P.ammo[id] / WEAPONS[id].mag),
      dodge = P.dodgeCd > 0 ? 1 - P.dodgeCd / (P.mech.dodge.time + P.mech.dodge.cooldown) : 1;
    this.plane(P.mode === 0 && this.t.on && save.settings.planeStick);
    this.icons(P.mode);
    this.ring('#t-boost', P.energy / 100);
    this.ring('#t-fire', load(s.primary));
    this.ring('#t-alt', load(s.secondary));
    this.ring('#t-jump', P.mode === 0 ? dodge : 1);
    this.ring('#t-down', P.mode === 2 ? dodge : 1);
    this.ring('#t-shield', P.energy / 100);
    this.ring('#t-special', P.overdrive > 0 ? P.overdrive / P.mech.overdrive.time : P.gauge / 100);
    // se enciende con un enemigo en la mira, y «Objetivo» mientras sigues a uno
    ui.lit('#t-fire', !!P.aimed);
    ui.lit('#t-next', !!P.chosen);
    ui.set('#t-alt b', WEAPONS[s.secondary].short || WEAPONS[s.secondary].name);
    ui.set('#t-alt i', String(n(s.secondary)));
    ui.set('#t-jump b', ['Tonel', 'Subir', 'Saltar'][P.mode]);
    ui.set('#t-down b', ['', 'Bajar', 'Dash'][P.mode]);
    ui.set('#t-down i', P.mode === 2 ? 'Escudo' : '');
    // Dash mantenido levanta el escudo
    for (const f of this.fingers.values())
      if (f.act === 'down' && P.mode === 2 && g.time - (f.from ??= g.time) > GUARD) this.t.held.add('shield');
    P.unit.skills.forEach((k, i) => {
      const cd = P.skillCd[i];
      ui.set(`#t-skill${i + 1} b`, k.name.split(' ')[0]);
      ui.set(`#t-skill${i + 1} i`, cd > 0 ? String(Math.ceil(cd)) : '');
      this.ring(`#t-skill${i + 1}`, 1 - cd / k.cd);
      $(`#t-skill${i + 1}`).classList.toggle('wait', cd > 0);
    });
    ui.set('#t-special i', P.overdrive > 0 ? 'Activo' : P.gauge >= 100 ? 'Listo' : `${Math.floor(P.gauge)} %`);
    const S = g.squad;
    ui.set('#t-squad b', S.active?.name || S.spec.name);
    ui.set('#t-squad i', S.active ? 'Activa' : S.ready ? 'Lista' : `${Math.floor(S.sync)} %`);
    this.ring('#t-squad', S.active ? 1 - S.active.t / S.active.time : S.sync / 100);
    if (this.squad !== S.ready) $('#t-squad').classList.toggle('ready', (this.squad = S.ready));
    // con «Menos botones», Especial y Maniobra salen solo cuando sirven
    this.show('#t-special', P.gauge >= 100 || P.overdrive > 0);
    this.show('#t-squad', S.ready || !!S.active);
    const ready = P.gauge >= 100 && !(P.overdrive > 0);
    if (this.ready !== ready) $('#t-special').classList.toggle('ready', (this.ready = ready));
  }
  // pantalla completa en horizontal; iPhone no lo permite y se juega igual. El APK ya abre así
  async full() {
    if (native || !this.t.on || document.fullscreenElement) return;
    try {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      await screen.orientation.lock('landscape');
    } catch {
      /* el navegador no lo permite */
    }
  }
}
