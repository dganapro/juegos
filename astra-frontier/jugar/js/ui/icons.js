// ICONOS de las acciones: los mismos en los botones táctiles, la barra de teclas y la pantalla Controles.
const I = {
  fire: '<circle cx="12" cy="12" r="6.5"/><path d="M12 1.5v6M12 16.5v6M1.5 12h6M16.5 12h6"/>',
  alt: '<path d="M20.5 3.5c-5 0-9 2.5-11 7l4 4c4.5-2 7-6 7-11zM9.5 10.500l-5 .5-2 3 5 .5M13.5 14.500l-.5 5-3 2-.5-5M6 18l-3 3"/>',
  jump: '<path d="M5 13l7-7 7 7M5 20l7-7 7 7"/>',
  roll: '<path d="M20 12a8 8 0 1 1-3-6.200M20.5 2.500l-3 3.5-4.3-1M8 12h8"/>',
  down: '<path d="M5 4l7 7 7-7M5 11l7 7 7-7"/>',
  dash: '<path d="M13 5l7 7-7 7M2 8h9M4 12h9M2 16h9"/>',
  melee: '<path d="M21 3l-1 5L9.5 18.500l-4-4L16 4zM3.5 13l7.5 7.500M6 18l-3.5 3.5"/>',
  shield: '<path d="M12 2.500l8 3v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10v-6zM12 7v9"/>',
  special: '<path d="M13.5 1.500L4 13.500h7L9.5 22.5 20 9.500h-7z"/>',
  skill1: '<path d="M12 2l2.6 7.400L22 12l-7.400 2.600L12 22l-2.600-7.400L2 12l7.400-2.600z"/>',
  skill2: '<path d="M19 4a10 10 0 1 0 1 14A8 8 0 1 1 19 4z"/>',
  next: '<path d="M3 8V3h5M16 3h5v5M21 16v5h-5M8 21H3v-5"/><circle cx="12" cy="12" r="3"/>',
  transform: '<path d="M12 2l8.5 5v10L12 22l-8.5-5V7zM8 10.500l4-3 4 3M8 15l4-3 4 3"/>',
  boost: '<path d="M4 5l7 7-7 7M12 5l7 7-7 7"/>',
  order: '<path d="M12 3l3.5 6h-7zM5 14l3.5 6h-7zM19 14l3.5 6h-7z"/>',
  squad: '<path d="M12 2v12M8.5 5.500L12 2l3.5 3.500M3 8v5c0 3 3 4 9 4s9-1 9-4V8M12 14v8M.8 10.500L3 8l2.200 2.500M18.8 10.500L21 8l2.200 2.500"/>',
  reload: '<path d="M4 12a8 8 0 1 0 2.5-5.800M4 3v5h5"/>',
  camera: '<path d="M2 7h12v10H2zM14 11l8-4v10l-8-4z"/>',
  radar: '<circle cx="12" cy="12" r="9.5"/><path d="M12 12l6-6M12 7a5 5 0 1 0 5 5"/>',
  move: '<path d="M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3"/>',
};
const SAME = { fwd: 'move', back: 'move', left: 'move', right: 'move', o1: 'order', o2: 'order', o3: 'order', m1: 'transform', m2: 'transform', m3: 'transform' };
export const icon = (a) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${I[a] || I[SAME[a]] || I.next}</svg>`;
