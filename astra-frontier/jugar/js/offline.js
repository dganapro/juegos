// SIN CONEXIÓN: registra sw.js y cuenta al menú en qué estado está la descarga.
// Estados: no (no disponible), manual (ahorro de datos), bajando, listo, nueva (hay actualización) y error.
import { native } from './native.js';

export const offline = { state: 'no', part: 0, onChange: null };
let reg = null;
let asked = false;

const set = (state, part = 0) => {
  Object.assign(offline, { state, part });
  offline.onChange?.();
};
// en localhost los archivos ya están en el equipo y una copia guardada estorba al programar: usar ?sw para probarlo
const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) && !new URLSearchParams(location.search).has('sw');

export async function startOffline(force) {
  if (!('serviceWorker' in navigator) || !isSecureContext || local || native) return; // instalado, el juego ya está entero en el equipo
  const sw = navigator.serviceWorker;
  try {
    const had = await sw.getRegistration();
    if (!had?.active && !force && navigator.connection?.saveData) return set('manual');
    if (!reg) {
      sw.addEventListener('message', ({ data }) => {
        if (data.tipo === 'progreso') set('bajando', data.hecho);
        else if (data.tipo === 'listo') set('listo');
        // si ya hay una versión guardada, que falle la siguiente no impide jugar
        else if (data.tipo === 'error') set(reg?.active ? 'listo' : 'error');
      });
      sw.addEventListener('controllerchange', () => asked && location.reload());
    }
    if (!had?.active) set('bajando');
    reg = await sw.register('sw.js', { updateViaCache: 'none' });
    if (reg.waiting && reg.active) return set('nueva');
    if (reg.active) set('listo');
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w?.addEventListener('statechange', () => w.state === 'installed' && reg.active && reg.waiting && set('nueva'));
    });
    // que el navegador no borre la partida ni el juego por falta de espacio
    navigator.storage?.persist?.();
  } catch {
    set(reg?.active ? 'listo' : 'no');
  }
}
export function update() {
  asked = true;
  reg?.waiting?.postMessage('activar');
}
