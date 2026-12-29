// IMPACTO: restos que saltan, ondas de choque en 3D y explosiones por etapas. Tres llamadas de dibujo como máximo.
import * as THREE from 'three';
import { save, rand, pick } from './core.js';
import { AIR } from './gfx.js';

const MAXD = 150;
const MAXW = 8;
const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const S = new THREE.Vector3();
const P = new THREE.Vector3();
const C = new THREE.Color();
const FLAT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
// blindaje oscuro, placa violeta y hueso: los colores de la flota enemiga
const HULL = [0x2a2540, 0x37304f, 0x4b4468, 0xcfc4a8];
const EMBER = new THREE.Color(2.4, 0.9, 0.25);
const SOOT = [0.1, 0.085, 0.09];
const DETAIL = { baja: 0.45, media: 0.75, alta: 1 };

export const detail = () => DETAIL[save.settings.quality] ?? 1;
// "Reducir destellos": quita los estallidos de pantalla y suaviza las ondas
export const calm = () => !!save.settings.calm;

// fragmento de blindaje: cuña irregular de seis caras
function shard() {
  const g = new THREE.TetrahedronGeometry(1, 0);
  g.scale(1, 0.38, 0.72);
  return g;
}
const shardMat = new THREE.MeshLambertMaterial({ flatShading: true });
const waveMat = new THREE.MeshBasicMaterial({
  transparent: true,
  depthWrite: false,
  fog: false,
  side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending,
});

// se dibuja vacío una vez para que el sombreador se compile al cargar y no en el primer impacto
export function warm(m) {
  m.count = 0;
  m.cold = true;
  m.onAfterRender = () => (m.cold = false);
}

export class Blast {
  constructor(scene, fx) {
    this.fx = fx;
    this.later = [];
    this.bits = Array.from({ length: MAXD }, () => ({
      life: 0,
      p: new THREE.Vector3(),
      v: new THREE.Vector3(),
      q: new THREE.Quaternion(),
      axis: new THREE.Vector3(),
    }));
    this.head = 0;
    this.mesh = new THREE.InstancedMesh(shard(), shardMat, MAXD);
    this.mesh.setColorAt(0, C.set(1, 1, 1));
    this.waves = Array.from({ length: MAXW }, () => ({ life: 0, p: new THREE.Vector3(), q: new THREE.Quaternion() }));
    this.wHead = 0;
    this.rings = new THREE.InstancedMesh(new THREE.RingGeometry(0.94, 1, 72), waveMat, MAXW);
    this.rings.setColorAt(0, C.set(1, 1, 1));
    this.rings.renderOrder = 4;
    for (const m of [this.mesh, this.rings]) {
      m.frustumCulled = false;
      warm(m);
      scene.add(m);
    }
  }

  // trozos de casco: los que arden dejan estela de humo
  debris(v, n, size = 1, speed = 40, up = 8) {
    n = Math.round(n * detail());
    for (let i = 0; i < n; i++) {
      const b = this.bits[this.head];
      this.head = (this.head + 1) % MAXD;
      b.p.copy(v);
      b.v
        .set(rand(-1, 1), rand(-0.7, 1), rand(-1, 1))
        .normalize()
        .multiplyScalar(speed * rand(0.45, 1.15));
      b.v.y += up;
      b.q.set(rand(-1, 1), rand(-1, 1), rand(-1, 1), 1).normalize();
      b.axis.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize();
      b.spin = rand(5, 16);
      b.s = size * rand(0.4, 1.3);
      b.life = b.max = rand(1, 2.1);
      b.hot = i % 3 === 0;
      b.smoke = 0;
      b.c = pick(HULL);
    }
  }

  // onda de choque con volumen: tendida en el suelo o inclinada en el aire
  wave(v, size, color, life = 0.7, tilt = 0) {
    const w = this.waves[this.wHead];
    this.wHead = (this.wHead + 1) % MAXW;
    w.p.copy(v);
    w.q.copy(FLAT);
    if (tilt) w.q.premultiply(Q.setFromEuler(new THREE.Euler(rand(-tilt, tilt), 0, rand(-tilt, tilt))));
    w.size = size;
    w.c = color;
    w.life = w.max = life;
  }

  // estallido completo: destello, bola de fuego, restos, onda y réplicas
  explode(v, s, hot) {
    const fx = this.fx;
    const k = detail();
    const big = s >= 1.6;
    fx.flash(v, 22 * s, [3, 2.2, 1.2], 0.16);
    fx.ring(v, 18 * s, hot, 0.45);
    if (s >= 0.8 && !calm()) fx.star(v, 15 * s, [3, 2.7, 2], 0.13);
    // núcleo claro que se apaga en hollín
    const n = Math.round((9 + s * 5) * Math.max(0.6, k));
    for (let i = 0; i < n; i++) {
      const a = rand(6.28);
      const e = rand(-1, 1);
      const sp = rand(4, 17) * s;
      fx.add(
        1,
        v.x + rand(-s, s),
        v.y + rand(-s, s),
        v.z + rand(-s, s),
        Math.cos(a) * sp,
        e * sp + 3,
        Math.sin(a) * sp,
        rand(3, 6) * s,
        7 * s,
        rand(0.35, 0.8),
        i % 3 ? hot : [2.8, 2.1, 0.9],
        { to: SOOT, drag: 2.6 },
      );
    }
    fx.spark(v, Math.round((10 + s * 6) * k), [2.6, 1.7, 0.6], 46 * Math.sqrt(s), Math.sqrt(s));
    if (s < 0.8) return;
    // cerca del suelo la explosión levanta un anillo de polvo
    if (v.y - AIR.floor < 13 * s) fx.skirt(v.x, AIR.floor, v.z, Math.min(2.4, 0.7 + s * 0.45));
    this.debris(v, 3 + s * 4, 0.55 + s * 0.4, 34 * Math.sqrt(s));
    if (!big) return;
    this.wave(v, 24 * s, hot, 0.55 + s * 0.06, 0.5);
    // columna de humo que queda flotando
    for (let i = 0; i < Math.round(8 * k); i++)
      fx.add(
        1,
        v.x + rand(-2, 2) * s,
        v.y + rand(-1, 2) * s,
        v.z + rand(-2, 2) * s,
        rand(-3, 3),
        rand(4, 15),
        rand(-3, 3),
        rand(4, 6.5) * s,
        3 * s,
        rand(2, 3.6),
        [0.3, 0.22, 0.2],
        { to: SOOT, drag: 0.9 },
      );
    // réplicas: el casco sigue reventando un instante después
    const at = v.clone();
    for (let i = 1; i <= Math.round(2 * k); i++)
      this.later.push({
        t: i * 0.11 + rand(0.05),
        fn: () => {
          P.set(rand(-1, 1), rand(-0.6, 1), rand(-1, 1)).multiplyScalar(5 * s).add(at);
          fx.flash(P, 10 * s, [3, 1.9, 0.8], 0.1);
          this.fire(P, 4, s * 0.55, hot);
          fx.spark(P, 6, [2.6, 1.7, 0.6], 40, 1);
        },
      });
  }
  fire(v, n, s, hot) {
    for (let i = 0; i < n; i++)
      this.fx.add(
        1,
        v.x,
        v.y,
        v.z,
        rand(-9, 9) * s,
        rand(-5, 12) * s,
        rand(-9, 9) * s,
        rand(3, 6) * s,
        8 * s,
        rand(0.3, 0.6),
        i % 2 ? hot : [2.8, 2.1, 0.9],
        { to: SOOT, drag: 2.4 },
      );
  }

  update(dt) {
    if (this.later.length) {
      const due = [];
      for (const l of this.later) if ((l.t -= dt) <= 0) due.push(l);
      if (due.length) {
        this.later = this.later.filter((l) => l.t > 0);
        due.forEach((l) => l.fn());
      }
    }
    let n = 0;
    for (const b of this.bits) {
      if (b.life <= 0) continue;
      b.life -= dt;
      if (b.life <= 0) continue;
      b.v.y -= 38 * dt;
      b.v.multiplyScalar(Math.exp(-0.5 * dt));
      b.p.addScaledVector(b.v, dt);
      if (b.p.y < 0.4 && b.v.y < 0) {
        b.p.y = 0.4;
        b.v.set(b.v.x * 0.5, b.v.y * -0.35, b.v.z * 0.5);
        b.spin *= 0.5;
      }
      b.q.premultiply(Q.setFromAxisAngle(b.axis, b.spin * dt));
      const t = b.life / b.max;
      if (b.hot && t > 0.35 && (b.smoke += dt) > 0.045) {
        b.smoke = 0;
        this.fx.add(1, b.p.x, b.p.y, b.p.z, 0, 2, 0, b.s * 1.1, b.s * 1.6, 0.45, [2.4, 1, 0.3], { to: SOOT });
      }
      M.compose(b.p, b.q, S.setScalar(b.s * Math.min(1, t * 4)));
      this.mesh.setMatrixAt(n, M);
      C.set(b.c);
      if (b.hot) C.lerp(EMBER, t * 0.7);
      this.mesh.setColorAt(n++, C);
    }
    this.mesh.count = n;
    this.mesh.visible = n > 0 || this.mesh.cold;
    if (n) this.mesh.instanceMatrix.needsUpdate = this.mesh.instanceColor.needsUpdate = true;
    n = 0;
    const dim = calm() ? 0.35 : 1;
    for (const w of this.waves) {
      if (w.life <= 0) continue;
      w.life -= dt;
      if (w.life <= 0) continue;
      const t = 1 - w.life / w.max;
      M.compose(w.p, w.q, S.setScalar(w.size * (0.12 + 0.88 * (1 - (1 - t) ** 3))));
      this.rings.setMatrixAt(n, M);
      this.rings.setColorAt(n++, C.setRGB(...w.c).multiplyScalar((1 - t) ** 1.8 * 0.55 * dim));
    }
    this.rings.count = n;
    this.rings.visible = n > 0 || this.rings.cold;
    if (n) this.rings.instanceMatrix.needsUpdate = this.rings.instanceColor.needsUpdate = true;
  }
  clear() {
    this.later = [];
    for (const l of [...this.bits, ...this.waves]) l.life = 0;
  }
}
