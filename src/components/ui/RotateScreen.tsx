import { useTranslation } from "react-i18next";
import { lockLandscape } from "@/utils/device.ts";
import "@/components/ui/RotateScreen.css";

/** Covers a portrait screen, since the room is laid out for landscape */
export function RotateScreen() {
	const { t } = useTranslation();

	return (
		<button type="button" className="rotate-screen" onClick={lockLandscape}>
			<span className="rotate-screen-icon" aria-hidden="true" />
			<span>{t("rotate")}</span>
		</button>
	);
}

export default RotateScreen;
