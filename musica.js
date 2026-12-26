// Música de fondo. El navegador no deja sonar nada antes del primer clic o toque,
// así que empieza ahí. El botón de arriba la apaga y la página recuerda la elección.
(() => {
  const boton = document.querySelector('[data-musica]');
  if (!boton) return;
  const CLAVE = 'ganadev-musica', VOLUMEN = 0.8;
  const leer = () => { try { return localStorage.getItem(CLAVE); } catch (e) { return null; } };
  const guardar = (v) => { try { localStorage.setItem(CLAVE, v); } catch (e) { /* modo privado */ } };
  let audio = null, activa = false, rampa = 0;

  const pintar = () => {
    boton.setAttribute('aria-pressed', String(activa));
    boton.title = activa ? 'Apagar música' : 'Encender música';
  };
  const subir = (hasta, seg, fin) => {
    cancelAnimationFrame(rampa);
    const desde = audio.volume, t0 = performance.now();
    const paso = (t) => {
      const k = Math.min(1, Math.max(0, (t - t0) / (seg * 1000)));
      audio.volume = desde + (hasta - desde) * k;
      if (k < 1) rampa = requestAnimationFrame(paso); else if (fin) fin();
    };
    rampa = requestAnimationFrame(paso);
  };
  const encender = () => {
    if (!audio) { audio = new Audio('audio/sector-7.mp3'); audio.loop = true; audio.volume = 0; }
    activa = true; pintar();
    audio.play().then(() => { if (activa) subir(VOLUMEN, 2.5); }).catch(() => { activa = false; pintar(); });
  };
  const apagar = () => { activa = false; pintar(); if (audio) subir(0, 0.4, () => audio.pause()); };

  const primero = (e) => {
    if (e.target.closest('[data-musica]')) return;
    const a = e.target.closest('a[href]');
    if (a && !a.getAttribute('href').startsWith('#')) return; // se va al juego o a la descarga
    document.removeEventListener('click', primero);
    encender();
  };
  const ahorro = navigator.connection && navigator.connection.saveData;
  if (leer() !== '0' && !ahorro) document.addEventListener('click', primero);

  boton.addEventListener('click', () => {
    document.removeEventListener('click', primero);
    if (activa) { apagar(); guardar('0'); } else { encender(); guardar('1'); }
  });
  // Silencio al cambiar de pestaña o entrar al juego
  document.addEventListener('visibilitychange', () => {
    if (!audio || !activa) return;
    if (document.hidden) { cancelAnimationFrame(rampa); audio.pause(); audio.volume = 0; } else encender();
  });
  window.addEventListener('pagehide', () => { if (audio) audio.pause(); });
  pintar();
})();
