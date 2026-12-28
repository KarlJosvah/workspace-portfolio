/** The desk fan's switch, flipped by its interaction. It starts off */
let isOn = false;

export const fanSwitch = {
	isOn: () => isOn,
	toggle() {
		isOn = !isOn;
	},
};
