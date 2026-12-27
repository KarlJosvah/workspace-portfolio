import { useSyncExternalStore } from "react";
import { bgm, TRACKS } from "@/utils/bgm.ts";
import TrackLabel from "@/components/ui/TrackLabel.tsx";

/** Names each track for a few seconds as it starts */
export function TrackToast() {
	const { index, playId } = useSyncExternalStore(bgm.subscribe, bgm.getState);

	if (playId === 0) return null;

	return (
		// A new key for every start runs the fade again
		<div
			key={playId}
			className="track-toast hud-panel hud-cut"
			role="status"
		>
			<TrackLabel name={TRACKS[index].name} />
		</div>
	);
}

export default TrackToast;
