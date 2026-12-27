/**
 * What the GLB cannot say about the room: which meshes glow, how they take part
 * in shadows, and which are not drawn. Names are as three.js loads them
 * ("Gnosis.Pyro" in Blender becomes "GnosisPyro").
 */
import type { EmissionTier } from "@/constants/emissionConfig.ts";

/** Meshes sharing this palette material get a glow tier; others keep their own */
export const PALETTE_MATERIAL = "Imphezia";

/** Markers, colliders and props that are never drawn (nor their children) */
export const HIDDEN = /^(COL_.*|SpawnPoint|HexLamp|DeskDrawerTarget\d+)$/i;

/** Desk drawers, which slide open and closed */
export const DRAWER = /^DeskDrawer\d+$/;

/** The clock that shows the system time (see WallClock) */
export const WALL_CLOCK = /^DigitalAnalogWallClock$/;

/** First match wins; anything unlisted is "standard" (no glow) */
export const TIER_RULES: ReadonlyArray<[RegExp, EmissionTier]> = [
	[/^LED\d/, "ledStrips"],
	[/^(LEDTriangle|WingsofFreedom|SwordProps$)/, "wallArt"],
	[/^(LedPS|GIElements$)/, "neonSigns"],
	[/^PCTower$/, "pcAccents"],
	[/^(MonitorScreen\d|PCTowerScreen$|LapTopScreen$)/, "screen"],
	[/^(Ceiling$|CeilingLamp|Light$|AVR\d|MysteryBox$)/, "lamp"],
	// subtle: peripherals, audio and small indicators
	[/^(Floor|Keyboard|Mouse|PowerButton|WebCam|CoolingPad)$/, "subtle"],
	[/^(USBFflash|HardDisk|BeatAnim|Speaker\d|HeadSet\d)/, "subtle"],
	// subtle: chess
	[/^Chess(Board$|White|Black)/, "subtle"],
	// subtle: shelf collectibles and decorations
	[/^(FumaShuriken|Shuriken|Kunai\d|SAOCrystal|GymBadges|RaceCircuit)/, "subtle"],
	[/^(Molecules|CelestiaStructures|CRAPedestal|CRARayMkIII)$/, "subtle"],
	[/^(YieldSign|TrafficCone|Tetris|Pacman$|PacmanGhost)/, "subtle"],
	// subtle: gaming corner
	[/^(PS\d|Xbox|ControllerHanger$|TwinsLightWings$)/, "subtle"],
];

export interface ShadowFlags {
	cast: boolean;
	receive: boolean;
}

/** First match wins; anything unlisted both casts and receives */
export const SHADOW_RULES: ReadonlyArray<[RegExp, ShadowFlags]> = [
	// Self-lit surfaces that take no part in shadows
	[/^(MonitorScreen\d|DigitalClock)/, { cast: false, receive: false }],
	// Room shell and other flat surfaces
	[
		/^(Floor|Wall|Ceiling|CarpetDesk|CarpetChess|CRAStageFloor)$/,
		{ cast: false, receive: true },
	],
	// Small or glowing items
	[/^(LED\d|LEDTriangle|LedPS|GIElements$|Light$)/, { cast: true, receive: false }],
	[/^(Keyboard|Mouse|Rubik|Coaster|TVRemote)$/, { cast: true, receive: false }],
	[/^(Speaker\d|HeadSet|MCHeart|MCHunger|MCXPBar)/, { cast: true, receive: false }],
	[/^(Chess(White|Black)|TwinsLightWings$)/, { cast: true, receive: false }],
	[/^(Gnosis|FatuiDelusion)/, { cast: true, receive: false }],
];
