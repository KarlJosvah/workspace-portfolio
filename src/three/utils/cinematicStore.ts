/** Cinematic camera mode, shared by the 3D camera and the HUD. */
let cinematic = false;
const listeners = new Set<() => void>();

export function isCinematic(): boolean {
	return cinematic;
}

export function toggleCinematic(): void {
	cinematic = !cinematic;
	listeners.forEach((listener) => listener());
}

export function subscribeCinematic(listener: () => void): () => void {
	listeners.add(listener);
	return () => listeners.delete(listener);
}
