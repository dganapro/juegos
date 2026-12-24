'use strict';
const CAST = [
  { name: 'TITÁN-V', short: 'TITÁN-V', lore: 'Evacuaba barrios enteros. Cuando no quedó nadie a quien llevar, tomó la espada.', pic: 'img/titan-v.webp', role: 'Guardián pesado', tint: '#ffc070', id: 'modelos/titan-v.json', st: [71, 77, 83, 100, 74], gunName: 'Espada pesada', gun: 'De alta frecuencia, con combo de 3 golpes.', power: 'Onda de tajo', powerText: 'Un corte de energía que viaja lejos.', form: 'Transporte blindado', formText: 'Derrapa en círculo y barre a los zombis.' },
  { name: 'SR-5 Centella', short: 'SR-5', lore: 'Era mensajera. Nadie ha cruzado la ciudad más rápido, y nadie más logró volver.', pic: 'img/sr5.webp', role: 'Duelista ágil', tint: '#5fe8ff', id: 'modelos/sr5.json', st: [100, 28, 100, 96, 78], gunName: 'Espadas gemelas', gun: 'De alta frecuencia, con combo de 4 golpes.', power: 'Descarga estática', powerText: 'Aturde en 360° y borra proyectiles.', form: 'Moto de asalto', formText: 'Electrocuta todo lo que roza al pasar.' },
  { name: 'GV-3 Gaviota', short: 'GV-3', lore: 'El último caza en despegar de Sector 7. Regresó caminando.', pic: 'img/gv3.webp', role: 'Transformable equilibrado', tint: '#7fe3ff', id: 'modelos/gv3.json', st: [81, 52, 83, 77, 87], gunName: 'Rifle y cañón', gun: '11 disparos por segundo y daño en área.', power: 'Barrena', powerText: 'Embestida giratoria que atraviesa la horda.', form: 'Caza y guardián', formText: 'En el aire usa un cañón de riel.' },
  { name: 'Firelord', short: 'Firelord', lore: 'Una armadura ceremonial que nadie debía encender. Alguien la encendió.', pic: 'img/firelord.webp', role: 'Samurái ígneo', tint: '#ff8a3c', id: 'modelos/firelord.json', st: [100, 33, 96, 100, 74], gunName: 'Katana de fusión', gun: 'Siempre encendida, con combo de 5 golpes.', power: 'Infierno carmesí', powerText: 'Deja un rastro de fuego que quema a quien lo pisa.', form: 'Jet ígneo', formText: 'Baja en picada soltando shurikens.' },
  { name: 'TITÁN-01', short: 'TITÁN-01', lore: 'Fue un buque de guerra. Cuando cayó el puerto, le pusieron piernas.', pic: 'img/titan01.webp', role: 'Coloso naval', tint: '#6ff3ff', id: 'modelos/titan01.json', st: [62, 100, 83, 92, 96], gunName: 'Hoja de plasma', gun: 'Dos golpes le bastan.', power: 'Sobrecarga', powerText: 'Carga de frente y remata con un tajo de 360°.', form: 'Acorazado terrestre', formText: 'Dispara una andanada de artillería.' },
  { name: 'M-9 Valkyr', short: 'M-9', lore: 'Veterano de una guerra anterior. Se trajo toda la munición que sobró.', pic: 'img/m9.webp', role: 'Militar pesado', tint: '#ffb45a', id: 'modelos/m9.json', st: [76, 66, 88, 85, 100], gunName: 'Miniguns dobles', gun: '16 disparos por segundo y artillería de hombro.', power: 'Modo Berserker', powerText: 'Más ataque, empuje y daño; después se calienta.', form: 'Jeep y helicóptero', formText: 'Ametralladoras en las alas y misiles.' },
  { name: 'IGNIS-01 Brasa', short: 'IGNIS-01', lore: 'Nació en una fundición y aprendió a pelear con lo que tenía: las manos.', pic: 'img/ignis01.webp', role: 'Luchador ígneo', tint: '#ff9a45', id: 'modelos/ignis01.json', st: [93, 41, 92, 100, 70], gunName: 'Puños ígneos', gun: 'Artes marciales con combo de 5 golpes.', power: 'Erupción ígnea', powerText: 'Embiste y la explosión lanza a la horda al aire.', form: 'Meteoro', formText: 'Se lanza en llamas hacia donde apuntas.' }
];
const VS = `#version 300 es
precision highp float;
in vec3 p; in vec3 c; in float tag;
uniform mat4 VP; uniform vec4 M; uniform vec3 off[17]; uniform float fit, mir;
out vec3 w, col; out float gl, ly;
void main(){
 int part = int(mod(tag, 32.) + .5); gl = step(31.5, tag); col = c;
 vec3 q = p / 1500.;
 float d = float((part * 7) % 17) / 17. * .5, k = 1. - smoothstep(d, d + .5, fit);
 float a = k * 1.6; q += off[part] * k * k;
 q.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * q.xz;
 float s = sin(M.z), o = cos(M.z);
 q = vec3(o * q.x + s * q.z, q.y, -s * q.x + o * q.z) * M.w;
 ly = q.y; q.y *= mir; w = q + vec3(M.x, 0., M.y);
 gl_Position = VP * vec4(w, 1.);
}`;
const FS = `#version 300 es
precision highp float;
in vec3 w, col; in float gl, ly; out vec4 o;
uniform vec3 eye, tint; uniform float scan, boot, dim, t, mir, line;
void main(){
 if (ly > boot * 13.) discard;
 vec3 ice = vec3(.50, .88, 1.);
 float on = step(ly, scan * 13. - .6), hot = exp(-abs(ly - scan * 13. + .6) * 5.) * step(.01, scan) * step(scan, .99);
 float bh = exp(-abs(ly - boot * 13.) * 4.) * step(boot, .99);
 float fl = mir < 0. ? .32 * exp(-ly * .34) : 1.;
 if (line > .5) {
  vec3 h = ice * dim * (.62 + .38 * sin(ly * 9. - t * 3.));
  o = vec4((mix(h, vec3(0.), on) + (hot + bh) * ice) * fl, mix(1., .5, on)); return;
 }
 vec3 n = normalize(cross(dFdx(w), dFdy(w))), v = normalize(eye - w);
 if (dot(n, v) < 0.) n = -n;
 float fr = pow(1. - max(dot(n, v), 0.), 2.4), key = dot(n, normalize(vec3(-.5, .75, .75)));
 float b = .3 + .4 * smoothstep(.12, .2, key) + .26 * smoothstep(.62, .68, key);
 float side = smoothstep(.35, .75, dot(n, normalize(vec3(.95, .25, -.35))));
 vec3 arm = pow(col, vec3(.9)) * b * 1.12 + tint * side * .38 + ice * fr * .28;
 arm = mix(arm, col * 1.25 + .06, gl);
 vec3 hol = ice * (.03 + fr * .34 + .05 * step(.5, fract(ly * 4. - t * .5))) * dim;
 o = vec4((mix(hol, arm, on) + (hot * 1.4 + bh) * ice) * fl, 1.);
}`;
const PV = `#version 300 es
precision highp float;
uniform mat4 VP; uniform float back; out vec2 u;
void main(){
 vec2 q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.;
 float s = back > .5 ? 13. : 46.; u = q * s;
 gl_Position = VP * vec4(back > .5 ? vec3(u.x, u.y + 4.4, -4.6) : vec3(u.x, 0., u.y), 1.);
}`;
const PF = `#version 300 es
precision highp float;
in vec2 u; out vec4 o; uniform float t, back, boot; uniform vec3 tint;
float ring(float r, float at, float w){ float f = fwidth(r); return smoothstep(w + f, w, abs(r - at)); }
void main(){
 float r = length(u), a = atan(u.y, u.x) / 6.28318 + .5; vec3 ice = vec3(.42, .84, 1.); float k = 0.; vec3 e = vec3(0.);
 if (back > .5) {
  float open = clamp(boot * 1.6 - .5, 0., 1.);
  k += ring(r, 6.5, .025) * .5 + ring(r, 6.95, .16) * step(.5, fract(a * 90. + t * .4)) * .32;
  k += ring(r, 7.9, .05) * step(fract(a + t * .03), .62) * .8 + ring(r, 8.35, .02) * .35;
  k += ring(r, 9.3, .3) * step(fract(a * 3. - t * .05), .22) * .28;
  k += ring(r, 10.4, .02) * .3 + ring(r, 10.4, .2) * step(.93, fract(a * 36.)) * .5;
  e = tint * ring(r, 7.9, .09) * step(fract(a - t * .06), .12) * 1.4;
  k *= open * smoothstep(-8.6, -2., u.y); e *= open * smoothstep(-8.6, -2., u.y);
 } else {
  vec2 g = abs(fract(u / 3.) - .5) / fwidth(u / 3.);
  k += (1. - min(min(g.x, g.y), 1.)) * 0.; vec2 h = abs(fract(u / 3. - .5) - .5) / fwidth(u / 3.);
  k += (1. - min(min(h.x, h.y), 1.)) * .22 * exp(-r * .045);
  k += ring(r, 5.4, .05) + ring(r, 5.9, .2) * step(.5, fract(a * 72. - t * .3)) * .5 + ring(r, 7.2, .03) * .6;
  k += ring(r, mod(t * 7., 44.), .12) * .5 * exp(-r * .05);
  e = tint * exp(-r * .42) * .5; k *= smoothstep(0., .5, boot);
 }
 o = vec4(ice * k * .8 + e, 1.);
}`;
const QV = `#version 300 es
out vec2 u; void main(){ u = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)); gl_Position = vec4(u * 2. - 1., 0., 1.); }`;
const QF = `#version 300 es
precision highp float;
in vec2 u; out vec4 o; uniform sampler2D a, b; uniform vec2 d; uniform float mode;
void main(){
 if (mode < .5) { vec3 c = texture(a, u).rgb; o = vec4(max(c - .42, 0.) * 1.5, 1.); return; }
 if (mode < 1.5) { vec3 s = vec3(0.); for (int i = -6; i <= 6; i++) s += texture(a, u + d * float(i) * 1.4).rgb * exp(-float(i * i) / 14.); o = vec4(s / 6.6, 1.); return; }
 vec3 c = texture(a, u).rgb + texture(b, u).rgb * .95; vec2 q = u - .5;
 o = vec4(c * (1. - dot(q, q) * .55), 1.);
}`;
class Sala {
  constructor() {
    this.state = { id: 3, flat: false };
    this.el = {};
    this.set = {};
    ['Root', 'Hero', 'Canvas', 'Wires', 'TagA', 'TagB', 'TagC'].forEach((n) => { this.set['set' + n] = (e) => { if (e) this.el[n] = e; }; });
    this.bots = CAST.map(() => ({ boot: 0, scan: 0, fit: 1, slot: null }));
    this.spin = 0; this.look = [0, 0]; this.t = 0; this.boot = 0; this.idle = 0; this.lite = 0; this.lag = 0;
  }
  iniciar() {
    const cv = this.el.Canvas;
    const g = this.g = cv.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true });
    if (!g) { this.setState({ flat: true }); return; }
    this.calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    const prog = (v, f) => {
      const p = g.createProgram();
      [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]].forEach(([k, src]) => { const s = g.createShader(k); g.shaderSource(s, src); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS)) console.error(g.getShaderInfoLog(s)); g.attachShader(p, s); });
      ['p', 'c', 'tag'].forEach((n, i) => g.bindAttribLocation(p, i, n));
      g.linkProgram(p);
      const u = {}; for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) { const n = g.getActiveUniform(p, i).name.replace('[0]', ''); u[n] = g.getUniformLocation(p, n); }
      return { p, u };
    };
    this.pm = prog(VS, FS); this.pp = prog(PV, PF); this.pq = prog(QV, QF); this.none = g.createVertexArray();
    const order = [3, 2, 4, 1, 5, 0, 6];
    order.forEach((i, n) => fetch(CAST[i].id).then((r) => r.json()).then((d) => this.load(i, d, n)).catch(() => {}));
    let down = null;
    cv.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientX, 0]; this.idle = 0; this.hands = true; });
    cv.addEventListener('pointermove', (e) => {
      const r = cv.getBoundingClientRect(); this.look = [(e.clientX - r.left) / r.width - 0.5, (e.clientY - r.top) / r.height - 0.5];
      if (down) { this.spin += (e.clientX - down[1]) * 0.011; down[2] += Math.abs(e.clientX - down[1]); down[1] = e.clientX; }
    });
    this.up = (e) => { if (down && down[2] < 6 && e.target === cv) this.tap(e); down = null; };
    window.addEventListener('pointerup', this.up);
    this.size = () => {
      const r = cv.getBoundingClientRect(), k = Math.min(window.devicePixelRatio || 1, cv.clientWidth < 820 ? 2 : 1.5) * [1, 0.7, 0.5][this.lite];
      this.w = cv.clientWidth; this.h = cv.clientHeight; if (!this.w || !this.h) return;
      cv.width = Math.round(this.w * k); cv.height = Math.round(this.h * k); this.buffers();
      this.tags = ['TagA', 'TagB', 'TagC'].map((n) => { const q = this.el[n].getBoundingClientRect(), z = this.w / (r.width || 1); return [n === 'TagA' ? (q.right - r.left) * z : (q.left - r.left) * z, (q.top - r.top) * z]; });
      if (this.calm.matches) this.frame(0);
    };
    this.size(); this.watch = new ResizeObserver(this.size); this.watch.observe(cv);
    this.eyeOn = true; this.seen = new IntersectionObserver((x) => { this.eyeOn = x[0].isIntersecting; }); this.seen.observe(cv);
    let last = 0;
    const loop = (now) => { this.raf = requestAnimationFrame(loop); const gap = now - last, dt = Math.min(0.05, gap / 1000); last = now; this.lag = this.eyeOn && gap > 42 && gap < 900 ? this.lag + 1 : Math.max(0, this.lag - 1); if (this.lag > 24 && this.lite < 2) { this.lite++; this.lag = 0; this.size(); } if (this.eyeOn && (!this.calm.matches || this.dirty)) { this.dirty = false; this.frame(dt); } };
    this.raf = requestAnimationFrame(loop);
  }
  load(i, d, n) {
    const g = this.g, b = this.bots[i], raw = Uint8Array.from(atob(d.d), (c) => c.charCodeAt(0)).buffer;
    const pos = new Int16Array(raw, 0, d.v * 3), col = new Uint8Array(raw, d.v * 6, d.v * 4), idx = new Uint8Array(raw, d.v * 10);
    const sum = Array.from({ length: 17 }, () => [0, 0, 0, 0]); let top = 0;
    for (let k = 0; k < d.v; k++) { const s = sum[col[k * 4 + 3] % 32]; for (let a = 0; a < 3; a++) s[a] += pos[k * 3 + a] / 1500; s[3]++; top = Math.max(top, pos[k * 3 + 1] / 1500); }
    b.mid = sum.map((s) => s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : null);
    b.off = new Float32Array(51);
    b.mid.forEach((m, k) => { if (!m) return; const v = [m[0], m[1] - 4.2, m[2] - 0.6], l = Math.hypot(...v) || 1; v.forEach((q, a) => { b.off[k * 3 + a] = q / l * (k ? 7 : 1.5); }); });
    b.scale = 8.9 / Math.max(top, 8.9);
    const vao = (from, count) => {
      const v = g.createVertexArray(); g.bindVertexArray(v);
      g.bindBuffer(g.ARRAY_BUFFER, b.vp); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 3, g.SHORT, false, 6, 0);
      g.bindBuffer(g.ARRAY_BUFFER, b.vc); g.enableVertexAttribArray(1); g.vertexAttribPointer(1, 3, g.UNSIGNED_BYTE, true, 4, 0); g.enableVertexAttribArray(2); g.vertexAttribPointer(2, 1, g.UNSIGNED_BYTE, false, 4, 3);
      g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, idx.subarray(from, from + count * 2), g.STATIC_DRAW); g.bindVertexArray(null); return v;
    };
    b.vp = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, b.vp); g.bufferData(g.ARRAY_BUFFER, pos, g.STATIC_DRAW);
    b.vc = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, b.vc); g.bufferData(g.ARRAY_BUFFER, col, g.STATIC_DRAW);
    b.solid = vao(0, d.t); b.lines = vao(d.t * 2, d.e); b.t = d.t; b.e = d.e; b.wait = n * 0.12; b.ready = true;
    if (i === this.state.id) b.fit = 0;
    if (this.calm.matches) { b.boot = 1; b.fit = 1; b.scan = i === this.state.id ? 1 : 0; this.dirty = true; }
  }
  buffers() {
    const g = this.g, W = this.el.Canvas.width, H = this.el.Canvas.height, bw = W >> 2, bh = H >> 2;
    (this.old || []).forEach((f) => f());
    this.old = [];
    const tex = (w, h) => { const x = g.createTexture(); g.bindTexture(g.TEXTURE_2D, x); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, w, h, 0, g.RGBA, g.UNSIGNED_BYTE, null); [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]].forEach((q) => g.texParameteri(g.TEXTURE_2D, q[0], q[1])); const f = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, x, 0); this.old.push(() => { g.deleteTexture(x); g.deleteFramebuffer(f); }); return { x, f, w, h }; };
    this.full = tex(W, H); this.b1 = tex(bw, bh); this.b2 = tex(bw, bh);
    const f = this.ms = g.createFramebuffer(), n = Math.min(4, g.getParameter(g.MAX_SAMPLES)); g.bindFramebuffer(g.FRAMEBUFFER, f);
    [[g.RGBA8, g.COLOR_ATTACHMENT0], [g.DEPTH_COMPONENT24, g.DEPTH_ATTACHMENT]].forEach(([k, at]) => { const r = g.createRenderbuffer(); g.bindRenderbuffer(g.RENDERBUFFER, r); g.renderbufferStorageMultisample(g.RENDERBUFFER, n, k, W, H); g.framebufferRenderbuffer(g.FRAMEBUFFER, at, g.RENDERBUFFER, r); this.old.push(() => g.deleteRenderbuffer(r)); });
    this.old.push(() => g.deleteFramebuffer(f));
  }
  camera() {
    const asp = this.w / this.h, tan = Math.tan(0.3), small = this.w < 820;
    const dist = Math.max(23.5, 5.6 / (tan * asp)), ty = small ? 2.9 : 3.35;
    const e = [this.eye0 * 2.6, 3.1 - this.eye1 * 1.6, dist], c = [0, ty, 0];
    const nz = (v) => { const l = Math.hypot(...v); return v.map((q) => q / l); }, cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const z = nz(e.map((q, i) => q - c[i])), x = nz(cr([0, 1, 0], z)), y = cr(z, x), n = 2, f = 120, sx = 1 / (tan * asp), sy = 1 / tan, A = (f + n) / (n - f), B = 2 * f * n / (n - f), T = [-dt(x, e), -dt(y, e), -dt(z, e)];
    this.eye = e;
    this.vp = new Float32Array([x[0] * sx, y[0] * sy, z[0] * A, -z[0], x[1] * sx, y[1] * sy, z[1] * A, -z[1], x[2] * sx, y[2] * sy, z[2] * A, -z[2], T[0] * sx, T[1] * sy, T[2] * A + B, -T[2]]);
  }
  project(b, m) {
    const s = Math.sin(b.M[2]), o = Math.cos(b.M[2]), k = b.M[3], x = (o * m[0] + s * m[2]) * k + b.M[0], y = m[1] * k, z = (-s * m[0] + o * m[2]) * k + b.M[1], v = this.vp;
    const q = v[3] * x + v[7] * y + v[11] * z + v[15];
    return [((v[0] * x + v[4] * y + v[8] * z + v[12]) / q * 0.5 + 0.5) * this.w, (0.5 - (v[1] * x + v[5] * y + v[9] * z + v[13]) / q * 0.5) * this.h];
  }
  slotOf(i) { const n = CAST.length; let s = (i - this.state.id + n) % n; return s > n / 2 ? s - n : s; }
  frame(dt) {
    const g = this.g, W = this.el.Canvas.width, H = this.el.Canvas.height, me = this.state.id;
    if (!W || !this.full) return;
    const calm = this.calm.matches, ez = calm ? 1 : 1 - Math.exp(-dt * 5);
    this.t += dt; this.boot = calm ? 1 : Math.min(1, this.boot + dt * 0.8);
    this.eye0 = (this.eye0 || 0) + ((calm ? 0 : this.look[0]) - (this.eye0 || 0)) * ez * 0.5; this.eye1 = (this.eye1 || 0) + ((calm ? 0 : this.look[1]) - (this.eye1 || 0)) * ez * 0.5;
    this.idle += dt; if (!this.hands && this.idle > 7.5) this.go(me + 1, true);
    this.camera();
    const asp = Math.min(1, Math.max(0.36, this.w / this.h / 1.55));
    this.bots.forEach((b, i) => {
      if (!b.ready) return;
      const s = this.slotOf(i), a = Math.abs(s), sg = Math.sign(s);
      if (b.slot !== null && Math.abs(b.slot - s) > 3.5) b.slot += Math.sign(s - b.slot) * 7;
      if (b.slot === null || calm) b.slot = s;
      b.slot += (s - b.slot) * ez * 0.8;
      const v = Math.abs(b.slot), sv = Math.sign(b.slot), f = Math.min(1, v);
      b.wait -= dt; if (b.wait < 0) b.boot = Math.min(1, b.boot + dt * 0.9);
      const own = i === me;
      b.fit = own ? Math.min(1, b.fit + dt * 0.62) : 1;
      b.scan += own ? dt * 0.72 : -dt * 1.6; b.scan = Math.max(0, Math.min(1, b.scan)); if (calm) { b.scan = own ? 1 : 0; b.fit = 1; }
      const px = sv * (v < 1 ? v * 9.6 : 9.6 + (v - 1) * 6.4) * asp, pz = -f * 5.5 - Math.max(0, v - 1) * 4;
      b.M = [px, pz, Math.PI + (own ? this.spin + (calm ? 0 : Math.sin(this.t * 0.45) * 0.38) : 0) - b.slot * 0.16, b.scale];
      b.dim = (1 - Math.max(0, v - 1) * 0.2) * (this.w < 820 ? 0.62 : 0.85);
    });
    g.bindFramebuffer(g.FRAMEBUFFER, this.ms); g.viewport(0, 0, W, H); g.clearColor(0.012, 0.028, 0.045, 1); g.depthMask(true); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
    const tint = CAST[me].tint.match(/\w\w/g).map((q) => parseInt(q, 16) / 255);
    const plane = (back) => { const p = this.pp; g.useProgram(p.p); g.bindVertexArray(this.none); g.depthMask(false); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); g.uniformMatrix4fv(p.u.VP, false, this.vp); g.uniform1f(p.u.t, this.t); g.uniform1f(p.u.back, back); g.uniform1f(p.u.boot, this.boot); g.uniform3fv(p.u.tint, tint); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); g.disable(g.BLEND); g.depthMask(true); };
    const list = this.bots.map((b, i) => i).filter((i) => this.bots[i].ready).sort((a, b) => this.bots[a].M[1] - this.bots[b].M[1]);
    const cast = (mir, only) => {
      const p = this.pm; g.useProgram(p.p); g.enable(g.DEPTH_TEST); g.uniformMatrix4fv(p.u.VP, false, this.vp); g.uniform3fv(p.u.eye, this.eye); g.uniform3fv(p.u.tint, tint); g.uniform1f(p.u.t, this.t); g.uniform1f(p.u.mir, mir);
      list.forEach((i) => {
        if (only && i !== me) return;
        const b = this.bots[i]; g.uniform4fv(p.u.M, b.M); g.uniform3fv(p.u.off, b.off); g.uniform1f(p.u.fit, b.fit); g.uniform1f(p.u.scan, b.scan); g.uniform1f(p.u.boot, b.boot); g.uniform1f(p.u.dim, b.dim);
        g.uniform1f(p.u.line, 0); g.enable(g.POLYGON_OFFSET_FILL); g.polygonOffset(1.2, 2); g.bindVertexArray(b.solid); g.drawElements(g.TRIANGLES, b.t, g.UNSIGNED_SHORT, 0); g.disable(g.POLYGON_OFFSET_FILL);
        g.uniform1f(p.u.line, 1); g.enable(g.BLEND); g.blendFunc(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA); g.bindVertexArray(b.lines); g.drawElements(g.LINES, b.e, g.UNSIGNED_SHORT, 0); g.disable(g.BLEND);
      });
      g.disable(g.DEPTH_TEST);
    };
    plane(1); if (!this.lite) cast(-1, this.w < 820); g.clear(g.DEPTH_BUFFER_BIT); plane(0); cast(1, false);
    g.bindFramebuffer(g.READ_FRAMEBUFFER, this.ms); g.bindFramebuffer(g.DRAW_FRAMEBUFFER, this.full.f); g.blitFramebuffer(0, 0, W, H, 0, 0, W, H, g.COLOR_BUFFER_BIT, g.NEAREST);
    const q = this.pq; g.useProgram(q.p); g.bindVertexArray(this.none); g.uniform1i(q.u.a, 0); g.uniform1i(q.u.b, 1);
    const pass = (to, from, mode, d) => { g.bindFramebuffer(g.FRAMEBUFFER, to ? to.f : null); g.viewport(0, 0, to ? to.w : W, to ? to.h : H); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, from.x); g.uniform1f(q.u.mode, mode); g.uniform2fv(q.u.d, d); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); };
    g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, null);
    pass(this.b1, this.full, 0, [0, 0]); pass(this.b2, this.b1, 1, [1 / this.b1.w, 0]); pass(this.b1, this.b2, 1, [0, 1 / this.b1.h]);
    g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, this.b1.x); pass(null, this.full, 2, [0, 0]);
    this.wires();
  }
  wires() {
    const b = this.bots[this.state.id], k = this.el.Wires.children; if (!b.ready || !this.tags) return;
    this.el.Wires.style.opacity = Math.max(0, Math.min(1, (b.scan - 0.75) * 5));
    const at = (i) => this.project(b, b.mid[i] || b.mid[0]), side = (i, j, k) => { const u = at(i), v = at(j); return (u[0] - v[0]) * k > 0 ? u : v; };
    const pts = [side(4, 5, -1), side(2, 3, 1), side(4, 5, 1)];
    pts.forEach((p, i) => { const q = this.tags[i], j = i ? q[0] - 46 : q[0] + 46; k[i].setAttribute('points', q[0] + ',' + q[1] + ' ' + j + ',' + q[1] + ' ' + p[0].toFixed(1) + ',' + p[1].toFixed(1)); k[i + 3].setAttribute('cx', p[0]); k[i + 3].setAttribute('cy', p[1]); });
  }
  tap(e) {
    const r = this.el.Canvas.getBoundingClientRect(), x = (e.clientX - r.left) * this.w / r.width; let best = -1, d = 90;
    this.bots.forEach((b, i) => { if (!b.ready || i === this.state.id) return; const q = Math.abs(this.project(b, [0, 5, 0])[0] - x); if (q < d) { d = q; best = i; } });
    if (best >= 0) this.go(best);
  }
  go(i, auto) {
    const n = CAST.length, id = (i + n) % n; if (!auto) this.hands = true; this.idle = 0;
    if (id === this.state.id) return;
    this.spin = 0; this.bots[id].fit = 0; this.bots[id].scan = 0; this.dirty = true; this.setState({ id });
  }
  setState(cambio) {
    Object.assign(this.state, cambio);
    if (this.state.flat) document.querySelector('[data-ref=Plano]').hidden = false;
    const me = this.state.id, sel = CAST[me];
    this.el.Root.style.setProperty('--luz', sel.tint);
    document.querySelectorAll('[data-sel]').forEach((e) => { e.textContent = sel[e.dataset.sel]; });
    document.querySelectorAll('[data-barra]').forEach((e) => { e.style.width = sel.st[e.dataset.barra] + '%'; });
    document.querySelectorAll('[data-robot]').forEach((e) => { e.setAttribute(e.hasAttribute('aria-pressed') ? 'aria-pressed' : 'aria-expanded', String(+e.dataset.robot === me)); });
  }
}
const sala = new Sala();
document.querySelectorAll('[data-ref]').forEach((e) => { const f = sala.set['set' + e.dataset.ref]; if (f) f(e); });
document.querySelectorAll('[data-robot]').forEach((e) => { e.addEventListener('click', () => sala.go(+e.dataset.robot)); });
document.querySelectorAll('[data-paso]').forEach((e) => { e.addEventListener('click', () => sala.go(sala.state.id + +e.dataset.paso)); });
sala.iniciar();
