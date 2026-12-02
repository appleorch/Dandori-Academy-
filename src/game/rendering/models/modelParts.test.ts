import { BoxGeometry, Group, Mesh, SphereGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { partsOf } from './modelParts';

describe('model parts', () => {
  it('turns each top-level node into one geometry in real units', () => {
    const scene = new Group();
    // A part made of two meshes, one moved: merged into one geometry.
    const body = new Group();
    body.name = 'body';
    const head = new Mesh(new SphereGeometry(0.5, 8, 6));
    head.position.y = 1;
    body.add(head, new Mesh(new BoxGeometry(1, 1, 1)));
    // A compressed part: small numbers, its scale kept on the node.
    const leaf = new Mesh(new BoxGeometry(1, 1, 1));
    leaf.name = 'leaf';
    leaf.scale.setScalar(0.2);
    scene.add(body, leaf);

    const parts = partsOf(scene);
    expect(Object.keys(parts).sort()).toEqual(['body', 'leaf']);
    parts.body.computeBoundingBox();
    expect(parts.body.boundingBox?.max.y).toBeCloseTo(1.5);
    parts.leaf.computeBoundingBox();
    expect(parts.leaf.boundingBox?.max.x).toBeCloseTo(0.1);
    // Parts without vertex colours are white, so a vertex-coloured material leaves them be.
    expect(parts.leaf.getAttribute('color').getX(0)).toBe(1);
  });
});
