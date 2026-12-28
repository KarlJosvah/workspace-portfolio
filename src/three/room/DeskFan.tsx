import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { fanSwitch } from "@/three/room/fanSwitch.ts";
import { loadLoop } from "@/utils/loadSound.ts";

/** As three.js loads "Desk.Fan.Propellers" */
const PROPELLERS = "DeskFanPropellers";
/** Turns in radians a second at full speed */
const TOP_SPEED = 25;
/** How quickly it spins up and runs down */
const SPIN_RATE = 1.5;
const VOLUME = 0.5;
/** The hum is at its loudest up to the first distance, gone by the second */
const NEAR = 1;
const FAR = 5;

const hum = loadLoop("/assets/audio/sfx/zenosounds-ceiling-fan-hum-625134.mp3");
const _position = new THREE.Vector3();

/**
 * Runs the fan while it is switched on. It draws nothing: it turns the
 * propellers in the model, and hums louder the closer the player is.
 */
export function DeskFan({ muted }: { muted: boolean }) {
	const speed = useRef(0);

	useEffect(() => () => hum(0), []);

	useFrame(({ scene, camera }, delta) => {
		const propellers = scene.getObjectByName(PROPELLERS);
		if (!propellers) return;

		const target = fanSwitch.isOn() ? TOP_SPEED : 0;
		speed.current = THREE.MathUtils.damp(
			speed.current,
			target,
			SPIN_RATE,
			delta
		);
		if (Math.abs(speed.current - target) < 0.05) speed.current = target;
		// It is flat along X, so this turns it in its own plane
		propellers.rotation.x += speed.current * delta;

		const distance = camera.position.distanceTo(
			propellers.getWorldPosition(_position)
		);
		const nearness =
			1 - THREE.MathUtils.clamp((distance - NEAR) / (FAR - NEAR), 0, 1);
		// The hum rises and dies away with the spin
		hum(muted ? 0 : VOLUME * nearness * (speed.current / TOP_SPEED));
	});

	return null;
}
