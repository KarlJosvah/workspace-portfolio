import "@/components/ui/Music.css";

/** A spinning disc, then the track name running right to left */
export function TrackLabel({ name }: { name: string }) {
	return (
		<span className="track-label">
			<span className="track-disc" aria-hidden="true" />
			<span className="track-window">
				<span className="track-ticker">
					<span>{name}</span>
					{/* A second copy follows, so the loop has no gap */}
					<span aria-hidden="true">{name}</span>
				</span>
			</span>
		</span>
	);
}

export default TrackLabel;
