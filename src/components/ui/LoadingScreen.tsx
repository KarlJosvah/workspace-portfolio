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

function easeInOutCubic(t: number): number {
	return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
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
	moveSpeed = 650,
	moveInterval = 120,
	messageInterval = 3000,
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

	// Isometric 3x3x3 Rubik's cube animation
	useEffect(() => {
		const container = sceneRef.current;
		if (!container || !visible) return;

		container.replaceChildren();

		interface Cubie {
			el: HTMLDivElement;
			matrix: DOMMatrix;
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
					el.style.transform = matrix.toString();
					container.append(el);
					cubies.push({ el, matrix });
				}
			}
		}

		let cancelled = false;
		let rafId = 0;
		let timeoutId = 0;
		let lastKey = "";

		const wait = (ms: number) =>
			new Promise<void>((resolve) => {
				timeoutId = window.setTimeout(resolve, ms);
			});

		const performMove = async () => {
			let axis: "x" | "y" | "z";
			let layer: number;
			let dir: number;
			let key: string;

			do {
				axis = (["x", "y", "z"] as const)[Math.floor(Math.random() * 3)];
				layer = Math.floor(Math.random() * 3) - 1;
				dir = Math.random() < 0.5 ? -1 : 1;
				key = `${axis}${layer}`;
			} while (key === lastKey);
			lastKey = key;

			const upperAxis = axis.toUpperCase();
			const slice = cubies.filter(
				(c) =>
					Math.round(c.matrix[AXIS_POS_KEY[axis]] / CUBIE_SIZE) ===
					layer
			);
			const startTime = performance.now();
			const duration = Math.max(50, moveSpeed);

			await new Promise<void>((resolve) => {
				const step = (now: number) => {
					if (cancelled) {
						resolve();
						return;
					}
					const t = Math.min((now - startTime) / duration, 1);
					const rot = `rotate${upperAxis}(${dir * 90 * easeInOutCubic(t)}deg) `;
					for (const c of slice) {
						c.el.style.transform = `${rot}${c.matrix.toString()}`;
					}
					if (t < 1) {
						rafId = requestAnimationFrame(step);
					} else {
						resolve();
					}
				};
				rafId = requestAnimationFrame(step);
			});

			if (cancelled) return;

			for (const c of slice) {
				const nextMatrix = new DOMMatrix(
					`rotate${upperAxis}(${dir * 90}deg)`
				).multiply(c.matrix);
				for (const k of MATRIX_KEYS) {
					(nextMatrix as unknown as Record<string, number>)[k] =
						Math.round(
							(nextMatrix as unknown as Record<string, number>)[
								k
							] * 1e3
						) / 1e3;
				}
				c.matrix = nextMatrix;
				c.el.style.transform = nextMatrix.toString();
			}
		};

		(async () => {
			while (!cancelled) {
				await performMove();
				if (cancelled) break;
				await wait(Math.max(0, moveInterval));
			}
		})();

		return () => {
			cancelled = true;
			cancelAnimationFrame(rafId);
			window.clearTimeout(timeoutId);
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
