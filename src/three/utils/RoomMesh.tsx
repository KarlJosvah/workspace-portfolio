import * as THREE from "three";
import type { ThreeElements } from "@react-three/fiber";
import type { InteractableDefinition } from "@/constants/interactions.ts";

export type RoomMeshProps = ThreeElements["mesh"] & {
	node: THREE.Mesh;
	material?: THREE.Material | THREE.Material[];
	/** Optional component-level interaction metadata (overrides central registry) */
	interaction?: InteractableDefinition;
};

/**
 * Reusable mesh wrapper that automatically reads geometry, position, rotation,
 * and scale directly from the loaded GLB node, while allowing optional prop overrides.
 */
export function RoomMesh({
	node,
	material,
	position,
	rotation,
	scale,
	name,
	interaction,
	userData,
	children,
	...rest
}: RoomMeshProps) {
	const mergedUserData = interaction
		? { ...userData, interaction }
		: userData;

	return (
		<mesh
			name={name ?? node.name}
			geometry={node.geometry}
			material={material ?? node.material}
			position={position ?? node.position}
			rotation={rotation ?? node.rotation}
			scale={scale ?? node.scale}
			userData={mergedUserData}
			{...rest}
		>
			{children}
		</mesh>
	);
}

export default RoomMesh;
