// DATOS DEL JUEGO: todo el balance vive aquí. Ningún sistema lleva números de diseño fijos.
export const MODES = ['interceptor', 'asalto', 'titan'];

export const MECH = {
  id: 'AX-01',
  name: 'ASTRA',
  hp: 1000,
  energy: 100,
  energyRegen: 20,
  energyDelay: 0.7,
  modes: {
    interceptor: {
      label: 'Interceptor',
      speed: 78,
      boost: 150,
      brake: 42,
      accel: 2.4,
      turn: 3.0,
      foot: 3.0,
      radius: 3.4,
      cam: { dist: 21, up: 5.6, side: 0, fov: 66 },
      boostCost: 15,
      primary: 'vulcan',
      secondary: 'misiles',
    },
    asalto: {
      label: 'Asalto',
      speed: 44,
      boost: 88,
      accel: 5,
      turn: 9,
      foot: 5.6,
      radius: 3.4,
      cam: { dist: 28, up: 9.5, side: 8.5, fov: 64 },
      boostCost: 20,
      primary: 'rifle',
      secondary: 'misiles',
    },
    titan: {
      label: 'Titán',
      speed: 25,
      boost: 58,
      accel: 7,
      turn: 10,
      foot: 7.8,
      radius: 3.0,
      jump: 44,
      gravity: 58,
      thrust: 92,
      cam: { dist: 25, up: 5.6, side: 6.6, fov: 62 },
      boostCost: 17,
      primary: 'rifleT',
      secondary: 'canon',
    },
  },
  transform: {
    normal: 0.56,
    quick: 0.32,
    keep: 0.55, // parte de la velocidad que conserva al frenar en Asalto si llega con impulso
    bonusTime: 3,
    bonusDamage: 1.3,
    techCooldown: 3.5,
    slamDamage: 90,
    slamRadius: 34,
  },
  overdrive: { time: 9, speed: 1.3, rate: 1.7, perDamage: 0.02, perKill: 5 },
  // dash con invulnerabilidad: sale de golpe, se apaga y se encadena; safe: segundos sin recibir daño
  dodge: { cost: 18, time: 0.4, speed: 150, cooldown: 0.5, safe: 0.3, chain: 3, carry: 0.16 },
  // arranque del impulso: k multiplica la velocidad de impulso un instante
  burst: { cost: 6, k: 1.55, cooldown: 0.34, hang: 0.24 },
  // saltos y caídas de Titán: fall acelera la bajada y cut acorta el salto al soltar el botón
  air: { fall: 1.5, cut: 2.1, terminal: 105, jump: 40, kick: 20, cost: 12, coyote: 0.12, dive: 105, diveDamage: 55, diveRadius: 20, heavy: 46 },
  turnback: { time: 0.55, cost: 16 },
  // el avión con la palanca (celular). yaw y pitch: giro por segundo a fondo; level: cuánto se endereza al soltar;
  // lead: segundos que el morro se adelanta a la cámara; boost: velocidad del Turbo; look: segundos que respeta la vista movida con el otro dedo
  stick: { yaw: 1.9, pitch: 1.25, max: 1.1, level: 1.1, lead: 0.2, boost: 1.15, slip: 10, dist: 18.5, look: 1.2, loop: 0.6 },
  // persecución en Interceptor: near y far, distancia de caza; angle, medio cono; hold, separación que mantiene
  chase: { near: 25, far: 230, angle: 0.24, time: 1.3, lose: 0.8, hold: 75, damage: 1.3, lock: 2 },
  // viraje cerrado: turn multiplica el giro; speed, velocidad a la que cae
  hardTurn: { turn: 2.5, speed: 62, cost: 14 },
  // enjambre al cambiar de forma: each misiles por blanco fijado
  swarm: { each: 2, max: 20, gap: 0.03, damage: 0.65 },
  shield: { reduce: 0.85, cost: 0.1 },
  // clip: animación. push y lift empujan al enemigo. guard multiplica el daño a la guardia. stop: parada de impacto.
  // turn: plano del corte. next: golpe que sigue. free: fracción del golpe desde la que se encadena
  melee: {
    range: 17,
    lunge: 48,
    link: 0.6,
    moves: {
      l1: { clip: 1, time: 0.32, damage: 65, push: 16, stun: 0.7, stop: 0.04, turn: [-1.87, 0.32], next: 'l2' },
      l2: { clip: 2, time: 0.32, damage: 70, push: 16, stun: 0.7, stop: 0.04, turn: [-1.27, 0.32], next: 'l3' },
      l3: { clip: 1, time: 0.3, damage: 75, push: 18, stun: 0.8, stop: 0.05, turn: [-2.2, 0.32], next: 'l4' },
      l4: { clip: 3, time: 0.55, damage: 165, push: 85, stun: 1, stop: 0.1, guard: 1.6, turn: [0, -1], big: true, next: 'l1' },
      rush: { clip: 2, time: 0.4, damage: 110, push: 34, stun: 0.9, stop: 0.07, guard: 1.4, lunge: 80, turn: [-1.45, 0.32], big: true, next: 'l2' },
      up: { clip: 3, time: 0.42, damage: 80, push: 4, lift: 50, stun: 1.3, stop: 0.07, turn: [0, 0.4], big: true, rise: 46, next: 'a1' },
      a1: { clip: 1, time: 0.3, damage: 65, push: 6, lift: 12, stun: 1, stop: 0.04, turn: [-1.87, 0.32], air: true, next: 'a2' },
      a2: { clip: 2, time: 0.3, damage: 70, push: 6, lift: 12, stun: 1, stop: 0.04, turn: [-1.1, 0.32], air: true, next: 'a3' },
      a3: { clip: 3, time: 0.5, damage: 150, push: 12, lift: -120, stun: 1.2, stop: 0.1, guard: 1.6, turn: [0, -1], big: true, air: true, next: 'a1' },
    },
    // remate a quemarropa: arma secundaria en mitad de un combo
    blast: { damage: 130, radius: 18, guard: 3, push: 95, stun: 1.2, recoil: 34, cool: 0.7 },
  },
};

export const WEAPONS = {
  vulcan: {
    name: 'Vulcan',
    damage: 9,
    rate: 16,
    speed: 420,
    mag: 120,
    reload: 1.3,
    spread: 0.007,
    color: 0xffd27a,
    size: 0.8,
    guns: 2,
    shell: 0.6,
    kick: 0.3,
    sound: 'vulcan',
  },
  rifle: {
    name: 'Fusil Meridiano',
    damage: 21,
    rate: 13,
    burst: 4,
    pause: 0.2,
    speed: 460,
    mag: 48,
    reload: 1.15,
    spread: 0.0035,
    color: 0xffd9a0,
    size: 1.25,
    guns: 1,
    shell: 1,
    kick: 1,
    sound: 'vulcan',
  },
  rifleT: {
    name: 'Fusil Meridiano',
    damage: 26,
    rate: 13,
    burst: 4,
    pause: 0.2,
    speed: 460,
    mag: 48,
    reload: 1.15,
    spread: 0.0035,
    color: 0xffd9a0,
    size: 1.25,
    guns: 1,
    shell: 1,
    kick: 1,
    sound: 'vulcan',
  },
  misiles: {
    name: 'Misiles guiados',
    short: 'Misiles',
    damage: 40,
    mag: 24,
    regen: 0.55,
    maxLock: 12,
    lockTime: 0.09,
    range: 420,
    speed: 150,
    turn: 4.2,
  },
  canon: {
    name: 'Cañón pesado',
    short: 'Cañón',
    damage: 170,
    rate: 1.1,
    speed: 330,
    mag: 6,
    regen: 2.4,
    splash: 13,
    color: 0xff9a4d,
    size: 2.6,
    sound: 'canon',
    drift: 4, // empuje extra en el aire según la gravedad que falte
  },
  aguja: {
    name: 'Rifle Aguja',
    damage: 46,
    rate: 3.4,
    speed: 620,
    mag: 18,
    reload: 1.1,
    spread: 0.0008,
    color: 0xc58bff,
    size: 1.3,
    guns: 1,
    shell: 1.2,
    kick: 2,
    sound: 'rifle',
  },
  tambor: {
    name: 'Cañón rotatorio',
    damage: 13,
    rate: 15,
    speed: 400,
    mag: 200,
    reload: 2.2,
    spread: 0.014,
    color: 0xffb347,
    size: 1,
    guns: 1,
    shell: 0.8,
    kick: 0.55,
    sound: 'vulcan',
  },
  plasma: {
    name: 'Lanzaplasma',
    damage: 34,
    rate: 4.4,
    speed: 340,
    mag: 30,
    reload: 1.3,
    spread: 0.004,
    splash: 10,
    color: 0xffb030,
    size: 2,
    guns: 1,
    kick: 1.4,
    sound: 'rifle',
  },
  carabina: {
    name: 'Carabina',
    damage: 13,
    rate: 9,
    speed: 380,
    mag: 45,
    reload: 0.9,
    spread: 0.008,
    color: 0xff6a7c,
    size: 1,
    guns: 1,
    shell: 0.6,
    kick: 0.6,
    sound: 'rifle',
  },
  enjambre: {
    name: 'Micromisiles',
    damage: 26,
    mag: 32,
    regen: 0.38,
    maxLock: 16,
    lockTime: 0.06,
    range: 480,
    speed: 175,
    turn: 5,
  },
  doble: {
    name: 'Doble cañón',
    damage: 230,
    rate: 0.8,
    speed: 330,
    mag: 6,
    regen: 2.8,
    splash: 17,
    color: 0xffa040,
    size: 3.2,
    sound: 'canon',
  },
  llamarada: {
    name: 'Llamarada',
    damage: 120,
    rate: 1.3,
    speed: 230,
    mag: 5,
    regen: 2.6,
    splash: 24,
    color: 0xffd060,
    size: 3.4,
    sound: 'canon',
  },
  nova: { name: 'Rayo Astra', damage: 640, splash: 26, speed: 300, color: 0x9ffcff, size: 5, sound: 'nova' },
};

export const ENEMIES = {
  scout: {
    name: 'Drone Scout',
    hp: 45,
    radius: 2.8,
    speed: 44,
    score: 100,
    fly: true,
    near: 45,
    far: 95,
    alt: [22, 60],
    shot: { damage: 26, speed: 105, burst: 3, gap: 0.14, cd: 3.0 },
    target: 'player',
  },
  caza: {
    name: 'Interceptor X',
    hp: 95,
    radius: 3.8,
    speed: 92,
    score: 300,
    fly: true,
    near: 60,
    far: 260,
    alt: [30, 110],
    shot: { damage: 24, speed: 170, burst: 6, gap: 0.09, cd: 3.4 },
    target: 'player',
    pass: true,
  },
  walker: {
    name: 'Walker',
    hp: 170,
    radius: 4.4,
    speed: 15,
    score: 300,
    fly: false,
    near: 55,
    far: 120,
    shot: { damage: 34, speed: 120, burst: 4, gap: 0.16, cd: 3.2 },
    target: 'reactor',
  },
  siege: {
    name: 'Siege Unit',
    hp: 380,
    radius: 6,
    speed: 9,
    score: 750,
    fly: false,
    near: 130,
    far: 230,
    guard: 170,
    mortar: { damage: 110, radius: 17, count: 3, cd: 6.5 },
    target: 'reactor',
  },
  escudero: {
    name: 'Escudero',
    hp: 300,
    radius: 5,
    speed: 13,
    turn: 0.75, // gira despacio: se le puede rodear
    score: 600,
    fly: false,
    near: 45,
    far: 115,
    guard: 240,
    shield: true,
    shot: { damage: 30, speed: 115, burst: 3, gap: 0.2, cd: 3.6 },
    target: 'reactor',
  },
  destroyer: {
    name: 'Destroyer',
    hp: 560,
    radius: 8.5,
    speed: 20,
    score: 750,
    fly: true,
    near: 90,
    far: 190,
    alt: [55, 90],
    guard: 230,
    shot: { damage: 34, speed: 115, burst: 5, gap: 0.12, cd: 3.4 },
    missiles: { damage: 62, count: 4, cd: 8 },
    target: 'player',
  },
  bomber: {
    name: 'Bombardero Manta',
    hp: 340,
    radius: 7,
    speed: 38,
    score: 600,
    fly: true,
    near: 110,
    far: 230,
    alt: [105, 150],
    guard: 150,
    shot: { damage: 48, speed: 120, burst: 4, gap: 0.24, cd: 3.6 },
    target: 'reactor',
  },
  commander: {
    name: 'Commander',
    hp: 900,
    radius: 5.5,
    speed: 58,
    score: 2000,
    fly: true,
    near: 38,
    far: 100,
    alt: [12, 48],
    guard: 300,
    shot: { damage: 34, speed: 165, burst: 5, gap: 0.11, cd: 2.0 },
    missiles: { damage: 52, count: 5, cd: 7.5 },
    target: 'player',
    evade: true,
    aura: 1.35,
  },
};

// placa del Escudero. ahead: a qué distancia va del cuerpo; half y top: medidas; arc: coseno del ángulo que cubre;
// over: pendiente desde la que un golpe ya le entra por arriba; leak: daño que pasa
export const SHIELD = { ahead: 5.4, half: 8.2, top: 9.5, arc: 0.35, over: 0.75, leak: 0.12 };

export const BOSS = {
  name: 'OBSIDIAN-01',
  subtitle: 'Unidad de asedio biomecánica',
  hp: 14000,
  limbHp: 1200,
  score: 10000,
  guard: 1500,
  phases: [
    // from: fracción de integridad en la que empieza
    {
      from: 1.0,
      name: 'Fase 1: largo alcance',
      attacks: ['abanico', 'laser', 'misiles'],
      gap: 2.1,
      dist: 125,
      speed: 26,
      core: 0.7,
    },
    {
      from: 0.74,
      name: 'Fase 2: combate cercano',
      attacks: ['embestida', 'golpe', 'abanico'],
      gap: 1.5,
      dist: 45,
      speed: 52,
      core: 0.85,
    },
    {
      from: 0.46,
      name: 'Fase 3: núcleo activo',
      attacks: ['espiral', 'laser', 'drones', 'espiral'],
      gap: 1.5,
      dist: 100,
      speed: 16,
      core: 1.5,
    },
    {
      from: 0.2,
      name: 'Fase 4: último recurso',
      attacks: ['embestida', 'espiral', 'golpe', 'laser', 'misiles'],
      gap: 0.9,
      dist: 60,
      speed: 62,
      core: 1.8,
    },
  ],
};

export const SHIP = {
  name: 'BASALTO-07',
  subtitle: 'Acorazado de asedio atmosférico',
  score: 14000,
  speed: 9,
  turret: { hp: 480, damage: 28, speed: 130, burst: 4, gap: 0.13, cd: [2.6, 4.2], active: 2 },
  missiles: { count: 3, damage: 42, cd: [7, 10] },
  generator: 820,
  core: 4600,
  drones: { every: 19, max: 5 },
  // la Lanza apunta a un transporte; se interrumpe golpeando la proa mientras carga
  lance: { every: 32, charge: 7, break: 420, damage: 0.3, stun: 4 },
  phases: ['Fase 1: baterías', 'Fase 2: generadores', 'Fase 3: núcleo expuesto'],
};

// el excavador: bajo tierra no se le puede dañar; fuera, solo el vientre es blando
export const MAREA = {
  name: 'MAREA-03',
  subtitle: 'Excavador de asedio',
  hp: 9500,
  score: 12000,
  guard: 1500,
  shell: 0.2, // daño que pasa por el caparazón
  dig: 78, // velocidad bajo tierra
  warn: 1.25, // segundos entre la marca en el suelo y la salida
  burst: { radius: 25, damage: 190, high: 32 }, // high: por encima de esta altura no alcanza
  // si vuelas alto o lejos, va a por un generador
  bait: { high: 62, far: 230 },
  gnaw: { time: 8, dps: 75, every: 0.5, break: 600, stun: 4 }, // daño al generador y golpe que lo suelta
  rocks: { damage: 95, radius: 17, count: 3 },
  wave: { speed: 88, reach: 135, damage: 140, high: 9 },
  leap: { time: 2.7, height: 66, damage: 165 },
  phases: [
    { from: 1, name: 'Fase 1: bajo tus pies', core: 1, open: 7, attacks: ['rocas', 'marejada'], bait: 3 },
    { from: 0.66, name: 'Fase 2: marejada', core: 1.05, open: 6.5, attacks: ['marejada', 'rocas', 'doble'], bait: 3, drones: 3 },
    { from: 0.33, name: 'Fase 3: rompiente', core: 1.25, open: 5.5, attacks: ['doble', 'rocas'], bait: 4, leaps: 2, drones: 3 },
  ],
};

export const DIFFICULTY = {
  // campaign: cambios solo en las misiones; supervivencia y la operación del día conservan sus marcas. objective: daño a lo que defiendes
  // adapt: margen en el que la partida sube o baja sola la presión enemiga
  recluta: { label: 'Recluta', damage: 0.55, hp: 0.8, tokens: 3, continues: 3, score: 0.8, adapt: [0.6, 1] },
  piloto: { label: 'Piloto', damage: 0.9, hp: 1.0, tokens: 5, continues: 2, score: 1.0, adapt: [0.65, 1.12], campaign: { damage: 1.7, tokens: 7, hp: 1.1, objective: 0.55 } },
  as: { label: 'As', damage: 1.4, hp: 1.25, tokens: 8, continues: 0, score: 1.4, adapt: [0.88, 1.2], campaign: { damage: 2.1, tokens: 9, hp: 1.3, objective: 0.6 } },
};
// cuánto cambia la presión tras cada hecho
export const ADAPT = { death: -0.12, hard: -0.05, objective: -0.05, clean: 0.04 };
// lo que hay que defender: reactores o transportes
export const OBJECTIVE = { hp: 3400, repair: 0.16, splash: 0.55 };
// el escuadrón obedece órdenes; solo remata enemigos si se lo ordenas
export const ORDERS = {
  cubrir: { label: 'Cubrir', text: 'Contigo', damage: 6, cd: [1.4, 2.6] },
  atacar: { label: 'Atacar', text: 'Sobre tu objetivo', damage: 13, cd: [0.8, 1.5], salvo: 14 },
  defender: { label: 'Defender', text: 'Junto al objetivo más dañado', damage: 11, cd: [0.8, 1.6] },
};

// guardia: aguante de los enemigos grandes. Al romperse quedan indefensos y reciben más daño
export const GUARD = {
  // cuánto desgasta cada tipo de golpe
  src: { melee: 2.2, blast: 1, tecnica: 1.5, canon: 1.3, nova: 1.5, misil: 0.8, bala: 0.6 },
  rest: 4, // segundos sin golpes antes de recuperarse
  regen: 0.25,
  broken: 3.2,
  bonus: 1.4,
  gauge: 6,
  boss: { broken: 2.4, bonus: 1.2, grow: 1.4 }, // cada rotura le hace la guardia más dura
};
// golpes seguidos: gun es el intervalo mínimo entre balas que cuentan
export const HITS = {
  time: 2.2,
  gun: 0.15,
  min: 15,
  score: 10,
  gauge: 3,
  names: [
    [15, 'Bien'],
    [30, 'Genial'],
    [50, 'Brutal'],
    [80, 'Imparable'],
    [120, 'Leyenda'],
  ],
};
// Sincronía: se llena combatiendo y, al 100 %, permite una maniobra combinada
export const SYNC = { kill: 3, big: 8, second: 0.4 };
// una maniobra por orden: la que esté activa decide cuál se hace
export const MANEUVERS = {
  atacar: {
    id: 'tridente',
    name: 'Tridente',
    text: 'Tres disparos sobre el mismo blanco',
    time: 3.2,
    range: 460,
    missiles: 5,
    missileDamage: 36,
    strike: 1.9,
    damage: 230,
    speed: 330,
    splash: 16,
    lines: { kael: 'Los tres a la vez. ¡Ahora!', lira: 'Blanco marcado. Crucen fuego.', dante: '¡A la de tres, y sin contar!' },
  },
  cubrir: {
    id: 'muralla',
    name: 'Muralla',
    text: 'El escuadrón te protege y repara',
    time: 7,
    guard: 0.35,
    heal: 0.2,
    lines: { kael: 'Pégate a mí. Yo te cubro.', lira: 'Campo enlazado. No te separes.', dante: 'Detrás de mí no pasa nada.' },
  },
  defender: {
    id: 'tormenta',
    name: 'Tormenta',
    text: 'Lluvia de misiles junto al objetivo',
    time: 3,
    range: 340,
    missiles: 9,
    missileDamage: 44,
    repair: 0.06,
    stun: 1.6,
    stunRange: 170,
    lines: { kael: '¡De aquí no pasan!', lira: 'Blancos repartidos. Suelten todo.', dante: '¡Que llueva!' },
  },
};

export const SCORING = {
  comboTime: 5.5,
  comboKills: 3,
  comboMax: 8,
  transformKill: 0.5,
  perfectWave: 1500,
  waveClear: 500,
  reactorAlive: 2000,
  lifeLeft: 2500,
  accuracy: 5000,
  table: 5, // partidas en cada tabla de puntuación
  // clasificación = suma ponderada de factores 0..1
  rank: {
    weights: { score: 0.35, accuracy: 0.15, lives: 0.2, reactors: 0.2, time: 0.1 },
    parScore: 95000,
    parTime: 660,
    cuts: { S: 0.86, A: 0.72, B: 0.56, C: 0.38 },
  },
};

export const MISSIONS = [
  {
    id: 'm01',
    code: '01',
    name: 'First Contact',
    place: 'Colonia minera Kessandra',
    ready: true,
    world: 'colonia',
    objective: {
      one: 'Reactor',
      gone: 'destruido',
      row: 'Reactores en pie',
      lost: 'Los tres reactores han caído. Kessandra se queda sin energía.',
    },
    win: 'Kessandra resiste',
    brief: [
      [
        'vorn',
        'Año 2247. Una estructura desconocida emite una señal desde el espacio profundo y nuestras estaciones se apagan una tras otra.',
      ],
      [
        'vorn',
        'Kessandra es la siguiente. Tres reactores mantienen vivos a nueve mil mineros. Si caen los tres, no queda colonia.',
      ],
      [
        'mira',
        'La AX-01 nunca ha volado en combate, Kael. Cambia de forma sin miedo: cada transformación libera energía del Núcleo Astra.',
      ],
      ['dante', 'O sea que mandamos a un novato en un prototipo. Maravilloso.'],
      ['kael', 'Crecí en una colonia como esta. No voy a perder otra.'],
    ],
    waves: [
      {
        name: 'Exploradores',
        spawn: [
          ['scout', 5],
          ['scout', 5, 10],
          ['scout', 6, 20],
        ],
        talk: [
          ['lira', 'Contactos pequeños, vuelan bajo. Son exploradores: no dejes que informen.'],
          ['mira', 'Cambia de forma cuando quieras. En Interceptor eres más rápido que ellos.'],
        ],
      },
      {
        name: 'Cazas enemigos',
        spawn: [
          ['caza', 3],
          ['scout', 5, 6],
          ['caza', 4, 18],
          ['caza', 3, 32],
          ['scout', 4, 34],
        ],
        talk: [['lira', 'Cazas rápidos por el norte. Fija varios con los misiles y suéltalos juntos.']],
      },
      {
        name: 'Fuerza terrestre',
        spawn: [
          ['walker', 5],
          ['walker', 4, 14],
          ['siege', 1, 20],
          ['scout', 4, 28],
          ['walker', 4, 34],
          ['siege', 1, 38],
        ],
        talk: [['dante', '¡Van a por los reactores! Baja en Titán y pégales de cerca con la espada.']],
      },
      {
        name: 'Asalto combinado',
        spawn: [
          ['walker', 4],
          ['caza', 3, 4],
          ['scout', 5, 12],
          ['destroyer', 1, 16],
          ['siege', 1, 24],
          ['caza', 4, 34],
          ['destroyer', 1, 40],
          ['walker', 3, 44],
        ],
        talk: [
          ['kael', 'Esa nave usa pulsos como los de mi núcleo. ¿Por qué se parece tanto a nosotros?'],
          ['vorn', 'Concéntrate en el combate, piloto. Las preguntas, después.'],
        ],
      },
      {
        name: 'Comandante',
        spawn: [
          ['caza', 4],
          ['walker', 4, 5],
          ['commander', 1, 12],
          ['destroyer', 1, 24],
          ['scout', 6, 32],
          ['commander', 1, 52],
          ['caza', 2, 58],
        ],
        talk: [['lira', 'Ese dirige a los demás y los hace más agresivos. Si cae, la formación se rompe.']],
      },
      {
        name: 'OBSIDIAN-01',
        boss: true,
        talk: [
          ['mira', 'Lectura enorme bajo la corteza. Kael, tiene un núcleo como el tuyo.'],
          ['nemesis', 'Portador. Devuelve lo que fue sembrado.'],
        ],
      },
    ],
    outro: [
      ['dante', 'Bien. Retiro lo de novato. Por hoy.'],
      ['mira', 'Los restos del núcleo no son una copia del Astra, Kael. Son más antiguos.'],
      ['kael', 'Me habló. Dijo «sembrado». Comandante, ¿qué fue lo que encontramos?'],
      ['vorn', 'Vuelve a la base. Hay algo que debí contarte antes de subirte a esa máquina.'],
    ],
  },
  {
    id: 'm02',
    code: '02',
    name: 'Sky Breaker',
    place: 'Puerto Cénit, atmósfera terrestre',
    ready: true,
    world: 'cielo',
    objective: {
      one: 'Transporte',
      gone: 'derribado',
      row: 'Transportes a salvo',
      lost: 'Los tres transportes han caído. Nadie sale de Puerto Cénit.',
    },
    win: 'El cielo sigue abierto',
    par: { score: 120000, time: 720 },
    brief: [
      ['vorn', 'Puerto Cénit flota a once mil metros. Doce mil personas esperan salida y solo quedan tres transportes.'],
      [
        'mira',
        'Las nubes ciegan sus sensores, Kael. Métete en una y te perderán unos segundos. No abuses: aprenden rápido.',
      ],
      ['lira', 'Esta vez vuelan en formación. Derriba al líder y el resto se dispersa.'],
      ['dante', 'Y esta vez obedezco órdenes. Aprovéchalo, no se va a repetir.'],
      ['kael', 'Me dijo «sembrado». Quiero saber qué más plantaron ahí arriba.'],
    ],
    waves: [
      {
        name: 'Entre las nubes',
        spawn: [
          ['scout', 4],
          ['scout', 4, 20],
        ],
        forms: [
          { type: 'caza', n: 3, shape: 'cuna', t: 7 },
          { type: 'caza', n: 3, shape: 'cuna', t: 26 },
        ],
        talk: [
          ['lira', 'Formación en cuña al frente. La marca dorada es el líder: ve a por él.'],
          ['mira', 'Con G cambias la orden del escuadrón: cubrir, atacar o defender.'],
        ],
      },
      {
        name: 'Escuadrillas',
        spawn: [
          ['scout', 4, 12],
          ['scout', 3, 34],
        ],
        forms: [
          { type: 'caza', n: 5, shape: 'cuna', t: 0 },
          { type: 'caza', n: 4, shape: 'linea', t: 20 },
          { type: 'caza', n: 4, shape: 'diamante', t: 38 },
        ],
        talk: [['dante', 'Cinco de golpe. Si se ponen pesados, escóndete en una nube y vuelve por detrás.']],
      },
      {
        name: 'Bombarderos',
        spawn: [
          ['bomber', 3],
          ['scout', 4, 14],
          ['bomber', 3, 20],
          ['bomber', 2, 38],
        ],
        forms: [
          { type: 'caza', n: 3, shape: 'cuna', t: 8 },
          { type: 'caza', n: 4, shape: 'linea', t: 34 },
        ],
        talk: [
          ['vorn', 'Bombarderos hacia los transportes. Son lentos: que no lleguen a distancia de tiro.'],
          ['lira', 'Ordena defender y nos quedamos con el transporte más tocado.'],
        ],
      },
      {
        name: 'Muro de fuego',
        spawn: [
          ['destroyer', 1],
          ['scout', 4, 10],
          ['bomber', 3, 16],
          ['destroyer', 1, 28],
        ],
        forms: [
          { type: 'caza', n: 5, shape: 'muro', t: 6 },
          { type: 'caza', n: 4, shape: 'cuna', t: 36 },
        ],
        talk: [
          ['kael', 'No atacan la ciudad. Solo los transportes. ¿Por qué quieren que se queden?'],
          ['vorn', 'Porque una semilla necesita tierra, piloto. Sigue disparando.'],
        ],
      },
      {
        name: 'Guardia del acorazado',
        spawn: [
          ['bomber', 3, 14],
          ['scout', 5, 24],
          ['destroyer', 1, 34],
        ],
        forms: [
          { type: 'caza', lead: 'commander', n: 5, shape: 'diamante', t: 0 },
          { type: 'caza', n: 5, shape: 'cuna', t: 28 },
        ],
        talk: [['lira', 'Un comandante dirige el rombo. Con él vivo, disparan todos a la vez.']],
      },
      {
        name: 'BASALTO-07',
        boss: 'nave',
        talk: [
          ['mira', 'Algo enorme sube por debajo de las nubes. ¡Kael, sal de ahí!'],
          ['dante', 'Eso no es una nave. Es una cordillera con cañones.'],
        ],
      },
    ],
    outro: [
      ['lira', 'Los transportes han salido. Los tres mil últimos van cantando por la radio.'],
      ['mira', 'La bodega del acorazado iba vacía. No venía a bombardear: venía a recoger algo.'],
      [
        'vorn',
        'La Federación enterró un núcleo bajo Puerto Cénit hace treinta años. Lo supe al tomar el mando. Otro va en tu máquina.',
      ],
      ['kael', 'Entonces no nos invaden. Vienen a cosechar.'],
    ],
  },
  {
    id: 'm03',
    code: '03',
    name: 'Moonfall',
    place: 'Base lunar Selene-4',
    ready: true,
    world: 'luna',
    objective: {
      one: 'Generador',
      many: 'Generadores',
      gone: 'destruido',
      row: 'Generadores en pie',
      lost: 'Los tres generadores han caído. El escudo de Selene-4 se apaga con la gente dentro.',
    },
    win: 'La última lanzadera despega',
    par: { score: 150000, time: 720 },
    brief: [
      ['vorn', 'Selene-4 está evacuando. Quedan seis mil personas y las lanzaderas salen de una en una.'],
      ['vorn', 'Tres generadores sostienen el escudo del puerto. Mientras quede uno, las lanzaderas despegan.'],
      ['mira', 'Aquí pesas menos de la mitad, Kael. En Titán saltarás muy alto y tardarás en caer. Y cuidado: en el aire, el cañón pesado te empuja.'],
      ['dante', 'Por fin una misión con suelo. Titán y espada, como debe ser.'],
      ['lira', 'El archivo del Proyecto VARIABLE está en esta base. Si hay algo que Vorn no nos contó, está aquí.'],
    ],
    waves: [
      {
        name: 'Desembarco',
        spawn: [
          ['scout', 6],
          ['walker', 3, 4],
          ['caza', 2, 12],
          ['scout', 5, 18],
          ['walker', 3, 24],
        ],
        talk: [
          ['mira', 'Prueba a saltar en Titán. Con dos saltos pasas por encima de cualquier cresta.'],
          ['lira', 'Bajan por el borde del cráter. Vienen directos a los generadores.'],
        ],
      },
      {
        name: 'Por los cráteres',
        spawn: [
          ['walker', 4],
          ['caza', 3, 6],
          ['walker', 3, 16],
          ['scout', 5, 24],
          ['caza', 3, 30],
          ['walker', 3, 34],
        ],
        talk: [['dante', 'Walkers entre las rocas. Déjate caer encima: con esta gravedad no te ven venir.']],
      },
      {
        name: 'Escuderos en línea',
        spawn: [
          ['escudero', 3],
          ['walker', 3, 2],
          ['caza', 4, 8],
          ['scout', 5, 16],
          ['escudero', 2, 22],
          ['walker', 2, 24],
          ['destroyer', 1, 30],
          ['caza', 4, 36],
        ],
        talk: [
          ['lira', 'Unidades nuevas con escudo al frente. Tapan a los que vienen detrás.'],
          ['mira', 'Giran despacio. Salta por encima o rodéalos: la espalda no tiene blindaje. Y la espada les abre la guardia.'],
        ],
      },
      {
        name: 'Tras la cresta',
        spawn: [
          ['siege', 2],
          ['escudero', 2, 6],
          ['caza', 5, 10],
          ['destroyer', 1, 18],
          ['walker', 3, 28],
          ['caza', 3, 32],
          ['destroyer', 1, 36],
        ],
        talk: [['vorn', 'Artillería detrás de las rocas. Si no la callas, los generadores no llegan a la última lanzadera.']],
      },
      {
        name: 'Asalto a la puerta',
        spawn: [
          ['escudero', 3],
          ['commander', 1, 6],
          ['walker', 3, 10],
          ['caza', 5, 14],
          ['destroyer', 1, 20],
          ['escudero', 2, 30],
          ['commander', 1, 38],
          ['destroyer', 1, 40],
          ['caza', 3, 44],
        ],
        talk: [
          ['dante', 'Un comandante detrás de los escudos. Qué valiente.'],
          ['lira', 'Estoy dentro del archivo. Denme dos minutos.'],
        ],
      },
      {
        name: 'MAREA-03',
        boss: 'marea',
        talk: [
          ['mira', 'Se mueve bajo tierra. Cuando el suelo se marque, ¡sal de ahí! El vientre es lo único blando.'],
          ['dante', 'Si te vas volando, irá a por los generadores. Hay que esperarlo en el suelo.'],
        ],
      },
    ],
    outro: [
      ['vorn', 'Última lanzadera fuera. Seis mil personas a salvo. Buen trabajo, escuadrón.'],
      ['lira', 'Comandante, he leído el primer expediente. Hubo otro piloto antes que Kael.'],
      ['lira', 'Unieron su mente a un núcleo. Duró once minutos. El informe de su muerte lo firmó usted.'],
      ['vorn', 'Se llamaba Aren Solis. No ha pasado un día sin que lo recuerde.'],
      ['kael', 'Me subió a esta máquina sabiendo lo que le hizo a él.'],
    ],
  },
  { id: 'm04', code: '04', name: 'Orbital Crisis', place: 'Espacio orbital' },
  { id: 'm05', code: '05', name: 'Lost Colony', place: 'Colonia abandonada' },
  { id: 'm06', code: '06', name: 'Ancient Signal', place: 'Ruinas extraterrestres' },
  { id: 'm07', code: '07', name: 'Dark Fortress', place: 'Fortaleza enemiga' },
  { id: 'm08', code: '08', name: 'Variable War', place: 'Núcleo de la flota' },
];

export const CAST = {
  kael: { name: 'Kael Ardan', role: 'Piloto, AX-01 Astra', color: '#ffb36b' },
  lira: { name: 'Lira Voss', role: 'Reconocimiento, AX-02 Phantom', color: '#c9a2ff' },
  dante: { name: 'Dante Ryker', role: 'Asalto, AX-03 Bastion', color: '#ff8a5c' },
  mira: { name: 'Mira Solen', role: 'Ingeniera principal', color: '#7ff0d0' },
  nayra: { name: 'Nayra Quill', role: 'Ataque, AX-04 Ignis', color: '#ffc857' },
  ren: { name: 'Ren Okabe', role: 'Combate cercano, AX-05 Ronin', color: '#ff7f8c' },
  vorn: { name: 'Cmdte. Elias Vorn', role: 'Comandante', color: '#9fc4ff' },
  nemesis: { name: 'Nemesis', role: 'Origen desconocido', color: '#ff4d6a' },
};

// Unidades: cada una cambia el estilo de juego, no solo el color. Los multiplicadores se aplican sobre MECH.
export const UNITS = [
  {
    id: 'astra',
    code: 'AX-01',
    name: 'Astra',
    role: 'Equilibrio y superioridad aérea',
    pilot: 'kael',
    text: 'Buena en todo. Su anillo carga un disparo capaz de abrir un hueco en cualquier formación.',
    hp: 1,
    speed: 1,
    regen: 1,
    damage: 1,
    melee: 1,
    dodge: 1,
    primary: ['vulcan', 'rifle', 'rifleT'],
    secondary: ['misiles', 'misiles', 'canon'],
    // gait: metros por ciclo al caminar y correr (zancada / apoyo); ritmo de cambio, agilidad y duración del golpe
    gait: [8.06, 15.56],
    morph: 1,
    agility: 1,
    swing: 1,
    special: {
      id: 'overdrive',
      name: 'Astra Overdrive',
      time: 9,
      text: 'Más velocidad y cadencia, y un rayo de energía.',
    },
    // técnicas con recarga: cd en segundos
    skills: [
      { kind: 'rayo', name: 'Haz Meridiano', cd: 13, time: 1, damage: 42, text: 'Rayo continuo que atraviesa todo lo que tienes delante.' },
      { kind: 'carga', name: 'Estocada estelar', cd: 9, damage: 150, hits: 1, text: 'Embestida que atraviesa al enemigo sin recibir daño.' },
    ],
    paint: { main: 0xe9e4d6, second: 0x0d4a5c, accent: 0xff7a2e, dark: 0x26303c, glow: 0x4fe8ff },
  },
  {
    id: 'phantom',
    code: 'AX-02',
    name: 'Phantom',
    role: 'Reconocimiento y velocidad',
    pilot: 'lira',
    text: 'La más rápida y la más frágil. Fija hasta 16 misiles y golpea sin que la vean.',
    hp: 0.72,
    speed: 1.24,
    regen: 1.2,
    damage: 1,
    melee: 0.85,
    dodge: 0.8,
    primary: ['aguja', 'aguja', 'aguja'],
    secondary: ['enjambre', 'enjambre', 'enjambre'],
    // gait: metros por ciclo al caminar y correr (zancada / apoyo); ritmo de cambio, agilidad y duración del golpe
    gait: [9.64, 18.18],
    morph: 0.8,
    agility: 1.25,
    swing: 0.95,
    special: { id: 'velo', name: 'Velo', time: 8, text: 'Camuflaje: los enemigos te pierden y haces 60 % más daño.' },
    // técnicas con recarga: cd en segundos
    skills: [
      { kind: 'agujas', name: 'Enjambre de agujas', cd: 10, count: 10, damage: 42, text: 'Diez agujas de luz que buscan su objetivo.' },
      { kind: 'pulso', name: 'Pulso mudo', cd: 16, damage: 40, radius: 95, stun: 3, text: 'Paraliza a los enemigos cercanos y borra sus disparos.' },
    ],
    paint: { main: 0x3a3650, second: 0xdcd8ea, accent: 0x9b5cff, dark: 0x1c1a2a, glow: 0xc58bff },
  },
  {
    id: 'bastion',
    code: 'AX-03',
    name: 'Bastion',
    role: 'Blindaje y potencia de fuego',
    pilot: 'dante',
    text: 'Lenta y casi imparable. Cañón rotatorio, doble cañón pesado y un cargamento de misiles.',
    hp: 1.65,
    speed: 0.82,
    regen: 0.9,
    damage: 1.05,
    melee: 1.1,
    dodge: 1.25,
    primary: ['tambor', 'tambor', 'tambor'],
    secondary: ['misiles', 'doble', 'doble'],
    // gait: metros por ciclo al caminar y correr (zancada / apoyo); ritmo de cambio, agilidad y duración del golpe
    gait: [6.57, 11.49],
    morph: 1.25,
    agility: 0.72,
    swing: 1.28,
    special: {
      id: 'acero',
      name: 'Lluvia de acero',
      time: 3,
      text: 'Descarga 36 misiles sobre todo lo que tengas delante.',
    },
    // técnicas con recarga: cd en segundos
    skills: [
      { kind: 'sismo', name: 'Martillo sísmico', cd: 12, damage: 210, radius: 58, text: 'Golpe que levanta y desequilibra a todo lo que te rodea.' },
      { kind: 'metralla', name: 'Muro de plomo', cd: 9, count: 16, damage: 30, text: 'Descarga corta y brutal en abanico.' },
    ],
    paint: { main: 0x858b93, second: 0x2a2d33, accent: 0xff8a1f, dark: 0x1d1f24, glow: 0xffb347 },
  },
  {
    id: 'ignis',
    code: 'AX-04',
    name: 'Ignis',
    role: 'Daño en área',
    pilot: 'nayra',
    text: 'Dispara plasma que estalla. Ideal contra grupos; pide saber cuándo gastar la energía.',
    hp: 0.95,
    speed: 1.02,
    regen: 0.95,
    damage: 1.1,
    melee: 1,
    dodge: 1,
    primary: ['plasma', 'plasma', 'plasma'],
    secondary: ['misiles', 'llamarada', 'llamarada'],
    // gait: metros por ciclo al caminar y correr (zancada / apoyo); ritmo de cambio, agilidad y duración del golpe
    gait: [8.5, 15.41],
    morph: 1,
    agility: 1,
    swing: 1,
    special: { id: 'corona', name: 'Corona solar', time: 5, text: 'Una onda de fuego cada segundo a tu alrededor.' },
    // técnicas con recarga: cd en segundos
    skills: [
      { kind: 'columnas', name: 'Sendero solar', cd: 13, count: 6, damage: 105, text: 'Seis columnas de fuego avanzan hacia tu mira.' },
      { kind: 'metralla', name: 'Aliento de brasa', cd: 9, count: 12, damage: 26, splash: 9, text: 'Llamarada en abanico que estalla al tocar.' },
    ],
    paint: { main: 0xc4202c, second: 0xf3ece0, accent: 0xe8b53a, dark: 0x2a1a1e, glow: 0xffd060 },
  },
  {
    id: 'ronin',
    code: 'AX-05',
    name: 'Ronin',
    role: 'Combate cuerpo a cuerpo',
    pilot: 'ren',
    text: 'Vive en Titán. Espada devastadora, esquivas baratas y energía que vuelve enseguida.',
    hp: 0.9,
    speed: 1.1,
    regen: 1.5,
    damage: 0.9,
    melee: 1.75,
    dodge: 0.5,
    primary: ['vulcan', 'carabina', 'carabina'],
    secondary: ['misiles', 'misiles', 'canon'],
    // gait: metros por ciclo al caminar y correr (zancada / apoyo); ritmo de cambio, agilidad y duración del golpe
    gait: [10.0, 17.94],
    morph: 0.82,
    agility: 1.35,
    swing: 0.8,
    special: {
      id: 'filo',
      name: 'Filo carmesí',
      time: 8,
      text: 'Cada corte lanza tres hojas de energía que estallan.',
    },
    // técnicas con recarga: cd en segundos
    skills: [
      { kind: 'ola', name: 'Luna creciente', cd: 8, damage: 180, text: 'Corte de energía que avanza y atraviesa a todos.' },
      { kind: 'carga', name: 'Paso relámpago', cd: 11, damage: 60, hits: 5, text: 'Cruza al enemigo y le deja cinco cortes.' },
    ],
    paint: { main: 0x24407f, second: 0x10162b, accent: 0xd9263a, dark: 0x141826, glow: 0xff5268 },
  },
];
export const unitOf = (id) => UNITS.find((u) => u.id === id) || UNITS[0];

export const PAINTS = [
  { name: 'De fábrica' }, // usa los colores propios de cada unidad
  { name: 'Eclipse', main: 0x353b4d, second: 0x12151f, accent: 0xff7a1a, dark: 0x1b1f2b, glow: 0xffa94d },
  { name: 'Aurora', main: 0xcfd6e6, second: 0x4b2f86, accent: 0xf2c632, dark: 0x25243a, glow: 0x7dffc8 },
  { name: 'Carmesí', main: 0xb3202f, second: 0x2b1118, accent: 0xf4e3c4, dark: 0x25222a, glow: 0xff6f91 },
  // medals: se ganan con desafíos. Las de arriba siempre están disponibles
  { name: 'Escarcha', main: 0xdfeaf0, second: 0x5b7f96, accent: 0x36d1c4, dark: 0x2a3640, glow: 0x9ff6ff, medals: 1 },
  { name: 'Selva', main: 0x55673c, second: 0x2a3524, accent: 0xe6b84c, dark: 0x1d2419, glow: 0xc6ff7a, medals: 5 },
  { name: 'Obsidiana', main: 0x231f33, second: 0x4a3f66, accent: 0xff3355, dark: 0x14121d, glow: 0xff5c7a, medals: 9 },
  { name: 'Oro de as', main: 0xd9a736, second: 0x3a2a12, accent: 0xfff0c2, dark: 0x2a2118, glow: 0xffe08a, medals: 15 },
  // mastery: se ganan con cada unidad y solo valen para ella
  { name: 'Veterana', main: 0x8a7f6a, second: 0x3b4a3f, accent: 0xff5a2a, dark: 0x201d18, glow: 0xffc46b, mastery: 5 },
  { name: 'Leyenda', main: 0xf4f7ff, second: 0x141a3a, accent: 0xffc93a, dark: 0x0d1022, glow: 0x8fe9ff, mastery: 10 },
];

// Módulos: se ganan con medallas y se lleva uno a la vez
export const MODULES = {
  cargador: { label: 'Cargador doble', desc: 'Recarga el arma principal un 40 % más rápido', medals: 3, reload: 1.4 },
  nucleo: { label: 'Núcleo resonante', desc: 'El especial se llena un 35 % más rápido', medals: 7, gauge: 1.35 },
  reserva: { label: 'Blindaje de reserva', desc: 'Una vez por misión, un golpe mortal te deja con un 30 % de integridad', medals: 12, save: 0.3 },
};
export const REWARDS = { credits: 1500 }; // por cada desafío, la primera vez

// Desafíos: cada uno da una medalla. Se cumplen al ganar la misión, o al superar la oleada en supervivencia.
// stat: dato de la partida (ver Game.facts); min y max: límites incluidos
export const CHALLENGES = [
  { id: 'm01-reactores', mission: 'm01', text: 'Gana con los tres reactores en pie', stat: 'safe', min: 3 },
  { id: 'm01-intacta', mission: 'm01', text: 'Gana sin perder ninguna unidad', stat: 'downs', max: 0 },
  { id: 'm01-rapida', mission: 'm01', text: 'Gana en 7 minutos o menos', stat: 'time', max: 420 },
  { id: 'm01-extremidades', mission: 'm01', text: 'Destruye las cuatro extremidades de OBSIDIAN-01', stat: 'limbs', min: 4 },
  { id: 'm01-cambio', mission: 'm01', text: 'Logra 20 bajas en transformación', stat: 'tkills', min: 20 },
  { id: 'm01-rango', mission: 'm01', text: 'Consigue el rango S', stat: 'rank', min: 4 },
  { id: 'm02-transportes', mission: 'm02', text: 'Gana con los tres transportes a salvo', stat: 'safe', min: 3 },
  { id: 'm02-intacta', mission: 'm02', text: 'Gana sin perder ninguna unidad', stat: 'downs', max: 0 },
  { id: 'm02-lanza', mission: 'm02', text: 'Interrumpe la Lanza de BASALTO-07 dos veces', stat: 'lances', min: 2 },
  { id: 'm02-combo', mission: 'm02', text: 'Alcanza el multiplicador ×6', stat: 'best', min: 6 },
  { id: 'm02-as', mission: 'm02', text: 'Gana en dificultad As', stat: 'difficulty', min: 2 },
  { id: 'm02-rango', mission: 'm02', text: 'Consigue el rango S', stat: 'rank', min: 4 },
  { id: 'm03-generadores', mission: 'm03', text: 'Gana con los tres generadores en pie', stat: 'safe', min: 3 },
  { id: 'm03-intacta', mission: 'm03', text: 'Gana sin perder ninguna unidad', stat: 'downs', max: 0 },
  { id: 'm03-escudos', mission: 'm03', text: 'Rompe la guardia de 5 Escuderos', stat: 'walls', min: 5 },
  { id: 'm03-marea', mission: 'm03', text: 'Haz que MAREA-03 suelte un generador dos veces', stat: 'gnaws', min: 2 },
  { id: 'm03-as', mission: 'm03', text: 'Gana en dificultad As', stat: 'difficulty', min: 2 },
  { id: 'm03-rango', mission: 'm03', text: 'Consigue el rango S', stat: 'rank', min: 4 },
  { id: 's01-5', mission: 's01', text: 'Supera la oleada 5', stat: 'waves', min: 5 },
  { id: 's01-10', mission: 's01', text: 'Supera la oleada 10', stat: 'waves', min: 10 },
  { id: 's01-15', mission: 's01', text: 'Supera la oleada 15', stat: 'waves', min: 15 },
  { id: 's02-5', mission: 's02', text: 'Supera la oleada 5', stat: 'waves', min: 5 },
  { id: 's02-10', mission: 's02', text: 'Supera la oleada 10', stat: 'waves', min: 10 },
  { id: 's02-15', mission: 's02', text: 'Supera la oleada 15', stat: 'waves', min: 15 },
];

// Supervivencia: rondas de cuatro oleadas y un jefe, sin final
export const SURVIVAL = {
  // los refuerzos se multiplican entre sí, y la dureza crece igual para seguirles el paso
  hp: 1.1, // por oleada
  count: 0.35, // enemigos extra por ronda
  maxCount: 2.2,
  bossHp: 0.5, // el primer jefe es más corto que en la campaña
  bossGrow: 0.25,
  pressure: [0.85, 1.075], // de salida y por oleada
  maxPressure: 12,
  fullLives: 5000, // puntos por jefe cuando ya tienes las tres vidas
  credits: 20, // puntos por crédito
  zones: [
    {
      id: 's01',
      survival: true,
      needs: 'm01',
      code: 'S1',
      name: 'Kessandra sitiada',
      place: 'Colonia minera Kessandra',
      world: 'colonia',
      objective: { one: 'Reactor', gone: 'destruido', lost: 'Los tres reactores han caído.' },
      boss: { id: true, name: 'OBSIDIAN-01', talk: [['mira', 'El mismo núcleo de antes. Alguien los fabrica en serie.']] },
      waves: [
        {
          name: 'Exploradores',
          spawn: [['scout', 5], ['scout', 5, 9]],
          elite: [['caza', 2, 14]],
          talk: [['lira', 'No paran de llegar. Aguanta todo lo que puedas.']],
        },
        { name: 'Cazas enemigos', spawn: [['caza', 4], ['scout', 4, 8], ['caza', 3, 18]], elite: [['destroyer', 1, 20]], talk: [] },
        {
          name: 'Fuerza terrestre',
          spawn: [['walker', 5], ['siege', 1, 10], ['walker', 3, 18]],
          elite: [['siege', 1, 26]],
          talk: [['dante', 'Si caen los tres reactores, se acabó. Vigílalos.']],
        },
        {
          name: 'Asalto combinado',
          spawn: [['walker', 3], ['caza', 3, 5], ['destroyer', 1, 12], ['scout', 4, 20]],
          elite: [['commander', 1, 26]],
          talk: [],
        },
      ],
    },
    {
      id: 's02',
      survival: true,
      needs: 'm02',
      code: 'S2',
      name: 'Cielo sin tregua',
      place: 'Puerto Cénit, atmósfera terrestre',
      world: 'cielo',
      objective: { one: 'Transporte', gone: 'derribado', lost: 'Los tres transportes han caído.' },
      boss: { id: 'nave', name: 'BASALTO-07', talk: [['dante', 'Otra cordillera con cañones. Me tienen manía.']] },
      waves: [
        {
          name: 'Entre las nubes',
          spawn: [['scout', 5], ['scout', 3, 14]],
          forms: [{ type: 'caza', n: 3, shape: 'cuna', t: 6 }],
          elite: [['caza', 3, 16]],
          talk: [['lira', 'Vienen por turnos. Usa las nubes para respirar.']],
        },
        {
          name: 'Escuadrillas',
          spawn: [['scout', 3, 12]],
          forms: [
            { type: 'caza', n: 4, shape: 'linea', t: 0 },
            { type: 'caza', n: 4, shape: 'diamante', t: 18 },
          ],
          elite: [['destroyer', 1, 22]],
          talk: [],
        },
        {
          name: 'Bombarderos',
          spawn: [['bomber', 3], ['scout', 3, 10], ['bomber', 1, 20]],
          elite: [['bomber', 2, 26]],
          talk: [['vorn', 'Los transportes no aguantan muchas pasadas. Que no lleguen.']],
        },
        {
          name: 'Muro de fuego',
          spawn: [['destroyer', 1], ['scout', 4, 10], ['bomber', 2, 16]],
          forms: [{ type: 'caza', n: 5, shape: 'muro', t: 5 }],
          elite: [['commander', 1, 24]],
          talk: [],
        },
      ],
    },
  ],
};

// ---------- refuerzos: cartas que se eligen entre oleadas de supervivencia y duran una partida ----------
// rare: 0 común, 1 raro, 2 épico, 3 fusión. max: veces que se puede repetir. level: nivel de piloto que la abre.
// up multiplica un valor del jugador (Player.up). El resto de efectos viven en js/boosts.js.
export const BOOSTS = {
  densa: { name: 'Munición densa', text: '+12 % de daño con todo', rare: 0, max: 5, level: 1, up: { dmg: 1.12 } },
  placas: { name: 'Placas extra', text: '+15 % de integridad máxima, y la repone', rare: 0, max: 5, level: 1, hp: 1.15 },
  toberas: { name: 'Toberas abiertas', text: '+8 % de velocidad', rare: 0, max: 3, level: 1, up: { speed: 1.08 } },
  condensador: { name: 'Condensador', text: 'La energía vuelve un 20 % más rápido', rare: 0, max: 4, level: 1, up: { regen: 1.2 } },
  cargador: { name: 'Cargador ágil', text: 'Recargas un 25 % más rápido', rare: 0, max: 3, level: 1, up: { reload: 1.25 } },
  temple: { name: 'Filo templado', text: '+25 % de daño con la espada', rare: 0, max: 4, level: 1, up: { melee: 1.25 } },
  buscador: { name: 'Buscadores', text: 'Misiles: +20 % de daño y fijan un 30 % antes', rare: 0, max: 4, level: 1, up: { missile: 1.2, lock: 1.3 } },
  fluida: { name: 'Técnica fluida', text: 'Las dos técnicas se recargan un 14 % antes', rare: 0, max: 4, level: 2, up: { cd: 0.86 } },
  ingenieros: { name: 'Ingenieros', text: 'Los objetivos recuperan un 12 % más tras cada oleada', rare: 0, max: 3, level: 3, repair: 0.12 },
  cadena: { name: 'Reacción en cadena', text: 'Cada baja estalla y daña a los que estén cerca', rare: 1, max: 3, level: 1, damage: 75, radius: 26 },
  ojiva: { name: 'Ojiva doble', text: 'Cada misil fijado lanza otro más, a media potencia', rare: 1, max: 2, level: 1, share: 0.5 },
  sed: { name: 'Sed de batalla', text: 'Cada baja repara un 1,5 % de tu integridad', rare: 1, max: 3, level: 2, heal: 0.015 },
  campo: { name: 'Campo de oleada', text: 'Empiezas cada oleada con un campo que absorbe 180 de daño', rare: 1, max: 3, level: 3, ward: 180 },
  remate: { name: 'Remate', text: '+30 % de daño a enemigos por debajo del 35 %', rare: 1, max: 3, level: 4, below: 0.35, bonus: 0.3 },
  tajo: { name: 'Dash cortante', text: 'El dash corta a todo lo que atraviesa', rare: 1, max: 3, level: 5, damage: 70, radius: 15 },
  resonancia: { name: 'Resonancia', text: 'El especial se llena un 30 % más rápido', rare: 1, max: 3, level: 6, gauge: 1.3 },
  arco: { name: 'Arco voltaico', text: 'Cada séptimo impacto salta a otros tres enemigos', rare: 2, max: 2, level: 1, every: 7, targets: 3, damage: 55, range: 85 },
  gemelo: { name: 'Disparo gemelo', text: 'El arma principal dispara una segunda bala, a media potencia', rare: 2, max: 1, level: 7, share: 0.5 },
  inestable: { name: 'Núcleo inestable', text: '+45 % de daño, pero pierdes un 20 % de integridad máxima', rare: 2, max: 1, level: 8, up: { dmg: 1.45 }, hp: 0.8 },
  eco: { name: 'Eco del núcleo', text: 'El especial dura un 40 % más', rare: 2, max: 2, level: 10, time: 1.4 },
  reserva: { name: 'Unidad de reserva', text: 'Una vida más', rare: 2, max: 1, level: 12, life: 1 },
  // fusiones: aparecen en cuanto tienes las dos cartas que las forman
  lluvia: { name: 'Lluvia de ojivas', text: 'Cada baja suelta tres misiles hacia los enemigos más cercanos', rare: 3, max: 1, level: 1, needs: ['cadena', 'ojiva'], missiles: 3, damage: 45 },
  tormenta: { name: 'Tormenta de arcos', text: 'El arco salta cada cuatro impactos y alcanza a seis', rare: 3, max: 1, level: 1, needs: ['arco', 'fluida'], every: 4, targets: 6 },
  eterno: { name: 'Filo eterno', text: 'Cada baja con espada o dash devuelve energía y 2 s de tus técnicas', rare: 3, max: 1, level: 1, needs: ['tajo', 'temple'], energy: 25, cd: 2 },
};
export const BOOST = {
  names: ['Común', 'Raro', 'Épico', 'Fusión'],
  weight: [62, 30, 8],
  luck: [-1.4, 0.8, 0.6], // cuánto cambia cada peso por oleada superada
  minCommon: 30,
  cards: 3,
  free: 1, // cambios de cartas gratis en cada partida
  price: 400, // créditos del primer cambio de pago; el siguiente cuesta el doble
};

// ---------- operación del día: una ronda corta con dos reglas que cambian a diario ----------
// from: oleada de supervivencia por la que empieza, para que sea intensa desde el primer minuto
// up: valores del jugador. count, hp, foe: número, dureza y ritmo de los enemigos. score: puntos
export const RULES = {
  enjambre: { name: 'Enjambre', text: 'Un 50 % más de enemigos, un 30 % más débiles', count: 1.5, hp: 0.7 },
  cristal: { name: 'Cristal', text: 'Haces y recibes un 60 % más de daño', up: { dmg: 1.6, taken: 1.6 } },
  blindados: { name: 'Blindados', text: 'Enemigos un 40 % más duros que dan un 40 % más de puntos', hp: 1.4, score: 1.4 },
  frenesi: { name: 'Frenesí', text: 'El especial se llena el doble de rápido y las técnicas vuelven antes', gauge: 2, up: { cd: 0.6 } },
  acero: { name: 'Solo acero', text: 'La espada hace un 80 % más de daño; las balas, un 35 % menos', up: { melee: 1.8, gun: 0.65 } },
  veloz: { name: 'Sobremarcha', text: 'Tú y los enemigos van un 20 % más rápido', up: { speed: 1.2 }, foe: 1.2 },
  vampiro: { name: 'Sin taller', text: 'Las oleadas no te reparan: cada baja repara un 3 %', heal: 0.03, dry: true },
  mando: { name: 'Cadena de mando', text: 'Un comandante en cada oleada y un 30 % más de puntos', extra: [['commander', 1, 9]], score: 1.3 },
  arsenal: { name: 'Arsenal abierto', text: 'Despegas eligiendo tres refuerzos', start: 3 },
};
export const DAILY = { id: 'dia', rules: 2, waves: 5, from: 5, credits: 2000, xp: 500 };

// ---------- carrera: nivel de piloto, maestría por unidad y encargos ----------
export const CAREER = {
  max: 30,
  unitMax: 10,
  need: [400, 220], // XP del primer nivel y cuánto crece cada uno
  unitNeed: [350, 200],
  credits: 600, // por cada nivel
  // XP por cada cosa que haces, se gane o se pierda la partida
  xp: { kills: 4, big: 10, waves: 60, bosses: 250, perfect: 25 },
  win: 300,
  titles: [
    [1, 'Cadete'],
    [3, 'Alférez'],
    [6, 'Teniente'],
    [10, 'Capitán'],
    [15, 'Mayor'],
    [20, 'Coronel'],
    [25, 'As del Núcleo'],
    [30, 'Leyenda Astra'],
  ],
  reroll: 3, // maestría que da un cambio de cartas más por partida
  start: 7, // maestría con la que empiezas supervivencia eligiendo un refuerzo
  jobs: 3, // encargos a la vez
};
// encargos: se cumplen jugando a lo que sea y no caducan. top: vale la mejor marca de una partida, no la suma
export const JOBS = [
  { id: 'bajas', text: 'Derriba 60 enemigos', stat: 'kills', n: 60, xp: 200, credits: 800 },
  { id: 'espada', text: 'Derriba 20 enemigos con la espada', stat: 'kMelee', n: 20, xp: 250, credits: 900 },
  { id: 'misiles', text: 'Derriba 30 enemigos con misiles', stat: 'kMissile', n: 30, xp: 200, credits: 800 },
  { id: 'tecnicas', text: 'Derriba 15 enemigos con técnicas', stat: 'kTech', n: 15, xp: 250, credits: 900 },
  { id: 'cambio', text: 'Derriba 15 enemigos justo tras transformarte', stat: 'tkills', n: 15, xp: 200, credits: 800 },
  { id: 'pesados', text: 'Derriba 10 enemigos pesados', stat: 'big', n: 10, xp: 250, credits: 900 },
  { id: 'guardias', text: 'Rompe 8 guardias', stat: 'breaks', n: 8, xp: 250, credits: 900 },
  { id: 'maniobras', text: 'Usa 4 maniobras del escuadrón', stat: 'maneuvers', n: 4, xp: 200, credits: 800 },
  { id: 'limpias', text: 'Supera 3 oleadas sin recibir daño', stat: 'perfect', n: 3, xp: 300, credits: 1200 },
  { id: 'oleadas', text: 'Supera 12 oleadas', stat: 'waves', n: 12, xp: 250, credits: 1000 },
  { id: 'jefes', text: 'Derrota a 2 jefes', stat: 'bosses', n: 2, xp: 350, credits: 1400 },
  { id: 'multiples', text: 'Logra 6 bajas triples', stat: 'multi', n: 6, xp: 250, credits: 900 },
  { id: 'esquivas', text: 'Haz 10 esquivas perfectas', stat: 'dodges', n: 10, xp: 250, credits: 900 },
  { id: 'capsulas', text: 'Recoge 20 cápsulas', stat: 'drops', n: 20, xp: 200, credits: 800 },
  { id: 'golpes', text: 'Encadena 40 golpes seguidos', stat: 'maxHits', n: 40, top: true, xp: 250, credits: 900 },
  { id: 'multiplicador', text: 'Alcanza el multiplicador ×6', stat: 'best', n: 6, top: true, xp: 250, credits: 900 },
];

// ---------- premios en pleno combate ----------
// bajas múltiples: time, segundos entre una baja y la siguiente
export const MULTI = {
  time: 1.7,
  score: 100,
  names: [
    [2, 'Doble baja'],
    [3, 'Triple baja'],
    [4, 'Cuádruple'],
    [5, 'Masacre'],
    [8, 'Aniquilación'],
  ],
};
// esquiva perfecta: un disparo pasa a menos de reach metros en la primera parte del dash (hasta from)
export const PERFECT = { reach: 9, from: 0.45, slow: 0.9, gauge: 7, sync: 4, cooldown: 1.4 };
// cápsulas: las sueltan los enemigos y van hacia ti cuando te acercas
export const DROPS = {
  chance: 0.14,
  big: 1, // los pesados siempre sueltan una
  life: 14,
  magnet: 75,
  speed: 190,
  max: 24,
  kinds: {
    carga: { name: 'Especial +8 %', color: 0xc79bff, weight: 34, gauge: 8 },
    credito: { name: 'Créditos +40', color: 0xffd24a, weight: 34, credits: 40 },
    municion: { name: 'Munición', color: 0xff8a3d, weight: 18 },
    vida: { name: 'Integridad +6 %', color: 0x7ff0a8, weight: 14, hp: 0.06 },
  },
};

export const UPGRADES = {
  motores: { label: 'Motores', desc: '+6 % velocidad por nivel' },
  blindaje: { label: 'Blindaje', desc: '+12 % integridad por nivel' },
  armamento: { label: 'Armamento', desc: '+8 % daño por nivel' },
  energia: { label: 'Energía', desc: '+15 % recuperación por nivel' },
  sensores: { label: 'Sensores', desc: 'Fijación más rápida y lejana' },
};
export const UPGRADE_COST = [1500, 3500, 7000];

export const ACTIONS = {
  fwd: ['Avanzar / acelerar', 'KeyW'],
  back: ['Retroceder / frenar', 'KeyS'],
  left: ['Izquierda', 'KeyA'],
  right: ['Derecha', 'KeyD'],
  fire: ['Arma principal', 'Mouse0'],
  alt: ['Arma secundaria', 'Mouse2'],
  transform: ['Transformar', 'KeyQ'],
  boost: ['Impulso', 'ShiftLeft'],
  jump: ['Salto doble / subir / tonel', 'Space'],
  down: ['Dash / descender / picado', 'KeyC'],
  skill1: ['Técnica 1', 'KeyV'],
  skill2: ['Técnica 2', 'KeyB'],
  special: ['Habilidad especial', 'KeyE'],
  reload: ['Recargar', 'KeyR'],
  melee: ['Espada (Titán)', 'KeyF'],
  shield: ['Escudo (Titán)', 'KeyZ'],
  camera: ['Cambiar cámara', 'KeyH'],
  order: ['Cambiar orden del escuadrón', 'KeyG'],
  squad: ['Maniobra del escuadrón', 'KeyX'],
  o1: ['Orden: cubrir', 'Digit4'],
  o2: ['Orden: atacar', 'Digit5'],
  o3: ['Orden: defender', 'Digit6'],
  next: ['Cambiar objetivo', 'KeyT'],
  radar: ['Alcance del radar', 'Tab'],
  m1: ['Directo a Interceptor', 'Digit1'],
  m2: ['Directo a Asalto', 'Digit2'],
  m3: ['Directo a Titán', 'Digit3'],
};
