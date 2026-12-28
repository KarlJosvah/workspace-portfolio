import { bgmReady } from "@/utils/bgm.ts";

/** Quieter than this counts as the silence before a sound */
const SILENCE_LEVEL = 0.02;

let context: AudioContext | null = null;

function getContext(): AudioContext {
	if (context) return context;
	const created = new AudioContext();
	// Browsers keep audio off until the page is used. Waking it on the first
	// click or key press means the first sound does not have to wait for it
	const wake = () => {
		created.resume().catch(() => {});
	};
	window.addEventListener("pointerdown", wake, { once: true });
	window.addEventListener("keydown", wake, { once: true });
	context = created;
	return created;
}

/** Seconds of silence at the start of a sound */
function findStart(buffer: AudioBuffer): number {
	const samples = buffer.getChannelData(0);
	const first = samples.findIndex((value) => Math.abs(value) > SILENCE_LEVEL);
	return first > 0 ? first / buffer.sampleRate : 0;
}

/** A sound once downloaded and decoded, and where it starts */
interface Loaded {
	buffer: AudioBuffer;
	start: number;
}

function load(url: string, onLoad: (loaded: Loaded) => void) {
	const audio = getContext();
	bgmReady
		.then(() => fetch(encodeURI(url)))
		.then((response) => response.arrayBuffer())
		.then((data) => audio.decodeAudioData(data))
		.then((buffer) => onLoad({ buffer, start: findStart(buffer) }))
		.catch((error) => console.warn(`Could not load ${url}`, error));
}

/**
 * Downloads and decodes a short sound straight away, and returns a function
 * that plays it with no delay, skipping any silence at the start of the file.
 * Playing it returns a function that cuts it off.
 */
export function loadSound(url: string, volume = 1): () => () => void {
	let sound: Loaded | null = null;
	load(url, (loaded) => {
		sound = loaded;
	});

	return () => {
		if (!sound) return () => {};
		const audio = getContext();
		audio.resume().catch(() => {});
		const source = audio.createBufferSource();
		const gain = audio.createGain();
		source.buffer = sound.buffer;
		gain.gain.value = volume;
		source.connect(gain).connect(audio.destination);
		source.start(0, sound.start);
		return () => source.stop();
	};
}

/**
 * Like `loadSound`, for a sound that goes round without end. The function
 * returned sets how loud it is: it runs while above zero and stops at zero.
 */
export function loadLoop(url: string): (volume: number) => void {
	let sound: Loaded | null = null;
	let playing: { source: AudioBufferSourceNode; gain: GainNode } | null =
		null;
	load(url, (loaded) => {
		sound = loaded;
	});

	return (volume) => {
		if (volume <= 0) {
			playing?.source.stop();
			playing = null;
			return;
		}
		if (!sound) return;
		const audio = getContext();
		if (!playing) {
			audio.resume().catch(() => {});
			const source = audio.createBufferSource();
			const gain = audio.createGain();
			source.buffer = sound.buffer;
			source.loop = true;
			source.loopStart = sound.start;
			source.loopEnd = sound.buffer.duration;
			source.connect(gain).connect(audio.destination);
			source.start(0, sound.start);
			playing = { source, gain };
		}
		playing.gain.gain.value = volume;
	};
}
