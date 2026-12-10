import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

export interface LookAtDetectorProps {
	/** Whether raycasting is active (disabled during loading screen) */
	enabled?: boolean;
	/** Maximum detection distance in scene units/meters (default 1.5) */
	maxDistance?: number;
	/** Called only when the looked-at item name changes (null when nothing in range) */
	onTargetChange?: (itemName: string | null) => void;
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

export function LookAtDetector({
	enabled = true,
	maxDistance = 1.5,
	onTargetChange,
}: LookAtDetectorProps) {
	const { camera, scene } = useThree();
	const onTargetChangeRef = useRef(onTargetChange);
	const lastTargetRef = useRef<string | null>(null);
	const elapsedRef = useRef(0);

	useEffect(() => {
		onTargetChangeRef.current = onTargetChange;
	}, [onTargetChange]);

	useEffect(() => {
		if (!enabled && lastTargetRef.current !== null) {
			lastTargetRef.current = null;
			onTargetChangeRef.current?.(null);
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

		let nextTarget: string | null = null;
		for (const hit of _hits) {
			const obj = hit.object;
			if (!obj.visible || !(obj as THREE.Mesh).isMesh) continue;
			const name = obj.name?.trim();
			if (!name) continue;
			// Closest solid hit blocks anything behind it; ignore room shell surfaces
			if (!IGNORED_NAMES.has(name)) {
				nextTarget = formatItemName(name);
			}
			break;
		}

		if (nextTarget !== lastTargetRef.current) {
			lastTargetRef.current = nextTarget;
			onTargetChangeRef.current?.(nextTarget);
		}
	});

	return null;
}

export default LookAtDetector;
