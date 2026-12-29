// PAQUETES: lo que cambia cuando el juego corre instalado en Windows (Tauri) o en Android (Capacitor).
const cap = window.Capacitor;
// 'windows', 'android' o null en el navegador
export const native = window.__TAURI__ ? 'windows' : cap?.isNativePlatform?.() ? 'android' : null;

const win = () => window.__TAURI__.window.getCurrentWindow();

// Android guarda con su propio selector de archivos: su visor no admite descargas. Devuelve si se guardó
export const saveFile = async (name, text) => (await cap.nativePromise('Archivos', 'guardar', { name, text })).saved;

export const quit = () => win().close();

export function startNative() {
  if (native !== 'windows') return;
  addEventListener('keydown', async (e) => {
    if (e.code !== 'F11' || e.repeat) return;
    e.preventDefault();
    await win().setFullscreen(!(await win().isFullscreen()));
  });
}
