import type * as THREE from "three";

/** The meshes to outline, shared by the look-at detector and the effect. */
const NONE: THREE.Object3D[] = [];
let meshes = NONE;
let current = NONE;
const listeners = new Set<() => void>();

/**
 * Outlines every mesh of the given objects: one object, or the pieces of a set.
 * An empty list outlines nothing.
 */
export function setHighlighted(roots: THREE.Object3D[]): void {
	const unchanged =
		roots.length === current.length &&
		roots.every((root, i) => root === current[i]);
	if (unchanged) return;
	current = roots;

	const next: THREE.Object3D[] = [];
	roots.forEach((root) =>
		root.traverse((child) => {
			if ((child as THREE.Mesh).isMesh) next.push(child);
		})
	);
	meshes = next.length > 0 ? next : NONE;
	listeners.forEach((listener) => listener());
}

/** The objects the outlined meshes belong to. */
export function getHighlightedRoots(): THREE.Object3D[] {
	return current;
}

export function getHighlighted(): THREE.Object3D[] {
	return meshes;
}

export function subscribeHighlighted(listener: () => void): () => void {
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
}
