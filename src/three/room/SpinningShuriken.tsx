import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { shurikenSpin } from "@/three/room/shurikenSpin.ts";

/** As three.js loads "Fuma.Shuriken" */
const NAME = "FumaShuriken";
/** Seconds from the flick to standing still */
const DURATION = 4;
/** Whole turns, so that it comes to rest the way it hung */
const TURNS = 6;

/**
 * Spins the shuriken when asked: flat out at first, then slowing to a stop.
 * It draws nothing, it turns the one in the model.
 */
export function SpinningShuriken() {
	/** Seconds into the current spin, or null when it is still */
	const elapsed = useRef<number | null>(null);
	const restAngle = useRef(0);

	useFrame(({ scene }, delta) => {
		const isAsked = shurikenSpin.take();
		const shuriken = scene.getObjectByName(NAME);
		if (!shuriken) return;

		// Asking again while it turns changes nothing
		if (isAsked && elapsed.current === null) {
			elapsed.current = 0;
			restAngle.current = shuriken.rotation.x;
		}
		if (elapsed.current === null) return;

		elapsed.current = Math.min(DURATION, elapsed.current + delta);
		const left = 1 - elapsed.current / DURATION;
		// It is flat along X, so this turns it in its own plane
		shuriken.rotation.x =
			restAngle.current + TURNS * Math.PI * 2 * (1 - left ** 3);

		if (elapsed.current === DURATION) {
			shuriken.rotation.x = restAngle.current;
			elapsed.current = null;
		}
	});

	return null;
}
