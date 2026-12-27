// Visitas, video, compartir y mensajes. Si el servidor no responde, la página funciona igual.
// Las tablas y funciones están en herramientas/medicion_web.sql.
(() => {
  const URL_BASE = 'https://csgjptlbzzqdiifyviui.supabase.co/rest/v1/rpc/';
  const CLAVE_PUBLICA = 'sb_publishable_IEgYnSOpIXpEG6C09Nxs_w_67hwN4Jt'; // pública a propósito: solo deja escribir
  const $ = (s) => document.querySelector(s);
  const leer = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const guardar = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* modo privado */ } };
  const uuid = () => {
    const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
    return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join('-');
  };
  const equipo = matchMedia('(pointer: coarse)').matches ? 'celular' : 'computador';
  const enLinea = location.hostname === 'dganapro.github.io' || window.PROBAR_WEB;
  const llamar = (fn, datos) => fetch(URL_BASE + fn, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json', apikey: CLAVE_PUBLICA }, body: JSON.stringify(datos) });

  // --- Visitas: un número al azar, sin nombre ni correo. Se respeta «no rastrear».
  let apagado = leer('ganadev-sin-medir') === '1' || navigator.doNotTrack === '1' || navigator.globalPrivacyControl === true;
  const quien = () => { let id = leer('ganadev-visita'); if (!id || id.length !== 36) { id = uuid(); guardar('ganadev-visita', id); } return id; };
  const limpio = (t) => (t || '').toLowerCase().replace(/^www\./, '').replace(/[^a-z0-9._-]/g, '').slice(0, 40);
  const origen = () => {
    const p = new URLSearchParams(location.search), de = limpio(p.get('de') || p.get('utm_source'));
    if (de) return de;
    try { const h = new URL(document.referrer).hostname; return h === location.hostname ? 'interno' : limpio(h) || 'directo'; } catch (e) { return 'directo'; }
  };
  const de = origen(), hechos = new Set();
  const contar = async (evento) => {
    if (apagado || !enLinea || hechos.has(evento)) return null;
    hechos.add(evento);
    try { return (await llamar('visita_web', { p_visitante: quien(), p_evento: evento, p_equipo: equipo, p_origen: de })).status; } catch (e) { return 0; }
  };
  const listo = contar('visita');
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]'); if (!a) return;
    if (a.href.includes('/Juego-robots/horda/')) contar('jugar');
    else if (a.href.includes('/releases/')) contar('descargar');
  });

  // --- Privacidad: botón para no contar
  const no = $('[data-sin-medir]');
  const pintarNo = () => { no.textContent = apagado ? 'Tu visita no se cuenta' : 'No contar mis visitas'; no.disabled = apagado; };
  if (no) { pintarNo(); no.addEventListener('click', () => { apagado = true; guardar('ganadev-sin-medir', '1'); guardar('ganadev-visita', null); pintarNo(); }); }

  // --- Video: corre solo mientras se ve; quieto con ahorro de datos o movimiento reducido
  const v = $('[data-video]'), bv = $('[data-video-boton]');
  if (v && bv) {
    const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches || (navigator.connection && navigator.connection.saveData);
    let quiere = !quieto, visto = 0;
    const cargar = () => { if (!v.src) v.src = innerWidth < 820 ? 'video/juego-celular.mp4' : 'video/juego.mp4'; };
    const estado = () => { bv.textContent = v.paused ? 'Reproducir' : 'Pausar'; bv.setAttribute('aria-label', (v.paused ? 'Reproducir' : 'Pausar') + ' el video'); };
    ['play', 'pause'].forEach((n) => v.addEventListener(n, estado));
    let antes = 0;
    v.addEventListener('timeupdate', () => { const d = v.currentTime - antes; antes = v.currentTime; if (d > 0 && d < 1) visto += d; if (visto > 5) contar('video'); });
    bv.addEventListener('click', () => { cargar(); quiere = v.paused; if (quiere) v.play().catch(() => {}); else v.pause(); });
    new IntersectionObserver((x) => { if (x[0].isIntersecting && quiere) { cargar(); v.play().catch(() => {}); } else if (!v.paused) v.pause(); }, { threshold: 0.35 }).observe(v);
    estado();
  }

  // --- Compartir
  const bc = $('[data-compartir]');
  if (bc) bc.addEventListener('click', async () => {
    const url = 'https://dganapro.github.io/juegos/?de=compartido', texto = 'Robots gigantes que se transforman contra una horda de zombis. Gratis, en el navegador.';
    try {
      if (navigator.share) { await navigator.share({ title: 'Escuadrón Gaviota', text: texto, url }); return; }
      await navigator.clipboard.writeText(url); bc.textContent = 'Enlace copiado';
    } catch (e) { if (e.name !== 'AbortError') prompt('Copia el enlace:', url); }
  });

  // --- Mensajes: el formulario aparece solo si el servidor ya tiene la función
  const f = $('[data-mensaje]'), aviso = $('[data-aviso]');
  if (f) {
    listo.then((s) => { if (s !== 404 && enLinea) { f.hidden = false; } });
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const d = new FormData(f), b = f.querySelector('button'), texto = String(d.get('texto')).trim();
      if (d.get('web')) return; // trampa para robots
      if (texto.length < 5) { aviso.textContent = 'Cuéntanos un poco más: al menos 5 letras.'; return; }
      b.disabled = true; aviso.textContent = 'Enviando…';
      let ok = false;
      try {
        const r = await llamar('mensaje_web', { p_visitante: apagado ? uuid() : quien(), p_tema: d.get('tema'), p_texto: texto, p_contacto: String(d.get('contacto')).trim(), p_equipo: equipo });
        ok = r.ok && (await r.json()) === true;
      } catch (err) { /* sin conexión */ }
      b.disabled = false;
      aviso.textContent = ok ? 'Recibido. ¡Gracias!' : 'No se pudo enviar. Tu mensaje sigue aquí: prueba en un rato o usa GitHub.';
      if (ok) f.reset();
    });
  }
})();
