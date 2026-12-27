import { useEffect, useState, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import { bgm, TRACKS } from "@/utils/bgm.ts";
import TrackLabel from "@/components/ui/TrackLabel.tsx";

/**
 * Every track, to pick from. Click one, or move with the arrows and press
 * Enter. Escape, Shift+N or a click outside closes it.
 */
export function TrackList({ onClose }: { onClose: () => void }) {
	const { t } = useTranslation();
	const { index } = useSyncExternalStore(bgm.subscribe, bgm.getState);
	const [cursor, setCursor] = useState(index);

	useEffect(() => {
		// Capture phase on window: nothing else in the app hears these keys
		const handleKeyDown = (e: KeyboardEvent) => {
			e.stopImmediatePropagation();
			const step = { ArrowUp: -1, ArrowDown: 1 }[e.code];
			if (step) {
				e.preventDefault();
				setCursor((at) => (at + step + TRACKS.length) % TRACKS.length);
			} else if (e.code === "Enter") {
				e.preventDefault();
				bgm.play(cursor);
				onClose();
			} else if (
				e.code === "Escape" ||
				(e.code === "KeyN" && e.shiftKey)
			) {
				if (!e.repeat) onClose();
			}
		};
		window.addEventListener("keydown", handleKeyDown, true);
		return () => window.removeEventListener("keydown", handleKeyDown, true);
	}, [cursor, onClose]);

	return (
		<div
			className="track-list-backdrop"
			onClick={(e) => {
				if (e.target === e.currentTarget) onClose();
			}}
		>
			<div
				className="track-list hud-panel hud-cut"
				role="dialog"
				aria-modal="true"
				aria-label={t("music.title")}
			>
				<h2 className="track-list-title">{t("music.title")}</h2>
				<ul>
					{TRACKS.map((track, i) => (
						<li key={track.url}>
							<button
								type="button"
								className={`${i === index ? "playing" : ""} ${i === cursor ? "cursor" : ""}`}
								aria-current={i === index}
								aria-label={track.name}
								onPointerEnter={() => setCursor(i)}
								onClick={() => {
									bgm.play(i);
									onClose();
								}}
							>
								<TrackLabel name={track.name} />
							</button>
						</li>
					))}
				</ul>
			</div>
		</div>
	);
}

export default TrackList;
