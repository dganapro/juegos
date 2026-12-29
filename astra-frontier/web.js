{
  // Dirección del juego: único lugar que hay que cambiar al publicarlo en otro sitio.
  const GAME = 'jugar/';
  // Instaladores. `url` vacía: la página dice «Disponible pronto» y no muestra botón.
  // Para Android, solo el APK con la clave definitiva: el de prueba no se puede actualizar a él.
  const GETS = [
    { name: 'Navegador', text: 'Versión 0.15.1. Ábrelo en Chrome o Edge y empieza a jugar, sin instalar nada.', url: GAME, label: 'Jugar en línea', note: 'La primera vez descarga el juego. Después también abre sin conexión.' },
    { name: 'Windows', text: 'Versión 0.15.0. Se instala sin permisos de administrador y se abre a pantalla completa.', url: 'descargas/Astra-Frontier-0.15.0-Windows.exe', label: 'Descargar para Windows', note: 'Windows puede avisar de que no conoce al autor. Pulsa «Más información» y «Ejecutar de todas formas».', size: '12 MB', sha: '658f0d051a4f816c211e2ff94a4a21820ca4ac88a41056f341036d00563cfa00' },
    { name: 'Android', text: 'Versión 0.15.0, para Android 8 o superior. Control táctil en pruebas.', url: 'descargas/Astra-Frontier-0.15.0-Android.apk', label: 'Descargar APK', note: 'No viene de Google Play: Android te pedirá permitir la instalación desde el navegador, y Play Protect puede avisar.', size: '32 MB', sha: '63d4194e13e44bb48bb76453cc6353c44cde421fc99ed1571c1d417a68f6be16' },
  ];
  const $ = (id) => document.getElementById(id);
  document.querySelectorAll('[data-play]').forEach((a) => (a.href = GAME));

  $('gets').innerHTML = GETS.map((g) => `<div><h3>${g.name}</h3><p>${g.text}</p>${g.url ? `<a class="btn" href="${g.url}">${g.label}</a>` : '<p class="soon">Disponible pronto</p>'}${g.url ? `<p class="note">${g.size ? `${g.size}. ` : ''}${g.note}</p>` : ''}${g.url && g.sha ? `<details><summary>Comprobar el archivo</summary><p class="note">SHA-256: <code>${g.sha}</code></p></details>` : ''}</div>`).join('');

  // Datos de js/data.js (v0.11). hp, speed y melee son multiplicadores sobre la unidad base.
  const UNITS = [
    { id: 'astra', name: 'Astra', field: '#0d5468', role: 'Equilibrio y superioridad aérea', text: 'Buena en todo. Su anillo carga un disparo capaz de abrir un hueco en cualquier formación.', hp: 1, speed: 1, melee: 1, skill: ['Astra Overdrive', 'Más velocidad y cadencia, y un rayo de energía.'], tech: 'Haz Meridiano, un rayo continuo que atraviesa todo, y Estocada estelar, una embestida sin recibir daño.', pilot: ['kael', 'Kael Ardan', 'Piloto novato'] },
    { id: 'phantom', name: 'Phantom', field: '#5a3f96', role: 'Reconocimiento y velocidad', text: 'La más rápida y la más frágil. Fija hasta 16 misiles y golpea sin que la vean.', hp: 0.72, speed: 1.24, melee: 0.85, skill: ['Velo', 'Los enemigos te pierden y haces un 60 % más de daño.'], tech: 'Enjambre de agujas, diez proyectiles que buscan su objetivo, y Pulso mudo, que paraliza y borra disparos.', pilot: ['lira', 'Lira Voss', 'Los ojos del escuadrón'] },
    { id: 'bastion', name: 'Bastion', field: '#a34a0c', role: 'Blindaje y potencia de fuego', text: 'Lenta y casi imparable. Cañón rotatorio, doble cañón pesado y un cargamento de misiles.', hp: 1.65, speed: 0.82, melee: 1.1, skill: ['Lluvia de acero', 'Descarga 36 misiles sobre todo lo que tengas delante.'], tech: 'Martillo sísmico, que levanta a todo lo que te rodea, y Muro de plomo, una descarga brutal en abanico.', pilot: ['dante', 'Dante Ryker', 'Asalto pesado'] },
    { id: 'ignis', name: 'Ignis', field: '#274b73', role: 'Daño en área', text: 'Dispara plasma que estalla. Ideal contra grupos; pide saber cuándo gastar la energía.', hp: 0.95, speed: 1.02, melee: 1, skill: ['Corona solar', 'Una onda de fuego cada segundo a tu alrededor.'], tech: 'Sendero solar, seis columnas de fuego hacia tu mira, y Aliento de brasa, una llamarada en abanico.', pilot: ['nayra', 'Nayra Quill', 'Ataque'] },
    { id: 'ronin', name: 'Ronin', field: '#a3283a', role: 'Combate cuerpo a cuerpo', text: 'Vive en Titán. Espada devastadora, esquivas baratas y energía que vuelve enseguida.', hp: 0.9, speed: 1.1, melee: 1.75, skill: ['Filo carmesí', 'Cada corte lanza tres hojas de energía que estallan.'], tech: 'Luna creciente, un corte de energía que atraviesa a todos, y Paso relámpago, que cruza al enemigo y le deja cinco cortes.', pilot: ['ren', 'Ren Okabe', 'Combate cercano'] },
  ];
  const MODES = [
    ['Interceptor', 'Jet para perseguir y lanzar misiles. Al entrar, la catapulta te dispara hacia donde miras.'],
    ['Asalto', 'Flota y dispara en cualquier dirección. Al entrar, frena en seco y el enemigo va en cámara lenta.'],
    ['Titán', 'Robot con espada, escudo y cañón. Desde el aire, cae como un meteoro con onda de choque.'],
  ];
  const KEYS = [
    ['Q', 'Transformar', 1], ['1 2 3', 'Ir directo a una forma', 1], ['W A S D', 'Moverse'],
    ['Clic izq.', 'Disparar'], ['Clic der.', 'Fijar y lanzar misiles'], ['F', 'Espada'],
    ['Z', 'Escudo'], ['C', 'Dash'], ['E', 'Habilidad especial'],
    ['V B', 'Técnicas de la unidad'], ['S Espacio', 'Media vuelta en jet'], ['R', 'Recargar'],
    ['Mayús', 'Impulso'], ['Espacio', 'Subir o doble salto'], ['T', 'Elegir objetivo'],
    ['G', 'Orden al escuadrón'], ['X', 'Maniobra conjunta'], ['H', 'Cambiar cámara'],
  ];
  const LAST = 24;
  const MID = 12;
  const frame = (id, i) => `img/units/${id}-${String(i).padStart(2, '0')}.webp`;

  $('units').innerHTML = UNITS.map((u) => `<button data-u="${u.id}"><img src="${frame(u.id, LAST)}" alt="" width="800" height="688" loading="lazy">${u.name}</button>`).join('');
  $('modes').innerHTML = MODES.map((m, i) => `<button data-m="${i}">${m[0]}</button>`).join('');
  $('keys').innerHTML = KEYS.map(([k, t, hot]) => `<li><span>${(k.includes('Clic') ? [k] : k.split(' ')).map((x) => `<kbd${hot ? ' class="hot"' : ''}>${x}</kbd>`).join('')}</span><span>${t}</span></li>`).join('');
  $('squad').innerHTML = ['phantom', 'ignis', 'astra', 'bastion', 'ronin'].map((u) => `<img src="${frame(u, LAST)}" alt="" width="800" height="688" loading="lazy">`).join('');

  // ---------- hangar ----------
  const cx = $('mech').getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const sets = {}; // unidad -> 25 cuadros de la transformación
  let unit = UNITS[0];
  let at = 0;
  let goal = 0;
  let raf = 0;
  let prev = 0;

  const load = (id) =>
    (sets[id] ||= Array.from({ length: LAST + 1 }, (_, i) => {
      const im = new Image();
      im.onload = () => id === unit.id && Math.round(at) === i && draw();
      im.src = frame(id, i);
      return im;
    }));
  function draw() {
    const i = Math.round(at);
    const im = load(unit.id)[i];
    if (im.complete && im.naturalWidth) {
      cx.clearRect(0, 0, 800, 688);
      cx.drawImage(im, 0, 0, 800, 688);
    }
    $('scrub').value = i;
  }
  function label() {
    const m = Math.round(goal / MID);
    document.querySelectorAll('[data-m]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.m === m));
    const b = document.createElement('b');
    b.textContent = MODES[m][0] + '. ';
    $('mtext').replaceChildren(b, MODES[m][1]);
    $('scrub').setAttribute('aria-valuetext', MODES[m][0]);
    $('mech').setAttribute('aria-label', `${$('uname').textContent} en forma ${MODES[m][0]}`);
  }
  function step(t) {
    const d = Math.min(0.1, (t - prev) / 1000) * 17; // una forma completa en 0,7 s, como en el juego
    prev = t;
    at = goal > at ? Math.min(goal, at + d) : Math.max(goal, at - d);
    draw();
    raf = at === goal ? 0 : requestAnimationFrame(step);
  }
  function morph(to) {
    goal = to;
    label();
    if (calm.matches) {
      at = to;
      draw();
    } else if (!raf) {
      prev = performance.now();
      raf = requestAnimationFrame(step);
    }
  }
  function pick(id) {
    unit = UNITS.find((u) => u.id === id);
    const n = UNITS.indexOf(unit) + 1;
    document.querySelectorAll('[data-u]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.u === id));
    $('hangar').style.setProperty('--field', unit.field);
    $('num').textContent = '0' + n;
    $('uname').textContent = `AX-0${n} ${unit.name}`;
    $('urole').textContent = unit.role;
    $('utext').textContent = unit.text;
    $('sname').textContent = unit.skill[0] + '.';
    $('stext').textContent = unit.skill[1];
    $('tech').textContent = unit.tech;
    $('pimg').src = `img/${unit.pilot[0]}.svg`;
    $('pname').textContent = unit.pilot[1];
    $('prole').textContent = unit.pilot[2];
    // cada barra se mide contra la mejor unidad en ese dato
    $('bars').innerHTML = [['Blindaje', 'hp'], ['Velocidad', 'speed'], ['Espada', 'melee']]
      .map(([t, k]) => `<dt>${t}</dt><dd><i style="width:${Math.round((unit[k] / Math.max(...UNITS.map((u) => u[k]))) * 100)}%"></i></dd>`)
      .join('');
    cx.clearRect(0, 0, 800, 688);
    draw();
    label();
  }
  $('units').addEventListener('click', (e) => {
    const b = e.target.closest('[data-u]');
    if (b) pick(b.dataset.u);
  });
  $('modes').addEventListener('click', (e) => {
    const b = e.target.closest('[data-m]');
    if (b) morph(b.dataset.m * MID);
  });
  $('scrub').addEventListener('input', (e) => {
    cancelAnimationFrame(raf);
    raf = 0;
    at = goal = +e.target.value;
    draw();
    label();
  });

  pick('astra');
  // la primera vez que se ve el hangar, la unidad se transforma sola
  const seen = new IntersectionObserver(
    (es) => {
      if (!es[0].isIntersecting) return;
      seen.disconnect();
      if (goal === 0 && at === 0) morph(LAST);
    },
    { threshold: 0.6 },
  );
  seen.observe($('mech'));
}
