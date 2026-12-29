// NÚCLEO: utilidades, guardado y entrada (teclado, ratón, mando).
import { ACTIONS } from './data.js';
import { ASSIST, PAD, PAD_START, padName, stick } from './assist.js';
import { KEY, RESCUE, load, pack, put, unpack } from './save.js';

export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const smooth = (t) => t * t * (3 - 2 * t);
export const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const pick = (a) => a[(Math.random() * a.length) | 0];
export const angDiff = (a, b) => {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
};
export const DEG = Math.PI / 180;
export const fmt = (n) => Math.round(n).toLocaleString('es-CL');

// ---------- guardado ----------
const storage = () => {
  try {
    return localStorage;
  } catch {
    return null; // el navegador lo bloquea: se juega igual, sin guardar
  }
};
const loaded = load(storage());
export const save = loaded.save;
if (loaded.lost.length) console.info(`Guardado: ${loaded.from}, sin recuperar: ${loaded.lost.join(', ')}`);
export const isNew = loaded.from === 'nueva' && !loaded.lost.length;
export const persist = () => put(storage(), KEY, JSON.stringify(save));
export const exportSave = () => pack(save);
export const readSave = unpack;
// sustituye la partida; la anterior queda apartada. Hay que recargar para usarla
export const replaceSave = (next) => put(storage(), RESCUE, JSON.stringify(save)) && put(storage(), KEY, JSON.stringify(next));

// ---------- entrada ----------
// técnicas en el mando: el botón de la habilidad especial más otro
const CHORD = { skill1: 'melee', skill2: 'transform' };

// un arrastre del dedo gira más que el mismo recorrido del ratón, y más de lado que hacia arriba
const DRAG = { x: 3.6, y: 2.6 };
const GLIDE = 2.3; // giro por segundo con el dedo sostenido a un lado
// cómo se llama cada control en el dispositivo que se está usando
const TOUCH_NAME = {
  move: 'el pulgar izquierdo',
  look: 'el derecho',
  fire: 'mantén el botón grande',
  alt: 'el botón de misiles',
  boost: 'empuja la palanca hasta el borde',
  transform: 'toca una de las tres formas, arriba',
  melee: 'botón Espada',
  next: 'dos toques en la parte derecha',
  order: 'toca la orden, arriba a la izquierda',
  jump: 'botón Saltar',
  down: 'botón Dash',
  shield: 'mantén Dash',
  back: 'palanca atrás',
  special: 'botón Especial',
  skill1: 'botón de la técnica 1',
  skill2: 'botón de la técnica 2',
  squad: 'botón Maniobra',
};

// con el avión en la palanca cambian dos controles
const PLANE_NAME = { boost: 'mantén el botón Turbo', back: 'palanca arriba', jump: 'botón Tonel' };

export class Input {
  constructor(el) {
    this.el = el;
    this.keys = new Set();
    this.hit = new Set();
    this.dx = 0;
    this.dy = 0;
    this.active = false;
    this.locked = false;
    this.edge = { x: 0, y: 0 };
    this.pad = null;
    this.padPrev = [];
    this.padHit = new Set();
    this.keep = false; // en la parada de impacto se guarda lo pulsado hasta que el juego sigue
    this.stick = { x: 0, y: 0 };
    this.capture = null;
    this.capturePad = null; // espera un botón del mando para asignarlo
    this.usingPad = false;
    this.rumbleT = 0;
    // lo llena ui/touch.js: acciones pulsadas, palanca y arrastre para apuntar
    this.touch = { on: false, held: new Set(), hit: new Set(), x: 0, y: 0, dx: 0, dy: 0, turn: 0, plane: false }; // plane: la palanca pilota el avión
    addEventListener('keydown', (e) => {
      if (this.capture) {
        e.preventDefault();
        const c = this.capture;
        this.capture = null;
        c(e.code === 'Escape' ? null : e.code);
        return;
      }
      if (!this.active) return;
      if (['Tab', 'Space', 'F1', 'F3'].includes(e.code) || e.code.startsWith('Arrow')) e.preventDefault();
      if (!e.repeat) {
        this.keys.add(e.code);
        this.hit.add(e.code);
        this.usingPad = false;
      }
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    addEventListener('mousedown', (e) => {
      if (this.capture) {
        e.preventDefault();
        const c = this.capture;
        this.capture = null;
        c('Mouse' + e.button);
        return;
      }
      if (!this.active || this.touch.on) return;
      this.usingPad = false;
      this.keys.add('Mouse' + e.button);
      this.hit.add('Mouse' + e.button);
      if (!this.locked) this.lock();
    });
    addEventListener('mouseup', (e) => this.keys.delete('Mouse' + e.button));
    addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mousemove', (e) => {
      if (!this.active || this.touch.on) return;
      this.dx += clamp(e.movementX, -160, 160);
      this.dy += clamp(e.movementY, -160, 160);
      // sin captura de puntero: girar al acercarse al borde
      const nx = (e.clientX / innerWidth) * 2 - 1,
        ny = (e.clientY / innerHeight) * 2 - 1,
        f = (v) => (Math.sign(v) * Math.max(0, Math.abs(v) - 0.45)) / 0.55;
      this.edge.x = f(nx);
      this.edge.y = f(ny);
    });
    document.addEventListener('pointerlockchange', () => {
      const was = this.locked;
      this.locked = document.pointerLockElement === el;
      if (was && !this.locked) this.onUnlock?.();
    });
  }
  lock() {
    if (this.touch.on) return;
    try {
      // sin aceleración del sistema: hay navegadores que no lo admiten y entonces se captura como siempre
      const plain = () => this.el.requestPointerLock?.()?.catch?.(() => {});
      if (!save.settings.raw) return plain();
      this.el.requestPointerLock?.({ unadjustedMovement: true })?.catch?.((e) => e.name === 'NotSupportedError' && plain());
    } catch {
      /* visor sin captura */
    }
  }
  unlock() {
    if (this.locked) document.exitPointerLock();
  }
  code(a) {
    return save.settings.binds[a] || ACTIONS[a][1];
  }
  // dispositivo que se está usando: decide cuánta ayuda recibe la mira
  get device() {
    return this.touch.on ? 'touch' : this.usingPad ? 'pad' : 'mouse';
  }
  get assist() {
    return ASSIST[save.settings.assist];
  }
  padButton(a) {
    return save.settings.pad[a] ?? PAD[a];
  }
  // rótulo corto para una tecla dibujada
  cap(a) {
    if (a === 'squad' && this.usingPad) return `${this.cap('boost')} + ${this.cap('special')}`;
    if (this.usingPad && CHORD[a]) return `${this.cap('special')}+${this.cap(CHORD[a])}`;
    if (this.usingPad && a === 'back') return 'stick atrás';
    return this.usingPad && this.padButton(a) !== undefined ? padName(this.padButton(a), this.pad?.id) : keyName(this.code(a));
  }
  // vibración del mando o del teléfono, de 0 a 1
  rumble(n, ms = 120) {
    if (!save.settings.rumble || !this.active) return;
    const now = performance.now();
    if (now < this.rumbleT) return;
    this.rumbleT = now + ms;
    if (this.touch.on) navigator.vibrate?.(Math.round(10 + n * 45));
    else if (this.usingPad)
      this.pad?.vibrationActuator
        ?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: clamp(n), weakMagnitude: clamp(n * 0.7) })
        ?.catch?.(() => {});
  }
  label(a) {
    if (this.touch.on) return (this.touch.plane && PLANE_NAME[a]) || TOUCH_NAME[a];
    if (this.usingPad) {
      if (a === 'move') return 'el stick izquierdo';
      if (a === 'look') return 'el stick derecho';
      return { 10: 'pulsa el stick izquierdo', 11: 'pulsa el stick derecho' }[this.padButton(a)] || this.cap(a);
    }
    if (a === 'move') return ['fwd', 'left', 'back', 'right'].map((k) => keyName(this.code(k))).join(' ');
    if (a === 'look') return 'el ratón';
    return { Mouse0: 'clic izquierdo', Mouse2: 'clic derecho' }[this.code(a)] || keyName(this.code(a));
  }
  poll() {
    const p = [...(navigator.getGamepads?.() || [])].find(Boolean);
    this.pad = p || null;
    if (!this.keep) this.padHit.clear();
    if (p)
      p.buttons.forEach((b, i) => {
        if (b.pressed && !this.padPrev[i]) {
          this.padHit.add(i);
          this.usingPad = true;
        }
        this.padPrev[i] = b.pressed;
      });
    // sin mando conectado, las teclas en pantalla y las ayudas vuelven a las del ratón
    if (!p) return void (this.usingPad = false);
    // solo cuenta el empujón: un eje que descansa en su extremo no cambia de dispositivo
    const push = p.axes.some((v) => Math.abs(v) > 0.5);
    if (push && !this.padPush) this.usingPad = true;
    this.padPush = push;
    if (this.capturePad && this.padHit.size) {
      const c = this.capturePad,
        [i] = this.padHit;
      this.capturePad = null;
      this.padHit.clear();
      c(i === PAD_START ? null : i);
    }
  }
  // un paso de menú por pulsación de la cruceta o empujón del stick izquierdo
  padStep() {
    const o = {};
    for (const [k, axis, less, more] of [
      ['x', 0, 14, 15],
      ['y', 1, 12, 13],
    ]) {
      const v = this.pad?.axes[axis] || 0,
        s = Math.abs(v) > (this.stick[k] ? 0.35 : 0.6) ? Math.sign(v) : 0;
      o[k] = this.padHit.has(more) ? 1 : this.padHit.has(less) ? -1 : s !== this.stick[k] ? s : 0;
      this.stick[k] = s;
    }
    return o;
  }
  down(a) {
    return this.touch.held.has(a) || this.keys.has(this.code(a)) || !!this.pad?.buttons[this.padButton(a)]?.pressed;
  }
  padHeld(a) {
    return !!this.pad?.buttons[this.padButton(a)]?.pressed;
  }
  // la habilidad especial sale al pulsar; en el mando, al soltar sin haber usado una técnica
  special() {
    const held = this.padHeld('special'),
      was = this.padHit.has(this.padButton('special')) || this.spWas;
    if (held && !this.spWas) this.spUsed = this.padHeld('boost'); // con el impulso es la maniobra del escuadrón
    if (held && Object.values(CHORD).some((k) => this.padHit.has(this.padButton(k)))) this.spUsed = true;
    this.spWas = held;
    return this.touch.hit.has('special') || this.hit.has(this.code('special')) || (was && !held && !this.spUsed);
  }
  pressed(a) {
    const pad = this.padHit.has(this.padButton(CHORD[a] || a)),
      chord = this.padHeld('special');
    if (CHORD[a]) return this.touch.hit.has(a) || this.hit.has(this.code(a)) || (pad && chord);
    if (chord && Object.values(CHORD).includes(a)) return this.touch.hit.has(a) || this.hit.has(this.code(a));
    return this.touch.hit.has(a) || this.hit.has(this.code(a)) || this.padHit.has(this.padButton(a));
  }
  // dos botones del mando a la vez; gasta la pulsación para que no haga además su acción suelta
  chord(held, a) {
    const b = this.padButton(a);
    if (!this.pad?.buttons[this.padButton(held)]?.pressed || !this.padHit.has(b)) return false;
    this.padHit.delete(b);
    return true;
  }
  // stick izquierdo (0) o derecho (2)
  axes(i, curve) {
    return stick(this.pad?.axes[i] || 0, this.pad?.axes[i + 1] || 0, save.settings.dead, curve);
  }
  move() {
    const p = this.axes(0);
    return {
      x: clamp((this.down('right') ? 1 : 0) - (this.down('left') ? 1 : 0) + p.x + this.touch.x, -1, 1),
      y: clamp((this.down('fwd') ? 1 : 0) - (this.down('back') ? 1 : 0) - p.y + this.touch.y, -1, 1),
    };
  }
  // hold: con un enemigo en la mira, el dedo sostenido deja de girar
  look(dt, hold) {
    const s = save.settings,
      k = 0.0021 * s.sens;
    let x = this.dx * k,
      y = this.dy * k;
    if (!this.locked && !this.usingPad && !this.touch.on) {
      x += this.edge.x * 2 * dt;
      y += this.edge.y * 1.4 * dt;
    }
    const p = this.axes(2, s.curve);
    x += p.x * 2.6 * s.sens * dt;
    y += p.y * 1.9 * s.sens * dt;
    x += this.touch.dx * k * DRAG.x;
    y += this.touch.dy * k * DRAG.y;
    if (!hold) x += this.touch.turn * GLIDE * s.sens * dt;
    this.dx = this.dy = this.touch.dx = this.touch.dy = 0;
    return { x, y: s.invert ? -y : y };
  }
  end() {
    if (this.keep) return;
    this.hit.clear();
    this.touch.hit.clear();
  }
  clear() {
    this.keep = false;
    this.keys.clear();
    this.hit.clear();
    Object.assign(this.touch, { x: 0, y: 0, dx: 0, dy: 0, turn: 0 });
    this.touch.held.clear();
    this.touch.hit.clear();
    this.onClear?.();
    this.dx = this.dy = 0;
    this.edge.x = this.edge.y = 0;
  }
}
export const keyName = (c) =>
  ({
    Mouse0: 'Clic izq.',
    Mouse1: 'Clic central',
    Mouse2: 'Clic der.',
    Space: 'Espacio',
    ShiftLeft: 'Shift',
    ShiftRight: 'Shift der.',
    Tab: 'Tab',
    ControlLeft: 'Ctrl',
    AltLeft: 'Alt',
  })[c] || c.replace(/^(Key|Digit)/, '');
