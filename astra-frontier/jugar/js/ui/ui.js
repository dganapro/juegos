// INTERFAZ: contenedor y utilidades de pantalla.
import { clamp } from '../core.js';
import { play } from '../audio.js';
import { Menus } from './menus.js';
import { Hud } from './hud.js';

const $ = (s) => document.querySelector(s);

export class UI {
  constructor(app) {
    this.app = app;
    this.cv = $('#over');
    this.c = this.cv.getContext('2d');
    this.hitT = this.killT = this.warn = this.hurtA = 0;
    this.hurtDir = [];
    this.last = {};
    this.guard = 0; // segundos en los que el mando no elige nada
    addEventListener('resize', () => this.size());
    this.size();
    document.addEventListener('click', (e) => {
      const b = e.target.closest('[data-go]');
      if (b && !b.disabled) {
        play('ui');
        this.app.go(b.dataset.go, b.dataset.v);
      }
    });
  }
  size() {
    const r = Math.min(devicePixelRatio || 1, 2);
    this.cv.width = innerWidth * r;
    this.cv.height = innerHeight * r;
    this.r = r;
  }
  panel(html, cls = '') {
    const s = $('#screen');
    s.className = cls;
    s.innerHTML = html;
    s.hidden = !html;
    s.scrollTop = 0;
    s.querySelector('[autofocus]')?.focus({ preventScroll: true });
  }
  hide() {
    this.panel('');
  }

  // ---------- menús ----------

  // ---------- eventos de partida ----------
  set(id, v) {
    if (this.last[id] !== v) {
      this.last[id] = v;
      $(id).textContent = v;
    }
  }
  // enciende o apaga un control en pantalla
  lit(id, on) {
    if (this.last['lit' + id] === on) return;
    this.last['lit' + id] = on;
    $(id)?.classList.toggle('lit', on);
  }
  w(id, v) {
    v = Math.round(clamp(v) * 1000) / 10;
    if (this.last[id] !== v) {
      this.last[id] = v;
      $(id).style.transform = `scaleX(${v / 100})`;
    }
  }
}

Object.assign(UI.prototype, Menus, Hud);
