export const BRAND_TITLE = "Workspace 3D";

export const UI_CONFIG = {
	BRAND_TITLE,
} as const;

/** How near something has to be, in scene units, to be looked at or heard */
export const INTERACT_RANGE = 2.5;

export const CAMERA_CONFIG = {
	FOV: 45,
	INITIAL_POSITION: [-0.7, 1.75, 3.8] as [number, number, number],
	PLAYER_HEIGHT: 1.75,
	WALK_SPEED: 3.5,
};
