import { useCallback, useEffect, useRef } from "react";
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
	description: string;
	onClosed: () => void;
}

const HINTS = [
	{ id: "orbit", key: "Mouse" },
	{ id: "zoom", key: "Scroll" },
	{ id: "close", key: "Esc" },
];

/**
 * Full-screen view of one object. It covers the whole page and takes all
 * input: the mouse orbits, the wheel zooms and only Escape leaves.
 */
export function InspectViewer({
	source,
	title,
	subtitle,
	description,
	onClosed,
}: InspectViewerProps) {
	const { t } = useTranslation();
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
		let wasLocked = document.pointerLockElement !== null;
		let dragging = false;
		const close = () => {
			input.current.closing = true;
		};

		// Capture phase on window: nothing else in the app hears these keys
		const handleKeyDown = (e: KeyboardEvent) => {
			e.stopImmediatePropagation();
			if (e.key === "Escape") close();
		};
		// While the mouse is captured, the browser keeps Escape to itself and
		// only releases the mouse. Losing focus (Alt+Tab) does that too, and
		// must not close the viewer.
		const handleLockChange = () => {
			if (document.pointerLockElement) wasLocked = true;
			else if (wasLocked && document.hasFocus()) close();
			else wasLocked = false;
		};
		const handleMouseMove = (e: MouseEvent) => {
			if (!document.pointerLockElement && !dragging) return;
			input.current.dx += e.movementX;
			input.current.dy += e.movementY;
		};
		const handlePointerDown = () => {
			if (document.pointerLockElement) return;
			// Capture again; dragging still orbits if the browser refuses
			dragging = true;
			Promise.resolve(document.body.requestPointerLock?.()).catch(
				() => {}
			);
		};
		const handlePointerUp = () => {
			dragging = false;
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
		window.addEventListener("pointerdown", handlePointerDown);
		window.addEventListener("pointerup", handlePointerUp);
		window.addEventListener("contextmenu", handleContextMenu);
		document.addEventListener("mousemove", handleMouseMove);
		document.addEventListener("pointerlockchange", handleLockChange);
		return () => {
			window.removeEventListener("keydown", handleKeyDown, true);
			window.removeEventListener("wheel", handleWheel, wheelOptions);
			window.removeEventListener("pointerdown", handlePointerDown);
			window.removeEventListener("pointerup", handlePointerUp);
			window.removeEventListener("contextmenu", handleContextMenu);
			document.removeEventListener("mousemove", handleMouseMove);
			document.removeEventListener("pointerlockchange", handleLockChange);
		};
	}, []);

	return createPortal(
		<div
			ref={rootRef}
			className="inspect-viewer"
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
				<p className="inspect-viewer-description">{description}</p>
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
