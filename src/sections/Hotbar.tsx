import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { MENU_ITEMS, MenuType } from "@/constants/menuConfig.ts";
import "@/sections/Hotbar.css";

interface HotbarProps {
	activeSection: MenuType | null;
	onSectionChange: (section: MenuType) => void;
	/** Whether the number-key shortcuts respond (off before start and in modals) */
	shortcutsEnabled: boolean;
}

const SLOTS: Record<MenuType, { icon: string; key: string }> = {
	[MenuType.Hero]: { icon: "⌂", key: "hero" },
	[MenuType.TechnicalSkills]: { icon: "⚔", key: "technicalSkills" },
	[MenuType.FeaturedProjects]: { icon: "★", key: "featuredProjects" },
	[MenuType.RecommendedProjects]: { icon: "✦", key: "recommendedProjects" },
	[MenuType.ProfessionalExperiences]: {
		icon: "⚑",
		key: "professionalExperiences",
	},
	[MenuType.Contact]: { icon: "✉", key: "contact" },
};

export function Hotbar({
	activeSection,
	onSectionChange,
	shortcutsEnabled,
}: HotbarProps) {
	const { t } = useTranslation();

	// Number keys 1–6 select the matching slot
	useEffect(() => {
		if (!shortcutsEnabled) return;
		const handleKeyDown = (e: KeyboardEvent) => {
			if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
			// e.code is the physical key, so AZERTY layouts work without Shift
			const match = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
			const item = match && MENU_ITEMS[Number(match[1]) - 1];
			if (!item) return;
			e.preventDefault();
			// A captured mouse would interrupt the camera glide
			if (document.pointerLockElement) {
				document.exitPointerLock?.();
			}
			onSectionChange(item.id);
		};
		window.addEventListener("keydown", handleKeyDown);
		return () => window.removeEventListener("keydown", handleKeyDown);
	}, [shortcutsEnabled, onSectionChange]);

	return (
		<nav className="hotbar" aria-label="Page Sections Navigation">
			{MENU_ITEMS.map((item, index) => {
				const slot = SLOTS[item.id];
				const isActive = activeSection === item.id;
				const label = t(`menu.${slot.key}.label`, item.label);

				return (
					<button
						key={item.id}
						type="button"
						className={`hotbar-slot hud-panel ${isActive ? "active" : ""}`}
						onClick={() => onSectionChange(item.id)}
						aria-pressed={isActive}
						aria-label={label}
						title={label}
					>
						<span className="hotbar-number">{index + 1}</span>
						<span className="hotbar-icon" aria-hidden="true">
							{slot.icon}
						</span>
						<span className="hotbar-label">
							{t(`menu.${slot.key}.short`, item.label)}
						</span>
					</button>
				);
			})}
		</nav>
	);
}

export default Hotbar;
