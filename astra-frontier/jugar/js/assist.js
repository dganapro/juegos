// AYUDAS DE CONTROL: niveles, ajustes finos y nombres de los botones. Sin navegador ni Three.js.
// cone: cuánto se abre la mira asistida. slow: freno de la mira sobre un enemigo. pull: fuerza del imán.
// turn: parte del movimiento del enemigo que la vista acompaña sola mientras dura el imán.
// El ratón es más preciso que un stick o un dedo: recibe menos ayuda en cada nivel.
export const ASSIST = {
  facil: {
    label: 'Fácil',
    text: 'La mira sigue al enemigo y el arma dispara sola cuando lo tienes centrado.',
    cone: { mouse: 1.5, pad: 1.9, touch: 2.1 },
    slow: { mouse: 0.8, pad: 0.5, touch: 0.5 },
    pull: { mouse: 3, pad: 4.5, touch: 4.5 },
    turn: 0.85,
  },
  normal: {
    label: 'Equilibrado',
    text: 'Una ayuda suave con mando y pantalla táctil. Con ratón apuntas tú.',
    cone: { mouse: 1, pad: 1.35, touch: 1.6 },
    slow: { mouse: 1, pad: 0.65, touch: 0.65 },
    pull: { mouse: 0, pad: 1.8, touch: 1.8 },
    turn: 0.45,
  },
  pro: {
    label: 'Pro player',
    text: 'Sin imán ni freno, mira exigente y ratón directo, sin la aceleración del sistema.',
    cone: { mouse: 0.45, pad: 0.6, touch: 0.7 },
    slow: { mouse: 1, pad: 1, touch: 1 },
    pull: { mouse: 0, pad: 0, touch: 0 },
    turn: 0,
  },
};
// elegir un nivel también deja estos ajustes; después se pueden cambiar por separado
export const PRESET = {
  facil: { autofire: true, raw: false, easyTurn: true },
  normal: { autofire: false, raw: false, easyTurn: true },
  pro: { autofire: false, raw: true, easyTurn: false },
};

// ajustes con deslizador: mínimo, máximo, paso y valor inicial
export const TUNE = {
  sensAim: [0.2, 1.2, 0.05, 0.6],
  curve: [1, 3, 0.1, 1.6],
  dead: [0.05, 0.4, 0.01, 0.16],
  touchSize: [0.8, 1.3, 0.05, 1],
  touchAlpha: [0.3, 1, 0.05, 0.9],
};

// botón del mando de cada acción (numeración estándar del navegador)
export const PAD = {
  fire: 7,
  alt: 6,
  jump: 0,
  down: 1,
  melee: 2,
  transform: 3,
  boost: 4,
  special: 5,
  next: 11,
  order: 10,
  camera: 8,
  reload: 13,
  shield: 12,
  m1: 14,
  m2: 15,
};
export const PAD_START = 9; // siempre pausa: no se puede asignar
export const PAD_BUTTONS = 16;
const XBOX = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3', '↑', '↓', '←', '→'];
const SONY = ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3', '↑', '↓', '←', '→'];
export const isSony = (id = '') => /054c|dualshock|dualsense|playstation/i.test(id);
export const padName = (i, id) => (isSony(id) ? SONY : XBOX)[i] ?? `Botón ${i + 1}`;

// botones táctiles que el jugador puede mover
export const TOUCH_BUTTONS = ['fire', 'alt', 'jump', 'down', 'melee', 'shield', 'special', 'next', 'skill1', 'skill2', 'squad'];

// zona muerta circular y curva: movimientos finos cerca del centro sin perder el giro máximo
export function stick(x, y, dead, curve = 1) {
  const l = Math.hypot(x, y);
  if (l <= dead) return { x: 0, y: 0 };
  const k = Math.min(1, (l - dead) / (0.97 - dead)) ** curve / l;
  return { x: x * k, y: y * k };
}
