import type * as THREE from "three";
import type { GlowMaterials } from "@/constants/emissionConfig.ts";
import type { MenuType } from "@/constants/menuConfig.ts";
import { MonitorScreen } from "@/three/components/MonitorScreen.tsx";
import { Drawer } from "@/three/room/Drawer.tsx";
import { WallClock } from "@/three/room/WallClock.tsx";
import { SCREENS } from "@/three/room/screens.ts";
import {
	DRAWER,
	HIDDEN,
	PALETTE_MATERIAL,
	SHADOW_RULES,
	TIER_RULES,
	WALL_CLOCK,
} from "@/three/room/roomRules.ts";

export interface RoomNodeProps {
	node: THREE.Object3D;
	glowMaterials: GlowMaterials;
	openScreens: ReadonlySet<MenuType>;
	onCloseScreen: (section: MenuType) => void;
}

const DEFAULT_SHADOWS = { cast: true, receive: true };

function matchRule<T>(
	rules: ReadonlyArray<[RegExp, T]>,
	name: string
): T | undefined {
	return rules.find(([pattern]) => pattern.test(name))?.[1];
}

function resolveShadows(name: string) {
	return matchRule(SHADOW_RULES, name) ?? DEFAULT_SHADOWS;
}

function resolveMaterial(
	mesh: THREE.Mesh,
	glowMaterials: GlowMaterials
): THREE.Material | THREE.Material[] {
	const own = mesh.material;
	if (Array.isArray(own) || own.name !== PALETTE_MATERIAL) return own;
	return glowMaterials[matchRule(TIER_RULES, mesh.name) ?? "standard"];
}

/**
 * Renders a GLB node and everything under it, following the model's own
 * hierarchy and applying the exceptions listed in roomRules.
 */
export function RoomNode({ node, ...room }: RoomNodeProps) {
	const { glowMaterials, openScreens, onCloseScreen } = room;
	if (HIDDEN.test(node.name)) return null;

	const children = node.children.map((child) => (
		<RoomNode key={child.uuid} node={child} {...room} />
	));
	const transform = {
		name: node.name,
		position: node.position,
		rotation: node.rotation,
		scale: node.scale,
	};

	const mesh = node as THREE.Mesh;
	if (!mesh.isMesh) return <group {...transform}>{children}</group>;

	if (WALL_CLOCK.test(mesh.name)) {
		return (
			<WallClock
				node={mesh}
				glowMaterials={glowMaterials}
				partShadows={resolveShadows}
			/>
		);
	}

	const material = resolveMaterial(mesh, glowMaterials);

	if (DRAWER.test(mesh.name)) {
		return (
			<Drawer node={mesh} material={material}>
				{children}
			</Drawer>
		);
	}

	const shadows = resolveShadows(mesh.name);
	const screen = SCREENS[mesh.name];
	const isOn = screen !== undefined && openScreens.has(screen.section);

	return (
		<mesh
			{...transform}
			geometry={mesh.geometry}
			// The panel covers a lit screen, so its glow is turned off
			material={isOn ? glowMaterials.standard : material}
			castShadow={shadows.cast}
			receiveShadow={shadows.receive}
		>
			{children}
			{isOn && (
				<MonitorScreen
					screenNode={mesh}
					title={screen.title}
					onClose={() => onCloseScreen(screen.section)}
				>
					<screen.Panel />
				</MonitorScreen>
			)}
		</mesh>
	);
}

export default RoomNode;
