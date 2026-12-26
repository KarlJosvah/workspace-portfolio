import { useEffect, useMemo } from "react";
import type * as THREE from "three";
import type { GlowMaterials } from "@/constants/emissionConfig.ts";
import { isClockPartLit } from "@/three/room/clockFace.ts";
import type { ShadowFlags } from "@/three/room/roomRules.ts";
import { useCurrentSecond } from "@/three/room/useCurrentSecond.ts";

/** Brightness of the paint on unlit parts: 1 is unchanged, 0 is black */
const UNLIT_SHADE = 0.25;

interface WallClockProps {
	/** The clock body; its children are the segments and ring marks */
	node: THREE.Mesh;
	glowMaterials: GlowMaterials;
	partShadows: (name: string) => ShadowFlags;
}

/** Shows the system time by switching the glow of each part on and off */
export function WallClock({
	node,
	glowMaterials,
	partShadows,
}: WallClockProps) {
	const time = useCurrentSecond();
	const unlit = useMemo(() => {
		const material = glowMaterials.standard.clone();
		// Multiplies the palette texture
		material.color.multiplyScalar(UNLIT_SHADE);
		return material;
	}, [glowMaterials]);
	useEffect(() => () => unlit.dispose(), [unlit]);

	return (
		<mesh
			name={node.name}
			position={node.position}
			rotation={node.rotation}
			scale={node.scale}
			geometry={node.geometry}
			material={glowMaterials.standard}
			castShadow={partShadows(node.name).cast}
			receiveShadow={partShadows(node.name).receive}
		>
			{(node.children as THREE.Mesh[]).map((part) => (
				<mesh
					key={part.uuid}
					name={part.name}
					position={part.position}
					rotation={part.rotation}
					scale={part.scale}
					geometry={part.geometry}
					material={
						isClockPartLit(part.name, time)
							? glowMaterials.neonSigns
							: unlit
					}
					castShadow={partShadows(part.name).cast}
					receiveShadow={partShadows(part.name).receive}
				/>
			))}
		</mesh>
	);
}
