import type * as THREE from "three";
import { getHighlightedRoot } from "@/three/utils/highlightStore.ts";

/** What the inspect viewer needs from the room. */
export interface InspectSource {
	/** The object being inspected, still in its place in the room */
	object: THREE.Object3D;
	/** The player's camera, where the viewer starts from and returns to */
	camera: THREE.PerspectiveCamera;
}

let roomCamera: THREE.PerspectiveCamera | null = null;

export function setRoomCamera(camera: THREE.Camera): void {
	roomCamera = camera as THREE.PerspectiveCamera;
}

/** The looked-at interactable, or null when there is none. */
export function getInspectSource(): InspectSource | null {
	const object = getHighlightedRoot();
	return object && roomCamera ? { object, camera: roomCamera } : null;
}
