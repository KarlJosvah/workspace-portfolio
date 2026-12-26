import { lazy, Suspense } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { MenuType } from "@/constants/menuConfig.ts";
import "@/components/ui/overlay/SectionOverlay.css";

const HeroSection = lazy(() => import("@/sections/panels/HeroSection.tsx"));
const SkillsSection = lazy(() => import("@/sections/panels/SkillsSection.tsx"));

/**
 * Sections mapped here render in the left-side HUD overlay.
 * Sections omitted here are rendered directly in 3D on their respective monitor/laptop mesh.
 *   - FeaturedProjects     → Monitor001
 *   - RecommendedProjects  → Monitor002
 *   - ProfessionalExperiences → LapTop
 *   - Contact              → Monitor003
 */
interface SectionProps {
	onNavigate: (section: MenuType) => void;
}

const SECTION_MAP: Partial<Record<MenuType, React.ComponentType<SectionProps>>> =
	{
		[MenuType.Hero]: HeroSection,
		[MenuType.TechnicalSkills]: SkillsSection,
	};

interface SectionOverlayProps {
	activeSection: MenuType | null;
	/** Lets a section send the player to another one */
	onNavigate: (section: MenuType) => void;
}

export function SectionOverlay({
	activeSection,
	onNavigate,
}: SectionOverlayProps) {
	const Section =
		activeSection !== null ? (SECTION_MAP[activeSection] ?? null) : null;

	return (
		/*
		 * pointer-events: none on the root â†’ canvas keeps ALL input events.
		 * Interactive descendants (links, buttons) opt back in individually.
		 */
		<div className="section-overlay">
			<AnimatePresence mode="wait">
				{Section !== null && (
					<motion.div
						key={activeSection}
						className="section-overlay-inner"
						initial={{ opacity: 0 }}
						animate={{ opacity: 1 }}
						exit={{ opacity: 0 }}
						transition={{ duration: 0.22, ease: "easeOut" }}
					>
						<Suspense fallback={null}>
							<Section onNavigate={onNavigate} />
						</Suspense>
					</motion.div>
				)}
			</AnimatePresence>
		</div>
	);
}

export default SectionOverlay;
