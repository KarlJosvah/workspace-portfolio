import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Canvas } from "@react-three/fiber";
import { useTranslation } from "react-i18next";
import {
	InspectStage,
	type OrbitInput,
} from "@/three/inspect/InspectStage.tsx";
import type { InspectSource } from "@/three/inspect/inspectSource.ts";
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
		const handlePointerDown = (e: PointerEvent) => {
			e.stopImmediatePropagation();
			if (input.current.closing) return;
			if (e.button === 2) setIsWhite((white) => !white);
			if (e.button !== 0) return;
			input.current.closing = true;
			onExit();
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
		window.addEventListener("contextmenu", handleContextMenu);
		document.addEventListener("mousemove", handleMouseMove);
		return () => {
			window.removeEventListener("keydown", handleKeyDown, true);
			window.removeEventListener("wheel", handleWheel, wheelOptions);
			window.removeEventListener("pointerdown", handlePointerDown, true);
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
					{HINTS.map((hint) => (
						<li key={hint.id}>
							<span className="hud-key">{hint.key}</span>
							{t(`interactions.viewer.${hint.id}`)}
						</li>
					))}
				</ul>
			</aside>
		</div>,
		document.body
	);
}

export default InspectViewer;
