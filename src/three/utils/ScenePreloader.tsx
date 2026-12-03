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
		let raf1 = 0;
		let raf2 = 0;

		const warmUp = async () => {
			try {
				// 1. Force GPU upload & mipmap generation for every texture in the scene
				const uploadedTextures = new Set<THREE.Texture>();
				scene.traverse((obj) => {
					const mesh = obj as THREE.Mesh;
					if (!mesh.isMesh || !mesh.material) return;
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
								!uploadedTextures.has(tex as THREE.Texture)
							) {
								uploadedTextures.add(tex as THREE.Texture);
								gl.initTexture(tex as THREE.Texture);
							}
						}
					}
				});

				// 2. Compile all shaders across the entire scene graph (bypasses frustum culling)
				if (typeof gl.compileAsync === "function") {
					await gl.compileAsync(scene, camera);
				} else {
					gl.compile(scene, camera);
				}
			} catch (err) {
				console.warn("ScenePreloader warmup warning:", err);
			}

			if (cancelled) return;

			// 3. Wait two animation frames so the GPU pipeline settles before revealing
			raf1 = requestAnimationFrame(() => {
				if (cancelled) return;
				raf2 = requestAnimationFrame(() => {
					if (!cancelled) {
						onReadyRef.current?.();
					}
				});
			});
		};

		warmUp();

		return () => {
			cancelled = true;
			cancelAnimationFrame(raf1);
			cancelAnimationFrame(raf2);
		};
	}, [gl, scene, camera]);

	return null;
}

export default ScenePreloader;
