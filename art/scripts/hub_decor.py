"""The home base's greenery and odds and ends, for src/game/hub/Decor.tsx: hub-decor.glb.

    python art/scripts/hub_decor.py   -> src/assets/models/hub-decor.glb

Every part stands on the ground at its origin (game terms: +Y up), in world units at a scale of
1; the game scatters many instanced copies, each turned and scaled a little. Colours are full
vertex colours, and the game may tint each copy a touch. Kept low in triangles: dozens of each
are drawn.

    tree-round      a broad leafy tree: a forked trunk under a cluster of lumpy canopy blobs
    tree-pine       a fir: a straight trunk under three jagged tiers
    tree-fruit      a smaller round tree with red fruit (the apples that lie about the grounds)
    bush            a lumpy shrub, two greens
    bush-berry      a shrub with a scatter of berries
    flowers-a/b/c   clumps of stems and blooms in three colour sets
    tuft            a little fan of grass blades
    lamp            a lamp post with a four-paned lantern, its glass pale and warm
    rock            a mossy boulder, flat shaded
    mushrooms       a ring of three toadstools
    log             a fallen log with cut ends and a fern
    stone           a flat stepping stone, for the paths' edges
"""

import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy  # noqa: E402
import bmesh  # noqa: E402
from mathutils import Vector  # noqa: E402

from common import fbm, hex_rgb, join, lathe, mesh_object, mix, outward, paint, tube, uv_sphere  # noqa: E402


def G(x, y, z):
    return Vector((x, -z, y))


def game(p):
    return Vector((p.x, p.z, -p.y))


BARK = hex_rgb("#6a4a2a")
BARK_DARK = hex_rgb("#3e2a18")
LEAF = hex_rgb("#4a8a38")
LEAF_LIGHT = hex_rgb("#86c04e")
LEAF_DARK = hex_rgb("#245a26")
PINE = hex_rgb("#2f6a3a")
PINE_LIGHT = hex_rgb("#5a9a4a")
PINE_DARK = hex_rgb("#1a4426")
FRUIT = hex_rgb("#d8302a")
STEM = hex_rgb("#3a7a2a")
ROCK = hex_rgb("#8a8478")
ROCK_DARK = hex_rgb("#5a564e")
MOSS = hex_rgb("#5a8a34")
IRON = hex_rgb("#2e2620")
GLASS = hex_rgb("#fff0b0")
CAP = hex_rgb("#c83a2a")
SPOT = hex_rgb("#f4ecd8")
STALK = hex_rgb("#efe4c8")
WOOD = hex_rgb("#8a6038")
RING = hex_rgb("#d8b080")

FLOWER_SETS = {
    "flowers-a": [hex_rgb("#ff7aa8"), hex_rgb("#ffffff"), hex_rgb("#ff9ac0")],
    "flowers-b": [hex_rgb("#ffd040"), hex_rgb("#ff9a3a"), hex_rgb("#fff0a0")],
    "flowers-c": [hex_rgb("#b07aff"), hex_rgb("#7ab8ff"), hex_rgb("#ffffff")],
}


def blob(center, radius, seed, subdivisions=1, squash=1.0):
    """A lumpy, low-poly ball: an icosphere knocked about by noise."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdivisions, radius=1)
    c = Vector(center)
    off = Vector((seed * 3.7, seed * 1.3, 0))
    for v in bm.verts:
        p = Vector((v.co.x, v.co.z, -v.co.y))  # game direction
        k = radius * (1 + 0.22 * fbm(p * 1.4 + off, 1.0, 2))
        q = c + Vector((p.x * k, p.y * k * squash, p.z * k))
        v.co = G(q.x, q.y, q.z)
    return bm


def leafy(obj, light, mid, dark, top, bottom):
    """Lighter on top and in the sun, darker underneath, a little dappled."""

    def col(q, n):
        g = game(q)
        nn = game(n)
        h = max(0.0, min(1.0, (g.y - bottom) / max(0.01, top - bottom)))
        c = mix(dark, mid, min(1.0, 0.35 + h))
        c = mix(c, light, max(0.0, nn.y) * 0.55 * h + 0.15 * max(0.0, fbm(q, 2.2)))
        return c

    paint(obj, col)


def trunk(height, radius, fork=False):
    pts = [G(0, -0.1, 0), G(0.05, height * 0.5, 0.02), G(0, height, 0)]
    parts = [mesh_object("trunk", tube(pts, radius, lambda t: 1.15 - 0.45 * t + 0.25 * max(0, 0.15 - t) / 0.15, sides=6, steps=2), smooth=False)]
    if fork:
        for a in (0.6, -0.9, 2.4):
            tip = (math.cos(a) * height * 0.32, height * 1.05, math.sin(a) * height * 0.32)
            parts.append(mesh_object("branch", tube([G(0, height * 0.6, 0), G(tip[0] * 0.6, height * 0.85, tip[2] * 0.6), G(*tip)], radius * 0.5, lambda t: 1 - 0.5 * t, sides=5, steps=2), smooth=False))
    for o in parts:
        paint(o, lambda q, n: mix(BARK_DARK, BARK, 0.45 + 0.4 * fbm(q, 4.0)))
    return parts


def tree_round():
    parts = trunk(2.6, 0.24, fork=True)
    blobs = [((0, 3.9, 0), 1.6), ((0.95, 3.4, 0.35), 1.15), ((-0.9, 3.5, -0.3), 1.2), ((0.2, 3.3, -1.0), 1.05), ((-0.3, 3.2, 1.0), 1.05), ((0.1, 4.8, 0.1), 0.95)]
    for i, (c, r) in enumerate(blobs):
        o = mesh_object("canopy", blob(c, r, i + 1, 2, 0.85), smooth=False)
        leafy(o, LEAF_LIGHT, LEAF, LEAF_DARK, 5.6, 2.3)
        parts.append(o)
    return join(parts, "tree-round")


def tree_pine():
    parts = trunk(1.6, 0.2)
    tiers = [(1.0, 2.0, 1.9), (2.3, 1.6, 1.45), (3.4, 1.3, 1.0)]
    for i, (y, h, r) in enumerate(tiers):
        n = 9
        prof = [(0, y - 0.05), (r, y + 0.1), (r * 0.25, y + h * 0.75), (0, y + h)]
        bm = lathe(prof, n)
        rnd = random.Random(i + 4)
        for v in bm.verts:
            g = game(v.co)
            rr = math.hypot(g.x, g.z)
            if rr > r * 0.8:  # a jagged hem: every other point dips and pokes out
                a = math.atan2(g.z, g.x)
                k = 1.08 if round(a / (2 * math.pi / n)) % 2 else 0.9
                v.co = G(g.x * k, g.y - (0.18 if k < 1 else 0) + rnd.uniform(-0.05, 0.05), g.z * k)
        o = mesh_object("tier", bm, smooth=False)
        leafy(o, PINE_LIGHT, PINE, PINE_DARK, 4.8, 0.9)
        parts.append(o)
    return join(parts, "tree-pine")


def tree_fruit():
    parts = trunk(1.9, 0.18, fork=True)
    blobs = [((0, 2.9, 0), 1.3), ((0.75, 2.6, 0.2), 0.9), ((-0.7, 2.65, -0.15), 0.95), ((0.0, 2.55, 0.85), 0.85), ((0, 3.6, 0), 0.75)]
    for i, (c, r) in enumerate(blobs):
        o = mesh_object("canopy", blob(c, r, i + 11, 2, 0.85), smooth=False)
        leafy(o, LEAF_LIGHT, hex_rgb("#5a9a3c"), LEAF_DARK, 4.3, 1.8)
        parts.append(o)
    rnd = random.Random(3)
    for _ in range(9):
        a = rnd.uniform(0, 2 * math.pi)
        y = rnd.uniform(2.3, 3.4)
        r = 1.15 + 0.2 * math.cos((y - 2.9) * 2) - abs(y - 2.9) * 0.3
        f = mesh_object("fruit", uv_sphere(G(math.cos(a) * r, y, math.sin(a) * r), (0.13, 0.13, 0.13), 6, 4), smooth=False)
        paint(f, lambda q, n: mix(FRUIT, hex_rgb("#ff7a5a"), max(0.0, game(n).y) * 0.6))
        parts.append(f)
    return join(parts, "tree-fruit")


def bush(name, berries=False):
    parts = []
    for i, (c, r) in enumerate([((0, 0.55, 0), 0.75), ((0.55, 0.42, 0.15), 0.55), ((-0.5, 0.45, -0.1), 0.58), ((0.05, 0.4, 0.55), 0.5)]):
        o = mesh_object("lump", blob(c, r, i + (20 if berries else 30), 1, 0.85), smooth=False)
        leafy(o, LEAF_LIGHT, LEAF, LEAF_DARK, 1.3, 0.0)
        parts.append(o)
    if berries:
        rnd = random.Random(8)
        for _ in range(10):
            a = rnd.uniform(0, 2 * math.pi)
            y = rnd.uniform(0.35, 0.95)
            r = 0.78 - abs(y - 0.55) * 0.5
            b = mesh_object("berry", uv_sphere(G(math.cos(a) * r, y, math.sin(a) * r), (0.08, 0.08, 0.08), 5, 3), smooth=False)
            paint(b, lambda q, n: hex_rgb("#5a3aa8"))
            parts.append(b)
    return join(parts, name)


def flowers(name, colours):
    parts = []
    rnd = random.Random(len(name) + ord(name[-1]))
    for i in range(5):
        a = i * 2.4 + rnd.uniform(-0.3, 0.3)
        d = 0.08 + 0.16 * (i % 3)
        base = (math.cos(a) * d, 0, math.sin(a) * d)
        h = rnd.uniform(0.32, 0.52)
        top = (base[0] * 1.6, h, base[2] * 1.6)
        s = mesh_object("stem", tube([G(*base), G(base[0] * 1.3, h * 0.5, base[2] * 1.3), G(*top)], 0.018, sides=3, steps=1), smooth=False)
        paint(s, lambda q, n: STEM)
        parts.append(s)
        petal = colours[i % len(colours)]
        # Five petals as a flat squashed ball, a yellow eye in the middle.
        bloom = mesh_object("bloom", uv_sphere(G(*top), (0.09, 0.09, 0.035), 5, 3), smooth=False)
        paint(bloom, lambda q, n, petal=petal: petal)
        eye = mesh_object("eye", uv_sphere(G(top[0], top[1] + 0.03, top[2]), (0.03, 0.03, 0.02), 4, 2), smooth=False)
        paint(eye, lambda q, n: hex_rgb("#e8a020"))
        parts += [bloom, eye]
    # A few leaves at the foot.
    for i in range(3):
        a = i * 2.1
        lf = mesh_object("leaf", tube([G(0, 0.02, 0), G(math.cos(a) * 0.14, 0.08, math.sin(a) * 0.14), G(math.cos(a) * 0.24, 0.04, math.sin(a) * 0.24)], 0.04, lambda t: 0.4 + math.sin(t * math.pi), sides=3, steps=1), smooth=False)
        paint(lf, lambda q, n: mix(STEM, LEAF_DARK, 0.3))
        parts.append(lf)
    return join(parts, name)


def tuft():
    parts = []
    for i in range(6):
        a = i * 1.05
        lean = (math.cos(a) * 0.12, 0, math.sin(a) * 0.12)
        b = mesh_object("blade", tube([G(math.cos(a) * 0.04, 0, math.sin(a) * 0.04), G(lean[0], 0.22 + 0.05 * (i % 3), lean[2])], 0.03, lambda t: 1 - 0.95 * t, sides=3, steps=1), smooth=False)
        paint(b, lambda q, n: mix(LEAF_DARK, LEAF_LIGHT, min(1.0, game(q).y * 3.2)))
        parts.append(b)
    return join(parts, "tuft")


def lamp():
    parts = []
    post = mesh_object("post", lathe([(0, 0), (0.16, 0), (0.15, 0.12), (0.08, 0.2), (0.07, 2.35), (0.11, 2.42), (0.11, 2.48), (0, 2.48)], 8), smooth=False)
    paint(post, lambda q, n: IRON)
    parts.append(post)
    # The lantern: a pale glass box in a dark frame, a little roof and a finial.
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co = G(v.co.x * 0.34, 2.75 + v.co.z * 0.42, v.co.y * 0.34)
    glass = mesh_object("glass", bm, smooth=False)
    paint(glass, lambda q, n: GLASS)
    parts.append(glass)
    for sx in (-1, 1):
        for sz in (-1, 1):
            bar = mesh_object("bar", tube([G(sx * 0.18, 2.52, sz * 0.18), G(sx * 0.18, 2.98, sz * 0.18)], 0.025, sides=4, steps=1, cap=True), smooth=False)
            paint(bar, lambda q, n: IRON)
            parts.append(bar)
    base = mesh_object("base", lathe([(0, 2.5), (0.24, 2.5), (0.24, 2.56), (0, 2.56)], 4), smooth=False)
    roof = mesh_object("roof", lathe([(0, 2.95), (0.3, 2.95), (0.3, 3.0), (0.05, 3.2), (0.06, 3.28), (0, 3.32)], 4), smooth=False)
    for o in (base, roof):
        o.rotation_euler = (0, 0, math.pi / 4)
        paint(o, lambda q, n: IRON)
        parts.append(o)
    return join(parts, "lamp")


def rock():
    bm = blob((0, 0.25, 0), 0.6, 5.0, 2, 0.6)
    for v in bm.verts:
        g = game(v.co)
        if g.y < 0:
            v.co = G(g.x, g.y * 0.2, g.z)
    o = mesh_object("rock", bm, smooth=False)

    def col(q, n):
        nn = game(n)
        c = mix(ROCK_DARK, ROCK, min(1.0, 0.4 + 0.5 * nn.y + 0.3 * fbm(q, 3.0)))
        if nn.y > 0.55 and fbm(q * 1.7, 1.0, 2) > -0.05:
            c = mix(c, MOSS, 0.8)
        return c

    paint(o, col)
    return join([o], "rock")


def toadstool(x, z, h, r, tilt):
    stalk = mesh_object("stalk", lathe([(0, 0), (r * 0.32, 0), (r * 0.26, h * 0.6), (r * 0.3, h), (0, h)], 7), smooth=False)
    paint(stalk, lambda q, n: STALK)
    cap = mesh_object("cap", lathe([(0, h - 0.02), (r, h - 0.02), (r * 0.95, h + r * 0.25), (r * 0.6, h + r * 0.55), (0, h + r * 0.65)], 9), smooth=False)

    def col(q, n):
        g = game(q)
        ang = math.atan2(g.z - z, g.x - x)
        spot = math.sin(ang * 4) > 0.6 and (g.y - h) > r * 0.25
        return SPOT if spot else mix(CAP, hex_rgb("#e85a3a"), max(0.0, game(n).y) * 0.4)

    for o in (stalk, cap):
        o.location = G(x, 0, z)
        o.rotation_euler = (tilt, 0, x * 3)
    bpy.context.view_layer.update()
    paint(cap, col)
    return [stalk, cap]


def mushrooms():
    parts = toadstool(0, 0, 0.32, 0.22, 0.05) + toadstool(0.3, 0.12, 0.2, 0.14, -0.15) + toadstool(-0.18, 0.26, 0.14, 0.1, 0.2)
    return join(parts, "mushrooms")


def log():
    parts = []
    body = mesh_object("log", tube([G(-0.9, 0.24, 0), G(0, 0.26, 0.05), G(0.9, 0.24, 0)], 0.26, lambda t: 1 - 0.1 * t, sides=8, steps=2), smooth=False)

    def col(q, n):
        g = game(q)
        nn = game(n)
        if abs(nn.x) > 0.8 and abs(g.x) > 0.8:
            d = math.hypot(g.y - 0.24, g.z)
            return mix(RING, WOOD, 0.5 + 0.5 * math.sin(d * 40))
        c = mix(BARK_DARK, BARK, 0.5 + 0.4 * fbm(q, 5.0))
        return mix(c, MOSS, 0.7) if nn.y > 0.6 and fbm(q, 1.5) > 0.0 else c

    paint(body, col)
    parts.append(body)
    for i in range(4):
        a = 0.6 + i * 0.45
        fr = mesh_object("frond", tube([G(0.5, 0.1, 0.2), G(0.5 + math.cos(a) * 0.25, 0.4, 0.3 + math.sin(a) * 0.3), G(0.5 + math.cos(a) * 0.45, 0.28, 0.3 + math.sin(a) * 0.55)], 0.06, lambda t: 0.3 + math.sin(t * math.pi), sides=3, steps=2), smooth=False)
        paint(fr, lambda q, n: mix(LEAF, LEAF_LIGHT, 0.3))
        parts.append(fr)
    return join(parts, "log")


def stone():
    bm = blob((0, 0.02, 0), 0.38, 9.0, 1, 0.2)
    o = mesh_object("stone", bm, smooth=False)
    paint(o, lambda q, n: mix(ROCK_DARK, hex_rgb("#a09888"), min(1.0, 0.35 + 0.45 * game(n).y + 0.2 * fbm(q, 4.0))))
    return join([o], "stone")


def main():
    import game_parts

    bpy.ops.wm.read_factory_settings(use_empty=True)
    game_parts.SHARED = game_parts.material("Vertex", rough=0.85, vcol=True)
    parts = [tree_round(), tree_pine(), tree_fruit(), bush("bush"), bush("bush-berry", True)]
    parts += [flowers(n, c) for n, c in FLOWER_SETS.items()]
    parts += [tuft(), lamp(), rock(), mushrooms(), log(), stone()]
    for o in parts:
        print(o.name, game_parts.triangles(o))
    game_parts.export_selected(parts, os.path.join(game_parts.OUT, "hub-decor.glb"))


if __name__ == "__main__":
    main()
