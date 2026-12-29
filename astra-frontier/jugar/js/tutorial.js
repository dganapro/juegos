// TUTORIAL: pasos breves dentro de la misión 01. Cada uno se cumple jugando y ninguno bloquea para siempre.
import { save, persist } from './core.js';
import { play } from './audio.js';

// wait: la primera oleada no empieza hasta superarlo. wave: oleada en la que aparece. max: segundos antes de seguir.
const STEPS = [
  { wait: true, max: 25, text: (k, G) => (G.player.byStick ? 'Pilota con la palanca: a los lados vira, arriba sube y abajo baja' : `Muévete con ${k('move')} y apunta con ${k('look')}`), done: (T) => T.moved > 0.8 && T.turned > 0.7 },
  { wait: true, max: 20, text: (k) => `Acelera: ${k('boost')}`, done: (T) => T.boosted > 0.5 },
  { wait: true, max: 25, text: (k) => `Cambia de forma: ${k('transform')}`, done: (T, G) => G.stats.transforms > 0 },
  { wave: 0, max: 40, text: (k) => `Dispara a los exploradores: ${k('fire')}`, done: (T, G) => G.player.shotsHit >= 6 },
  { wave: 0, max: 40, text: (k) => `Mantén ${k('alt')} para fijar misiles y suelta para lanzarlos`, done: (T) => T.seen.has('salvo') },
  { wave: 1, max: 30, text: (k) => `Elige un objetivo: ${k('next')}`, done: (T, G) => !!G.player.chosen },
  { wave: 1, max: 30, text: (k) => `Da una orden a tu escuadrón: ${k('order')}`, done: (T, G) => G.order !== T.order },
  { wave: 2, max: 60, text: (k) => `Baja en forma Titán y golpea de cerca: ${k('melee')}`, done: (T) => T.seen.has('golpe') },
];

export class Tutorial {
  constructor(game) {
    this.game = game;
    this.i = 0;
    this.t = 0;
    this.moved = this.turned = this.boosted = 0;
    this.yaw = null;
    this.seen = new Set();
    this.order = game.order;
  }
  get step() {
    return STEPS[this.i];
  }
  get waiting() {
    return !!this.step?.wait;
  }
  on(name) {
    this.seen.add(name);
  }
  update(dt) {
    const G = this.game,
      P = G.player,
      s = this.step;
    if (!s) return;
    if (this.rest > 0) {
      this.rest -= dt;
      return;
    }
    if ((s.wave ?? -1) > G.wave) return G.ui.hint(null);
    if (Math.hypot(P.in?.m.x || 0, P.in?.m.y || P.sy || 0) > 0.2) this.moved += dt;
    if (this.yaw !== null) this.turned += Math.abs(P.yaw - this.yaw);
    this.yaw = P.yaw;
    if (P.boosting) this.boosted += dt;
    this.t += dt;
    G.ui.hint(s.text((a) => G.input.label(a), G), this.i, STEPS.length);
    const ok = s.done(this, G);
    if (!ok && this.t < s.max) return;
    if (ok) {
      play('reload');
      G.ui.hintDone();
    }
    this.i++;
    this.t = 0;
    this.rest = 0.7;
    this.seen.clear();
    this.order = G.order;
    if (!this.step) this.end();
  }
  end() {
    this.i = STEPS.length;
    this.game.ui.hint(null);
    save.settings.tutorial = false;
    persist();
  }
}
