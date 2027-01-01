// UNIDADES AX: carga los modelos de Blender, mezcla sus animaciones y añade apuntado, retroceso y superficies de control.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Builder, FOG, toon } from './gfx.js';
import { unitOf } from './data.js';
import { warm } from './blast.js';
import { LOOK } from './look.js';
import { FINISH, armor, hurt, tune } from './armor.js';
import { DEG, clamp, smooth, damp, angDiff } from './core.js';

const I = 0;
const AS = 1;
const TI = 2;
const FPS = 30;
const COLORS = { metal: 0x8d97a8, glass: 0x0b2740 };
const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const qx = (deg) => new THREE.Quaternion().setFromAxisAngle(X, deg * DEG);
// Transformación por piezas: tramo del cambio en que viaja cada una (igual que en tools/mecha.py) y cuánto se separa
const PIECES = [
  ['wing', 0, 0.55, 2.0],
  ['tip', 0.16, 0.6, 1.5],
  ['leg', 0.12, 0.68, 1.5],
  ['shin', 0.26, 0.72, 2.0],
  ['foot', 0.4, 0.85, 1.7],
  ['arm', 0.18, 0.72, 1.9],
  ['fore', 0.34, 0.82, 1.9],
  ['hand', 0.5, 0.9, 1.0],
].flatMap(([n, a, b, d]) => ['R', 'L'].map((s) => ({ n: n + s, a, b, d })));
PIECES.push({ n: 'head', a: 0.5, b: 0.92, d: 2 }, { n: 'cannon', a: 0, b: 0.4, d: 1.5 });
const linkGeo = new THREE.OctahedronGeometry(0.5, 0);
const LM = new THREE.Matrix4();
const LP = new THREE.Vector3();
const LQ = new THREE.Quaternion();
const LS = new THREE.Vector3();
const T1 = new THREE.Quaternion();
const T2 = new THREE.Quaternion();
const E1 = new THREE.Euler(0, 0, 0, 'YXZ');

// ---------- recurso compartido entre todas las unidades ----------
const assets = new Map();
const pending = new Map();

export const isLoaded = (id) => assets.has(id);
export function loadUnit(id, onProgress) {
  if (assets.has(id)) return Promise.resolve(assets.get(id));
  if (!pending.has(id))
    pending.set(
      id,
      new GLTFLoader()
        .loadAsync(`assets/${id}.glb`, onProgress)
        .then((g) => {
          assets.set(id, prepare(g));
          return assets.get(id);
        })
        .finally(() => pending.delete(id)),
    );
  return pending.get(id);
}

function prepare(gltf) {
  gltf.scene.updateMatrixWorld(true);
  const parts = [];
  const bones = [];
  gltf.scene.traverse((o) => {
    if (o.isSkinnedMesh) parts.push(o);
    if (o.isBone)
      bones.push({ name: o.name, parent: o.parent?.isBone ? o.parent.name : null, pos: o.position.clone() });
  });
  const index = Object.fromEntries(bones.map((b, i) => [b.name, i]));
  const merge = (list) => {
    const out = { position: [], normal: [], ao: [], bone: [], mat: [], fin: [] };
    const p = v3();
    for (const m of list) {
      const g = m.geometry;
      const map = m.skeleton.bones.map((b) => index[b.name]);
      const order = g.index ? g.index.array : [...Array(g.attributes.position.count).keys()];
      for (const i of order) {
        p.fromBufferAttribute(g.attributes.position, i);
        out.position.push(p.x, p.y, p.z);
        p.fromBufferAttribute(g.attributes.normal, i).normalize();
        out.normal.push(p.x, p.y, p.z);
        out.ao.push(g.attributes.uv.getX(i), 1 - g.attributes.uv.getY(i));
        out.bone.push(map[g.attributes.skinIndex.getX(i)], 0, 0, 0);
        out.mat.push(m.material.name);
        // acabado de la superficie y, en los cañones, cuánto se calientan hacia la boca (fusil 0-1, cañón 2-3)
        const b = bones[map[g.attributes.skinIndex.getX(i)]];
        const gun = b.name === 'rifle' ? 0 : b.name === 'cannon' ? 2 : -1;
        const z = b.pos.z - g.attributes.position.getZ(i);
        out.fin.push(FINISH[m.material.name] ?? 0, gun < 0 ? 0 : gun + clamp((z - 1.6) / 2.8));
      }
    }
    // normales suavizadas para el contorno de tinta
    const sum = new Map();
    const key = (i) => out.bone[i * 4] + '|' + [0, 1, 2].map((k) => Math.round(out.position[i * 3 + k] * 200)).join();
    const n = out.mat.length;
    for (let i = 0; i < n; i++) {
      const k = key(i);
      const s = sum.get(k) || sum.set(k, v3()).get(k);
      s.x += out.normal[i * 3];
      s.y += out.normal[i * 3 + 1];
      s.z += out.normal[i * 3 + 2];
    }
    const soft = new Float32Array(n * 3);
    for (let i = 0; i < n; i++)
      sum
        .get(key(i))
        .clone()
        .normalize()
        .toArray(soft, i * 3);
    const g = new THREE.BufferGeometry();
    const w = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) w[i * 4] = 1;
    g.setAttribute('position', new THREE.Float32BufferAttribute(out.position, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(out.normal, 3));
    g.setAttribute('ao', new THREE.Float32BufferAttribute(out.ao, 2));
    g.setAttribute('fin', new THREE.Float32BufferAttribute(out.fin, 2));
    g.setAttribute('soft', new THREE.BufferAttribute(soft, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(out.bone, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4));
    g.userData.mat = out.mat;
    return g;
  };
  const solid = merge(parts.filter((m) => m.material.name !== 'glow'));
  const glow = merge(parts.filter((m) => m.material.name === 'glow'));
  // clips muestreados a 30 fps: [cuadro][hueso] -> cuaternión + posición
  const clips = {};
  for (const a of gltf.animations) {
    const frames = Math.round(a.duration * FPS) + 1;
    const q = new Float32Array(frames * bones.length * 4);
    const p = new Float32Array(frames * bones.length * 3);
    for (let f = 0; f < frames; f++)
      bones.forEach((b, i) => {
        q[(f * bones.length + i) * 4 + 3] = 1;
        b.pos.toArray(p, (f * bones.length + i) * 3);
      });
    for (const t of a.tracks) {
      const [name, prop] = t.name.split('.');
      const i = index[name];
      if (i === undefined || prop === 'scale') continue;
      const it = t.createInterpolant();
      const arr = prop === 'quaternion' ? q : p;
      const k = prop === 'quaternion' ? 4 : 3;
      for (let f = 0; f < frames; f++)
        arr.set(it.evaluate(Math.min(a.duration, f / FPS)), (f * bones.length + i) * k);
    }
    clips[a.name] = { q, p, frames, dur: a.duration };
  }
  return { bones, index, solid, glow, clips, paints: new Map() };
}

// geometría coloreada según la pintura; se comparte entre unidades con el mismo esquema
function painted(asset, paint) {
  const id = JSON.stringify(paint);
  if (asset.paints.has(id)) return asset.paints.get(id);
  const c = { ...COLORS, ...paint };
  const color = (g, k) => {
    const pal = Object.fromEntries(
      Object.entries(c)
        .filter(([, v]) => typeof v === 'number')
        .map(([n, v]) => [n, new THREE.Color(v).multiplyScalar(k)]),
    );
    const a = new Float32Array(g.userData.mat.length * 3);
    g.userData.mat.forEach((m, i) => pal[m].toArray(a, i * 3));
    const out = new THREE.BufferGeometry();
    for (const n in g.attributes) out.setAttribute(n, g.attributes[n]);
    out.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return out;
  };
  const r = { solid: color(asset.solid, 1), glow: color(asset.glow, 1.9) };
  asset.paints.set(id, r);
  return r;
}

const glowSkin = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
const inkSkin = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  uniforms: { fogC: { value: FOG } },
  vertexShader: `attribute vec3 soft; varying float d;
  #include <common>
  #include <skinning_pars_vertex>
  void main(){ vec3 transformed=position; vec3 objectNormal=soft;
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  vec4 m=modelViewMatrix*vec4(transformed,1.); d=-m.z; m.xyz+=normalMatrix*objectNormal/max(length(normalMatrix*objectNormal),1e-4)*clamp(d*.0016,.012,.35); gl_Position=projectionMatrix*m; }`,
  fragmentShader:
    'uniform vec3 fogC; varying float d; void main(){ gl_FragColor=vec4(mix(vec3(.012,.016,.035),fogC,smoothstep(250.,1000.,d)*.8),1.); }',
});

// llama de tobera con diamantes de choque
const flameGeo = new THREE.LatheGeometry(
  [[0.36, 0], [0.5, 0.07], [0.5, 0.2], [0.4, 0.45], [0.22, 0.75], [0.03, 1]].map(([r, y]) => new THREE.Vector2(r, y)),
  14,
).rotateX(Math.PI / 2);
const flameMat = (color) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { c: { value: new THREE.Color(color) }, t: { value: 0 }, p: { value: 0 } },
    vertexShader:
      'varying float v; varying float e; varying float g; void main(){ v=position.z; g=mix(1.,.3,smoothstep(.72,.98,abs(normalize(mat3(modelViewMatrix)*vec3(0.,0.,1.)).z))); vec4 m=modelViewMatrix*vec4(position,1.); vec3 n=normalMatrix*normal; e=abs(n.z)/max(length(n),1e-4); gl_Position=projectionMatrix*m; }',
    fragmentShader: `uniform vec3 c; uniform float t,p; varying float v; varying float e; varying float g; // g: vista de frente, la llama no deslumbra
    void main(){ float q=clamp(1.-v,0.,1.); float a=pow(q,1.25)*(.12+.88*e*e)*smoothstep(0.,.05,v+.03); float s=.8+.2*sin(v*30.-t*46.); vec3 k=mix(c*1.9,vec3(3.1,2.9,2.6),clamp(pow(q,1.25)*pow(e,2.4)*1.3,0.,1.)); gl_FragColor=vec4(k*a*g*mix(1.,s,p),1.); }`,
  });
export function flame(color) {
  const f = new THREE.Mesh(flameGeo, flameMat(color));
  f.frustumCulled = false;
  return f;
}

export class AstraModel {
  constructor(paint, unit = 'astra') {
    const A = (this.asset = assets.get(unit));
    if (!A) throw new Error(`Unidad sin cargar: ${unit}`);
    this.gait = unitOf(unit).gait;
    this.root = new THREE.Group();
    this.n = A.bones.length;
    this.nodes = {};
    this.list = A.bones.map((b) => {
      const o = new THREE.Bone();
      o.name = b.name;
      o.position.copy(b.pos);
      this.nodes[b.name] = { g: o };
      return o;
    });
    A.bones.forEach((b, i) => (b.parent ? this.nodes[b.parent].g : this.root).add(this.list[i]));
    this.root.updateMatrixWorld(true);
    const skeleton = (this.skeleton = new THREE.Skeleton(this.list));
    const g = painted(A, paint);
    const add = (geo, mat) => {
      const m = new THREE.SkinnedMesh(geo, mat);
      // esfera fija que cubre alas y armas en cualquier postura: un robot fuera de cuadro no se dibuja
      m.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 24);
      m.bind(skeleton, new THREE.Matrix4());
      this.root.add(m);
      return m;
    };
    this.skin = armor({ rim: 0.32, rig: true });
    this.body = add(g.solid, this.skin);
    this.body.castShadow = true;
    if (LOOK.real) this.body.receiveShadow = true;
    else add(g.solid, inkSkin);
    add(g.glow, glowSkin);
    this.Q = new Float32Array(this.n * 4);
    this.P = new Float32Array(this.n * 3);
    Object.assign(this, {
      w: [1, 0, 0],
      from: I,
      to: I,
      k: 1,
      phase: 0,
      time: 0,
      meleeW: 0,
      aimW: 0,
      runW: 0,
      moveW: 0,
      slideW: 0,
      airW: 0,
      guardW: 0,
      fallW: 0,
      legYaw: 0,
      shot: null,
      wasAir: false,
      slash: 1,
      slashT: 0,
      bank: 0,
    });
    this.pieces = PIECES.filter((p) => this.nodes[p.n]).map((p) => {
      const g = this.nodes[p.n].g;
      return { ...p, g, dir: A.bones[A.index[p.n]].pos.clone().normalize(), off: 0, on: false };
    });
    this.fit(paint);
    this.update(0, {});
  }

  fit(paint) {
    const at = (p, x, y, z) => {
      const o = new THREE.Object3D();
      o.position.set(x, y, z);
      this.nodes[p].g.add(o);
      return o;
    };
    this.muzzle = {
      eject: at('rifle', 0.45, 0.15, 0.1),
      rifle: at('rifle', 0, 0.1, -4.9),
      cannon: at('cannon', 0, 0, -4.9),
      foreR: at('foreR', 0.28, -2.95, -0.56),
      foreL: at('foreL', -0.28, -2.95, -0.56),
    };
    this.jets = [
      at('nozR', 0, -0.6, 0),
      at('nozL', 0, -0.6, 0),
      at('wingR', 1.1, -0.36, 2.55),
      at('wingL', -1.1, -0.36, 2.55),
      at('ring', 0, 0, 0.85),
    ];
    this.pods = [at('armR', 0.32, 1.1, 0), at('armL', -0.32, 1.1, 0)];
    this.blade = new Builder()
      .loft(
        [
          [-9.2, 0.05, 0.05],
          [-8, 0.5, 0.1],
          [-0.8, 0.6, 0.12],
          [-0.5, 0.3, 0.1],
        ],
        0xbfffff,
        { glow: 2.4 },
      )
      .loft(
        [
          [-0.62, 1.3, 0.28],
          [-0.3, 1.0, 0.34],
        ],
        paint.accent,
      )
      .loft(
        [
          [-0.35, 0.26, 0.26],
          [1, 0.26, 0.26],
        ],
        paint.dark,
      )
      .cyl(0.2, 0.2, 0.2, paint.main, { p: [0, 0, 1.05] })
      .build(toon());
    this.blade.visible = false;
    this.blade.rotation.x = -1.38;
    this.blade.position.y = -0.42;
    this.nodes.handR.g.add(this.blade);
    this.guard = new THREE.Mesh(
      new THREE.CircleGeometry(5, 6),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(paint.glow).multiplyScalar(0.8),
        transparent: true,
        opacity: 0.3,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.guard.visible = false;
    this.root.add(this.guard);
    // enlaces de energía que mantienen unidas las piezas mientras están separadas
    this.links = new THREE.InstancedMesh(
      linkGeo,
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(paint.glow).multiplyScalar(1.5),
        transparent: true,
        depthWrite: false,
        fog: false,
        blending: THREE.AdditiveBlending,
      }),
      this.pieces.length,
    );
    this.links.frustumCulled = false;
    warm(this.links);
    this.root.add(this.links);
    this.flames = this.jets.map((j, i) => {
      const f = flame(paint.glow);
      if (i < 2) f.rotation.x = Math.PI / 2;
      f.userData.w = i === 4 ? 0.75 : i < 2 ? 0.95 : 0.46;
      j.add(f);
      return f;
    });
  }

  setMode(from, to) {
    this.from = from;
    this.to = to;
    this.k = 0;
    for (const p of this.pieces) p.on = from !== to;
  }
  // cada pieza se suelta, se aparta sobre su propio eje y vuelve de golpe a su anclaje
  split() {
    const back = this.from > this.to;
    const u = back ? 1 - this.k : this.k;
    for (const p of this.pieces) {
      let t = clamp((u - p.a) / (p.b - p.a));
      if (back) t = 1 - t;
      p.off = p.on ? p.d * smooth(clamp(t / 0.35)) * (1 - clamp((t - 0.62) / 0.38) ** 3) : 0;
      if (p.on && t >= 1) {
        p.on = false;
        p.off = 0;
        this.onLock?.(p.g);
      }
      if (p.off) p.g.position.addScaledVector(p.dir, p.off);
    }
  }
  link() {
    let n = 0;
    for (const p of this.pieces) {
      if (p.off < 0.08) continue;
      // va desde el hueco que dejó la pieza hasta la pieza
      LP.copy(p.g.position).addScaledVector(p.dir, p.off * -0.5);
      LM.compose(LP, LQ.setFromUnitVectors(Y, p.dir), LS.set(0.75, p.off * 2.1, 0.75)).premultiply(p.g.parent.matrixWorld);
      this.links.setMatrixAt(n++, LM.premultiply(this.inv));
    }
    this.links.count = n;
    this.links.visible = n > 0;
    if (n) this.links.instanceMatrix.needsUpdate = true;
  }

  // ---------- mezcla ----------
  sample(name, u, weight = 1) {
    if (weight <= 0.001) return;
    const c = this.asset.clips[name];
    const n = this.n;
    const f = clamp(u) * (c.frames - 1);
    const a = Math.min(c.frames - 1, Math.floor(f));
    const b = Math.min(c.frames - 1, a + 1);
    const t = f - a;
    const { Q, P } = this;
    for (let i = 0; i < n; i++) {
      const ia = (a * n + i) * 4;
      const ib = (b * n + i) * 4;
      let x = c.q[ia] + (c.q[ib] - c.q[ia]) * t;
      let y = c.q[ia + 1] + (c.q[ib + 1] - c.q[ia + 1]) * t;
      let z = c.q[ia + 2] + (c.q[ib + 2] - c.q[ia + 2]) * t;
      let w = c.q[ia + 3] + (c.q[ib + 3] - c.q[ia + 3]) * t;
      const o = i * 4;
      if (weight < 1) {
        const s = Q[o] * x + Q[o + 1] * y + Q[o + 2] * z + Q[o + 3] * w < 0 ? -weight : weight;
        const r = 1 - weight;
        x = Q[o] * r + x * s;
        y = Q[o + 1] * r + y * s;
        z = Q[o + 2] * r + z * s;
        w = Q[o + 3] * r + w * s;
      }
      const l = 1 / Math.hypot(x, y, z, w);
      Q[o] = x * l;
      Q[o + 1] = y * l;
      Q[o + 2] = z * l;
      Q[o + 3] = w * l;
      for (let k = 0; k < 3; k++) {
        const v = c.p[(a * n + i) * 3 + k] + (c.p[(b * n + i) * 3 + k] - c.p[(a * n + i) * 3 + k]) * t;
        P[i * 3 + k] = weight < 1 ? P[i * 3 + k] + (v - P[i * 3 + k]) * weight : v;
      }
    }
  }
  loop(name, weight, off = 0) {
    this.sample(name, (this.time / this.asset.clips[name].dur + off) % 1, weight);
  }

  // Titán: reposo, marcha con pies plantados, deslizamiento, aire, golpes sueltos, escudo y espada
  titan(dt, st, weight) {
    const sp = st.speed || 0;
    const ground = !!st.grounded;
    let yaw = st.moveYaw || 0;
    let dir = 1;
    if (Math.abs(yaw) > Math.PI * 0.56) {
      yaw = angDiff(0, yaw + Math.PI);
      dir = -1;
    }
    this.legYaw = damp(this.legYaw, ground && sp > 2 ? clamp(yaw, -1.1, 1.1) : 0, 10, dt);
    this.moveW = damp(this.moveW, clamp((sp - 0.8) / 4), 10, dt);
    this.runW = damp(this.runW, clamp((sp - 10) / 9), 7, dt);
    this.slideW = damp(this.slideW, ground && st.boost ? 1 : 0, 9, dt);
    this.airW = damp(this.airW, ground ? 0 : 1, ground ? 16 : 11, dt);
    this.fallW = damp(this.fallW, (st.vy || 0) < -6 ? 1 : 0, 6, dt);
    // la cadencia sale de la velocidad real: el pie recorre lo mismo que el suelo
    const before = this.phase;
    this.phase += (dt * dir * sp) / (this.gait[0] + (this.gait[1] - this.gait[0]) * this.runW);
    if (ground && this.moveW > 0.5 && this.slideW < 0.5 && Math.floor(before * 2) !== Math.floor(this.phase * 2)) {
      this.stomp = 0.35 + this.runW * 0.65;
      st.onStep?.(Math.floor(this.phase * 2) & 1 ? 'L' : 'R');
    }
    this.phase -= Math.floor(this.phase);
    if (this.wasAir && ground && !st.boost && (st.impact || 0) > 10) {
      this.shot = { n: 'land', t: 0 };
      this.stomp = clamp(st.impact / 26, 0.6, 2);
    }
    else if (!this.wasAir && !ground && (st.vy || 0) > 8) this.shot = { n: 'jump', t: 0 };
    this.wasAir = !ground;
    const W = weight;
    this.loop('idle', W);
    this.sample('walk', this.phase, this.moveW * (1 - this.runW * 0) * W);
    this.sample('run', this.phase, this.moveW * this.runW * W);
    this.loop('slide', this.slideW * W);
    this.loop('air', this.airW * W);
    this.loop('fall', this.airW * this.fallW * W);
    if (this.shot) {
      const s = this.shot;
      const c = this.asset.clips[s.n];
      s.t += dt / c.dur;
      const cut = s.n === 'land' && sp > 9 ? 0.45 : 1;
      if (s.t >= cut || (s.n === 'jump' && ground && s.t > 0.3)) this.shot = null;
      else this.sample(s.n, s.t, smooth(clamp(Math.min(s.t / 0.12, (cut - s.t) / 0.3))) * W);
    }
    if (st.hurt > 0) this.sample('hit', 1 - st.hurt, 0.6 * smooth(clamp(st.hurt * 2)) * W);
    this.guardW = damp(this.guardW, st.shield ? 1 : 0, 16, dt);
    if (this.guardW > 0.01) this.upper(() => this.loop('guard', this.guardW * W), sp > 3);
    if (st.melee) {
      this.slash = st.melee.i + 1;
      this.slashT = st.melee.t;
    }
    this.meleeW = damp(this.meleeW, st.melee ? 1 : 0, st.melee ? 30 : 8, dt);
    if (this.meleeW > 0.01) this.sample('slash' + this.slash, this.slashT, this.meleeW * W);
  }
  // aplica una capa solo al tronco si la unidad está caminando
  upper(fn, on) {
    if (!on) return fn();
    const legs = ['pelvis', 'legR', 'legL', 'shinR', 'shinL', 'footR', 'footL', 'toeR', 'toeL'].map(
      (n) => this.asset.index[n],
    );
    const keep = legs.map((i) => [i, this.Q.slice(i * 4, i * 4 + 4), this.P.slice(i * 3, i * 3 + 3)]);
    const by = this.P[this.asset.index.body * 3 + 1];
    fn();
    for (const [i, q, p] of keep) {
      this.Q.set(q, i * 4);
      this.P.set(p, i * 3);
    }
    this.P[this.asset.index.body * 3 + 1] = by;
  }

  // st: {speed, moveYaw, grounded, boost, vy, impact, pitch, aiming, melee:{i,t}, shield, thrust, bank, locks, hurt}
  update(dt, st) {
    const F = this.from;
    const T = this.to;
    const K = this.k;
    this.time += dt;
    const e = smooth(K);
    for (let i = 0; i < 3; i++) this.w[i] = (i === F ? 1 - e : 0) + (i === T ? e : 0);
    if (F === T) this.w[F] = 1;
    if (K < 1 && F !== T) {
      const pair = [F, T].sort().join('');
      const clip = { '01': 'T_IA', 12: 'T_AT', '02': 'T_IT' }[pair];
      this.sample(clip, F < T ? K : 1 - K);
      if (T === TI) this.titan(dt, st, smooth(clamp((K - 0.72) / 0.28)));
      if (F === TI) this.titan(dt, st, smooth(clamp(1 - K / 0.22)));
    } else if (T === TI) this.titan(dt, st, 1);
    else {
      this.loop(T === I ? 'I' : 'A', 1);
      this.meleeW = damp(this.meleeW, 0, 9, dt);
    }
    this.list.forEach((b, i) => {
      b.quaternion.fromArray(this.Q, i * 4);
      b.position.fromArray(this.P, i * 3);
    });
    this.layers(dt, st);
    if (F !== T) this.split();
    this.root.updateWorldMatrix(true, true);
    if (!this.links.count && !this.links.cold) this.links.visible = false;
    if (F !== T) {
      (this.inv ||= new THREE.Matrix4()).copy(this.root.matrixWorld).invert();
      this.link();
    }
    const t = this.w[TI];
    const as = this.w[AS];
    const N = this.nodes;
    this.attach(
      N.beak.g,
      N.cock.g,
      [0, -0.05, -2.6, 0, 0, 0],
      N.foreL.g,
      [-0.95, -0.6, 0, -90, -90, 0],
      smooth(clamp((t + as - 0.2) / 0.75)),
    );
    if (this.meleeW > 0.01 && t > 0.5)
      this.attach(N.rifle.g, N.handR.g, [0, -0.4, 0, -90, 0, 0], N.body.g, [2.0, -1.7, 1.5, -70, 0, 0], this.meleeW);
    else
      this.attach(
        N.rifle.g,
        N.body.g,
        [0, -1.6, -0.4, 0, 0, 0],
        N.handR.g,
        [0, -0.4, 0, -90, 0, 0],
        smooth(clamp((t + as - 0.1) / 0.85)),
      );
    this.effects(dt, st);
  }

  // capas de control sobre la animación
  layers(dt, st) {
    const N = this.nodes;
    const t = this.w[TI];
    const as = this.w[AS];
    const pit = st.pitch || 0;
    const body = N.body.g.quaternion;
    // postura de tiro propia: hombro derecho atrás, torso de perfil y mano izquierda al fusil
    const still = 1 - clamp((st.speed || 0) / 30);
    const brace = this.aimW * t * (1 - this.meleeW) * (1 - this.guardW);
    if (brace > 0.01) {
      body.premultiply(T2.setFromAxisAngle(Y, -0.16 * brace * (0.45 + still * 0.55)));
      N.body.g.position.y -= 0.35 * brace * still;
      N.pelvis.g.position.y += 0.35 * brace * still;
    }
    const inv = T1.copy(body).invert();
    if (t > 0) N.pelvis.g.quaternion.multiply(T2.setFromAxisAngle(Y, this.legYaw * t));
    this.aimW = damp(this.aimW, st.aiming ? 1 : 0, 13, dt);
    const aim = this.aimW * (t + as) * (1 - this.meleeW);
    if (aim > 0.01) {
      // el brazo apunta al objetivo aunque el torso se balancee
      const q = new THREE.Quaternion().copy(inv).multiply(qx(88 + pit / DEG));
      N.armR.g.quaternion.slerp(q, aim);
      N.foreR.g.quaternion.slerp(qx(0), aim);
      const l = new THREE.Quaternion()
        .copy(inv)
        .multiply(T2.setFromAxisAngle(Y, -0.62))
        .multiply(qx(70 + pit / DEG));
      N.armL.g.quaternion.slerp(l, brace * 0.85);
      N.foreL.g.quaternion.slerp(qx(26), brace * 0.85);
    }
    if (t > 0.01 && this.meleeW < 0.99) {
      const k = t * (1 - this.meleeW);
      N.cannon.g.quaternion.slerp(new THREE.Quaternion().copy(inv).multiply(qx(pit / DEG)), k);
      N.head.g.quaternion.slerp(new THREE.Quaternion().copy(inv).multiply(qx((pit * 0.7) / DEG)), k * 0.75);
    }
    if (st.recoil) {
      const k = clamp(st.recoil, -0.8, 2.4);
      N.armR.g.position.z += k * 0.55 * (1 - this.w[I]);
      N.armR.g.quaternion.multiply(T2.setFromAxisAngle(X, k * 0.05));
      N.foreR.g.quaternion.multiply(T2.setFromAxisAngle(X, Math.max(0, k) * 0.09));
      body.multiply(T2.setFromEuler(E1.set(k * 0.05, -k * 0.045 + (st.sway || 0), 0)));
      N.legR.g.quaternion.multiply(T2.setFromAxisAngle(X, -k * 0.04 * t));
    }
    if (st.cannonKick) {
      N.cannon.g.position.z += st.cannonKick * 1.4;
      body.multiply(T2.setFromAxisAngle(X, st.cannonKick * 0.14));
    }
    this.inertia(dt, st);
    this.weight(dt, st);
    // superficies de control, compuertas y toberas
    this.bank = damp(this.bank, st.bank || 0, 8, dt);
    this.open = damp(this.open || 0, st.locks ? 1 : 0, 10, dt);
    this.vec = damp(this.vec || 0, st.boost ? 1 : 0, 8, dt);
    for (const [s, x] of [
      ['R', 1],
      ['L', -1],
    ]) {
      N['flap' + s].g.quaternion.multiply(
        T2.setFromEuler(E1.set((this.bank * x * 0.45 + (st.pull || 0) * 0.5) * (1 - t), 0, 0)),
      );
      N['hatch' + s].g.quaternion.multiply(T2.setFromAxisAngle(X, this.open * 1.35));
      N['noz' + s].g.quaternion.multiply(
        T2.setFromEuler(E1.set(this.vec * 0.12 * (1 - this.w[I]), 0, this.bank * 0.2)),
      );
      N['calf' + s].g.quaternion.multiply(T2.setFromEuler(E1.set(0, 0, this.vec * 0.3 * x)));
    }
  }

  // extremidades y alas cuelgan de muelles: responden a acelerar, frenar y girar
  inertia(dt, st) {
    const a = st.acc;
    if (!a) return;
    const N = this.nodes;
    const s = (this.sp ||= { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 });
    const h = Math.min(dt, 0.033);
    for (const [k, g] of [
      ['x', 0.0062],
      ['y', 0.0045],
      ['z', 0.0066],
    ]) {
      s['v' + k] += ((clamp(a[k] * g, -0.75, 0.75) - s[k]) * 95 - s['v' + k] * 9) * h;
      s[k] += s['v' + k] * h;
    }
    const free = this.w[AS] + this.w[TI] * this.airW;
    const jet = this.w[I];
    const rot = (n, x, y, z) => N[n].g.quaternion.multiply(T2.setFromEuler(E1.set(x, y, z)));
    if (free > 0.01) {
      rot('body', s.z * 0.28 * free, 0, s.x * -0.22 * free);
      for (const [n, k, lag] of [
        ['R', 1, 1],
        ['L', -1, 0.72],
      ]) {
        rot('leg' + n, (s.z * lag - s.y * 0.35) * free, 0, (-s.x * 0.8 + 0.06 * k * Math.abs(s.z)) * free);
        rot('shin' + n, -Math.abs(s.z) * 0.5 * lag * free - Math.max(0, s.y) * 0.5 * free, 0, 0);
        rot('foot' + n, s.z * 0.35 * free, 0, 0);
        rot(
          'arm' + n,
          s.z * 0.45 * free * (n === 'R' ? 1 - this.aimW : 1),
          0,
          (-s.x * 0.5 - 0.12 * k * Math.abs(s.y)) * free,
        );
      }
    }
    for (const [n, k] of [
      ['R', 1],
      ['L', -1],
    ]) {
      rot('wing' + n, 0, 0, (-s.y * 0.35 * k - s.x * 0.12) * (free + jet * 0.35));
      rot('tip' + n, 0, 0, (-s.y * 0.6 * k + s.x * 0.1) * (free + jet * 0.6));
    }
  }

  // peso: la cadera absorbe cada pisada, el tronco se vence al arrancar y al frenar, y hombros y alas acusan el golpe.
  // Lo que se mueve el tronco se descuenta en la pelvis, así los pies siguen clavados al suelo
  weight(dt, st) {
    const s = (this.sus ||= { y: 0, vy: 0, x: 0, vx: 0, z: 0, vz: 0 });
    const h = Math.min(dt, 0.033);
    const on = this.w[TI] * (1 - this.airW) * (1 - this.meleeW);
    const a = st.acc;
    s.vy -= (this.stomp || 0) * 4.4;
    this.stomp = 0;
    s.vy += (-s.y * 150 - s.vy * 13) * h;
    s.y = clamp(s.y + s.vy * h, -0.5, 0.2);
    // inclinación con masa: llega tarde y se pasa un poco antes de asentarse
    s.vx += (((a ? clamp(a.z * 0.0032, -0.22, 0.22) : 0) - s.x) * 62 - s.vx * 8) * h;
    s.x += s.vx * h;
    s.vz += (((a ? clamp(a.x * -0.0025, -0.17, 0.17) : 0) - s.z) * 62 - s.vz * 8) * h;
    s.z += s.vz * h;
    if (on < 0.01) return;
    const N = this.nodes;
    const P = N.pelvis.g;
    const drop = s.y * on;
    N.body.g.position.y += drop;
    P.position.sub(LP.set(0, drop, 0).applyQuaternion(T1.copy(N.body.g.quaternion).invert()));
    N.body.g.quaternion.multiply(T2.setFromEuler(E1.set(s.x * on, 0, s.z * on)));
    T2.invert();
    P.position.applyQuaternion(T2);
    P.quaternion.premultiply(T2);
    const jolt = clamp(s.vy * 0.05, -0.16, 0.16) * on;
    for (const [n, k] of [
      ['R', 1],
      ['L', -1],
    ]) {
      const arm = n === 'R' ? 1 - this.aimW : 1;
      N['arm' + n].g.quaternion.multiply(T2.setFromEuler(E1.set(jolt * 0.55 * arm, 0, -jolt * 0.35 * k * arm)));
      N['fore' + n].g.quaternion.multiply(T2.setFromAxisAngle(X, -jolt * 0.8 * arm));
      N['wing' + n].g.quaternion.multiply(T2.setFromEuler(E1.set(0, 0, jolt * 0.5 * k)));
      N['tip' + n].g.quaternion.multiply(T2.setFromEuler(E1.set(0, 0, jolt * 0.9 * k)));
    }
  }

  effects(dt, st) {
    tune(this.skin);
    hurt(this.skin, st.damage || 0);
    // los cañones se ponen al rojo al disparar seguido y se enfrían despacio
    const heat = this.skin.userData.u.uHeat.value;
    heat.x = clamp(heat.x + (Math.max(0, st.recoil || 0) * 2 - 0.42) * dt);
    heat.y = clamp(heat.y + ((st.cannonKick || 0) * 2.4 - 0.4) * dt);
    const th = st.thrust || 0;
    const od = st.overdrive ? 1.5 : 1;
    // al salir disparado la llama se alarga de golpe y luego se asienta
    this.surge = st.surge > 0 ? 1 : Math.max(0, (this.surge || 0) - dt * 4.5);
    const t = this.w[TI];
    this.flames.forEach((f, i) => {
      const w = f.userData.w * (0.85 + th * 0.45) * (1 + this.surge * 0.35);
      const l =
        (i === 4 ? this.w[I] + 0.25 + (st.boost ? 0.5 : 0) : i < 2 ? 1 : 0.8) *
        (0.5 + th * 5.4) *
        (1 + (st.boost ? 0.7 : 0) + this.surge * 0.7) *
        od *
        (0.88 + Math.random() * 0.24);
      f.scale.set(w, w, Math.max(0.02, l));
      f.material.uniforms.t.value = this.time;
      f.material.uniforms.p.value = clamp(th);
      f.visible = th > 0.02 && !(i > 1 && t > 0.5);
    });
    this.blade.visible = this.meleeW > 0.25 && t > 0.5;
    this.guard.visible = this.guardW > 0.3 && t > 0.5;
    this.guard.position.set(-1, 0.6, -4.6);
    this.guard.rotation.z = this.time;
    this.guard.scale.setScalar(this.guardW);
  }

  // mezcla entre dos anclajes: una pieza cambia de soporte sin desaparecer
  attach(o, pa, a, pb, b, w) {
    const M =
      this.mx ||
      (this.mx = [
        new THREE.Matrix4(),
        new THREE.Matrix4(),
        v3(),
        v3(),
        new THREE.Quaternion(),
        new THREE.Quaternion(),
        v3(),
      ]);
    const [A, B, p1, p2, q1, q2, s] = M;
    const mk = (m, par, d) =>
      m
        .compose(
          p1.set(d[0], d[1], d[2]),
          q1.setFromEuler(E1.set(d[3] * DEG, d[4] * DEG, d[5] * DEG)),
          s.set(1, 1, 1),
        )
        .premultiply(par.matrixWorld);
    mk(A, pa, a);
    mk(B, pb, b);
    A.decompose(p1, q1, s);
    B.decompose(p2, q2, s);
    p1.lerp(p2, w);
    q1.slerp(q2, w);
    A.compose(p1, q1, s.set(1, 1, 1));
    B.copy(this.root.matrixWorld).invert().multiply(A);
    B.decompose(o.position, o.quaternion, s);
    o.updateWorldMatrix(false, true);
  }

  dispose() {
    this.skeleton.dispose();
    this.skin.dispose();
    this.flames.forEach((f) => f.material.dispose());
    this.guard.geometry.dispose();
    this.guard.material.dispose();
    this.links.material.dispose();
    this.links.dispose();
    this.blade.traverse((o) => o.geometry?.dispose());
    this.root.removeFromParent();
  }
}
