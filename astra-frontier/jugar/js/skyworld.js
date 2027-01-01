// ESCENARIO: Puerto Cénit, sobre un mar de nubes. Plataformas para aterrizar, transportes que defender y cúmulos donde esconderse.
import * as THREE from 'three';
import { AIR, Builder, FOG, assemble } from './gfx.js';
import { CLOCK, DUST, clouds, grain, skylight, solid } from './look.js';
import { rand, save } from './core.js';
import { World } from './world.js';
import { OBJECTIVE } from './data.js';
import { play } from './audio.js';

const V = new THREE.Vector3();
const M = new THREE.Matrix4();
const SUN = new THREE.Vector3(-0.52, 0.3, -0.8).normalize();
const HAZE = 0xe3b394;
const NOISE = `float h2(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
  float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`;
function skyDome(scene) {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(2200, 32, 20),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: { t: { value: 0 }, sun: { value: SUN }, haze: { value: new THREE.Color(HAZE) } },
      vertexShader:
        'varying vec3 v; void main(){ v=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 v; uniform float t; uniform vec3 sun,haze; ${NOISE}
      float fb(vec2 p){ return n2(p)*.5+n2(p*2.1+5.)*.27+n2(p*4.3)*.15+n2(p*8.9+2.)*.08; }
      void main(){ vec3 d=normalize(v); float y=max(d.y,0.); float s=max(0.,dot(d,sun));
        vec3 c=mix(haze,vec3(.42,.52,.62),smoothstep(0.,.2,y)); c=mix(c,vec3(.085,.2,.42),smoothstep(.1,.75,y));
        c+=vec3(1.,.55,.25)*pow(s,6.)*.3+vec3(1.,.8,.55)*pow(s,70.)*.6;
        // cirros altos: velo fino, peinado por el viento
        if(d.y>.02){ vec2 q=d.xz/(d.y+.16); q=vec2(q.x*.9+q.y*.35,q.y*2.6-q.x*.5)+t*.004; float k=fb(q+fb(q*.6)*1.3), m=smoothstep(.45,.8,k)*smoothstep(.03,.22,y);
          c=mix(c,vec3(1.05,.9,.78)+vec3(.5,.28,.1)*pow(s,5.),m*.55); }
        c=mix(c,vec3(7.,6.7,6.2),smoothstep(.9991,.9996,s)); gl_FragColor=vec4(c,1.); }`,
    }),
  );
  m.renderOrder = 10; // al final de lo opaco: solo se calcula el cielo que queda a la vista
  m.frustumCulled = false;
  scene.add(m);
  return m;
}

export class SkyWorld extends World {
  build() {
    const { scene, game } = this;
    this.arena = 620;
    this.ceil = 290;
    this.base = -1e4;
    this.abyss = 16; // por debajo se vuela a ciegas: los propulsores te devuelven arriba
    this.start = new THREE.Vector3(0, 120, 250);
    this.time = { value: 0 };
    FOG.set(HAZE);
    AIR.sun.copy(SUN);
    AIR.warm.setRGB(1.25, 1.02, 0.82);
    AIR.shade.setRGB(0.5, 0.45, 0.55);
    AIR.floor = -1e4;
    AIR.dust = [0.86, 0.76, 0.68];
    this.sky = skyDome(scene);
    scene.fog = new THREE.Fog(FOG, 260, 1700);
    this.light(game.view.q.sh);
    this.sea();
    this.cumulus();
    this.platforms();
    this.transports();
  }
  light(shadow) {
    const s = this.scene;
    s.environment = skylight('cenit', this.game.view.r, this.sky, 0xa98d80);
    s.environmentIntensity = 1;
    DUST.setRGB(0.3, 0.3, 0.32);
    s.add(new THREE.HemisphereLight(0xbcd8f5, 0xd8b09a, 0.35));
    const sun = (this.sun = new THREE.DirectionalLight(0xffd2a0, 4.6));
    if (shadow) {
      sun.castShadow = true;
      sun.shadow.mapSize.set(shadow, shadow);
      const c = sun.shadow.camera;
      c.left = c.bottom = -130;
      c.right = c.top = 130;
      c.near = 10;
      c.far = 480;
      sun.shadow.bias = -0.0006;
      sun.shadow.normalBias = 0.3;
      sun.shadow.radius = 1.6;
    }
    const rim = new THREE.DirectionalLight(0x6fb4ff, 0.3);
    rim.position.set(80, 40, 120);
    s.add(sun, sun.target, rim);
  }
  // mar de nubes: una malla ondulada; el detalle fino sale de la textura de relieve, que es más barata que calcular ruido por píxel
  sea() {
    const m = (this.seaMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(4200, 4200, 150, 150).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        uniforms: { t: this.time, sun: { value: SUN }, haze: { value: new THREE.Color(HAZE) }, uGrain: { value: grain() } },
        vertexShader: `uniform float t; varying vec3 w; varying float h; varying vec2 g; ${NOISE}
        float B(vec2 q){ return n2(q)*.62+n2(q*2.3)*.38; }
        void main(){ vec4 p=modelMatrix*vec4(position,1.); vec2 q=p.xz*.0105+vec2(t*.012,0.); h=B(q); g=vec2(h-B(q+vec2(.06,0.)),h-B(q+vec2(0.,.06)))*6.8;
          p.y+=(h-.62)*52.; w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }`,
        fragmentShader: `uniform float t; uniform vec3 sun,haze; uniform sampler2D uGrain; varying vec3 w; varying float h; varying vec2 g;
        void main(){ vec2 m=w.xz+vec2(t*3.,0.); float d=distance(w,cameraPosition);
          float f1=texture2D(uGrain,m/190.).a, f2=texture2D(uGrain,m/71.+.3).a, f3=texture2D(uGrain,m/23.).a, k=f1*.55+f2*.3+f3*.15*(1.-smoothstep(150.,600.,d));
          vec2 o=sun.xz*9.;
          float s1=texture2D(uGrain,(m+o)/190.).a*.55+texture2D(uGrain,(m+o*.5)/71.+.3).a*.3+f3*.15;
          vec3 n=normalize(vec3(g.x,1.,g.y)); float l=clamp(dot(n,sun)*.75+.16+(h-.5)*.7+(k-.5)*.5+(k-s1)*2.2,0.,1.);
          vec3 c=mix(vec3(.36,.37,.47),vec3(.66,.56,.56),smoothstep(0.,.5,l)); c=mix(c,vec3(1.12,.92,.74),smoothstep(.35,1.,l));
          vec3 v=normalize(w-cameraPosition); float s=max(0.,dot(v,sun)); c+=vec3(1.,.6,.3)*pow(s,5.)*.35;
          // el borde se funde con el mismo resplandor del cielo
          vec3 air=haze+vec3(1.,.55,.25)*pow(s,6.)*.3+vec3(1.,.8,.55)*pow(s,70.)*.6; gl_FragColor=vec4(mix(c,air,smoothstep(250.,1700.,d)),1.); }`,
      }),
    ));
    m.frustumCulled = false;
    this.scene.add(m);
  }
  // cúmulos: grupos de esferas; dentro de ellos el enemigo te pierde de vista
  cumulus() {
    this.clouds = [];
    const puffs = [];
    let guard = 0;
    while (this.clouds.length < 24 && guard++ < 3000) {
      const a = rand(6.283),
        d = 90 + Math.sqrt(Math.random()) * 520,
        r = rand(24, 44),
        c = { x: Math.cos(a) * d, y: rand(62, 215), z: Math.sin(a) * d, r };
      // sin tapar los transportes, las plataformas ni la ruta del acorazado
      if (Math.abs(c.x) < 150 && Math.abs(c.z) < 190 && c.y > 70) continue;
      if (SPOTS.some(([x, , z]) => Math.hypot(x - c.x, z - c.z) < r * 1.6 + 45)) continue;
      if (this.clouds.some((o) => Math.hypot(o.x - c.x, (o.y - c.y) * 1.4, o.z - c.z) < o.r + r + 35)) continue;
      if (Math.hypot(c.x - this.start.x, c.z - this.start.z) < 90) continue;
      this.clouds.push(c);
      puffs.push([c.x, c.y, c.z, r]);
      const n = 11;
      for (let i = 0; i < n; i++) {
        const b = (i / n) * 6.283 + rand(-0.3, 0.3),
          k = rand(0.35, 0.68),
          e = rand(0.65, 1.15);
        puffs.push([c.x + Math.cos(b) * r * e, c.y + r * rand(-0.32, 0.3), c.z + Math.sin(b) * r * e, r * k]);
      }
      for (let i = 0; i < 3; i++)
        puffs.push([
          c.x + rand(-0.45, 0.45) * r,
          c.y + r * rand(0.45, 0.85),
          c.z + rand(-0.45, 0.45) * r,
          r * rand(0.4, 0.6),
        ]);
    }
    // cada bulto se reparte en copos blandos. Serie propia: el decorado no cambia el azar de la partida
    let s = 23;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647,
      each = { baja: 1, media: 2, alta: 4 }[save.settings.quality] ?? 2,
      rows = [];
    puffs.forEach(([x, y, z, r], i) => {
      const c = this.clouds[Math.floor(i / 15)];
      for (let k = 0; k < each; k++) {
        V.set(rnd() - 0.5, (rnd() - 0.4) * 0.8, rnd() - 0.5).normalize().multiplyScalar(each < 2 ? 0 : r * 0.55);
        V.x += x;
        V.y += y;
        V.z += z;
        const up = (V.y - c.y) / c.r,
          side = ((V.x - c.x) * SUN.x + (V.y - c.y) * SUN.y + (V.z - c.z) * SUN.z) / (c.r * 1.3);
        rows.push([V.x, Math.max(V.y, c.y - c.r * 0.5), V.z, r * (each < 2 ? 1.25 : 0.75 + rnd() * 0.4), Math.max(0, Math.min(1, up * 0.6 + 0.4)), Math.max(-1, Math.min(1, side)), rnd()]);
      }
    });
    this.puffs = clouds(rows, { sun: SUN, lit: [1.18, 1.0, 0.84], shade: [0.52, 0.51, 0.6], haze: new THREE.Color(HAZE), far: 1700 });
    this.puffs.sort(this.start);
    this.scene.add(this.puffs);
  }
  cover(p) {
    for (const c of this.clouds) {
      const dy = (p.y - c.y) * 1.25;
      if ((p.x - c.x) ** 2 + dy * dy + (p.z - c.z) ** 2 < c.r * c.r * 1.15) return true;
    }
    return false;
  }
  // cubiertas flotantes: suelo firme para Titán
  platforms() {
    const b = new Builder();
    b.loft(
      [
        [-9, 34, 26],
        [-4, 58, 46],
        [0, 62, 50],
      ],
      0x6f8299,
      { axis: 'y', c: 0.2 },
    )
      .loft(
        [
          [0, 50, 38],
          [0.35, 50, 38],
        ],
        0xd9d4c6,
        { axis: 'y', c: 0.2 },
      )
      .loft(
        [
          [0.3, 30, 4],
          [0.7, 30, 4],
        ],
        0xff7a2e,
        { axis: 'y' },
      )
      .loft(
        [
          [0.3, 4, 24],
          [0.7, 4, 24],
        ],
        0xff7a2e,
        { axis: 'y' },
      )
      .loft(
        [
          [-34, 1, 1],
          [-9, 9, 9],
        ],
        0x3d5168,
        { axis: 'y' },
      );
    for (const [x, z] of [
      [-22, -16],
      [22, -16],
      [-22, 16],
      [22, 16],
    ])
      b.cyl(4.4, 3.2, 8, 0x3d5168, { p: [x, -10, z], axis: 'y' }).cyl(
        2.9,
        2.9,
        0.8,
        0x6fe6ff,
        { p: [x, -14.2, z], axis: 'y', glow: 1.5 },
        10,
      );
    const g = b.geos(),
      mat = solid({ seam: 0.8 });
    for (const [x, y, z] of DECKS) {
      const o = assemble(g, mat);
      o.position.set(x, y, z);
      o.children[0].receiveShadow = true;
      this.scene.add(o);
      this.boxes.push({ x, z, hw: 30, hd: 24, y0: y - 9, h: y, alive: true, solid: true });
    }
  }
  transports() {
    SHIPS.forEach(([name, x, y, z, yaw]) => {
      const mat = solid({ seam: 0.8, metalness: 0.3, roughness: 0.55 }),
        b = new Builder();
      // casco ancho de carga, puente a popa y cuatro góndolas
      b.loft(
        [
          [-38, 7, 6, 0, -2],
          [-30, 17, 13, 0, -1],
          [-6, 22, 17],
          [22, 22, 17],
          [34, 14, 11, 0, 1],
        ],
        0xe4ddcd,
        { c: 0.3 },
      )
        .loft(
          [
            [-24, 22.6, 5, 0, -5],
            [24, 23, 5, 0, -5],
          ],
          0x2c5f73,
          { c: 0.1 },
        )
        .loft(
          [
            [-16, 10, 3, 0, 9],
            [16, 10, 3, 0, 9],
          ],
          0x8d9bab,
        )
        .loft(
          [
            [18, 10, 9, 0, 11],
            [30, 8, 7, 0, 11],
          ],
          0xe4ddcd,
        )
        .loft(
          [
            [17.4, 8, 1.6, 0, 13],
            [18.2, 8, 1.6, 0, 13],
          ],
          0x8ff0ff,
          { glow: 1.3 },
        )
        .loft(
          [
            [28, 1.2, 14, 0, 18],
            [36, 1, 9, 0, 21],
          ],
          0xff7a2e,
        );
      for (const s of [1, -1]) {
        for (const k of [-16, 18])
          b.loft(
            [
              [k - 8, 5, 5],
              [k, 8, 8],
              [k + 9, 6, 6],
            ],
            0x47667c,
            { p: [17 * s, -1, 0] },
          )
            .cyl(2.6, 2.2, 1, 0x7fe9ff, { p: [17 * s, -1, k + 9.6], glow: 1.7 }, 10)
            .loft(
              [
                [k - 2, 12, 1.6],
                [k + 4, 12, 1.6],
              ],
              0x8d9bab,
              { p: [12 * s, -1, 0] },
            );
        for (let i = 0; i < 9; i++)
          b.loft(
            [
              [-22 + i * 4.6, 0.3, 1],
              [-20 + i * 4.6, 0.3, 1],
            ],
            0xffd79a,
            { p: [11 * s, 2.5, 0], glow: 1.15 },
          );
      }
      const g = assemble(b.geos(), mat);
      g.position.set(x, y, z);
      g.rotation.y = yaw ? Math.PI / 2 : 0;
      this.scene.add(g);
      const box = { x, z, hw: yaw ? 34 : 19, hd: yaw ? 19 : 34, y0: y - 9, h: y + 9.5, alive: true };
      const r = {
        name,
        g,
        mat,
        hp: OBJECTIVE.hp,
        max: OBJECTIVE.hp,
        top: y + 30,
        alive: true,
        pos: new THREE.Vector3(x, y, z),
        box,
        alert: 0,
      };
      box.reactor = r;
      this.boxes.push(box);
      this.reactors.push(r);
    });
  }
  // un transporte perdido se hunde en las nubes
  ruin(r, now) {
    r.hp = 0;
    r.alive = r.box.alive = false;
    r.box.reactor = null;
    r.mat.color.set(0x6b6470);
    if (now) r.g.visible = false;
    else r.fall = 0.01;
  }
  update(dt, focus) {
    this.time.value += dt;
    CLOCK.value += dt;
    this.puffs.sort(this.game.view.cam.position, dt);
    this.sky.material.uniforms.t.value += dt;
    this.sky.position.copy(this.game.view.cam.position);
    this.sun.target.position.copy(focus);
    this.sun.position.copy(focus).addScaledVector(SUN, 200);
    this.sun.position.y += 90;
    const f = this.scene.fog,
      k = 1 - Math.exp(-5 * dt),
      thick = this.game.player.fogged ? 1 : 0;
    f.near += ((thick ? 20 : 260) - f.near) * k;
    f.far += ((thick ? 560 : 1700) - f.far) * k;
    for (const r of this.reactors) {
      if (r.fall) {
        r.fall += dt;
        r.g.position.y -= r.fall * r.fall * 5 * dt;
        r.g.rotation.z += dt * 0.09;
        r.g.rotation.x += dt * 0.05;
        if (Math.random() < 6 * dt) {
          this.game.fx.explode(V.copy(r.g.position).add({ x: rand(-22, 22), y: rand(-6, 8), z: rand(-22, 22) }), 1.8);
          play('boom', r.g.position);
        }
        if (r.g.position.y < -50) {
          r.fall = 0;
          r.g.visible = false;
        }
      } else if (r.alive) {
        r.g.position.y = r.pos.y + Math.sin(this.time.value * 0.7 + r.pos.x) * 0.7;
        if (r.hp < r.max * 0.45 && Math.random() < 5 * dt)
          this.game.fx.add(1, r.pos.x + rand(-8, 8), r.pos.y + 9, r.pos.z + rand(-8, 8), 4, 8, 0, 4, 5, 1.3, [0.35, 0.3, 0.32], {
            to: [0.1, 0.09, 0.12],
            drag: 0.4,
          });
      }
    }
  }
}
const SHIPS = [
  ['Garza', -235, 92, -70, 0],
  ['Cóndor', 240, 100, -30, 0],
  ['Albatros', -20, 78, 330, 1],
];
const DECKS = [
  [-150, 72, 170],
  [165, 84, 160],
  [-330, 110, 120],
  [330, 70, -190],
  [-120, 64, -300],
  [130, 118, -330],
];
const SPOTS = [...SHIPS.map(([, x, y, z]) => [x, y, z]), ...DECKS];
