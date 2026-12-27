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

/**
 * Downloads and decodes a short sound straight away, and returns a function
 * that plays it with no delay, skipping any silence at the start of the file.
 */
export function loadSound(url: string): () => void {
	const audio = getContext();
	let buffer: AudioBuffer | null = null;
	let start = 0;

	bgmReady
		.then(() => fetch(encodeURI(url)))
		.then((response) => response.arrayBuffer())
		.then((data) => audio.decodeAudioData(data))
		.then((decoded) => {
			buffer = decoded;
			start = findStart(decoded);
		})
		.catch((error) => console.warn(`Could not load ${url}`, error));

	return () => {
		if (!buffer) return;
		audio.resume().catch(() => {});
		const source = audio.createBufferSource();
		source.buffer = buffer;
		source.connect(audio.destination);
		source.start(0, start);
	};
}
