/** One throw of the wall shuriken, started by its interaction */
let isRequested = false;

export const shurikenSpin = {
	start() {
		isRequested = true;
	},
	/** Whether a throw was asked for since the last call */
	take() {
		const wasRequested = isRequested;
		isRequested = false;
		return wasRequested;
	},
};
