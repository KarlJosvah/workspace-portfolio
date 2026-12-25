import { useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { RoomMesh } from "@/three/utils/RoomMesh.tsx";
import { getPointedObject } from "@/three/utils/pointedObjectStore.ts";
import type {
	GLTFResult,
	RoomSubComponentProps,
} from "@/three/utils/roomTypes.ts";

interface InteractiveDrawerProps {
	node: THREE.Mesh;
	material: THREE.Material;
	drawerNumber: number;
	/** Optional explicit slide distance in meters (defaults to mesh length along forward direction) */
	slideDistance?: number;
	/** Ratio of the computed slide distance to open (default 0.9 = 90%) */
	slideRatio?: number;
	/** Seconds after looking away before an open drawer auto-closes (default 4) */
	autoCloseDelay?: number;
}

/**
 * Resolves the material for a child mesh inside a drawer:
 * uses the scene's standard glow material for shared `Imphezia` meshes,
 * or falls back to the node's own GLB material for custom-textured props.
 */
function resolveDrawerChildMaterial(
	child: THREE.Object3D,
	defaultMaterial: THREE.Material
): THREE.Material | undefined {
	const mesh = child as THREE.Mesh;
	if (!mesh.isMesh || !mesh.material) return defaultMaterial;
	if (Array.isArray(mesh.material)) return undefined;
	return mesh.material.name === "Imphezia" ? defaultMaterial : undefined;
}

/**
 * Recursively renders non-target children of a drawer so they move
 * alongside the drawer when it opens or closes.
 */
function DrawerChildren({
	parent,
	defaultMaterial,
}: {
	parent: THREE.Object3D;
	defaultMaterial: THREE.Material;
}) {
	const children = useMemo(
		() => parent.children.filter((c) => !/target/i.test(c.name)),
		[parent]
	);

	return (
		<>
			{children.map((child) => {
				if ((child as THREE.Mesh).isMesh) {
					return (
						<RoomMesh
							key={child.uuid}
							node={child as THREE.Mesh}
							material={resolveDrawerChildMaterial(
								child,
								defaultMaterial
							)}
							castShadow
							receiveShadow
						>
							<DrawerChildren
								parent={child}
								defaultMaterial={defaultMaterial}
							/>
						</RoomMesh>
					);
				}

				return (
					<group
						key={child.uuid}
						name={child.name}
						position={child.position}
						rotation={child.rotation}
						scale={child.scale}
					>
						<DrawerChildren
							parent={child}
							defaultMaterial={defaultMaterial}
						/>
					</group>
				);
			})}
		</>
	);
}

function isDescendantOrSelf(
	obj: THREE.Object3D | null | undefined,
	ancestor: THREE.Object3D | null
): boolean {
	if (!obj || !ancestor) return false;
	let curr: THREE.Object3D | null = obj;
	while (curr) {
		if (curr === ancestor) return true;
		curr = curr.parent;
	}
	return false;
}

/**
 * Stateful desk drawer demonstrating component-level `userData.interaction`
 * override with smooth 2D-plane slide-open / slide-close animation toward
 * its `Desk.Drawer.Target.xxx` child marker.
 */
function InteractiveDrawer({
	node,
	material,
	drawerNumber,
	slideDistance,
	slideRatio = 0.9,
	autoCloseDelay = 4,
}: InteractiveDrawerProps) {
	const [isOpen, setIsOpen] = useState(false);
	const meshRef = useRef<THREE.Mesh>(null);
	const unpointedElapsedRef = useRef(0);
	const basePos = useMemo(() => node.position.clone(), [node]);

	// Compute 2D XZ forward direction from drawer's Target child (ignoring Y altitude)
	// and measure the drawer mesh's actual length along that direction.
	const slideOffset = useMemo(() => {
		const targetNode = node.children.find((c) => /target/i.test(c.name));
		const dir = new THREE.Vector3(0, 0, 1);

		if (targetNode) {
			dir.copy(targetNode.position).applyQuaternion(node.quaternion);
			dir.y = 0;
			if (dir.lengthSq() > 1e-6) {
				dir.normalize();
			} else {
				dir.set(0, 0, 1);
			}
		}

		let distance = slideDistance;
		if (distance === undefined) {
			if (!node.geometry.boundingBox) {
				node.geometry.computeBoundingBox();
			}
			const box = node.geometry.boundingBox;
			if (box) {
				const size = new THREE.Vector3()
					.subVectors(box.max, box.min)
					.multiply(
						new THREE.Vector3(
							Math.abs(node.scale.x),
							Math.abs(node.scale.y),
							Math.abs(node.scale.z)
						)
					);
				const localDir = dir
					.clone()
					.applyQuaternion(node.quaternion.clone().invert())
					.normalize();
				distance =
					Math.abs(localDir.x) * size.x +
					Math.abs(localDir.y) * size.y +
					Math.abs(localDir.z) * size.z;
			} else {
				distance = 0.25;
			}
		}

		return dir.multiplyScalar(distance * slideRatio);
	}, [node, slideDistance, slideRatio]);

	useFrame((_, delta) => {
		const mesh = meshRef.current;
		if (!mesh) return;

		if (isOpen) {
			if (isDescendantOrSelf(getPointedObject(), mesh)) {
				unpointedElapsedRef.current = 0;
			} else {
				unpointedElapsedRef.current += delta;
				if (unpointedElapsedRef.current >= autoCloseDelay) {
					unpointedElapsedRef.current = 0;
					setIsOpen(false);
				}
			}
		} else {
			unpointedElapsedRef.current = 0;
		}

		const factor = isOpen ? 1 : 0;
		const targetX = basePos.x + slideOffset.x * factor;
		const targetZ = basePos.z + slideOffset.z * factor;
		const alpha = Math.min(1, delta * 10);
		mesh.position.x = THREE.MathUtils.lerp(mesh.position.x, targetX, alpha);
		mesh.position.z = THREE.MathUtils.lerp(mesh.position.z, targetZ, alpha);
	});

	return (
		<mesh
			ref={meshRef}
			name={node.name}
			geometry={node.geometry}
			material={material}
			position={[basePos.x, basePos.y, basePos.z]}
			rotation={node.rotation}
			scale={node.scale}
			castShadow
			receiveShadow
			userData={{
				interaction: {
					id: `drawer-${node.name}-${isOpen ? "open" : "closed"}`,
					promptKey: isOpen
						? "interactions.drawer.close"
						: "interactions.drawer.open",
					promptParams: { number: drawerNumber },
					action: {
						type: "custom",
						onInteract: () => setIsOpen((prev) => !prev),
					},
				},
			}}
		>
			<DrawerChildren parent={node} defaultMaterial={material} />
		</mesh>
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

/**
 * Dynamically discovers static Desk.Support.* meshes under the Desk.
 */
function getDeskSupports(nodes: GLTFResult["nodes"]): THREE.Mesh[] {
	const desk = nodes.Desk;
	const children = (desk?.children ?? []) as THREE.Mesh[];
	return (
		children.length > 0
			? children.filter((c) => /^Desk\.?Support/i.test(c.name))
			: (Object.values(nodes) as THREE.Mesh[]).filter((n) =>
					/^Desk\.?Support/i.test(n.name)
				)
	).sort((a, b) =>
		a.name.localeCompare(b.name, undefined, { numeric: true })
	);
}

/**
 * Dynamically discovers Desk.Drawer.xxx meshes (excluding Desk.Drawer.Target.xxx).
 */
function getDeskDrawers(nodes: GLTFResult["nodes"]): THREE.Mesh[] {
	const desk = nodes.Desk;
	const children = (desk?.children ?? []) as THREE.Mesh[];
	const pattern = /^Desk\.?Drawer\.?\d+$/i;
	return (
		children.length > 0
			? children.filter((c) => pattern.test(c.name))
			: (Object.values(nodes) as THREE.Mesh[]).filter((n) =>
					pattern.test(n.name)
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
	const deskSupports = useMemo(() => getDeskSupports(nodes), [nodes]);
	const deskDrawers = useMemo(() => getDeskDrawers(nodes), [nodes]);

	return (
		<group name="DeskStation">
			<RoomMesh
				node={nodes.Desk}
				material={glowMaterials.standard}
				castShadow
				receiveShadow
			>
				{deskSupports.map((support) => (
					<RoomMesh
						key={support.name}
						node={support}
						material={glowMaterials.standard}
						castShadow
						receiveShadow
					/>
				))}
				{deskDrawers.map((drawer, index) => (
					<InteractiveDrawer
						key={drawer.name}
						node={drawer}
						material={glowMaterials.standard}
						drawerNumber={index + 1}
					/>
				))}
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
