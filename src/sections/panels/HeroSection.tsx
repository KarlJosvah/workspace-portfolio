import { useTranslation } from "react-i18next";
import { MenuType } from "@/constants/menuConfig.ts";

interface HeroSectionProps {
	onNavigate: (section: MenuType) => void;
}

export function HeroSection({ onNavigate }: HeroSectionProps) {
	const { t } = useTranslation();

	return (
		<div className="text-overlay-content hero-content">
			<h2 className="hero-role">{t("sections.hero.title")}</h2>
			<h1 className="text-overlay-title">Hi, I'm Karl Josvah.</h1>
			<span className="hero-rule" />
			<p className="text-overlay-body">{t("sections.hero.bio")}</p>
			<div className="text-overlay-actions">
				<button
					type="button"
					className="text-link hud-cut"
					onClick={() => onNavigate(MenuType.FeaturedProjects)}
				>
					{t("sections.hero.ctaProjects")} →
				</button>
				<button
					type="button"
					className="text-link secondary hud-cut"
					onClick={() => onNavigate(MenuType.Contact)}
				>
					{t("sections.hero.ctaContact")}
				</button>
			</div>
		</div>
	);
}

export default HeroSection;
