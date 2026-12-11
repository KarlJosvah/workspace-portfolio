import { MenuType } from "@/constants/menuConfig.ts";

export type InteractionAction =
	| { type: "section"; section: MenuType }
	| {
			type: "inspect";
			title: string;
			subtitle?: string;
			description: string;
	  }
	| { type: "custom"; onInteract: () => void };

export interface InteractableDefinition {
	/** Unique identifier for change-detection in LookAtDetector */
	id: string;
	/** Display name shown in the top-center HUD */
	label: string;
	/** Verb shown next to the [E] keycap (defaults to "Interact") */
	prompt?: string;
	action: InteractionAction;
}

interface RegistryEntry {
	match: string | RegExp;
	config: Omit<InteractableDefinition, "id"> & { id?: string };
}

/**
 * Central interaction registry for GLB nodes.
 * Supports exact sanitized node names or RegExp patterns.
 * Component-level `userData.interaction` (via <RoomMesh interaction={...} />)
 * takes precedence over entries defined here.
 */
const INTERACTION_REGISTRY: RegistryEntry[] = [
	// ── Monitors & Laptop → Focus Section Terminals ──────────────
	{
		match: /^Monitor(Screen)?001$/i,
		config: {
			id: "monitor-featured",
			label: "Featured Projects Monitor",
			prompt: "View Terminal",
			action: { type: "section", section: MenuType.FeaturedProjects },
		},
	},
	{
		match: /^Monitor(Screen)?002$/i,
		config: {
			id: "monitor-recommended",
			label: "Recommended Projects Monitor",
			prompt: "View Terminal",
			action: { type: "section", section: MenuType.RecommendedProjects },
		},
	},
	{
		match: /^Monitor(Screen)?003$/i,
		config: {
			id: "monitor-contact",
			label: "Contact Monitor",
			prompt: "View Terminal",
			action: { type: "section", section: MenuType.Contact },
		},
	},
	{
		match: /^LapTop(Body|Lid|Screen)$/i,
		config: {
			id: "laptop-experiences",
			label: "Workstation Laptop",
			prompt: "View Experiences",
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
			label: "Pokémon Card",
			prompt: "Inspect",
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
			label: "Katana",
			prompt: "Inspect",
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
			label: "Wakizashi",
			prompt: "Inspect",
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
			label: "Tantō",
			prompt: "Inspect",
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
			label: "Rubik's Cube",
			prompt: "Inspect",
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
			label: "Snorlax",
			prompt: "Inspect",
			action: {
				type: "inspect",
				title: "Snorlax Figure",
				subtitle: "Shelf Collectible",
				description:
					"Guard of the top shelf, taking a well-earned nap above the fridge.",
			},
		},
	},
	{
		match: "AnbuMask",
		config: {
			label: "Anbu Mask",
			prompt: "Inspect",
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
			label: "Marionette Notebook",
			prompt: "Inspect",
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
			label: "NFSMW License Plate",
			prompt: "Inspect",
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
			label: "CRA Diorama Stage",
			prompt: "Inspect",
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
		match: /^Pacman/i,
		config: {
			label: "Pac-Man Arcade",
			prompt: "Inspect",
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
			label: "Chess Set",
			prompt: "Inspect",
			action: {
				type: "inspect",
				title: "Strategy Chess Table",
				subtitle: "Chess Area",
				description:
					"A full 32-piece board set up beside the Gnosis collection for late-night matches.",
			},
		},
	},
	{
		match: /^Gnosis/i,
		config: {
			id: "gnosis-collection",
			label: "Gnosis Collection",
			prompt: "Inspect",
			action: {
				type: "inspect",
				title: "The Seven Gnosis",
				subtitle: "Teyvat Artifacts",
				description:
					"Chess-piece elemental foci representing Anemo, Geo, Electro, Dendro, Hydro, Pyro, and Cryo.",
			},
		},
	},
	{
		match: /^SAO\.?Crystal/i,
		config: {
			id: "sao-crystals",
			label: "SAO Crystals",
			prompt: "Inspect",
			action: {
				type: "inspect",
				title: "Aincrad Crystals",
				subtitle: "Shelf Collectibles",
				description:
					"Teleport, healing, and antidote crystals glowing softly on the shelf.",
			},
		},
	},
	{
		match: /^Gym\.?Badges/i,
		config: {
			id: "kanto-badges",
			label: "Kanto Gym Badges",
			prompt: "Inspect",
			action: {
				type: "inspect",
				title: "Kanto League Badges",
				subtitle: "Fridge Display",
				description:
					"All eight Indigo Plateau badges: Boulder, Cascade, Thunder, Rainbow, Soul, Marsh, Volcano, and Earth.",
			},
		},
	},
	{
		match: /^Switch(Tablet|Dock|Support|JoyCon)/i,
		config: {
			id: "nintendo-switch",
			label: "Nintendo Switch",
			prompt: "Inspect",
			action: {
				type: "inspect",
				title: "Nintendo Switch Station",
				subtitle: "Gaming Console Zone",
				description:
					"Docked console flanked by spare Joy-Cons and game cartridges.",
			},
		},
	},
	{
		match: "PS5",
		config: {
			label: "PlayStation 5",
			prompt: "Inspect",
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
			label: "Xbox Series X",
			prompt: "Inspect",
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
