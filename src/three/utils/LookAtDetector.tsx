import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import {
	findRegistryInteraction,
	type InteractableDefinition,
} from "@/constants/interactions.ts";
import { setPointedObject } from "@/three/utils/pointedObjectStore.ts";
import { setHighlighted } from "@/three/utils/highlightStore.ts";
import { setRoomCamera } from "@/three/inspect/inspectSource.ts";

export interface LookAtTarget {
	label: string;
	interaction: InteractableDefinition | null;
}

export interface LookAtDetectorProps {
	/** Whether raycasting is active (disabled during loading screen / modals) */
	enabled?: boolean;
	/** Maximum detection distance in scene units/meters (default 1.5) */
	maxDistance?: number;
	/** Called only when the looked-at target changes (null when nothing in range) */
	onTargetChange?: (target: LookAtTarget | null) => void;
}

const IGNORED_NAMES = new Set(["Floor", "Wall", "Ceiling"]);

const _raycaster = new THREE.Raycaster();
const _centerNdc = new THREE.Vector2(0, 0);
const _hits: THREE.Intersection[] = [];

/**
 * Formats sanitized GLB node names (e.g. "PokemonCard", "CRARobotCube001")
 * into readable HUD labels ("Pokemon Card", "CRA Robot Cube 001").
 */
function formatItemName(rawName: string): string {
	return rawName
		.replace(/([a-z\d\p{Ll}])([A-Z\p{Lu}])/gu, "$1 $2")
		.replace(/([A-Z\p{Lu}]+)([A-Z\p{Lu}][a-z\p{Ll}])/gu, "$1 $2")
		.replace(/([A-Za-z\p{L}])(\d+)/gu, "$1 $2")
		.trim();
}

/**
 * Hybrid interaction resolver:
 * 1. Walks up the Three.js parent chain (parent bubbling for multi-part objects).
 * 2. Checks component-level `userData.interaction` first (override).
 * 3. Falls back to the central `INTERACTION_REGISTRY`.
 */
function resolveInteractable(
	obj: THREE.Object3D | null
): { definition: InteractableDefinition; root: THREE.Object3D } | null {
	let curr: THREE.Object3D | null = obj;
	while (curr) {
		const override = curr.userData?.interaction as
			InteractableDefinition | undefined;
		if (override) return { definition: override, root: curr };

		if (curr.name) {
			const registered = findRegistryInteraction(curr.name);
			if (registered) return { definition: registered, root: curr };
		}
		curr = curr.parent;
	}
	return null;
}

/**
 * All the pieces of a grouped set. A match nested inside another is left out,
 * since its parent already brings it along.
 */
function findSetMembers(scene: THREE.Object3D, id: string): THREE.Object3D[] {
	const members: THREE.Object3D[] = [];
	const visit = (obj: THREE.Object3D) => {
		if (obj.name && findRegistryInteraction(obj.name)?.id === id) {
			members.push(obj);
		} else {
			obj.children.forEach(visit);
		}
	};
	visit(scene);
	return members;
}

export function LookAtDetector({
	enabled = true,
	maxDistance = 1.5,
	onTargetChange,
}: LookAtDetectorProps) {
	const { camera, scene } = useThree();
	const onTargetChangeRef = useRef(onTargetChange);
	const lastKeyRef = useRef<string | null>(null);
	/** The last highlighted object and what gets outlined for it */
	const highlightRef = useRef<{
		root: THREE.Object3D;
		objects: THREE.Object3D[];
	} | null>(null);
	const elapsedRef = useRef(0);

	useEffect(() => {
		setRoomCamera(camera);
	}, [camera]);

	useEffect(() => {
		onTargetChangeRef.current = onTargetChange;
	}, [onTargetChange]);

	useEffect(() => {
		if (!enabled) {
			setPointedObject(null);
			setHighlighted([]);
			if (lastKeyRef.current !== null) {
				lastKeyRef.current = null;
				onTargetChangeRef.current?.(null);
			}
		}
	}, [enabled]);

	useFrame((_, delta) => {
		if (!enabled) return;

		elapsedRef.current += delta;
		if (elapsedRef.current < 0.05) return;
		elapsedRef.current = 0;

		_raycaster.near = 0.05;
		_raycaster.far = maxDistance;
		_raycaster.setFromCamera(_centerNdc, camera);

		_hits.length = 0;
		_raycaster.intersectObjects(scene.children, true, _hits);

		let nextTarget: LookAtTarget | null = null;
		let pointedObject: THREE.Object3D | null = null;
		let highlighted: THREE.Object3D[] = [];
		for (const hit of _hits) {
			const obj = hit.object;
			if (!obj.visible || !(obj as THREE.Mesh).isMesh) continue;
			const name = obj.name?.trim();
			if (!name) continue;
			// Closest solid hit blocks anything behind it; ignore room shell surfaces
			if (!IGNORED_NAMES.has(name)) {
				pointedObject = obj;
				const found = resolveInteractable(obj);
				if (found) {
					// Searching the scene is only needed for a new target
					if (highlightRef.current?.root !== found.root) {
						const { definition, root } = found;
						highlightRef.current = {
							root,
							objects: definition.grouped
								? findSetMembers(scene, definition.id)
								: [root],
						};
					}
					highlighted = highlightRef.current.objects;
				}
				nextTarget = {
					label: formatItemName(name),
					interaction: found?.definition ?? null,
				};
			}
			break;
		}

		setPointedObject(pointedObject);
		setHighlighted(highlighted);

		const nextKey = nextTarget
			? `${nextTarget.interaction?.id ?? "none"}:${nextTarget.label}:${nextTarget.interaction?.promptKey ?? ""}`
			: null;

		if (nextKey !== lastKeyRef.current) {
			lastKeyRef.current = nextKey;
			onTargetChangeRef.current?.(nextTarget);
		}
	});

	return null;
}

export default LookAtDetector;
