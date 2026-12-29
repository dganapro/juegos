// PARTIDA: bucle de combate, oleadas por datos, puntuación, combos, vidas, jefe y resultados.
import * as THREE from 'three';
import { World } from './world.js';
import { SkyWorld } from './skyworld.js';
import { MoonWorld } from './moonworld.js';
import { Particles, Shots, Casings, Builder } from './gfx.js';
import { Player } from './player/player.js';
import { Enemy } from './enemies/enemy.js';
import { Boss } from './enemies/boss.js';
import { CapitalShip, ALT } from './enemies/ship.js';
import { Marea } from './enemies/marea.js';
import { obsidianEntrance, shipEntrance, mareaEntrance, fallScene } from './enemies/entrances.js';
import { Formation, placeFormation } from './enemies/formation.js';
import { ADAPT, CAREER, DAILY, DIFFICULTY, MULTI, OBJECTIVE, ORDERS, PERFECT, SCORING, SHIELD, SURVIVAL, SYNC, ENEMIES, WEAPONS } from './data.js';
import { RANKS, award, bank, better, gainXp, opensAt, today, difficultyIndex, enter, missionAt, rate, survivalHp, survivalPressure, survivalWave } from './progress.js';
import { save, persist, rand, clamp, lerp, damp, smooth } from './core.js';
import { Ally, squadFor } from './allies.js';
import { warmArmor } from './armor.js';
import { Tutorial } from './tutorial.js';
import { Clash } from './combat.js';
import { Lamps } from './lights.js';
import { Kit } from './boosts.js';
import { LOOK } from './look.js';
import { Drops } from './drops.js';
import { Maneuvers } from './maneuvers.js';
import { pilotScene } from './scenes.js';
import { play, music, listener, engine, engineOff, intensity } from './audio.js';
const V = new THREE.Vector3(),
  W = new THREE.Vector3(),
  D = new THREE.Vector3(),
  v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

const WORLDS = { colonia: World, cielo: SkyWorld, luna: MoonWorld };

// no cuentan para la precisión: no gastan munición
const FREE = new Set(['aliado', 'filo', 'nova', 'tecnica', 'maniobra', 'gemelo', 'extra']);
// golpes de cerca: el escudo mira de dónde pega el jugador, no dónde cae el golpe
const NEAR = new Set(['melee', 'blast', 'tecnica', 'dash', 'corona']);
// con qué se hizo cada baja, para los encargos
const KILL = { melee: 'kMelee', blast: 'kMelee', filo: 'kMelee', dash: 'kMelee', misil: 'kMissile', extra: 'kMissile', tecnica: 'kTech' };

// ajuste de una dificultad para esta misión; supervivencia y la operación del día no usan el de campaña
const tuned = (id, m) => ({ ...DIFFICULTY[id], ...(m.survival ? null : DIFFICULTY[id].campaign) });

export class Game {
  constructor(view, input, ui, missionIndex = 0, checkpoint = null, intro = false) {
    Object.assign(this, {
      view,
      input,
      ui,
      state: 'play',
      enemies: [],
      timers: [],
      tokens: 0,
      aura: 1,
      time: 0,
      slow: 0,
      freeze: 0,
      last: 0,
      shakeN: 0,
      wave: -1,
      waveT: 0,
      queue: [],
      boss: null,
      cine: null,
      chat: null, // oleada recién superada: puede traer una escena entre pilotos
      talk: [],
      talkT: 0,
      marks: [],
      pops: [],
      radarFar: false,
      order: 'cubrir',
      salvoT: 0,
      pressure: 1,
    });
    this.mission = missionIndex === DAILY.id ? today(save) : missionAt(missionIndex);
    this.daily = !!this.mission.day;
    this.survival = !!this.mission.survival;
    this.cleared = 0; // oleadas superadas en supervivencia
    this.run = Date.now(); // identifica la partida en la tabla de puntuación
    this.mi = missionIndex;
    this.diff = tuned(save.difficulty, this.mission);
    this.diff.score *= this.mission.score || 1;
    this.lives = 3;
    if (this.survival) this.diff.continues = 0;
    this.continues = this.diff.continues;
    this.score = 0;
    this.combo = 0;
    this.comboT = 0;
    this.mult = 1;
    this.stats = { kills: 0, taken: 0, transforms: 0, tkills: 0, best: 1, perfect: 0, bonus: 0, limbs: 0, lances: 0, walls: 0, gnaws: 0, spare: 0, maxHits: 0, breaks: 0, waves: 0, bosses: 0, big: 0, kMelee: 0, kMissile: 0, kTech: 0, multi: 0, dodges: 0, drops: 0 };
    this.earned = { xp: 0, levels: [], mastery: [], jobs: [] };
    this.multi = { n: 0, t: 0 };
    this.perfT = 0;
    this.clash = new Clash(this);
    this.scene = new THREE.Scene();
    LOOK.real = this.scene.userData.real = !!WORLDS[this.mission.world].real;
    this.world = new WORLDS[this.mission.world](this.scene, this);
    this.fx = new Particles(this.scene);
    this.lamps = this.fx.lamps = new Lamps(this.scene);
    this.shots = new Shots(this.scene);
    this.casings = new Casings(this.scene);
    this.player = new Player(this);
    this.player.spawn(this.world.start, 0);
    this.player.invuln = 4;
    this.squad = new Maneuvers(this);
    this.kit = new Kit(this);
    this.drops = new Drops(this);
    this.allies = squadFor(save.unit).map((d) => new Ally(this, d));
    const mk = new THREE.RingGeometry(0.88, 1, 40).rotateX(-Math.PI / 2);
    this.markPool = Array.from({ length: 14 }, () => {
      const m = new THREE.Mesh(
        mk,
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(3, 0.5, 0.4),
          transparent: true,
          depthWrite: false,
          fog: false,
        }),
      );
      m.visible = false;
      this.scene.add(m);
      return m;
    });
    warmArmor(this.scene);
    view.use(this.scene);
    music(2);
    if (checkpoint) this.restore(checkpoint);
    this.banked = { ...this.stats };
    if (this.survival) this.kit.prepare();
    this.ui.hud(this);
    this.next = 2.2;
    this.hold = 3;
    this.ui.card(this, 'title');
    if (this.mission.id === 'm01' && !checkpoint && save.settings.tutorial) this.tutorial = new Tutorial(this);
    if (this.mission.id === 'm01' && intro) this.arrival();
    else if (intro) this.pilots('inicio');
  }
  emit(n, ...a) {
    this.tutorial?.on(n);
    this.ui.event(this, n, ...a);
    if (n === 'down') this.onDown();
    if (n === 'bossDying') {
      this.sealed = true; // con el jefe cayendo la misión ya está ganada
      this.bossFall();
    }
    if (n === 'reactorLost' && !this.sealed && !this.world.reactors.some((r) => r.alive))
      this.end(false, this.mission.objective.lost);
  }
  // ---------- presión adaptativa ----------
  // sube o baja un poco la presión según cómo va la partida, dentro del margen de la dificultad
  adapt(d) {
    if (!save.settings.adapt || this.survival) return; // en supervivencia la presión sube igual para todos
    this.pressure = clamp(this.pressure + d, ...this.diff.adapt);
  }
  get foeDamage() {
    return this.diff.damage * this.pressure;
  }
  // lo que hay que defender aguanta aparte: subir el daño al jugador no lo condena
  get objectiveDamage() {
    return this.foeDamage * (this.diff.objective ?? 1);
  }
  get tokenCap() {
    return Math.max(2, Math.round(this.diff.tokens * this.pressure));
  }
  // ---------- órdenes al escuadrón ----------
  command(id) {
    const P = this.player;
    if (id === 'atacar') {
      const t = P.aimed || P.locks[0];
      this.focus = t ? { e: t.e, limb: t.limb } : null;
      if (t && this.salvoT <= 0) {
        this.salvoT = ORDERS.atacar.salvo;
        this.allies.forEach((a) => a.salvo(t));
      }
    }
    if (id === this.order && id !== 'atacar') return;
    this.order = id;
    play('talk');
    this.ui.toast(`Escuadrón: ${ORDERS[id].label.toLowerCase()}`, 1);
  }
  orders(dt) {
    this.salvoT = Math.max(0, this.salvoT - dt);
    const I = this.input,
      k = Object.keys(ORDERS);
    if (I.pressed('order')) this.command(k[(k.indexOf(this.order) + 1) % 3]);
    ['o1', 'o2', 'o3'].forEach((o, i) => I.pressed(o) && this.command(k[i]));
    if (I.pressed('squad') || I.chord('boost', 'special')) this.squad.use();
  }
  // escena entre pilotos; false si en este momento de la misión no hay ninguna
  pilots(moment, done) {
    const scene = pilotScene(this, moment, done);
    if (scene) this.cine = scene;
    return !!scene;
  }
  later(t, fn) {
    this.timers.push({ t, fn });
  }
  shake(n) {
    if (n > 0.15) this.input.rumble(n, 90 + n * 140);
    this.shakeN = Math.max(this.shakeN, n);
  }

  // ---------- consultas y daño ----------
  targets() {
    if (this.tCache) return this.tCache;
    const o = [];
    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (e.boss) {
        if (!e.intro && !e.dying) for (const s of e.spheres()) if (s.core || s.limb) o.push({ e, ...s });
      } else o.push({ e, p: e.pos, r: e.radius });
    }
    return (this.tCache = o);
  }
  spheresOf(e) {
    return e.boss ? e.spheres() : [{ p: e.pos, r: e.radius }];
  }
  // from: de dónde viene el golpe, para los escudos; si falta, del jugador
  damage(e, d, at, src, part, from) {
    if (src === 'aliado') {
      if (e.blocks?.(from || at) && !(e.broken > 0)) d *= SHIELD.leak;
      // sin orden de ataque o defensa, el escuadrón te deja la baja
      if (this.order !== 'cubrir' || e.hp > d + 1) e.hit(d, at, src, part);
      return d;
    }
    const wall = e.blocks?.(from || this.player.pos);
    d = this.clash.strike(e, this.kit.boost(e, d), src);
    if (wall && !(e.broken > 0)) {
      d *= SHIELD.leak;
      e.clang(at);
    }
    const n = e.hit(d, at, src, part);
    if (!n) return 0;
    this.kit.hit(e, at, src);
    this.clash.count(src);
    if (src !== 'boss') {
      this.player.gauge = Math.min(100, this.player.gauge + n * this.player.mech.overdrive.perDamage);
      if (this.pops.length < 40)
        this.pops.push({ p: at.clone(), n: Math.round(n), t: 0, big: n > 80 || !!part?.core, x: rand(-14, 14) });
      this.ui.hitT = 0.12;
      this.ui.killT = e.alive ? this.ui.killT : 0.3;
    }
    return n;
  }
  splash(at, r, d, src, full) {
    let n = 0;
    // copia: quien llama suele pasar un vector temporal que cada impacto reutiliza
    const p = at.clone();
    for (const e of [...this.enemies]) {
      if (!e.alive) continue;
      let b = null,
        bd = 1e9;
      for (const s of this.spheresOf(e)) {
        const q = s.p.distanceTo(p) - s.r;
        if (q < bd || (s.core && q < r)) {
          bd = Math.min(q, bd);
          b = s;
        }
      }
      if (bd < r) {
        this.damage(e, d * (full ? 1 : clamp(1.25 - Math.max(0, bd) / r, 0.35, 1)), b.p, src, b, NEAR.has(src) ? null : p);
        this.fx.spark(b.p, 8, [1.4, 2.4, 2.8], 40, 1);
        n++;
      }
    }
    return n;
  }
  foeMissiles(from, n, dmg) {
    const P = this.player;
    for (let i = 0; i < n; i++)
      this.later(i * 0.09, () => {
        if (!P.alive) return;
        D.set(rand(-1, 1), rand(0.3, 1.2), rand(-1, 1)).normalize().multiplyScalar(74);
        this.shots.fire({
          pos: from,
          vel: D,
          foe: true,
          kind: 'missile',
          damage: dmg,
          turn: 1.55,
          life: 6,
          size: 1.3,
          splash: 5,
          target: { e: P, p: P.pos },
        });
        play('missile', from);
      });
    this.ui.warn = 2;
  }
  mortar(from, T, m) {
    V.copy(T);
    if (T === this.player.pos) V.addScaledVector(this.player.vel, 0.8);
    V.x += rand(-16, 16);
    V.z += rand(-16, 16);
    V.y = 1;
    const t = 2.6,
      g = 30;
    D.subVectors(V, from).divideScalar(t);
    D.y += (g * t) / 2;
    this.shots.fire({
      pos: from,
      vel: D,
      foe: true,
      kind: 'orb',
      damage: m.damage,
      size: 2.2,
      color: 0xffa03c,
      grav: g,
      splash: m.radius,
      life: 4,
    });
    this.marks.push({ p: V.clone(), r: m.radius, t, max: t });
    play('canon', from);
  }

  spawn(type, at) {
    let p = at;
    if (!p) {
      const a = rand(6.283),
        d = ENEMIES[type],
        r = d.fly ? rand(330, 430) : rand(300, 380);
      const c = this.player.pos;
      p = v3(c.x * 0.35 + Math.cos(a) * r, d.fly ? rand(60, 130) : 6.5, c.z * 0.35 + Math.sin(a) * r);
      const L = Math.hypot(p.x, p.z);
      const lim = this.world.arena - 25;
      if (L > lim) {
        p.x *= lim / L;
        p.z *= lim / L;
      }
      if (this.world.abyss) p.y += 45;
    }
    const e = new Enemy(this, type, p);
    this.enemies.push(e);
    this.fx.ring(p, 30, [2.6, 0.5, 0.9], 0.6);
    this.fx.flash(p, 30, [2.4, 0.5, 0.8], 0.3);
    return e;
  }

  spawnForm(f, at) {
    const lead = this.spawn(f.lead || f.type, at),
      c = this.player.pos;
    lead.yaw = Math.atan2(lead.pos.x - c.x, lead.pos.z - c.z);
    const places = placeFormation(f.n, f.shape, lead.pos, lead.yaw);
    const all = [lead, ...places.slice(1).map((p) => this.spawn(f.type, p))];
    all.forEach((e) => (e.yaw = lead.yaw));
    return new Formation(this, f.shape, all);
  }

  // ---------- puntuación ----------
  add(n) {
    this.score += Math.round(n * this.diff.score);
  }
  bonus(txt, n, p) {
    this.add(n);
    this.stats.bonus += n;
    this.ui.toast(`${txt}  +${n}`);
  }
  killed(e, src) {
    this.stats.kills++;
    if (e.boss) this.stats.bosses++;
    else if (e.d.score > 500) this.stats.big++;
    if (src === 'aliado') {
      const n = Math.round(e.d.score / 2);
      this.add(n);
      this.pops.push({ p: e.pos.clone(), txt: `Escuadrón +${Math.round(n * this.diff.score)}`, t: 0, x: 0 });
      return;
    }
    if (KILL[src]) this.stats[KILL[src]]++;
    this.squad.gain(e.d.score > 500 ? SYNC.big : SYNC.kill);
    this.combo++;
    this.comboT = SCORING.comboTime;
    this.mult = Math.min(SCORING.comboMax, 1 + Math.floor(this.combo / SCORING.comboKills));
    this.stats.best = Math.max(this.stats.best, this.mult);
    let n = e.d.score * this.mult;
    if (this.player.bonus > 0 && !e.boss) {
      n *= 1 + SCORING.transformKill;
      this.stats.tkills++;
      this.ui.toast('Baja en transformación  +50 %');
    }
    this.add(n);
    this.player.gauge = Math.min(
      100,
      this.player.gauge + this.player.mech.overdrive.perKill * (e.d.score > 500 ? 3 : 1),
    );
    this.pops.push({ p: e.pos.clone(), txt: '+' + Math.round(n * this.diff.score), t: 0, x: 0 });
    if (e.type === 'commander')
      this.later(0.5, () => this.say([['lira', 'Comandante eliminado. La formación se deshace, ¡aprovecha!']]));
    if (e.boss) return;
    if (src) {
      this.spree();
      this.kit.kill(e, src);
      this.drops.from(e);
    }
    // cuanto mayor y más cercana la baja, más se nota
    const near = clamp(1.3 - e.pos.distanceTo(this.player.pos) / 170);
    if (e.d.score > 500) {
      this.freeze = 0.07;
      this.shake(Math.max(0.6, near));
    } else this.shake(0.3 * near);
    if (this.waveOn && !this.boss && !this.queue.length && !this.enemies.some((o) => o.alive && o !== e)) this.last = 0.6;
  }
  // bajas seguidas en muy poco tiempo
  spree() {
    const M = this.multi;
    M.n = M.t > 0 ? M.n + 1 : 1;
    M.t = MULTI.time;
    if (M.n === 3) this.stats.multi++;
    const hit = MULTI.names.find(([n]) => n === M.n);
    if (!hit) return;
    const n = MULTI.score * M.n * (M.n - 1);
    this.add(n);
    this.stats.bonus += n;
    this.ui.feat(hit[1], `+${Math.round(n * this.diff.score)}`, M.n);
    play('lock');
  }
  // un disparo te roza en un dash recién iniciado: el enemigo se ralentiza y cargas el especial
  perfect() {
    const P = this.player;
    if (this.perfT > 0 || P.dodge < P.mech.dodge.time * PERFECT.from) return;
    this.perfT = PERFECT.cooldown;
    this.stats.dodges++;
    this.slow = Math.max(this.slow, PERFECT.slow);
    P.gauge = Math.min(100, P.gauge + PERFECT.gauge);
    P.energy = Math.min(100, P.energy + P.mech.dodge.cost);
    this.squad.gain(PERFECT.sync);
    this.fx.ring(P.pos, 30, P.tint(2.4), 0.35);
    this.ui.feat('Esquiva perfecta', '', 1);
    play('shield');
  }
  // ---------- carrera ----------
  // suma lo hecho desde la última vez, así salir a mitad no borra lo ganado
  bank() {
    const g = bank(save, this.player.unit.id, this.stats, this.banked, this.diff.score);
    this.banked = { ...this.stats };
    this.gather(g);
    persist();
    return g;
  }
  gather(g) {
    const E = this.earned;
    E.xp += g.xp;
    for (const k of ['levels', 'mastery', 'jobs']) E[k].push(...(g[k] || []));
  }
  // lo mismo, avisando en pantalla
  report() {
    const g = this.bank();
    g.jobs.forEach((j, i) => this.later(1 + i * 0.6, () => this.ui.toast(`Encargo cumplido: ${j.text}`, 1)));
    for (const l of g.levels)
      this.later(1.6, () => {
        this.ui.toast(`Nivel de piloto ${l}: +${CAREER.credits} créditos`, 1);
        for (const t of opensAt(l)) this.ui.toast(t, 1);
        play('overdrive');
      });
  }
  // ---------- refuerzos ----------
  // la partida se detiene mientras eliges
  offer() {
    this.kit.deal();
    if (!this.kit.cards.length) return;
    this.state = 'pick';
    engineOff();
    this.input.unlock();
    this.input.clear();
    this.ui.pick(this);
    play('wave');
  }
  choose(i) {
    if (this.state !== 'pick' || !this.kit.take(i)) return false;
    play('overdrive');
    this.state = 'play';
    this.next = Math.max(this.next, 1.6);
    return true;
  }
  // ---------- oleadas ----------
  // punto de control: se guarda al empezar cada oleada
  checkpoint(i) {
    save.checkpoint = {
      unit: save.unit,
      mission: this.mi,
      wave: i,
      pressure: this.pressure,
      sync: this.squad.sync,
      score: this.score,
      lives: this.lives,
      continues: this.continues,
      difficulty: save.difficulty,
      time: this.time,
      stats: { ...this.stats },
      reactors: this.world.reactors.map((r) => r.hp),
    };
    persist();
  }
  restore(c) {
    this.wave = c.wave - 1;
    this.score = c.score;
    this.lives = Math.max(1, c.lives);
    this.continues = c.continues;
    this.pressure = c.pressure ?? 1;
    this.squad.sync = c.sync ?? 0;
    this.time = c.time;
    this.diff = tuned(c.difficulty, this.mission);
    save.difficulty = c.difficulty;
    Object.assign(this.stats, c.stats);
    this.world.reactors.forEach((r, k) => (c.reactors[k] > 0 ? (r.hp = c.reactors[k]) : this.world.ruin(r, true)));
  }
  waveAt(i) {
    return this.survival ? survivalWave(this.mission, i + (this.mission.from || 0)) : this.mission.waves[i];
  }
  startWave(i) {
    this.wave = i;
    this.chat = null;
    const w = this.waveAt(i);
    if (this.survival) {
      const k = i + (this.mission.from || 0);
      this.pressure = survivalPressure(k);
      this.diff.hp = survivalHp(DIFFICULTY[save.difficulty], this.mission, k);
    } else if (i > 0) this.checkpoint(i);
    this.kit.wave();
    this.waveHurt = false;
    this.taken0 = this.stats.taken;
    this.waveT = 0;
    this.queue = [];
    this.waveOn = true;
    this.say(w.talk || []);
    play('wave');
    if (!w.boss) this.ui.wave(i + 1, this.survival ? this.mission.limit || 0 : this.mission.waves.length, w.name);
    if (w.boss) {
      if (w.boss === 'nave') this.shipIntro();
      else if (w.boss === 'marea') this.mareaIntro();
      else this.bossIntro();
      return;
    }
    for (const f of w.forms || []) this.queue.push({ form: f, n: f.n, t: f.t || 0 });
    for (const [type, n, t = 0] of w.spawn) for (let k = 0; k < n; k++) this.queue.push({ type, t: t + k * 0.5 });
  }
  get left() {
    return this.queue.reduce((a, q) => a + (q.n || 1), 0) + this.enemies.filter((e) => e.alive && !e.boss).length;
  }
  waves(dt) {
    if (this.tutorial?.waiting) return;
    if (this.kit.due && this.next > 0 && this.next < 3.3 && this.player.alive && this.player.trans <= 0) return this.offer();
    if (this.next > 0) {
      // charla del escuadrón en la calma entre dos oleadas
      const P = this.player;
      if (this.chat !== null && this.next < 2.4 && P.alive && P.trans <= 0 && !P.melee && !P.slam) {
        const n = this.chat;
        this.chat = null;
        if (this.pilots(n)) return;
      }
      if ((this.next -= dt) <= 0) this.startWave(this.wave + 1);
      return;
    }
    if (!this.waveOn) return;
    this.waveT += dt;
    const cap = 13;
    const alive = this.enemies.filter((e) => e.alive).length;
    if (this.queue.length && alive < cap) {
      const early = alive < 2 ? 6 : 0;
      const k = this.queue.findIndex((q) => q.t <= this.waveT + early);
      if (k >= 0) {
        const q = this.queue.splice(k, 1)[0];
        if (q.form) this.spawnForm(q.form);
        else this.spawn(q.type);
      }
    }
    this.aura = this.enemies.some((e) => e.alive && e.type === 'commander') ? ENEMIES.commander.aura : 1;
    // se vuelve a contar: el último de la cola puede haber entrado en este mismo paso
    if (!this.waveAt(this.wave).boss && !this.queue.length && !this.enemies.some((e) => e.alive)) {
      this.waveOn = false;
      this.stats.waves++;
      this.bonus('Oleada superada', SCORING.waveClear);
      if (!this.waveHurt) {
        this.stats.perfect++;
        this.later(0.9, () => this.bonus('Oleada perfecta', SCORING.perfectWave));
      }
      if (!this.kit.rule('dry')) this.player.hp = Math.min(this.player.max, this.player.hp + this.player.max * 0.3);
      const lost = (this.stats.taken - this.taken0) / this.player.max;
      this.adapt(lost > 0.8 ? ADAPT.hard : lost < 0.25 ? ADAPT.clean : 0);
      const R = this.world.reactors;
      if (R.reduce((a, r) => a + r.hp / r.max, 0) < 1.6) this.adapt(ADAPT.objective);
      if (this.world.repair())
        this.later(1.8, () => this.ui.toast(`${this.mission.objective.many || `${this.mission.objective.one}s`} reparados: +${OBJECTIVE.repair * 100} %`, 1));
      this.kit.mend();
      this.report();
      this.next = 4.5;
      this.chat = this.wave;
      if (this.survival) this.surviveWave();
      else if (this.wave === 2)
        this.later(1.6, () => {
          this.hold = 2.8;
          this.ui.card(this, 'eye');
          play('overdrive');
        });
    }
  }
  // ---------- supervivencia ----------
  // anota la oleada al momento: salir o cerrar el juego no borra el récord
  surviveWave() {
    this.cleared = this.wave + 1;
    const id = this.mission.id,
      g = award(save, id, this.facts());
    if (this.daily) save.daily.best = Math.max(save.daily.best, this.score);
    else save.survival[id] = Math.max(save.survival[id] || 0, this.cleared);
    if (!this.mission.limit || this.cleared < this.mission.limit) this.kit.due = 1;
    this.enterTable('');
    persist();
    for (const c of g.won) this.later(2.2, () => this.ui.toast(`Desafío: ${c.text}`, 1));
    for (const p of g.prizes) this.later(3, () => this.ui.toast(`${p.kind} nueva: ${p.name}`.replace('Módulo nueva', 'Módulo nuevo'), 1));
    this.gained = { won: [...(this.gained?.won || []), ...g.won], prizes: [...(this.gained?.prizes || []), ...g.prizes] };
  }
  // cae el jefe de la ronda: reparación completa, una vida más y a la siguiente
  bossCleared() {
    const R = this.world.reactors.filter((r) => r.alive);
    this.boss = null;
    this.sealed = false;
    this.waveOn = false;
    this.slow = 0;
    this.shots.clear();
    this.marks = [];
    for (const e of this.enemies) if (e.alive) e.die();
    if (!R.length) return this.end(false, this.mission.objective.lost);
    for (const r of R) r.hp = r.max;
    this.player.invuln = 5;
    this.player.hp = this.player.max * (this.player.alive ? 1 : 0);
    if (this.lives < 3) {
      this.lives++;
      this.ui.toast('Unidad de reserva: +1 vida', 1);
    } else this.bonus('Escuadrón completo', SURVIVAL.fullLives);
    this.bonus('Oleada superada', SCORING.waveClear);
    this.stats.waves++;
    this.surviveWave();
    if (this.cleared === this.mission.limit) {
      this.win = true;
      return this.end(true);
    }
    this.report();
    this.kit.lucky = true; // el jefe deja mejores cartas
    music(2);
    this.next = 6;
  }
  // datos de la partida con los que se miden los desafíos
  facts(rank = 'D') {
    const S = this.stats;
    return {
      time: this.time,
      downs: this.downs,
      safe: this.world.reactors.filter((r) => r.alive).length,
      tkills: S.tkills,
      best: S.best,
      limbs: S.limbs,
      lances: S.lances,
      walls: S.walls,
      gnaws: S.gnaws,
      waves: this.cleared,
      difficulty: difficultyIndex(save.difficulty),
      rank: RANKS.indexOf(rank),
    };
  }
  // unidades perdidas en toda la partida, también antes de una continuación
  get downs() {
    return Math.max(0, 3 - this.lives) + 3 * (this.diff.continues - this.continues);
  }
  enterTable(rank) {
    return enter(save, this.mission.id, {
      id: this.run,
      score: this.score,
      waves: this.cleared,
      time: Math.round(this.time),
      unit: this.player.unit.id,
      difficulty: save.difficulty,
      rank,
    });
  }
  bossIntro() {
    this.player.invuln = 8;
    music(3);
    for (const e of this.enemies) if (e.alive) e.die();
    const p = this.player.pos,
      a = Math.atan2(-p.x, -p.z),
      b = v3(clamp(p.x + Math.sin(a) * 130, -300, 300), -30, clamp(p.z + Math.cos(a) * 130, -300, 300));
    for (const x of this.world.boxes)
      if (x.alive && !x.reactor && Math.hypot(x.x - b.x, x.z - b.z) < 48) this.world.hurt(x, 1e5);
    this.boss = new Boss(this, b);
    this.boss.intro = true;
    this.boss.yaw = Math.atan2(b.x - p.x, b.z - p.z);
    this.enemies.push(this.boss);
    play('alarm');
    this.cine = obsidianEntrance(this, this.boss);
    this.cine.skip = 1.5; // margen para quien venía disparando
  }
  skipped() {
    const I = this.input;
    return I.touch.hit.has('tap') || ['fire', 'jump', 'transform'].some((a) => I.pressed(a));
  }
  // coloca al jugador y al escuadrón en formación de vuelo para una escena
  parade(p) {
    const P = this.player;
    P.spawn(p, 0);
    P.yaw = P.heading = P.pitch = 0;
    P.invuln = 99;
    P.thrust = 1;
    P.fp = false;
    for (const a of this.allies) {
      a.slot(a.pos);
      a.vel.set(0, 0, 0);
    }
  }
  // misión 01: el escuadrón llega en formación rasante. Tres planos y se entrega el mando
  arrival() {
    const P = this.player,
      from = P.pos.clone().add(v3(0, -18, 430)),
      to = P.pos.clone();
    this.parade(from);
    this.cine = {
      t: 0,
      dur: 6.4,
      start: () => this.ui.letter(true), // cuando se va la tarjeta del episodio
      skip: 0.4, // segundo desde el que se puede saltar
      pose: true,
      f: (t, c) => {
        const u = clamp(t / 6.4);
        P.pos.lerpVectors(from, to, u);
        P.vel.set(0, (to.y - from.y) / 6.4, (to.z - from.z) / 6.4);
        P.bank = Math.sin(t * 1.3) * 0.22 + (t > 2.1 && t < 4.3 ? -0.35 : 0);
        P.boosting = t < 2.1 || t > 4.3;
        if (t < 2.1) {
          // cámara fija: pasan por encima
          c.position.set(16, from.y - 9, lerp(from.z, to.z, 0.22));
          c.lookAt(V.copy(P.pos));
        } else if (t < 4.3) {
          // al costado de la unidad, con la escuadra detrás
          const k = (t - 2.1) / 2.2;
          c.position.copy(P.pos).add(v3(lerp(-15, -11, k), lerp(1, 4, k), lerp(-13, -3, k)));
          c.lookAt(V.copy(P.pos).add(v3(4, 0.5, 0)));
        } else {
          // desde atrás: aparece la colonia
          const k = smooth((t - 4.3) / 2.1);
          c.position.copy(P.pos).add(v3(lerp(9, 0, k), lerp(16, 7, k), lerp(44, 22, k)));
          c.lookAt(V.copy(P.pos).add(v3(0, 0, -60)));
        }
      },
      end: () => {
        P.spawn(to, 0);
        P.vel.set(0, 0, -70);
        P.invuln = 4;
      },
    };
  }
  // misión 01: tras el jefe, el escuadrón sobrevuela la colonia a salvo
  farewell(done) {
    const P = this.player,
      from = v3(-60, 58, 150);
    this.shots.clear();
    this.marks = [];
    this.talk = [];
    this.talkT = 0;
    this.ui.say(null);
    this.tutorial?.end();
    this.parade(from);
    this.ui.letter(true, this.mission.win, 'Escuadrón Astra, de regreso a la base', true);
    this.cine = {
      t: 0,
      dur: 5,
      skip: 0.4,
      pose: true,
      f: (t, c) => {
        const d = t * 34 + Math.max(0, t - 3) ** 2 * 30; // al final aceleran y se alejan
        P.pos.copy(from).add(v3(t * 6, t * 4, -d));
        P.vel.set(6, 4, -50);
        P.bank = -0.25 + Math.sin(t * 0.9) * 0.3;
        P.boosting = t > 3;
        c.position.set(from.x + 26 - t * 2, from.y - 3 + t * 5, from.z - 26 - t * 12);
        c.lookAt(V.copy(P.pos).add(v3(0, 1, 0)));
      },
      end: done,
    };
  }
  // el excavador brota del regolito delante del jugador
  mareaIntro() {
    const P = this.player;
    P.invuln = 10;
    music(3);
    for (const e of this.enemies) if (e.alive) e.die();
    const a = Math.atan2(-P.pos.x, -P.pos.z),
      b = v3(P.pos.x + Math.sin(a) * 120, 0, P.pos.z + Math.cos(a) * 120);
    this.boss = new Marea(this, b);
    // despeja la escena: nada tapa el plano ni la salida
    for (const x of this.world.boxes)
      if (x.alive && !x.solid && !x.reactor && Math.hypot(x.x - this.boss.pos.x, x.z - this.boss.pos.z) < 85) {
        x.alive = false;
        x.sink = x.h + 26;
        this.world.place(x);
      }
    this.boss.intro = true;
    this.boss.yaw = Math.atan2(this.boss.pos.x - P.pos.x, this.boss.pos.z - P.pos.z);
    this.enemies.push(this.boss);
    play('alarm');
    this.cine = mareaEntrance(this, this.boss);
    this.cine.skip = 1.5;
  }
  // el acorazado emerge del mar de nubes
  shipIntro() {
    const P = this.player;
    P.invuln = 10;
    music(3);
    for (const e of this.enemies) if (e.alive) e.die();
    const s = (this.boss = new CapitalShip(this));
    s.intro = true;
    this.enemies.push(s);
    play('alarm');
    // aparta al jugador de la vertical del casco
    if (Math.abs(P.pos.x) < 95 && Math.abs(P.pos.z) < 175) {
      P.pos.z = P.pos.z < 0 ? -230 : 230;
      P.vel.set(0, 0, 0);
    }
    this.cine = shipEntrance(this, s, ALT);
    this.cine.skip = 1.5;
  }
  // el jefe cae: escena final, salvo que tu unidad también haya caído
  bossFall() {
    this.player.invuln = 99;
    this.shots.clear(true);
    this.talk = [];
    this.talkT = 0;
    this.ui.say(null);
    if (this.player.alive) this.cine = fallScene(this, this.boss);
  }
  // ---------- diálogo ----------
  say(l) {
    this.talk.push(...l);
  }
  talking(dt) {
    if (this.talkT > 0) {
      if ((this.talkT -= dt) <= 0) this.ui.say(null);
      return;
    }
    const l = this.talk.shift();
    if (l) {
      this.talkT = 1.9 + l[1].length * 0.045;
      this.ui.say(l);
      play('talk');
    }
  }

  // ---------- vidas ----------
  onDown() {
    this.lives = Math.max(0, this.lives - 1);
    this.adapt(ADAPT.death);
    this.tokens = 0;
    for (const e of this.enemies) ((e.tok = false), (e.burst = 0));
    this.slow = 1.2;
    this.later(2, () => {
      if (this.state !== 'play') return;
      if (this.lives > 0 || this.sealed) this.respawn();
      else if (this.continues > 0) {
        this.state = 'continue';
        this.input.unlock();
        this.ui.continuePrompt(this);
      } else this.end(false, `La ${this.player.unit.code} ha sido destruida.`);
    });
  }
  respawn() {
    const b = this.boss?.alive ? this.boss.pos : v3();
    let best = this.world.start.clone(),
      m = 0;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 6.283;
      V.set(Math.cos(a) * 240, this.world.start.y, Math.sin(a) * 240);
      if (this.world.inside(V)) continue;
      const d = Math.min(...this.enemies.filter((e) => e.alive).map((e) => e.pos.distanceTo(V)), 900);
      if (d > m) {
        m = d;
        best = V.clone();
      }
    }
    this.shots.clear(true);
    this.marks = [];
    const P = this.player;
    P.spawn(best, 0);
    P.yaw = P.heading = Math.atan2(best.x - b.x, best.z - b.z);
    P.pitch = 0;
    P.invuln = 3.5;
    for (const k in P.ammo) P.ammo[k] = WEAPONS[k].mag;
    this.ui.toast('Unidad de reemplazo en línea');
  }
  useContinue() {
    this.continues--;
    this.lives = 3;
    this.score = Math.floor(this.score * 0.6);
    this.state = 'play';
    this.respawn();
  }
  end(win, why) {
    if (this.state === 'over') return;
    this.state = 'over';
    if (!this.survival) save.checkpoint = null; // la campaña a medias te espera
    music(0);
    engineOff();
    play(win ? 'victoria' : 'derrota');
    this.input.unlock();
    const P = this.player,
      S = SCORING,
      M = this.mission,
      acc = P.shotsFired ? clamp(P.shotsHit / P.shotsFired) : 0,
      re = this.world.reactors.filter((r) => r.alive).length,
      camp = win && !this.survival,
      rows = [];
    if (camp) {
      rows.push(
        [M.objective.row, `${re} / 3`, re * S.reactorAlive],
        ['Vidas restantes', this.lives, this.lives * S.lifeLeft],
        ['Precisión', Math.round(acc * 100) + ' %', Math.round(acc * S.accuracy)],
      );
      rows.forEach((r) => this.add(r[2]));
    }
    if (camp) this.stats.waves++; // la del jefe
    this.bank();
    if (win) this.gather(gainXp(save, P.unit.id, Math.round(CAREER.win * this.diff.score)));
    const first = this.daily && win && !save.daily.won;
    if (this.daily) save.daily.best = Math.max(save.daily.best, this.score);
    if (first) {
      save.daily.won = true;
      save.daily.total++;
      save.credits += DAILY.credits;
      this.gather(gainXp(save, P.unit.id, DAILY.xp));
    }
    const graded = camp ? rate(M, this.diff, { score: this.score, accuracy: acc, downs: this.downs, safe: re, time: this.time }) : null,
      rank = graded?.rank || 'D',
      gain = camp ? award(save, M.id, this.facts(rank)) : { won: [], prizes: [], ...this.gained },
      credits = Math.round(this.score / (this.survival ? SURVIVAL.credits : win ? 12 : 30)),
      place = this.enterTable(camp ? rank : '');
    if (!this.survival) {
      const m = (save.missions[M.id] ||= { best: 0, rank: '-', done: false });
      m.best = Math.max(m.best, this.score);
      if (win) {
        m.done = true;
        if (better(rank, m.rank)) m.rank = rank;
        // mejor rango en cada dificultad
        const d = (m.ranks ||= {});
        if (better(rank, d[save.difficulty])) d[save.difficulty] = rank;
      }
    }
    save.credits += credits;
    save.played = true;
    persist();
    this.later = () => {};
    this.ui.say(null);
    this.ui.results(this, { win, why, rank, graded, gain, rows, credits, place, run: this.run, record: place === 1, acc, first, earned: this.earned });
  }

  // ---------- bucle ----------
  update(raw) {
    raw = Math.min(raw, 0.05);
    this.tCache = null;
    const P = this.player;
    if (this.state === 'over') {
      this.world.update(raw, P.pos);
      this.fx.update(raw, this.view.cam);
      if (this.win) P.visual(raw, false);
      return;
    }
    if (this.state !== 'play') return;
    if (this.hold > 0) {
      this.input.look(raw);
      if ((this.hold -= raw) <= 0) this.ui.card(null);
      return;
    }
    if (this.freeze > 0) {
      this.freeze -= raw;
      return;
    }
    this.slow = Math.max(0, this.slow - raw);
    // cámara lenta: al caer un jefe, justo en su estallido final y con la última baja de una oleada
    this.last = Math.max(0, this.last - raw);
    const C = this.cine,
      ts = C?.fall ? (Math.abs(C.t - C.fall - 0.12) < 0.2 ? 0.3 : 0.85) : this.boss?.alive && this.boss.dying ? 0.5 : this.last > 0 ? 0.35 : 1,
      dt = raw * ts,
      edt = dt * (this.slow > 0 ? 0.32 : 1);
    if (!this.cine?.talk) this.time += dt;
    this.shakeN = Math.max(0, this.shakeN - raw * 2.2);
    this.multi.t = Math.max(0, this.multi.t - dt);
    this.perfT = Math.max(0, this.perfT - dt);
    for (const t of [...this.timers])
      if ((t.t -= dt) <= 0) {
        this.timers.splice(this.timers.indexOf(t), 1);
        t.fn();
        if (this.state !== 'play') return;
      }
    if (this.input.pressed('radar')) {
      this.radarFar = !this.radarFar;
      play('ui');
    }
    if (this.cine) {
      P.in = { m: { x: 0, y: 0 } };
      this.input.look(dt);
      if (this.cine.pose) P.visual(dt, true);
      else if (P.alive) {
        P.pitch = damp(P.pitch, 0.05, 2, dt);
        P.update(dt);
      }
      this.cine.start?.();
      this.cine.start = null;
      this.cine.t += dt;
      this.cine.f(this.cine.t, this.view.cam);
      this.view.cam.updateMatrixWorld();
      P.root.visible = P.alive;
      P.cockpit.visible = false;
      if (this.cine.advance && this.skipped()) this.cine.advance();
      const skip = this.cine.t > (this.cine.skip ?? Infinity) && this.skipped();
      if (skip || this.cine.t >= this.cine.dur) {
        const { end } = this.cine;
        this.cine = null;
        if (this.boss?.alive) this.ui.bossIntro(false);
        else this.ui.letter(false);
        end();
        if (this.state !== 'play') return;
      }
    } else {
      this.orders(dt);
      P.control(dt, this.input);
      P.update(dt);
      P.camera(raw, this.shakeN);
      this.squad.update(dt);
      this.waves(dt);
      this.tutorial?.update(dt);
    }
    if (!this.cine?.squad) for (const a of this.allies) a.update(dt);
    for (const e of [...this.enemies]) if (e.alive) e.update(edt * (this.mission.foe || 1));
    this.enemies = this.enemies.filter((e) => e.alive);
    if (this.survival && this.boss && !this.boss.alive) {
      this.bossCleared();
      if (this.state !== 'play') return;
    } else if (this.boss && !this.boss.alive && this.state === 'play' && !this.won) {
      this.won = true;
      this.slow = 0;
      this.shots.clear();
      P.invuln = 99;
      const finish = () => {
        this.win = true;
        this.end(true);
      };
      // justo antes de que acabe la escena de la caída: un corte directo, sin volver al mando entre medias
      if (this.mission.id === 'm01') this.later(1.4, () => this.farewell(finish));
      else this.later(1.4, () => this.pilots('final', finish) || this.later(1.2, finish));
    }
    this.clash.update(dt);
    this.lamps.update(dt);
    this.drops.update(dt);
    this.tCache = null;
    this.bullets(dt, edt);
    if (this.state !== 'play') return;
    this.marking(edt);
    if (this.comboT > 0 && (this.comboT -= dt) <= 0) {
      this.combo = 0;
      this.mult = 1;
    }
    for (const p of this.pops) p.t += raw;
    this.pops = this.pops.filter((p) => p.t < 0.8);
    this.talking(dt);
    this.world.update(dt, P.pos);
    this.sound(dt);
    this.casings.update(dt);
    this.fx.update(dt, this.view.cam);
    this.shots.draw();
  }
  // la capa plena de la música entra con la presión del combate
  sound(dt) {
    const P = this.player;
    listener(this.view.cam);
    if (P.alive) engine(P.thrust, P.boosting || P.launch > 0, P.vel.length());
    else engineOff();
    const near = this.enemies.filter((e) => e.alive && e.pos.distanceTo(P.pos) < 260).length;
    const goal = this.waveOn ? clamp(near / 5 + (P.hp < P.max * 0.4 ? 0.4 : 0) + (this.wave >= 3 ? 0.35 : 0)) : 0;
    this.heat = damp(this.heat || 0, goal, 0.7, dt);
    if (((this.heatT = (this.heatT || 0) - dt), this.heatT <= 0)) {
      this.heatT = 0.5;
      intensity(this.heat);
    }
  }
  // misil propio: sale expulsado en frío, cae un instante, enciende y acelera mientras gana capacidad de giro
  rocket(b, h) {
    if (b.age < b.ignite) {
      b.vel.y -= 26 * h;
      b.vel.multiplyScalar(Math.exp(-1.1 * h));
      return;
    }
    W.copy(b.vel).normalize();
    if (!b.lit) {
      b.lit = true;
      b.carry = b.vel.length();
      W.lerp(b.dir, 0.55).normalize();
      this.fx.flash(b.pos, 9, [2.4, 1.8, 1], 0.12);
      this.fx.add(1, b.pos.x, b.pos.y, b.pos.z, -W.x * 14, -W.y * 14, -W.z * 14, 2.2, 7, 0.5, [1.1, 1.05, 1], {
        to: [0.25, 0.33, 0.42],
      });
      play('missile', b.pos);
    }
    const u = b.age - b.ignite;
    const t = b.target;
    if (t && t.e.alive && !(t.limb && !t.limb.alive)) {
      const goal = t.core ? t.e.center(V) : t.p;
      const lead = clamp(b.pos.distanceTo(goal) / b.speed) * 0.6;
      D.copy(goal).addScaledVector(t.e.vel, lead).sub(b.pos).normalize();
      const a = W.angleTo(D);
      W.lerp(D, Math.min(1, (b.turn * (0.35 + u * 2.6) * h) / Math.max(a, 0.001))).normalize();
    }
    b.vel.copy(W).multiplyScalar(Math.max(b.carry * Math.exp(-u * 3), b.speed * Math.min(1.9, 0.3 + u * 2.3)));
  }
  marking(dt) {
    for (const m of this.marks) m.t -= dt;
    this.marks = this.marks.filter((m) => m.t > 0);
    this.markPool.forEach((r, i) => {
      const m = this.marks[i];
      r.visible = !!m;
      if (m) {
        r.position.copy(m.p).setY(1.2);
        r.scale.setScalar(m.r * (0.35 + (0.65 * m.t) / m.max));
        r.material.opacity = 0.5 + 0.5 * Math.sin(m.t * 18);
      }
    });
  }
  bullets(dt, edt) {
    const P = this.player;
    for (const b of this.shots.list) {
      if (!b.on) continue;
      const h = b.foe ? edt : dt;
      b.age += h;
      if (b.age > b.life) {
        if (b.kind === 'missile') this.fx.explode(b.pos, 0.5);
        this.shots.kill(b);
        continue;
      }
      b.prev.copy(b.pos);
      if (b.ignite) this.rocket(b, h);
      else if (b.turn && b.target && b.age > 0.18) {
        const t = b.target,
          ok = b.foe ? P.alive && !(P.dodge > 0) && !P.unseen() : t.e.alive && !(t.limb && !t.limb.alive);
        if (ok) {
          D.copy(t.core ? t.e.center(V) : t.p)
            .addScaledVector(t.e.vel, clamp(b.pos.distanceTo(t.p) / b.speed, 0, 1) * 0.6)
            .sub(b.pos)
            .normalize();
          W.copy(b.vel).normalize();
          const a = W.angleTo(D),
            k = Math.min(1, (b.turn * (b.foe ? 1 : 1 + b.age * 2.5) * h) / Math.max(a, 0.001));
          W.lerp(D, k).normalize();
          b.vel.copy(W).multiplyScalar(b.speed * (b.foe ? 1 : 1 + Math.min(1, b.age)));
        }
      }
      if (b.grav) b.vel.y -= b.grav * h;
      b.pos.addScaledVector(b.vel, h);
      if (b.kind === 'missile' && !b.foe && b.lit) {
        W.copy(b.vel).normalize();
        D.set(-W.z, 0, W.x).normalize();
        V.crossVectors(D, W);
        const a = b.age * 7 + b.ph,
          m = 34 * Math.min(1, b.age * 3) * clamp((b.target ? b.pos.distanceTo(b.target.p) : 99) / 70) * h;
        b.pos.addScaledVector(D, Math.cos(a) * m).addScaledVector(V, Math.sin(a) * m);
      }
      if (b.kind === 'missile' && b.lit && (b.trail += h) > 0.02) {
        b.trail = 0;
        this.fx.add(
          1,
          b.prev.x,
          b.prev.y,
          b.prev.z,
          0,
          0,
          0,
          1.1,
          2.2,
          b.foe ? 0.5 : 0.85,
          b.foe ? [1.5, 0.5, 0.5] : [0.95, 1, 1.05],
          { to: [0.25, 0.33, 0.42], a: 0.8 },
        );
        this.fx.add(0, b.pos.x, b.pos.y, b.pos.z, 0, 0, 0, 3.4, 0, 0.07, b.foe ? [2.6, 0.6, 0.4] : [1, 2, 2.6]);
      }
      D.subVectors(b.pos, b.prev);
      const L = D.length();
      if (L < 1e-5) continue;
      D.divideScalar(L);
      let bt = L,
        hit = null;
      const seg = (p, r) => {
        V.subVectors(p, b.prev);
        const u = clamp(V.dot(D), 0, L);
        return V.addScaledVector(D, -u).lengthSq() < r * r ? u : -1;
      };
      if (b.foe) {
        if (P.alive) {
          if (P.dodge > 0 && seg(P.pos, PERFECT.reach) >= 0) this.perfect();
          const u = seg(P.pos, 3.3 + b.size * 0.5);
          if (u >= 0 && u <= bt) {
            bt = u;
            hit = { pl: true };
          }
        }
      } else
        for (const e of this.enemies) {
          if (!e.alive || e.intro || e.dying) continue;
          for (const s of this.spheresOf(e)) {
            const u = seg(s.p, s.r + b.size * 0.4);
            if (u >= 0 && (u < bt || (hit?.e === e && !hit.s.core && s.core))) {
              bt = u;
              hit = { e, s };
            }
          }
          // placa del Escudero: para el disparo aunque fuera hacia otro
          const u = e.wall?.(b.prev, D, bt) ?? -1;
          if (u >= 0) {
            bt = u;
            hit = { e, s: { p: e.pos, r: e.radius } };
          }
        }
      const w = b.age > 0.02 && this.world.ray(b.prev, D, bt);
      if (w) {
        bt = w.t;
        hit = { w };
      }
      if (!hit) continue;
      W.copy(b.prev).addScaledVector(D, bt);
      if (hit.pl && P.dodge > 0) continue;
      const at = W.clone();
      this.shots.kill(b);
      if (b.splash) {
        this.fx.explode(at, b.src === 'nova' ? 4 : clamp(b.splash / 9, 0.6, 2));
        play(b.splash > 9 ? 'boom' : 'hit', at);
        if (b.foe) {
          if (P.alive && P.pos.distanceTo(at) < b.splash + 2) P.hurt(b.damage, at);
          if (hit.w?.box?.reactor) this.world.hurt(hit.w.box, b.damage * OBJECTIVE.splash, true);
          else
            for (const r of this.world.reactors)
              if (r.alive && r.pos.distanceTo(at) < b.splash + 18) this.world.hurt(r.box, b.damage * OBJECTIVE.splash * 0.8, true);
        } else {
          const n = this.splash(at, b.splash, b.damage, b.src);
          if (n && !FREE.has(b.src)) P.shotsHit++;
          if (hit.w?.box) this.world.hurt(hit.w.box, b.damage);
        }
        continue;
      }
      if (hit.pl) P.hurt(b.damage, b.prev.clone());
      else if (hit.e) {
        if (!FREE.has(b.src)) P.shotsHit++;
        this.damage(hit.e, b.damage, at, b.src, hit.s, b.prev);
        this.fx.spark(at, 3, [1.6, 2.4, 2.6], 24, 0.7);
        this.fx.flash(at, 5, [1.6, 2.2, 2.4], 0.07);
        this.lamps.pulse(at, b.color, 90, 0.07, 32);
        play('hit', at);
      } else {
        this.fx.spark(at, 2, b.foe ? [2.4, 0.7, 0.6] : [1.4, 2, 2.2], 16, 0.6);
        if (hit.w.box) this.world.hurt(hit.w.box, b.damage, b.foe);
      }
    }
  }
  dispose() {
    if (this.state !== 'over') this.bank();
    this.view.cam.remove(this.player.cockpit);
    this.player.ghosts.dispose();
    for (const m of [this.player.slashM, ...this.player.vents]) m.material.dispose();
    this.player.model.dispose();
    this.allies.forEach((a) => a.model.dispose());
    this.scene.traverse((o) => {
      o.geometry?.dispose?.();
      if (o.isInstancedMesh) o.dispose();
      if (o.shadow?.map) o.shadow.dispose();
      for (const m of [o.material].flat()) if (m) this.freeMaterial(m);
    });
  }
  // libera texturas y materiales propios de la partida; los compartidos se conservan
  freeMaterial(m) {
    for (const k of ['map', 'emissiveMap']) m[k]?.dispose();
    if (m.map || m.emissiveMap) m.dispose();
  }
}
