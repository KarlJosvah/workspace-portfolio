import { useEffect, useState } from "react";
import "@/components/ui/CenterHint.css";

/** How long the hint stays, matched by the fade in CenterHint.css */
const DURATION_MS = 3000;

/**
 * A faint right-click mouse in the middle of the screen, showing how to capture
 * the mouse. Goes after a few seconds, or as soon as the mouse is captured.
 */
export function MouseHint() {
	const [isVisible, setIsVisible] = useState(true);

	useEffect(() => {
		const hide = () => setIsVisible(false);
		const handleLockChange = () => {
			if (document.pointerLockElement) hide();
		};
		const timer = window.setTimeout(hide, DURATION_MS);
		document.addEventListener("pointerlockchange", handleLockChange);
		return () => {
			window.clearTimeout(timer);
			document.removeEventListener("pointerlockchange", handleLockChange);
		};
	}, []);

	if (!isVisible) return null;

	return (
		<div className="center-hint mouse-hint" aria-hidden="true">
			<svg viewBox="0 0 48 68" width="56" height="79">
				{/* Right button, filled */}
				<path className="button" d="M24 3C36 3 45 12 45 24V30H24Z" />
				<rect x="3" y="3" width="42" height="62" rx="21" />
				<path d="M3 30H45M24 3V30" />
			</svg>
			<span className="center-hint-label">RMB</span>
		</div>
	);
}

export default MouseHint;
