import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Canvas } from "@react-three/fiber";
import { useTranslation } from "react-i18next";
import {
	InspectStage,
	type OrbitInput,
} from "@/three/inspect/InspectStage.tsx";
import type { InspectSource } from "@/three/inspect/inspectSource.ts";
import { isTouchScreen } from "@/utils/device.ts";
import "@/three/inspect/InspectViewer.css";

interface InspectViewerProps {
	source: InspectSource;
	title: string;
	subtitle?: string;
	description?: string;
	/** Runs inside the click that leaves, before the object starts back */
	onExit: () => void;
	onClosed: () => void;
}

const HINTS = [
	{ id: "orbit", key: "Mouse" },
	{ id: "zoom", key: "Scroll" },
	{ id: "background", key: "RMB" },
	{ id: "close", key: "LMB" },
];

const TOUCH_HINTS = [
	{ id: "orbit", key: "Drag" },
	{ id: "zoom", key: "Pinch" },
	{ id: "close", key: "Tap" },
];

/** How far a finger can move and still count as a tap, in pixels */
const TAP_SLOP = 10;
/** Wheel units for each pixel two fingers move apart */
const PINCH_SPEED = 4;

/**
 * Full-screen view of one object. It covers the whole page and takes all
 * input: the mouse orbits, the wheel zooms, a right click swaps the black
 * background for a white one and only a left click leaves.
 */
export function InspectViewer({
	source,
	title,
	subtitle,
	description,
	onExit,
	onClosed,
}: InspectViewerProps) {
	const { t } = useTranslation();
	/** Black every time the viewer opens */
	const [isWhite, setIsWhite] = useState(false);
	const rootRef = useRef<HTMLDivElement>(null);
	const input = useRef<OrbitInput>({
		dx: 0,
		dy: 0,
		wheel: 0,
		closing: false,
	});

	const handleProgress = useCallback((progress: number) => {
		rootRef.current?.style.setProperty("--progress", String(progress));
	}, []);

	useEffect(() => {
		// Capture phase on window: nothing else in the app hears these keys
		const handleKeyDown = (e: KeyboardEvent) => {
			e.stopImmediatePropagation();
		};
		// Orbits whether or not the mouse is captured. The browser releases it
		// on Escape by itself, and that must not leave the viewer.
		const handleMouseMove = (e: MouseEvent) => {
			input.current.dx += e.movementX;
			input.current.dy += e.movementY;
		};
		const exit = () => {
			input.current.closing = true;
			onExit();
		};
		/** Fingers on the screen, by pointer id */
		const fingers = new Map<number, { x: number; y: number }>();
		let travelled = 0;
		const spread = () => {
			const [a, b] = [...fingers.values()];
			return Math.hypot(a.x - b.x, a.y - b.y);
		};

		const handlePointerDown = (e: PointerEvent) => {
			e.stopImmediatePropagation();
			if (input.current.closing) return;
			const target = e.target as Element;
			if (target.closest?.(".inspect-viewer-swap")) {
				setIsWhite((white) => !white);
			} else if (e.pointerType === "touch") {
				// A finger orbits, so leaving waits for it to lift in place
				if (fingers.size === 0) travelled = 0;
				else travelled = Infinity;
				fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
			} else if (e.button === 2) {
				setIsWhite((white) => !white);
			} else if (e.button === 0) {
				exit();
			}
		};
		const handlePointerMove = (e: PointerEvent) => {
			const finger = fingers.get(e.pointerId);
			if (!finger) return;
			const dx = e.clientX - finger.x;
			const dy = e.clientY - finger.y;
			const before = fingers.size === 2 ? spread() : 0;
			finger.x = e.clientX;
			finger.y = e.clientY;
			travelled += Math.hypot(dx, dy);
			if (fingers.size === 1) {
				input.current.dx += dx;
				input.current.dy += dy;
			} else if (fingers.size === 2) {
				input.current.wheel += (before - spread()) * PINCH_SPEED;
			}
		};
		const handlePointerUp = (e: PointerEvent) => {
			if (!fingers.delete(e.pointerId)) return;
			if (e.type === "pointerup" && travelled < TAP_SLOP) exit();
		};
		const handleWheel = (e: WheelEvent) => {
			e.preventDefault();
			e.stopImmediatePropagation();
			const lines = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? 33 : 1;
			input.current.wheel += e.deltaY * lines;
		};
		const handleContextMenu = (e: MouseEvent) => e.preventDefault();

		const wheelOptions = { passive: false, capture: true };
		window.addEventListener("keydown", handleKeyDown, true);
		window.addEventListener("wheel", handleWheel, wheelOptions);
		window.addEventListener("pointerdown", handlePointerDown, true);
		window.addEventListener("pointermove", handlePointerMove);
		window.addEventListener("pointerup", handlePointerUp);
		window.addEventListener("pointercancel", handlePointerUp);
		window.addEventListener("contextmenu", handleContextMenu);
		document.addEventListener("mousemove", handleMouseMove);
		return () => {
			window.removeEventListener("keydown", handleKeyDown, true);
			window.removeEventListener("wheel", handleWheel, wheelOptions);
			window.removeEventListener("pointerdown", handlePointerDown, true);
			window.removeEventListener("pointermove", handlePointerMove);
			window.removeEventListener("pointerup", handlePointerUp);
			window.removeEventListener("pointercancel", handlePointerUp);
			window.removeEventListener("contextmenu", handleContextMenu);
			document.removeEventListener("mousemove", handleMouseMove);
		};
	}, [onExit]);

	return createPortal(
		<div
			ref={rootRef}
			className={`inspect-viewer ${isWhite ? "white" : ""}`}
			role="dialog"
			aria-modal="true"
			aria-labelledby="inspect-viewer-title"
		>
			<div className="inspect-viewer-backdrop" />
			{/* `flat` matches the room, whose post-processing skips tone mapping */}
			<Canvas
				flat
				className="inspect-viewer-canvas"
				camera={{ near: 0.01, far: 100 }}
			>
				<InspectStage
					source={source}
					input={input}
					onProgress={handleProgress}
					onClosed={onClosed}
				/>
			</Canvas>
			<aside className="inspect-viewer-details">
				{subtitle && (
					<span className="inspect-viewer-subtitle">{subtitle}</span>
				)}
				<h2 id="inspect-viewer-title" className="inspect-viewer-title">
					{title}
				</h2>
				{description && (
					<p className="inspect-viewer-description">{description}</p>
				)}
				<ul className="inspect-viewer-hints">
					{(isTouchScreen() ? TOUCH_HINTS : HINTS).map((hint) => (
						<li key={hint.id}>
							<span className="hud-key">{hint.key}</span>
							{t(`interactions.viewer.${hint.id}`)}
						</li>
					))}
				</ul>
			</aside>
			{isTouchScreen() && (
				<button type="button" className="inspect-viewer-swap">
					{t("interactions.viewer.background")}
				</button>
			)}
		</div>,
		document.body
	);
}

export default InspectViewer;
