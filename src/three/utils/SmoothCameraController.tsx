/* eslint-disable react-hooks/immutability */
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { MenuType } from "@/constants/menuConfig.ts";
import {
	CAMERA_WAYPOINTS,
	computeLookAtRotation,
	resolveWaypointForSection,
} from "@/constants/cameraWaypoints.ts";
import { CAMERA_CONFIG } from "@/constants/global.ts";
import { isCompact } from "@/utils/device.ts";
import { stick } from "@/three/utils/touchInput.ts";
import { findColliders, walk } from "@/three/utils/collision.ts";
import { useHoldZoom } from "@/three/utils/useHoldZoom.ts";
import { cinematicMode, crouchMode } from "@/three/utils/cameraModes.ts";
import { MODEL_URL, type GLTFResult } from "@/three/utils/roomTypes.ts";

export interface SmoothCameraControllerProps {
	/** Player eye-level height above the spawn floor in units (default 1.75) */
	height?: number;
	/** Walking movement speed in units/sec (default 3.5) */
	speed?: number;
	/** Mouse look sensitivity (default 0.0024) */
	sensitivity?: number;
	/** Initial yaw rotation in radians (fallback if lookAtTarget is not found) */
	initialYaw?: number;
	/** Initial pitch rotation in radians (fallback if lookAtTarget is not found) */
	initialPitch?: number;
	/** GLB node name used as the floor-level spawn marker (not rendered in scene) */
	spawnNodeName?: string;
	/** GLB node name the camera should initially look at (default "Desk") */
	lookAtTarget?: string;
	/** Whether user walk/look input is enabled (default true) */
	enabled?: boolean;
	/** Current active menu section to glide towards */
	activeSection?: MenuType | null;
	/** Callback when user walks out or cancels focus to return to standing */
	onExitSection?: () => void;
}

// Temporary vectors to avoid allocations inside useFrame loop
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _startPos = new THREE.Vector3();
const _targetPos = new THREE.Vector3();

/** How far the eyes drop while crouching, in units. */
const CROUCH_DROP = 0.6;

/** How quickly the camera follows input; lower rates drift longer. */
const DIRECT = { look: 20, move: 12, speed: 1, glide: 1.4 };
const CINEMATIC = { look: 3.5, move: 2.5, speed: 0.6, glide: 2.6 };

/**
 * Cubic ease-in-out curve for cinematic camera acceleration and deceleration.
 */
function easeInOutCubic(x: number): number {
	return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function SmoothCameraController({
	height = 1.75,
	speed = 3.5,
	sensitivity = 0.0024,
	initialYaw = 0,
	initialPitch = -0.12,
	spawnNodeName = "SpawnPoint",
	lookAtTarget = "Desk",
	enabled = true,
	activeSection = null,
	onExitSection,
}: SmoothCameraControllerProps) {
	const { camera, gl, scene } = useThree();
	const { nodes, scene: model } = useGLTF(
		MODEL_URL
	) as unknown as GLTFResult;
	const colliders = useMemo(() => findColliders(model), [model]);
	useHoldZoom(enabled);

	const onExitSectionRef = useRef(onExitSection);
	const activeSectionRef = useRef(activeSection);
	const enabledRef = useRef(enabled);
	const standingHeightRef = useRef(height);
	const hasInitializedRef = useRef(false);
	/** How far the eyes are currently lowered by crouching */
	const crouchRef = useRef(0);

	useEffect(() => {
		enabledRef.current = enabled;
		if (!enabled) {
			activeKeys.current.clear();
			isDragging.current = false;
			velocity.current.set(0, 0, 0);
		}
	}, [enabled]);

	useEffect(() => {
		onExitSectionRef.current = onExitSection;
	}, [onExitSection]);

	useEffect(() => {
		activeSectionRef.current = activeSection;
	}, [activeSection]);

	// Orientation state (Yaw & Pitch)
	const targetYaw = useRef(initialYaw);
	const targetPitch = useRef(initialPitch);
	const currentYaw = useRef(initialYaw);
	const currentPitch = useRef(initialPitch);

	// Movement state
	const activeKeys = useRef<Set<string>>(new Set());
	const velocity = useRef(new THREE.Vector3(0, 0, 0));

	// Mouse / touch drag state
	const isDragging = useRef(false);
	const lastPointer = useRef({ x: 0, y: 0 });
	/** The finger or button doing the dragging, as there may be others down */
	const dragPointer = useRef(-1);

	// Waypoint transition state
	const isTransitioning = useRef(false);
	const transitionProgress = useRef(0);
	const transitionDuration = useRef(1.4);
	const startYaw = useRef(initialYaw);
	const startPitch = useRef(initialPitch);
	const diffYaw = useRef(0);
	const targetPitchVal = useRef(initialPitch);

	// Initialize camera position from SpawnPoint (floor marker) and orient toward lookAtTarget
	useEffect(() => {
		if (hasInitializedRef.current) return;
		hasInitializedRef.current = true;

		const spawnNode = nodes[spawnNodeName];
		if (spawnNode) {
			spawnNode.updateWorldMatrix(true, false);
			const spawnPos = new THREE.Vector3();
			spawnNode.getWorldPosition(spawnPos);
			if (
				spawnPos.lengthSq() === 0 &&
				spawnNode.position.lengthSq() > 0
			) {
				spawnPos.copy(spawnNode.position);
			}
			const eyeY = spawnPos.y + height;
			standingHeightRef.current = eyeY;
			camera.position.set(spawnPos.x, eyeY, spawnPos.z);
		} else {
			standingHeightRef.current = height;
		}

		let yaw = initialYaw;
		let pitch = initialPitch;
		const targetNode = nodes[lookAtTarget];
		if (targetNode) {
			targetNode.updateWorldMatrix(true, false);
			const targetPos = new THREE.Vector3();
			targetNode.getWorldPosition(targetPos);
			if (
				targetPos.lengthSq() === 0 &&
				targetNode.position.lengthSq() > 0
			) {
				targetPos.copy(targetNode.position);
			}
			const look = computeLookAtRotation(
				[camera.position.x, camera.position.y, camera.position.z],
				[targetPos.x, targetPos.y, targetPos.z]
			);
			yaw = look.yaw;
			pitch = look.pitch;
		}

		currentYaw.current = yaw;
		targetYaw.current = yaw;
		currentPitch.current = pitch;
		targetPitch.current = pitch;

		camera.rotation.order = "YXZ";
		camera.rotation.y = yaw;
		camera.rotation.x = pitch;
		camera.rotation.z = 0;
	}, [
		camera,
		height,
		initialPitch,
		initialYaw,
		lookAtTarget,
		nodes,
		spawnNodeName,
	]);

	// Listen to activeSection changes to trigger waypoint glide
	useEffect(() => {
		if (!activeSection) return;
		const waypoint =
			resolveWaypointForSection(activeSection, scene) ??
			CAMERA_WAYPOINTS[activeSection];
		if (!waypoint) return;

		// Sitting down ends any walk in progress. Otherwise a still-held key or
		// leftover velocity resumes after the glide and stands the player back up.
		activeKeys.current.clear();
		velocity.current.set(0, 0, 0);

		_startPos.copy(camera.position);
		// Sitting down ends a crouch. The glide starts from the lowered height,
		// so no offset is left to undo.
		crouchMode.set(false);
		crouchRef.current = 0;
		_targetPos.set(...waypoint.position);

		startYaw.current = currentYaw.current;
		startPitch.current = currentPitch.current;

		// Shortest angular distance for yaw (avoid 360-degree spins)
		let dy = (waypoint.yaw - currentYaw.current) % (Math.PI * 2);
		if (dy > Math.PI) dy -= Math.PI * 2;
		if (dy < -Math.PI) dy += Math.PI * 2;
		diffYaw.current = dy;

		targetPitchVal.current = waypoint.pitch;

		transitionProgress.current = 0;
		transitionDuration.current = (
			cinematicMode.isOn() ? CINEMATIC : DIRECT
		).glide;
		isTransitioning.current = true;
	}, [activeSection, camera.position, scene]);

	// Block browser scroll / pinch zoom on the canvas (zoom is hold-X only)
	useEffect(() => {
		const canvas = gl.domElement;
		const handleWheel = (e: WheelEvent) => {
			e.preventDefault();
		};

		canvas.addEventListener("wheel", handleWheel, { passive: false });
		return () => {
			canvas.removeEventListener("wheel", handleWheel);
		};
	}, [gl]);

	// Keyboard controls (WASD & Directional Arrows)
	useEffect(() => {
		const handleKeyDown = (e: KeyboardEvent) => {
			if (!enabledRef.current) return;
			const target = e.target as HTMLElement | null;
			if (
				target &&
				(target.tagName === "INPUT" ||
					target.tagName === "TEXTAREA" ||
					target.isContentEditable)
			) {
				return;
			}

			const key = e.key.toLowerCase();

			// Not with a modifier, so that Ctrl+V still pastes
			if (
				e.code === "KeyV" &&
				!e.repeat &&
				!e.ctrlKey &&
				!e.metaKey &&
				!e.altKey
			) {
				cinematicMode.toggle();
				return;
			}

			// Pressing Escape exits pointer lock (if active) and exits the active section
			if (e.key === "Escape") {
				if (document.pointerLockElement === gl.domElement) {
					document.exitPointerLock?.();
				}
				if (activeSectionRef.current !== null) {
					onExitSectionRef.current?.();
				}
				return;
			}

			// Crouch neither ends a glide nor leaves a section. It is ignored
			// while seated, so no hidden crouch is waiting on standing up.
			if (key === "c" && !e.ctrlKey && !e.metaKey && !e.altKey) {
				const section = activeSectionRef.current;
				if (
					!e.repeat &&
					(section === null || section === MenuType.Hero)
				) {
					crouchMode.toggle();
				}
				return;
			}

			if (
				key === "w" ||
				key === "a" ||
				key === "s" ||
				key === "d" ||
				key === "arrowup" ||
				key === "arrowdown" ||
				key === "arrowleft" ||
				key === "arrowright"
			) {
				activeKeys.current.add(key);

				// Immediately cancel scripted transition when user walks
				if (isTransitioning.current) {
					isTransitioning.current = false;
					targetYaw.current = currentYaw.current;
					targetPitch.current = currentPitch.current;
				}

				// If currently focused on a section, walking out unfocuses and stands up
				if (activeSectionRef.current !== null) {
					onExitSectionRef.current?.();
				}
			}
		};

		const handleKeyUp = (e: KeyboardEvent) => {
			activeKeys.current.delete(e.key.toLowerCase());
		};

		const handleBlur = () => {
			activeKeys.current.clear();
			isDragging.current = false;
		};

		window.addEventListener("keydown", handleKeyDown);
		window.addEventListener("keyup", handleKeyUp);
		window.addEventListener("blur", handleBlur);

		return () => {
			window.removeEventListener("keydown", handleKeyDown);
			window.removeEventListener("keyup", handleKeyUp);
			window.removeEventListener("blur", handleBlur);
		};
	}, [gl.domElement]);

	// First-person mouse & touch drag-to-look + right-click FPS Pointer Lock
	useEffect(() => {
		const canvas = gl.domElement;

		const handleContextMenu = (e: MouseEvent) => {
			e.preventDefault();
		};

		const handlePointerDown = (e: PointerEvent) => {
			if (!enabledRef.current) return;

			// Right-click captures mouse via Pointer Lock for FPS look
			if (e.button === 2) {
				e.preventDefault();
				if (document.pointerLockElement !== canvas) {
					try {
						Promise.resolve(canvas.requestPointerLock?.()).catch(
							() => {}
						);
					} catch {
						// Ignore pointer lock rejection (e.g. user/browser policy)
					}
				}
				return;
			}

			if (document.pointerLockElement === canvas) return;
			if (e.button !== 0 && e.pointerType === "mouse") return;
			// With touch controls, the left half belongs to the stick
			if (isCompact() && e.clientX < window.innerWidth / 2) return;
			if (isDragging.current) return;
			dragPointer.current = e.pointerId;
			isDragging.current = true;
			lastPointer.current = { x: e.clientX, y: e.clientY };
			canvas.style.cursor = "grabbing";
		};

		const applyLookDelta = (deltaX: number, deltaY: number) => {
			if (deltaX === 0 && deltaY === 0) return;

			// Cancel waypoint transition seamlessly if user looks around
			if (isTransitioning.current) {
				isTransitioning.current = false;
				targetYaw.current = currentYaw.current;
				targetPitch.current = currentPitch.current;
			}

			// Turn slower while zoomed in, so the view does not race past
			const zoomed =
				camera instanceof THREE.PerspectiveCamera
					? camera.fov / CAMERA_CONFIG.FOV
					: 1;

			// Rotate horizontally (yaw) and vertically (pitch)
			targetYaw.current -= deltaX * sensitivity * zoomed;
			targetPitch.current -= deltaY * sensitivity * zoomed;

			// Clamp pitch between -85° and +85° to prevent upside-down flipping
			const maxPitch = 1.48; // ~85 degrees
			targetPitch.current = Math.max(
				-maxPitch,
				Math.min(maxPitch, targetPitch.current)
			);
		};

		const handleLockedMouseMove = (e: MouseEvent) => {
			if (!enabledRef.current) return;
			if (document.pointerLockElement !== canvas) return;
			applyLookDelta(e.movementX, e.movementY);
		};

		const handlePointerMove = (e: PointerEvent) => {
			if (!enabledRef.current) return;
			if (document.pointerLockElement === canvas || !isDragging.current) {
				return;
			}
			if (e.pointerId !== dragPointer.current) return;

			const deltaX = e.clientX - lastPointer.current.x;
			const deltaY = e.clientY - lastPointer.current.y;
			lastPointer.current = { x: e.clientX, y: e.clientY };

			applyLookDelta(deltaX, deltaY);
		};

		const handlePointerUp = (e: PointerEvent) => {
			if (e.pointerId !== dragPointer.current) return;
			isDragging.current = false;
			if (document.pointerLockElement !== canvas) {
				canvas.style.cursor = "grab";
			}
		};

		const handlePointerLockChange = () => {
			const isLocked = document.pointerLockElement === canvas;
			isDragging.current = false;
			canvas.style.cursor = isLocked ? "none" : "grab";
		};

		canvas.style.cursor = "grab";
		canvas.addEventListener("contextmenu", handleContextMenu);
		canvas.addEventListener("pointerdown", handlePointerDown);
		document.addEventListener("mousemove", handleLockedMouseMove);
		window.addEventListener("pointermove", handlePointerMove);
		window.addEventListener("pointerup", handlePointerUp);
		window.addEventListener("pointercancel", handlePointerUp);
		document.addEventListener("pointerlockchange", handlePointerLockChange);

		return () => {
			canvas.removeEventListener("contextmenu", handleContextMenu);
			canvas.removeEventListener("pointerdown", handlePointerDown);
			document.removeEventListener("mousemove", handleLockedMouseMove);
			window.removeEventListener("pointermove", handlePointerMove);
			window.removeEventListener("pointerup", handlePointerUp);
			window.removeEventListener("pointercancel", handlePointerUp);
			document.removeEventListener(
				"pointerlockchange",
				handlePointerLockChange
			);
			if (document.pointerLockElement === canvas) {
				document.exitPointerLock?.();
			}
		};
	}, [camera, gl, sensitivity]);

	useFrame((_, delta) => {
		const isSteering = enabledRef.current && (stick.x !== 0 || stick.y !== 0);
		// The stick walks out of a glide or a section, as the keys do
		if (isSteering) {
			if (isTransitioning.current) {
				isTransitioning.current = false;
				targetYaw.current = currentYaw.current;
				targetPitch.current = currentPitch.current;
			}
			if (activeSectionRef.current !== null) onExitSectionRef.current?.();
		}

		const feel = cinematicMode.isOn() ? CINEMATIC : DIRECT;

		// 1. Scripted Waypoint Transition (Cinematic easing curve)
		if (isTransitioning.current) {
			transitionProgress.current += delta / transitionDuration.current;
			const t = Math.min(1, transitionProgress.current);
			const eased = easeInOutCubic(t);

			// Lerp 3D position
			camera.position.lerpVectors(_startPos, _targetPos, eased);

			// Lerp orientation angles
			currentYaw.current = startYaw.current + diffYaw.current * eased;
			currentPitch.current = THREE.MathUtils.lerp(
				startPitch.current,
				targetPitchVal.current,
				eased
			);

			targetYaw.current = currentYaw.current;
			targetPitch.current = currentPitch.current;

			camera.rotation.order = "YXZ";
			camera.rotation.y = currentYaw.current;
			camera.rotation.x = currentPitch.current;
			camera.rotation.z = 0;

			// Transition complete -> smoothly transition to free-look
			if (t >= 1) {
				isTransitioning.current = false;
			}
			return;
		}

		// 2. Smoothly damp camera rotation in place (first-person look around)
		const rotDamp = Math.min(1, delta * feel.look);
		currentYaw.current = THREE.MathUtils.lerp(
			currentYaw.current,
			targetYaw.current,
			rotDamp
		);
		currentPitch.current = THREE.MathUtils.lerp(
			currentPitch.current,
			targetPitch.current,
			rotDamp
		);

		camera.rotation.order = "YXZ";
		camera.rotation.y = currentYaw.current;
		camera.rotation.x = currentPitch.current;
		camera.rotation.z = 0;

		// 3. Compute horizontal forward direction (XZ plane only)
		camera.getWorldDirection(_forward);
		_forward.y = 0;
		if (_forward.lengthSq() > 0.0001) {
			_forward.normalize();
		} else {
			_forward.set(0, 0, -1);
		}

		// 4. Compute horizontal right direction
		_right.crossVectors(_forward, camera.up).normalize();

		// 5. Combine keyboard inputs for 2D move
		_moveDir.set(0, 0, 0);
		const keys = activeKeys.current;

		if (keys.has("w") || keys.has("arrowup")) {
			_moveDir.add(_forward);
		}
		if (keys.has("s") || keys.has("arrowdown")) {
			_moveDir.sub(_forward);
		}
		if (keys.has("d") || keys.has("arrowright")) {
			_moveDir.add(_right);
		}
		if (keys.has("a") || keys.has("arrowleft")) {
			_moveDir.sub(_right);
		}

		if (_moveDir.lengthSq() > 0) {
			_moveDir.normalize();
		}

		// A half-pushed stick walks at half the pace
		if (isSteering) {
			_moveDir
				.addScaledVector(_forward, -stick.y)
				.addScaledVector(_right, stick.x)
				.clampLength(0, 1);
		}

		// 6. Smooth velocity acceleration & damping
		const targetVelocity = _moveDir.multiplyScalar(speed * feel.speed);
		const moveDamp = Math.min(1, delta * feel.move);
		velocity.current.lerp(targetVelocity, moveDamp);

		// 7. Apply 2D movement
		const deltaX = velocity.current.x * delta;
		const deltaZ = velocity.current.z * delta;

		const isWalking =
			Math.abs(deltaX) > 0.00001 || Math.abs(deltaZ) > 0.00001;
		// Crouch is an offset on top of the current height. Home has no seat, so
		// it counts as free walking. The eyes never go below a full crouch.
		const standingHeight = standingHeightRef.current;
		const canCrouch =
			activeSection === null || activeSection === MenuType.Hero;
		const drop =
			canCrouch && crouchMode.isOn()
				? THREE.MathUtils.clamp(
						camera.position.y +
							crouchRef.current -
							(standingHeight - CROUCH_DROP),
						0,
						CROUCH_DROP
					)
				: 0;
		const crouch = THREE.MathUtils.damp(crouchRef.current, drop, 10, delta);
		camera.position.y -= crouch - crouchRef.current;
		crouchRef.current = crouch;
		const eyeHeight = standingHeight - crouch;
		if (isWalking) {
			walk(camera.position, deltaX, deltaZ, colliders);

			// While walking, smoothly return to standing (or crouched) height
			camera.position.y = THREE.MathUtils.lerp(
				camera.position.y,
				eyeHeight,
				Math.min(1, delta * 3)
			);
		} else if (
			!isTransitioning.current &&
			activeSection === null &&
			Math.abs(camera.position.y - eyeHeight) > 0.005
		) {
			// Height changes without walking: crouching, or standing up after Esc
			// or a re-clicked menu button
			camera.position.y = THREE.MathUtils.lerp(
				camera.position.y,
				eyeHeight,
				Math.min(1, delta * 4)
			);
		}
	});

	return null;
}

export default SmoothCameraController;
