import { useTranslation } from "react-i18next";

export function HeroSection() {
	const { t } = useTranslation();

	return (
		<div className="text-overlay-content hero-content">
			<h2 className="hero-role">{t("sections.hero.title")}</h2>
			<h1 className="text-overlay-title">Hi, I'm Karl Josvah.</h1>
			<span className="hero-rule" />
			<p className="text-overlay-body">{t("sections.hero.bio")}</p>
			<div className="text-overlay-actions">
				<a href="#projects" className="text-link hud-cut">
					{t("sections.hero.ctaProjects")} →
				</a>
				<a href="#contact" className="text-link secondary hud-cut">
					{t("sections.hero.ctaContact")}
				</a>
			</div>
		</div>
	);
}

export default HeroSection;
