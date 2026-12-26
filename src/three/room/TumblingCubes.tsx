import { useFrame } from "@react-three/fiber";

/** The cubes the robot cannon holds, as three.js loads their names */
const CUBES = ["CRARobotCube002", "CRARobotCube003"];

/*
 * Turns in radians a second. The export swaps Blender's axes: its Y is Z here,
 * and its Z (up) is Y here.
 */
/** About Blender's Y */
const FAST_SPIN = 12;
/** About Blender's Z */
const SLOW_SPIN = 1.2;

/**
 * Spins each cube on itself without end. It draws nothing: it turns the cubes
 * in the model, wherever they hang there.
 */
export function TumblingCubes() {
	useFrame(({ scene }, delta) => {
		for (const name of CUBES) {
			const cube = scene.getObjectByName(name);
			if (!cube) continue;
			// Blender's Y points the other way once exported
			cube.rotation.z -= FAST_SPIN * delta;
			cube.rotation.y += SLOW_SPIN * delta;
		}
	});

	return null;
}
