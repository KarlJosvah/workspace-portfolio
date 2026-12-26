/** On/off camera modes, shared by the 3D camera and the HUD. */
function createToggle() {
	let on = false;
	const listeners = new Set<() => void>();

	const set = (next: boolean) => {
		if (next === on) return;
		on = next;
		listeners.forEach((listener) => listener());
	};

	return {
		isOn: () => on,
		set,
		toggle: () => set(!on),
		subscribe: (listener: () => void) => {
			listeners.add(listener);
			return () => {
				listeners.delete(listener);
			};
		},
	};
}

export const cinematicMode = createToggle();
export const crouchMode = createToggle();
