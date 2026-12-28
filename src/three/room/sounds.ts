import { loadLoop, loadSound } from "@/utils/loadSound.ts";

/** Every sound effect in the room. The music is apart, in utils/bgm.ts */
const SFX = "/assets/audio/sfx";

export const playPowerButton = loadSound(
	`${SFX}/button/dragon-studio-button-press-2-386176.mp3`
);
export const playSwordSlide = loadSound(
	`${SFX}/freesound_community-sword-slide-44167.mp3`
);
/** Dismisses a message box */
export const playPlink = loadSound(`${SFX}/pokémon/pokémon-plink.mp3`);
export const playSnore = loadSound(`${SFX}/pokémon/snorlax-sleeping.mp3`, 0.18);
export const fanHum = loadLoop(`${SFX}/zenosounds-ceiling-fan-hum-625134.mp3`);
