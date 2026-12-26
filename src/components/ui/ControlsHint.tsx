import { useTranslation } from "react-i18next";
import "@/components/ui/ControlsHint.css";

const CONTROLS = [
	{ id: "walk", keys: ["W", "A", "S", "D"] },
	{ id: "look", keys: ["Drag"] },
	{ id: "capture", keys: ["RMB"] },
	{ id: "zoom", keys: ["X", "Scroll"] },
	{ id: "fps", keys: ["F"] },
];

export function ControlsHint() {
	const { t } = useTranslation();

	return (
		<div className="controls-hint" aria-hidden="true">
			{CONTROLS.map((control) => (
				<div key={control.id} className="controls-row">
					<span>{t(`controls.labels.${control.id}`)}</span>
					{control.keys.map((key) => (
						<span key={key} className="hud-key">
							{key}
						</span>
					))}
				</div>
			))}
		</div>
	);
}

export default ControlsHint;
