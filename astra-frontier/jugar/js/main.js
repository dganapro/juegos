// ARRANQUE: estados de la aplicación, hangar 3D del menú y bucle principal.
import { LOOK } from './look.js';
import * as THREE from 'three';
import { View, Builder, toon, Particles } from './gfx.js';
import { AstraModel, loadUnit, isLoaded } from './mech.js';
import { paintOf } from './player/player.js';
import { squadFor } from './allies.js';
import { Game } from './game.js';
import { UI } from './ui/ui.js';
import { Input, save, persist, exportSave, readSave, replaceSave, isNew, damp, rand } from './core.js';
import { PRESET } from './assist.js';
import { Touch } from './ui/touch.js';
import { native, quit, saveFile, startNative } from './native.js';
import { offline, startOffline, update } from './offline.js';
import { MODULES, PAINTS, UNITS, UPGRADE_COST, unitOf } from './data.js';
import { missionAt, unlocked, zoneOpen } from './progress.js';
import { initAudio, music, play, pauseAudio, engineOff, audioState } from './audio.js';

class Hangar {
  constructor(view) {
    this.view = view;
    const s = (this.scene = new THREE.Scene());
    s.background = new THREE.Color(0x061a28);
    s.fog = new THREE.Fog(0x08283a, 40, 170);
    s.add(new THREE.HemisphereLight(0x9fdcff, 0x2a2f40, 0.9));
    const k = new THREE.DirectionalLight(0xffe6c8, 2.6);
    k.position.set(-24, 34, -30);
    const r = new THREE.DirectionalLight(0xff7a2e, 1.6);
    r.position.set(30, 12, 26);
    if (view.q.sh) {
      k.castShadow = true;
      k.shadow.mapSize.set(1024, 1024);
      const c = k.shadow.camera;
      c.left = c.bottom = -22;
      c.right = c.top = 22;
      k.shadow.normalBias = 0.3;
    }
    s.add(k, r);
    this.rim = r;
    const b = new Builder();
    b.loft(
      [
        [-90, 90, 1],
        [90, 90, 1],
      ],
      0x27465a,
      { p: [0, -0.55, 0], c: 0.02 },
    )
      .cyl(13, 14.5, 1.6, 0x35566b, { axis: 'y', p: [0, 0.5, 0] }, 32)
      .torus(12.6, 0.16, 0x4fe8ff, { r: [Math.PI / 2, 0, 0], p: [0, 1.35, 0], glow: 1.7 }, Math.PI * 2, 48)
      .torus(9, 0.1, 0xff7a2e, { r: [Math.PI / 2, 0, 0], p: [0, 1.32, 0], glow: 1.4 }, Math.PI * 2, 48);
    for (let i = -4; i <= 4; i++) {
      const z = i * 17;
      b.loft(
        [
          [0, 3, 4],
          [40, 3, 4],
        ],
        0x1d3a4c,
        { axis: 'y', p: [-38, 0, z] },
      )
        .loft(
          [
            [0, 3, 4],
            [40, 3, 4],
          ],
          0x1d3a4c,
          { axis: 'y', p: [38, 0, z] },
        )
        .loft(
          [
            [-38, 3, 3],
            [38, 3, 3],
          ],
          0x1d3a4c,
          { axis: 'x', p: [0, 38, z] },
        );
      for (const x of [-36, 36])
        b.loft(
          [
            [8, 0.5, 0.8],
            [20, 0.5, 0.8],
          ],
          0x9feaff,
          { axis: 'y', p: [x, 0, z], glow: 1.25 },
        );
      b.loft(
        [
          [-12, 0.8, 0.3],
          [12, 0.8, 0.3],
        ],
        0xdff8ff,
        { axis: 'x', p: [0, 36, z], glow: 1.4 },
      );
      if (i % 2)
        b.loft(
          [
            [0, 8, 6],
            [5, 8, 6],
          ],
          0xff7a2e,
          { axis: 'y', p: [-29, 0, z] },
        ).loft(
          [
            [0, 6, 6],
            [9, 6, 6],
          ],
          0x47667c,
          { axis: 'y', p: [30, 0, z + 5] },
        );
    }
    for (const x of [1, -1])
      b.loft(
        [
          [0, 2, 2],
          [22, 1.6, 1.6],
        ],
        0xe9b04a,
        { axis: 'y', p: [17 * x, 0, 7] },
      )
        .loft(
          [
            [0, 1.2, 1.2],
            [8, 0.9, 0.9],
          ],
          0x8d97a8,
          { axis: 'x', p: [17 * x, 17, 7], r: [0, x > 0 ? Math.PI : 0, 0] },
        )
        .ball(0.7, 0xff5040, { p: [17 * x, 23, 7], glow: 2 });
    const g = b.build();
    g.children[0].receiveShadow = true;
    s.add(g);
    this.fx = new Particles(s);
    this.t = 0;
    this.mode = 0;
    this.next = 6;
    this.a = 0.75;
    this.cam = new THREE.Vector3(0, 12, -30);
    this.tr = 1;
    this.look = new THREE.Vector3(0, 9, 0);
  }
  // cambia la unidad mostrada; la carga la primera vez
  async paint() {
    const id = (this.id = save.unit);
    const ticket = (this.ticket = (this.ticket || 0) + 1);
    if (!isLoaded(id)) this.onBusy?.(id);
    try {
      await loadUnit(id);
    } catch (e) {
      console.error(e);
      this.id = null;
      this.onFail?.(id);
      return;
    }
    if (ticket !== this.ticket) return;
    const u = unitOf(id);
    this.m?.dispose();
    this.m = new AstraModel(paintOf(u), id);
    this.m.setMode(this.mode, this.mode);
    this.m.k = 1;
    this.tr = 1;
    this.scene.add(this.m.root);
    this.rim.color.set(u.paint.accent);
    const g = new THREE.Color(u.paint.glow).multiplyScalar(2).toArray();
    this.fx.ring(new THREE.Vector3(0, 9, 0), 40, g, 0.6);
    this.fx.spark(new THREE.Vector3(0, 9, 0), 40, g, 34, 0.8);
    this.onBusy?.(null);
  }
  set(m) {
    if (!this.m || m === this.mode || this.tr < 1) return;
    this.m.setMode(this.mode, m);
    this.mode = m;
    this.tr = 0;
    play('transform');
  }
  update(dt, side) {
    this.t += dt;
    if (!this.m) return;
    if (this.tr < 1) {
      this.tr = Math.min(1, this.tr + dt / 1.3);
      this.m.k = this.tr;
      if (Math.random() < 0.5)
        this.fx.spark(new THREE.Vector3(rand(-3, 3), 9 + rand(-3, 3), rand(-3, 3)), 1, [1, 2.2, 2.6], 16, 0.4);
    }
    if (!this.manual && (this.next -= dt) < 0) {
      this.next = this.mode === 1 ? 8 : 6;
      this.set((this.mode + 1) % 3);
    }
    const y = [8.6, 8.5, 9.15][this.mode];
    this.m.root.position.y = damp(
      this.m.root.position.y || y,
      y + (this.mode < 2 ? Math.sin(this.t) * 0.25 : 0),
      4,
      dt,
    );
    // en vuelo se inclina despacio para lucir la silueta
    const fly = this.mode === 0 ? 1 : 0;
    this.lean = damp(this.lean || 0, fly, 3, dt);
    this.m.root.rotation.set(
      this.lean * (0.12 + Math.sin(this.t * 0.7) * 0.05),
      0,
      this.lean * Math.sin(this.t * 0.5) * 0.32,
    );
    this.m.update(dt, {
      grounded: this.mode === 2,
      speed: 0,
      thrust: this.mode < 2 ? 0.45 : 0,
      bank: Math.sin(this.t * 0.5) * 0.4,
    });
    this.a += dt * 0.11;
    const c = this.view.cam,
      w = innerWidth / innerHeight,
      jet = this.lean || 0,
      R = (27 - jet * 4) * Math.max(1, 1.3 / w),
      off = side && w > 1.05 ? -7 : 0,
      // el jet se ve siempre en tres cuartos desde arriba; el robot, en órbita completa
      swing = 0.75 + Math.sin(this.t * 0.22) * 0.55,
      ang = this.a + Math.atan2(Math.sin(swing - this.a), Math.cos(swing - this.a)) * jet;
    c.position.set(Math.sin(ang) * R, 9.5 + jet * 17, -Math.cos(ang) * R);
    c.lookAt(0, 8.6 - jet * 1.2, 0);
    c.translateX(off);
    if (Math.abs(c.fov - 50) > 0.01) {
      c.fov = 50;
      c.updateProjectionMatrix();
    }
    c.updateMatrixWorld();
    if (Math.random() < 0.25)
      this.fx.add(0, rand(-20, 20), rand(1, 20), rand(-20, 20), 0, rand(0.4, 1.5), 0, 0.3, 0, 3, [0.4, 0.9, 1.1]);
    this.fx.update(dt, c);
  }
}

class App {
  constructor() {
    const cv = document.querySelector('#gl');
    this.input = new Input(cv);
    this.touch = new Touch(this);
    this.input.onClear = () => this.touch.release();
    if (isNew) {
      // primera vez: ajustes prudentes en un teléfono y respeto por la preferencia de menos movimiento
      if (this.input.touch.on) Object.assign(save.settings, PRESET.facil, { assist: 'facil', quality: 'media' });
      save.settings.calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
    }
    this.view = new View(cv);
    this.ui = new UI(this);
    offline.onChange = () => this.ui.offline();
    this.game = null;
    this.paused = false;
    this.hangar = new Hangar(this.view);
    this.hangar.onBusy = (id) => this.ui.busy(id);
    this.hangar.onFail = () => this.ui.fail();
    this.hangar.paint();
    this.input.onUnlock = () => this.pause();
    addEventListener('keydown', (e) => {
      if (e.code === 'Enter' && this.game && !this.paused) this.go('skiptuto');
      const n = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
      if (n >= 0 && this.game?.state === 'pick') this.go('boost', n);
      if (e.code === 'Escape' && this.game && !this.input.capture) {
        if (this.paused) {
          if (!document.querySelector('.ctl, #screen.edit')) this.go('resume');
        } else this.pause();
      }
    });
    addEventListener('blur', () => {
      this.away = true;
      if (this.input.active) this.pause();
    });
    addEventListener('focus', () => (this.away = false));
    // al ocultar la página no siempre se pierde el foco (llamadas, cambio de app en el móvil)
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.pause();
      pauseAudio(document.hidden || this.paused);
    });
    // el foco del mando se marca aparte: el navegador solo resalta el del teclado
    for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => document.body.classList.remove('pad'));
    // un clic en la pausa no debe despertar el sonido del combate
    const sound = () => {
      initAudio();
      if (this.paused) pauseAudio(true);
    };
    // en táctil, el navegador solo permite el sonido al levantar el dedo
    for (const e of ['pointerdown', 'pointerup']) addEventListener(e, sound);
    addEventListener('keydown', sound, { once: true });
    this.go('menu');
    this.last = performance.now();
    if (!window.__MANUAL) requestAnimationFrame((t) => this.loop(t));
  }
  pause() {
    if (!this.game || this.game.state !== 'play' || this.paused) return;
    this.paused = true;
    this.input.active = false;
    this.input.clear();
    this.input.unlock();
    this.ui.pause();
    pauseAudio(true);
  }
  leave() {
    engineOff();
    LOOK.real = false; // el hangar conserva su dibujo
    if (this.game) {
      this.game.dispose();
      this.game = null;
    }
    this.paused = false;
    this.input.active = false;
    this.input.clear();
    pauseAudio(false);
    this.view.use(this.hangar.scene);
    music(1);
  }
  go(k, v) {
    const U = this.ui;
    this.input.capture = this.input.capturePad = null;
    if (this.touch.editing && k !== 'resetlayout') this.touch.edit(false);
    switch (k) {
      case 'menu':
      case 'missions':
      case 'survival':
      case 'career':
      case 'challenges':
      case 'hangar':
      case 'units':
      case 'credits':
      case 'settings':
      case 'brief':
      case 'quit':
      case 'giveup':
        if (this.game) this.leave();
        // seguir una partida guardada puede haber cambiado la unidad
        if (this.hangar.id !== save.unit) this.hangar.paint();
        this.view.use(this.hangar.scene);
        music(1);
        this.where = k;
        this.hangar.manual = k === 'hangar';
        if (k === 'brief') this.mi = this.pickMission(v ?? this.mi ?? 0);
        if (k === 'menu') this.mi = 0;
        U[k === 'quit' || k === 'giveup' ? 'menu' : k]();
        break;
      case 'diff':
        save.difficulty = v;
        persist();
        U[this.where === 'brief' ? 'brief' : 'missions']();
        break;
      case 'paint':
        if (!unlocked(save, PAINTS[v])) break;
        save.paint = +v;
        persist();
        this.hangar.paint();
        U.hangar();
        break;
      case 'unit':
        this.pick(v);
        break;
      case 'module':
        if (!unlocked(save, MODULES[v])) break;
        save.module = save.module === v ? null : v;
        persist();
        U.hangar();
        break;
      case 'hmode':
        this.hangar.set(+v);
        break;
      case 'upgrade': {
        const c = UPGRADE_COST[save.upgrades[v]];
        if (c !== undefined && save.credits >= c) {
          save.credits -= c;
          save.upgrades[v]++;
          persist();
          U.hangar();
        }
        break;
      }
      case 'resetbinds':
        save.settings.binds = {};
        save.settings.pad = {};
        persist();
        U.controls();
        break;
      case 'controls':
        if (!this.game) this.where = k;
        U.controls(v);
        break;
      case 'assist':
        Object.assign(save.settings, PRESET[v], { assist: v });
        persist();
        U.controls();
        document.querySelector(`[data-go=assist][data-v=${v}]`).focus({ preventScroll: true });
        break;
      case 'edit':
        U.editTouch();
        this.touch.edit(true);
        break;
      case 'resetlayout':
        save.settings.layout = {};
        persist();
        this.touch.layout();
        break;
      case 'psettings':
        U.settings('pause');
        break;
      case 'moves':
        U.moves();
        break;
      case 'pause':
        U.pause();
        break;
      case 'launch':
      case 'resumeRun':
        if (v !== undefined) this.mi = this.pickMission(v);
        this.touch.full();
        // la escena de entrada solo se ve al despegar desde el informe, no al repetir
        this.start(k === 'resumeRun' ? save.checkpoint : null, this.mi, k === 'launch' && !this.game);
        break;
      case 'resume':
        this.touch.full();
        U.hide();
        this.paused = false;
        this.input.active = true;
        this.input.lock();
        pauseAudio(false);
        break;
      case 'skiptuto':
        this.game?.tutorial?.end();
        if (this.paused) U.pause();
        break;
      case 'export':
        this.exportSave();
        break;
      case 'import':
        this.importSave();
        break;
      case 'doimport':
        if (this.incoming && replaceSave(this.incoming)) location.reload();
        break;
      case 'download':
        startOffline(true);
        break;
      case 'exit':
        quit();
        break;
      case 'update':
        update();
        break;
      case 'boost':
        // al aparecer, las cartas esperan un instante: quien venía disparando no elige sin querer
        if (this.ui.fresh() || !this.game?.choose(+v)) break;
        if (this.game.kit.due) this.game.offer();
        if (this.game.state === 'pick') break;
        U.hide();
        this.input.active = true;
        this.input.lock();
        break;
      case 'reroll':
        if (!this.ui.fresh() && this.game?.state === 'pick' && this.game.kit.reroll()) {
          persist();
          U.pick(this.game);
        }
        break;
      case 'continue':
        U.hide();
        this.game.useContinue();
        this.input.active = true;
        this.input.lock();
        break;
    }
  }
  // botón Atrás de Android: pausa, sigue o vuelve al menú anterior. false: no queda nada que cerrar
  back() {
    const find = (q) => document.querySelector(`#screen:not([hidden])${q}`);
    if (this.game?.state === 'play' && !this.paused) this.pause();
    else if (find(' .menu')) return false;
    else ['.edit [data-go=controls]', ' .back', ' [data-go=resume]', ' [data-go=settings]', ' [data-go=menu]'].map(find).find(Boolean)?.click();
    return true;
  }
  exportSave() {
    const name = `astra-frontier-partida-${new Date().toISOString().slice(0, 10)}.json`;
    if (native === 'android') return saveFile(name, exportSave()).catch((e) => console.error(e));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([exportSave()], { type: 'application/json' }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  importSave() {
    const f = document.createElement('input');
    f.type = 'file';
    f.accept = '.json,application/json';
    f.onchange = async () => {
      const r = f.files[0] && f.files[0].size < 1e6 ? readSave(await f.files[0].text()) : null;
      this.incoming = r?.save;
      this.ui.importCheck(r);
    };
    f.click();
  }
  // número de misión o id de una zona de supervivencia ya abierta
  pickMission(v) {
    const m = missionAt(v);
    if (m?.survival) return zoneOpen(save, m) ? v : 0;
    return +v || 0;
  }
  pick(id) {
    if (this.game || !UNITS.some((u) => u.id === id)) return;
    save.unit = id;
    persist();
    this.hangar.next = 6;
    this.hangar.paint();
    this.ui[this.where === 'hangar' ? 'hangar' : 'menu']();
    document.querySelector(`[data-go="unit"][data-v="${id}"]`)?.focus({ preventScroll: true });
  }
  // carga tu unidad y las del escuadrón antes de despegar
  async start(checkpoint, mission = 0, intro = false) {
    if (this.starting) return;
    this.starting = true;
    if (checkpoint?.unit) save.unit = checkpoint.unit;
    this.mi = checkpoint ? checkpoint.mission || 0 : mission;
    if (this.game) this.leave();
    this.input.lock();
    this.ui.loading();
    try {
      await Promise.all([save.unit, ...squadFor(save.unit).map((s) => s.unit)].map((u) => loadUnit(u)));
      this.ui.hide();
      this.view.fresh();
      this.game = new Game(this.view, this.input, this.ui, this.mi, checkpoint, intro);
      save.played = true;
      persist();
      this.input.clear();
      this.input.active = true;
      // si te fuiste a otra ventana durante la carga, la partida te espera en pausa
      if (this.away || document.hidden) this.pause();
    } catch (e) {
      console.error(e);
      this.input.unlock();
      this.ui.fail();
    } finally {
      this.starting = false;
    }
  }
  tick(dt) {
    this.input.poll();
    if (this.game) {
      const menu = this.paused || this.game.state !== 'play';
      if (this.input.pad?.buttons[9]?.pressed && !this.st) this.paused ? this.go('resume') : this.pause();
      this.st = this.input.pad?.buttons[9]?.pressed;
      if (!this.paused) {
        if (this.game.state !== 'play') this.input.active = false;
        this.input.keep = this.game.freeze > 0;
        this.game.update(dt);
        if (this.game?.state === 'play') this.ui.draw(this.game, dt);
        this.input.end();
      }
      if (menu) this.padMenu(dt);
    } else {
      this.hangar.update(Math.min(dt, 0.05), this.where === 'hangar');
      this.padMenu(dt);
    }
  }
  // cruceta o stick izquierdo para moverse, A elige, B vuelve
  padMenu(dt) {
    const i = this.input;
    if (!i.pad) return;
    const step = i.padStep();
    // un menú que aparece solo no debe tragarse el botón que se venía pulsando al jugar
    if ((this.ui.guard = Math.max(0, this.ui.guard - dt)) > 0) return;
    if (i.capturePad) return;
    if (i.capture) {
      if (i.padHit.has(1)) {
        const c = i.capture;
        i.capture = null;
        c(null);
      }
      return;
    }
    const b = [...document.querySelectorAll('#screen :is(button, input, select):not(:disabled)')];
    if (!b.length) return;
    const at = document.activeElement,
      c = b.indexOf(at);
    let to = step.y;
    if (step.x) {
      if (c >= 0 && at.type === 'range') {
        step.x > 0 ? at.stepUp() : at.stepDown();
        at.dispatchEvent(new Event('input'));
      } else if (c >= 0 && at.tagName === 'SELECT') {
        at.selectedIndex = Math.min(at.length - 1, Math.max(0, at.selectedIndex + step.x));
        at.dispatchEvent(new Event('change'));
      } else to ||= step.x;
    }
    if (to) {
      document.body.classList.add('pad');
      b[c < 0 ? 0 : (c + to + b.length) % b.length].focus();
    }
    if (i.padHit.has(0)) (b[c] || b[0]).click();
    else if (i.padHit.has(1)) {
      if (this.paused && document.querySelector('[data-go="resume"]')) this.go('resume');
      else document.querySelector('#screen .back')?.click();
    }
  }
  loop(t) {
    requestAnimationFrame((n) => this.loop(n));
    const dt = (t - this.last) / 1000;
    this.last = t;
    // por debajo de 30 FPS se reparte el tiempo en subpasos: el juego no va a cámara lenta
    const total = Math.min(dt, 0.2);
    const n = Math.max(1, Math.ceil(total * 30));
    for (let i = 0; i < n; i++) this.tick(total / n);
    this.view.render();
    if (this.game?.state === 'play' && !this.paused && this.game.time > 3) this.view.pace(dt);
    this.fps(dt);
  }
  // cuadros por segundo y peor cuadro de cada segundo, para medir en cada equipo
  fps(dt) {
    const f = (this.f ||= { n: 0, t: 0, max: 0, el: document.querySelector('#fps') });
    f.el.hidden = !save.settings.fps;
    f.n++;
    f.t += dt;
    f.max = Math.max(f.max, dt);
    if (f.t < 1) return;
    if (save.settings.fps) f.el.textContent = `${Math.round(f.n / f.t)} FPS, peor cuadro ${Math.round(f.max * 1000)} ms, ${this.view.r.domElement.width} × ${this.view.r.domElement.height}`;
    f.n = f.t = f.max = 0;
  }
}
try {
  const load = document.querySelector('#load');
  await loadUnit(unitOf(save.unit).id, (e) => {
    load.textContent = `Preparando el hangar… ${(e.loaded / 1048576).toFixed(1)} MB`;
  });
  window.ASTRA = new App();
  window.ASTRA.audio = audioState;
  load.remove();
  startOffline();
  startNative();
} catch (e) {
  console.error(e);
  document.querySelector('#load').textContent =
    'No se pudo iniciar el juego. Prueba con Chrome o Edge y la aceleración por hardware activada.';
}
