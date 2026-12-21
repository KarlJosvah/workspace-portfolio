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

/** Max main-thread time spent per frame before yielding back to the browser */
const FRAME_BUDGET_MS = 6;
/** Meshes rendered per warm-up draw; smaller = shorter tasks, more overhead */
const MESHES_PER_CHUNK = 6;

/**
 * Warms up all WebGL textures, geometry buffers and shader programs across the
 * entire scene graph (including objects outside the initial camera frustum) so
 * turning the camera never triggers mid-session stutters.
 *
 * All work is time-sliced into small tasks (~FRAME_BUDGET_MS) and spread over
 * frames, so the main thread keeps getting breathing room instead of one long
 * blocking task.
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
			const meshes: THREE.Mesh[] = [];
			const prevFrustumCulled = new Map<THREE.Mesh, boolean>();
			const prevVisible = new Map<THREE.Mesh, boolean>();

			try {
				// 1. Collect meshes and unique textures; disable frustum culling
				//    so off-screen objects are uploaded too
				const seenTextures = new Set<THREE.Texture>();
				const texturesToUpload: THREE.Texture[] = [];

				scene.traverse((obj) => {
					const mesh = obj as THREE.Mesh;
					if (!mesh.isMesh) return;
					prevFrustumCulled.set(mesh, mesh.frustumCulled);
					prevVisible.set(mesh, mesh.visible);
					mesh.frustumCulled = false;
					if (mesh.visible) meshes.push(mesh);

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

				// 2. Upload textures within a per-frame time budget
				let sliceStart = performance.now();
				for (const tex of texturesToUpload) {
					if (cancelled) return;
					gl.initTexture(tex);
					if (performance.now() - sliceStart > FRAME_BUDGET_MS) {
						await nextFrame();
						sliceStart = performance.now();
					}
				}

				if (cancelled) return;

				// 3. Compile shaders (non-blocking when KHR_parallel_shader_compile exists)
				if (typeof gl.compileAsync === "function") {
					await gl.compileAsync(scene, camera);
				} else {
					gl.compile(scene, camera);
				}

				if (cancelled) return;
				await nextFrame();
				if (cancelled) return;

				// 4. Upload geometry buffers / shadow maps by rendering the scene
				//    a few meshes at a time instead of in one huge draw
				for (const mesh of meshes) mesh.visible = false;

				sliceStart = performance.now();
				for (let i = 0; i < meshes.length; i += MESHES_PER_CHUNK) {
					if (cancelled) return;
					const chunk = meshes.slice(i, i + MESHES_PER_CHUNK);
					for (const mesh of chunk) mesh.visible = true;
					gl.render(scene, camera);
					for (const mesh of chunk) mesh.visible = false;

					if (performance.now() - sliceStart > FRAME_BUDGET_MS) {
						await nextFrame();
						sliceStart = performance.now();
					}
				}
			} catch (err) {
				console.warn("ScenePreloader warmup warning:", err);
			} finally {
				for (const [mesh, original] of prevFrustumCulled) {
					mesh.frustumCulled = original;
				}
				for (const [mesh, original] of prevVisible) {
					mesh.visible = original;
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
