import { useState } from "react";
import { MenuType } from "@/constants/menuConfig.ts";
import { SCREENS } from "@/three/room/screens.ts";

const SCREEN_SECTIONS = new Set(Object.values(SCREENS).map((s) => s.section));

/**
 * Tracks which screens are switched on. A screen turns on when its section is
 * visited and stays on until it is closed or the player returns to standing.
 */
export function useOpenScreens(
	activeSection: MenuType | null | undefined,
	onExitSection?: () => void
) {
	// Track the previous section to update openScreens during render
	const [prevSection, setPrevSection] = useState(activeSection);
	const [openScreens, setOpenScreens] = useState<ReadonlySet<MenuType>>(
		() => new Set()
	);

	if (prevSection !== activeSection) {
		setPrevSection(activeSection);
		if (!activeSection || activeSection === MenuType.Hero) {
			setOpenScreens(new Set());
		} else if (SCREEN_SECTIONS.has(activeSection)) {
			setOpenScreens((prev) => new Set(prev).add(activeSection));
		}
	}

	const closeScreen = (section: MenuType) => {
		setOpenScreens((prev) => {
			const next = new Set(prev);
			next.delete(section);
			return next;
		});
		if (activeSection === section) {
			onExitSection?.();
		}
	};

	return { openScreens, closeScreen };
}
