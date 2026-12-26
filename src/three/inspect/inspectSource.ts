import type * as THREE from "three";
import { getHighlightedRoots } from "@/three/utils/highlightStore.ts";
import { getPointedObject } from "@/three/utils/pointedObjectStore.ts";

/** What the inspect viewer needs from the room. */
export interface InspectSource {
	/** What is inspected (a set has several), still in place in the room */
	objects: THREE.Object3D[];
	/** The player's camera, where the viewer starts from and returns to */
	camera: THREE.PerspectiveCamera;
}

let roomCamera: THREE.PerspectiveCamera | null = null;

export function setRoomCamera(camera: THREE.Camera): void {
	roomCamera = camera as THREE.PerspectiveCamera;
}

function sourceFor(objects: THREE.Object3D[]): InspectSource | null {
	return objects.length > 0 && roomCamera
		? { objects, camera: roomCamera }
		: null;
}

/** The looked-at interactable, or null when there is none. */
export function getInspectSource(): InspectSource | null {
	return sourceFor(getHighlightedRoots());
}

/** Whatever is under the reticle, interactable or not. */
export function getPointedSource(): InspectSource | null {
	const object = getPointedObject();
	return sourceFor(object ? [object] : []);
}
