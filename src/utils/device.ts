import { useSyncExternalStore } from "react";

/** Phones, tablets and narrow windows get the touch controls, in landscape */
export const COMPACT_QUERY = "(pointer: coarse), (max-width: 900px)";

export const isCompact = () => window.matchMedia(COMPACT_QUERY).matches;

export const isTouchScreen = () =>
	window.matchMedia("(pointer: coarse)").matches;

export function useMediaQuery(query: string): boolean {
	return useSyncExternalStore(
		(onChange) => {
			const media = window.matchMedia(query);
			media.addEventListener("change", onChange);
			return () => media.removeEventListener("change", onChange);
		},
		() => window.matchMedia(query).matches
	);
}

/**
 * Turns a touch screen to landscape. Only some browsers allow it, and only in
 * full screen from a tap; elsewhere the player is asked to turn the device.
 */
export async function lockLandscape(): Promise<void> {
	if (!isTouchScreen()) return;
	const orientation = window.screen.orientation as ScreenOrientation & {
		lock?: (orientation: "landscape") => Promise<void>;
	};
	try {
		await document.documentElement.requestFullscreen?.();
		await orientation?.lock?.("landscape");
	} catch {
		// Not supported here
	}
}
