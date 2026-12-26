import { useTranslation } from "react-i18next";
import { BRAND_TITLE } from "@/constants/global";

interface BrandBadgeProps {
	title?: string;
}

export function BrandBadge({ title = BRAND_TITLE }: BrandBadgeProps) {
	const { t } = useTranslation();

	return (
		<div className="brand-badge hud-panel hud-cut">
			<span className="brand-dot" />
			<span className="brand-title">{title}</span>
			<span className="brand-status">{t("sections.hero.status")}</span>
		</div>
	);
}

export default BrandBadge;
