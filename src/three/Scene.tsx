import { CAMERA_CONFIG, INTERACT_RANGE } from "@/constants/global.ts";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { Stats } from "@react-three/drei";
import { Bloom, EffectComposer } from "@react-three/postprocessing";
import type * as THREE from "three";
import SmoothCameraController from "@/three/utils/SmoothCameraController.tsx";
import { ScenePreloader } from "@/three/utils/ScenePreloader.tsx";
import {
	LookAtDetector,
	type LookAtTarget,
} from "@/three/utils/LookAtDetector.tsx";
import Room from "@/three/Room.tsx";
import { TargetOutline } from "@/three/components/TargetOutline.tsx";
import { RoomLighting } from "@/three/lighting/RoomLighting.tsx";
import { MenuType } from "@/constants/menuConfig.ts";

interface SceneProps {
	activeSection?: MenuType | null;
	onExitSection?: () => void;
	showStats?: boolean;
	onReady?: () => void;
	controlsEnabled?: boolean;
	/** Silences the sounds of the room */
	muted?: boolean;
	onLookAtChange?: (target: LookAtTarget | null) => void;
	/** Outline the looked-at interactable */
	highlightTarget?: boolean;
}

export function Scene({
	activeSection = null,
	onExitSection,
	showStats: controlledShowStats,
	onReady,
	controlsEnabled = true,
	muted = false,
	onLookAtChange,
	highlightTarget = false,
}: SceneProps) {
	const [showHelpers, setShowHelpers] = useState(false);
	const [internalShowStats, setInternalShowStats] = useState(false);
	const showStats = controlledShowStats ?? internalShowStats;
	const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
	// Hold R3F's render loop until the preloader has warmed the scene in small
	// slices; otherwise its first frame compiles/uploads everything in one long task.
	const [frameloop, setFrameloop] = useState<"never" | "always">("never");

	const handleReady = useCallback(() => {
		setFrameloop("always");
		onReady?.();
	}, [onReady]);

	// Toggle light helpers visibility with `L` and FPS performance stats with `F` or `P`
	useEffect(() => {
		const handleKeyDown = (e: KeyboardEvent) => {
			const target = e.target as HTMLElement | null;
			if (
				target &&
				(target.tagName === "INPUT" ||
					target.tagName === "TEXTAREA" ||
					target.isContentEditable)
			) {
				return;
			}

			if (e.key === "l" || e.key === "L") {
				setShowHelpers((prev) => !prev);
			}

			if (
				e.key === "f" ||
				e.key === "F" ||
				e.key === "p" ||
				e.key === "P"
			) {
				setInternalShowStats((prev) => !prev);
				const renderer = rendererRef.current;
				if (renderer) {
					console.log("Draw Calls:", renderer.info.render.calls);
					console.log("Triangles:", renderer.info.render.triangles);
					console.log(
						"Geometries in Memory:",
						renderer.info.memory.geometries
					);
					console.log(
						"Textures in Memory:",
						renderer.info.memory.textures
					);
				}
			}
		};

		window.addEventListener("keydown", handleKeyDown);
		return () => {
			window.removeEventListener("keydown", handleKeyDown);
		};
	}, []);

	return (
		<Canvas
			shadows
			frameloop={frameloop}
			onCreated={({ gl }) => {
				rendererRef.current = gl;
			}}
			camera={{
				position: CAMERA_CONFIG.INITIAL_POSITION,
				fov: CAMERA_CONFIG.FOV,
				near: 0.1,
				far: 100,
			}}
			className="three-canvas"
		>
			{/* FPS performance indicator (stats.js panel) */}
			{showStats && <Stats className="fps-stats" showPanel={0} />}

			<Suspense fallback={null}>
				<RoomLighting showHelpers={showHelpers} shadowLamps={[1, 2, 3, 4, 9, 10, 11, 12]} />
				<Room
					activeSection={activeSection}
					onExitSection={onExitSection}
					muted={muted}
				/>
				<ScenePreloader onReady={handleReady} />
				<LookAtDetector
					enabled={controlsEnabled}
					maxDistance={INTERACT_RANGE}
					onTargetChange={onLookAtChange}
				/>
				{/* First-person camera controller: Look-around in place & WASD 2D walk (No zoom) */}
				<SmoothCameraController
					height={CAMERA_CONFIG.PLAYER_HEIGHT}
					speed={CAMERA_CONFIG.WALK_SPEED}
					spawnNodeName="SpawnPoint"
					lookAtTarget="Desk"
					enabled={controlsEnabled}
					activeSection={activeSection}
					onExitSection={onExitSection}
				/>
			</Suspense>

			{/* Bloom post-processing for high-emission palette glow */}
			{/* autoClear is off because the outline pass requires it */}
			<EffectComposer autoClear={false}>
				<Bloom
					luminanceThreshold={1.0}
					luminanceSmoothing={0.25}
					intensity={1.2}
					mipmapBlur
				/>
				<TargetOutline enabled={highlightTarget} />
			</EffectComposer>
		</Canvas>
	);
}

export default Scene;
