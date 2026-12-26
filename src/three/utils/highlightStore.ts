import type * as THREE from "three";

/** The meshes to outline, shared by the look-at detector and the effect. */
const NONE: THREE.Object3D[] = [];
let meshes = NONE;
let current: THREE.Object3D | null = null;
const listeners = new Set<() => void>();

/** Outlines every mesh of the given object, or nothing for null. */
export function setHighlighted(root: THREE.Object3D | null): void {
	if (root === current) return;
	current = root;

	const next: THREE.Object3D[] = [];
	root?.traverse((child) => {
		if ((child as THREE.Mesh).isMesh) next.push(child);
	});
	meshes = next.length > 0 ? next : NONE;
	listeners.forEach((listener) => listener());
}

/** The object the outlined meshes belong to. */
export function getHighlightedRoot(): THREE.Object3D | null {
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
