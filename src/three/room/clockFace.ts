/**
 * Which parts of the wall clock are lit at a given time. Part names are as
 * three.js loads them ("Digital.Clock.Digit.1.Top.Left" loses its dots).
 */

/** Seven-segment patterns, indexed by the digit they draw */
const DIGITS: ReadonlyArray<string[]> = [
	["Top", "TopLeft", "TopRight", "BottomLeft", "BottomRight", "Bottom"],
	["TopRight", "BottomRight"],
	["Top", "TopRight", "Middle", "BottomLeft", "Bottom"],
	["Top", "TopRight", "Middle", "BottomRight", "Bottom"],
	["TopLeft", "TopRight", "Middle", "BottomRight"],
	["Top", "TopLeft", "Middle", "BottomRight", "Bottom"],
	["Top", "TopLeft", "Middle", "BottomLeft", "BottomRight", "Bottom"],
	["Top", "TopRight", "BottomRight"],
	[
		"Top",
		"TopLeft",
		"TopRight",
		"Middle",
		"BottomLeft",
		"BottomRight",
		"Bottom",
	],
	["Top", "TopLeft", "TopRight", "Middle", "BottomRight", "Bottom"],
];

const PART = /^DigitalClock(Digit([1-4])(\w+)|Hour(\d\d)|Second(\d\d)|Colon)$/;

export function isClockPartLit(name: string, time: Date): boolean {
	const match = PART.exec(name);
	if (!match) return false;
	const [, part, position, segment, hourMark, secondMark] = match;
	const hours = time.getHours();
	const seconds = time.getSeconds();

	// Outer ring: fills up over the minute
	if (secondMark) return Number(secondMark) <= seconds;
	// Inner ring: the current hour on a 12-hour dial
	if (hourMark) return Number(hourMark) === (hours % 12 || 12);
	// Blinks once every two seconds
	if (part === "Colon") return seconds % 2 === 0;

	// Digits read HH:MM, 24-hour, left to right
	const pad = (value: number) => String(value).padStart(2, "0");
	const readout = pad(hours) + pad(time.getMinutes());
	return DIGITS[Number(readout[Number(position) - 1])].includes(segment);
}
