// GRÁFICOS: render cómic (sombreado por bandas + tinta), modelado por secciones, partículas y proyectiles con pool.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { save, rand, clamp, lerp } from './core.js';
import { Blast, calm, detail } from './blast.js';
import { LOOK, solid } from './look.js';

export const FOG = new THREE.Color(0x24486a);
// bandas de anime con el borde difuminado: la luz modela el volumen sin perder el dibujo
const BANDS = [62, 138, 226, 255];
const ramp = new THREE.DataTexture(
  new Uint8Array(
    Array.from({ length: 64 }, (_, i) => {
      const x = (i / 64) * 4,
        n = Math.min(3, Math.floor(x)),
        k = clamp((x - n - 0.45) / 0.55),
        v = lerp(BANDS[n], BANDS[Math.min(3, n + 1)], k * k * (3 - 2 * k));
      return [v, v, v, 255];
    }).flat(),
  ),
  64,
  1,
);
ramp.minFilter = ramp.magFilter = THREE.LinearFilter;
ramp.needsUpdate = true;
// luz del escenario que comparten humo y polvo: dirección, color al sol, color en sombra y color del polvo del suelo
export const AIR = {
  sun: new THREE.Vector3(-0.44, 0.73, -0.53),
  warm: new THREE.Color(1.25, 1.05, 0.82),
  shade: new THREE.Color(0.42, 0.42, 0.55),
  dust: [0.66, 0.5, 0.37],
  floor: 0, // altura del suelo; sobre las nubes no hay
};
export const toon = (o = {}) => (LOOK.real ? solid(o) : new THREE.MeshToonMaterial({ gradientMap: ramp, vertexColors: true, ...o }));
export const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
export const lineMat = new THREE.LineBasicMaterial({ color: 0x0a0d18, transparent: true, opacity: 0.75 });
export const inkMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  uniforms: { fogC: { value: FOG }, k: { value: 0.0021 } },
  vertexShader: `uniform float k; varying float d;
  void main(){ vec4 p=vec4(position,1.); vec3 n=normal;
  #ifdef USE_INSTANCING
  p=instanceMatrix*p; n=mat3(instanceMatrix)*n;
  #endif
  vec4 m=modelViewMatrix*p; d=-m.z; m.xyz+=normalMatrix*n/max(length(normalMatrix*n),1e-4)*clamp(d*k,.015,.45); gl_Position=projectionMatrix*m; }`,
  fragmentShader: `uniform vec3 fogC; varying float d; void main(){ gl_FragColor=vec4(mix(vec3(.012,.016,.035),fogC,smoothstep(250.,1000.,d)*.8),1.); }`,
});

// ---------- constructor de piezas ----------
const M = new THREE.Matrix4(),
  E = new THREE.Euler(),
  Q = new THREE.Quaternion(),
  V = new THREE.Vector3(),
  S = new THREE.Vector3(),
  C = new THREE.Color();
export class Builder {
  solid = [];
  glow = [];
  add(g, color, o = {}) {
    if (g.index) g = g.toNonIndexed();
    for (const n of Object.keys(g.attributes)) if (n !== 'position') g.deleteAttribute(n);
    if (o.axis === 'y') g.rotateX(-Math.PI / 2);
    if (o.axis === 'x') g.rotateY(Math.PI / 2);
    const [x, y, z] = o.p || [0, 0, 0],
      r = o.r || [0, 0, 0],
      s = o.s || [1, 1, 1];
    M.compose(V.set(x, y, z), Q.setFromEuler(E.set(r[0], r[1], r[2])), S.set(...s));
    g.applyMatrix4(M);
    if (s[0] * s[1] * s[2] < 0) {
      const q = g.attributes.position.array;
      for (let i = 0; i < q.length; i += 9)
        for (let k = 0; k < 3; k++) [q[i + 3 + k], q[i + 6 + k]] = [q[i + 6 + k], q[i + 3 + k]];
    }
    g.computeVertexNormals();
    C.set(color);
    if (o.glow) C.multiplyScalar(o.glow);
    const n = g.attributes.position.count,
      a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      a[i * 3] = C.r;
      a[i * 3 + 1] = C.g;
      a[i * 3 + 2] = C.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    (o.glow ? this.glow : this.solid).push(g);
    return this;
  }
  // sólido por secciones octogonales [z, ancho, alto, x, y]. Con axis:'y', z pasa a altura e y a "hacia delante".
  loft(st, color, o = {}) {
    if (st[0][0] > st[st.length - 1][0]) st = [...st].reverse();
    const k = o.c ?? 0.26,
      P = [],
      ring = ([z, w, h, x = 0, y = 0]) => {
        const a = w / 2,
          b = h / 2,
          c = Math.min(w, h) * k;
        return [
          [a - c, -b],
          [a, -b + c],
          [a, b - c],
          [a - c, b],
          [-a + c, b],
          [-a, b - c],
          [-a, -b + c],
          [-a + c, -b],
        ].map(([u, v]) => [u + x, v + y, z]);
      };
    const R = st.map(ring),
      t = (a, b, c) => P.push(...a, ...b, ...c);
    for (let i = 0; i < R.length - 1; i++)
      for (let j = 0; j < 8; j++) {
        const n = (j + 1) % 8,
          a = R[i][j],
          b = R[i][n],
          c = R[i + 1][n],
          d = R[i + 1][j];
        t(a, b, c);
        t(a, c, d);
      }
    const f = R[0],
      l = R[R.length - 1];
    for (let j = 1; j < 7; j++) {
      t(f[0], f[j + 1], f[j]);
      t(l[0], l[j], l[j + 1]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    return this.add(g, color, o);
  }
  // placa a partir de un contorno en el plano XZ
  plate(pts, th, color, o = {}) {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], -p[1]))), {
      depth: th * 0.5,
      bevelEnabled: true,
      bevelThickness: th * 0.25,
      bevelSize: th * 0.3,
      bevelSegments: 1,
    });
    g.translate(0, 0, -th * 0.25);
    g.rotateX(-Math.PI / 2);
    return this.add(g, color, o);
  }
  cyl(r0, r1, len, color, o = {}, seg = 12) {
    const g = new THREE.CylinderGeometry(r0, r1, len, seg);
    g.rotateX(Math.PI / 2);
    return this.add(g, color, o);
  }
  torus(r, t, color, o = {}, arc = Math.PI * 2, seg = 28) {
    return this.add(new THREE.TorusGeometry(r, t, 6, seg, arc), color, o);
  }
  ball(r, color, o = {}, d = 1) {
    return this.add(new THREE.IcosahedronGeometry(r, d), color, o);
  }
  geos() {
    const out = {};
    if (this.solid.length) {
      out.solid = mergeGeometries(this.solid);
      const p = out.solid.clone();
      p.deleteAttribute('normal');
      p.deleteAttribute('color');
      out.ink = mergeVertices(p, 0.01);
      out.ink.computeVertexNormals();
      out.edges = new THREE.EdgesGeometry(out.solid, 26);
    }
    if (this.glow.length) out.glow = mergeGeometries(this.glow);
    return out;
  }
  build(mat = toon(), group = new THREE.Group()) {
    return assemble(this.geos(), mat, group);
  }
}
export function assemble(g, mat, group = new THREE.Group()) {
  if (g.solid) {
    const m = new THREE.Mesh(g.solid, mat);
    m.castShadow = true;
    group.add(m);
    if (LOOK.real) m.receiveShadow = true;
    else group.add(new THREE.Mesh(g.ink, inkMat), new THREE.LineSegments(g.edges, lineMat));
  }
  if (g.glow) group.add(new THREE.Mesh(g.glow, glowMat));
  return group;
}

// ---------- partículas ----------
const MAXP = 2200;
export class Particles {
  constructor(scene) {
    this.n = 0;
    this.p = Array.from({ length: MAXP }, () => ({ life: 0 }));
    this.head = 0;
    const g = new THREE.InstancedBufferGeometry();
    const q = new THREE.PlaneGeometry(1, 1);
    g.index = q.index;
    g.setAttribute('position', q.attributes.position);
    const A = (n, s) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(MAXP * s), s);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(n, a);
      return a;
    };
    this.pos = A('ip', 4);
    this.col = A('ic', 4);
    this.dat = A('id', 4);
    g.instanceCount = 0;
    this.g = g;
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { sun: { value: AIR.sun }, warm: { value: AIR.warm }, shade: { value: AIR.shade }, fogC: { value: FOG }, far: { value: 900 } },
      vertexShader: `uniform vec3 sun; varying vec3 L; varying float z; attribute vec4 ip,ic,id; varying vec2 u; varying vec4 c; varying vec4 d; void main(){ u=position.xy*2.; c=ic; d=id; vec4 m=modelViewMatrix*vec4(ip.xyz,1.); z=-m.z;
        float a=id.y; vec3 l=mat3(viewMatrix)*sun; L=vec3(cos(a)*l.x-sin(a)*l.y,sin(a)*l.x+cos(a)*l.y,l.z); vec2 s=vec2(ip.w*id.z,ip.w); vec2 q=position.xy*s; m.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*q; gl_Position=projectionMatrix*m; }`,
      // tipos: 0 halo, 1 humo o fuego con volumen (el sol lo ilumina por un lado y se deshace en jirones), 2 onda, 3 chispa, 4 estrella de impacto
      fragmentShader: `uniform vec3 warm,shade,fogC; uniform float far; varying vec3 L; varying float z; varying vec2 u; varying vec4 c; varying vec4 d; float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
        float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        void main(){ float r=length(u),a; vec3 k=c.rgb;
        if(d.x<.5){ a=pow(max(0.,1.-r),2.)*c.a; gl_FragColor=vec4(k*a,0.); }
        else if(d.x<1.5){ vec2 q=u*2.1+d.w*17.; float g=n(q)*.62+n(q*2.3+4.)*.38, e=r+g*.62-.24+(1.-c.a)*.34; if(e>.84) discard;
          float hot=smoothstep(1.,1.7,max(k.r,max(k.g,k.b)));
          vec3 N=normalize(vec3(u*1.15+(g-.5)*.9,sqrt(max(.06,1.-r*r)))); float l=smoothstep(-.35,.85,dot(N,normalize(L))+(g-.5)*.5);
          vec3 s=k*mix(shade,warm,l), f=k*(1.3-smoothstep(.1,.72,e)*.95);
          k=mix(s,f,hot); k=mix(k,fogC,smoothstep(140.,far,z)*.75*(1.-hot));
          a=(1.-smoothstep(mix(.42,.68,hot),.84,e))*smoothstep(0.,.35,c.a)*mix(.88,1.,hot)*smoothstep(2.5,13.,z)*(1.-smoothstep(.8,1.,r)); gl_FragColor=vec4(k*a,a*mix(1.,.8,hot)); }
        else if(d.x<2.5){ a=smoothstep(.78,.92,r)*smoothstep(1.,.95,r)*c.a; gl_FragColor=vec4(k*a,0.); }
        else if(d.x>3.5){ float q=atan(u.y,u.x)*5.+d.w*40.,e=.3+.7*pow(abs(cos(q))*(.55+.45*cos(q*.4+d.w*9.)),3.); if(r>e*(.55+.45*c.a)) discard; gl_FragColor=vec4(k*(1.-r*.45),1.); }
        else { a=max(0.,1.-abs(u.y))*max(0.,1.-u.x*u.x)*c.a; gl_FragColor=vec4(k*a*1.4,0.); } }`,
    });
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    scene.add(this.mesh);
    this.blast = new Blast(scene, this);
  }
  add(kind, x, y, z, vx, vy, vz, size, grow, life, color, o = {}) {
    const p = this.p[this.head];
    this.head = (this.head + 1) % MAXP;
    Object.assign(p, {
      kind,
      x,
      y,
      z,
      vx,
      vy,
      vz,
      size,
      grow,
      life,
      max: life,
      r: color[0],
      g: color[1],
      b: color[2],
      r2: (o.to || color)[0],
      g2: (o.to || color)[1],
      b2: (o.to || color)[2],
      rot: o.rot ?? rand(6.28),
      drag: o.drag ?? 1.5,
      grav: o.grav ?? 0,
      seed: Math.random(),
      al: o.a ?? 1,
    });
  }
  update(dt, cam) {
    this.blast.update(dt);
    let n = 0;
    const P = this.pos.array,
      K = this.col.array,
      D = this.dat.array,
      r = cam.matrixWorld.elements;
    for (const p of this.p) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) continue;
      const k = Math.exp(-p.drag * dt);
      p.vx *= k;
      p.vy = p.vy * k - p.grav * dt;
      p.vz *= k;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.3 && p.grav) {
        p.y = 0.3;
        p.vy *= -0.35;
      }
      p.size += p.grow * dt;
      const t = 1 - p.life / p.max,
        i = n * 4;
      P[i] = p.x;
      P[i + 1] = p.y;
      P[i + 2] = p.z;
      P[i + 3] = Math.max(0.01, p.size);
      K[i] = p.r + (p.r2 - p.r) * t;
      K[i + 1] = p.g + (p.g2 - p.g) * t;
      K[i + 2] = p.b + (p.b2 - p.b) * t;
      K[i + 3] = (1 - t) * p.al;
      let rot = p.rot,
        st = 1;
      if (p.kind === 3) {
        const sx = p.vx * r[0] + p.vy * r[1] + p.vz * r[2],
          sy = p.vx * r[4] + p.vy * r[5] + p.vz * r[6];
        rot = Math.atan2(sy, sx);
        st = clamp(Math.hypot(sx, sy) * 0.12, 2, 14);
      }
      D[i] = p.kind;
      D[i + 1] = rot;
      D[i + 2] = st;
      D[i + 3] = p.seed;
      n++;
    }
    this.g.instanceCount = n;
    for (const a of [this.pos, this.col, this.dat]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, n * 4);
      a.needsUpdate = true;
    }
  }
  // recetas
  spark(v, n, color, sp = 40, size = 0.8) {
    for (let i = 0; i < n; i++)
      this.add(
        3,
        v.x,
        v.y,
        v.z,
        rand(-sp, sp),
        rand(-sp, sp),
        rand(-sp, sp),
        size * rand(0.4, 1),
        -0.6,
        rand(0.15, 0.45),
        color,
        { drag: 3, grav: 30 },
      );
  }
  flash(v, size, color, life = 0.12) {
    // con destellos reducidos la explosión se sigue viendo, pero sin fogonazo
    if (save.settings.calm) ((size *= 0.45), (color = color.map((c) => c * 0.35)));
    this.add(0, v.x, v.y, v.z, 0, 0, 0, size, size * 2, life, color);
  }
  ring(v, size, color, life = 0.5) {
    if (save.settings.calm) color = color.map((c) => c * 0.5);
    this.add(2, v.x, v.y, v.z, 0, 0, 0, size * 0.2, ((size * 2) / life) * 0.5, life, color);
  }
  // silueta de impacto dibujada: dura unos pocos fotogramas
  star(v, size, color, life = 0.13) {
    this.add(4, v.x, v.y, v.z, 0, 0, 0, size, size * 5, life, color);
  }
  explode(v, s = 1, hot = [2.6, 1.1, 0.25]) {
    this.lamps?.pulse(v, 0xffa050, 260 * s, 0.18 + s * 0.05, 45 + s * 25);
    this.blast.explode(v, s, hot);
  }
  // polvo del suelo: sale a ras, se abre y queda flotando
  dust(x, z, n = 6, s = 1, y = 0) {
    const c = AIR.dust;
    for (let i = 0; i < n; i++) {
      const a = rand(6.28),
        v = rand(5, 20) * s,
        k = rand(0.85, 1.1);
      this.add(
        1,
        x + Math.cos(a) * 2,
        y + 1,
        z + Math.sin(a) * 2,
        Math.cos(a) * v,
        rand(1, 5),
        Math.sin(a) * v,
        rand(1.4, 3) * s,
        4 * s,
        rand(0.6, 1.3),
        c.map((v) => v * k),
        { to: c.map((v) => v * 0.8), drag: 2.8 },
      );
    }
  }
  // anillo de polvo: el suelo sale despedido alrededor de un impacto o de un arranque. dir: hacia dónde vas; el polvo sale hacia atrás
  skirt(x, y, z, s = 1, dir = null) {
    const c = AIR.dust,
      n = Math.round(22 * detail());
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + rand(-0.12, 0.12),
        cx = Math.cos(a),
        cz = Math.sin(a),
        back = dir ? 0.45 + 0.55 * Math.max(0, -(cx * dir.x + cz * dir.z)) : 1,
        v = rand(34, 52) * s * back,
        k = rand(0.85, 1.12);
      this.add(1, x + cx * 3 * s, y + rand(0.8, 2), z + cz * 3 * s, cx * v, rand(1, 6) * s, cz * v, rand(1.8, 3.4) * s, rand(4, 7) * s, rand(0.9, 1.7), c.map((q) => q * k), {
        to: c.map((q) => q * 0.82),
        drag: 3.1,
      });
    }
  }
  // estela a ras de suelo: nubes grandes y lentas que marcan por dónde pasaste
  wake(x, y, z, v, s = 1) {
    const c = AIR.dust,
      k = rand(0.85, 1.1);
    this.add(1, x + rand(-2, 2) * s, y + rand(0.8, 2.4), z + rand(-2, 2) * s, v.x * 0.14 + rand(-9, 9) * s, rand(2, 7), v.z * 0.14 + rand(-9, 9) * s, rand(2.6, 4.4) * s, rand(5, 8.5) * s, rand(1.1, 2), c.map((q) => q * k), {
      to: c.map((q) => q * 0.82),
      drag: 1.7,
    });
  }
  clear() {
    this.blast.clear();
    for (const p of this.p) p.life = 0;
  }
}

// ---------- proyectiles ----------
const MAXB = 520,
  T0 = new THREE.Vector3(),
  Z = new THREE.Vector3(0, 0, 1);
export class Shots {
  constructor(scene) {
    this.list = Array.from({ length: MAXB }, () => ({
      on: false,
      pos: new THREE.Vector3(),
      prev: new THREE.Vector3(),
      vel: new THREE.Vector3(),
    }));
    this.free = [...this.list];
    const g = new THREE.OctahedronGeometry(0.5, 0);
    this.mesh = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ fog: false }), MAXB);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.setColorAt(0, C.set(1, 1, 1));
    scene.add(this.mesh);
    // resplandor alrededor de cada proyectil
    this.halo = new THREE.InstancedMesh(
      g,
      new THREE.MeshBasicMaterial({ fog: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
      MAXB,
    );
    this.halo.frustumCulled = false;
    this.halo.count = 0;
    this.halo.setColorAt(0, C.set(1, 1, 1));
    this.halo.renderOrder = 4;
    scene.add(this.halo);
    const b = new Builder()
        .loft(
          [
            [-1.3, 0.1, 0.1],
            [-0.7, 0.55, 0.55],
            [1, 0.55, 0.55],
            [1.3, 0.35, 0.35],
          ],
          0xd8dde6,
        )
        .loft(
          [
            [0.6, 1.5, 0.1],
            [1.2, 1.5, 0.1],
          ],
          0xd8dde6,
        ),
      s = b.geos().solid;
    this.mis = new THREE.InstancedMesh(s, toon(), 80);
    this.mis.frustumCulled = false;
    this.mis.count = 0;
    scene.add(this.mis);
  }
  fire(o) {
    const b = this.free.pop();
    if (!b) return null;
    b.on = true;
    b.pos.copy(o.pos);
    b.prev.copy(o.pos);
    b.vel.copy(o.vel);
    b.foe = !!o.foe;
    b.damage = o.damage;
    b.size = o.size || 1;
    b.color = o.color || 0xffffff;
    b.life = o.life || 2.4;
    b.splash = o.splash || 0;
    b.kind = o.kind || 'bolt';
    b.target = o.target || null;
    b.turn = o.turn || 0;
    b.speed = o.speed || o.vel.length();
    b.ignite = o.ignite || 0;
    b.lit = !b.ignite;
    if (o.dir) (b.dir ||= new THREE.Vector3()).copy(o.dir);
    b.age = 0;
    b.src = o.src;
    b.trail = 0;
    b.grav = o.grav || 0;
    b.mark = o.mark;
    b.ph = rand(6.28);
    return b;
  }
  kill(b) {
    if (!b.on) return;
    b.on = false;
    this.free.push(b);
  }
  clear(foeOnly) {
    for (const b of this.list) if (b.on && (!foeOnly || b.foe)) this.kill(b);
  }
  draw() {
    const glow = save.settings.calm ? 0.12 : 0.34;
    let n = 0,
      m = 0;
    for (const b of this.list) {
      if (!b.on) continue;
      T0.copy(b.vel).normalize();
      Q.setFromUnitVectors(Z, T0);
      if (b.kind === 'missile') {
        if (m < 80) {
          M.compose(b.pos, Q, S.setScalar(b.size));
          this.mis.setMatrixAt(m++, M);
        }
        continue;
      }
      const orb = b.kind === 'orb',
        s = b.size;
      M.compose(b.pos, Q, orb ? S.set(s * 2, s * 2, s * 2.8) : S.set(s * 0.55, s * 0.55, s * 9));
      this.mesh.setMatrixAt(n, M);
      this.mesh.setColorAt(n, C.set(b.color).multiplyScalar(orb ? 2.1 : 2.4));
      M.compose(b.pos, Q, orb ? S.set(s * 3.8, s * 3.8, s * 5) : S.set(s * 1.7, s * 1.7, s * 13));
      this.halo.setMatrixAt(n, M);
      this.halo.setColorAt(n++, C.set(b.color).multiplyScalar(glow));
    }
    this.mesh.count = this.halo.count = n;
    this.halo.instanceMatrix.needsUpdate = this.halo.instanceColor.needsUpdate = true;
    this.mis.count = m;
    this.mesh.instanceMatrix.needsUpdate = this.mis.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor.needsUpdate = true;
  }
}

// Lente: hombro suave en las luces fuertes, contraste, tono cálido y desenfoque radial al salir disparado.
const LENS = {
  uniforms: { tDiffuse: { value: null }, b: { value: 0 }, o: { value: new THREE.Vector2(0.5, 0.5) } },
  vertexShader:
    'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float b; uniform vec2 o; varying vec2 u;
  void main(){ vec3 c=texture2D(tDiffuse,u).rgb;
    // realce de bordes: recupera la nitidez que quitan el suavizado y el estirado a la pantalla. Se limita a los vecinos para no dejar halos
    { vec2 p=1./vec2(textureSize(tDiffuse,0)); vec3 n=texture2D(tDiffuse,u+vec2(0.,p.y)).rgb,s=texture2D(tDiffuse,u-vec2(0.,p.y)).rgb,e=texture2D(tDiffuse,u+vec2(p.x,0.)).rgb,w=texture2D(tDiffuse,u-vec2(p.x,0.)).rgb;
      c=clamp(c+(c-(n+s+e+w)*.25)*.55,min(c,min(min(n,s),min(e,w))),max(c,max(max(n,s),max(e,w)))); }
    #ifdef BLUR
    if(b>.004){ vec2 d=(u-o); float k=b*smoothstep(.2,.75,length(d)); if(k>.001){ float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453); for(int i=0;i<7;i++) c+=min(texture2D(tDiffuse,u-d*k*(float(i)+j)/7.).rgb,vec3(3.)); c/=8.; } }
    #endif
    #ifndef REAL
    float m=max(c.r,max(c.g,c.b)); if(m>.72){ float t=.72+.28*(1.-exp(-(m-.72)/.5)); c=mix(c*t/m,vec3(t),smoothstep(1.,3.6,m)*.75); }
    float l=dot(c,vec3(.25,.65,.1)); c=mix(vec3(l),c,1.06); c=mix(c,c*c*(3.-2.*c),.22); c*=mix(vec3(.95,.98,1.06),vec3(1.04,1.,.95),smoothstep(.05,.6,l));
    #endif
    vec2 q=u-.5; c*=1.-dot(q,q)*.34; gl_FragColor=vec4(max(c,0.),1.); }`,
};
// Imagen de televisor antiguo: grano, sangrado de color, líneas suaves y tono cálido.
const RETRO = {
  uniforms: { tDiffuse: { value: null }, t: { value: 0 }, h: { value: 720 } },
  vertexShader:
    'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float t,h; varying vec2 u; float r(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  void main(){ vec2 d=vec2(.0014,0.); vec3 c=texture2D(tDiffuse,u).rgb; float R=texture2D(tDiffuse,u+d).r,B=texture2D(tDiffuse,u-d).b; c=vec3(mix(c.r,R,.75),c.g,mix(c.b,B,.75));
  c=pow(c,vec3(.94,1.,1.07))*vec3(1.05,1.,.93)+vec3(.022,.012,.02); c+=(r(floor(u*vec2(h*1.2,h*.7))+fract(t)*61.)-.5)*.055; c*=.965+.035*sin(u.y*h*2.1); vec2 q=u-.5; c*=1.-dot(q,q)*.42; gl_FragColor=vec4(c,1.); }`,
};
// ---------- casquillos ----------
const MAXC = 110;
export class Casings {
  constructor(scene) {
    this.list = Array.from({ length: MAXC }, () => ({
      life: 0,
      p: new THREE.Vector3(),
      v: new THREE.Vector3(),
      r: new THREE.Euler(),
      w: new THREE.Vector3(),
      s: 1,
    }));
    this.head = 0;
    this.mesh = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.16, 0.18, 0.9, 7),
      LOOK.real ? new THREE.MeshStandardMaterial({ color: 0xe0a640, metalness: 0.8, roughness: 0.35 }) : new THREE.MeshToonMaterial({ color: 0xe0a640, emissive: 0x5a3208 }),
      MAXC,
    );
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    scene.add(this.mesh);
  }
  eject(p, v, s = 1) {
    const c = this.list[this.head];
    this.head = (this.head + 1) % MAXC;
    c.life = 2.4;
    c.s = s;
    c.p.copy(p);
    c.v.copy(v);
    c.r.set(rand(6), rand(6), rand(6));
    c.w.set(rand(-16, 16), rand(-16, 16), rand(-16, 16));
  }
  update(dt) {
    let n = 0;
    for (const c of this.list) {
      if (c.life <= 0) continue;
      c.life -= dt;
      c.v.y -= 46 * dt;
      c.p.addScaledVector(c.v, dt);
      if (c.p.y < 0.2 && c.v.y < 0) {
        c.p.y = 0.2;
        c.v.set(c.v.x * 0.55, c.v.y * -0.42, c.v.z * 0.55);
        c.w.multiplyScalar(0.55);
      }
      c.r.x += c.w.x * dt;
      c.r.y += c.w.y * dt;
      c.r.z += c.w.z * dt;
      M.compose(c.p, Q.setFromEuler(c.r), S.setScalar(c.s * Math.min(1, c.life * 3)));
      this.mesh.setMatrixAt(n++, M);
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ---------- render ----------
export class View {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.r.toneMapping = THREE.NoToneMapping;
    this.cam = new THREE.PerspectiveCamera(64, 1, 0.3, 2600);
    this.scene = null;
    this.focus = new THREE.Vector2(0.5, 0.5); // centro nítido del desenfoque, en pantalla
    this.blur = 0; // desenfoque radial, lo mueve la cámara del jugador
    this.quality();
    addEventListener('resize', () => this.size());
  }
  quality() {
    const q = save.settings.quality;
    this.q = {
      baja: { px: 0.8, mp: 1.1, sh: 0, bloom: false, ms: 2 },
      media: { px: 1, mp: 2.2, sh: 1024, bloom: true, ms: 2 },
      alta: { px: 1.5, mp: 3.3, sh: 2048, bloom: true, ms: 4, blur: true },
    }[q];
    this.scale = 1;
    this.r.shadowMap.enabled = !!this.q.sh;
    this.r.shadowMap.type = THREE.PCFShadowMap;
    this.comp?.dispose();
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: this.q.ms });
    this.comp = new EffectComposer(this.r, rt);
    this.pass = new RenderPass(this.scene, this.cam);
    this.comp.addPass(this.pass);
    this.bloom = this.q.bloom ? new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.45, 1) : null; // la fuerza la fija tone()
    if (this.bloom) {
      // el resplandor es borroso de por sí: calcularlo a media resolución no se nota y ahorra relleno
      const size = this.bloom.setSize;
      this.bloom.setSize = (w, h) => size.call(this.bloom, w / 2, h / 2);
      this.comp.addPass(this.bloom);
    }
    this.lens = null;
    if (this.q.bloom) {
      this.lens = new ShaderPass(LENS);
      if (this.q.blur) this.lens.material.defines.BLUR = '';
      this.comp.addPass(this.lens);
    }
    this.comp.addPass(new OutputPass());
    this.tone();
    this.retro = null;
    if (save.settings.tv) this.comp.addPass((this.retro = new ShaderPass(RETRO)));
    this.size();
  }
  size() {
    const w = innerWidth || 1280,
      h = innerHeight || 720;
    // en un teléfono caben tres píxeles reales por cada uno del navegador: se dibujan tantos como permita la calidad (mp, en millones)
    const dpr = devicePixelRatio || 1,
      low = Math.min(dpr, 1.5) * (this.q.px === 1.5 ? 1 : this.q.px),
      full = dpr > 1.5 ? Math.max(low, Math.min(dpr, Math.sqrt((this.q.mp * 1e6) / (w * h)))) : low;
    this.floor = Math.min(low / full, 0.8);
    this.r.setPixelRatio(full * Math.max(this.scale, this.floor));
    this.r.setSize(w, h, false);
    this.comp.setPixelRatio(this.r.getPixelRatio());
    this.comp.setSize(w, h);
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
  }
  // Nitidez automática: si el equipo no llega a 50 cuadros por segundo, baja la resolución lo que haga falta, hasta el mínimo de la calidad.
  // Cuenta el cuadro central de cada tanda, para que un tirón suelto no la baje. Solo baja: se vuelve a probar al empezar otra misión
  pace(dt) {
    if (dt > 0.25) return;
    const f = (this.times ||= []);
    if (f.push(dt) < 75) return;
    const mid = f.sort((a, b) => a - b)[37];
    f.length = 0;
    if (mid < 1 / 50 || this.scale <= this.floor) return;
    this.scale = Math.max(this.floor, this.scale * Math.min(0.9, Math.max(0.6, Math.sqrt(1 / 56 / mid))));
    this.size();
  }
  fresh() {
    this.times = [];
    if (this.scale === 1) return;
    this.scale = 1;
    this.size();
  }
  use(scene) {
    this.blur = 0;
    this.scene = scene;
    this.pass.scene = scene;
    this.tone();
  }
  // un escenario realista trabaja con luces sin límite y las comprime como una cámara
  tone() {
    const real = !!this.scene?.userData.real;
    this.r.toneMapping = real ? THREE.NeutralToneMapping : THREE.NoToneMapping;
    this.r.toneMappingExposure = real ? 0.95 : 1;
    // las luces realistas ya brillan más: con el mismo resplandor, un destello tapaba la imagen
    if (this.bloom) this.bloom.strength = (save.settings.calm ? 0.2 : 0.5) * (real ? 0.5 : 1);
    const m = this.lens?.material;
    if (!m || 'REAL' in m.defines === real) return;
    if (real) m.defines.REAL = '';
    else delete m.defines.REAL;
    m.needsUpdate = true;
  }
  render() {
    if (!this.scene) return;
    if (this.lens) {
      this.lens.uniforms.b.value = calm() ? 0 : this.blur;
      this.lens.uniforms.o.value.copy(this.focus);
    }
    if (this.retro) {
      this.retro.uniforms.t.value = save.settings.calm ? 0 : (performance.now() * 0.001) % 100;
      this.retro.uniforms.h.value = innerHeight;
    }
    this.comp.render();
    this.blur *= 0.8; // si nadie lo renueva (escenas, menús), se apaga solo
  }
}
