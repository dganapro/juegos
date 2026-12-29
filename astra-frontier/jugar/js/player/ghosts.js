// ESTELA: copias luminosas de la unidad que quedan atrás al hacer un dash.
import * as THREE from 'three';
import { calm } from '../blast.js';

const COUNT = 5;
const STEP = 0.045;
const LIFE = 0.3;

const material = (glow) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { c: { value: new THREE.Color(glow) }, a: { value: 0 } },
    vertexShader: `varying float rim;
    #include <common>
    #include <skinning_pars_vertex>
    void main(){ vec3 transformed=position; vec3 objectNormal=normal;
    #include <skinbase_vertex>
    #include <skinnormal_vertex>
    #include <skinning_vertex>
    vec4 m=modelViewMatrix*vec4(transformed,1.); vec3 n=normalize(normalMatrix*objectNormal); rim=1.-abs(dot(n,normalize(m.xyz))); gl_Position=projectionMatrix*m; }`,
    fragmentShader: 'uniform vec3 c; uniform float a; varying float rim; void main(){ gl_FragColor=vec4(c*(.12+1.1*pow(rim,1.8))*a,1.); }',
  });

export class Ghosts {
  constructor(scene, model, glow) {
    this.src = model.skeleton;
    this.t = 0;
    this.next = 0;
    this.head = 0;
    this.list = Array.from({ length: COUNT }, () => {
      const m = new THREE.SkinnedMesh(model.body.geometry, material(glow));
      const sk = new THREE.Skeleton(this.src.bones, this.src.boneInverses);
      sk.computeBoneTexture();
      sk.update = () => {}; // guarda la pose del instante en que se tomó
      m.bindMode = 'detached';
      m.bind(sk, new THREE.Matrix4());
      m.frustumCulled = false;
      m.visible = false;
      m.renderOrder = 3;
      scene.add(m);
      return { m, sk, life: 0 };
    });
  }
  start(time) {
    this.t = Math.max(this.t, time);
    this.next = 0;
  }
  update(dt, show) {
    if (this.t > 0) {
      this.t -= dt;
      if ((this.next -= dt) <= 0) {
        this.next = STEP;
        const g = this.list[this.head];
        this.head = (this.head + 1) % COUNT;
        this.src.update();
        g.sk.boneMatrices.set(this.src.boneMatrices);
        g.sk.boneTexture.needsUpdate = true;
        g.life = LIFE;
      }
    }
    for (const g of this.list) {
      g.life = Math.max(0, g.life - dt);
      g.m.visible = show && g.life > 0;
      g.m.material.uniforms.a.value = (g.life / LIFE) * (calm() ? 0.25 : 0.5);
    }
  }
  dispose() {
    for (const { m, sk } of this.list) {
      m.removeFromParent();
      m.material.dispose();
      sk.dispose();
    }
  }
}
