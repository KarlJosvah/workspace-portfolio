import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { INTERACT_RANGE } from "@/constants/global.ts";

const COUNT = 4;
/** Seconds between one Z setting off and the next */
const STAGGER = 0.5;
/** Seconds each Z takes to rise and fade */
const RISE_TIME = 2;
/** Quiet seconds between waves */
const PAUSE = 3;
const PERIOD = (COUNT - 1) * STAGGER + RISE_TIME + PAUSE;

const snore = new Audio("/assets/audio/sfx/pokémon/snorlax-sleeping.mp3");
snore.preload = "auto";
snore.volume = 0.18;

/** A pixel "Z" with a drop shadow, like the letters of the Snorlax dialog */
function createZTexture(): THREE.CanvasTexture {
	const rows = ["#####", "...#.", "..#..", ".#...", "#####"];
	const canvas = document.createElement("canvas");
	canvas.width = canvas.height = rows.length + 1;
	const context = canvas.getContext("2d")!;
	const paint = (color: string, offset: number) => {
		context.fillStyle = color;
		rows.forEach((row, y) =>
			Array.from(row, (pixel, x) => {
				if (pixel === "#")
					context.fillRect(x + offset, y + offset, 1, 1);
			})
		);
	};
	paint("#2a3350", 1);
	// Off-white, to stay clear of the bloom
	paint("#c9d2ee", 0);

	const texture = new THREE.CanvasTexture(canvas);
	texture.magFilter = THREE.NearestFilter;
	texture.colorSpace = THREE.SRGBColorSpace;
	return texture;
}

/** Never a look-at target: the crosshair goes through to what is behind */
const ignoreRaycast = () => {};

/**
 * Waves of "Z"s floating up from a sleeper. Placed beside it rather than inside
 * it, so that outlining or inspecting the sleeper leaves them out.
 */
export function SleepingZs({
	sleeper,
	muted,
}: {
	sleeper: THREE.Object3D;
	muted: boolean;
}) {
	const texture = useMemo(() => createZTexture(), []);
	useEffect(() => () => texture.dispose(), [texture]);

	// The top of the sleeper, and its height to size everything by
	const { origin, size } = useMemo(() => {
		sleeper.updateWorldMatrix(true, true);
		const box = new THREE.Box3().setFromObject(sleeper);
		const top = box.getCenter(new THREE.Vector3()).setY(box.max.y);
		return { origin: top, size: box.max.y - box.min.y };
	}, [sleeper]);

	const sprites = useRef<(THREE.Sprite | null)[]>([]);

	const lastWave = useRef(-1);

	// Cuts off a snore already under way
	useEffect(() => {
		if (muted) snore.pause();
	}, [muted]);

	useFrame(({ clock, camera }) => {
		// A snore as each wave sets off, if the player is near enough to hear
		const wave = Math.floor(clock.elapsedTime / PERIOD);
		if (wave !== lastWave.current) {
			lastWave.current = wave;
			if (
				!muted &&
				camera.position.distanceTo(origin) <= INTERACT_RANGE
			) {
				snore.currentTime = 0;
				// Browsers block sound until the page has been clicked
				snore.play().catch(() => {});
			}
		}

		const time = clock.elapsedTime % PERIOD;
		sprites.current.forEach((sprite, i) => {
			if (!sprite) return;
			// 0 as it sets off, 1 as it vanishes
			const progress = (time - i * STAGGER) / RISE_TIME;
			sprite.visible = progress > 0 && progress < 1;
			if (!sprite.visible) return;

			sprite.position.set(
				origin.x,
				origin.y + size * (0.05 + 0.9 * progress),
				origin.z + size * 0.15 * Math.sin(progress * Math.PI * 2)
			);
			sprite.scale.setScalar(size * (0.08 + 0.14 * progress));
			sprite.material.opacity = Math.min(
				1,
				progress * 6,
				(1 - progress) * 3
			);
		});
	});

	return Array.from({ length: COUNT }, (_, i) => (
		<sprite
			key={i}
			ref={(sprite) => {
				sprites.current[i] = sprite;
			}}
			raycast={ignoreRaycast}
			visible={false}
		>
			<spriteMaterial map={texture} transparent depthWrite={false} />
		</sprite>
	));
}
