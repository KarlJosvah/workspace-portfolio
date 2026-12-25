import type * as THREE from "three";

let currentPointedObject: THREE.Object3D | null = null;

/** Updates the 3D mesh currently under the center reticle. */
export function setPointedObject(obj: THREE.Object3D | null): void {
	currentPointedObject = obj;
}

/** Returns the 3D mesh currently under the center reticle (or null). */
export function getPointedObject(): THREE.Object3D | null {
	return currentPointedObject;
}
