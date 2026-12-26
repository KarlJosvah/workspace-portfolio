import type * as THREE from "three";
import type { GLTF } from "three-stdlib";

export const MODEL_URL = "/assets/models/room-portfolio.glb";

export type GLTFResult = GLTF & {
	/** Keyed by GLB node name as three.js loads it */
	nodes: Record<string, THREE.Mesh>;
	materials: {
		/** Shared palette material, cloned per emission tier */
		Imphezia: THREE.MeshStandardMaterial;
		[key: string]: THREE.Material;
	};
};
