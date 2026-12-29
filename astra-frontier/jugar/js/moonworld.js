// ESCENARIO: base lunar Selene-4. Regolito con cráteres, crestas de roca, módulos, puerto de evacuación y generadores del escudo.
import * as THREE from 'three';
import { AIR, Builder, FOG, toon, assemble } from './gfx.js';
import { clamp, pick, rand, save, smooth } from './core.js';
import { World } from './world.js';

const SUN = new THREE.Vector3(-0.72, 0.42, -0.55).normalize();
const DARK = 0x0b0e18;
const PORT = [0, -10]; // puerto de evacuación
const GENERATORS = [
  ['Eos', -135, -60],
  ['Iris', 140, -50],
  ['Nix', 5, 155],
];
const EVERY = 26; // segundos entre lanzaderas

const HASH = `float h2(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*4375.85); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }`;

// cielo sin aire: negro, estrellas fijas, la Tierra y un sol sin halo
function sky(scene) {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(2200, 32, 20),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: { t: { value: 0 }, sun: { value: SUN } },
      vertexShader:
        'varying vec3 v; void main(){ v=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 v; uniform float t; uniform vec3 sun; ${HASH}
    void main(){ vec3 d=normalize(v), an=abs(d); float s=max(0.,dot(d,sun));
      vec3 c=mix(vec3(.035,.045,.085),vec3(.006,.008,.02),smoothstep(0.,.5,d.y));
      // franja de la galaxia
      float band=1.-smoothstep(0.,.42,abs(dot(d,normalize(vec3(.5,.42,-.75))))); vec2 q=an.y>.6?d.xz/d.y:an.x>an.z?d.yz/d.x:d.xy/d.z;
      c+=vec3(.10,.09,.17)*band*(.35+.65*vn(d.xy*6.+d.z*4.))*smoothstep(-.02,.2,d.y);
      vec2 g=q*70., k=floor(g), f=fract(g)-.5; float h=h2(k+an.zx*0.+(an.y>.6?9.:an.x>an.z?31.:57.));
      float star=step(.955-.03*band,h)*(1.-smoothstep(.05,.2,length(f-(vec2(h2(k+3.),h2(k+8.))-.5)*.5))); c+=star*mix(vec3(.6,.75,1.1),vec3(1.2,1.05,.8),h2(k+5.))*(.4+1.1*h2(k+1.));
      vec3 pc=normalize(vec3(.42,.36,-.83)); float a=dot(d,pc); vec3 r=normalize(cross(pc,vec3(0.,1.,0.))),u=cross(r,pc); vec2 e=vec2(dot(d,r),dot(d,u))/.17; float R=length(e);
      if(a>0.&&R<1.25){ vec3 n=vec3(e,sqrt(max(0.,1.-R*R))); float l=clamp(dot(n,normalize(vec3(-.8,.35,.45))),0.,1.);
        vec2 w=e*2.6+n.z*.6; float land=smoothstep(.52,.58,vn(w*1.3+4.)*.65+vn(w*3.7)*.35), cl=smoothstep(.5,.7,vn(w*vec2(1.6,3.4)+vec2(t*.004,0.))*.6+vn(w*6.)*.4);
        vec3 o=mix(vec3(.05,.24,.55),vec3(.34,.42,.24),land); o=mix(o,vec3(.95,.97,1.),cl*.85); o=mix(o,vec3(.35,.65,1.1),pow(1.-n.z,3.)*.8);
        c=mix(c,o*(.03+1.15*smoothstep(.02,.6,l)),1.-smoothstep(.985,1.01,R)); c+=vec3(.12,.32,.7)*(1.-smoothstep(1.,1.16,R))*step(1.,R)*(.3+.7*(1.-smoothstep(-.4,.7,e.x))); }
      c+=vec3(1.,.95,.85)*pow(s,220.)*.5; c=mix(c,vec3(3.6,3.5,3.2),smoothstep(.9991,.9995,s)); gl_FragColor=vec4(c,1.); }`,
    }),
  );
  m.renderOrder = -10;
  m.frustumCulled = false;
  scene.add(m);
  return m;
}

// cráteres dibujados en el sombreador: el suelo sigue siendo plano para andar y chocar
function craters(m) {
  m.defines = { ...m.defines, LAYERS: { baja: 1, media: 2, alta: 3 }[save.settings.quality] ?? 2 };
  m.onBeforeCompile = (s) => {
    s.uniforms.sunXZ = { value: new THREE.Vector2(SUN.x, SUN.z).normalize() };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xz;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec2 vW; uniform vec2 sunXZ; ${HASH}
// luz de una capa de cráteres: pared al sol, pared en sombra y borde claro
float pit(vec2 p,float size,float seed){ vec2 g=p/size,i=floor(g); float o=0.;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 c=i+vec2(x,y); float h=h2(c+seed); if(h<.45) continue;
    vec2 d=g-c-.25-.5*vec2(h2(c+seed+3.),h2(c+seed+7.)); float r=length(d)/(.16+.3*(h-.45)); if(r>1.5) continue;
    float side=dot(d,sunXZ)/max(length(d),1e-3), bowl=smoothstep(.45,.85,r)*(1.-smoothstep(.9,1.,r)), rim=smoothstep(.9,1.02,r)*(1.-smoothstep(1.05,1.5,r));
    o+=-side*bowl*.62+side*rim*.34-(1.-smoothstep(.5,.95,r))*.07; } return o; }`,
      )
      .replace(
        '#include <map_fragment>',
        `float D=length(vW), k=pit(vW,150.,1.);
#if LAYERS > 1
k+=pit(vW,47.,20.)*.8;
#endif
#if LAYERS > 2
k+=pit(vW,13.,40.)*.6*(1.-smoothstep(140.,320.,distance(vW,cameraPosition.xz)));
#endif
float dirt=vn(vW*.013)*.6+vn(vW*.06)*.25+vn(vW*.8)*.15;
diffuseColor.rgb=vec3(.40,.41,.45)*(.72+.5*dirt)*(1.+k);
// explanada del puerto: losas y balizas
vec2 q=vW-vec2(${PORT[0]}.,${PORT[1]}.); float pr=length(q), pad=1.-smoothstep(58.,60.,pr+vn(vW*.2)*5.); vec2 f=abs(fract(q/11.)-.5);
vec3 slab=vec3(.27,.30,.36)*(.85+.25*h2(floor(q/11.)))*(1.-.45*step(.47,max(f.x,f.y))); slab=mix(slab,vec3(.85,.42,.14),step(abs(pr-46.),.7));
diffuseColor.rgb=mix(diffuseColor.rgb,slab,pad);`,
      );
  };
}

// h: altura. solid: roca que no se rompe
const rock = (b, w, d, h, seed) => {
  const n = 5;
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n - 0.5,
      k = 1 - Math.abs(u) * 0.9,
      j = Math.sin(seed + i * 2.7);
    b.loft(
      [
        [-1, (w / n) * 1.7, d * k],
        [h * k * 0.55, (w / n) * 1.45, d * k * 0.72, j * 1.2, j],
        [h * k * (0.92 + j * 0.08), (w / n) * 0.7, d * k * 0.3, -j * 1.5, j * 1.4],
      ],
      i % 2 ? 0x74757f : 0x82838c,
      { p: [u * w, 0, 0], r: [0, j * 0.16, 0], axis: 'y', c: 0.34 },
    );
  }
};
const windows = (b, w, d, y) => {
  for (const s of [1, -1])
    b.loft(
      [
        [y, w * 0.7, 0.3],
        [y + 1.2, w * 0.7, 0.3],
      ],
      0xffcf8a,
      { p: [0, 0, s * (d / 2 + 0.05)], axis: 'y', glow: 1.05 },
    );
};
const KIND = {
  cresta: { w: 66, d: 20, h: 17, solid: true, b: (b) => rock(b, 66, 24, 18, 1) },
  risco: { w: 30, d: 24, h: 25, solid: true, b: (b) => rock(b, 30, 28, 27, 4) },
  modulo: {
    w: 30,
    d: 16,
    h: 13,
    b: (b) => {
      b.loft(
        [
          [-15, 13, 9, 0, 6],
          [-12, 16, 13, 0, 6],
          [12, 16, 13, 0, 6],
          [15, 13, 9, 0, 6],
        ],
        0xcfd3d6,
        { axis: 'x', c: 0.32 },
      );
      for (const x of [-9, 0, 9])
        b.loft(
          [
            [x - 0.8, 16.8, 13.8, 0, 6],
            [x + 0.8, 16.8, 13.8, 0, 6],
          ],
          0x4a586b,
          { axis: 'x', c: 0.32 },
        );
      windows(b, 26, 16.4, 6);
    },
  },
  tanque: {
    w: 17,
    d: 17,
    h: 19,
    b: (b) => {
      b.cyl(7, 7, 13, 0xd8d2c4, { p: [0, 9, 0], axis: 'y' }, 14)
        .cyl(4, 7, 3, 0x8b99a8, { p: [0, 17, 0], r: [Math.PI, 0, 0], axis: 'y' }, 14)
        .cyl(7.2, 7.2, 1.4, 0xff7a2e, { p: [0, 12, 0], axis: 'y' }, 14);
      for (const [x, z] of [
        [5.5, 5.5],
        [-5.5, 5.5],
        [5.5, -5.5],
        [-5.5, -5.5],
      ])
        b.loft(
          [
            [0, 1.2, 1.2],
            [9, 0.8, 0.8],
          ],
          0x4a586b,
          { p: [x, 0, z], axis: 'y' },
        );
    },
  },
  plato: {
    w: 16,
    d: 16,
    h: 27,
    b: (b) =>
      b
        .loft(
          [
            [0, 13, 13],
            [5, 9, 9],
          ],
          0x4a586b,
          { axis: 'y' },
        )
        .loft(
          [
            [5, 2.4, 2.4],
            [18, 1.6, 1.6],
          ],
          0xcfd3d6,
          { axis: 'y' },
        )
        .cyl(9, 1.6, 4, 0xe4e2da, { p: [0, 21, 0], r: [-0.7, 0, 0] }, 16)
        .ball(0.9, 0xff5040, { p: [0, 24.5, -4], glow: 2 }),
  },
  hangar: {
    w: 34,
    d: 26,
    h: 17,
    b: (b) => {
      b.loft(
        [
          [0, 34, 26],
          [9, 33, 25],
          [17, 20, 13],
        ],
        0xaeb6bf,
        { axis: 'y', c: 0.14 },
      ).loft(
        [
          [0, 36, 28],
          [2.4, 36, 28],
        ],
        0x4a586b,
        { axis: 'y', c: 0.14 },
      );
      for (const s of [1, -1])
        b.loft(
          [
            [2.4, 18, 0.4],
            [10, 18, 0.4],
          ],
          0x2c3950,
          { p: [0, 0, s * 12.9], axis: 'y' },
        );
      windows(b, 22, 26.6, 11);
    },
  },
};

export class MoonWorld extends World {
  static real = false;
  build() {
    const { scene, game } = this;
    this.arena = 520;
    this.ceil = 230;
    this.base = 0;
    this.gravity = 0.42; // más que la luna real: Titán tiene que poder volver al suelo a pelear
    this.start = new THREE.Vector3(0, 60, 250);
    FOG.set(DARK);
    AIR.sun.copy(SUN);
    AIR.warm.setRGB(1.12, 1.1, 1.06);
    AIR.shade.setRGB(0.3, 0.32, 0.42);
    AIR.floor = 0;
    AIR.dust = [0.6, 0.61, 0.66];
    this.sky = sky(scene);
    scene.fog = new THREE.Fog(FOG, 420, 2300); // sin aire: solo apaga el borde lejano
    this.light(game.view.q.sh);
    const gm = new THREE.MeshToonMaterial({ gradientMap: toon().gradientMap }),
      gr = new THREE.Mesh(new THREE.PlaneGeometry(2600, 2600), gm);
    craters(gm);
    gr.rotation.x = -Math.PI / 2;
    gr.receiveShadow = true;
    scene.add(gr);
    this.rim();
    this.city({
      kinds: KIND,
      count: 58,
      tall: 'cresta',
      keep: [PORT, ...GENERATORS.map(([, x, z]) => [x, z])],
      pickAt: (r) => (r > 290 ? pick(['cresta', 'cresta', 'risco', 'plato']) : pick(['modulo', 'tanque', 'cresta', 'hangar', 'modulo', 'plato', 'risco'])),
    });
    this.port();
    this.generators();
    this.shuttles();
  }
  light(shadow) {
    const s = this.scene;
    // la luz que devuelve el regolito evita que las sombras se coman a los enemigos
    s.add(new THREE.HemisphereLight(0x93a6cc, 0x77778a, 0.95));
    const sun = (this.sun = new THREE.DirectionalLight(0xfff6e8, 3.3));
    if (shadow) {
      sun.castShadow = true;
      sun.shadow.mapSize.set(shadow, shadow);
      const c = sun.shadow.camera;
      c.left = c.bottom = -130;
      c.right = c.top = 130;
      c.near = 10;
      c.far = 480;
      sun.shadow.bias = -0.0006;
      sun.shadow.normalBias = 0.6;
    }
    const rim = new THREE.DirectionalLight(0x6fa4ff, 0.8); // luz de la Tierra
    rim.position.set(60, 60, -120);
    s.add(sun, sun.target, rim);
  }
  // borde del gran cráter que encierra la base: aquí sí hay relieve, fuera de la zona de combate
  rim() {
    const N = 120,
      K = 8,
      g = new THREE.PlaneGeometry(1, 1, N, K),
      p = g.attributes.position,
      c = [],
      a = new THREE.Color(0x4f515c),
      b = new THREE.Color(0x9a9ba4),
      k = new THREE.Color();
    const n = (x, s) => Math.sin(x * 4 + s) * 0.5 + Math.sin(x * 9 + s * 2) * 0.3 + Math.sin(x * 23 + s) * 0.2;
    for (let i = 0; i < p.count; i++) {
      const col = i % (N + 1),
        u = ((col % N) / N) * 6.2832, // la última columna repite la primera: sin costura
        v = Math.floor(i / (N + 1)) / K,
        r = 610 + v * 430,
        h = Math.sin(Math.min(1, v * 1.35) * Math.PI * 0.62) * (105 + 42 * n(u, 2) + 16 * Math.sin(u * 37 + v * 11));
      p.setXYZ(i, Math.cos(u) * r, v ? Math.max(-2, h) : -4, Math.sin(u) * r);
      k.lerpColors(a, b, clamp(h / 130));
      c.push(k.r, k.g, k.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    const f = g.toNonIndexed();
    f.computeVertexNormals();
    this.scene.add(new THREE.Mesh(f, toon({ side: THREE.DoubleSide })));
  }
  // puerto: la cúpula aguanta mientras quede un generador
  port() {
    const [x, z] = PORT,
      b = new Builder()
        .loft(
          [
            [0, 50, 50],
            [4, 46, 46],
          ],
          0x4a586b,
          { axis: 'y', c: 0.3 },
        )
        .loft(
          [
            [4, 30, 30],
            [12, 26, 26],
            [15, 18, 18],
          ],
          0xcfd3d6,
          { axis: 'y', c: 0.3 },
        )
        .torus(10, 1, 0xff7a2e, { p: [0, 15.4, 0], r: [Math.PI / 2, 0, 0] });
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + 0.785;
      b.loft(
        [
          [2, 5, 5],
          [19, 2.4, 2.4],
        ],
        0xe4e2da,
        { p: [Math.cos(a) * 21, 0, Math.sin(a) * 21], axis: 'y' },
      ).ball(1.2, 0x6fe6ff, { p: [Math.cos(a) * 21, 20, Math.sin(a) * 21], glow: 1.7 });
    }
    const g = b.build();
    g.position.set(x, 0, z);
    g.children[0].receiveShadow = true;
    this.scene.add(g);
    this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(33, 28, 12, 0, 6.2832, 0, Math.PI / 2),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: { t: { value: 0 }, k: { value: 1 } },
        vertexShader:
          'varying vec3 n,e,w; void main(){ w=position; vec4 m=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); e=normalize(-m.xyz); gl_Position=projectionMatrix*m; }',
        fragmentShader: `varying vec3 n,e,w; uniform float t,k; void main(){ float f=pow(1.-abs(dot(n,e)),2.4);
          float a=atan(w.z,w.x)*9., b=w.y*.42; float grid=smoothstep(.93,1.,max(abs(sin(a+floor(b)*1.57)),abs(sin(b*3.1416)))); float s=smoothstep(.96,1.,sin(w.y*.16-t*1.6));
          gl_FragColor=vec4(vec3(.25,.75,1.1)*(f*.85+grid*.16+s*.22+.03)*k,1.); }`,
      }),
    );
    this.dome.position.set(x, 0, z);
    this.scene.add(this.dome);
    this.boxes.push({ x, z, hw: 25, hd: 25, h: 21, alive: true, solid: true });
  }
  generators() {
    for (const [name, x, z] of GENERATORS) {
      const mat = toon(),
        b = new Builder()
          .loft(
            [
              [0, 30, 30],
              [5, 26, 26],
            ],
            0x4a586b,
            { axis: 'y', c: 0.3 },
          )
          .loft(
            [
              [5, 12, 12],
              [14, 8, 8],
            ],
            0xcfd3d6,
            { axis: 'y' },
          )
          .cyl(2.6, 2.6, 16, 0x6fd4ff, { p: [0, 21, 0], axis: 'y', glow: 1.25 }, 10)
          .ball(4.4, 0x9fe6ff, { p: [0, 31, 0], glow: 1.35 }, 2);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * 6.2832 + 0.5;
        b.loft(
          [
            [3, 5, 6],
            [20, 3, 4],
            [36, 1.6, 2.4, 0, -5],
          ],
          0xe4e2da,
          { p: [Math.cos(a) * 12, 0, Math.sin(a) * 12], r: [0, Math.PI / 2 - a, 0], axis: 'y' },
        ).loft(
          [
            [15, 3.8, 4.8],
            [17.4, 3.7, 4.7],
          ],
          0xff7a2e,
          { p: [Math.cos(a) * 12, 0, Math.sin(a) * 12], r: [0, Math.PI / 2 - a, 0], axis: 'y' },
        );
      }
      const g = assemble(b.geos(), mat);
      g.position.set(x, 0, z);
      this.scene.add(g);
      const ring = new Builder().torus(8, 0.5, 0x6fd4ff, { glow: 1.3, r: [Math.PI / 2, 0, 0] }).build();
      ring.position.y = 18;
      g.add(ring);
      this.objective(name, x, z, g, ring, mat);
    }
  }
  // lanzaderas que despegan durante el combate: la evacuación se ve
  shuttles() {
    const b = new Builder()
      .loft(
        [
          [-9, 2.4, 2],
          [-4, 6.4, 5],
          [7, 7, 5.6],
          [10, 5, 4],
        ],
        0xdedacb,
        { axis: 'y', c: 0.3 },
      )
      .loft(
        [
          [2, 7.4, 6],
          [4, 7.4, 6],
        ],
        0xff7a2e,
        { axis: 'y', c: 0.3 },
      );
    for (const s of [1, -1]) b.cyl(1.6, 2.1, 4, 0x4a586b, { p: [4 * s, -8, 0], axis: 'y' });
    this.shuttle = b.build();
    this.shuttle.visible = false;
    this.scene.add(this.shuttle);
    this.launchT = -12;
  }
  update(dt, focus) {
    super.update(dt, focus);
    this.sun.position.copy(this.sun.target.position).addScaledVector(SUN, 230);
    const U = this.dome.material.uniforms;
    U.t.value += dt;
    const live = this.reactors.filter((r) => r.alive).length / 3;
    U.k.value += (live * (live < 1 ? 0.75 + 0.25 * Math.sin(U.t.value * 9) : 1) - U.k.value) * Math.min(1, dt * 3);
    // despega, sube recta y se inclina al alejarse
    this.launchT += dt;
    const t = this.launchT;
    if (t > EVERY) this.launchT = 0;
    const s = this.shuttle;
    s.visible = t > 0 && t < 11;
    if (!s.visible) return;
    s.position.set(PORT[0] + smooth(clamp((t - 4) / 7)) * 160, 18 + t * t * 5.2, PORT[1] - smooth(clamp((t - 3) / 8)) * 240);
    s.rotation.set(-clamp((t - 3) / 6) * 0.8, 0, -clamp((t - 4) / 6) * 0.5);
    if (Math.random() < 0.8)
      this.game.fx.add(0, s.position.x + rand(-1, 1), s.position.y - 11, s.position.z, 0, -40, 0, rand(5, 8), 3, 0.25, [1, 1.8, 2.8]);
  }
}
