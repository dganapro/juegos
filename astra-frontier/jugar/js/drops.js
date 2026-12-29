// CÁPSULAS: premios que sueltan los enemigos y que vuelan hacia ti al acercarte.
import * as THREE from 'three';
import { DROPS, WEAPONS } from './data.js';
import { save, rand } from './core.js';
import { play } from './audio.js';

const V = new THREE.Vector3(),
  M = new THREE.Object3D(),
  KINDS = Object.entries(DROPS.kinds),
  TOTAL = KINDS.reduce((a, [, k]) => a + k.weight, 0);

export class Drops {
  constructor(game) {
    this.game = game;
    this.list = [];
    this.mesh = new THREE.InstancedMesh(
      new THREE.OctahedronGeometry(1.5),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.95, fog: false }),
      DROPS.max,
    );
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    game.scene.add(this.mesh);
  }
  from(e) {
    if (Math.random() > (e.d.score > 500 ? DROPS.big : DROPS.chance)) return;
    let r = Math.random() * TOTAL,
      k = 0;
    while (k < KINDS.length - 1 && (r -= KINDS[k][1].weight) > 0) k++;
    this.spawn(KINDS[k][0], e.pos);
  }
  spawn(id, p) {
    if (this.list.length >= DROPS.max) this.list.shift();
    this.list.push({ k: DROPS.kinds[id], id, p: p.clone(), v: new THREE.Vector3(rand(-12, 12), 16, rand(-12, 12)), t: 0, on: false });
  }
  update(dt) {
    const G = this.game,
      P = G.player,
      floor = G.world.abyss ? G.world.abyss + 12 : 5;
    for (const o of this.list) {
      o.t += dt;
      const d = o.p.distanceTo(P.pos);
      // una vez que te ve, no te suelta
      if (P.alive && o.t > 0.35 && d < DROPS.magnet) o.on = true;
      if (o.on && P.alive) {
        V.subVectors(P.pos, o.p).normalize().multiplyScalar(DROPS.speed + P.vel.length());
        o.v.lerp(V, 1 - Math.exp(-9 * dt));
        if (d < 7 || d < o.v.length() * dt * 1.5) {
          this.take(o);
          o.t = Infinity;
          continue;
        }
      } else o.v.multiplyScalar(Math.exp(-2.5 * dt));
      o.p.addScaledVector(o.v, dt);
      if (!o.on && o.p.y < floor) o.p.y = floor;
    }
    this.list = this.list.filter((o) => o.t < DROPS.life || (o.on && o.t < Infinity));
    this.mesh.count = this.list.length;
    this.list.forEach((o, i) => {
      M.position.copy(o.p);
      M.rotation.set(0, o.t * 4, 0.3);
      // parpadea antes de apagarse
      const fade = !o.on && o.t > DROPS.life - 3 && (o.t * 5) % 1 < 0.35 ? 0.35 : 1;
      M.scale.set(fade, fade * 1.5, fade);
      M.updateMatrix();
      this.mesh.setMatrixAt(i, M.matrix);
      this.mesh.setColorAt(i, (o.c ||= new THREE.Color(o.k.color).multiplyScalar(1.7)));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  take(o) {
    const G = this.game,
      P = G.player,
      k = o.k;
    G.stats.drops++;
    if (k.gauge) P.gauge = Math.min(100, P.gauge + k.gauge);
    if (k.hp) P.hp = Math.min(P.max, P.hp + P.max * k.hp);
    if (k.credits) save.credits += k.credits;
    if (o.id === 'municion')
      for (const w in P.ammo) {
        P.ammo[w] = WEAPONS[w].mag;
        P.reloadT[w] = 0;
      }
    const c = o.c.toArray();
    G.fx.ring(P.pos, 16, c, 0.25);
    G.fx.spark(P.pos, 6, c, 22, 0.6);
    G.pops.push({ p: P.pos.clone(), txt: k.name, t: 0, x: 0 });
    play('ui');
  }
}
