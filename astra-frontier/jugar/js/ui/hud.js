// INTERFAZ: Indicadores de combate, radar y avisos.
import * as THREE from 'three';
import { MODES, WEAPONS, ORDERS, MANEUVERS, CAST, HITS, unitOf } from '../data.js';
import { clamp, angDiff, save } from '../core.js';
import { icon } from './icons.js';
import { portrait } from './portraits.js';

const $ = (s) => document.querySelector(s);
const V = new THREE.Vector3();
const CY = '#5fe6f5';
const OR = '#ff8a3d';
const RD = '#ff4560';

export const Hud = {
  hud(g) {
    $('#hud').hidden = false;
    const u = unitOf(save.unit);
    $('#unit h2').textContent = `${u.code} ${u.name}`;
    $('#spname').textContent = u.special.name;
    u.skills.forEach((s, i) => ($(`#s${i + 1}n`).textContent = s.name));
    document.documentElement.style.setProperty('--glow', '#' + u.paint.glow.toString(16).padStart(6, '0'));
    $('#toasts').innerHTML = '';
    $('#say').hidden = true;
    $('#boss').hidden = true;
    $('#letter').className = '';
    this.duo(null);
    $('#trio').hidden = true;
    $('#card').className = '';
    $('#banner').className = $('#feat').className = '';
    this.hint(null);
    this.last = {};
    this.hurtDir = [];
    this.warn = 0;
    this.mode(g.player?.mode || 0);
  },

  // barra de teclas: acciones de la forma actual, con la tecla o el botón del dispositivo en uso
  caps(P) {
    const I = this.app.input,
      S = P.game.squad,
      show = save.settings.keycaps && !I.touch.on,
      m = P.mode,
      list = [
        ['transform', 'Forma', '#5fe6f5'],
        ['boost', 'Impulso', '#ff8a3d', 'boost'],
        ['jump', ['Tonel', 'Subir', 'Saltar'][m], '#7ff0a8', m ? 'jump' : 'roll'],
        m && ['down', m === 1 ? 'Bajar' : 'Dash', '#7ff0a8', m === 1 ? 'down' : 'dash'],
        m === 2 && ['melee', 'Espada', '#ff6fae'],
        m === 2 && ['shield', 'Escudo', '#7fb0ff'],
        ['skill1', 'Técnica 1', '#7ff0d0'],
        ['skill2', 'Técnica 2', '#7ff0d0'],
        ['next', 'Objetivo', '#ffd24a'],
        ['special', 'Especial', '#c79bff'],
        ['squad', S.spec.name, '#4fe8ff'],
      ].filter(Boolean),
      key = show ? `${m}|${list.map(([a, t]) => t + I.cap(a)).join()}` : '';
    if (this.last.caps !== key) {
      this.last.caps = key;
      for (const [a] of list) delete this.last[`lit#c-${a}`];
      this.capP = {};
      $('#caps').innerHTML = show
        ? list.map(([a, t, c, i]) => `<div id="c-${a}" style="--c:${c}">${icon(i || a)}<span>${t}</span>${this.cap(a)}</div>`).join('')
        : '';
    }
    if (!show) return;
    const dodge = P.dodgeCd > 0 ? 1 - P.dodgeCd / (P.mech.dodge.time + P.mech.dodge.cooldown) : 1,
      full = { boost: P.energy / 100, shield: P.energy / 100, special: P.overdrive > 0 ? 1 : P.gauge / 100, jump: m ? 1 : dodge, down: m === 2 ? dodge : 1, squad: S.active ? 1 : S.sync / 100, skill1: 1 - P.skillCd[0] / P.unit.skills[0].cd, skill2: 1 - P.skillCd[1] / P.unit.skills[1].cd };
    for (const [a] of list) {
      const p = Math.round(clamp(full[a] ?? 1) * 40) / 40,
        s = `${p}${I.down(a)}`;
      this.lit(`#c-${a}`, a === 'special' ? P.gauge >= 100 || P.overdrive > 0 : a === 'squad' ? S.ready || !!S.active : a === 'next' && !!P.chosen);
      if (this.capP[a] === s) continue;
      this.capP[a] = s;
      $(`#c-${a}`).style.setProperty('--p', p);
      $(`#c-${a}`).classList.toggle('on', I.down(a));
    }
  },
  // tecla o botón dibujado
  cap(a) {
    const I = this.app.input,
      p = I.usingPad ? I.padButton(a) : undefined;
    return `<kbd class="cap"${p === undefined ? '' : ` data-pad="${p}"`}>${I.cap(a)}</kbd>`;
  },

  mode(m) {
    document.querySelectorAll('#modes li').forEach((l, i) => l.classList.toggle('on', i === m));
    $('#hud').dataset.mode = MODES[m];
  },

  event(g, n, a, b) {
    if (n === 'mode') this.mode(a);
    else if (n === 'tech') this.toast(a, 1);
    else if (n === 'hurt') {
      this.hurtA = 1;
      this.hurtDir.push({ p: a.clone ? a.clone() : a, t: 1 });
      if (this.hurtDir.length > 5) this.hurtDir.shift();
    } else if (n === 'edge') this.toast('Límite de la zona de combate');
    else if (n === 'low') this.toast('Integridad crítica', 2);
    else if (n === 'overdrive') this.toast(a, 1);
    else if (n === 'reactorHit')
      this.toast(`${g.mission.objective.one} ${a.name} bajo ataque: ${Math.round((a.hp / a.max) * 100)} %`, 2);
    else if (n === 'reactorLost') this.toast(`${g.mission.objective.one} ${a.name} ${g.mission.objective.gone}`, 2);
    else if (n === 'spare') this.toast('Blindaje de reserva activado', 1);
    else if (n === 'hidden') this.toast('Oculto en la nube', 1);
    else if (n === 'found') this.toast('Te han localizado: sal de la nube', 2);
    else if (n === 'abyss') this.toast('Propulsores de emergencia', 2);
    else if (n === 'lance') {
      this.toast(`La Lanza apunta a ${a.name}: dispara a la proa`, 2);
      if (!g.lanceSaid) {
        g.lanceSaid = true;
        g.say([['mira', 'Está cargando la Lanza contra un transporte. ¡Golpea la luz de la proa antes de que dispare!']]);
      }
    }
    else if (n === 'bossPhase') {
      this.toast(a, 2);
      if (g.boss.ship || g.boss.quiet) return;
      if (b === 2) g.say([['mira', '¡El núcleo está expuesto! Dispara al centro.']]);
      if (b === 3) g.say([['nemesis', 'La semilla recuerda. Tú también recordarás.']]);
    } else if (n === 'bossDying') this.toast(`${g.boss.d.name} destruido`, 1);
    else if (n === 'bossAct' && a === 'salida') this.toast('Sale bajo tus pies: aléjate de la marca', 2);
    else if (n === 'bossAct' && a === 'muerde') this.toast(`Va a por el generador ${b}: golpea el vientre para que lo suelte`, 2);
    else if (n === 'bossAct' && (a === 'golpe' || a === 'embestida' || a === 'laser'))
      this.toast(
        { golpe: 'Onda de choque: salta', embestida: 'Embestida: esquiva', laser: 'Haz de energía: muévete' }[a],
        2,
      );
  },

  toast(t, k = 0) {
    const b = $('#toasts'),
      d = document.createElement('div');
    d.textContent = t;
    d.className = ['', 'hi', 'bad'][k];
    b.append(d);
    while (b.children.length > 4) b.firstChild.remove();
    setTimeout(() => d.remove(), 2300);
  },

  // elogio breve bajo la barra superior: bajas múltiples y esquivas perfectas
  feat(name, extra = '', n = 1) {
    const f = $('#feat');
    f.innerHTML = `<b>${name}</b>${extra ? `<span>${extra}</span>` : ''}`;
    f.className = '';
    void f.offsetWidth;
    f.className = `show f${Math.min(3, Math.ceil(n / 2))}`;
  },

  wave(i, n, name) {
    const b = $('#banner');
    b.innerHTML = `<b>Oleada ${i}${n ? ` de ${n}` : ''}</b><span>${name}</span>`;
    b.className = '';
    void b.offsetWidth;
    b.className = 'show';
  },

  card(g, kind) {
    const c = $('#card');
    c.className = g ? kind : '';
    if (!g) {
      c.innerHTML = '';
      return;
    }
    const m = g.mission;
    c.innerHTML =
      kind === 'title'
        ? `<p>${m.day ? m.rules.map((r) => r.name).join(' y ') : m.survival ? 'Supervivencia' : `Episodio ${m.code}`}</p><h2>${m.name}</h2><span>${m.place}, año 2247</span>`
        : `<div>${[g.allies[0].d.id, g.player.unit.pilot, g.allies[1].d.id].map(portrait).join('')}</div><h2>Astra Frontier</h2><p>Variable War</p>`;
  },

  say(l) {
    const s = $('#say');
    s.hidden = !l;
    if (l) {
      const c = CAST[l[0]];
      s.innerHTML = `${portrait(l[0])}<p><b style="color:${c.color}">${c.name}</b>${l[1]}</p>`;
    }
  },

  // escena entre pilotos: dos paneles con las caras; quien habla se ilumina y mueve la boca
  duo(l) {
    const d = $('#duo');
    d.hidden = !l;
    if (!l) {
      this.pair = null;
      d.innerHTML = '';
      return;
    }
    if (!this.pair) {
      this.pair = [null, null];
      this.turn = 1;
      d.innerHTML = `<figure></figure><figure></figure><p><b></b><span></span></p><small>${this.app.input.touch.on ? 'Toca' : 'Dispara'} para seguir</small>`;
    }
    // quien ya está en pantalla conserva su lado; si es nuevo, ocupa el de quien lleva más tiempo callado
    let k = this.pair.indexOf(l.who);
    const fresh = k < 0;
    if (fresh) k = 1 - this.turn;
    this.turn = k;
    this.pair[k] = l.who;
    const c = CAST[l.who],
      f = d.querySelectorAll('figure');
    f[k].innerHTML = portrait(l.who, l.mood);
    f[k].style.setProperty('--c', c.color);
    f[k].className = fresh ? 'in' : '';
    f[k].classList.add('talk');
    f[1 - k].classList.remove('talk');
    const b = d.querySelector('p b');
    b.textContent = c.name;
    b.style.color = c.color;
    d.querySelector('p span').textContent = l.text.replace('{p}', CAST[l.hero].name.split(' ')[0]);
  },

  // maniobra combinada: las tres caras cruzan la pantalla con el nombre
  trio(g, m, [who, line]) {
    const t = $('#trio');
    t.hidden = true;
    t.innerHTML = `<div>${[g.allies[0].d.id, g.player.unit.pilot, g.allies[1].d.id].map((id) => `<figure style="--c:${CAST[id].color}">${portrait(id, id === who ? 'grito' : 'firme')}</figure>`).join('')}</div><p><b>${m.name}</b>${CAST[who].name.split(' ')[0]}: ${line}</p>`;
    void t.offsetWidth;
    t.hidden = false;
    clearTimeout(this.trioT);
    this.trioT = setTimeout(() => (t.hidden = true), 1700);
  },

  // franjas de cine, con un rótulo opcional
  letter(on, title = '', text = '', won = false) {
    $('#letter').className = on ? `on${won ? ' won' : ''}` : '';
    $('#letter').innerHTML = on && title ? `<p><b>${title}</b>${text}</p>` : '';
  },

  // paso del tutorial
  hint(text, i, n) {
    const h = $('#hint');
    if (this.last.hint === text) return;
    this.last.hint = text;
    h.hidden = !text;
    h.classList.remove('ok');
    if (!text) return;
    h.querySelector('p').textContent = text;
    h.querySelector('small').textContent = `Tutorial, paso ${i + 1} de ${n}`;
  },
  hintDone() {
    $('#hint').classList.add('ok');
  },

  bossIntro(on, d) {
    this.letter(on, d?.name, d?.subtitle);
    if (d) $('#boss b').textContent = d.name;
    $('#boss').hidden = on;
  },

  draw(g, dt) {
    const c = this.c,
      W = innerWidth,
      H = innerHeight,
      P = g.player,
      cam = g.view.cam,
      cx = W / 2,
      cy = H / 2;
    c.setTransform(this.r, 0, 0, this.r, 0, 0);
    c.clearRect(0, 0, W, H);
    // paneles
    this.set('#score', String(g.score).padStart(7, '0'));
    this.set('#wave', `${Math.max(1, g.wave + 1)}${g.survival ? (g.mission.limit ? `/${g.mission.limit}` : '') : `/${g.mission.waves.length}`}`);
    this.set('#left', g.boss ? '' : g.wave < 0 || !g.waveOn ? 'Prepárate' : `${g.left} enemigos`);
    this.set('#mult', '×' + g.mult);
    this.w('#combo', g.comboT / 5.5);
    this.w('#hp', P.hp / P.max);
    this.set('#hpn', `${Math.ceil(P.hp)}${P.ward > 0 ? ` +${Math.ceil(P.ward)}` : ''}`);
    this.w('#en', P.energy / 100);
    this.w('#od', P.overdrive > 0 ? P.overdrive / P.mech.overdrive.time : P.gauge / 100);
    this.set(
      '#odn',
      P.overdrive > 0
        ? 'Activo'
        : P.gauge >= 100
          ? `Listo: ${this.app.input.cap('special')}`
          : Math.floor(P.gauge) + ' %',
    );
    this.set('#lives', '◆'.repeat(Math.max(0, g.lives)) + '◇'.repeat(Math.max(0, 3 - g.lives)));
    $('#hpbox').classList.toggle('low', P.hp < P.max * 0.28);
    if (this.last.mode !== P.mode) {
      this.last.mode = P.mode;
      this.mode(P.mode);
    }
    const s = P.spec,
      w1 = WEAPONS[s.primary],
      w2 = WEAPONS[s.secondary],
      rl = P.reloadT[s.primary] > 0;
    this.set('#w1', w1.name);
    this.set('#a1', rl ? 'Recargando' : `${P.ammo[s.primary]} / ${w1.mag}`);
    this.w('#b1', rl ? 1 - P.reloadT[s.primary] / w1.reload : P.ammo[s.primary] / w1.mag);
    this.set('#w2', w2.name);
    this.set('#a2', `${P.ammo[s.secondary]} / ${w2.mag}`);
    this.w('#b2', P.ammo[s.secondary] / w2.mag);
    this.set(
      '#w3',
      P.mode === 2
        ? P.melee?.hit
          ? this.links(P)
          : `${this.app.input.cap('melee')} espada, ${this.app.input.cap('shield')} escudo`
        : P.tech > 0
          ? `Técnica en ${Math.ceil(P.tech)} s`
          : 'Técnica de cambio lista',
    );
    P.unit.skills.forEach((k, i) => {
      const cd = P.skillCd[i];
      this.set(`#s${i + 1}`, cd > 0 ? `${Math.ceil(cd)} s` : this.app.input.cap('skill' + (i + 1)));
      this.w(`#s${i + 1}b`, 1 - cd / k.cd);
    });
    if (this.app.input.touch.on) this.app.touch.draw(this, g);
    this.caps(P);
    this.set('#order', `Escuadrón: ${ORDERS[g.order].label}`);
    const S = g.squad,
      act = S.active;
    this.set('#sync span', act ? act.name : MANEUVERS[g.order].name);
    this.set('#sync b', act ? 'Activa' : S.ready ? `Lista: ${this.app.input.cap('squad')}` : `${Math.floor(S.sync)} %`);
    this.w('#sync i i', act ? 1 - act.t / act.time : S.sync / 100);
    if (this.last.sready !== S.ready) $('#sync').classList.toggle('ready', (this.last.sready = S.ready));
    this.set('#fly', `${Math.round(P.vel.length() * 9)} km/h   ${Math.round(P.pos.y - P.foot + (g.world.abyss ? 11000 : 0))} m`);
    // en supervivencia el jefe se va y la partida sigue
    if (!g.cine && !g.boss) $('#boss').hidden = true;
    if (g.boss && !g.cine) {
      const B = g.boss;
      $('#boss').hidden = !B.alive;
      this.w('#bhp', B.hp / B.max);
      this.set('#bph', B.broken > 0 ? 'Guardia rota' : B.stun > 0 ? 'Aturdido' : B.P.name);
      this.w('#bgd', B.broken > 0 || !B.guardMax ? 0 : B.guard / B.guardMax);
    }
    if (g.cine) return;
    this.hitT -= dt;
    this.killT -= dt;
    this.warn -= dt;
    const pr = (p, o = {}) => {
        V.copy(p).applyMatrix4(cam.matrixWorldInverse);
        const b = V.z > -0.1;
        V.applyMatrix4(cam.projectionMatrix);
        o.x = cx + V.x * cx;
        o.y = cy - V.y * cy;
        o.b = b;
        if (b) {
          o.x = W - o.x;
          o.y = H - o.y;
        }
        o.in = !b && o.x > 0 && o.x < W && o.y > 0 && o.y < H;
        return o;
      },
      line = (...a) => {
        c.beginPath();
        a.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
        c.stroke();
      };
    c.lineWidth = 2;
    c.font = '600 13px "Saira Condensed",sans-serif';
    c.textAlign = 'center';
    // líneas de velocidad de anime al acelerar o transformar
    const fast =
      P.alive && save.settings.shake > 0 && !save.settings.calm && !P.fp
        ? Math.max(P.trans > 0 ? 0.7 : 0, P.rushT > 0 || P.dive || P.act?.s.kind === 'carga' ? 0.6 : 0, P.boosting && P.mode === 0 ? 0.4 : 0)
        : 0;
    if (fast) {
      c.fillStyle = `rgba(235,250,255,${fast * 0.5})`;
      for (let i = 0; i < 30; i++) {
        const a = Math.random() * 6.283,
          r = Math.hypot(cx, cy),
          q = r * (0.62 + Math.random() * 0.3),
          w = 0.004 + Math.random() * 0.009;
        c.beginPath();
        c.moveTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q);
        c.lineTo(cx + Math.cos(a - w) * r * 1.1, cy + Math.sin(a - w) * r * 1.1);
        c.lineTo(cx + Math.cos(a + w) * r * 1.1, cy + Math.sin(a + w) * r * 1.1);
        c.fill();
      }
    }
    // escuadrón
    for (const a of g.allies) {
      const q = pr(a.pos),
        d = a.pos.distanceTo(P.pos);
      if (!q.in || d < 20) continue;
      c.fillStyle = CAST[a.d.id].color;
      c.fillText(CAST[a.d.id].name.split(' ')[0], q.x, q.y - clamp(5200 / d, 14, 90));
    }
    // reactores
    for (const r of g.world.reactors) {
      if (!r.alive) continue;
      const q = pr(V.copy(r.pos).setY(r.top)),
        f = r.hp / r.max,
        d = r.pos.distanceTo(P.pos);
      if (!q.in) continue;
      c.globalAlpha = f < 0.5 ? 1 : 0.7;
      c.fillStyle = 'rgba(4,16,26,.7)';
      c.fillRect(q.x - 27, q.y, 54, 5);
      c.fillStyle = f < 0.35 ? RD : CY;
      c.fillRect(q.x - 27, q.y, 54 * f, 5);
      c.fillStyle = '#d8f6fa';
      c.fillText(`${r.name} ${Math.round(d)} m`, q.x, q.y - 6);
    }
    c.globalAlpha = 1;
    // enemigos
    for (const e of g.enemies) {
      if (!e.alive) continue;
      const d = e.pos.distanceTo(P.pos),
        q = pr(e.boss ? e.center(new THREE.Vector3()) : e.pos),
        lead = e.form?.on && e.form.lead === e,
        col = e.type === 'commander' || lead ? '#ffd24a' : RD;
      if (q.in) {
        if (e.boss) continue;
        const z = clamp((e.radius * 720) / d, 9, 90),
          k = z * 0.4,
          A = P.aimed?.e === e;
        c.strokeStyle = A ? '#fff' : col;
        c.globalAlpha = A ? 1 : 0.75;
        for (const [a, b] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ])
          line([q.x + a * z, q.y + b * (z - k)], [q.x + a * z, q.y + b * z], [q.x + a * (z - k), q.y + b * z]);
        if (lead) {
          // galón del líder de formación
          c.lineWidth = 3;
          for (const k of [0, 6]) line([q.x - 8, q.y - z - 14 - k], [q.x, q.y - z - 21 - k], [q.x + 8, q.y - z - 14 - k]);
          c.lineWidth = 2;
        }
        if (e.hp < e.max || A) {
          c.fillStyle = 'rgba(4,16,26,.7)';
          c.fillRect(q.x - 20, q.y - z - 9, 40, 4);
          c.fillStyle = col;
          c.fillRect(q.x - 20, q.y - z - 9, (40 * e.hp) / e.max, 4);
        }
        if (e.guardMax && (e.guard < e.guardMax || A)) {
          // guardia: al vaciarse queda indefenso
          c.fillStyle = 'rgba(4,16,26,.7)';
          c.fillRect(q.x - 20, q.y - z - 4, 40, 3);
          c.fillStyle = '#ffd24a';
          if (!(e.broken > 0)) c.fillRect(q.x - 20, q.y - z - 4, (40 * e.guard) / e.guardMax, 3);
          else c.fillText('Remátalo', q.x, q.y - z - 14);
        }
        if (A) {
          c.fillStyle = '#fff';
          c.fillText(`${e.d.name} ${Math.round(d)} m`, q.x, q.y + z + 15);
        }
        c.globalAlpha = 1;
      } else {
        let x = q.x - cx,
          y = q.y - cy;
        const l = Math.hypot(x, y) || 1,
          R = Math.min(W, H) * 0.34;
        x /= l;
        y /= l;
        c.save();
        c.translate(cx + x * R * 1.15, cy + y * R);
        c.rotate(Math.atan2(y, x));
        c.fillStyle = col;
        c.globalAlpha = clamp(1.3 - d / 400, 0.35, 1);
        const z = e.boss ? 15 : 9;
        c.beginPath();
        c.moveTo(z, 0);
        c.lineTo(-z * 0.7, -z * 0.7);
        c.lineTo(-z * 0.3, 0);
        c.lineTo(-z * 0.7, z * 0.7);
        c.fill();
        c.restore();
      }
    }
    if (g.boss?.alive && !g.boss.dying)
      for (const t of g.targets())
        if (t.e.boss) {
          const q = pr(t.p);
          if (!q.in) continue;
          const z = t.core ? 24 : 15;
          c.strokeStyle = t.core ? (g.boss.phase >= 2 ? '#fff' : RD) : t.sub ? '#ffd24a' : OR;
          c.strokeRect(q.x - z / 1.4, q.y - z / 1.4, z * 1.43, z * 1.43);
          if (t.limb) {
            c.fillStyle = OR;
            c.fillRect(q.x - 14, q.y + z + 2, (28 * t.limb.hp) / t.limb.max, 3);
          }
        }
    // objetivo elegido a mano: aro propio, y flecha al borde si queda fuera de la vista
    const pick = P.chosen && g.targets().find((t) => P.isChosen(t));
    if (pick) {
      const q = pr(pick.p);
      c.strokeStyle = c.fillStyle = '#ffd24a';
      if (q.in) {
        const z = clamp((pick.r * 720) / pick.p.distanceTo(P.pos), 14, 90) + 9;
        c.lineWidth = 3;
        for (let i = 0; i < 4; i++) {
          c.beginPath();
          c.arc(q.x, q.y, z * 1.25, i * 1.571 + 0.35, i * 1.571 + 1.22);
          c.stroke();
        }
        c.lineWidth = 2;
        c.fillText('Objetivo', q.x, q.y - z * 1.25 - 8);
      } else {
        const a = Math.atan2(q.y - cy, q.x - cx),
          R = Math.min(W, H) * 0.4;
        c.save();
        c.translate(cx + Math.cos(a) * R * 1.15, cy + Math.sin(a) * R);
        c.rotate(a);
        c.beginPath();
        c.moveTo(16, 0);
        c.lineTo(-10, -12);
        c.lineTo(-10, 12);
        c.fill();
        c.restore();
      }
    }
    // persecución: el aro se cierra sobre la presa y queda fijo al completarse
    if (P.mode === 0 && P.hunt > 0.05 && P.quarry) {
      const e = P.quarry.e,
        q = pr(e.pos);
      if (q.in) {
        const z = clamp((e.radius * 720) / e.pos.distanceTo(P.pos), 16, 80) * (2.6 - P.hunt * 1.1),
          full = P.hunt === 1;
        c.strokeStyle = c.fillStyle = full ? '#7dff9a' : '#dff6fb';
        c.lineWidth = full ? 3 : 2;
        c.beginPath();
        c.arc(q.x, q.y, z, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * P.hunt);
        c.stroke();
        if (full) c.fillText('A su cola', q.x, q.y + z + 18);
        c.lineWidth = 2;
      }
    }
    // fijación de misiles
    const n = new Map();
    for (const l of P.locks) {
      const k = l.e.id + (l.limb ? 'l' + l.limb.s + l.limb.up : l.core ? 'c' : '');
      n.set(k, { l, n: (n.get(k)?.n || 0) + 1 });
    }
    for (const { l, n: m } of n.values()) {
      const q = pr(l.p);
      if (!q.in) continue;
      c.strokeStyle = OR;
      c.fillStyle = OR;
      line([q.x, q.y - 20], [q.x + 20, q.y], [q.x, q.y + 20], [q.x - 20, q.y], [q.x, q.y - 20]);
      c.fillText('×' + m, q.x + 30, q.y + 5);
    }
    // números de daño
    for (const p of g.pops) {
      const q = pr(p.p);
      if (!q.in) continue;
      const t = p.t / 0.8;
      c.globalAlpha = 1 - t * t;
      c.font = `700 ${p.txt ? 21 : p.big ? 22 : 15}px "Saira Condensed",sans-serif`;
      c.fillStyle = p.txt ? '#ffd24a' : p.big ? OR : '#fff';
      c.strokeStyle = 'rgba(4,14,24,.85)';
      c.lineWidth = 3;
      const y = q.y - 18 - t * 38 - (p.txt ? 20 : 0);
      c.strokeText(p.txt || p.n, q.x + p.x, y);
      c.fillText(p.txt || p.n, q.x + p.x, y);
    }
    c.globalAlpha = 1;
    c.lineWidth = 2;
    // mira: integridad a la izquierda, energía y Astra a la derecha
    if (P.alive) {
      const arc = (r, a, b, f, col, lw) => {
          c.lineWidth = lw;
          c.strokeStyle = 'rgba(190,235,245,.18)';
          c.beginPath();
          c.arc(cx, cy, r, a, b);
          c.stroke();
          if (f > 0.005) {
            c.strokeStyle = col;
            c.beginPath();
            c.arc(cx, cy, r, a, a + (b - a) * f);
            c.stroke();
          }
        },
        on = P.aimed;
      const hc = P.hp < P.max * 0.28 ? RD : CY;
      c.lineCap = 'butt';
      c.setLineDash([5, 2.5]);
      arc(66, 2.45, 3.83, P.hp / P.max, hc, 6);
      c.setLineDash([]);
      arc(66, 0.69, -0.69 + 1e-4, 0, CY, 3);
      c.lineWidth = 6;
      c.strokeStyle = 'rgba(190,235,245,.18)';
      c.beginPath();
      c.arc(cx, cy, 66, -0.69, 0.69);
      c.stroke();
      c.strokeStyle = P.energy < 20 ? RD : '#ffd24a';
      c.beginPath();
      c.arc(cx, cy, 66, 0.69 - (1.38 * P.energy) / 100, 0.69);
      c.stroke();
      c.lineWidth = 3;
      c.strokeStyle = P.gauge >= 100 || P.overdrive > 0 ? '#fff' : OR;
      c.beginPath();
      c.arc(cx, cy, 74, 0.69 - 1.38 * (P.overdrive > 0 ? P.overdrive / P.mech.overdrive.time : P.gauge / 100), 0.69);
      c.stroke();
      c.lineWidth = 2;
      c.strokeStyle = on ? RD : '#e9fbff';
      const r = P.mode === 0 ? 17 : 12;
      if (P.mode === 0) {
        c.beginPath();
        c.arc(cx, cy, r, 0, 6.283);
        c.stroke();
        line([cx - r - 9, cy], [cx - r, cy]);
        line([cx + r, cy], [cx + r + 9, cy]);
      } else if (P.mode === 1)
        line([cx, cy - r - 4], [cx + r + 4, cy], [cx, cy + r + 4], [cx - r - 4, cy], [cx, cy - r - 4]);
      else
        for (const [a, b] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ])
          line([cx + a * r, cy + b * r], [cx + a * (r + 11), cy + b * (r + 11)]);
      c.fillStyle = c.strokeStyle;
      c.fillRect(cx - 1.5, cy - 1.5, 3, 3);
      if (this.hitT > 0 || this.killT > 0) {
        c.strokeStyle = this.killT > 0 ? RD : '#fff';
        c.lineWidth = 3;
        const k = this.killT > 0 ? 24 : 18;
        for (const [a, b] of [
          [1, 1],
          [1, -1],
          [-1, 1],
          [-1, -1],
        ])
          line([cx + a * 9, cy + b * 9], [cx + a * k * 0.8, cy + b * k * 0.8]);
      }
      const al = g.shots.list.some((b) => b.on && b.foe && b.kind === 'missile' && b.pos.distanceTo(P.pos) < 170);
      if (al && (save.settings.calm || ((performance.now() / 130) | 0) % 2)) {
        c.fillStyle = RD;
        c.font = '700 17px "Saira Condensed",sans-serif';
        c.fillText('Misil entrante', cx, cy + 108);
      }
    }
    this.streak(g.hits, c, W, H);
    // dirección del daño y viñeta
    for (const h of this.hurtDir) {
      h.t -= dt * 1.1;
      const a = angDiff(P.yaw, Math.atan2(P.pos.x - h.p.x, P.pos.z - h.p.z));
      c.globalAlpha = clamp(h.t);
      c.strokeStyle = RD;
      c.lineWidth = 8;
      c.beginPath();
      c.arc(cx, cy, 118, -Math.PI / 2 - a - 0.28, -Math.PI / 2 - a + 0.28);
      c.stroke();
    }
    this.hurtDir = this.hurtDir.filter((h) => h.t > 0);
    c.globalAlpha = 1;
    this.hurtA = Math.max(0, this.hurtA - dt * 2.4);
    const va = Math.max(
      this.hurtA * (save.settings.calm ? 0.2 : 0.5),
      P.hp < P.max * 0.28 && P.alive ? 0.22 + (save.settings.calm ? 0 : Math.sin(performance.now() * 0.006) * 0.1) : 0,
    );
    if (va > 0.01) {
      const q = c.createRadialGradient(cx, cy, H * 0.35, cx, cy, W * 0.62);
      q.addColorStop(0, 'rgba(255,40,70,0)');
      q.addColorStop(1, `rgba(255,40,70,${va})`);
      c.fillStyle = q;
      c.fillRect(0, 0, W, H);
    }
    if (P.overdrive > 0) {
      const q = c.createRadialGradient(cx, cy, H * 0.45, cx, cy, W * 0.65);
      q.addColorStop(0, 'rgba(95,230,245,0)');
      q.addColorStop(1, 'rgba(95,230,245,.3)');
      c.fillStyle = q;
      c.fillRect(0, 0, W, H);
    }
    this.radar(g, c, W);
  },

  // qué puedes encadenar desde el golpe actual
  links(P) {
    const k = (a) => this.app.input.cap(a);
    return `${k('melee')} seguir, ${P.grounded ? `${k('jump')} elevar, ` : ''}${k('alt')} rematar`;
  },
  // golpes seguidos
  streak(H, c, W, h) {
    if (H.n < 3) return;
    const small = h < 560,
      // en táctil, a la izquierda: a la derecha están los botones
      x = W * (this.app.input.touch.on ? 0.24 : small ? 0.68 : 0.76),
      y = h * (small ? 0.42 : 0.4),
      s = (small ? 38 : 62) * (1 + (save.settings.calm ? 0 : H.pulse * 0.22));
    c.save();
    c.globalAlpha = clamp(H.t * 2.5);
    c.textAlign = 'right';
    c.lineJoin = 'round';
    c.strokeStyle = 'rgba(4,14,24,.85)';
    c.lineWidth = 6;
    c.fillStyle = H.n >= 50 ? OR : H.n >= 15 ? '#ffd24a' : '#fff';
    c.font = `700 ${s}px "Saira Condensed",sans-serif`;
    c.strokeText(H.n, x, y);
    c.fillText(H.n, x, y);
    c.textAlign = 'left';
    c.lineWidth = 4;
    c.font = `600 ${small ? 15 : 20}px "Saira Condensed",sans-serif`;
    c.strokeText('golpes', x + 6, y);
    c.fillText('golpes', x + 6, y);
    if (H.name) {
      c.font = `700 ${small ? 17 : 24}px "Saira Condensed",sans-serif`;
      c.strokeText(H.name, x + 6, y - (small ? 16 : 22));
      c.fillText(H.name, x + 6, y - (small ? 16 : 22));
    }
    const w = small ? 80 : 130;
    c.fillStyle = 'rgba(4,16,26,.7)';
    c.fillRect(x - w / 2, y + 8, w, 4);
    c.fillStyle = '#ffd24a';
    c.fillRect(x - w / 2, y + 8, (w * H.t) / HITS.time, 4);
    c.restore();
  },

  radar(g, c, W) {
    const P = g.player,
      R = innerHeight < 560 || W < 760 ? 46 : 66,
      x = W - R - 20,
      y = R + 18,
      k = R / (g.radarFar ? 560 : 260);
    c.save();
    c.translate(x, y);
    c.fillStyle = 'rgba(5,24,36,.72)';
    c.strokeStyle = CY;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(0, 0, R, 0, 6.283);
    c.fill();
    c.stroke();
    c.globalAlpha = 0.3;
    c.lineWidth = 1;
    for (const f of [0.33, 0.66]) {
      c.beginPath();
      c.arc(0, 0, R * f, 0, 6.283);
      c.stroke();
    }
    c.fillStyle = CY;
    c.globalAlpha = 0.13;
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, R, -Math.PI / 2 - 0.6, -Math.PI / 2 + 0.6);
    c.fill();
    c.globalAlpha = 1;
    const co = Math.cos(P.yaw),
      si = Math.sin(P.yaw),
      dot = (p, f) => {
        const dx = p.x - P.pos.x,
          dz = p.z - P.pos.z;
        let a = (dx * co - dz * si) * k,
          b = (dx * si + dz * co) * k;
        const l = Math.hypot(a, b),
          o = l > R - 6;
        if (o) {
          a *= (R - 6) / l;
          b *= (R - 6) / l;
        }
        f(a, b, o);
      };
    for (const r of g.world.reactors)
      if (r.alive)
        dot(r.pos, (a, b) => {
          c.fillStyle = CY;
          c.fillRect(a - 4, b - 4, 8, 8);
        });
    for (const s of g.allies)
      dot(s.pos, (a, b) => {
        c.fillStyle = CAST[s.d.id].color;
        c.fillRect(a - 2, b - 2, 4, 4);
      });
    for (const e of g.enemies)
      if (e.alive)
        dot(e.pos, (a, b, o) => {
          c.fillStyle = e.type === 'commander' || (e.form?.on && e.form.lead === e) ? '#ffd24a' : RD;
          c.globalAlpha = o ? 0.55 : 1;
          const z = e.boss ? 8 : 3.4;
          c.beginPath();
          if (e.d.fly === false) c.rect(a - z, b - z, z * 2, z * 2);
          else c.arc(a, b, z, 0, 6.283);
          c.fill();
          // raya arriba o abajo: vuela por encima o por debajo de ti
          const h = e.pos.y - P.pos.y;
          if (!e.boss && Math.abs(h) > 32) c.fillRect(a - 0.75, h > 0 ? b - 8 : b + 3, 1.5, 5);
        });
    c.globalAlpha = 1;
    c.fillStyle = '#fff';
    c.beginPath();
    c.moveTo(0, -7);
    c.lineTo(5, 6);
    c.lineTo(0, 3);
    c.lineTo(-5, 6);
    c.fill();
    c.restore();
  },
};
