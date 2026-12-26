import { useEffect, useState } from "react";
import "@/components/ui/CenterHint.css";

/** How long the hint stays, matched by the fade in CenterHint.css */
const DURATION_MS = 1000;

/**
 * A faint Esc key shown briefly each time the mouse is captured, showing how to
 * get the cursor back. It adds to the browser's own message, which a page
 * cannot turn off.
 */
export function EscHint() {
	const [isVisible, setIsVisible] = useState(false);

	useEffect(() => {
		let timer: number;
		const handleLockChange = () => {
			const isCaptured = document.pointerLockElement !== null;
			setIsVisible(isCaptured);
			window.clearTimeout(timer);
			if (isCaptured) {
				timer = window.setTimeout(
					() => setIsVisible(false),
					DURATION_MS
				);
			}
		};
		document.addEventListener("pointerlockchange", handleLockChange);
		return () => {
			window.clearTimeout(timer);
			document.removeEventListener("pointerlockchange", handleLockChange);
		};
	}, []);

	if (!isVisible) return null;

	return (
		<div className="center-hint esc-hint" aria-hidden="true">
			<kbd className="hud-key">Esc</kbd>
		</div>
	);
}

export default EscHint;
