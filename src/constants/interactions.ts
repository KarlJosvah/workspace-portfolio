import { PropertyBinding } from "three";
import { MenuType } from "@/constants/menuConfig.ts";
import { fanSwitch } from "@/three/room/fanSwitch.ts";
import { playPowerButton, playSwordSlide } from "@/three/room/propSounds.ts";
import { shurikenSpin } from "@/three/room/shurikenSpin.ts";

export type InteractionAction =
	| { type: "section"; section: MenuType }
	| {
			type: "inspect";
			title: string;
			subtitle?: string;
			description: string;
	  }
	/** A handheld-game message box, one string per line */
	| { type: "dialog"; lines: string[] }
	| { type: "custom"; onInteract: () => void };

export interface InteractableDefinition {
	/** Unique identifier for change-detection in LookAtDetector */
	id: string;
	/** i18n translation key for the enhanced [E] prompt (e.g. "Open Desk Drawer #1") */
	promptKey: string;
	/** Optional interpolation params for `promptKey` */
	promptParams?: Record<string, string | number>;
	action: InteractionAction;
	/** Set for a manual group: its members are outlined and inspected as one */
	grouped?: boolean;
}

interface RegistryEntry {
	match: string | RegExp;
	config: Omit<InteractableDefinition, "id"> & { id?: string };
}

/**
 * Objects that act as one, wherever they sit in the model. Use this when a
 * set has no parent of its own, or when only some of its pieces belong.
 */
interface InteractionGroup {
	/** Object names exactly as in the model, e.g. "Switch.Tablet" */
	members: string[];
	config: Omit<InteractableDefinition, "id" | "grouped"> & { id: string };
}

/** The eight Kanto gym badges on the fridge, each inspectable on its own */
const KANTO_BADGES: {
	name: string;
	leader: string;
	city: string;
	type: string;
}[] = [
	{
		name: "Boulder",
		leader: "Brock",
		city: "Pewter City",
		type: "Rock",
	},
	{
		name: "Cascade",
		leader: "Misty",
		city: "Cerulean City",
		type: "Water",
	},
	{
		name: "Thunder",
		leader: "Lt. Surge",
		city: "Vermilion City",
		type: "Electric",
	},
	{
		name: "Rainbow",
		leader: "Erika",
		city: "Celadon City",
		type: "Grass",
	},
	{
		name: "Soul",
		leader: "Koga",
		city: "Fuchsia City",
		type: "Poison",
	},
	{
		name: "Marsh",
		leader: "Sabrina",
		city: "Saffron City",
		type: "Psychic",
	},
	{
		name: "Volcano",
		leader: "Blaine",
		city: "Cinnabar Island",
		type: "Fire",
	},
	{
		name: "Earth",
		leader: "Giovanni",
		city: "Viridian City",
		type: "Ground",
	},
];

/** The seven Gnoses on the chess area shelf, each inspectable on its own */
const GNOSES: { element: string; nation: string; description: string }[] = [
	{
		element: "Anemo",
		nation: "Mondstadt",
		description:
			"Chess piece of the Anemo Archon, Barbatos, who watches over the city of freedom.",
	},
	{
		element: "Geo",
		nation: "Liyue",
		description:
			"Chess piece of the Geo Archon, Morax, keeper of the land of contracts.",
	},
	{
		element: "Electro",
		nation: "Inazuma",
		description:
			"Chess piece of the Electro Archon, whose nation pursues eternity.",
	},
	{
		element: "Dendro",
		nation: "Sumeru",
		description:
			"Chess piece of the Dendro Archon, patron of the nation of wisdom.",
	},
	{
		element: "Hydro",
		nation: "Fontaine",
		description:
			"Chess piece of the Hydro Archon, from the nation of justice.",
	},
	{
		element: "Pyro",
		nation: "Natlan",
		description: "Chess piece of the Pyro Archon, from the nation of war.",
	},
	{
		element: "Cryo",
		nation: "Snezhnaya",
		description:
			"Chess piece of the Cryo Archon, the Tsaritsa, who seeks to gather the other Gnoses.",
	},
];

const INTERACTION_GROUPS: InteractionGroup[] = [
	{
		members: [
			"Switch.Tablet",
			"Switch.Joy.Con.Left.001",
			"Switch.Joy.Con.Right.001",
		],
		config: {
			id: "nintendo-switch",
			promptKey: "interactions.prompts.nintendoSwitch",
			action: {
				type: "inspect",
				title: "Nintendo Switch Station",
				subtitle: "Gaming Console Zone",
				description:
					"Docked console flanked by spare Joy-Cons and game cartridges.",
			},
		},
	},
];

/**
 * Central interaction registry for GLB nodes.
 * Supports exact sanitized node names or RegExp patterns.
 * Component-level `userData.interaction` (as set by room/Drawer.tsx)
 * takes precedence over entries defined here.
 */
const INTERACTION_REGISTRY: RegistryEntry[] = [
	// ── Monitors & Laptop → Focus Section Terminals ──────────────
	{
		match: /^Monitor(Screen)?001$/i,
		config: {
			id: "monitor-featured",
			promptKey: "interactions.prompts.monitorFeatured",
			action: { type: "section", section: MenuType.FeaturedProjects },
		},
	},
	{
		match: /^Monitor(Screen)?002$/i,
		config: {
			id: "monitor-recommended",
			promptKey: "interactions.prompts.monitorRecommended",
			action: { type: "section", section: MenuType.RecommendedProjects },
		},
	},
	{
		match: /^Monitor(Screen)?003$/i,
		config: {
			id: "monitor-contact",
			promptKey: "interactions.prompts.monitorContact",
			action: { type: "section", section: MenuType.Contact },
		},
	},
	{
		match: /^LapTop(Body|Lid|Screen)$/i,
		config: {
			id: "laptop-experiences",
			promptKey: "interactions.prompts.laptopExperiences",
			action: {
				type: "section",
				section: MenuType.ProfessionalExperiences,
			},
		},
	},

	// ── Inspectable Collectibles & Props ─────────────────────────
	{
		match: "PokemonCard",
		config: {
			promptKey: "interactions.prompts.pokemonCard",
			action: {
				type: "inspect",
				title: "Collector Pokémon Card",
				subtitle: "Desk Collectible",
				description:
					"A holographic trading card resting beside the laptop setup.",
			},
		},
	},
	{
		match: /^Katana$/i,
		config: {
			promptKey: "interactions.prompts.katana",
			action: {
				type: "inspect",
				title: "Katana",
				subtitle: "Wall Display",
				description:
					"Mounted on the upper desk shelf alongside its companion blades, the Wakizashi and Tantō.",
			},
		},
	},
	{
		match: /^Wakizashi$/i,
		config: {
			promptKey: "interactions.prompts.wakizashi",
			action: {
				type: "inspect",
				title: "Wakizashi",
				subtitle: "Wall Display",
				description:
					"Traditional Japanese short sword displayed beneath the Katana.",
			},
		},
	},
	{
		match: /^Tantō$/i,
		config: {
			promptKey: "interactions.prompts.tanto",
			action: {
				type: "inspect",
				title: "Tantō",
				subtitle: "Wall Display",
				description:
					"Compact blade completing the traditional three-sword daishō display.",
			},
		},
	},
	{
		match: "Rubik",
		config: {
			promptKey: "interactions.prompts.rubik",
			action: {
				type: "inspect",
				title: "3×3×3 Rubik's Cube",
				subtitle: "Desk Puzzle",
				description:
					"A classic speedcube sitting on the desk—also the inspiration behind the loading screen.",
			},
		},
	},
	{
		match: "Snorlax",
		config: {
			promptKey: "interactions.prompts.snorlax",
			action: {
				type: "dialog",
				// The line from the games, so it is not translated
				lines: ["A sleeping POKéMON", "blocks the way!"],
			},
		},
	},
	{
		// "Fuma.Shuriken", whose dot the loader strips
		match: "FumaShuriken",
		config: {
			promptKey: "interactions.prompts.fumaShuriken",
			action: { type: "custom", onInteract: shurikenSpin.start },
		},
	},
	{
		match: "PowerButton",
		config: {
			promptKey: "interactions.prompts.powerButton",
			action: { type: "custom", onInteract: playPowerButton },
		},
	},
	{
		// The group, so that its support counts too
		match: "SwordProps",
		config: {
			promptKey: "interactions.prompts.swordProps",
			action: { type: "custom", onInteract: playSwordSlide },
		},
	},
	{
		// The support, which parents the fan and its propellers
		match: "DeskFanSupport",
		config: {
			promptKey: "interactions.prompts.deskFan",
			action: { type: "custom", onInteract: fanSwitch.toggle },
		},
	},
	{
		match: "AnbuMask",
		config: {
			promptKey: "interactions.prompts.anbuMask",
			action: {
				type: "inspect",
				title: "ANBU Black Ops Mask",
				subtitle: "Shelf Collectible",
				description:
					"Porcelain shinobi mask displayed next to the kunai and shuriken collection.",
			},
		},
	},
	{
		match: "MarionetteNotebook",
		config: {
			promptKey: "interactions.prompts.marionetteNotebook",
			action: {
				type: "inspect",
				title: "Marionette Notebook",
				subtitle: "Shelf Archive",
				description:
					"Illustrated sketchbook and notes kept on the storage shelves.",
			},
		},
	},
	{
		match: "NFSMWPlate",
		config: {
			promptKey: "interactions.prompts.nfsmwPlate",
			action: {
				type: "inspect",
				title: "Need for Speed: Most Wanted Plate",
				subtitle: "Room Memorabilia",
				description:
					"A nod to Rockport City and one of the most iconic racing games ever made.",
			},
		},
	},
	{
		match: "CRAStage",
		config: {
			promptKey: "interactions.prompts.craStage",
			action: {
				type: "inspect",
				title: "CRA Robotics Arena",
				subtitle: "Custom Diorama",
				description:
					"A miniature robotics competition stage complete with crates, canon, and cube bots.",
			},
		},
	},
	{
		// Only the board, which parents Pac-Man and the ghosts: every part then
		// resolves to it, so the whole set is outlined and inspected
		match: /^Pacman\.?Board$/i,
		config: {
			id: "pacman-set",
			promptKey: "interactions.prompts.pacman",
			action: {
				type: "inspect",
				title: "Pac-Man Tabletop Set",
				subtitle: "Retro Corner",
				description:
					"Blinky, Pinky, Inky, and Clyde chasing across the miniature maze board.",
			},
		},
	},
	{
		match: /^Chess(Board|White|Black)/i,
		config: {
			id: "chess-set",
			promptKey: "interactions.prompts.chessSet",
			action: {
				type: "inspect",
				title: "Strategy Chess Table",
				subtitle: "Chess Area",
				description:
					"A full 32-piece board set up beside the Gnosis collection for late-night matches.",
			},
		},
	},
	...GNOSES.map(({ element, nation, description }): RegistryEntry => ({
		match: new RegExp(`^Gnosis\\.?${element}`, "i"),
		config: {
			id: `gnosis-${element.toLowerCase()}`,
			promptKey: `interactions.prompts.gnosis${element}`,
			action: {
				type: "inspect",
				title: `${element} Gnosis`,
				subtitle: `Teyvat Artifacts · ${nation}`,
				description,
			},
		},
	})),
	{
		match: /^SAO\.?Crystal/i,
		config: {
			id: "sao-crystals",
			promptKey: "interactions.prompts.saoCrystals",
			action: {
				type: "inspect",
				title: "Aincrad Crystals",
				subtitle: "Shelf Collectibles",
				description:
					"Teleport, healing, and antidote crystals glowing softly on the shelf.",
			},
		},
	},
	...KANTO_BADGES.map(
		({ name, leader, city, type }): RegistryEntry => ({
			match: new RegExp(`^Gym\\.?Badges\\.?Kanto\\.?${name}`, "i"),
			config: {
				id: `kanto-badge-${name.toLowerCase()}`,
				promptKey: `interactions.prompts.kantoBadge${name}`,
				action: {
					type: "inspect",
					title: `${name} Badge`,
					subtitle: `Kanto League · ${city}`,
					description: `Awarded by ${leader}, the ${type}-type Gym Leader of ${city}.`,
				},
			},
		})
	),
	{
		match: "PS5",
		config: {
			promptKey: "interactions.prompts.ps5",
			action: {
				type: "inspect",
				title: "PlayStation 5",
				subtitle: "Gaming Console Zone",
				description:
					"Part of the full PlayStation lineage (PS1 through PS5) lined up in the gaming corner.",
			},
		},
	},
	{
		match: "XboxX",
		config: {
			promptKey: "interactions.prompts.xboxX",
			action: {
				type: "inspect",
				title: "Xbox Series X",
				subtitle: "Gaming Console Zone",
				description:
					"Standing monolith paired with wall-mounted controllers.",
			},
		},
	},
];

export function findRegistryInteraction(
	nodeName: string
): InteractableDefinition | null {
	// Groups first, so a listed object is never claimed by a pattern
	const group = INTERACTION_GROUPS.find(({ members }) =>
		// The loader strips dots and the like from names, so do the same here
		members.some(
			(member) => PropertyBinding.sanitizeNodeName(member) === nodeName
		)
	);
	if (group) return { ...group.config, grouped: true };

	for (const entry of INTERACTION_REGISTRY) {
		const matched =
			typeof entry.match === "string"
				? entry.match === nodeName
				: entry.match.test(nodeName);
		if (matched) {
			return {
				id: entry.config.id ?? nodeName,
				...entry.config,
			};
		}
	}
	return null;
}
