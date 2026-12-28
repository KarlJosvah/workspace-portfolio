/**
 * Background music. Imported before anything else in main.tsx, so that the
 * first track is asked for ahead of the model and the sounds.
 */
import files from "virtual:bgm-files";

/** "the mountain" to "The Mountain" */
const capitalise = (text: string) =>
	text.replace(/(^|\s)\p{Ll}/gu, (start) => start.toUpperCase());

/** Every file in the music folder, each named "author - title" */
export const TRACKS = files.map((file) => {
	const [author, ...title] = file.replace(/\.[^.]+$/, "").split(" - ");
	return {
		url: `/assets/audio/bgm/${encodeURIComponent(file)}`,
		// A name with no " - " is shown as it is
		name: [title.join(" - "), author]
			.filter(Boolean)
			.map(capitalise)
			.join(" — "),
	};
});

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
	if (TRACKS.length < 2) return 0;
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
	// An empty folder leaves the room silent
	if (!TRACKS[index]) return;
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
