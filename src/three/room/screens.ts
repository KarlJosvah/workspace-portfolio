import type { ComponentType } from "react";
import { MenuType } from "@/constants/menuConfig.ts";
import { FeaturedProjectsSection } from "@/sections/panels/FeaturedProjectsSection.tsx";
import { RecommendedProjectsSection } from "@/sections/panels/RecommendedProjectsSection.tsx";
import { ExperiencesSection } from "@/sections/panels/ExperiencesSection.tsx";
import { ContactSection } from "@/sections/panels/ContactSection.tsx";

export interface ScreenDefinition {
	section: MenuType;
	title: string;
	Panel: ComponentType;
}

/** Screen meshes that show a section in 3D, keyed by GLB node name */
export const SCREENS: Readonly<Record<string, ScreenDefinition>> = {
	MonitorScreen001: {
		section: MenuType.FeaturedProjects,
		title: "Featured Projects — Terminal",
		Panel: FeaturedProjectsSection,
	},
	MonitorScreen002: {
		section: MenuType.RecommendedProjects,
		title: "Recommended Projects — Terminal",
		Panel: RecommendedProjectsSection,
	},
	MonitorScreen003: {
		section: MenuType.Contact,
		title: "Contact — Terminal",
		Panel: ContactSection,
	},
	LapTopScreen: {
		section: MenuType.ProfessionalExperiences,
		title: "Experiences — Terminal",
		Panel: ExperiencesSection,
	},
};
