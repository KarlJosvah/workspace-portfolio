import { useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { RoomMesh } from "@/three/utils/RoomMesh.tsx";
import type {
	GLTFResult,
	RoomSubComponentProps,
} from "@/three/utils/roomTypes.ts";

interface InteractiveDrawerProps {
	node: THREE.Mesh;
	material: THREE.Material;
	label: string;
}

/**
 * Stateful desk drawer demonstrating component-level `userData.interaction`
 * override with smooth slide-open / slide-close animation.
 */
function InteractiveDrawer({ node, material, label }: InteractiveDrawerProps) {
	const [isOpen, setIsOpen] = useState(false);
	const meshRef = useRef<THREE.Mesh>(null);
	const baseZ = node.position.z;

	useFrame((_, delta) => {
		const mesh = meshRef.current;
		if (!mesh) return;
		const targetZ = isOpen ? baseZ + 0.25 : baseZ;
		mesh.position.z = THREE.MathUtils.lerp(
			mesh.position.z,
			targetZ,
			Math.min(1, delta * 10)
		);
	});

	return (
		<mesh
			ref={meshRef}
			name={node.name}
			geometry={node.geometry}
			material={material}
			position={[node.position.x, node.position.y, node.position.z]}
			rotation={node.rotation}
			scale={node.scale}
			castShadow
			receiveShadow
			userData={{
				interaction: {
					id: `drawer-${node.name}-${isOpen ? "open" : "closed"}`,
					label,
					prompt: isOpen ? "Close" : "Open",
					action: {
						type: "custom",
						onInteract: () => setIsOpen((prev) => !prev),
					},
				},
			}}
		/>
	);
}

/**
 * Dynamically discovers LED strip meshes mounted on the main desk.
 */
function getDeskLEDs(nodes: GLTFResult["nodes"]): THREE.Mesh[] {
	const desk = nodes.Desk;
	const children = (desk?.children ?? []) as THREE.Mesh[];
	return (
		children.length > 0
			? children.filter((c) => /^LED/i.test(c.name))
			: (Object.values(nodes) as THREE.Mesh[]).filter((n) =>
					/^LED\.?00[1-4]/i.test(n.name)
				)
	).sort((a, b) =>
		a.name.localeCompare(b.name, undefined, { numeric: true })
	);
}

/* -------------------------------------------------------------
 * 2. Desk & Seating (Main Desk, Drawer with Edge LEDs, Mat, Chair, Props)
 * ------------------------------------------------------------*/
export function DeskStation({
	nodes,
	glowMaterials,
	materials,
}: RoomSubComponentProps) {
	const deskLEDs = useMemo(() => getDeskLEDs(nodes), [nodes]);

	return (
		<group name="DeskStation">
			<RoomMesh
				node={nodes.Desk}
				material={glowMaterials.standard}
				castShadow
				receiveShadow
			>
				<InteractiveDrawer
					node={nodes.DeskDrawer001}
					material={glowMaterials.standard}
					label="Top Desk Drawer"
				/>
				<RoomMesh
					node={nodes.DeskDrawer002}
					material={glowMaterials.standard}
					castShadow
					receiveShadow
				/>
				<InteractiveDrawer
					node={nodes.DeskDrawer003}
					material={glowMaterials.standard}
					label="Bottom Desk Drawer"
				/>
				{deskLEDs.map((led) => (
					<RoomMesh
						key={led.name}
						node={led}
						material={glowMaterials.ledStrips}
						castShadow
					/>
				))}
			</RoomMesh>
			<RoomMesh
				node={nodes.DeskMat}
				material={glowMaterials.standard}
				castShadow
				receiveShadow
			/>
			<RoomMesh
				node={nodes.Chair}
				material={glowMaterials.standard}
				castShadow
				receiveShadow
			/>
			<RoomMesh
				node={nodes.TrashCan}
				material={glowMaterials.standard}
				castShadow
				receiveShadow
			/>
			<RoomMesh
				node={nodes.Rubik}
				material={glowMaterials.standard}
				castShadow
			/>
			<RoomMesh
				node={nodes.Mug}
				material={glowMaterials.standard}
				castShadow
				receiveShadow
			/>
			<RoomMesh
				node={nodes.Coaster}
				material={glowMaterials.standard}
				castShadow
			/>
			<RoomMesh
				node={nodes.AVR001}
				material={glowMaterials.lamp}
				castShadow
				receiveShadow
			/>
			<RoomMesh
				node={nodes.PokemonCard}
				material={materials?.PokemonCard}
				castShadow
				receiveShadow
			/>
			<RoomMesh
				node={nodes.BeatAnim}
				material={glowMaterials.subtle}
				castShadow
				receiveShadow
			/>
			<RoomMesh
				node={nodes.FootRest}
				material={glowMaterials.standard}
				castShadow
				receiveShadow
			/>
			<RoomMesh
				node={nodes.DeskFanSupport}
				material={glowMaterials.standard}
				castShadow
				receiveShadow
			>
				<RoomMesh
					node={nodes.DeskFan}
					material={glowMaterials.standard}
					castShadow
					receiveShadow
				/>
				<RoomMesh
					node={nodes.DeskFanPropellers}
					material={glowMaterials.standard}
					castShadow
					receiveShadow
				/>
			</RoomMesh>
		</group>
	);
}

export default DeskStation;
