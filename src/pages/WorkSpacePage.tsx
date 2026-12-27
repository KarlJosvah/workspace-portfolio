import {
	lazy,
	Suspense,
	useState,
	useCallback,
	useEffect,
	useRef,
} from "react";
import { useTranslation } from "react-i18next";
import Header from "@/sections/Header.tsx";
import Hotbar from "@/sections/Hotbar.tsx";
import ControlsHint from "@/components/ui/ControlsHint.tsx";
import GameDialog from "@/components/ui/GameDialog.tsx";
import MouseHint from "@/components/ui/MouseHint.tsx";
import EscHint from "@/components/ui/EscHint.tsx";
import TouchControls from "@/components/ui/TouchControls.tsx";
import RotateScreen from "@/components/ui/RotateScreen.tsx";
import {
	COMPACT_QUERY,
	isTouchScreen,
	lockLandscape,
	useMediaQuery,
} from "@/utils/device.ts";
import TrackList from "@/components/ui/TrackList.tsx";
import TrackToast from "@/components/ui/TrackToast.tsx";
import { bgm, bgmReady } from "@/utils/bgm.ts";
import LoadingScreen from "@/components/ui/LoadingScreen.tsx";
import SectionOverlay from "@/components/ui/overlay/SectionOverlay.tsx";
import { MenuType } from "@/constants/menuConfig.ts";
import type { LookAtTarget } from "@/three/utils/LookAtDetector.tsx";
import InspectViewer from "@/three/inspect/InspectViewer.tsx";
import {
	getInspectSource,
	getPointedSource,
	type InspectSource,
} from "@/three/inspect/inspectSource.ts";
import "@/pages/WorkSpacePage.css";

// The room, and with it the model and its sounds, loads after the music
const Scene = lazy(() => bgmReady.then(() => import("@/three/Scene.tsx")));

interface InspectedItem {
	source: InspectSource;
	title: string;
	subtitle?: string;
	description?: string;
}

export function WorkSpacePage() {
	const { t } = useTranslation();
	const [isSceneReady, setIsSceneReady] = useState(false);
	const [hasStarted, setHasStarted] = useState(false);
	const [lookAtTarget, setLookAtTarget] = useState<LookAtTarget | null>(null);
	const [inspectedItem, setInspectedItem] = useState<InspectedItem | null>(
		null
	);
	/** Lines of the message box, while one is open */
	const [dialog, setDialog] = useState<string[] | null>(null);
	const [activeSection, setActiveSection] = useState<MenuType | null>(
		MenuType.Hero
	);

	/** Toggled with `B`, for a clear view of the room */
	const [isHudHidden, setIsHudHidden] = useState(false);

	const [isTrackListOpen, setIsTrackListOpen] = useState(false);
	/** Element that held pointer lock when the track list opened, if any */
	const lockBeforeListRef = useRef<Element | null>(null);

	const closeTrackList = useCallback(() => {
		setIsTrackListOpen(false);
		// Browsers refuse this after Escape; a click or Enter allows it
		const element = lockBeforeListRef.current;
		if (element) {
			Promise.resolve(element.requestPointerLock?.()).catch(() => {});
		}
		lockBeforeListRef.current = null;
	}, []);

	// `N` skips to a random track, `Shift+N` opens the list
	useEffect(() => {
		if (!hasStarted || inspectedItem !== null || isTrackListOpen) return;
		const handleKeyDown = (e: KeyboardEvent) => {
			if (e.code !== "KeyN" || e.repeat) return;
			if (e.ctrlKey || e.metaKey || e.altKey) return;
			const target = e.target as HTMLElement | null;
			if (target?.closest?.("input, textarea, [contenteditable]")) return;
			if (!e.shiftKey) {
				bgm.playRandom();
			} else if (dialog === null) {
				lockBeforeListRef.current = document.pointerLockElement;
				if (document.pointerLockElement) {
					document.exitPointerLock?.();
				}
				setIsTrackListOpen(true);
			}
		};
		window.addEventListener("keydown", handleKeyDown);
		return () => {
			window.removeEventListener("keydown", handleKeyDown);
		};
	}, [hasStarted, inspectedItem, dialog, isTrackListOpen]);

	const isCompact = useMediaQuery(COMPACT_QUERY);
	const isPortrait = useMediaQuery("(orientation: portrait)");
	const needsRotating = isCompact && isPortrait;

	// Element that held pointer lock when the inspect viewer opened, if any
	const lockToRestoreRef = useRef<Element | null>(null);

	const handleSceneReady = useCallback(() => {
		setIsSceneReady(true);
	}, []);

	const handleStart = useCallback(() => {
		setHasStarted(true);
		// From within the tap, which the browser requires
		lockLandscape();
	}, []);

	const handleSectionChange = useCallback((section: MenuType) => {
		// Toggle: clicking the active tab again collapses the overlay
		setActiveSection((prev) => (prev === section ? null : section));
	}, []);

	const handleClose = useCallback(() => {
		setActiveSection(null);
	}, []);

	const handleCloseDialog = useCallback(() => {
		setDialog(null);
	}, []);

	// The click that leaves the viewer is what lets the browser capture the
	// mouse again, in case it was released while inspecting
	const handleExitInspect = useCallback(() => {
		const element = lockToRestoreRef.current;
		if (!element || document.pointerLockElement === element) return;
		Promise.resolve(element.requestPointerLock?.()).catch(() => {});
	}, []);

	// Called once the object is back in its place
	const handleCloseInspect = useCallback(() => {
		setInspectedItem(null);
		// The mouse was free before, so free it again
		if (!lockToRestoreRef.current && document.pointerLockElement) {
			document.exitPointerLock?.();
		}
		lockToRestoreRef.current = null;
	}, []);

	const openInspect = useCallback((item: InspectedItem) => {
		lockToRestoreRef.current = document.pointerLockElement;
		// The mouse is captured for orbiting; the key press allows it
		if (!document.pointerLockElement && !isTouchScreen()) {
			Promise.resolve(document.body.requestPointerLock?.()).catch(
				() => {}
			);
		}
		setInspectedItem(item);
	}, []);

	// Hidden: `I` inspects whatever is looked at, interactable or not. The
	// detector never reports the floor, walls or ceiling.
	useEffect(() => {
		if (!hasStarted || inspectedItem !== null || !lookAtTarget) return;
		if (dialog !== null) return;
		const handleKeyDown = (e: KeyboardEvent) => {
			// Not with a modifier, so that Ctrl+Shift+I still opens dev tools
			if (e.code !== "KeyI" || e.repeat) return;
			if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
			const source = getPointedSource();
			if (source) openInspect({ source, title: lookAtTarget.label });
		};
		window.addEventListener("keydown", handleKeyDown);
		return () => {
			window.removeEventListener("keydown", handleKeyDown);
		};
	}, [hasStarted, inspectedItem, dialog, lookAtTarget, openInspect]);

	useEffect(() => {
		if (!hasStarted || inspectedItem !== null || dialog !== null) return;
		const handleKeyDown = (e: KeyboardEvent) => {
			if (e.code !== "KeyB" || e.repeat) return;
			if (e.ctrlKey || e.metaKey || e.altKey) return;
			const target = e.target as HTMLElement | null;
			if (target?.closest?.("input, textarea, [contenteditable]")) return;
			setIsHudHidden((hidden) => !hidden);
		};
		window.addEventListener("keydown", handleKeyDown);
		return () => {
			window.removeEventListener("keydown", handleKeyDown);
		};
	}, [hasStarted, inspectedItem, dialog]);

	// Escape unfocuses the section. Not while inspecting or in a dialog.
	useEffect(() => {
		if (!hasStarted || inspectedItem !== null || dialog !== null) return;
		if (activeSection === null) return;
		const handleKeyDown = (e: KeyboardEvent) => {
			if (e.key === "Escape") handleClose();
		};
		window.addEventListener("keydown", handleKeyDown);
		return () => {
			window.removeEventListener("keydown", handleKeyDown);
		};
	}, [hasStarted, inspectedItem, dialog, activeSection, handleClose]);

	// Global 'E' key listener to trigger interaction with the looked-at object
	useEffect(() => {
		if (!hasStarted || inspectedItem !== null || dialog !== null) return;
		const interaction = lookAtTarget?.interaction;
		if (!interaction) return;

		const handleKeyDown = (e: KeyboardEvent) => {
			const target = e.target as HTMLElement | null;
			if (
				target &&
				(target.tagName === "INPUT" ||
					target.tagName === "TEXTAREA" ||
					target.isContentEditable)
			) {
				return;
			}
			if (e.key !== "e" && e.key !== "E") return;
			if (e.repeat) return;

			e.preventDefault();
			const { action } = interaction;
			if (action.type === "custom") {
				action.onInteract();
			} else if (action.type === "section") {
				if (document.pointerLockElement) {
					document.exitPointerLock?.();
				}
				setActiveSection(action.section);
			} else if (action.type === "dialog") {
				setDialog(action.lines);
			} else if (action.type === "inspect") {
				const source = getInspectSource();
				if (!source) return;
				openInspect({
					source,
					title: action.title,
					subtitle: action.subtitle,
					description: action.description,
				});
			}
		};

		window.addEventListener("keydown", handleKeyDown);
		return () => {
			window.removeEventListener("keydown", handleKeyDown);
		};
	}, [hasStarted, inspectedItem, dialog, lookAtTarget, openInspect]);

	// What E would do right now. There is no prompt or outline for the section
	// already being viewed, since both would get in its way.
	const interaction = lookAtTarget?.interaction;
	const prompt =
		hasStarted &&
		inspectedItem === null &&
		dialog === null &&
		!isTrackListOpen &&
		interaction &&
		!(
			interaction.action.type === "section" &&
			interaction.action.section === activeSection
		)
			? interaction
			: null;

	return (
		<main
			className={[
				"workspace-container",
				isHudHidden ? "hud-hidden" : "",
				isCompact ? "touch-ui" : "",
			].join(" ")}
		>
			{/* Fullscreen 3D Room — preloads behind the loading screen */}
			<div className="scene-container">
				<Suspense fallback={null}>
					<Scene
						activeSection={activeSection}
						onExitSection={handleClose}
						muted={inspectedItem !== null}
						onReady={handleSceneReady}
						controlsEnabled={
							hasStarted &&
							inspectedItem === null &&
							dialog === null &&
							!isTrackListOpen &&
							!needsRotating
						}
						onLookAtChange={setLookAtTarget}
						highlightTarget={prompt !== null && !isHudHidden}
					/>
				</Suspense>
			</div>

			{/* Top bar */}
			<Header />

			{/* Controls hint */}
			<ControlsHint activeSection={activeSection} />

			{/* Bottom section hotbar */}
			<Hotbar
				activeSection={activeSection}
				onSectionChange={handleSectionChange}
				shortcutsEnabled={
					hasStarted &&
					inspectedItem === null &&
					dialog === null &&
					!isTrackListOpen
				}
			/>

			{/*
			 * Minimalist text overlay:
			 * Left-aligned, vertically centered typography directly on the 3D scene.
			 * Root has pointer-events: none so WASD walk and drag-to-look remain active.
			 * Pressing ESC or clicking the active menu button closes it.
			 */}
			<SectionOverlay
				activeSection={activeSection}
				onNavigate={setActiveSection}
			/>

			{/* Top-center look-at HUD */}
			{hasStarted && lookAtTarget && inspectedItem === null && (
				<div className="look-at-hud" role="status" aria-live="polite">
					<span className="look-at-hud-label">
						{lookAtTarget.label}
					</span>
				</div>
			)}

			{/* Bottom-center interact prompt HUD */}
			{prompt && (
				<div
					className="interact-hud hud-panel hud-cut"
					role="status"
					aria-live="polite"
				>
					<kbd className="hud-key">E</kbd>
					<span className="interact-hud-prompt">
						{t(prompt.promptKey, prompt.promptParams)}
					</span>
				</div>
			)}

			{/* Message box, over the hotbar */}
			{dialog && (
				<GameDialog lines={dialog} onClose={handleCloseDialog} />
			)}

			{/* Full-screen view of an inspected object */}
			{inspectedItem && (
				<InspectViewer
					{...inspectedItem}
					onExit={handleExitInspect}
					onClosed={handleCloseInspect}
				/>
			)}

			{/* Center look-at reticle dot */}
			{hasStarted && inspectedItem === null && (
				<div
					className={`center-reticle ${lookAtTarget?.interaction ? "interactable" : ""}`}
					aria-hidden="true"
				/>
			)}

			{/* Shows how to capture the mouse, just after starting */}
			{hasStarted && <MouseHint />}

			{/* Shows how to get the cursor back, unless inspecting */}
			{hasStarted && inspectedItem === null && <EscHint />}

			{isCompact &&
				hasStarted &&
				!needsRotating &&
				inspectedItem === null &&
				dialog === null &&
				!isTrackListOpen && (
					<TouchControls
						canInteract={prompt !== null}
						isHudHidden={isHudHidden}
					/>
				)}

			{/* Name of the track, as it starts */}
			{hasStarted && inspectedItem === null && <TrackToast />}

			{isTrackListOpen && <TrackList onClose={closeTrackList} />}

			{needsRotating && <RotateScreen />}

			<LoadingScreen
				isReady={isSceneReady}
				visible={!hasStarted}
				onStart={handleStart}
			/>
		</main>
	);
}

export default WorkSpacePage;
