import * as THREE from "three";

/** Objects named like this in the model block the player and are not drawn */
export const COLLIDER = /^COL_/i;

/** How close, in scene units, the player can get to a collider */
export const PLAYER_RADIUS = 0.2;

export interface Collider {
	/** The shape seen from above, its x and y being the floor's x and z */
	outline: THREE.Vector2[];
	/** Height of the lowest point */
	bottom: number;
}

/** Twice the area of the triangle, positive when c is left of a to b */
function turn(a: THREE.Vector2, b: THREE.Vector2, c: THREE.Vector2): number {
	return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

/** The outline stretched around the points, anticlockwise (monotone chain) */
function hull(points: THREE.Vector2[]): THREE.Vector2[] {
	const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
	const half = (side: THREE.Vector2[]) => {
		const chain: THREE.Vector2[] = [];
		for (const point of side) {
			while (
				chain.length > 1 &&
				turn(chain[chain.length - 2], chain[chain.length - 1], point) <=
					0
			) {
				chain.pop();
			}
			chain.push(point);
		}
		// The last point opens the other half
		chain.pop();
		return chain;
	};
	return [...half(sorted), ...half([...sorted].reverse())];
}

function toCollider(node: THREE.Object3D): Collider {
	const points: THREE.Vector2[] = [];
	const vertex = new THREE.Vector3();
	let bottom = Infinity;

	node.traverse((part) => {
		const mesh = part as THREE.Mesh;
		if (!mesh.isMesh) return;
		const positions = mesh.geometry.getAttribute("position");
		for (let i = 0; i < positions.count; i++) {
			vertex
				.fromBufferAttribute(positions, i)
				.applyMatrix4(mesh.matrixWorld);
			points.push(new THREE.Vector2(vertex.x, vertex.z));
			bottom = Math.min(bottom, vertex.y);
		}
	});

	return { outline: hull(points), bottom };
}

/** Every collider in the model */
export function findColliders(model: THREE.Object3D): Collider[] {
	model.updateWorldMatrix(true, true);
	const colliders: Collider[] = [];
	model.traverse((node) => {
		if (COLLIDER.test(node.name)) colliders.push(toCollider(node));
	});
	return colliders;
}

const _edge = new THREE.Line3();
const _spot = new THREE.Vector3();
const _near = new THREE.Vector3();

/**
 * The point of the outline nearest to a spot on the floor, and how far it is.
 * A spot inside the outline is at no distance.
 */
function nearest({ outline }: Collider, x: number, z: number) {
	_spot.set(x, 0, z);
	const found = { x, z, distance: Infinity };
	let isInside = outline.length > 2;

	outline.forEach((from, i) => {
		const to = outline[(i + 1) % outline.length];
		if (turn(from, to, new THREE.Vector2(x, z)) < 0) isInside = false;
		_edge.start.set(from.x, 0, from.y);
		_edge.end.set(to.x, 0, to.y);
		_edge.closestPointToPoint(_spot, true, _near);
		const distance = _near.distanceTo(_spot);
		if (distance < found.distance) {
			Object.assign(found, { x: _near.x, z: _near.z, distance });
		}
	});

	if (isInside) found.distance = 0;
	return found;
}

/**
 * Walks the player across the floor, sliding along whatever is in the way.
 * Colliders wholly above the eyes are walked under, so crouching clears more.
 */
export function walk(
	position: THREE.Vector3,
	deltaX: number,
	deltaZ: number,
	colliders: Collider[]
): void {
	// A player already inside one, as some seats may be, is let out of it
	const blocking = colliders.filter(
		(collider) =>
			collider.bottom < position.y &&
			nearest(collider, position.x, position.z).distance >=
				PLAYER_RADIUS - 1e-6
	);

	// Short steps, so that a slow frame cannot jump through a thin wall
	const length = Math.hypot(deltaX, deltaZ);
	const steps = Math.max(1, Math.ceil(length / (PLAYER_RADIUS / 2)));

	for (let step = 0; step < steps; step++) {
		let x = position.x + deltaX / steps;
		let z = position.z + deltaZ / steps;

		for (const collider of blocking) {
			const near = nearest(collider, x, z);
			if (near.distance >= PLAYER_RADIUS || near.distance === 0) continue;
			// Back out to arm's length, which keeps the motion along the side
			x = near.x + ((x - near.x) / near.distance) * PLAYER_RADIUS;
			z = near.z + ((z - near.z) / near.distance) * PLAYER_RADIUS;
		}

		position.x = x;
		position.z = z;
	}
}
