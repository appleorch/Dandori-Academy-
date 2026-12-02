"""Unit parts for the kit's walls (src/game/rendering/kit.ts), written into garden-props.glb.

Each replaces one of the kit's unit shapes, at the same size and centred the same way, so the
wall builders place, scale and tint it exactly as before. They carry *shading only* (near white,
like the pot): the game tints every piece by its own colour (a brick's red, a hedge's green).

    brick   the unit box (1 x 1 x 1, centred): bevelled, pitted, chipped at the corners
    plank   the unit box as painted wood (fence posts, rails, pickets): grain, worn edges
    clump   the unit ico (radius 0.5): a lumpy clump of leaves, dark in its hollows
    bark    the unit capsule (radius 0.5, 1 long between its round ends, along Y): ridged bark

Bricks are the most numerous piece in the game (a brick wall is hundreds), so they stay near a
hundred triangles; the rest stay under about 400.
"""

import math

import bmesh
from mathutils import Vector

from common import fbm, lathe, mesh_object, paint, subdivide


def shade(v):
    return (v, v, v)


def _box(bevel, segments, cuts=0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    if cuts:
        bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if abs((e.verts[0].co - e.verts[1].co).z) > 0.5], cuts=cuts)
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=segments, profile=0.5, affect="EDGES", clamp_overlap=True)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    return bm


def brick():
    bm = _box(0.07, 1)
    obj = mesh_object("brick", bm)
    for v in obj.data.vertices:  # a little out of true, as old bricks are
        v.co += v.normal * 0.025 * fbm(v.co, 3.1)

    def col(p, n):
        corner = max(0.0, (abs(p.x) + abs(p.y) + abs(p.z)) - 1.3) * 2.5  # worn, darker corners
        c = 0.86 + 0.14 * fbm(p, 7) - 0.18 * min(1.0, corner)
        c += 0.06 * max(0.0, n.z)  # a paler top
        return shade(max(0.55, min(1.0, c)))

    paint(obj, col)
    return obj


def plank():
    bm = _box(0.06, 1, cuts=5)  # cut along its length so the grain has vertices to sit on
    obj = mesh_object("plank", bm)

    def col(p, n):
        grain = 0.5 + 0.5 * math.sin(p.x * 40 + fbm(p * Vector((1, 1, 0.2)), 4) * 6)
        c = 0.9 + 0.06 * grain
        edge = max(abs(p.x), abs(p.y)) > 0.44 or p.z > 0.44
        if edge:  # paint worn off the edges and the top, wood showing through
            c -= 0.16 * max(0.0, fbm(p, 9) + 0.2)
        c -= 0.12 * max(0.0, -0.3 - p.z)  # a little damp near the ground
        return shade(max(0.6, min(1.0, c)))

    paint(obj, col)
    return obj


def clump():
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=2, radius=0.5)
    obj = mesh_object("clump", bm)
    lumps = []
    for v in obj.data.vertices:  # leafy lobes: bulges and hollows
        d = v.co.normalized()
        bump = abs(fbm(d * 2.6, 1.0, 2)) * 0.2 + abs(fbm(d * 7.0, 1.0, 1)) * 0.07  # rounded lobes
        v.co = d * (0.42 + bump)
        lumps.append(bump)

    def col(p, n):
        r = p.length
        c = 0.5 + 0.5 * min(1.0, max(0.0, (r - 0.42) / 0.2))  # dark in the hollows between lobes
        c += 0.08 * max(0.0, n.z)
        c += 0.1 * fbm(p, 16)  # leafy speckle
        return shade(max(0.5, min(1.0, c)))

    paint(obj, col)
    return obj


def bark():
    # A capsule (as THREE.CapsuleGeometry(0.5, 1)): round ends, ridges running along it.
    profile = [(0.0, -1.0)]
    for i in range(1, 5):
        a = (i / 5) * math.pi / 2
        profile.append((0.5 * math.sin(a), -0.5 - 0.5 * math.cos(a)))
    for i in range(7):
        profile.append((0.5, -0.5 + i / 6))
    for i in range(1, 5):
        a = (1 - i / 5) * math.pi / 2
        profile.append((0.5 * math.sin(a), 0.5 + 0.5 * math.cos(a)))
    profile.append((0.0, 1.0))
    obj = mesh_object("bark", lathe(profile, 14))
    for v in obj.data.vertices:
        r = math.hypot(v.co.x, v.co.y)
        if r < 1e-4:
            continue
        a = math.atan2(v.co.y, v.co.x)
        ridge = 0.5 + 0.5 * math.sin(a * 7 + v.co.z * 1.4 + fbm(v.co, 2) * 2)
        k = 1 + 0.07 * ridge + 0.04 * fbm(v.co * Vector((1, 1, 0.3)), 5)
        v.co.x *= k
        v.co.y *= k

    def col(p, n):
        a = math.atan2(p.y, p.x)
        ridge = 0.5 + 0.5 * math.sin(a * 7 + p.z * 1.4 + fbm(p, 2) * 2)
        c = 0.66 + 0.3 * ridge + 0.06 * fbm(p, 9)
        return shade(max(0.5, min(1.0, c)))

    paint(obj, col)
    return obj


def all_parts():
    return [brick(), plank(), clump(), bark()]
