import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { CAMERA_CONFIG } from "@/constants/global.ts";
import { cinematicMode } from "@/three/utils/cameraModes.ts";

const ZOOM = { key: "KeyX", initial: 2, min: 1.25, max: 6, wheelSpeed: 0.0015 };

/** Magnification is a ratio of focal lengths, not of FOV angles. */
function fovForZoom(level: number): number {
	const half = THREE.MathUtils.degToRad(CAMERA_CONFIG.FOV / 2);
	return THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(half) / level));
}

/**
 * Zooms the camera while X is held. The mouse wheel changes the magnification
 * for as long as the key stays down.
 */
export function useHoldZoom(enabled: boolean) {
	/** Current magnification, or null when not zooming */
	const level = useRef<number | null>(null);

	useEffect(() => {
		if (!enabled) return;

		const release = () => {
			level.current = null;
		};

		const handleKeyDown = (e: KeyboardEvent) => {
			if (e.code !== ZOOM.key || e.ctrlKey || e.metaKey || e.altKey)
				return;
			if (
				e.target instanceof Element &&
				e.target.closest("input, textarea, [contenteditable]")
			) {
				return;
			}
			// Key repeat must not undo a scrolled magnification
			level.current ??= ZOOM.initial;
		};

		const handleKeyUp = (e: KeyboardEvent) => {
			if (e.code === ZOOM.key) release();
		};

		const handleWheel = (e: WheelEvent) => {
			if (level.current === null) return;
			// Keeps a monitor panel under the pointer from scrolling too
			e.preventDefault();
			const lines = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? 33 : 1;
			const delta = (e.deltaY || e.deltaX) * lines;
			level.current = THREE.MathUtils.clamp(
				level.current * Math.exp(-delta * ZOOM.wheelSpeed),
				ZOOM.min,
				ZOOM.max
			);
		};

		const wheelOptions = { passive: false, capture: true };
		window.addEventListener("keydown", handleKeyDown);
		window.addEventListener("keyup", handleKeyUp);
		window.addEventListener("blur", release);
		window.addEventListener("wheel", handleWheel, wheelOptions);

		return () => {
			release();
			window.removeEventListener("keydown", handleKeyDown);
			window.removeEventListener("keyup", handleKeyUp);
			window.removeEventListener("blur", release);
			window.removeEventListener("wheel", handleWheel, wheelOptions);
		};
	}, [enabled]);

	useFrame(({ camera }, delta) => {
		if (!(camera instanceof THREE.PerspectiveCamera)) return;
		const target =
			level.current === null
				? CAMERA_CONFIG.FOV
				: fovForZoom(level.current);
		if (camera.fov === target) return;

		const next = THREE.MathUtils.damp(
			camera.fov,
			target,
			cinematicMode.isOn() ? 4 : 14,
			delta
		);
		camera.fov = Math.abs(next - target) < 0.01 ? target : next;
		camera.updateProjectionMatrix();
	});
}
