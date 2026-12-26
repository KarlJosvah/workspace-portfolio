import { useMemo, useRef, useState, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { getPointedObject } from "@/three/utils/pointedObjectStore.ts";

interface DrawerProps {
	node: THREE.Mesh;
	material: THREE.Material | THREE.Material[];
	/** Everything inside the drawer, so it slides along with it */
	children?: ReactNode;
	/** Optional explicit slide distance in meters (defaults to mesh length along forward direction) */
	slideDistance?: number;
	/** Ratio of the computed slide distance to open (default 0.9 = 90%) */
	slideRatio?: number;
	/** Seconds after looking away before an open drawer auto-closes (default 4) */
	autoCloseDelay?: number;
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
export function Drawer({
	node,
	material,
	children,
	slideDistance,
	slideRatio = 0.9,
	autoCloseDelay = 4,
}: DrawerProps) {
	const drawerNumber = Number(node.name.match(/\d+$/)?.[0]);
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
			{children}
		</mesh>
	);
}

export default Drawer;
