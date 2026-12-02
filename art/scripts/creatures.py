"""Creatures as parts for src/game/rendering/EnemyMeshes.tsx, written into creature-parts.glb.

    python art/scripts/creatures.py   -> src/assets/models/creature-parts.glb

Each creature is drawn by its own component there, from a few meshes placed in the frame that
component uses (in game terms: +Y up, facing +Z) at a radius of 1; the game scales them by the
enemy's radius. The game keeps its own animation (legs swinging from the hip, a jaw that gapes)
and its glowing eyes, so the parts are the static shapes those move. Colours are full, not
tinted.

    skitter-shell   the carapace: overlapping plates over a squat body, a glossy ridge, the
                    body's centre at (0, 0.6, -0.1) as the built-in shape's
    skitter-head    the head, centred on its group at (0, 0.55, 0.95), with two feelers; the
                    game's eyes sit at (+-0.2, 0.16, 0.28) on it
    skitter-jaws    both mandibles, in the jaw group's frame (0, -0.1, 0.3 from the head)
    skitter-leg     one leg for a hip length of 1: hip at the origin, a knee out to +X (clear of the shell),
                    the foot on the ground at y = -1; the game scales it by the leg's length
                    and turns it round for the left side
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy  # noqa: E402  (bpy first: it makes bmesh importable)
import bmesh  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

from common import fbm, hex_rgb, join, mesh_object, mix, outward, paint, tube  # noqa: E402


def G(x, y, z):
    """Game coordinates (+Y up, facing +Z) to Blender's (+Z up, facing -Y)."""
    return Vector((x, -z, y))


def game(p):
    return Vector((p.x, p.z, -p.y))


SHELL = hex_rgb("#3d2f4a")
SHELL_LIGHT = hex_rgb("#6a5282")
SHELL_DARK = hex_rgb("#1e1626")
BELLY = hex_rgb("#2a2030")
HEAD = hex_rgb("#2f2438")
LEG = hex_rgb("#2a2030")
LEG_JOINT = hex_rgb("#4a3a58")
TUSK = hex_rgb("#d4c8aa")  # kept below the bloom line
TUSK_TIP = hex_rgb("#6a4a30")

PLATES = 5


def ellipsoid_along_z(center, radii, around=20, along=30):
    """A UV sphere whose poles point along the game's Z (the body's length), so its rings run
    across the back: room for the plates' edges."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=around, v_segments=along, radius=1)
    # Poles on Blender Z -> Blender -Y (the game's +Z).
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, "X"))
    c = G(*center)
    rx, ry, rz = radii  # game x, y, z
    for v in bm.verts:
        v.co = Vector((v.co.x * rx, v.co.y * rz, v.co.z * ry)) + c
    return bm


PLATE_START = 0.16  # the first plate's front edge, behind the head (0 is the front, 1 the tail)


def plate(u):
    """0 at a plate's front edge rising to 1 at its back edge, where it overlaps the next; 0
    in front of the plates. Each plate's back edge stands proud of the next one."""
    if u <= PLATE_START:
        return 0.0
    return ((u - PLATE_START) / (1 - PLATE_START) * PLATES) % 1.0


def shell():
    cx, cy, cz = 0.0, 0.6, -0.1
    bm = ellipsoid_along_z((cx, cy, cz), (0.85, 0.46, 1.12), around=20, along=36)
    obj = mesh_object("skitter-shell", bm)
    for v in obj.data.vertices:
        p = game(v.co)
        lx, ly, lz = p.x - cx, p.y - cy, p.z - cz
        u = (0.95 - lz) / 1.9  # 0 at the front, 1 at the tail
        if ly > -0.1:  # the plates, over the back only, fading out at the tail
            k = 1 + 0.08 * plate(u) ** 1.5 * min(1.0, (ly + 0.1) / 0.25) * min(1.0, (1 - u) / 0.08)
            lx *= k
            ly = (ly + 0.1) * k - 0.1
        if ly < 0:  # a flatter belly
            ly *= 0.6
        if u > 0.7:  # the abdomen narrows to a blunt tail
            t = (u - 0.7) / 0.3
            lx *= 1 - 0.25 * t
        ly += 0.04 * math.exp(-((lx / 0.12) ** 2)) * (ly > 0)  # a low ridge along the spine
        p = Vector((cx + lx, cy + ly, cz + lz))
        v.co = G(p.x, p.y, p.z)
    outward(obj)

    def col(q, n):
        g = game(q)
        nn = game(n)
        lx, ly, lz = g.x - cx, g.y - cy, g.z - cz
        u = (0.95 - lz) / 1.9
        if ly < 0.02:
            return mix(BELLY, SHELL_DARK, 0.4)
        s = plate(u) if u > PLATE_START else 0.6
        c = mix(SHELL_DARK, SHELL, min(1.0, 0.1 + s * 2.5))  # dark in the groove before each plate
        c = mix(c, SHELL_LIGHT, 0.5 * math.exp(-((lx / 0.22) ** 2)) * max(0.0, nn.y))  # the glossy ridge
        c = mix(c, SHELL_LIGHT, 0.45 * max(0.0, s - 0.7) / 0.3)  # each plate's paler back edge
        return mix(c, SHELL_DARK, 0.15 * max(0.0, fbm(q, 9)))

    paint(obj, col)
    return obj


def head():
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=12, radius=0.42)
    for v in bm.verts:
        p = game(v.co)
        p.y *= 0.82  # a little flattened
        p.x *= 1.05
        if p.z > 0:  # a blunt wedge forward, under the eyes
            p.y -= 0.06 * (p.z / 0.42) ** 2
        v.co = G(p.x, p.y, p.z)
    parts = [mesh_object("skitter-head-ball", bm)]
    for side in (-1, 1):  # feelers, swept back over the shell
        pts = [G(side * 0.1, 0.3, 0.22), G(side * 0.2, 0.55, 0.36), G(side * 0.36, 0.78, 0.3), G(side * 0.58, 0.9, 0.02)]
        parts.append(mesh_object("feeler", tube(pts, 0.03, lambda t: 1 - 0.7 * t, sides=5, steps=4)))
    obj = join(parts, "skitter-head")

    def col(q, n):
        g = game(q)
        if g.length > 0.46:  # the feelers, banded
            return mix(LEG, LEG_JOINT, 0.5 + 0.5 * math.sin(g.length * 40))
        c = mix(HEAD, SHELL_LIGHT, 0.35 * max(0.0, game(n).y) ** 2)
        return mix(c, SHELL_DARK, 0.4 * max(0.0, -game(n).y))

    paint(obj, col)
    return obj


def jaws():
    parts = []
    for side in (-1, 1):  # curved pincers that close inward at the tips
        pts = [G(side * 0.17, 0.0, 0.0), G(side * 0.2, -0.02, 0.18), G(side * 0.14, -0.05, 0.34), G(side * 0.04, -0.07, 0.42)]
        parts.append(mesh_object("mandible", tube(pts, 0.075, lambda t: 1 - 0.85 * t, sides=6, steps=4)))
    obj = join(parts, "skitter-jaws")
    paint(obj, lambda q, n: mix(TUSK, TUSK_TIP, min(1.0, max(0.0, (game(q).z - 0.2) / 0.22)) ** 1.5))
    return obj


def leg():
    pts = [G(0, 0, 0), G(0.26, 0.08, 0), G(0.52, 0.12, 0), G(0.7, -0.2, 0), G(0.8, -0.9, 0), G(0.83, -1.0, 0)]
    obj = mesh_object("skitter-leg", tube(pts, 0.17, lambda t: 1 - 0.7 * t, sides=6, steps=4))

    def col(q, n):
        g = game(q)
        knee = math.exp(-(((g - Vector((0.52, 0.12, 0))).length / 0.1) ** 2))
        c = mix(LEG, LEG_JOINT, 0.6 * knee + 0.3 * max(0.0, game(n).y))
        return mix(c, SHELL_DARK, 0.5 * max(0.0, (-g.y - 0.75) / 0.25))  # dark claw

    paint(obj, col)
    return obj


def skitter():
    return [shell(), head(), jaws(), leg()]


def main():
    import game_parts

    bpy.ops.wm.read_factory_settings(use_empty=True)
    game_parts.SHARED = game_parts.material("Vertex", rough=0.6, vcol=True)
    parts = skitter()
    for o in parts:
        print(o.name, game_parts.triangles(o))
    game_parts.export_selected(parts, os.path.join(game_parts.OUT, "creature-parts.glb"))


if __name__ == "__main__":
    main()
