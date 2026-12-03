import { useEffect, useRef } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";

export interface ScenePreloaderProps {
	onReady?: () => void;
}

const TEXTURE_KEYS = [
	"map",
	"normalMap",
	"roughnessMap",
	"metalnessMap",
	"emissiveMap",
	"aoMap",
	"alphaMap",
	"bumpMap",
	"displacementMap",
	"envMap",
	"lightMap",
	"clearcoatMap",
	"clearcoatRoughnessMap",
	"clearcoatNormalMap",
	"sheenColorMap",
	"sheenRoughnessMap",
	"specularIntensityMap",
	"specularColorMap",
	"transmissionMap",
	"thicknessMap",
] as const;

/**
 * Warms up all WebGL textures and shader programs across the entire scene graph
 * (including objects outside the initial camera frustum) so turning the camera
 * never triggers mid-session shader-compilation or texture-upload stutters.
 */
export function ScenePreloader({ onReady }: ScenePreloaderProps) {
	const { gl, scene, camera } = useThree();
	const onReadyRef = useRef(onReady);

	useEffect(() => {
		onReadyRef.current = onReady;
	}, [onReady]);

	useEffect(() => {
		let cancelled = false;
		let activeRaf = 0;

		const nextFrame = () =>
			new Promise<void>((resolve) => {
				activeRaf = requestAnimationFrame(() => resolve());
			});

		const warmUp = async () => {
			const prevFrustumCulled = new Map<THREE.Mesh, boolean>();

			try {
				// 1. Collect all unique textures and temporarily disable frustum culling
				const seenTextures = new Set<THREE.Texture>();
				const texturesToUpload: THREE.Texture[] = [];

				scene.traverse((obj) => {
					const mesh = obj as THREE.Mesh;
					if (!mesh.isMesh) return;
					prevFrustumCulled.set(mesh, mesh.frustumCulled);
					mesh.frustumCulled = false;

					if (!mesh.material) return;
					const mats = Array.isArray(mesh.material)
						? mesh.material
						: [mesh.material];
					for (const mat of mats) {
						const record = mat as unknown as Record<string, unknown>;
						for (const key of TEXTURE_KEYS) {
							const tex = record[key];
							if (
								tex &&
								(tex as THREE.Texture).isTexture &&
								!seenTextures.has(tex as THREE.Texture)
							) {
								seenTextures.add(tex as THREE.Texture);
								texturesToUpload.push(tex as THREE.Texture);
							}
						}
					}
				});

				// 2. Upload textures 1 per frame so the loading animation keeps ticking
				for (const tex of texturesToUpload) {
					if (cancelled) return;
					gl.initTexture(tex);
					await nextFrame();
				}

				if (cancelled) return;

				// 3. Compile all shaders across the entire scene graph
				if (typeof gl.compileAsync === "function") {
					await gl.compileAsync(scene, camera);
				} else {
					gl.compile(scene, camera);
				}

				if (cancelled) return;
				await nextFrame();
				if (cancelled) return;

				// 4. Time-sliced forward & rear render warmup (VBO/VAO uploads,
				//    shadow maps, and fragment shader texture sampling)
				const prevQuat = camera.quaternion.clone();
				try {
					gl.render(scene, camera);
					if (cancelled) return;
					await nextFrame();
					if (cancelled) return;

					camera.rotateY(Math.PI);
					camera.updateMatrixWorld(true);
					gl.render(scene, camera);
				} finally {
					camera.quaternion.copy(prevQuat);
					camera.updateMatrixWorld(true);
				}
			} catch (err) {
				console.warn("ScenePreloader warmup warning:", err);
			} finally {
				for (const [mesh, original] of prevFrustumCulled) {
					mesh.frustumCulled = original;
				}
			}

			if (cancelled) return;
			await nextFrame();
			if (!cancelled) {
				onReadyRef.current?.();
			}
		};

		warmUp();

		return () => {
			cancelled = true;
			cancelAnimationFrame(activeRaf);
		};
	}, [gl, scene, camera]);

	return null;
}

export default ScenePreloader;
