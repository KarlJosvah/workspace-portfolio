/* eslint-disable react-hooks/immutability */
import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { CAMERA_CONFIG } from "@/constants/global.ts";
import type { InspectSource } from "@/three/inspect/inspectSource.ts";

/** Input gathered by the viewer and consumed once per frame. */
export interface OrbitInput {
	/** Pointer travel since the last frame, in pixels */
	dx: number;
	dy: number;
	/** Wheel travel since the last frame */
	wheel: number;
	closing: boolean;
}

interface InspectStageProps {
	source: InspectSource;
	input: RefObject<OrbitInput>;
	/** Receives the transition progress (0 in the room, 1 inspecting) */
	onProgress: (progress: number) => void;
	onClosed: () => void;
}

const OPEN_SECONDS = 0.9;
const CLOSE_SECONDS = 0.6;
const ORBIT_SPEED = 0.005;
const ZOOM_SPEED = 0.001;
/** Keeps the orbit short of the poles (~85 degrees) */
const MAX_ELEVATION = 1.48;
/** Share of the screen height or width that the object first fills */
const FILL = 0.6;

const UP = new THREE.Vector3(0, 1, 0);
const _offset = new THREE.Vector3();
const _look = new THREE.Quaternion();
const _matrix = new THREE.Matrix4();

function easeInOutCubic(x: number): number {
	return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/** A copy of the object at exactly the same place in the world. */
function copyInPlace(object: THREE.Object3D): THREE.Object3D {
	object.updateWorldMatrix(true, true);
	const copy = object.clone(true);
	object.matrixWorld.decompose(copy.position, copy.quaternion, copy.scale);
	copy.visible = true;
	return copy;
}

/**
 * Shows a copy of the inspected object and drives an orbit camera around it.
 * The object never moves: the camera swings from the player's view to face it,
 * which carries it smoothly to the middle of the screen.
 */
export function InspectStage({
	source,
	input,
	onProgress,
	onClosed,
}: InspectStageProps) {
	const { objects, camera: home } = source;
	const lightRef = useRef<THREE.DirectionalLight>(null);
	const rimRef = useRef<THREE.DirectionalLight>(null);

	const { copy, center, radius } = useMemo(() => {
		const copy = new THREE.Group();
		copy.add(...objects.map(copyInPlace));
		const box = new THREE.Box3().setFromObject(copy);
		return {
			copy,
			center: box.getCenter(new THREE.Vector3()),
			radius: box.getSize(new THREE.Vector3()).length() / 2,
		};
	}, [objects]);

	const progress = useRef(0);
	const closingStarted = useRef(false);
	const done = useRef(false);
	/** Where the orbit is heading, and where it currently is */
	const orbit = useRef<{
		goal: THREE.Spherical;
		now: THREE.Spherical;
	} | null>(null);

	// The originals go back into the room when the viewer goes away
	useEffect(() => {
		return () => {
			objects.forEach((object) => (object.visible = true));
		};
	}, [objects]);

	useFrame(({ camera, size }, rawDelta) => {
		const view = camera as THREE.PerspectiveCamera;
		// A long first frame (shaders compiling) must not skip the animation,
		// while slow machines still keep real time
		const delta = Math.min(rawDelta, 0.1);
		objects.forEach((object) => (object.visible = false));

		// The player's view, expressed as an orbit around the object
		_offset.copy(home.position).sub(center);
		const homeOrbit = new THREE.Spherical().setFromVector3(_offset);

		const halfFov = THREE.MathUtils.degToRad(CAMERA_CONFIG.FOV / 2);
		const narrow = Math.min(1, size.width / size.height);
		const fit =
			radius / Math.sin(Math.atan(Math.tan(halfFov) * narrow) * FILL);
		const minPhi = Math.PI / 2 - MAX_ELEVATION;
		const maxPhi = Math.PI / 2 + MAX_ELEVATION;

		orbit.current ??= {
			goal: new THREE.Spherical(
				fit,
				THREE.MathUtils.clamp(homeOrbit.phi, minPhi, maxPhi),
				homeOrbit.theta
			),
			now: new THREE.Spherical(
				fit,
				THREE.MathUtils.clamp(homeOrbit.phi, minPhi, maxPhi),
				homeOrbit.theta
			),
		};
		const { goal, now } = orbit.current;
		const { dx, dy, wheel, closing } = input.current;
		input.current.dx = input.current.dy = input.current.wheel = 0;

		if (!closing) {
			goal.theta -= dx * ORBIT_SPEED;
			// Phi is measured from the top, so dragging down looks from above
			goal.phi = THREE.MathUtils.clamp(
				goal.phi - dy * ORBIT_SPEED,
				minPhi,
				maxPhi
			);
			goal.radius = THREE.MathUtils.clamp(
				goal.radius * Math.exp(wheel * ZOOM_SPEED),
				Math.max(radius * 1.2, fit * 0.45),
				fit * 2.5
			);
			now.theta = THREE.MathUtils.damp(now.theta, goal.theta, 16, delta);
			now.phi = THREE.MathUtils.damp(now.phi, goal.phi, 16, delta);
			now.radius = THREE.MathUtils.damp(
				now.radius,
				goal.radius,
				12,
				delta
			);
		} else if (!closingStarted.current) {
			closingStarted.current = true;
			// Return the short way round, however many turns were made
			const turn = Math.PI * 2;
			now.theta -=
				Math.round((now.theta - homeOrbit.theta) / turn) * turn;
		}

		progress.current = THREE.MathUtils.clamp(
			progress.current +
				(closing ? -delta / CLOSE_SECONDS : delta / OPEN_SECONDS),
			0,
			1
		);
		const k = easeInOutCubic(progress.current);
		const { lerp } = THREE.MathUtils;

		// Theta wraps, so take the short way between the two angles
		const turnBy = Math.atan2(
			Math.sin(now.theta - homeOrbit.theta),
			Math.cos(now.theta - homeOrbit.theta)
		);
		view.position
			.setFromSphericalCoords(
				lerp(homeOrbit.radius, now.radius, k),
				lerp(homeOrbit.phi, now.phi, k),
				homeOrbit.theta + turnBy * k
			)
			.add(center);
		_look.setFromRotationMatrix(_matrix.lookAt(view.position, center, UP));
		view.quaternion.copy(home.quaternion).slerp(_look, k);
		view.fov = lerp(home.fov, CAMERA_CONFIG.FOV, k);
		view.updateProjectionMatrix();

		// A headlight, so every side that is orbited into view is lit
		const light = lightRef.current;
		if (light) {
			light.position.copy(view.position);
			light.position.y += radius * 2;
			light.target.position.copy(center);
			light.target.updateMatrixWorld();
		}

		// From behind, so dark edges still stand out against the black
		const rim = rimRef.current;
		if (rim) {
			rim.position.copy(center).multiplyScalar(2).sub(view.position);
			rim.position.y += radius * 3;
			rim.target.position.copy(center);
			rim.target.updateMatrixWorld();
		}

		onProgress(k);
		if (closing && progress.current === 0 && !done.current) {
			done.current = true;
			onClosed();
		}
	});

	return (
		<>
			<ambientLight intensity={1.3} />
			<directionalLight ref={lightRef} intensity={1.8} />
			<directionalLight ref={rimRef} intensity={3} color="#9fc4ff" />
			<primitive object={copy} />
		</>
	);
}
