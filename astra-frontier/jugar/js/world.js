// ESCENARIO: colonia minera Kessandra. Edificios instanciados, colisiones AABB, reactores y estructuras destructibles.
import * as THREE from 'three';
import { AIR, Builder, FOG, toon, glowMat, inkMat, assemble } from './gfx.js';
import { rand, clamp, pick, save } from './core.js';
import { play } from './audio.js';
import { OBJECTIVE } from './data.js';
import { LOOK, ground, mountains, skylight, solid } from './look.js';
const M = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  P = new THREE.Vector3(),
  S = new THREE.Vector3(),
  UP = new THREE.Vector3(0, 1, 0);
export const ARENA = 520,
  CEIL = 230;

const HAZE = 0xd9a883; // polvo en suspensión al atardecer
const SUN = new THREE.Vector3(0.58, 0.46, -0.67).normalize();

export function sky(scene) {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(2200, 32, 20),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      defines: { OCT: { baja: 2, media: 3, alta: 4 }[save.settings.quality] ?? 3 },
      uniforms: { t: { value: 0 }, sun: { value: SUN }, haze: { value: FOG } },
      vertexShader:
        'varying vec3 v; void main(){ v=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      // tarde en Kessandra: sol bajo, polvo en el horizonte, nubes con volumen y el planeta velado por el aire
      fragmentShader: `varying vec3 v; uniform float t; uniform vec3 sun,haze; float h2(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*4375.85);}
    float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
    float fb(vec2 p){ float a=0.,w=.52; for(int i=0;i<OCT;i++){ a+=n(p)*w; p=p*2.07+3.1; w*=.5; } return a; }
    void main(){ vec3 d=normalize(v); float y=max(d.y,0.), s=max(0.,dot(d,sun));
      vec3 c=mix(haze,vec3(.36,.52,.66),smoothstep(0.,.3,y)); c=mix(c,vec3(.07,.2,.42),smoothstep(.2,.95,y));
      vec3 pc=normalize(vec3(-.45,.34,-.86)); float a=dot(d,pc); vec3 r=normalize(cross(pc,vec3(.25,1.,0.))),u=cross(r,pc); vec2 q=vec2(dot(d,r),dot(d,u))/.27; float R=length(q);
      vec2 e=vec2(q.x,q.y*4.6+q.x*.25); float er=length(e), ring=smoothstep(1.33,1.37,er)*(1.-smoothstep(2.21,2.25,er))*(.5+.5*smoothstep(.35,.5,fract(er*4.5)))*step(0.,a);
      float veil=mix(.34,.72,smoothstep(.02,.45,y));
      if(R<1.02&&a>0.){ float b=q.y*5.+n(q*3.)*1.2, l=clamp(dot(vec3(q,sqrt(max(0.,1.-R*R))),normalize(vec3(.75,.45,.5))),0.,1.); vec3 pl=mix(vec3(.86,.5,.32),vec3(.96,.74,.5),smoothstep(.3,.7,fract(b*.5))); pl=mix(pl,vec3(.66,.3,.24),smoothstep(.76,.84,fract(b*.31)));
        c=mix(c,pl*(.3+.85*smoothstep(.0,.75,l)),veil*(1.-smoothstep(.985,1.015,R))); }
      if(R>1.||q.y<0.) c=mix(c,vec3(.98,.82,.64),ring*.5*veil/.72);
      c+=vec3(1.,.62,.3)*pow(s,7.)*.34+vec3(1.,.8,.55)*pow(s,60.)*.5; c=mix(c,vec3(3.4,2.9,2.1),smoothstep(.9992,.9996,s));
      if(d.y>.015){ vec2 p=d.xz/(d.y+.16)*1.15+vec2(t*.006,t*.003); float k=fb(p), m=smoothstep(.5,.72,k)*smoothstep(.015,.16,y);
        float lit=clamp((k-fb(p+normalize(sun.xz)*.16))*3.2+.55,0.,1.); vec3 cl=mix(vec3(.46,.44,.52),vec3(1.12,.98,.84),lit); cl+=vec3(.9,.5,.22)*pow(s,10.)*(1.-m)*.9;
        c=mix(c,mix(haze,cl,smoothstep(.02,.24,y)),m*.88); }
      gl_FragColor=vec4(c,1.); }`,
    }),
  );
  m.renderOrder = -10;
  m.frustumCulled = false;
  scene.add(m);
  return m;
}
export function lights(scene, shadow) {
  // con aspecto realista, el cielo ya ilumina por su cuenta
  const real = LOOK.real;
  scene.add(new THREE.HemisphereLight(0xa9c6ea, 0x8a5f48, real ? 0.12 : 1.15));
  const sun = new THREE.DirectionalLight(real ? 0xffc48a : 0xffd3a0, real ? 5.2 : 3.1);
  sun.position.copy(SUN).multiplyScalar(230);
  if (shadow) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(shadow, shadow);
    const c = sun.shadow.camera;
    c.left = c.bottom = -130;
    c.right = c.top = 130;
    c.near = 10;
    c.far = 480;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = real ? 0.3 : 0.6;
  }
  const rim = new THREE.DirectionalLight(0x86b8f0, real ? 0.25 : 0.75);
  rim.position.set(-80, 50, 120);
  scene.add(sun, sun.target, rim);
  return sun;
}
function groundTexture(glow) {
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const g = c.getContext('2d'),
    R = (a, x, y, w, h) => {
      g.fillStyle = a;
      g.fillRect(x, y, w, h);
    };
  if (glow) {
    R('#000', 0, 0, 1024, 1024);
    g.fillStyle = '#1d8fb0';
    for (let i = 0; i < 1024; i += 64) {
      g.fillRect(i + 12, 92, 40, 4);
      g.fillRect(92, i + 12, 4, 40);
    }
    g.fillStyle = '#ff7a2e';
    for (let i = 0; i < 8; i++) g.fillRect(200 + i * 100, 200, 18, 6);
  } else {
    R('#4c6175', 0, 0, 1024, 1024);
    for (let y = 128; y < 1024; y += 128)
      for (let x = 128; x < 1024; x += 128) {
        const v = (78 + Math.random() * 22) | 0;
        R(`rgb(${v},${v + 20},${v + 38})`, x + 3, y + 3, 122, 122);
        if (Math.random() < 0.3) {
          g.fillStyle = 'rgba(14,24,40,.35)';
          for (let k = 0; k < 5; k++) g.fillRect(x + 20, y + 24 + k * 17, 84, 7);
        } else if (Math.random() < 0.25) {
          g.strokeStyle = 'rgba(14,24,40,.4)';
          g.lineWidth = 5;
          g.strokeRect(x + 26, y + 26, 76, 76);
        }
      }
    R('#33465a', 0, 0, 1024, 100);
    R('#33465a', 0, 0, 100, 1024);
    g.fillStyle = '#e9b04a';
    for (let i = 128; i < 1024; i += 96) {
      g.fillRect(i, 48, 48, 4);
      g.fillRect(48, i, 4, 48);
    }
    g.fillStyle = 'rgba(12,20,34,.55)';
    for (let i = 0; i < 1024; i += 128) {
      g.fillRect(i, 100, 3, 924);
      g.fillRect(100, i, 924, 3);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(22, 22);
  t.anisotropy = 8;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// piezas de azotea, cornisas y bajantes que solo lleva el aspecto realista. rows: [x, y, z, ancho, alto, fondo]
const gear = (b, rows, color = 0x5b646c) => {
  if (LOOK.real) for (const [x, y, z, w, h, d] of rows) b.loft([[y, w, d], [y + h, w, d]], color, { axis: 'y', c: 0.06, p: [x, 0, -z] });
};
// tirantes cruzados de una torre de celosía
const brace = (b, r, y0, y1, step, color) => {
  if (!LOOK.real) return;
  const l = Math.hypot(r * 2, step),
    a = Math.atan2(step, r * 2);
  for (let y = y0, k = 1; y + step <= y1; y += step, k = -k)
    for (const s of [1, -1]) {
      b.loft([[-l / 2, 0.45, 0.45], [l / 2, 0.45, 0.45]], color, { axis: 'x', p: [0, y + step / 2, s * r], r: [0, 0, a * k * s] });
      b.loft([[-l / 2, 0.45, 0.45], [l / 2, 0.45, 0.45]], color, { p: [s * r, y + step / 2, 0], r: [a * k * s, 0, 0] });
    }
};

const win = (b, w, d, y0, y1, col = 0x7fe9ff) => {
  for (let y = y0; y < y1; y += 4.2)
    for (const s of [1, -1]) {
      const L = rand(0.35, 0.8);
      // las ventanas realistas van en el material; el azar se gasta igual para que la colonia sea la misma
      if (LOOK.real) {
        for (let i = 0; i < 3; i++) Math.random();
        continue;
      }
      b.loft(
        [
          [y, w * L, 0.3],
          [y + 1.1, w * L, 0.3],
        ],
        Math.random() < 0.25 ? 0xffb35c : col,
        { p: [rand(-0.1, 0.1) * w, 0, s * (d / 2 + 0.02)], axis: 'y', glow: 1.05 },
      );
      b.loft(
        [
          [y, 0.3, d * L],
          [y + 1.1, 0.3, d * L],
        ],
        Math.random() < 0.25 ? 0xffb35c : col,
        { p: [s * (w / 2 + 0.02), 0, 0], axis: 'y', glow: 1.05 },
      );
    }
};
const KIND = {
  torre: {
    look: { win: [6, 43], metalness: 0.3 },
    w: 20,
    d: 20,
    h: 58,
    b: (b) => {
      b.loft(
        [
          [0, 20, 20],
          [46, 20, 20],
          [50, 15, 15],
          [58, 13, 13],
        ],
        0x6f88a3,
        { axis: 'y', c: 0.16 },
      )
        .loft(
          [
            [0, 22, 22],
            [4, 22, 22],
          ],
          0x33475f,
          { axis: 'y', c: 0.16 },
        )
        .loft(
          [
            [44, 21, 6],
            [48, 21, 6],
          ],
          0xff7a2e,
          { axis: 'y' },
        )
        .loft(
          [
            [58, 1, 1],
            [72, 0.3, 0.3],
          ],
          0x33475f,
          { axis: 'y' },
        )
        .ball(0.8, 0xff5040, { p: [0, 72, 0], glow: 2 });
      gear(b, [[-3, 58, 2, 3, 3, 4], [3, 58, -3, 4, 2, 3], [0, 14, 0, 20.8, 0.7, 20.8], [0, 29.5, 0, 20.8, 0.7, 20.8]]);
      gear(b, [[10.4, 0, 4, 1.2, 46, 1.2], [-10.4, 0, -5, 1.2, 46, 1.2]], 0x3a4148);
      win(b, 20, 20, 8, 42);
    },
  },
  bloque: {
    look: { win: [3, 15] },
    w: 34,
    d: 24,
    h: 22,
    b: (b) => {
      b.loft(
        [
          [0, 34, 24],
          [22, 34, 24],
        ],
        0x8b99a8,
        { axis: 'y', c: 0.1 },
      )
        .loft(
          [
            [22, 18, 12],
            [26, 16, 10],
          ],
          0x47607a,
          { axis: 'y' },
        )
        .loft(
          [
            [16, 34.6, 24.6],
            [18, 34.6, 24.6],
          ],
          0x0d6a7c,
          { axis: 'y', c: 0.1 },
        )
        .loft(
          [
            [22, 4, 4],
            [30, 4, 4],
          ],
          0x33475f,
          { axis: 'y', p: [11, 0, 6] },
        );
      gear(b, [[-11, 22, 6, 5, 3, 4], [-11, 22, -5, 4, 2, 6], [6, 22, -8, 7, 1.6, 3], [0, 21.6, 0, 34.8, 0.9, 24.8]]);
      gear(b, [[-17.3, 0, 6, 1.2, 22, 1.2], [17.3, 0, -6, 1.2, 22, 1.2]], 0x3a4148);
      win(b, 34, 24, 4, 14, 0xffc46b);
    },
  },
  silo: {
    look: { seam: 0.7 },
    w: 26,
    d: 26,
    h: 34,
    b: (b) => {
      for (const [x, z] of [
        [-6.5, -6.5],
        [6.5, -6.5],
        [-6.5, 6.5],
        [6.5, 6.5],
      ]) {
        b.cyl(5.6, 5.6, 28, x * z > 0 ? 0xc9d2da : 0xa9b7c4, { p: [x, 14, z], axis: 'y' }, 14);
        b.cyl(5.6, 1.5, 5, 0x4e6680, { p: [x, 30.5, z], r: [0, 0, 0], axis: 'y', s: [1, -1, 1] }, 14);
        b.cyl(5.8, 5.8, 1.6, 0xff7a2e, { p: [x, 20, z], axis: 'y' }, 14);
      }
      b.loft(
        [
          [0, 26, 26],
          [2.5, 26, 26],
        ],
        0x33475f,
        { axis: 'y' },
      )
        .loft(
          [
            [25, 16, 2],
            [27, 16, 2],
          ],
          0x33475f,
          { axis: 'y' },
        )
        .ball(0.9, 0xff5040, { p: [0, 34, 0], glow: 2 });
    },
  },
  refineria: {
    look: { win: [2, 8] },
    w: 38,
    d: 30,
    h: 26,
    b: (b) => {
      b.loft(
        [
          [0, 38, 30],
          [9, 38, 30],
        ],
        0x5b7088,
        { axis: 'y', c: 0.08 },
      );
      for (let i = 0; i < 3; i++) b.cyl(4.6, 4.6, 30, 0xb7c3cd, { p: [-11 + i * 11, 14, 0] }, 14);
      for (let i = 0; i < 3; i++)
        b.cyl(1.1, 1.4, 26, 0x35495f, { p: [-15 + i * 8, 20, 11], axis: 'y' }, 8).cyl(
          1.5,
          1.5,
          0.8,
          0xff8a3c,
          { p: [-15 + i * 8, 33.3, 11], axis: 'y', glow: 1.7 },
          8,
        );
      b.loft(
        [
          [9, 39, 3],
          [11, 39, 3],
        ],
        0xff7a2e,
        { axis: 'y', p: [0, 0, -13] },
      );
      win(b, 38, 30, 3, 6);
    },
  },
  grua: {
    look: { seam: 0, metalness: 0.4 },
    w: 12,
    d: 12,
    h: 62,
    b: (b) => {
      for (const [x, z] of [
        [-4, -4],
        [4, -4],
        [-4, 4],
        [4, 4],
      ])
        b.loft(
          [
            [0, 1.3, 1.3],
            [56, 1.3, 1.3],
          ],
          0xf0a22e,
          { axis: 'y', p: [x, 0, z] },
        );
      for (let y = 6; y < 56; y += 10)
        b.loft(
          [
            [y, 9.5, 9.5],
            [y + 1, 9.5, 9.5],
          ],
          0x33475f,
          { axis: 'y' },
        );
      b.loft(
        [
          [-44, 2.4, 2.6],
          [17.6, 3.4, 4],
        ],
        0xf0a22e,
        { p: [0, 58, 0] },
      )
        .loft(
          [
            [10, 7, 7],
            [18, 7, 7],
          ],
          0x33475f,
          { p: [0, 57, 0] },
        )
        .loft(
          [
            [54, 7, 7],
            [61, 6, 6],
          ],
          0x47607a,
          { axis: 'y' },
        )
        .ball(0.8, 0xff5040, { p: [0, 58, -44], glow: 2 });
      brace(b, 4, 7, 56, 10, 0xc9872a);
    },
  },
  antena: {
    look: { seam: 0.5 },
    w: 14,
    d: 14,
    h: 30,
    b: (b) => {
      b.loft(
        [
          [0, 14, 14],
          [8, 10, 10],
        ],
        0x47607a,
        { axis: 'y' },
      )
        .cyl(1.4, 1.8, 14, 0x9fb0bf, { p: [0, 14, 0], axis: 'y' })
        .cyl(11, 2, 4, 0xd5dde3, { p: [0, 25, -2], r: [0.75, 0, 0], s: [1, 1, -1] }, 16)
        .loft(
          [
            [-8, 0.5, 0.5],
            [0, 0.8, 0.8],
          ],
          0x33475f,
          { p: [0, 25, -2], r: [0.75, 0, 0] },
        )
        .ball(0.9, 0x4fe8ff, { p: [0, 30.5, -8], glow: 2 });
    },
  },
};

export class World {
  static real = true; // aspecto realista; los escenarios que aún no lo tienen lo apagan
  constructor(scene, game) {
    this.scene = scene;
    this.game = game;
    this.boxes = [];
    this.reactors = [];
    this.gravity = 1; // respecto a la de Kessandra
    this.build();
  }
  // medidas y contenido del escenario; cada mundo redefine esta parte
  build() {
    const { scene, game } = this;
    this.arena = ARENA;
    this.ceil = CEIL;
    this.base = 0; // altura del suelo
    this.start = new THREE.Vector3(0, 60, 230);
    FOG.set(HAZE);
    AIR.sun.copy(SUN);
    AIR.warm.setRGB(1.25, 1.02, 0.78);
    AIR.shade.setRGB(0.56, 0.47, 0.47);
    AIR.floor = 0;
    AIR.dust = [0.92, 0.68, 0.48];
    this.sky = sky(scene);
    scene.fog = new THREE.Fog(FOG, 110, 1250);
    this.sun = lights(scene, game.view.q.sh);
    scene.environment = skylight('kessandra', game.view.r, this.sky, 0x8a5230);
    scene.environmentIntensity = 0.75;
    const gm = ground({ map: groundTexture(false), emissiveMap: groundTexture(true) }, [
        [0.33, 0.17, 0.095],
        [0.55, 0.32, 0.185],
      ]),
      gr = new THREE.Mesh(new THREE.PlaneGeometry(2600, 2600), gm);
    gr.rotation.x = -Math.PI / 2;
    gr.receiveShadow = true;
    scene.add(gr);
    scene.add(mountains({ low: [0.19, 0.085, 0.05], high: [0.42, 0.22, 0.13], top: [0.5, 0.28, 0.16] }));
    this.city();
    this.makeReactors();
    this.rubble();
    this.cargo();
  }
  // piedras sueltas sin colisión: dan escala y sensación de velocidad a ras de suelo
  rubble() {
    // serie propia: el decorado no cambia el azar de la partida
    let s = 7;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const n = { baja: 100, media: 260, alta: 520 }[save.settings.quality] ?? 320;
    const g = new THREE.DodecahedronGeometry(1, 0);
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
    const m = new THREE.InstancedMesh(g, toon(), n),
      c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      let x, z;
      do {
        const a = rnd() * 6.283,
          r = 25 + Math.sqrt(rnd()) * 560;
        x = Math.cos(a) * r;
        z = Math.sin(a) * r;
      } while (this.inside(P.set(x, 1, z)));
      const k = 0.35 + rnd() ** 4 * 2.6;
      Q.setFromAxisAngle(S.set(rnd(), rnd() + 0.1, rnd()).normalize(), rnd() * 6);
      m.setMatrixAt(i, M.compose(P.set(x, k * 0.15, z), Q, S.set(k * (1 + rnd()), k * 0.8, k * (1 + rnd() * 0.6))));
      m.setColorAt(i, c.set(0xa8623f).lerp(new THREE.Color(0x6d5a55), rnd()));
    }
    m.castShadow = save.settings.quality === 'alta';
    m.frustumCulled = false;
    this.scene.add(m);
  }
  // contenedores y barreras junto a los muros: dan escala. Pegados a los edificios, fuera del paso de los robots
  cargo() {
    let s = 11;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647,
      n = { baja: 160, media: 320, alta: 520 }[save.settings.quality] ?? 320,
      g = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
      c = new THREE.Color(),
      paint = [0x7a3f22, 0x56606a, 0x3e4a4c, 0x8c8478, 0x9a6a2c, 0x34393f];
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(72).fill(1), 3));
    const m = new THREE.InstancedMesh(g, solid({ seam: 0 }), n),
      put = (x, y, z, w, h, d, a, k) => {
        Q.setFromAxisAngle(UP, a);
        m.setMatrixAt(i, M.compose(P.set(x, y, z), Q, S.set(w, h, d)));
        m.setColorAt(i++, c.set(k));
      };
    let i = 0;
    for (let turn = 0; i < n && turn < 40; turn++)
      for (const b of this.boxes) {
        if (b.reactor || i > n - 2) continue;
        const side = (rnd() * 4) | 0,
          u = (rnd() - 0.5) * 1.6,
          along = side % 2 ? b.hd : b.hw,
          out = (side % 2 ? b.hw : b.hd) + 2.2,
          f = side < 2 ? 1 : -1,
          x = b.x + (side % 2 ? f * out : u * along),
          z = b.z + (side % 2 ? u * along : f * out);
        if (this.boxes.some((o) => o !== b && Math.abs(o.x - x) < o.hw + 4 && Math.abs(o.z - z) < o.hd + 4)) continue;
        const a = side % 2 ? 0 : Math.PI / 2;
        put(x, 0, z, 2.5, 2.55, 6.2, a, paint[(rnd() * 6) | 0]);
        if (rnd() < 0.4) put(x, 2.56, z, 2.5, 2.55, 6.2, a, paint[(rnd() * 6) | 0]);
      }
    m.count = i;
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    this.scene.add(m);
  }
  // kinds: edificios del escenario; pickAt elige uno según la distancia al centro; keep: sitios que quedan libres
  city({
    kinds: KINDS = KIND,
    count = 78,
    tall = 'torre',
    keep = [
      [-120, -70],
      [130, -40],
      [10, 150],
    ],
    pickAt = (r) =>
      r > 300
        ? pick(['torre', 'torre', 'silo', 'bloque', 'grua'])
        : pick(['bloque', 'silo', 'refineria', 'torre', 'antena', 'grua']),
  } = {}) {
    const spots = [],
      kinds = Object.keys(KINDS),
      list = Object.fromEntries(kinds.map((k) => [k, []]));
    let guard = 0;
    while (spots.length < count && guard++ < 4000) {
      const x = rand(-470, 470),
        z = rand(-470, 470),
        r = Math.hypot(x, z);
      if (r > 480 || r < 62) continue;
      if (keep.some(([a, b]) => Math.hypot(x - a, z - b) < 62)) continue;
      const k = pickAt(r),
        t = KINDS[k],
        s = rand(0.85, k === tall ? 1.5 : 1.15),
        rad = Math.max(t.w, t.d) * s * 0.7;
      if (spots.some((o) => Math.hypot(o.x - x, o.z - z) < o.rad + rad + 13)) continue;
      spots.push({ x, z, rad });
      const rot = Math.random() < 0.5 ? 0 : Math.PI / 2;
      list[k].push({ x, z, s, rot });
    }
    for (const k of kinds) {
      const b = new Builder();
      KINDS[k].b(b);
      const g = b.geos(),
        L = list[k];
      if (!L.length) continue;
      const ms = [
        new THREE.InstancedMesh(g.solid, LOOK.real ? solid(KINDS[k].look) : toon(), L.length),
      ];
      if (!LOOK.real) ms.push(new THREE.InstancedMesh(g.ink, inkMat, L.length));
      if (g.glow) ms.push(new THREE.InstancedMesh(g.glow, glowMat, L.length));
      ms[0].castShadow = ms[0].receiveShadow = true;
      L.forEach((o, i) => {
        const t = KINDS[k],
          w = (o.rot ? t.d : t.w) * o.s,
          d = (o.rot ? t.w : t.d) * o.s;
        const box = {
          x: o.x,
          z: o.z,
          hw: w / 2,
          hd: d / 2,
          h: t.h * o.s,
          hp: k === 'torre' ? 650 : 380,
          solid: t.solid, // roca: ni se rompe ni se hunde
          max: 1,
          alive: true,
          sink: 0,
          ms,
          i,
          s: o.s,
          rot: o.rot,
          tilt: 0,
        };
        this.boxes.push(box);
        this.place(box);
      });
      ms.forEach((m) => {
        m.frustumCulled = false;
        this.scene.add(m);
      });
    }
  }
  place(b) {
    Q.setFromAxisAngle(UP, b.rot);
    if (b.tilt) Q.multiply(new THREE.Quaternion().setFromAxisAngle(P.set(1, 0, 0.4).normalize(), b.tilt));
    M.compose(P.set(b.x, -b.sink, b.z), Q, S.setScalar(b.s));
    b.ms.forEach((m) => {
      m.setMatrixAt(b.i, M);
      m.instanceMatrix.needsUpdate = true;
    });
  }
  makeReactors() {
    [
      ['Alfa', -120, -70],
      ['Beta', 130, -40],
      ['Gamma', 10, 150],
    ].forEach(([name, x, z]) => {
      const mat = LOOK.real ? solid({ seam: 0.6 }) : toon(),
        b = new Builder()
          .loft(
            [
              [0, 30, 30],
              [5, 27, 27],
            ],
            0x33475f,
            { axis: 'y' },
          )
          .loft(
            [
              [5, 14, 14],
              [9, 11, 11],
            ],
            0x8b99a8,
            { axis: 'y' },
          )
          .loft(
            [
              [27, 11, 11],
              [32, 14, 14],
              [34, 9, 9],
            ],
            0x8b99a8,
            { axis: 'y' },
          )
          .cyl(3.6, 3.6, 18, 0x4fe8ff, { p: [0, 18, 0], axis: 'y', glow: 1.15 }, 10);
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + 0.785;
        b.loft(
          [
            [0, 4, 5],
            [16, 2.6, 3.4],
            [34, 3, 4],
          ],
          0xe9e4d6,
          { p: [Math.cos(a) * 12, 0, Math.sin(a) * 12], r: [0, -a, 0], axis: 'y' },
        ).loft(
          [
            [22, 2.9, 3.8],
            [25, 2.9, 3.8],
          ],
          0xff7a2e,
          { p: [Math.cos(a) * 12, 0, Math.sin(a) * 12], r: [0, -a, 0], axis: 'y' },
        );
      }
      const g = assemble(b.geos(), mat);
      g.position.set(x, 0, z);
      this.scene.add(g);
      const ring = new Builder().torus(8.6, 0.5, 0x4fe8ff, { glow: 1.3, r: [Math.PI / 2, 0, 0] }).build();
      ring.position.y = 18;
      g.add(ring);
      this.objective(name, x, z, g, ring, mat);
    });
  }
  // da de alta algo que hay que defender
  objective(name, x, z, g, ring, mat) {
    const box = { x, z, hw: 13, hd: 13, h: 34, alive: true, reactor: null };
    const r = {
      name,
      g,
      ring,
      mat,
      hp: OBJECTIVE.hp,
      max: OBJECTIVE.hp,
      top: 44,
      alive: true,
      pos: new THREE.Vector3(x, 17, z),
      box,
      alert: 0,
    };
    box.reactor = r;
    this.boxes.push(box);
    this.reactors.push(r);
  }
  // los técnicos reparan entre oleadas lo que sigue en pie
  repair() {
    let n = 0;
    for (const r of this.reactors)
      if (r.alive && r.hp < r.max) {
        r.hp = Math.min(r.max, r.hp + r.max * OBJECTIVE.repair);
        n++;
      }
    return n;
  }
  cover() {
    return false;
  }
  // deja un reactor en ruinas (al caer o al cargar una partida)
  ruin(r) {
    const b = r.box;
    r.hp = 0;
    r.alive = false;
    r.g.scale.y = 0.28;
    r.ring.visible = false;
    r.mat.color.set(0x555a66);
    b.h = 9;
    b.alive = true;
    b.reactor = null;
    b.hp = 1e9;
  }
  hurt(b, dmg, foe) {
    if (!b.alive) return;
    const G = this.game;
    if (b.solid) return;
    if (b.reactor) {
      if (!foe) return;
      const r = b.reactor;
      r.hp -= dmg * G.objectiveDamage;
      r.alert -= dmg;
      if (r.alert <= 0) {
        r.alert = 400;
        G.emit('reactorHit', r);
      }
      if (r.hp <= 0) {
        r.hp = 0;
        r.alive = b.alive = false;
        G.fx.explode(r.pos, 4.5, [1, 2.2, 2.8]);
        G.fx.explode(P.copy(r.pos).setY(r.pos.y - 12), 3);
        play('bigboom', r.pos);
        G.shake(1.2);
        this.ruin(r);
        G.emit('reactorLost', r);
      }
      return;
    }
    b.hp -= dmg;
    if (b.hp <= 0) {
      b.alive = false;
      b.fall = 1;
      play('boom', P.set(b.x, 10, b.z));
      for (let i = 0; i < 3; i++)
        G.fx.explode(P.set(b.x + rand(-b.hw, b.hw), rand(4, b.h * 0.8), b.z + rand(-b.hd, b.hd)), 1.7);
      G.fx.dust(b.x, b.z, 16, 2.4);
    }
  }
  // rayo segmento contra cajas y suelo; devuelve {t, box}
  ray(a, d, max) {
    let best = max,
      hit = null;
    if (d.y < 0) {
      const t = (this.base - a.y) / d.y;
      if (t < best) {
        best = t;
        hit = { ground: true };
      }
    }
    for (const b of this.boxes) {
      if (!b.alive) continue;
      let t0 = 0,
        t1 = best;
      const f = (o, v, lo, hi) => {
        if (Math.abs(v) < 1e-6) return o >= lo && o <= hi;
        let u = (lo - o) / v,
          w = (hi - o) / v;
        if (u > w) [u, w] = [w, u];
        t0 = Math.max(t0, u);
        t1 = Math.min(t1, w);
        return t0 <= t1;
      };
      if (
        f(a.x, d.x, b.x - b.hw, b.x + b.hw) &&
        f(a.z, d.z, b.z - b.hd, b.z + b.hd) &&
        f(a.y, d.y, b.y0 || 0, b.h) &&
        t0 < best
      ) {
        best = t0;
        hit = { box: b };
      }
    }
    return hit ? { t: best, ...hit } : null;
  }
  inside(p) {
    for (const b of this.boxes)
      if (b.alive && p.y < b.h && p.y > (b.y0 || 0) && Math.abs(p.x - b.x) < b.hw && Math.abs(p.z - b.z) < b.hd) return b;
    return null;
  }
  // empuja un cilindro fuera de las cajas; devuelve la altura del suelo bajo él
  collide(p, r, foot, out) {
    let floor = this.base;
    out.hit = null;
    out.on = null;
    for (const b of this.boxes) {
      if (!b.alive) continue;
      const dx = p.x - b.x,
        dz = p.z - b.z,
        ox = b.hw + r - Math.abs(dx),
        oz = b.hd + r - Math.abs(dz);
      if (ox <= 0 || oz <= 0) continue;
      if (p.y - foot > b.h - 2.6) {
        if (ox > r * 0.6 && oz > r * 0.6 && b.h > floor) {
          floor = b.h;
          out.on = b;
        }
        continue;
      }
      if (b.y0) {
        // estructura en el aire: se puede pasar por debajo
        if (p.y + r <= b.y0) continue;
        if (p.y < b.y0 + 3) {
          p.y = b.y0 - r;
          continue;
        }
      }
      if (ox < oz) p.x += Math.sign(dx || 1) * ox;
      else p.z += Math.sign(dz || 1) * oz;
      out.hit = b;
    }
    const R = Math.hypot(p.x, p.z);
    if (R > this.arena) {
      p.x *= this.arena / R;
      p.z *= this.arena / R;
      out.edge = true;
    } else out.edge = false;
    return floor;
  }
  update(dt, focus) {
    this.sky.material.uniforms.t.value += dt;
    this.sky.position.copy(this.game.view.cam.position);
    this.sun.target.position.copy(focus).setY(0);
    this.sun.position.copy(this.sun.target.position).addScaledVector(SUN, 230);
    for (const b of this.boxes)
      if (b.fall) {
        b.sink += dt * (6 + b.sink * 1.4);
        b.tilt += dt * 0.13;
        if (Math.random() < 0.3) this.game.fx.dust(b.x + rand(-b.hw, b.hw), b.z + rand(-b.hd, b.hd), 1, 1.6);
        if (b.sink > b.h + 25) b.fall = 0;
        this.place(b);
      }
    for (const r of this.reactors) {
      r.ring.rotation.y += dt;
      r.ring.position.y = 18 + Math.sin(performance.now() * 0.001) * 5;
      if (r.alive && r.hp < r.max * 0.4 && Math.random() < 0.08)
        this.game.fx.add(1, r.pos.x + rand(-6, 6), 30, r.pos.z + rand(-6, 6), 0, 9, 0, 4, 5, 1.3, [0.3, 0.3, 0.35], {
          to: [0.08, 0.1, 0.14],
          drag: 0.4,
        });
    }
  }
}
