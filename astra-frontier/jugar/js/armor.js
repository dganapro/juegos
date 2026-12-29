// BLINDAJE: material de los robots. Paneles, remaches, metal que refleja el entorno, polvo, quemaduras y cañones calientes.
// Todo se calcula en el sombreador: no añade geometría, imágenes ni llamadas de dibujo.
import * as THREE from 'three';
import { toon } from './gfx.js';
import { save } from './core.js';
import { LOOK, METAL } from './look.js';

// clases de superficie que lee el sombreador
export const FINISH = { main: 0, second: 0, accent: 0, metal: 1, dark: 2, glass: 3 };

// ruido repetible en una textura 3D: una lectura en lugar de ocho cálculos por píxel. Sin Math.random, para no mover el azar de la partida
const N = 32;
const noise = (() => {
  const a = new Uint8Array(N ** 3);
  let s = 20261227;
  for (let i = 0; i < a.length; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) | 0;
    a[i] = s >>> 24;
  }
  const t = new THREE.Data3DTexture(a, N, N, N);
  t.format = THREE.RedFormat;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
})();

const VERT_HEAD = `#include <common>
varying vec3 vRp; varying vec3 vRn;
#ifdef RIG
attribute vec2 ao; attribute vec2 fin; varying vec2 vAo; varying vec2 vFin;
#endif`;
const VERT = `#include <begin_vertex>
vRp=position; vRn=normal;
#ifdef RIG
vAo=ao; vFin=fin;
#endif`;
const FRAG_HEAD = `#include <common>
uniform highp sampler3D uNoise; uniform float uPanel,uHurt; uniform vec2 uHeat;
varying vec3 vRp; varying vec3 vRn;
#ifdef RIG
varying vec2 vAo; varying vec2 vFin;
#endif
float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return texture(uNoise,(i+f+.5)/${N}.).r; }
float h2(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*4375.85); }`;
const COLOR = `#include <color_fragment>
float occ=1., small=0., kind=0., barrel=0.;
vec3 raw=diffuseColor.rgb*1.7+.02; // metal que asoma al saltar la pintura
#ifdef RIG
raw=vec3(.36,.39,.44); occ=vAo.x; small=step(.5,vAo.y); kind=floor(vFin.x+.5); barrel=vFin.y;
#endif
float paint=step(kind,.5), bare=step(abs(kind-1.),.5), glass=step(2.5,kind), scar=0., ember=0.;
float grime=n3(vRp*vec3(2.6,.7,2.6)+3.);
// paneles alineados con cada cara: hiladas desplazadas para que no parezcan una rejilla, y cada placa con su tono
vec3 q=vRp*uPanel, an=abs(vRn);
vec2 uv=an.y>max(an.x,an.z)?vec2(abs(q.x),q.z):an.x>an.z?q.zy:vec2(abs(q.x),q.y);
vec2 fw2=fwidth(uv); float fw=max(fw2.x,fw2.y), near=paint*(1.-small)*(1.-smoothstep(.03,.1,fw));
uv.x+=h2(vec2(floor(uv.y),3.))*.8;
vec2 cell=floor(uv), f=fract(uv), size=vec2(1.); float h=h2(cell);
if(h>.74){ f.x*=2.; cell.x+=floor(f.x)*.5; f.x=fract(f.x); size.x=.5; }
else if(h<.3){ f.y*=2.; cell.y+=floor(f.y)*.5; f.y=fract(f.y); size.y=.5; }
float tone=h2(cell+7.);
diffuseColor.rgb*=mix(1.,.86+.22*tone,paint);
diffuseColor.rgb*=mix(.34,1.,smoothstep(0.,.95,occ))*mix(.84,1.04,grime);
#ifdef DETAIL
vec2 e2=min(f,1.-f)*size; float ed=min(e2.x,e2.y);
float seam=(1.-smoothstep(.004,.004+fw,ed))*near;
float lip=(1.-smoothstep(.016,.016+fw,ed))*near*step(.5,f.y);
diffuseColor.rgb*=1.+lip*.16;
diffuseColor.rgb*=1.-seam*.66;
float bolt=(1.-smoothstep(.012,.012+fw*.7,length(e2-.05)))*near*step(.62,tone);
diffuseColor.rgb=mix(diffuseColor.rgb,raw,bolt*.8);
// rótulo técnico en algunas placas: tres renglones diminutos
vec2 tag=(f*size-vec2(.1,.1))/vec2(.13,.018);
if(tone>.8&&size.x>.6&&tag.x>0.&&tag.x<1.&&tag.y>0.&&tag.y<5.&&mod(floor(tag.y),2.)<.5&&tag.x<.5+.5*h2(floor(tag.yy)+cell))
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.06,.07,.1),near*.65);
// chorretes que bajan de las juntas y pintura saltada en aristas
float drip=n3(vec3(vRp.x*7.,vRp.y*.55,vRp.z*7.));
diffuseColor.rgb*=1.-smoothstep(.52,.8,drip)*(1.-an.y)*.38*max(paint,bare);
float chip=n3(vRp*9.)*.72+n3(vRp*23.)*.28;
float worn=paint*max(small*smoothstep(.5,.53,chip),smoothstep(.74,.76,chip)*.7*near*(1.-smoothstep(.03,.13,ed)));
diffuseColor.rgb=mix(diffuseColor.rgb,raw,worn*.85); bare=max(bare,worn*.8);
#endif
#ifdef RIG
// polvo del suelo en pies y espinillas
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.33,.3),(1.-smoothstep(-8.6,-5.4,vRp.y+grime*1.6))*.5);
#endif
// daño recibido: la chapa se tizna por zonas y las heridas graves quedan al rojo
if(uHurt>.02){
  float wound=n3(vRp*uPanel*.95+11.)*.7+n3(vRp*uPanel*3.1)*.3, lim=.92-uHurt*.43;
  scar=smoothstep(lim-.1,lim+.02,wound)*(1.-glass);
  ember=smoothstep(lim+.04,lim+.12,wound)*smoothstep(.4,.8,uHurt)*(1.-smoothstep(.02,.09,abs(n3(vRp*uPanel*8.)-.5)));
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.028,.026,.03),scar*.86); bare*=1.-scar;
}`;
const LIGHT = `vec3 eye=normalize(vViewPosition); float facing=clamp(dot(normal,eye),0.,1.);
// entorno dibujado: suelo oscuro, horizonte claro y cielo, con el corte duro del cromo de anime
vec3 bounce=inverseTransformDirection(reflect(-eye,normal),viewMatrix); float sky=bounce.y+(grime-.5)*.3;
vec3 env=mix(vec3(.04,.055,.09),vec3(.17,.2,.26),smoothstep(-.8,-.03,sky));
env=mix(env,vec3(.8,.92,1.),smoothstep(-.02,.07,sky)); env=mix(env,vec3(.2,.36,.52),smoothstep(.12,.7,sky));
float lit=clamp(dot(outgoingLight,vec3(.6)),.25,1.)*occ, gloss=pow(1.-facing,4.);
outgoingLight=mix(outgoingLight,env*lit*1.25,bare*.7);
outgoingLight+=env*lit*(paint*(1.-bare)*(.05+gloss*.35)+glass*(.4+gloss*.6)+step(1.5,kind)*(1.-glass)*.09)*(1.-scar);
float rim=pow(1.-facing,3.5);
outgoingLight+=vec3(.25,.62,.75)*step(.32,rim)*RIM*occ;
outgoingLight+=vec3(2.2,.6,.1)*ember;
float hot=barrel<1.5?uHeat.x*barrel:uHeat.y*(barrel-2.);
outgoingLight+=mix(vec3(.9,.1,.01),vec3(2.2,1.1,.4),hot)*hot*hot;
#include <opaque_fragment>`;

function patch(s) {
  Object.assign(s.uniforms, this.userData.u);
  s.vertexShader = s.vertexShader.replace('#include <common>', VERT_HEAD).replace('#include <begin_vertex>', VERT);
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', FRAG_HEAD)
    .replace('#include <color_fragment>', COLOR)
    .replace('#include <opaque_fragment>', LIGHT);
}

// en un escenario realista la luz del cielo ya da los reflejos: sobra el entorno dibujado
function plate(s) {
  patch.call(this, s);
  s.fragmentShader = METAL(s.fragmentShader);
}

const fine = () => save.settings.quality !== 'baja';
// panel: placas por metro. rim: fuerza de la luz de contorno (los enemigos no la llevan).
// rig: el modelo trae oclusión y acabado por vértice; USE_SKINNING no sirve porque Three.js solo lo define en el de vértices
export function armor({ panel = 0.5, rim = 0, rig = false, ...o } = {}) {
  const m = LOOK.real ? new THREE.MeshStandardMaterial({ vertexColors: true, ...o }) : toon(o);
  m.defines ||= {};
  m.userData.u = {
    uNoise: { value: noise },
    uPanel: { value: panel },
    uHurt: { value: 0 },
    uHeat: { value: new THREE.Vector2() },
  };
  m.defines.RIM = rim.toFixed(2);
  if (rig) m.defines.RIG = '';
  if (fine()) m.defines.DETAIL = '';
  m.onBeforeCompile = LOOK.real ? plate : patch;
  return m;
}
// 0 = intacto, 1 = a punto de caer
export const hurt = (m, k) => (m.userData.u.uHurt.value = k);
// en calidad baja se quitan juntas, remaches y desconchones; el cambio se aplica al momento
export function tune(m) {
  if (fine() === 'DETAIL' in m.defines) return;
  if (fine()) m.defines.DETAIL = '';
  else delete m.defines.DETAIL;
  m.needsUpdate = true;
}
// los enemigos llegan en mitad del combate: su sombreador se compila al cargar la misión
export function warmArmor(scene) {
  const g = new THREE.BufferGeometry();
  for (const n of ['position', 'normal', 'color']) g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(9), 3));
  const m = new THREE.Mesh(g, armor({ emissive: 0xffffff, emissiveIntensity: 0 }));
  m.frustumCulled = false;
  m.onAfterRender = () => (m.visible = false);
  scene.add(m);
}
