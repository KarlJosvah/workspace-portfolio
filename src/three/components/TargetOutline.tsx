import { useSyncExternalStore } from "react";
import { Outline } from "@react-three/postprocessing";
import { BlendFunction, KernelSize } from "postprocessing";
import {
	getHighlighted,
	subscribeHighlighted,
} from "@/three/utils/highlightStore.ts";

const NONE: never[] = [];
const WHITE = 0xffffff;

/** White outline around the looked-at interactable. */
export function TargetOutline({ enabled }: { enabled: boolean }) {
	const meshes = useSyncExternalStore(subscribeHighlighted, getHighlighted);

	return (
		<Outline
			selection={enabled ? meshes : NONE}
			// Screen blending would vanish against the bright surfaces
			blendFunction={BlendFunction.ALPHA}
			visibleEdgeColor={WHITE}
			hiddenEdgeColor={WHITE}
			// Anti-aliases the mask and traces it at full resolution; anything
			// less shows as stair steps along slanted edges
			multisampling={4}
			resolutionScale={1}
			// Widens the one-pixel line. Much more strength would clip the soft
			// falloff back into hard steps
			blur
			kernelSize={KernelSize.SMALL}
			edgeStrength={6}
			// Nothing shows through whatever stands in front
			xRay={false}
		/>
	);
}
