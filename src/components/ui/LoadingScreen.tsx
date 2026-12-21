import { useEffect, useRef, useState } from "react";
import { RANDOM_LOADING_MESSAGES } from "@/constants/randomMessages.ts";
import "@/components/ui/LoadingScreen.css";

export interface LoadingScreenProps {
	/** Whether the 3D scene & GPU resources have finished preloading */
	isReady: boolean;
	/** Whether the loading overlay is visible (false once user clicks to start) */
	visible: boolean;
	/** Callback triggered when user clicks (or presses Enter/Space) to enter the scene */
	onStart: () => void;
	/** Duration of each cube slice rotation in milliseconds (default 650) */
	moveSpeed?: number;
	/** Delay between consecutive cube slice moves in milliseconds (default 120) */
	moveInterval?: number;
	/** Interval between random loading messages in milliseconds (default 3000) */
	messageInterval?: number;
}

const CUBIE_SIZE = 44;
const HALF_SIZE = CUBIE_SIZE / 2;

const CUBIE_FACES: ReadonlyArray<
	[transform: string, axis: "x" | "y" | "z", side: -1 | 1, color: string]
> = [
	[`translateZ(${HALF_SIZE}px)`, "z", 1, "#009b48"],
	[`rotateY(180deg) translateZ(${HALF_SIZE}px)`, "z", -1, "#0046ad"],
	[`rotateY(90deg) translateZ(${HALF_SIZE}px)`, "x", 1, "#c41e3a"],
	[`rotateY(-90deg) translateZ(${HALF_SIZE}px)`, "x", -1, "#ff5800"],
	[`rotateX(90deg) translateZ(${HALF_SIZE}px)`, "y", -1, "#f5f5f5"],
	[`rotateX(-90deg) translateZ(${HALF_SIZE}px)`, "y", 1, "#ffd500"],
];

const MATRIX_KEYS = [1, 2, 3, 4].flatMap((i) =>
	[1, 2, 3, 4].map((j) => `m${i}${j}` as keyof DOMMatrix)
);

const AXIS_POS_KEY = {
	x: "m41",
	y: "m42",
	z: "m43",
} as const;

type Axis = "x" | "y" | "z";

interface CubeMove {
	axis: Axis;
	layer: number;
	dir: 1 | -1;
}

/** Number of random moves before the cube is "solved" again by replaying them in reverse */
const SCRAMBLE_MOVES = 10;

/** Equivalent of easeInOutCubic, evaluated by the compositor */
const MOVE_EASING = "cubic-bezier(0.65, 0, 0.35, 1)";

/** Round float noise out of a matrix so cubie positions stay exact after many moves */
function snapMatrix(m: DOMMatrix): DOMMatrix {
	const record = m as unknown as Record<string, number>;
	for (const k of MATRIX_KEYS) {
		record[k] = Math.round(record[k] * 1e3) / 1e3;
	}
	return m;
}

function toMatrix3d(m: DOMMatrix): string {
	return `matrix3d(${Array.from(m.toFloat64Array()).join(",")})`;
}

/**
 * Builds a scramble followed by its exact inverse, so the cube ends in the
 * solved state and the animation can loop forever with no JS involvement.
 */
function buildMoveSequence(): CubeMove[] {
	const scramble: CubeMove[] = [];
	let lastKey = "";
	while (scramble.length < SCRAMBLE_MOVES) {
		const axis = (["x", "y", "z"] as const)[Math.floor(Math.random() * 3)];
		const layer = Math.floor(Math.random() * 3) - 1;
		const key = `${axis}${layer}`;
		if (key === lastKey) continue;
		lastKey = key;
		scramble.push({ axis, layer, dir: Math.random() < 0.5 ? -1 : 1 });
	}
	const undo = [...scramble]
		.reverse()
		.map((m): CubeMove => ({ ...m, dir: m.dir === 1 ? -1 : 1 }));
	return [...scramble, ...undo];
}

function pickRandomMessage(exclude?: string): string {
	if (RANDOM_LOADING_MESSAGES.length === 0) return "";
	if (RANDOM_LOADING_MESSAGES.length === 1) return RANDOM_LOADING_MESSAGES[0];
	let candidate: string;
	do {
		candidate =
			RANDOM_LOADING_MESSAGES[
				Math.floor(Math.random() * RANDOM_LOADING_MESSAGES.length)
			];
	} while (candidate === exclude);
	return candidate;
}

export function LoadingScreen({
	isReady,
	visible,
	onStart,
	moveSpeed = 450,
	moveInterval = 120,
	messageInterval = 4000,
}: LoadingScreenProps) {
	const sceneRef = useRef<HTMLDivElement>(null);
	const [message, setMessage] = useState<string>(() => pickRandomMessage());

	// Cycle random developer loading messages at the configured interval while visible
	useEffect(() => {
		if (!visible) return;
		const timer = window.setInterval(() => {
			setMessage((prev) => pickRandomMessage(prev));
		}, Math.max(200, messageInterval));
		return () => window.clearInterval(timer);
	}, [visible, messageInterval]);

	// Allow keyboard activation (Enter / Space) once ready
	useEffect(() => {
		if (!visible || !isReady) return;
		const handleKeyDown = (e: KeyboardEvent) => {
			if (e.key === "Enter" || e.key === " ") {
				e.preventDefault();
				onStart();
			}
		};
		window.addEventListener("keydown", handleKeyDown);
		return () => window.removeEventListener("keydown", handleKeyDown);
	}, [visible, isReady, onStart]);

	// Isometric 3x3x3 Rubik's cube animation.
	// The whole move sequence is precomputed and handed to the Web Animations API,
	// so transforms are driven by the compositor and keep playing even while the
	// main thread is blocked by scene preloading (shader compiles, texture uploads).
	useEffect(() => {
		const container = sceneRef.current;
		if (!container || !visible) return;

		container.replaceChildren();

		interface Cubie {
			el: HTMLDivElement;
			matrix: DOMMatrix;
			keyframes: Keyframe[];
		}

		const cubies: Cubie[] = [];

		for (let x = -1; x < 2; x++) {
			for (let y = -1; y < 2; y++) {
				for (let z = -1; z < 2; z++) {
					const el = document.createElement("div");
					const coords = { x, y, z };
					el.className = "loading-cubie";

					for (const [transform, axis, side, color] of CUBIE_FACES) {
						const face = document.createElement("i");
						face.style.transform = transform;
						if (coords[axis] === side) {
							face.style.background = color;
						}
						el.append(face);
					}

					const matrix = new DOMMatrix().translate(
						x * CUBIE_SIZE,
						y * CUBIE_SIZE,
						z * CUBIE_SIZE
					);
					el.style.transform = toMatrix3d(matrix);
					container.append(el);
					cubies.push({ el, matrix, keyframes: [] });
				}
			}
		}

		if (typeof cubies[0]?.el.animate !== "function") {
			return () => container.replaceChildren();
		}

		const duration = Math.max(50, moveSpeed);
		const period = duration + Math.max(0, moveInterval);
		const moves = buildMoveSequence();
		const total = period * moves.length;

		moves.forEach((move, i) => {
			const upperAxis = move.axis.toUpperCase();
			const start = (i * period) / total;
			const end = Math.min(1, (i * period + duration) / total);

			for (const c of cubies) {
				const inSlice =
					Math.round(c.matrix[AXIS_POS_KEY[move.axis]] / CUBIE_SIZE) ===
					move.layer;
				if (!inSlice) continue;

				const base = toMatrix3d(c.matrix);
				c.keyframes.push(
					{
						offset: start,
						transform: `rotate${upperAxis}(0deg) ${base}`,
						easing: MOVE_EASING,
					},
					{
						offset: end,
						transform: `rotate${upperAxis}(${move.dir * 90}deg) ${base}`,
						easing: "linear",
					}
				);

				c.matrix = snapMatrix(
					new DOMMatrix(`rotate${upperAxis}(${move.dir * 90}deg)`).multiply(
						c.matrix
					)
				);

				// Snap to the settled matrix at the same offset (visually identical)
				c.keyframes.push({
					offset: end,
					transform: toMatrix3d(c.matrix),
					easing: "linear",
				});
			}
		});

		const animations: Animation[] = [];
		for (const c of cubies) {
			if (c.keyframes.length === 0) continue;
			const first = c.keyframes[0];
			if ((first.offset ?? 0) > 0) {
				c.keyframes.unshift({
					offset: 0,
					transform: c.el.style.transform,
					easing: "linear",
				});
			}
			c.keyframes.push({
				offset: 1,
				transform: toMatrix3d(c.matrix),
			});
			animations.push(
				c.el.animate(c.keyframes, {
					duration: total,
					iterations: Infinity,
					fill: "both",
				})
			);
		}

		return () => {
			for (const a of animations) a.cancel();
			container.replaceChildren();
		};
	}, [visible, moveSpeed, moveInterval]);

	const handleClick = () => {
		if (isReady && visible) {
			onStart();
		}
	};

	const overlayClasses = [
		"loading-screen-overlay",
		isReady ? "is-ready" : "",
		!visible ? "is-hidden" : "",
	]
		.filter(Boolean)
		.join(" ");

	return (
		<div
			className={overlayClasses}
			onClick={handleClick}
			role={isReady ? "button" : "status"}
			aria-live="polite"
			aria-hidden={!visible}
			tabIndex={isReady && visible ? 0 : -1}
		>
			<div className="loading-cube-stage" aria-hidden="true">
				<div className="loading-cube-scene" ref={sceneRef} />
			</div>

			<div className="loading-text-block">
				<p className="loading-random-message">{message}</p>
				{isReady && (
					<p className="loading-start-prompt">CLICK TO START</p>
				)}
			</div>
		</div>
	);
}

export default LoadingScreen;
