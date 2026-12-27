import { useEffect, useState, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import { cinematicMode, crouchMode } from "@/three/utils/cameraModes.ts";
import { MenuType } from "@/constants/menuConfig.ts";
import "@/components/ui/ControlsHint.css";

const CONTROLS = [
	{ id: "walk", keys: ["W", "A", "S", "D"] },
	{ id: "look", keys: ["Drag"] },
	{ id: "capture", keys: ["RMB"] },
	{ id: "crouch", keys: ["C"] },
	{ id: "zoom", keys: ["X", "Scroll"] },
	{ id: "cinematic", keys: ["V"] },
	{ id: "fps", keys: ["F"] },
	{ id: "hud", keys: ["B"] },
	{ id: "music", keys: ["N"] },
	{ id: "tracks", keys: ["Shift", "N"] },
];

interface ControlsHintProps {
	/** Opening a section collapses the hint; Home does not count as one */
	activeSection: MenuType | null;
}

export function ControlsHint({ activeSection }: ControlsHintProps) {
	const { t } = useTranslation();
	const [isCollapsed, setIsCollapsed] = useState(false);
	// Adjusted while rendering, so it can still be reopened in the section
	const [lastSection, setLastSection] = useState(activeSection);
	if (activeSection !== lastSection) {
		setLastSection(activeSection);
		if (activeSection !== null && activeSection !== MenuType.Hero) {
			setIsCollapsed(true);
		}
	}
	const active: Record<string, boolean> = {
		cinematic: useSyncExternalStore(
			cinematicMode.subscribe,
			cinematicMode.isOn
		),
		crouch: useSyncExternalStore(crouchMode.subscribe, crouchMode.isOn),
	};

	useEffect(() => {
		const handleKeyDown = (e: KeyboardEvent) => {
			if (e.code !== "KeyH" || e.repeat) return;
			if (e.ctrlKey || e.metaKey || e.altKey) return;
			const target = e.target as HTMLElement | null;
			if (target?.closest?.("input, textarea, [contenteditable]")) return;
			setIsCollapsed((collapsed) => !collapsed);
		};
		window.addEventListener("keydown", handleKeyDown);
		return () => {
			window.removeEventListener("keydown", handleKeyDown);
		};
	}, []);

	return (
		<button
			type="button"
			className={`controls-hint ${isCollapsed ? "collapsed" : ""}`}
			aria-expanded={!isCollapsed}
			aria-label={t("controls.title")}
			// Keeps focus off it, so Space or Enter cannot toggle it again
			onMouseDown={(e) => e.preventDefault()}
			onClick={() => setIsCollapsed((collapsed) => !collapsed)}
		>
			<span className="controls-tab">
				<span className="hud-key">H</span>
			</span>
			<span className="controls-list">
				{CONTROLS.map((control) => (
					<span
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
					</span>
				))}
			</span>
		</button>
	);
}

export default ControlsHint;
