// Vectores temporales compartidos: evitan crear basura en cada fotograma.
import * as THREE from 'three';
export const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const V = v3();
export const W = v3();
export const D = v3();
export const F = v3(); // frente horizontal del jugador
export const R = v3(); // derecha horizontal del jugador
export const UP = v3(0, 1, 0);
