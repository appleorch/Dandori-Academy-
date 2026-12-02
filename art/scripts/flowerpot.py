"""A weathered terracotta flowerpot prop, at the art direction's scale (6 across, 5.4 tall,
matching the `flowerpot` prop in src/game/rendering/kit.ts), with soil, pebbles and a seedling.

    python art/scripts/flowerpot.py  ->  art/export/flowerpot.glb
"""

import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy  # noqa: E402  (bpy first: it makes bmesh importable)
import bmesh  # noqa: E402
from mathutils import Vector  # noqa: E402

from common import (  # noqa: E402
    EXPORT,
    export,
    fbm,
    hex_rgb,
    join,
    lathe,
    leaf,
    material,
    mesh_object,
    mix,
    paint,
    reset,
    subdivide,
    transform,
    tube,
    uv_sphere,
)

H = 5.4
SOIL = 4.85
CLAY = hex_rgb("#c0663e")
CLAY_LIGHT = hex_rgb("#d98a5e")
CLAY_DARK = hex_rgb("#8e4426")
DAMP = hex_rgb("#6b3a24")
LIME = hex_rgb("#e9dcc4")
MOSS = hex_rgb("#5f7f2e")


def weather(p, n):
    """Weathered terracotta at a point of the pot (prop units: 5.4 tall)."""
    c = mix(CLAY, CLAY_LIGHT, 0.5 + 0.5 * fbm(p, 0.6))
    if 4.2 < p.z < 5.42:  # the rim band is a touch paler, its top edge worn
        c = mix(c, CLAY_LIGHT, 0.25 + 0.35 * max(0, n.z))
    c = mix(c, CLAY_DARK, 0.12 + 0.12 * fbm(p, 3.5))
    damp = max(0.0, 1 - p.z / 1.8) ** 1.2  # water wicking up from the ground
    c = mix(c, DAMP, damp * (0.4 + 0.25 * fbm(p, 1.2)))
    lime = max(0.0, fbm(p, 0.8) - 0.3) * 1.1  # mineral bloom: a soft haze, not spots
    c = mix(c, LIME, min(0.16, lime) * (0.4 + 0.6 * min(1, p.z / 2.5)))
    moss = max(0.0, fbm(p, 1.6) + 0.55 - p.z * 0.3) * 1.8  # moss creeping up the shady side
    c = mix(c, MOSS, min(0.85, moss) * max(0.0, p.y / 3 + 0.6))
    return c


def weather_relative(p, n):
    """The weathering as a shade of the clay, for pots the game tints with its own colour."""
    return tuple(min(1.0, 0.86 * c / k) for c, k in zip(weather(p, n), CLAY))


def pot(segments=72, relative=False):
    # Outer wall up, over the rolled rim, and down the inside to below the soil line.
    outer = [
        (0.0, 0.0),
        (2.05, 0.0),
        (2.2, 0.06),
        (2.28, 0.22),
        (2.42, 1.2),
        (2.56, 2.4),
        (2.7, 3.6),
        (2.78, 4.12),
        (2.82, 4.2),  # step out to the rim band
        (3.0, 4.26),
        (3.06, 4.4),
        (3.07, 5.15),
        (3.04, 5.33),
        (2.96, 5.4),
        (2.82, 5.4),
        (2.76, 5.33),  # lip, then inside
        (2.72, 5.1),
        (2.62, 4.6),
        (2.5, 4.0),
        (2.4, 3.5),
    ]
    bm = lathe(outer + [(0.0, 3.5)], segments)
    obj = mesh_object("Pot", bm, material("Terracotta", rough=1.0, vcol=True))
    rng = random.Random(7)
    chips = [(rng.uniform(0, math.tau), rng.uniform(0.18, 0.35)) for _ in range(3)]
    for v in obj.data.vertices:  # a few chips out of the rim, a slight hand-thrown wobble
        a = math.atan2(v.co.y, v.co.x)
        r = math.hypot(v.co.x, v.co.y)
        if r < 1e-4:
            continue
        k = 1 + 0.012 * math.sin(3 * a + v.co.z * 0.8) + 0.006 * math.sin(7 * a)
        if v.co.z > 5.0:
            for ca, size in chips:
                d = abs((a - ca + math.pi) % math.tau - math.pi)
                if d < size:
                    v.co.z -= (1 - d / size) ** 2 * 0.22
        v.co.x *= k
        v.co.y *= k
    subdivide(obj, 1)

    paint(obj, weather_relative if relative else weather)
    return obj


def soil():
    bm = lathe([(0.0, 0.0)] + [(2.66 * (i / 14) ** 0.8, 0.0) for i in range(1, 15)], 64)
    for v in bm.verts:
        r = math.hypot(v.co.x, v.co.y)
        mound = 0.12 * (1 - (r / 2.66) ** 2)
        v.co.z = SOIL + mound + 0.06 * fbm(v.co, 2.5) * min(1, (2.7 - r) * 3)
    bm.normal_update()
    for face in bm.faces:  # an open disc: every face looks up, out of the pot
        if face.normal.z < 0:
            face.normal_flip()
    obj = mesh_object("Soil", bm, material("Soil", rough=1.0, vcol=True))
    subdivide(obj, 1)
    paint(
        obj,
        lambda p, n: mix(hex_rgb("#3b2a1e"), hex_rgb("#6a4c34"), max(0, fbm(p, 6)) * 1.6),
    )
    parts = [obj]
    rng = random.Random(3)
    stone = material("Pebble", rough=0.7, vcol=True)
    for _ in range(14):
        a, r = rng.uniform(0, math.tau), 2.5 * math.sqrt(rng.random())
        s = rng.uniform(0.07, 0.17)
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1)
        transform(bm, scale=(s * 1.3, s, s * 0.7), rot=(0, 0, rng.uniform(0, 3)))
        transform(bm, loc=(r * math.cos(a), r * math.sin(a), SOIL + 0.1 * (1 - (r / 2.66) ** 2) + s * 0.25))
        pb = mesh_object("Pebble", bm, stone)
        tone = rng.uniform(0, 1)
        paint(pb, lambda p, n, tone=tone: mix(hex_rgb("#8d8579"), hex_rgb("#d6cbb6"), tone))
        parts.append(pb)
    return parts


def seedling():
    stem_mat = material("Stem", rough=0.55, vcol=True)
    parts = []
    base = Vector((0.25, 0.1, SOIL + 0.05))
    stems = [
        [(0, 0, 0), (0.1, 0, 1.4), (0.35, -0.1, 2.8), (0.5, -0.2, 3.9)],
        [(0, 0, 0), (-0.3, 0.15, 1.0), (-0.85, 0.35, 1.9), (-1.2, 0.5, 2.5)],
        [(0, 0, 0), (0.3, 0.35, 0.8), (0.9, 0.8, 1.5)],
    ]
    for pts in stems:
        pts = [base + Vector(p) for p in pts]
        stem = mesh_object("Stem", tube(pts, 0.14, lambda t: 1 - 0.45 * t, 10), stem_mat)
        paint(stem, lambda p, n: mix(hex_rgb("#3d6e24"), hex_rgb("#6aa646"), min(1, (p.z - SOIL) / 3)))
        parts.append(stem)
        # leaves along the stem and at its tip
        tip = pts[-1]
        for i, (at, length, turn) in enumerate(((0.55, 1.5, 0.4), (0.8, 1.8, 2.6), (1.0, 2.1, 1.4))):
            k = min(len(pts) - 1, int(at * (len(pts) - 1)))
            p = pts[k].lerp(tip, 0.3 if at < 1 else 0)
            bm = leaf(length, length * 0.42, fold=0.3, curl=0.18, segments=12)
            transform(bm, rot=(0.15 * (i - 1), -0.5, turn + len(parts) * 1.7), loc=p)
            lf = mesh_object("Leaf", bm, stem_mat)

            def leaf_col(q, n, p=p, length=length):
                reach = min(1, (q - p).length / length)
                return mix(hex_rgb("#4a8a2c"), hex_rgb("#9ad05e"), reach * 0.8)

            paint(lf, leaf_col)
            parts.append(lf)

    # a flower opening at the top of the tallest stem
    top = base + Vector(stems[0][-1])
    petal = material("Petal", rough=0.45, vcol=True)
    for i in range(6):
        bm = leaf(0.95, 0.55, fold=0.15, curl=-0.35, segments=10)
        transform(bm, rot=(0, -0.75, i / 6 * math.tau), loc=top + Vector((0, 0, 0.1)))
        pt = mesh_object("Petal", bm, petal)
        paint(pt, lambda p, n, top=top: mix(hex_rgb("#f6d7e2"), hex_rgb("#e57fa6"), min(1, (p - top).length / 0.95)))
        parts.append(pt)
    centre = mesh_object("Centre", uv_sphere(top + Vector((0, 0, 0.2)), (0.28, 0.28, 0.18), 16, 10), petal)
    paint(centre, lambda p, n: hex_rgb("#f4c23c"))
    parts.append(centre)
    return parts


def main():
    reset()
    obj = join([pot(), *soil(), *seedling()], "Flowerpot")
    if "--no-export" not in sys.argv:
        export(os.path.join(EXPORT, "flowerpot.glb"))
    return obj


if __name__ == "__main__":
    main()
