import { useEffect, useState } from "react";
import { GLYPHS } from "@/components/ui/pixelFont.ts";
import "@/components/ui/GameDialog.css";

interface GameDialogProps {
	/** One string per line; the box has room for two */
	lines: string[];
	onClose: () => void;
}

const LINE_HEIGHT = 11;
const LETTER_GAP = 1;
const SPACE_WIDTH = 4;
/** Time between two letters appearing */
const TYPE_DELAY_MS = 35;

/** Played when the finished message is dismissed. Loaded ahead, so it is on time */
const plink = new Audio(encodeURI("/assets/audio/pokémon-plink.mp3"));
plink.preload = "auto";

/** The SVG path of every letter, placed as it sits on its line */
function layOut(lines: string[]) {
	let width = 0;
	const letters = lines.flatMap((line, lineIndex) => {
		let x = 0;
		return Array.from(line, (char) => {
			const rows = GLYPHS[char] ?? GLYPHS[" "];
			const path = rows
				.flatMap((row, y) =>
					Array.from(row, (pixel, column) =>
						pixel === "#"
							? `M${x + column} ${lineIndex * LINE_HEIGHT + y}h1v1h-1z`
							: ""
					)
				)
				.join("");
			x +=
				char === " "
					? SPACE_WIDTH
					: Math.max(...rows.map((row) => row.length)) + LETTER_GAP;
			width = Math.max(width, x);
			return path;
		});
	});
	// One spare pixel each way, for the shadow
	return { letters, width, height: lines.length * LINE_HEIGHT };
}

/**
 * A message box in the style of old handheld games, over the section hotbar.
 * E, Enter, Space or a click shows the rest of the text, then closes it;
 * Escape closes it straight away.
 */
export function GameDialog({ lines, onClose }: GameDialogProps) {
	const { letters, width, height } = layOut(lines);
	const [shown, setShown] = useState(0);
	const isComplete = shown >= letters.length;

	useEffect(() => {
		if (isComplete) return;
		const timer = window.setInterval(
			() => setShown((count) => count + 1),
			TYPE_DELAY_MS
		);
		return () => window.clearInterval(timer);
	}, [isComplete]);

	useEffect(() => {
		const advance = () => {
			if (!isComplete) {
				setShown(letters.length);
				return;
			}
			plink.currentTime = 0;
			// A sound that cannot play must not keep the box open
			plink.play().catch(() => {});
			onClose();
		};
		const handleKeyDown = (e: KeyboardEvent) => {
			if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
			if (e.code === "Escape") {
				onClose();
			} else if (["KeyE", "Enter", "Space"].includes(e.code)) {
				e.preventDefault();
				advance();
			}
		};
		const handleMouseDown = (e: MouseEvent) => {
			if (e.button === 0) advance();
		};
		window.addEventListener("keydown", handleKeyDown);
		window.addEventListener("mousedown", handleMouseDown);
		return () => {
			window.removeEventListener("keydown", handleKeyDown);
			window.removeEventListener("mousedown", handleMouseDown);
		};
	}, [isComplete, letters.length, onClose]);

	const typed = letters.slice(0, shown).join("");

	return (
		<div className="game-dialog" role="dialog" aria-label={lines.join(" ")}>
			<svg
				className="game-dialog-text"
				viewBox={`0 0 ${width} ${height}`}
				width={width * 4}
				shapeRendering="crispEdges"
				aria-hidden="true"
			>
				<path className="shadow" d={typed} transform="translate(1 1)" />
				<path d={typed} />
			</svg>
			{isComplete && (
				<span className="game-dialog-arrow" aria-hidden="true" />
			)}
		</div>
	);
}

export default GameDialog;
