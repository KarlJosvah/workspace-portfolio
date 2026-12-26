import { useTranslation } from "react-i18next";
import { supportedLanguages } from "@/i18n/index.ts";

export function LangSwitchWrapper() {
	const { t, i18n } = useTranslation();

	const currentCode = (i18n.resolvedLanguage || i18n.language || "en").split(
		"-"
	)[0];

	return (
		<div
			className="lang-switch hud-panel"
			role="group"
			aria-label={t("language.select", "Language options")}
		>
			{supportedLanguages.map((lang) => (
				<button
					key={lang.code}
					type="button"
					className={`lang-option-btn ${lang.code === currentCode ? "active" : ""}`}
					onClick={() => void i18n.changeLanguage(lang.code)}
					title={lang.name}
					aria-label={lang.name}
					aria-pressed={lang.code === currentCode}
				>
					{lang.code.toUpperCase()}
				</button>
			))}
		</div>
	);
}

export default LangSwitchWrapper;
