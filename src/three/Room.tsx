import { useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import type { ThreeElements } from "@react-three/fiber";
import { createGlowMaterials } from "@/constants/emissionConfig.ts";
import type { MenuType } from "@/constants/menuConfig.ts";
import { RoboCanonArms } from "@/three/room/RoboCanonArms.tsx";
import { RoomNode } from "@/three/room/RoomNode.tsx";
import { TumblingCubes } from "@/three/room/TumblingCubes.tsx";
import { DeskFan } from "@/three/room/DeskFan.tsx";
import { SpinningShuriken } from "@/three/room/SpinningShuriken.tsx";
import { SleepingZs } from "@/three/room/SleepingZs.tsx";
import { useOpenScreens } from "@/three/room/useOpenScreens.ts";
import { MODEL_URL, type GLTFResult } from "@/three/utils/roomTypes.ts";

export type RoomProps = ThreeElements["group"] & {
	activeSection?: MenuType | null;
	onExitSection?: () => void;
	/** Silences the room while something else has the screen */
	muted?: boolean;
};

export function Room({
	activeSection,
	onExitSection,
	muted = false,
	...props
}: RoomProps = {}) {
	const { scene, materials } = useGLTF(MODEL_URL) as unknown as GLTFResult;
	const { openScreens, closeScreen } = useOpenScreens(
		activeSection,
		onExitSection
	);

	// Create cloned materials for each emission tier
	const glowMaterials = useMemo(
		() => createGlowMaterials(materials.Imphezia),
		[materials.Imphezia]
	);

	const snorlax = scene.getObjectByName("Snorlax");

	return (
		<group {...props} dispose={null}>
			{scene.children.map((node) => (
				<RoomNode
					key={node.uuid}
					node={node}
					glowMaterials={glowMaterials}
					openScreens={openScreens}
					onCloseScreen={closeScreen}
				/>
			))}
			<RoboCanonArms />
			<TumblingCubes />
			<SpinningShuriken />
			<DeskFan muted={muted} />
			{snorlax && <SleepingZs sleeper={snorlax} muted={muted} />}
		</group>
	);
}

useGLTF.preload(MODEL_URL);
export default Room;
