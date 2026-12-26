import { useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import { cinematicMode, crouchMode } from "@/three/utils/cameraModes.ts";
import "@/components/ui/ControlsHint.css";

const CONTROLS = [
	{ id: "walk", keys: ["W", "A", "S", "D"] },
	{ id: "look", keys: ["Drag"] },
	{ id: "capture", keys: ["RMB"] },
	{ id: "crouch", keys: ["C"] },
	{ id: "zoom", keys: ["X", "Scroll"] },
	{ id: "cinematic", keys: ["V"] },
	{ id: "fps", keys: ["F"] },
];

export function ControlsHint() {
	const { t } = useTranslation();
	const active: Record<string, boolean> = {
		cinematic: useSyncExternalStore(
			cinematicMode.subscribe,
			cinematicMode.isOn
		),
		crouch: useSyncExternalStore(crouchMode.subscribe, crouchMode.isOn),
	};

	return (
		<div className="controls-hint" aria-hidden="true">
			{CONTROLS.map((control) => (
				<div
					key={control.id}
					className={`controls-row ${
						active[control.id] ? "active" : ""
					}`}
				>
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
