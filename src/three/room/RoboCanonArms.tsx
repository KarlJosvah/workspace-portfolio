import { useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";

/** How far each joint turns either way from its resting pose */
const LIMIT = THREE.MathUtils.degToRad(40);
/** Seconds an aim is kept, counting the swing to it */
const HOLD = { min: 0.3, max: 1.5 };
/** How often both arms snap to the same aim, as if locking on */
const LOCK_ON_CHANCE = 0.2;
/** A stiff, slightly loose spring: a quick swing with a small overshoot */
const STIFFNESS = 120;
const DAMPING = 15;

interface Joint {
	/** Name of the pivot, as three.js loads it */
	name: string;
	/** The export turns Blender's Y (shoulders) into Z; X (elbows) stays */
	axis: "x" | "z";
	angle: number;
	speed: number;
	target: number;
}

const createArm = (side: "Left" | "Right") => ({
	/** Seconds until the next aim */
	wait: 0,
	joints: [
		createJoint(`CRARoboCanonShoulder${side}`, "z"),
		createJoint(`CRARoboCanonElbow${side}`, "x"),
	],
});

function createJoint(name: string, axis: Joint["axis"]): Joint {
	return { name, axis, angle: 0, speed: 0, target: 0 };
}

/** Gives an arm somewhere new to point, and how long to stay there */
function aim(arm: ReturnType<typeof createArm>, targets?: number[]) {
	arm.wait = THREE.MathUtils.randFloat(HOLD.min, HOLD.max);
	arm.joints.forEach((joint, i) => {
		joint.target = targets?.[i] ?? THREE.MathUtils.randFloat(-LIMIT, LIMIT);
	});
}

/**
 * Keeps the two arms of the robot cannon aiming about at random, the way it
 * does as a battle begins. It draws nothing: it turns the joints in the model.
 */
export function RoboCanonArms() {
	const arms = useRef([createArm("Left"), createArm("Right")]);

	useFrame(({ scene }, delta) => {
		// A long frame, say after a tab switch, would fling the spring
		const step = Math.min(delta, 1 / 30);
		const [left, right] = arms.current;

		for (const arm of arms.current) {
			arm.wait -= step;
			if (arm.wait > 0) continue;
			aim(arm);
			if (Math.random() < LOCK_ON_CHANCE) {
				const other = arm === left ? right : left;
				aim(
					other,
					arm.joints.map((joint) => joint.target)
				);
				other.wait = arm.wait;
			}
		}

		for (const joint of arms.current.flatMap((arm) => arm.joints)) {
			const pivot = scene.getObjectByName(joint.name);
			if (!pivot) continue;
			const pull = (joint.target - joint.angle) * STIFFNESS;
			joint.speed += (pull - joint.speed * DAMPING) * step;
			// The overshoot stops at the limit too
			joint.angle = THREE.MathUtils.clamp(
				joint.angle + joint.speed * step,
				-LIMIT,
				LIMIT
			);
			pivot.rotation[joint.axis] = joint.angle;
		}
	});

	return null;
}
