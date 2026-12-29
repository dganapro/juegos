// ASPECTO REALISTA: materiales con brillo y relieve, luz tomada del cielo y terreno. Lo usa cada escenario que lo pide con `real`.
import * as THREE from 'three';
import { save } from './core.js';

// real lo fija la partida antes de crear nada: toon() y armor() devuelven entonces el material nuevo, sin contorno de tinta
export const LOOK = { real: false };

// relieve repetible con niveles de detalle: rg, inclinación; b, altura; a, manchas grandes. Una lectura en lugar de decenas de cálculos
let tile;
export function grain() {
  if (tile) return tile;
  const n = 512,
    h = new Float32Array(n * n),
    d = new Uint8Array(n * n * 4),
    G = {};
  let s = 5;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const noise = (x, y, c) => {
    const L = (G[c] ||= Float32Array.from({ length: c * c }, rnd)),
      X = (x / n) * c,
      Y = (y / n) * c,
      i = X | 0,
      j = Y | 0,
      e = (t) => t * t * (3 - 2 * t),
      f = e(X - i),
      k = e(Y - j),
      a = (p, q) => L[(q % c) * c + (p % c)];
    return (a(i, j) * (1 - f) + a(i + 1, j) * f) * (1 - k) + (a(i, j + 1) * (1 - f) + a(i + 1, j + 1) * f) * k;
  };
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const wind = Math.sin(((x * 3 + y * 11) / n) * 6.2832 + noise(x, y, 6) * 12) * 0.5 + 0.5;
      h[y * n + x] = wind ** 1.6 * 5 * (0.35 + noise(x, y, 5)) + noise(x, y, 16) * 5 + noise(x, y, 40) * 2.2 + noise(x, y, 128) * 1.1;
    }
  const H = (x, y) => h[((y + n) % n) * n + ((x + n) % n)];
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const a = (H(x - 1, y) - H(x + 1, y)) * 0.9,
        b = (H(x, y - 1) - H(x, y + 1)) * 0.9,
        l = Math.hypot(a, b, 1),
        m = noise(x, y, 8) * 0.5 + noise(x, y, 24) * 0.3 + noise(x, y, 64) * 0.2;
      d.set([((a / l) * 0.5 + 0.5) * 255, ((b / l) * 0.5 + 0.5) * 255, Math.min(255, H(x, y) * 18), m * 255], (y * n + x) * 4);
    }
  tile = new THREE.DataTexture(d, n, n);
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping;
  tile.magFilter = THREE.LinearFilter;
  tile.minFilter = THREE.LinearMipmapLinearFilter;
  tile.generateMipmaps = true;
  tile.anisotropy = 4;
  tile.needsUpdate = true;
  return tile;
}

const BUMP = `vec3 bump(vec3 n,vec3 p,float h){ vec3 a=dFdx(p),b=dFdy(p),r1=cross(b,n),r2=cross(n,a); float d=dot(a,r1); return normalize(abs(d)*n-sign(d)*(dFdx(h)*r1+dFdy(h)*r2)+1e-9); }`;
const fine = () => save.settings.quality !== 'baja';

// ---------- construcciones ----------
// chapa y hormigón: placas, chorretes, óxido abajo y, con `win`, ventanas entre esas dos alturas
export function solid({ win = null, seam = 1, ...o } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.2, ...o });
  if (win) m.defines = { ...m.defines, WIN: '' };
  if (fine()) m.defines = { ...m.defines, DETAIL: '' };
  m.userData.look = { uGrain: { value: grain() }, uWin: { value: new THREE.Vector2(...(win || [0, 0])) }, uSeam: { value: seam } };
  m.onBeforeCompile = buildings;
  return m;
}
function buildings(s) {
  Object.assign(s.uniforms, this.userData.look);
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO,vN; varying float vId;').replace(
    '#include <begin_vertex>',
    `#include <begin_vertex>
vO=position; vN=normal; vId=0.;
#ifdef USE_INSTANCING
vId=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9,78.2)))*437.5);
#endif`,
  );
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', `#include <common>\nvarying vec3 vO,vN; varying float vId; uniform sampler2D uGrain; uniform vec2 uWin; uniform float uSeam; float seamK,dirt,glassK,litK;\nfloat h1(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*4375.85); }\n${BUMP}`)
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
vec3 an=abs(vN); bool top=an.y>.6; vec2 u=top?vO.xz:an.x>an.z?vO.zy:vO.xy;
vec2 fw=fwidth(u); float aa=max(fw.x,fw.y);
diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.33))),diffuseColor.rgb,.66);
vec4 g1=texture2D(uGrain,u/38.+vId*7.), g2=texture2D(uGrain,vec2(u.x/9.,u.y/70.)+vId*3.);
dirt=mix(.72,g1.a*.55+g2.a*.6,.35+.65*step(.01,uSeam)); seamK=glassK=litK=0.;
#ifdef DETAIL
vec2 q=u/vec2(5.6,4.4), c=floor(q), f=fract(q); if(h1(c+vId)>.6){ q.x*=2.; c.x=floor(q.x)+.5; f.x=fract(q.x); }
vec2 e=min(f,1.-f)*vec2(5.6,4.4);
seamK=(1.-smoothstep(.05,.05+aa*1.5,min(e.x,e.y)))*(1.-smoothstep(.25,.9,aa))*uSeam;
diffuseColor.rgb*=1.+(.13*h1(c+3.)-.07)*uSeam;
#endif
diffuseColor.rgb*=mix(.55,1.08,smoothstep(.32,.78,dirt))*(1.-seamK*.28);
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.2,.13),(1.-smoothstep(0.,8.,vO.y+dirt*6.))*.42);
#ifdef WIN
if(!top&&vO.y>uWin.x&&vO.y<uWin.y){ vec2 w=u/vec2(1.55,3.1), k=floor(w), r=fract(w);
  float hole=step(.13,r.x)*step(r.x,.87)*step(.3,r.y)*step(r.y,.78)*step(.24,h1(vec2(k.y,floor(u.x/12.)+vId*9.)));
  glassK=mix(hole,.3,smoothstep(.3,.9,aa));
  litK=hole*step(.94,h1(k+vId*31.))*(.35+.65*h1(k+5.))*(1.-smoothstep(.35,1.,aa));
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.018,.026,.04),glassK); }
#endif`,
    )
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(mix(.88,.5,smoothstep(.3,.8,dirt)),.1,glassK);')
    .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,.85,glassK);')
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n#ifdef DETAIL\nnormal=bump(normal,-vViewPosition,-seamK*.06-glassK*.05);\n#endif')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(1.,.62,.28)*litK*1.7;');
}

// ---------- terreno ----------
const SKY = [0.27, 0.31, 0.38];
// losas con arena arrastrada por el viento. El suelo llena media pantalla: por eso va sin reflejos y con la luz del cielo fija (sky)
export function ground(maps, colors, sky = SKY) {
  const m = new THREE.MeshLambertMaterial({ ...maps, emissive: 0xffffff, emissiveIntensity: 0.35 });
  const u = { uGrain: { value: grain() }, uLow: { value: new THREE.Color(...colors[0]) }, uHigh: { value: new THREE.Color(...colors[1]) }, uSky: { value: new THREE.Color(...sky) } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vW; uniform sampler2D uGrain; uniform vec3 uLow,uHigh,uSky; float sandK; vec2 lean;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
vec4 t1=texture2D(uGrain,vW/46.), t2=texture2D(uGrain,mat2(.8,.6,-.6,.8)*vW/11.), t3=texture2D(uGrain,vW/640.+.31);
sandK=max(smoothstep(.46,.58,t3.a*.8+t1.a*.2+(t2.b-.4)*.08),smoothstep(480.,640.,length(vW)));
diffuseColor.rgb=mix(diffuseColor.rgb*vec3(1.1,1.,.9)*(.62+.5*t1.a),mix(uLow,uHigh,smoothstep(.25,.95,t3.g*.9+t1.b*.22+t2.b*.16)),sandK);
lean=((t1.xy-.5)*1.1+(t2.xy-.5)*.7)*mix(.035,1.,sandK);`,
      )
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize((viewMatrix*vec4(normalize(vec3(lean.x,.62,lean.y)),0.)).xyz);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance=totalEmissiveRadiance*(1.-sandK)+diffuseColor.rgb*uSky;');
  };
  return m;
}

const h2 = (x, y) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const n2 = (x, y) => {
  const i = Math.floor(x),
    j = Math.floor(y),
    e = (t) => t * t * (3 - 2 * t),
    f = e(x - i),
    k = e(y - j);
  return (h2(i, j) * (1 - f) + h2(i + 1, j) * f) * (1 - k) + (h2(i, j + 1) * (1 - f) + h2(i + 1, j + 1) * f) * k;
};
const ridges = (x, y) => {
  let a = 0,
    w = 0.5,
    q = 1;
  for (let i = 0; i < 6; i++) {
    const v = 1 - Math.abs(2 * n2(x, y) - 1);
    a += v * v * w * q;
    q = v;
    x = x * 2.03 + 5;
    y = y * 2.03 + 9;
    w *= 0.52;
  }
  return a;
};
// sierra alrededor de la zona de combate: crestas, mesetas y estratos
export function mountains({ near = 610, far = 1500, height = 330, low, high, top }) {
  const nx = 420,
    ny = 46,
    g = new THREE.PlaneGeometry(1, 1, nx, ny),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = ((i % (nx + 1)) / nx) * Math.PI * 2 * (i % (nx + 1) === nx ? 0 : 1),
      v = p.getY(i) + 0.5,
      R = near + v * (far - near),
      x = Math.cos(u) * R,
      z = Math.sin(u) * R,
      e = Math.min(1, v * 2.4);
    let h = ridges(x * 0.0036 + 40, z * 0.0036 + 40);
    // mesetas: parte de la altura se queda en escalones
    const st = h * 7,
      k = st - Math.floor(st);
    h = h * 0.6 + ((Math.floor(st) + Math.min(1, k * k * 2.4)) / 7) * 0.4;
    p.setXYZ(i, x, Math.max(-3, e * e * (3 - 2 * e) * (h * height - 20) - 4), z);
  }
  g.computeVertexNormals();
  // la primera y la última columna son la misma línea: sin igualarlas se vería una costura
  const n = g.attributes.normal;
  for (let r = 0; r <= ny; r++) {
    const a = r * (nx + 1),
      b = a + nx,
      x = n.getX(a) + n.getX(b),
      y = n.getY(a) + n.getY(b),
      z = n.getZ(a) + n.getZ(b),
      l = Math.hypot(x, y, z) || 1;
    n.setXYZ(a, x / l, y / l, z / l);
    n.setXYZ(b, x / l, y / l, z / l);
  }
  const m = new THREE.MeshLambertMaterial(),
    u = { uGrain: { value: grain() }, uLow: { value: new THREE.Color(...low) }, uHigh: { value: new THREE.Color(...high) }, uTop: { value: new THREE.Color(...top) }, uSky: { value: new THREE.Color(...SKY) } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO,vN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position; vN=normal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vO,vN; uniform sampler2D uGrain; uniform vec3 uLow,uHigh,uTop,uSky; float rock;\n${BUMP}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
vec2 a1=abs(vN.x)>abs(vN.z)?vO.zy:vO.xy; vec4 r1=texture2D(uGrain,a1/vec2(260.,120.)), r2=texture2D(uGrain,vO.xz/150.);
float layer=texture2D(uGrain,vec2(a1.x/900.,vO.y/85.)).a; rock=(r1.b*7.+r2.b*4.)*mix(1.,.3,smoothstep(500.,1100.,length(vViewPosition)));
diffuseColor.rgb=mix(mix(uLow,uHigh,smoothstep(.3,.7,layer)),uTop,smoothstep(.6,.88,abs(vN.y)))*(.72+.5*r1.a);`,
      )
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=bump(normal,-vViewPosition,rock);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*uSky*(.55+.45*vN.y);');
  };
  const out = new THREE.Mesh(g, m);
  out.frustumCulled = false;
  return out;
}

// ---------- luz del cielo ----------
// el propio cielo del escenario ilumina y se refleja. Se calcula una vez por escenario y se guarda
const skies = new Map();
export function skylight(id, renderer, sky, floor) {
  if (!skies.has(id)) {
    const s = new THREE.Scene(),
      f = new THREE.Mesh(new THREE.CircleGeometry(2000, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: floor })),
      p = new THREE.PMREMGenerator(renderer);
    f.position.y = -40;
    s.add(new THREE.Mesh(sky.geometry, sky.material), f);
    skies.set(id, p.fromScene(s, 0.01, 1, 3000).texture);
    p.dispose();
    f.geometry.dispose();
    f.material.dispose();
  }
  return skies.get(id);
}

// robots y enemigos: el mismo blindaje de armor.js con brillo de metal y relieve en las juntas
export const METAL = (f) => {
  const i = f.indexOf('vec3 eye=normalize(vViewPosition)'),
    j = f.indexOf('#include <opaque_fragment>');
  return (f.slice(0, i) + `outgoingLight+=vec3(2.2,.6,.1)*ember; float hot=barrel<1.5?uHeat.x*barrel:uHeat.y*(barrel-2.);
outgoingLight+=mix(vec3(.9,.1,.01),vec3(2.2,1.1,.4),hot)*hot*hot;\n` + f.slice(j))
    .replace('#include <common>', `#include <common>\n${BUMP}`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(mix(mix(.62,.36,grime)+scar*.3,.3,bare),.06,glass);')
    .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=max(mix(.14,.95,bare),glass*.9);')
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n#ifdef DETAIL\nnormal=bump(normal,-vViewPosition,-seam*.03);\n#endif');
};
