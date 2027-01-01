// ASPECTO REALISTA: materiales con brillo y relieve, luz tomada del cielo y terreno. Lo usa cada escenario que lo pide con `real`.
import * as THREE from 'three';
import { save } from './core.js';

// real lo fija la partida antes de crear nada: toon() y armor() devuelven entonces el material nuevo, sin contorno de tinta
export const LOOK = { real: false };
// polvo que se posa al pie de las construcciones: cada escenario pone el suyo
export const DUST = new THREE.Color(0.34, 0.2, 0.13);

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
export function solid({ win = null, seam = 1, box = false, ...o } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.2, ...o });
  if (win) m.defines = { ...m.defines, WIN: '' };
  if (box) m.defines = { ...m.defines, BOX: '' };
  if (fine()) m.defines = { ...m.defines, DETAIL: '' };
  m.userData.look = { uGrain: { value: grain() }, uWin: { value: new THREE.Vector2(...(win || [0, 0])) }, uSeam: { value: seam }, uDust: { value: DUST } };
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
#ifdef BOX
vO*=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
#endif
#endif`,
  );
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', `#include <common>\nvarying vec3 vO,vN; varying float vId; uniform sampler2D uGrain; uniform vec2 uWin; uniform float uSeam; uniform vec3 uDust; float seamK,dirt,glassK,litK,corr,ribs;\nfloat h1(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*4375.85); }\n${BUMP}`)
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
vec3 an=abs(vN); bool top=an.y>.6; vec2 u=top?vO.xz:an.x>an.z?vO.zy:vO.xy;
vec2 fw=fwidth(u); float aa=max(fw.x,fw.y);
diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.33))),diffuseColor.rgb,.66);
vec4 g1=texture2D(uGrain,u/38.+vId*7.), g2=texture2D(uGrain,(top?u/23.:vec2(u.x/13.,u.y/48.))+vId*3.);
dirt=mix(.72,g1.a*.55+g2.a*.6,.35+.65*step(.01,uSeam)); seamK=glassK=litK=corr=ribs=0.;
#ifdef DETAIL
vec2 q=u/vec2(5.6,4.4), c=floor(q), f=fract(q); if(h1(c+vId)>.6){ q.x*=2.; c.x=floor(q.x)+.5; f.x=fract(q.x); }
vec2 e=min(f,1.-f)*vec2(5.6,4.4);
seamK=(1.-smoothstep(.05,.05+aa*1.5,min(e.x,e.y)))*(1.-smoothstep(.25,.9,aa))*uSeam;
diffuseColor.rgb*=1.+(.13*h1(c+3.)-.07)*uSeam;
#endif
diffuseColor.rgb*=mix(.78,1.06,smoothstep(.34,.74,dirt))*(1.-seamK*.28)*mix(vec3(.88,.9,.95),vec3(1.22,1.16,1.06),vId);
#ifdef BOX
// contenedor: chapa ondulada, marco y puertas
{ float ends=step(.5,an.z), p=ends>.5?vO.x:vO.z; vec2 rim=vec2(min(vO.y,2.55-vO.y),ends>.5?1.25-abs(vO.x):3.1-abs(vO.z));
  float flat_=top?0.:step(.16,min(rim.x,rim.y)); corr=flat_*(1.-ends)*(1.-smoothstep(.1,.3,aa)); ribs=sin(p*22.)*.5+.5;
  float door=flat_*ends*(1.-smoothstep(.02,.05+aa,min(abs(abs(p)-.45),abs(p)))); diffuseColor.rgb*=mix(1.,.72+.36*ribs,corr)*(1.-.6*door)*(top?.8:1.)*mix(.8,1.,flat_); }
#else
diffuseColor.rgb=mix(diffuseColor.rgb,uDust,(1.-smoothstep(0.,7.,vO.y+dirt*5.))*.35);
#endif
#ifdef WIN
if(!top&&vO.y>uWin.x&&vO.y<uWin.y){ vec2 w=u/vec2(1.55,3.1), k=floor(w), r=fract(w);
  // bordes suavizados al tamaño del píxel: sin esto las fachadas lejanas chispean
  vec2 s=fw/vec2(1.55,3.1), e1=smoothstep(vec2(.13,.3)-s,vec2(.13,.3)+s,r)*(1.-smoothstep(vec2(.87,.78)-s,vec2(.87,.78)+s,r));
  float hole=e1.x*e1.y*step(.1,h1(vec2(k.y,vId*9.)));
  glassK=mix(hole,.34,smoothstep(.25,.7,aa));
  litK=hole*step(.965,h1(k+vId*31.))*(.35+.65*h1(k+5.))*(1.-smoothstep(.35,1.,aa));
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.018,.026,.04),glassK); }
#endif`,
    )
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(mix(.88,.5,smoothstep(.3,.8,dirt)),.1,glassK);')
    .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,.85,glassK);')
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n#ifdef DETAIL\nnormal=bump(normal,-vViewPosition,-seamK*.06-glassK*.05+ribs*corr*.05);\n#endif')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(1.,.62,.28)*litK*1.7;');
}

// ---------- terreno ----------
const SKY = [0.38, 0.41, 0.48];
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
vec4 t0=texture2D(uGrain,vW/2.9), t1=texture2D(uGrain,vW/46.), t2=texture2D(uGrain,mat2(.8,.6,-.6,.8)*vW/11.), t3=texture2D(uGrain,vW/640.+.31);
sandK=max(smoothstep(.46,.58,t3.a*.8+t1.a*.2+(t2.b-.4)*.08),smoothstep(480.,640.,length(vW)));
diffuseColor.rgb=mix(diffuseColor.rgb*(.7+.28*t1.a+.3*t2.a)*(.86+.28*t0.a),mix(uLow,uHigh,smoothstep(.25,.95,t3.g*.9+t1.b*.22+t2.b*.16)),sandK);
lean=((t1.xy-.5)*1.1+(t2.xy-.5)*.7)*mix(.035,1.,sandK)+(t0.xy-.5)*mix(.1,.22,sandK);`,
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
// piedra: color por altura o por manchas (strata) y relieve leído de la textura
export function stone({ strata = 1, scale = 1, sky = SKY, low, high, top }) {
  const m = new THREE.MeshLambertMaterial(),
    u = { uGrain: { value: grain() }, uLow: { value: new THREE.Color(...low) }, uHigh: { value: new THREE.Color(...high) }, uTop: { value: new THREE.Color(...top) }, uSky: { value: new THREE.Color(...sky) }, uStrata: { value: strata }, uScale: { value: scale } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO,vN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position; vN=normal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vO,vN; uniform sampler2D uGrain; uniform vec3 uLow,uHigh,uTop,uSky; uniform float uStrata,uScale; vec3 rock;`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
vec2 a1=abs(vN.x)>abs(vN.z)?vO.zy:vO.xy; vec4 r1=texture2D(uGrain,a1/vec2(260.,120.)/uScale), r2=texture2D(uGrain,vO.xz/150./uScale);
float layer=mix(r1.a,texture2D(uGrain,vec2(a1.x/900.,vO.y/85.)).a,uStrata); vec2 w1=(r1.xy-.5)*1.5, w2=(r2.xy-.5)*1.1; rock=(abs(vN.x)>abs(vN.z)?vec3(0.,w1.y,w1.x):vec3(w1.x,w1.y,0.))+vec3(w2.x,0.,w2.y);
diffuseColor.rgb=mix(mix(uLow,uHigh,smoothstep(.3,.7,layer)),uTop,smoothstep(.6,.88,abs(vN.y)))*(.72+.5*r1.a);`,
      )
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal+(viewMatrix*vec4(rock,0.)).xyz);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*uSky*(.55+.45*vN.y);');
  };
  return m;
}
// peñasco: una loma con crestas, mucho más natural que unos bloques. Va instanciado
export function crag(w, d, h, seed) {
  const g = new THREE.PlaneGeometry(1, 1, 30, 18),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2,
      v = p.getY(i) * 2,
      e = Math.max(0, 1 - Math.max(Math.hypot(u, v) ** 2.2, 0)),
      r = ridges(u * 1.5 + seed * 3, v * 0.9 + seed),
      k = Math.min(1, e * 1.45);
    p.setXYZ(i, (u * w) / 2 + (n2(u * 4 + seed, v * 4) - 0.5) * 2.5, k * k * (3 - 2 * k) * h * (0.3 + r * 0.75) - (1 - k) * 2, (-v * d) / 2 + (n2(u * 4, v * 4 + seed) - 0.5) * 2.5);
  }
  g.computeVertexNormals();
  return g;
}
// sierra alrededor de la zona de combate: crestas, mesetas y estratos
export function mountains({ near = 610, far = 1500, height = 330, step = 0.4, strata = 1, sky = SKY, low, high, top }) {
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
    h = h * (1 - step) + ((Math.floor(st) + Math.min(1, k * k * 2.4)) / 7) * step;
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
  const out = new THREE.Mesh(g, stone({ strata, sky, low, high, top }));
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
    // sin el desenfoque previo (0): con él, el cálculo se queda colgado para siempre en el teléfono emulado de Android
    skies.set(id, p.fromScene(s, 0, 1, 3000).texture);
    p.dispose();
    f.geometry.dispose();
    f.material.dispose();
  }
  return skies.get(id);
}

// núcleo de energía: brilla por el borde y por dentro sube el plasma
export function plasma(radius, height, color) {
  return new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, height, 24, 1, true),
    new THREE.ShaderMaterial({
      fog: false,
      uniforms: { t: CLOCK, uGrain: { value: grain() }, k: { value: new THREE.Color(color) } },
      vertexShader: 'varying vec3 n,e; varying vec2 u; void main(){ u=uv; vec4 m=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); e=normalize(-m.xyz); gl_Position=projectionMatrix*m; }',
      fragmentShader: `varying vec3 n,e; varying vec2 u; uniform float t; uniform vec3 k; uniform sampler2D uGrain;
      void main(){ float a=texture2D(uGrain,vec2(u.x*2.,u.y*.9-t*.22)).a, b=texture2D(uGrain,vec2(u.x*3.+.4,u.y*1.7-t*.5)).a, f=abs(dot(n,e));
        float v=smoothstep(.35,.75,a*.6+b*.5); gl_FragColor=vec4(k*(.25+1.5*v*v+.5*f*f)+vec3(.9)*pow(v*f,5.),1.); }`,
    }),
  );
}
export const CLOCK = { value: 0 }; // reloj común de lo que se mueve solo en el sombreador

// ---------- nubes ----------
// cada nube son decenas de copos blandos siempre de cara a la cámara. rows: [x, y, z, radio, altura dentro de la nube de 0 a 1, lado al sol de -1 a 1]
let puffTile;
function puffTexture() {
  if (puffTile) return puffTile;
  const n = 128,
    d = new Uint8Array(n * n * 4),
    f = (x, y) => n2(x, y) * 0.58 + n2(x * 2.1 + 7, y * 2.1) * 0.28 + n2(x * 4.3, y * 4.3 + 3) * 0.14;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = (x / (n - 1)) * 2 - 1,
        v = (y / (n - 1)) * 2 - 1,
        r = Math.hypot(u, v),
        k = f(x / 17 + 3, y / 17 + 9),
        a = Math.max(0, Math.min(1, (1 - r) * 1.45 + (k - 0.5) * 1.5 - 0.1)) * Math.min(1, Math.max(0, (1 - r) * 7));
      // rg: hacia dónde mira el copo; b: bultos; a: opacidad
      d.set([(u * 0.5 + 0.5) * 255, (v * 0.5 + 0.5) * 255, Math.min(255, k * 255), a * a * (3 - 2 * a) * 255], (y * n + x) * 4);
    }
  puffTile = new THREE.DataTexture(d, n, n);
  puffTile.magFilter = THREE.LinearFilter;
  puffTile.minFilter = THREE.LinearMipmapLinearFilter;
  puffTile.generateMipmaps = true;
  puffTile.needsUpdate = true;
  return puffTile;
}
export function clouds(rows, { sun, lit, shade, haze, far }) {
  const g = new THREE.InstancedBufferGeometry(),
    q = new THREE.PlaneGeometry(2, 2),
    n = rows.length,
    at = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4),
    tone = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
  g.index = q.index;
  g.setAttribute('position', q.attributes.position);
  g.setAttribute('at', at);
  g.setAttribute('tone', tone);
  g.instanceCount = n;
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uPuff: { value: puffTexture() }, sun: { value: sun }, lit: { value: new THREE.Color(...lit) }, shade: { value: new THREE.Color(...shade) }, haze: { value: haze }, far: { value: far } },
      vertexShader: `attribute vec4 at; attribute vec3 tone; uniform vec3 sun; varying vec2 u,c; varying vec3 k,s; varying float d;
      void main(){ vec4 m=viewMatrix*vec4(at.xyz,1.); d=-m.z; float a=tone.z*6.2832; vec2 p=position.xy; u=p*.5+.5; mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a)); c=vec2(cos(a),sin(a));
        s=(viewMatrix*vec4(sun,0.)).xyz; m.xy+=R*p*at.w; k=tone; gl_Position=projectionMatrix*m; }`,
      // se abre al acercarse la cámara para no tapar el combate
      fragmentShader: `uniform sampler2D uPuff; uniform vec3 lit,shade,haze; uniform float far; varying vec2 u,c; varying vec3 k,s; varying float d;
      void main(){ vec4 t=texture2D(uPuff,u); float a=t.a*smoothstep(14.,70.,d); if(a<.01) discard;
        vec2 n=mat2(c.x,c.y,-c.y,c.x)*(t.rg*2.-1.); float z=sqrt(max(0.,1.-dot(n,n))), l=dot(vec3(n,z),s)*.18+k.y*.36+k.x*.42+.2+(t.b-.5)*.3;
        vec3 o=mix(shade,lit,smoothstep(.05,.95,l)); o+=lit*pow(max(0.,-s.z),3.)*(.16+.16*k.y);
        gl_FragColor=vec4(mix(o,haze,smoothstep(far*.2,far,d)*.85),a*.8); }`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = -1; // antes que humo y disparos
  // se mezclan bien solo de atrás hacia delante: se reordenan unas pocas veces por segundo
  const order = rows.map((r) => ({ r, d: 0 }));
  let wait = 0;
  m.sort = (eye, dt = 1) => {
    if ((wait -= dt) > 0) return;
    wait = 0.15;
    for (const o of order) o.d = (o.r[0] - eye.x) ** 2 + (o.r[1] - eye.y) ** 2 + (o.r[2] - eye.z) ** 2;
    order.sort((a, b) => b.d - a.d);
    order.forEach(({ r }, i) => {
      at.setXYZW(i, r[0], r[1], r[2], r[3]);
      tone.setXYZ(i, r[4], r[5], r[6]);
    });
    at.needsUpdate = tone.needsUpdate = true;
  };
  return m;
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
