import { useEffect, useState, useSyncExternalStore } from "react";
import { stick } from "@/three/utils/touchInput.ts";
import { cinematicMode, crouchMode } from "@/three/utils/cameraModes.ts";
import "@/components/ui/TouchControls.css";

/** How far the knob travels from the middle, in pixels */
const STICK_RADIUS = 44;

/** The buttons stand in for keys, so they behave exactly as the keys do */
function sendKey(
	type: "keydown" | "keyup",
	code: string,
	shiftKey = false
) {
	const key = code.slice(-1).toLowerCase();
	window.dispatchEvent(new KeyboardEvent(type, { code, key, shiftKey }));
}

interface Stick {
	/** Where the thumb first landed */
	x: number;
	y: number;
	/** How far the knob is from there */
	dx: number;
	dy: number;
}

/** A stick that appears under a press anywhere on the left half of the room */
function Joystick() {
	const [shown, setShown] = useState<Stick | null>(null);

	useEffect(() => {
		let held: { id: number; x: number; y: number } | null = null;

		const release = () => {
			held = null;
			stick.x = 0;
			stick.y = 0;
			setShown(null);
		};
		const handleDown = (e: PointerEvent) => {
			if (held || e.button !== 0) return;
			// Only the room itself, not the panels and buttons over it
			if (!(e.target instanceof HTMLCanvasElement)) return;
			if (e.clientX >= window.innerWidth / 2) return;
			held = { id: e.pointerId, x: e.clientX, y: e.clientY };
			setShown({ x: held.x, y: held.y, dx: 0, dy: 0 });
		};
		const handleMove = (e: PointerEvent) => {
			if (e.pointerId !== held?.id) return;
			let dx = e.clientX - held.x;
			let dy = e.clientY - held.y;
			const length = Math.hypot(dx, dy);
			if (length > STICK_RADIUS) {
				dx *= STICK_RADIUS / length;
				dy *= STICK_RADIUS / length;
			}
			stick.x = dx / STICK_RADIUS;
			stick.y = dy / STICK_RADIUS;
			setShown({ x: held.x, y: held.y, dx, dy });
		};
		const handleUp = (e: PointerEvent) => {
			if (e.pointerId === held?.id) release();
		};

		window.addEventListener("pointerdown", handleDown);
		window.addEventListener("pointermove", handleMove);
		window.addEventListener("pointerup", handleUp);
		window.addEventListener("pointercancel", handleUp);
		window.addEventListener("blur", release);
		return () => {
			release();
			window.removeEventListener("pointerdown", handleDown);
			window.removeEventListener("pointermove", handleMove);
			window.removeEventListener("pointerup", handleUp);
			window.removeEventListener("pointercancel", handleUp);
			window.removeEventListener("blur", release);
		};
	}, []);

	if (!shown) return null;

	return (
		<div
			className="joystick"
			style={{ left: shown.x, top: shown.y }}
			aria-hidden="true"
		>
			<div
				className="joystick-knob"
				style={{ transform: `translate(${shown.dx}px, ${shown.dy}px)` }}
			/>
		</div>
	);
}

interface ButtonProps {
	code: string;
	label: string;
	name: string;
	active?: boolean;
	/** Stays down for as long as it is held */
	hold?: boolean;
	shift?: boolean;
}

function KeyButton({
	code,
	label,
	name,
	active,
	hold,
	shift,
}: ButtonProps) {
	const release = () => {
		if (hold) sendKey("keyup", code);
	};

	return (
		<button
			type="button"
			className={`touch-button touch-${name} ${active ? "active" : ""}`}
			aria-label={name}
			aria-pressed={active}
			onPointerDown={(e) => {
				// No mouse events after it, which a dialog would take as a click
				e.preventDefault();
				sendKey("keydown", code, shift);
				// So that a held button hears the release from anywhere
				if (hold) e.currentTarget.setPointerCapture(e.pointerId);
			}}
			onPointerUp={release}
			onPointerCancel={release}
			onContextMenu={(e) => e.preventDefault()}
		>
			{label}
		</button>
	);
}

interface TouchControlsProps {
	/** Shows the interact button */
	canInteract: boolean;
	/** Leaves only the button that brings the HUD back */
	isHudHidden: boolean;
}

export function TouchControls({ canInteract, isHudHidden }: TouchControlsProps) {
	const isCrouched = useSyncExternalStore(
		crouchMode.subscribe,
		crouchMode.isOn
	);
	const isCinematic = useSyncExternalStore(
		cinematicMode.subscribe,
		cinematicMode.isOn
	);

	return (
		<>
			<Joystick />
			<div className="touch-buttons">
				<KeyButton code="KeyB" label="HUD" name="hud" />
				{!isHudHidden && (
					<>
						<KeyButton
							code="KeyV"
							label="CINE"
							name="cinematic"
							active={isCinematic}
						/>
						<KeyButton code="KeyN" label="♪" name="music" shift />
						<KeyButton code="KeyX" label="ZOOM" name="zoom" hold />
						<KeyButton
							code="KeyC"
							label="DUCK"
							name="crouch"
							active={isCrouched}
						/>
						{canInteract && (
							<KeyButton code="KeyE" label="E" name="interact" />
						)}
					</>
				)}
			</div>
		</>
	);
}

export default TouchControls;
