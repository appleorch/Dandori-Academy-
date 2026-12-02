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

    mossback-body   the squat body and its moss: lumpy blanket, bushy tufts, two toadstools
    mossback-head   centred on its group at (0, 0.6, 1.0): snout, brows, ears
    mossback-jaw    the lower jaw and three teeth, in the jaw group's frame
    mossback-leg    a stout leg for a hip length of 1, foot on the ground at y = -1, toes to +Z

    spitter-body    the spotted, ribbed bulb with its spout as a thick-walled funnel (the
                    game's glowing drop sits in its mouth; the eye stalks stay built-in)
    spitter-foot    one foot in the built-in cone's frame: centred, 0.5 long down Y

    ramhorn-body    the shaggy body, its mane and tufted tail
    ramhorn-head    centred on its group at (0, 0.9, 1.0): muzzle, ears, the long ridged horn
    ramhorn-leg     a long leg with a dark hoof, for a hip length of 1

    mound-heap      the dig-site heap: crumbly earth with a floor, pebbles round its foot, clods
                    and roots (the game's glint stays)

    gravelmaw-body  four faceted boulder segments with lichen
    gravelmaw-head  the head boulder with a heavy brow and two curved tusks (the glowing belly
                    and the eyes stay built-in)

    bellwether-body the woolly body and its collar
    bellwether-head the long face with curled ram's horns
    bellwether-bell the brass bell, clapper and loop, in the bell group's frame (it swings)
    bellwether-leg  a hoofed leg for a hip length of 1

Pieces of one part that want different colours are painted before they are joined: a join
keeps each piece's colours, and painting after it would have to guess which piece is which.
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy  # noqa: E402  (bpy first: it makes bmesh importable)
import bmesh  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

from common import fbm, hex_rgb, join, lathe, mesh_object, mix, outward, paint, tube, uv_sphere  # noqa: E402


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


# --- shared helpers -----------------------------------------------------------------------


def ellipsoid(center, radii, segments=16, rings=10):
    """An ellipsoid in game coordinates and radii (x, y, z)."""
    rx, ry, rz = radii
    return uv_sphere(G(*center), (rx, rz, ry), segments, rings)


def reshape(bm, fn):
    """Moves every vertex by fn(game position) -> game position."""
    for v in bm.verts:
        v.co = G(*fn(game(v.co)))
    return bm


def rot_x(p, a):
    """A game point turned by `a` about X, as three.js's rotation.x turns it (+Y toward +Z)."""
    c, s = math.cos(a), math.sin(a)
    return Vector((p.x, p.y * c - p.z * s, p.y * s + p.z * c))


def blade(base, lean, height, width, sides=3):
    """A tapering blade of grass or fur from `base`, leaning by the game vector `lean`."""
    b = Vector(base)
    tip = b + Vector((lean[0], height, lean[2]))
    mid = b.lerp(tip, 0.55) + Vector((lean[0] * 0.3, 0, lean[2] * 0.3))
    return tube([G(*b), G(*mid), G(*tip)], width, lambda t: 1 - 0.9 * t, sides=sides, steps=2)


def stout_leg(name, radius, toes=3, toe_color=None, hoof=None, knee=0.0):
    """A leg for a hip length of 1: hip at the origin, the sole on the ground at y = -1, facing
    +Z. `knee` bends it back a little at the middle (a hoofed leg); `hoof` paints a dark hoof."""
    pts = [G(0, 0.05, 0), G(0, -0.45, -knee), G(0, -0.88, 0.02)]
    parts = [mesh_object(name + "-shank", tube(pts, radius, lambda t: 1 - 0.2 * t + 0.1 * math.sin(t * math.pi), sides=8, steps=3))]
    if hoof:
        parts.append(mesh_object(name + "-hoof", lathe([(0, -1.0), (radius * 0.95, -1.0), (radius * 0.92, -0.86), (radius * 0.75, -0.8), (0, -0.8)], 8)))
    else:
        parts.append(mesh_object(name + "-pad", ellipsoid((0, -0.9, 0.08), (radius * 1.1, 0.1, radius * 1.35), 10, 6)))
        for i in range(toes):
            x = (i - (toes - 1) / 2) * radius * 0.6
            parts.append(mesh_object(name + "-toe", ellipsoid((x, -0.92, 0.08 + radius * 1.2), (radius * 0.2, 0.07, radius * 0.25), 6, 4)))
    obj = join(parts, name)
    outward(obj)
    return obj


# --- mossback -----------------------------------------------------------------------------

MOSS_BODY = hex_rgb("#5a4630")
MOSS_BELLY = hex_rgb("#7a6244")
MOSS_DARK = hex_rgb("#2e3a1c")
MOSS = hex_rgb("#437030")
MOSS_LIGHT = hex_rgb("#6e9a3c")
MOSS_TUFT = hex_rgb("#3a6a2a")
MUSHROOM = hex_rgb("#a8522e")
MOSS_HEAD = hex_rgb("#6b5238")
TOOTH = hex_rgb("#d8cfb8")


def mossback_body():
    """The squat body and, over it, a blanket of lumpy moss with tufts and two toadstools."""
    body = mesh_object("mb-body", ellipsoid((0, 0.62, 0), (1, 0.62, 1.15), 20, 12))
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1)
    # Only the top shows above the body: drop the rest.
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -0.1], context="VERTS")

    def lumpy(p):
        d = p.normalized()
        bump = 0.93 + 0.1 * abs(fbm(d * 2.5, 1.0, 2)) + 0.04 * fbm(d * 7, 1.0, 1)
        q = d * bump
        return (q.x * 0.95, 0.9 + q.y * 0.62, -0.1 + q.z * 1.05)

    reshape(bm, lumpy)
    moss = mesh_object("mb-moss", bm)

    # Each piece is painted on its own, then joined: the join keeps every piece's colours.
    def body_col(q, n):
        g = game(q)
        c = mix(MOSS_BELLY, MOSS_BODY, max(0.0, min(1.0, (g.y - 0.15) * 2)))
        return mix(c, MOSS_DARK, 0.2 * max(0.0, fbm(q, 8)))

    def moss_col(q, n):
        c = mix(MOSS, MOSS_LIGHT, max(0.0, min(1.0, 0.5 + fbm(q, 4) * 1.2)))
        return mix(c, MOSS_DARK, max(0.0, 0.4 - game(n).y) * 0.8)  # darker down the sides

    paint(body, body_col)
    paint(moss, moss_col)
    parts = [body, moss]
    for i in range(7):  # the tufts, where the built-in cones stood: short, bushy, splayed
        angle = i * 2.4
        ring = 0.35 + (i % 3) * 0.15
        x, z = math.sin(angle) * ring, math.cos(angle) * ring - 0.1
        top = 0.9 + 0.62 * 0.95 * math.sqrt(max(0.0, 1 - (x / 0.95) ** 2 - ((z + 0.1) / 1.05) ** 2))
        base = Vector((x, top - 0.05, z))  # seated on the moss
        for k in range(4):
            a = k * 1.57 + i
            tuft = mesh_object("tuft", blade(base + Vector((math.cos(a) * 0.05, 0, math.sin(a) * 0.05)), (math.cos(a) * 0.16, 0, math.sin(a) * 0.16), 0.32 + 0.06 * (k % 2), 0.09, sides=4))
            paint(tuft, lambda q, n: mix(MOSS_TUFT, MOSS_LIGHT, max(0.0, min(1.0, (game(q).y - 1.2) * 2.5))))
            parts.append(tuft)
    for x, z, h in ((0.42, -0.55, 0.16), (-0.5, 0.25, 0.12)):  # toadstools in the moss
        y = 1.2 - 0.2 * math.hypot(x, z + 0.1)
        stem = lathe([(0, 0), (0.04, 0), (0.035, h), (0, h)], 8)
        cap = lathe([(0.0, h - 0.01), (0.11, h - 0.02), (0.1, h + 0.03), (0.06, h + 0.07), (0, h + 0.08)], 10)
        for bmx in (stem, cap):
            for v in bmx.verts:
                v.co += G(x, y, z)
        stem, cap = mesh_object("stem", stem), mesh_object("cap", cap)
        paint(stem, lambda q, n: TOOTH)
        paint(cap, lambda q, n: TOOTH if fbm(q * 30, 1.0, 1) > 0.25 and game(n).y > 0.3 else MUSHROOM)  # pale spots
        parts += [stem, cap]
    return join(parts, "mossback-body")


def mossback_head():
    """The head, centred on its group at (0, 0.6, 1.0): a broad snout, heavy brows, small ears."""
    head = ellipsoid((0, 0, 0), (0.46, 0.37, 0.45), 16, 12)

    def snout(p):
        if p.z > 0.1:  # a broad, blunt snout
            p = Vector((p.x * (1 + 0.15 * p.z), p.y - 0.05 * p.z, p.z * 1.12))
        if p.y > 0.12 and p.z > 0.12 and abs(p.x) > 0.08:  # brows over the eyes
            p.y += 0.05 * math.exp(-(((abs(p.x) - 0.24) / 0.12) ** 2))
        return p

    reshape(head, snout)
    parts = [mesh_object("mb-head", head)]
    for side in (-1, 1):
        ear = ellipsoid((side * 0.36, 0.28, -0.12), (0.1, 0.06, 0.14), 8, 5)
        parts.append(mesh_object("ear", ear))
    obj = join(parts, "mossback-head")

    def col(q, n):
        g = game(q)
        c = mix(MOSS_HEAD, MOSS_BELLY, max(0.0, -game(n).y) * 0.6)
        if g.z > 0.45 and abs(g.x) < 0.2 and abs(g.y + 0.02) < 0.08:  # nostrils
            c = mix(c, MOSS_DARK, 0.6)
        return mix(c, MOSS_BODY, 0.3 * max(0.0, fbm(q, 9)))

    paint(obj, col)
    return obj


def mossback_jaw():
    """The lower jaw in the jaw group's frame, with three blunt teeth along its front."""
    parts = [mesh_object("mb-jaw", ellipsoid((0, -0.05, 0.18), (0.32, 0.11, 0.32), 12, 6))]
    for t in (-1, 0, 1):
        tooth = lathe([(0, 0), (0.045, 0), (0.035, 0.07), (0, 0.13)], 6)
        for v in tooth.verts:
            v.co += G(t * 0.14, 0.0, 0.4)
        parts.append(mesh_object("tooth", tooth))
    obj = join(parts, "mossback-jaw")
    paint(obj, lambda q, n: TOOTH if game(q).y > 0.02 else mix(hex_rgb("#5a4030"), MOSS_BELLY, max(0.0, -game(n).y) * 0.5))
    return obj


def mossback_leg():
    obj = stout_leg("mossback-leg", 0.34)

    def col(q, n):
        g = game(q)
        if g.y < -0.86 and g.z > 0.42:  # toenails
            return TOOTH
        return mix(hex_rgb("#4a3a26"), MOSS_DARK, 0.25 * max(0.0, fbm(q, 6)) + 0.2 * max(0.0, -0.7 - g.y) / 0.3)

    paint(obj, col)
    return obj


def mossback():
    return [mossback_body(), mossback_head(), mossback_jaw(), mossback_leg()]


# --- spitter ------------------------------------------------------------------------------

SPIT = hex_rgb("#5e3e7e")
SPIT_DARK = hex_rgb("#3d2a52")
SPIT_SPOT = hex_rgb("#d4c0ea")
SPIT_FOOT = hex_rgb("#4a3266")
SPIT_LIP = hex_rgb("#5e7a2a")

SPOTS = [(i * 2.2, 0.7 + (i % 3) * 0.35) for i in range(8)]
SPOUT = (Vector((0, 1.95, 0.5)), 0.7)  # the spout's centre and tilt, as the built-in shape's


def spitter_body():
    """The swollen bulb with raised spots and faint ribs, and its spout as a thick-walled funnel.
    The spots are small domes of their own (as the built-in shape's are): painted onto the bulb
    they would come out as blotches, its vertices too far apart for a round edge."""
    bm = ellipsoid((0, 1.05, 0), (1, 1.15, 1), 24, 18)

    def swell(p):
        d = Vector((p.x, (p.y - 1.05) / 1.15, p.z))
        a = math.atan2(p.x, p.z)
        k = 1 + 0.012 * math.cos(a * 9)  # faint ribs, top to bottom
        if d.y < -0.6:  # a flatter base where the feet join
            return (p.x * k * 0.94, 1.05 + (p.y - 1.05) * 0.97, p.z * k * 0.94)
        return (p.x * k, p.y, p.z * k)

    reshape(bm, swell)
    body = mesh_object("sp-body", bm)
    shade = lambda q, n: mix(mix(SPIT_DARK, SPIT, max(0.0, min(1.0, (game(q).y - 0.1) / 0.9))), SPIT_SPOT, 0.1 * max(0.0, fbm(q, 5)))  # noqa: E731
    paint(body, shade)
    parts = [body]
    for a, h in SPOTS:  # domes where the built-in spots sit, half sunk into the bulb
        d = Vector((math.sin(a) * 0.93, (h - 1.05) / 1.15, math.cos(a) * 0.93)).normalized()
        n = Vector((d.x, d.y / 1.15, d.z)).normalized()  # the bulb's normal there
        c = Vector((d.x, 1.05 + d.y * 1.15, d.z)) - n * 0.03
        dome = ellipsoid((0, 0, 0), (0.12, 0.06, 0.12), 10, 6)
        q = n.to_track_quat("Y", "Z")  # the dome's flat axis along the normal (game frame)
        reshape(dome, lambda p, q=q, c=c: c + q @ p)
        dome = mesh_object("spot", dome)
        paint(dome, lambda q, n: SPIT_SPOT)
        parts.append(dome)
    # The spout: outer wall up, over a lip, and down the inside, so its one side always shows.
    spout = lathe([(0.34, -0.5), (0.3, -0.1), (0.24, 0.38), (0.28, 0.45), (0.24, 0.5), (0.17, 0.42), (0.18, 0.0), (0.0, -0.2)], 14)
    centre, tilt = SPOUT
    reshape(spout, lambda p: rot_x(p, tilt) + centre)
    spout = mesh_object("sp-spout", spout)
    paint(spout, lambda q, n: SPIT_LIP if rot_x(game(q) - centre, -tilt).y > 0.43 else mix(SPIT_DARK, SPIT, 0.2))
    parts.append(spout)
    return join(parts, "spitter-body")


def spitter_foot():
    """One wriggling foot in the built-in cone's frame: centred, 0.5 long down Y, curling forward."""
    pts = [G(0, 0.25, 0), G(0, 0.05, 0.01), G(0, -0.15, 0.04), G(0, -0.25, 0.1)]
    obj = mesh_object("spitter-foot", tube(pts, 0.12, lambda t: 1 - 0.75 * t, sides=7, steps=3))
    paint(obj, lambda q, n: mix(SPIT_FOOT, SPIT_SPOT, 0.35 * max(0.0, math.sin(game(q).y * 40))))
    return obj


def spitter():
    return [spitter_body(), spitter_foot()]


# --- ramhorn ------------------------------------------------------------------------------

RAM = hex_rgb("#7a3b2e")
RAM_LIGHT = hex_rgb("#a85a40")
RAM_DARK = hex_rgb("#3e1f17")
RAM_MANE = hex_rgb("#4a241c")
RAM_MUZZLE = hex_rgb("#b0705a")
HORN = hex_rgb("#d8ccb0")  # kept below the bloom line
HORN_DARK = hex_rgb("#8a7458")


def ramhorn_body():
    """A long, shaggy body with a mane of tufts down its back and a tufted tail."""
    bm = ellipsoid_along_z((0, 0.85, -0.2), (0.68, 0.68, 1.2), around=18, along=22)

    def shag(p):
        d = p - Vector((0, 0.85, -0.2))
        k = 1 + 0.06 * fbm(p * Vector((3, 3, 1.2)), 1.0, 2)  # clumped fur
        return Vector((0, 0.85, -0.2)) + d * k

    reshape(bm, shag)
    parts = [mesh_object("rh-body", bm)]
    for i in range(9):  # the mane
        z = 0.5 - i * 0.2
        y = 0.85 + 0.62 * math.sqrt(max(0.0, 1 - ((z + 0.2) / 1.25) ** 2))
        for k in (-1, 0, 1):
            parts.append(mesh_object("mane", blade((k * 0.08, y - 0.05, z), (k * 0.1, 0, -0.18), 0.32 - abs(k) * 0.08, 0.07, sides=4)))
    parts.append(mesh_object("tail", tube([G(0, 1.1, -1.25), G(0, 1.05, -1.5), G(0, 0.86, -1.7)], 0.07, lambda t: 1 - 0.3 * t, sides=6, steps=3)))
    tuft = ellipsoid((0, 0.8, -1.76), (0.15, 0.17, 0.15), 8, 6)
    reshape(tuft, lambda p: Vector((0, 0.8, -1.76)) + (p - Vector((0, 0.8, -1.76))) * (1 + 0.25 * fbm(p * 8, 1.0, 1)))
    parts.append(mesh_object("tuft", tuft))
    obj = join(parts, "ramhorn-body")

    def col(q, n):
        g, nn = game(q), game(n)
        d = Vector((g.x / 0.68, (g.y - 0.85) / 0.68, (g.z + 0.2) / 1.2)).length
        if d > 1.12 or g.z < -1.5:  # mane and tail
            return mix(RAM_MANE, RAM_DARK, 0.4 * max(0.0, fbm(q, 9)))
        c = mix(RAM_DARK, RAM, max(0.0, min(1.0, (g.y - 0.25) / 0.5)))
        c = mix(c, RAM_LIGHT, 0.3 * max(0.0, fbm(q * Vector((3, 3, 1.2)), 1.0, 2)) + 0.1 * max(0.0, nn.y))
        return c

    paint(obj, col)
    return obj


def ramhorn_head():
    """The head, centred on its group at (0, 0.9, 1.0): a pale muzzle, ears, and the long horn."""
    parts = [mesh_object("rh-head", ellipsoid((0, 0, 0), (0.55, 0.52, 0.55), 16, 12))]
    parts.append(mesh_object("muzzle", ellipsoid((0, -0.12, 0.42), (0.3, 0.23, 0.3), 12, 8)))
    for side in (-1, 1):
        ear = lathe([(0, 0), (0.09, 0.0), (0.05, 0.2), (0, 0.26)], 6)
        reshape(ear, lambda p, s=side: Vector((s * 0.42 + p.x + s * p.y * 0.7, 0.3 + p.y * 0.6, -0.08 + p.z * 0.5)))  # leaning out
        parts.append(mesh_object("ear", ear))
    # The horn: from inside the brow out along +Z, curving up a little, ridged in a spiral.
    pts = [G(0, 0.05, 0.25), G(0, 0.1, 0.65), G(0, 0.2, 1.0), G(0, 0.36, 1.28)]
    horn = mesh_object("horn", tube(pts, 0.21, lambda t: (1 - t) ** 0.9 + 0.03, sides=10, steps=6))
    for v in horn.data.vertices:
        g = game(v.co)
        if g.z > 0.35:
            a = math.atan2(g.x, g.y - 0.15)
            ridge = 0.5 + 0.5 * math.sin(a * 2 + g.z * 26)
            c = Vector((0, 0.15 + 0.15 * (g.z - 0.25), g.z))
            v.co = G(*(c + (g - c) * (1 + 0.1 * ridge)))
    parts.append(horn)
    obj = join(parts, "ramhorn-head")

    def col(q, n):
        g = game(q)
        if g.z > 0.66 and abs(g.x) < 0.24 and g.y > -0.02:  # the horn
            return mix(HORN, HORN_DARK, max(0.0, min(1.0, (1.25 - g.z) * 0.8)) * 0.5 + 0.2 * max(0.0, math.sin(g.z * 26)))
        if g.z > 0.3 and g.y < 0.05:  # the muzzle, with nostrils
            c = RAM_MUZZLE
            if g.z > 0.66 and abs(abs(g.x) - 0.1) < 0.05:
                c = mix(c, RAM_DARK, 0.7)
            return c
        if abs(g.x) > 0.36 and g.y > 0.3:  # ears, dark inside
            return mix(RAM, RAM_DARK, 0.4)
        return mix(hex_rgb("#8f4a38"), RAM_DARK, 0.25 * max(0.0, fbm(q, 7)) + 0.3 * max(0.0, -game(n).y))

    paint(obj, col)
    return obj


def ramhorn_leg():
    obj = stout_leg("ramhorn-leg", 0.23, hoof=True, knee=0.06)
    paint(obj, lambda q, n: mix(RAM_DARK, hex_rgb("#1a0e0a"), 1.0 if game(q).y < -0.8 else 0.15 * max(0.0, fbm(q, 6))))
    return obj


def ramhorn():
    return [ramhorn_body(), ramhorn_head(), ramhorn_leg()]



# --- mound --------------------------------------------------------------------------------

SOIL = hex_rgb("#6a4a30")
SOIL_DARK = hex_rgb("#3e2a1c")
SOIL_LIGHT = hex_rgb("#8a6a4a")
PEBBLE = hex_rgb("#8a7a66")
ROOT = hex_rgb("#5a3e28")


def mound():
    """A heap of dug earth (the built-in half dome, 1.15 across, 0.6 as tall), crumbly and
    clodded, with pebbles at its foot and a root or two poking out. The game's glint stays."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=28, v_segments=14, radius=1)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -0.02], context="VERTS")

    def heap(p):
        d = p.normalized() if p.length > 1e-6 else p
        k = 1.15 * (1 + 0.07 * fbm(d * 3, 1.0, 2) + 0.04 * abs(fbm(d * 9, 1.0, 1)))
        y = max(0.0, d.y) * 0.55 * k  # a touch lower than the built-in, so the glint shows
        if d.y < 0.05:  # the rim spreads a little onto the ground
            k *= 1.04
        return Vector((d.x * k, y, d.z * k))

    reshape(bm, heap)
    bmesh.ops.holes_fill(bm, edges=bm.edges[:], sides=0)  # a floor: closed, so it prints as a solid
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    soil = mesh_object("md-soil", bm)
    paint(soil, lambda q, n: mix(mix(SOIL_DARK, SOIL, min(1.0, 0.4 + game(q).y * 1.4)), SOIL_LIGHT, max(0.0, fbm(q, 6)) * 0.8))
    parts = [soil]
    for i in range(5):  # pebbles round its foot (the built-in ones were buried in the dome)
        c = Vector((math.sin(i * 1.3) * 1.22, 0.07, math.cos(i * 1.3) * 1.22))
        peb = bmesh.new()
        bmesh.ops.create_icosphere(peb, subdivisions=1, radius=1)
        reshape(peb, lambda p, c=c, i=i: c + Vector((p.x * 0.16, p.y * 0.11, p.z * 0.14)) * (1 + 0.2 * fbm(p * 2 + Vector((i, 0, 0)), 1.0, 1)))
        peb = mesh_object("pebble", peb, smooth=False)
        paint(peb, lambda q, n: mix(PEBBLE, SOIL_DARK, 0.25 * max(0.0, -game(n).y)))
        parts.append(peb)
    for a, x, z in ((0.5, -0.45, 0.3), (2.6, 0.3, -0.55)):  # clods on the slope
        y = 0.55 * math.sqrt(max(0.0, 1.15**2 - x * x - z * z)) - 0.04
        clod = mesh_object("clod", ellipsoid((x, y, z), (0.18, 0.11, 0.15), 8, 5), smooth=False)
        paint(clod, lambda q, n: mix(SOIL, SOIL_DARK, 0.3))
        parts.append(clod)
    for pts in ((G(-0.6, 0.35, -0.3), G(-0.8, 0.5, -0.45), G(-0.95, 0.45, -0.7)), (G(0.55, 0.3, 0.5), G(0.7, 0.42, 0.75), G(0.62, 0.5, 0.95))):
        root = mesh_object("root", tube(list(pts), 0.04, lambda t: 1 - 0.7 * t, sides=5, steps=3))
        paint(root, lambda q, n: ROOT)
        parts.append(root)
    return [join(parts, "mound-heap")]


# --- gravelmaw ----------------------------------------------------------------------------

ROCK = hex_rgb("#6c625a")
ROCK_DARK = hex_rgb("#3e3630")
ROCK_LIGHT = hex_rgb("#8a8078")
LICHEN = hex_rgb("#7a8a4a")
ROCK_HEAD = hex_rgb("#544a42")


def rock(center, radius, seed, subdivisions=3):
    """A faceted boulder: an icosphere knocked about by noise, flat shaded."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdivisions, radius=1)
    c = Vector(center)
    reshape(bm, lambda p: c + p * radius * (1 + 0.14 * fbm(p * 1.6 + Vector((seed, 0, 0)), 1.0, 2)))
    return bm


def gravelmaw_body():
    """Four boulder segments, lichen on their backs, cracks between their faces."""
    parts = []
    for i, along in enumerate((-0.9, -0.3, 0.3, 0.9)):
        seg = mesh_object("seg", rock((0, 0.62 - i * 0.04, along * 0.75), 0.68 - abs(along) * 0.12, i * 3.1), smooth=False)
        paint(seg, lambda q, n: mix(mix(ROCK_DARK, ROCK, min(1.0, 0.4 + game(n).y)), LICHEN if fbm(q * 2, 1.0, 2) > 0.3 and game(n).y > 0.4 else ROCK_LIGHT, 0.45 * max(0.0, fbm(q, 5) + 0.2)))
        parts.append(seg)
    return join(parts, "gravelmaw-body")


def gravelmaw_head():
    """The head boulder with a heavy brow over the eyes, and two curved tusks below."""
    head = rock((0, 0.62, 1.05), 0.5, 9.0)
    reshape(head, lambda p: p + Vector((0, 0.06, 0.04)) * math.exp(-(((p.y - 0.85) / 0.12) ** 2)) * (p.z > 1.2))
    head = mesh_object("gm-head", head, smooth=False)
    paint(head, lambda q, n: mix(mix(ROCK_DARK, ROCK_HEAD, min(1.0, 0.45 + game(n).y)), ROCK_LIGHT, 0.3 * max(0.0, fbm(q, 6))))
    parts = [head]
    for side in (-1, 1):  # tusks: from the jaw, forward and up, curving in
        pts = [G(side * 0.22, 0.42, 1.3), G(side * 0.3, 0.35, 1.55), G(side * 0.28, 0.45, 1.75), G(side * 0.18, 0.62, 1.82)]
        tusk = mesh_object("tusk", tube(pts, 0.1, lambda t: 1 - 0.9 * t, sides=8, steps=4))
        paint(tusk, lambda q, n: mix(TOOTH, hex_rgb("#a89878"), max(0.0, min(1.0, (1.75 - game(q).z) * 2)) * 0.4))
        parts.append(tusk)
    return join(parts, "gravelmaw-head")


def gravelmaw():
    return [gravelmaw_body(), gravelmaw_head()]


# --- bellwether ---------------------------------------------------------------------------

WOOL = hex_rgb("#5a4a3e")
WOOL_LIGHT = hex_rgb("#7a6858")
WOOL_DARK = hex_rgb("#33281f")
BW_FACE = hex_rgb("#4a3a30")
BW_HORN = hex_rgb("#d8ccb0")
BRASS = hex_rgb("#b0782e")
BRASS_DARK = hex_rgb("#6a4418")
STRAP = hex_rgb("#5a2a1a")


def bellwether_body():
    """A great woolly body in curls, and the leather collar the bell hangs from."""
    bm = ellipsoid_along_z((0, 0.9, -0.15), (0.75, 0.75, 1.35), around=24, along=26)
    centre = Vector((0, 0.9, -0.15))

    def curls(p):
        d = p - centre
        k = 1 + 0.07 * abs(fbm(p * 4.5, 1.0, 2)) + 0.03 * fbm(p * 11, 1.0, 1)
        return centre + d * k

    reshape(bm, curls)
    body = mesh_object("bw-body", bm)
    paint(body, lambda q, n: mix(mix(WOOL_DARK, WOOL, min(1.0, 0.35 + game(n).y * 0.8)), WOOL_LIGHT, max(0.0, fbm(q * 4.5, 1.0, 2)) * 1.3))
    ring = [G(0.42 * math.cos(a), 0.86 + 0.42 * math.sin(a) * 0.95, 1.0 + 0.12 * math.sin(a)) for a in (i / 20 * math.tau for i in range(21))]
    collar = mesh_object("collar", tube(ring, 0.05, None, sides=6, steps=1))
    paint(collar, lambda q, n: STRAP)
    return join([body, collar], "bellwether-body")


def bellwether_head():
    """The long-faced head, centred on (0, 0.95, 0.95) like the built-in one, with curled horns."""
    head = ellipsoid((0, 0.95, 0.95), (0.5, 0.52, 0.55), 16, 12)
    reshape(head, lambda p: Vector((p.x * (1 - 0.25 * max(0.0, p.z - 1.2)), p.y - 0.08 * max(0.0, p.z - 1.1), p.z + 0.12 * max(0.0, p.z - 1.0))))
    head = mesh_object("bw-head", head)
    paint(head, lambda q, n: mix(BW_FACE, WOOL_DARK, 0.3 * max(0.0, -game(n).y) + (0.4 if game(q).z > 1.5 and game(q).y < 0.92 else 0.0)))
    parts = [head]
    for side in (-1, 1):  # ram's horns: up, back and round in a curl beside the face
        pts = []
        for k in range(10):
            t = k / 9
            a = t * math.pi * 1.4
            rr = 0.36 * (1 - 0.35 * t)
            pts.append(G(side * (0.42 + 0.1 * t), 1.2 + rr * math.sin(a), 0.85 - rr * (1 - math.cos(a)) * 0.9 + 0.1 * t))
        horn = mesh_object("horn", tube(pts, 0.11, lambda t: 1 - 0.6 * t, sides=8, steps=2))
        paint(horn, lambda q, n: mix(BW_HORN, hex_rgb("#a89878"), 0.35 * max(0.0, math.sin(game(q).length * 45))))
        parts.append(horn)
    return join(parts, "bellwether-head")


def bellwether_bell():
    """The bell in its group's frame (the built-in open cylinder, 0.32 tall, 0.24 across the
    mouth), as a thick-walled bell with a clapper inside and a loop on top."""
    bell = lathe([(0.0, 0.17), (0.11, 0.17), (0.13, 0.12), (0.15, 0.0), (0.21, -0.12), (0.25, -0.16), (0.22, -0.16), (0.18, -0.11), (0.12, 0.0), (0.0, 0.1)], 16)
    for v in bell.verts:
        v.co = G(v.co.x, v.co.z, -v.co.y)  # the lathe spins round Blender Z, the game's Y
    bell = mesh_object("bell", bell)
    clapper = mesh_object("clapper", ellipsoid((0, -0.12, 0), (0.055, 0.055, 0.055), 8, 6))
    loop = mesh_object("loop", tube([G(-0.05, 0.16, 0), G(0, 0.24, 0), G(0.05, 0.16, 0)], 0.025, None, sides=5, steps=3))
    paint(bell, lambda q, n: mix(BRASS, BRASS_DARK, 0.6 if math.hypot(game(q).x, game(q).z) < 0.2 and game(q).y < 0.05 and game(n).y > -0.2 else 0.15 * max(0.0, fbm(q, 12))))
    paint(clapper, lambda q, n: BRASS_DARK)
    paint(loop, lambda q, n: BRASS)
    return join([bell, clapper, loop], "bellwether-bell")


def bellwether_leg():
    obj = stout_leg("bellwether-leg", 0.28, hoof=True, knee=0.05)
    paint(obj, lambda q, n: mix(hex_rgb("#3a2a22"), hex_rgb("#1a120e"), 1.0 if game(q).y < -0.8 else 0.0))
    return obj


def bellwether():
    return [bellwether_body(), bellwether_head(), bellwether_bell(), bellwether_leg()]



def skitter():
    return [shell(), head(), jaws(), leg()]


def main():
    import game_parts

    bpy.ops.wm.read_factory_settings(use_empty=True)
    game_parts.SHARED = game_parts.material("Vertex", rough=0.6, vcol=True)
    parts = skitter() + mossback() + spitter() + ramhorn() + mound() + gravelmaw() + bellwether()
    import beasts

    parts += beasts.all_parts()
    for o in parts:
        print(o.name, game_parts.triangles(o))
    game_parts.export_selected(parts, os.path.join(game_parts.OUT, "creature-parts.glb"))


if __name__ == "__main__":
    main()
