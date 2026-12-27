/**
 * Background music. Imported before anything else in main.tsx, so that the
 * first track is asked for ahead of the model and the sounds.
 */
export const TRACKS = [
	[
		"andriih-magic-fantasy-fairy-tale-music-601667",
		"Magic Fantasy Fairy Tale Music",
		"Andriih",
	],
	["atlasaudio-focus-583151", "Focus", "AtlasAudio"],
	[
		"deuslower-fantasy-medieval-mystery-ambient-292418",
		"Fantasy Medieval Mystery Ambient",
		"Deuslower",
	],
	["kulakovka-focus-620557", "Focus", "Kulakovka"],
	[
		"rubyzephyr-fantasy-rpg-exploration-v2-461303",
		"Fantasy RPG Exploration",
		"RubyZephyr",
	],
	[
		"theojt-peaceful-fantasy-music-160729",
		"Peaceful Fantasy Music",
		"TheoJT",
	],
	["the_mountain-deep-focus-586409", "Deep Focus", "The Mountain"],
	["the_mountain-fantasy-ambient-138192", "Fantasy Ambient", "The Mountain"],
].map(([file, title, artist]) => ({
	url: `/assets/audio/bgm/${file}.mp3`,
	name: `${title} — ${artist}`,
}));

const VOLUME = 0.35;
/** The longest the room waits for the music before loading anyway */
const HEAD_START_MS = 3000;

export interface BgmState {
	/** Position in TRACKS of the current track */
	index: number;
	/** Counts the tracks that have started to be heard */
	playId: number;
}

/** Any track but the one given */
function randomIndex(except = -1): number {
	let index;
	do {
		index = Math.floor(Math.random() * TRACKS.length);
	} while (index === except);
	return index;
}

const audio = new Audio();
audio.preload = "auto";
audio.volume = VOLUME;

let state: BgmState = { index: randomIndex(), playId: 0 };
let isStarting = true;
const listeners = new Set<() => void>();

function update(next: Partial<BgmState>) {
	state = { ...state, ...next };
	listeners.forEach((listener) => listener());
}

/** Browsers refuse sound until the page has been clicked or typed in */
const GESTURES = ["pointerup", "click", "keydown"];

function resume() {
	audio.play().then(
		() =>
			GESTURES.forEach((type) =>
				window.removeEventListener(type, resume, true)
			),
		() => {}
	);
}

function play(index: number) {
	isStarting = true;
	audio.src = TRACKS[index].url;
	update({ index });
	resume();
}

GESTURES.forEach((type) => window.addEventListener(type, resume, true));

// Also fires after buffering, which is not a new start
audio.addEventListener("playing", () => {
	if (!isStarting) return;
	isStarting = false;
	update({ playId: state.playId + 1 });
});

export const bgm = {
	play,
	playRandom: () => play(randomIndex(state.index)),
	getState: () => state,
	subscribe(listener: () => void) {
		listeners.add(listener);
		return () => {
			listeners.delete(listener);
		};
	},
};

/**
 * Settles once the first track can be heard. Whatever else is heavy to load
 * waits for this, so the music comes first.
 */
export const bgmReady = new Promise<void>((resolve) => {
	const done = () => resolve();
	audio.addEventListener("canplay", done, { once: true });
	audio.addEventListener("error", done, { once: true });
	// Some phones load no audio before a tap
	window.setTimeout(done, HEAD_START_MS);
});

audio.addEventListener("ended", bgm.playRandom);
play(state.index);
