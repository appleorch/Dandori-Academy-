"""Printable STLs of everything modelled for the game, one solid per file, in millimetres.

    python art/scripts/stl.py            -> art/stl/<group>/<name>.stl
    python art/scripts/stl.py skitter    -> only the models whose names contain "skitter"

The game draws its creatures and Sproutlings as separate parts that it moves every frame, so
here each is put back together in its standing pose (the same offsets EnemyMeshes.tsx and
WorkerInstances.tsx use), with its eyes as bumps. Every model is then fused into one watertight
solid by a voxel remesh (slicers dislike overlapping and open pieces), trimmed to a size a
printer and a git repository are happy with, stood on the build plate (its lowest point at
z = 0, centred on x and y) and scaled to a sensible print size.

STL carries no colour; the models print in one colour (paint them after, or use a multi-colour
printer's own painting tools). Thin parts (feelers, fronds, the croquet hoop) are near 1 mm at
these sizes: print them bigger if your printer struggles.
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy  # noqa: E402  (bpy first: it makes bmesh importable)
import bmesh  # noqa: E402
from mathutils import Euler, Matrix, Vector  # noqa: E402

import beasts as bs  # noqa: E402
import creatures as cr  # noqa: E402
import flowerpot as fp  # noqa: E402
import game_parts as gp  # noqa: E402
import warden_parts as wp  # noqa: E402
import household_props  # noqa: E402
import hub_decor  # noqa: E402
import meadow_props  # noqa: E402
import relics  # noqa: E402
import field_parts  # noqa: E402
import home_parts  # noqa: E402
import sproutling  # noqa: E402
import wall_parts  # noqa: E402
from common import ROOT, join  # noqa: E402

OUT = os.path.join(ROOT, "art", "stl")

# Game frame (+Y up, facing +Z) <-> Blender's (+Z up, facing -Y).
C = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))


def M(loc=(0, 0, 0), rot=(0, 0, 0), scale=1.0):
    """A placement in the game's frame, as three.js composes one (rotation order XYZ)."""
    s = scale if isinstance(scale, (tuple, list)) else (scale, scale, scale)
    return Matrix.Translation(loc) @ Euler(rot, "ZYX").to_matrix().to_4x4() @ Matrix.Diagonal((*s, 1))


def put(source, placement):
    """A copy of `source` (built in Blender's frame) moved by a game-frame placement."""
    obj = source.copy()
    obj.data = source.data.copy()
    bpy.context.scene.collection.objects.link(obj)
    obj.data.transform(C @ placement @ C.inverted())
    if placement.determinant() < 0:
        obj.data.flip_normals()
    return obj


def sphere(radius, segments=16, rings=10):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segments, v_segments=rings, radius=radius)
    me = bpy.data.meshes.new("sphere")
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new("sphere", me)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def cylinder(r_bottom, r_top, height, segments=10):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=segments, radius1=r_bottom, radius2=r_top, depth=height)
    me = bpy.data.meshes.new("cylinder")
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new("cylinder", me)
    bpy.context.scene.collection.objects.link(obj)
    return obj  # along Blender's Z, which is the game's Y: as three.js's cylinder stands


def eye(group, x, y, z, size):
    """EnemyMeshes' Eye: a ball, and a pupil set forward on it."""
    ball = put(sphere(1), group @ M((x, y, z), scale=size))
    pupil = put(sphere(1, 12, 8), group @ M((x, y, z + size * 0.75), scale=size * 0.5))
    return [ball, pupil]


def discard(*objects):
    for o in objects:
        bpy.data.objects.remove(o, do_unlink=True)
    bpy.context.view_layer.update()


# --- the creatures, posed as EnemyMeshes.tsx places them (radius 1) -------------------------


def skitter():
    shell, head, jaws, leg = cr.skitter()
    parts = [put(shell, M())]
    for along in (-0.6, 0, 0.6):
        for side in (-1, 1):
            parts.append(put(leg, M((side * 0.75, 0.55, along), (0, math.pi if side < 0 else 0, 0), 0.55)))
            parts.append(put(sphere(1), M((side * 0.68, 0.57, along), scale=0.12)))  # a hip, so the leg fuses on
    group = M((0, 0.55, 0.95))
    parts += [put(head, group), put(jaws, group @ M((0, -0.1, 0.3)))]
    for side in (-1, 1):
        parts += eye(group, side * 0.2, 0.16, 0.28, 0.13)
    discard(shell, head, jaws, leg)
    return parts


QUAD = ((-1, 0.55), (1, 0.55), (-1, -0.55), (1, -0.55))


def mossback():
    body, head, jaw, leg = cr.mossback()
    # The moss is a thin shell over the body; filled out solid here, so every tuft fuses on.
    parts = [put(body, M()), put(sphere(1, 24, 14), M((0, 0.9, -0.1), scale=(0.83, 0.52, 0.93)))]
    parts += [put(leg, M((side * 0.55, 0.5, along), scale=0.5)) for side, along in QUAD]
    group = M((0, 0.6, 1.0))
    parts += [put(head, group), put(jaw, group @ M((0, -0.12, 0.15)))]
    for side in (-1, 1):
        parts += eye(group, side * 0.24, 0.2, 0.3, 0.12)
    discard(body, head, jaw, leg)
    return parts


def spitter():
    body, foot = cr.spitter()
    parts = [put(body, M()), put(sphere(0.2), M((0, 2.2, 0.7)))]  # the glowing drop in its spout
    for i in range(6):
        a = i / 6 * math.tau
        parts.append(put(foot, M((math.sin(a) * 0.6, 0.35, math.cos(a) * 0.6), (0, a, 0)) @ M((0, -0.18, 0.1), (0.5, 0, 0))))
    for side in (-1, 1):  # eye stalks
        group = M((side * 0.4, 1.6, 0.65), (0.3, 0, side * -0.3))
        stalk = cylinder(0.05, 0.04, 0.4, 8)
        parts.append(put(stalk, group @ M((0, 0.2, 0))))
        discard(stalk)
        parts += eye(group, 0, 0.45, 0, 0.14)
    discard(body, foot)
    return parts


def ramhorn():
    body, head, leg = cr.ramhorn()
    parts = [put(body, M())]
    parts += [put(leg, M((side * 0.5, 0.62, along * 1.05), scale=0.62)) for side, along in QUAD]
    group = M((0, 0.9, 1.0))
    parts.append(put(head, group))
    for side in (-1, 1):
        parts += eye(group, side * 0.3, 0.15, 0.4, 0.1)
    discard(body, head, leg)
    return parts


def mound():
    (heap,) = cr.mound()
    gem = sphere(0.16, 4, 2)  # the glint, an octahedron as the game's
    parts = [put(heap, M()), put(gem, M((0.25, 0.55, 0.2)))]
    discard(heap, gem)
    return parts


def gravelmaw():
    body, head = cr.gravelmaw()
    belly = sphere(0.7)
    parts = [put(body, M()), put(head, M()), put(belly, M((0, 0.28, 0.15), scale=(0.85, 0.35, 1.25)))]
    for side in (-1, 1):
        parts.append(put(sphere(0.07), M((side * 0.24, 0.8, 1.38))))
    discard(body, head, belly)
    return parts


def bellwether():
    body, head, bell, leg = cr.bellwether()
    parts = [put(body, M()), put(head, M()), put(bell, M((0, 0.55, 1.35)))]
    parts += [put(leg, M((side * 0.55, 0.6, along * 0.95), scale=0.6)) for side, along in QUAD]
    for side in (-1, 1):
        parts.append(put(sphere(0.07), M((side * 0.24, 1.05, 1.4))))
    discard(body, head, bell, leg)
    return parts


QUAD_LEGS = [(-1, 0.55), (1, 0.55), (-1, -0.55), (1, -0.55)]


def legs(leg, spots, length, splayed=False):
    """A leg at each (x, z), as EnemyMeshes' Leg places it: hip at (x, length, z), scaled."""
    out = []
    for x, z in spots:
        turn = math.pi if splayed and x < 0 else 0
        out.append(put(leg, M((x, length, z), (0, turn, 0), length)))
    return out


def snuffer():
    body, leg = bs.snuffer_body(), bs.snuffer_leg()
    parts = [put(body, M())]
    parts += legs(leg, [(s * 0.62, a * 0.9) for s, a in QUAD_LEGS], 0.38)
    head = M((0, 0.58, 0.85))
    for side in (-1, 1):  # the feelers, built-in cones in the game
        for i in range(3):
            c = cylinder(0.07, 0.005, 0.5, 6)
            parts.append(put(c, head @ M((side * (0.62 + i * 0.07), 0.18 + i * 0.16, -0.12), (0, 0, -side * (1.1 - i * 0.3)))))
            discard(c)
    discard(body, leg)
    return parts


def winged(body, wing, eyes):
    parts = [put(body, M()), put(wing, M()), put(wing, M(scale=(-1, 1, 1)))]
    for x, y, z, size in eyes:
        parts += eye(M(), x, y, z, size)
    discard(body, wing)
    return parts


def moth():
    w = bs.wing("moth-wing", 1.45, 1.0, 0.25, *(bs.hex_rgb(c) for c in ("#cdb47e", "#8a6a3e", "#f0d890", "#efe0b8")), thickness=0.06)
    return winged(bs.moth_body(), w, [(-0.14, 0.12, 0.6, 0.12), (0.14, 0.12, 0.6, 0.12)])


def galewing():
    w = bs.wing("galewing-wing", 1.7, 1.15, 0.35, *(bs.hex_rgb(c) for c in ("#7a5a9a", "#4a3060", "#ffcf6a", "#c8b0e0")), eye_at=0.6, thickness=0.06)
    return winged(bs.galewing_body(), w, [(-0.12, 0.1, 0.62, 0.09), (0.12, 0.1, 0.62, 0.09)])


def grub():
    return [bs.grub_body()]


def shellback():
    shell, leg = bs.shellback_shell(), bs.shellback_leg()
    parts = [put(shell, M())]
    parts += legs(leg, [(s * 0.7, a) for a in (-0.5, 0, 0.5) for s in (-1, 1)], 0.45, splayed=True)
    for x in (-0.22, 0.22):
        parts += eye(M(), x, 0.45, 1.0, 0.11)
    discard(shell, leg)
    return parts


def slug():
    body, mouth = bs.slug_body(), bs.slug_mouth()
    parts = [put(body, M()), put(mouth, M((0, 0.25, 1.1)))]
    discard(body, mouth)
    return parts


def newt_parts():
    body, head, leg = bs.newt_body(), bs.newt_head(), bs.newt_leg()
    parts = [put(body, M()), put(head, M((0, 0.32, 1.1)))]
    parts += legs(leg, [(s * 0.55, a) for a in (-0.4, 0.4) for s in (-1, 1)], 0.3)
    for x in (-0.2, 0.2):
        parts += eye(M(), x, 0.5, 0.95, 0.1)
    discard(body, head, leg)
    return parts


def newt():
    return newt_parts()


def mirelord():
    crest = bs.mirelord_crest()
    parts = newt_parts() + [put(crest, M())]
    discard(crest)
    return parts


def hedgehog():
    body, leg = bs.hedgehog_body(), bs.hedgehog_leg()
    parts = [put(body, M())]
    parts += legs(leg, [(s * 0.5, a) for a in (-0.4, 0.4) for s in (-1, 1)], 0.3)
    for x in (-0.16, 0.16):
        parts += eye(M(), x, 0.6, 0.68, 0.08)
    discard(body, leg)
    return parts


def mimic():
    stalk, cap = bs.mimic_stalk(), bs.mimic_cap()
    parts = [put(stalk, M()), put(cap, M((0, 0.8, 0)))]
    discard(stalk, cap)
    return parts


def waspnest():
    return [bs.waspnest_body()]


def sparkwasp():
    body = bs.sparkwasp_body()
    parts = [put(body, M())]
    for side in (-1, 1):  # the see-through wings, as thin discs
        disc = sphere(1, 16, 6)
        parts.append(put(disc, M((side * 0.4, 0.2, -0.05), scale=(0.38, 0.04, 0.3))))
        discard(disc)
    discard(body)
    return parts


def lanternroot():
    return [bs.lanternroot_stump(), bs.lanternroot_lantern()]


def rootknot():
    knot = bs.rootknot_knot()
    core = sphere(1)
    parts = [put(knot, M()), put(core, M((0, 0.95, 0), scale=0.3))]
    discard(knot, core)
    return parts


def hollowwarden():
    body, face, leg = bs.hollowwarden_body(), bs.hollowwarden_face(), bs.hollowwarden_leg()
    parts = [put(body, M()), put(face, M((0, 2.45, 0)))]
    parts += legs(leg, [(-0.35, 0), (0.35, 0)], 0.9)
    heart = sphere(1)
    parts.append(put(heart, M((0, 1.55, 0.5), scale=0.2)))
    discard(body, face, leg, heart)
    return parts


def warden():
    """The Warden standing, as CaptainMesh.tsx poses the parts at rest (lantern held out)."""
    names = ["coat", "trim", "gear", "tail", "sleeve", "glove", "leg", "head", "hat", "hatband"]
    src = dict(zip(names, (wp.coat(), wp.trim(), wp.gear(), wp.tails(), wp.sleeve(), wp.glove(), wp.leg(), wp.head(), wp.hat(), wp.hatband())))
    hips = M((0, 0.42, 0))
    parts = [put(src["leg"], hips @ M((side * 0.15, 0, 0))) for side in (-1, 1)]
    parts += [put(src[n], hips) for n in ("coat", "trim", "gear")]
    parts.append(put(src["tail"], hips @ M((0, 0.12, -0.2), (0.15, 0, 0))))
    for i, side in enumerate((-1, 1)):
        arm = hips @ M((side * 0.36, 0.52, 0), (-0.5 if i == 1 else 0, 0, (1 if i == 0 else -1) * 0.12))
        parts += [put(src["sleeve"], arm), put(src["glove"], arm)]
        if i == 1:  # the lantern
            body = cylinder(0.07, 0.06, 0.14, 8)
            glow = sphere(0.08, 12, 8)
            parts += [put(body, arm @ M((0, -0.46, 0.06))), put(glow, arm @ M((0, -0.48, 0.06)))]
            discard(body, glow)
    pole = cylinder(0.03, 0.03, 0.5, 6)
    bulb = sphere(0.07, 10, 8)
    parts += [put(pole, hips @ M((0.16, 0.85, -0.36))), put(bulb, hips @ M((0.16, 1.12, -0.36)))]
    discard(pole, bulb)
    head = hips @ M((0, 0.92, 0))
    parts += [put(src["head"], head), put(src["hat"], head @ M((0, 0.19, 0))), put(src["hatband"], head @ M((0, 0.19, 0)))]
    neck = cylinder(0.12, 0.12, 0.2, 10)
    parts.append(put(neck, hips @ M((0, 0.72, 0))))
    discard(neck, *src.values())
    return parts


# --- Sproutlings, posed as WorkerInstances.tsx places them ---------------------------------

CROWNS = {  # kind: (crown builder, on the stalk or the head, height, scale)
    "emberling": (gp.ember, "stalk", 0.13, (1.35, 1.35 * 1.15, 1.35)),
    "dewling": (gp.dew, "stalk", 0.12, 1.2),
    "stoneling": (gp.stone, "head", 0.66, 1.05),
    "sparkling": (gp.spark, "stalk", 0.13, 1.45),
    "thornling": (gp.thorn, "stalk", 0.12, 1.3),
}


def sproutling_kind(kind):
    build, on, y, size = CROWNS[kind]
    body, eye_part, pupil, arm, leg, foot, stalk, leaf = (
        gp.body(), gp.eye(), gp.pupil(), gp.arm(), gp.leg(), gp.foot(), gp.stalk(), gp.leaf_part())
    crown = build()
    parts = [put(body, M())]
    for sign in (-1, 1):
        hip = M((sign * 0.1, 0.13, 0))
        parts += [put(leg, hip), put(foot, hip @ M((0, -0.12, 0.05)))]
        parts.append(put(arm, M((sign * 0.24, 0.36, 0.02), (0.2, 0, sign * 0.35))))
        at = M((sign * 0.09, 0.46, 0.22))
        parts += [put(eye_part, at), put(pupil, at @ M((0, 0, 0.055)))]
    stalk_at = M((0, 0.73, 0))
    parts.append(put(stalk, stalk_at))
    for sign in (-1, 1):
        parts.append(put(leaf, stalk_at @ M((sign * 0.012, 0.09, 0), (0, math.pi - 0.4 if sign < 0 else 0.4, 0.45))))
    parts.append(put(crown, (stalk_at if on == "stalk" else M()) @ M((0, y, 0), scale=size)))
    discard(body, eye_part, pupil, arm, leg, foot, stalk, leaf, crown)
    return parts


def emberling_hero():
    """The first, full Emberling (art/scripts/sproutling.py): with its basket and leaves."""
    return [sproutling.build()]


# --- props -------------------------------------------------------------------------------


def trowel():
    blade, handle = meadow_props.trowel()
    return [blade, handle]


def flat_gear():
    """The walls' gear is a unit cylinder the game squashes flat (6 across, 0.6 thick)."""
    gear = wall_parts.gear()
    gear.data.transform(Matrix.Diagonal((1, 1, 0.16, 1)))
    return gear


def ruin_wall():
    """A stretch of the ruins: five segments of masonry, stepped and broken, moss on some tops,
    a fallen stone at the foot, on a base slab so it stands."""
    heights = [0.9, 1.0, 0.6, 0.97, 1.03]
    parts = []
    for i, h in enumerate(heights):
        seg = wall_parts.masonry()
        seg.data.transform(Matrix.Diagonal((1.6, 1.4, 2.6 * h, 1)))
        seg.data.transform(Matrix.Translation(((i - 2) * 1.6, 0, 1.3 * h)))
        parts.append(seg)
        if i in (1, 3):
            m = wall_parts.moss()
            m.data.transform(Matrix.Diagonal((1.0, 1.5, 0.28, 1)))
            m.data.transform(Matrix.Translation(((i - 2) * 1.6, 0, 2.6 * h + 0.06)))
            parts.append(m)
    stone = wall_parts.rubble()
    stone.data.transform(Matrix.Diagonal((0.5, 0.35, 0.28, 1)))
    stone.data.transform(Matrix.Translation((0.6, -1.15, 0.14)))
    parts.append(stone)
    base = wall_parts.rubble()
    base.data.transform(Matrix.Diagonal((8.4, 3.0, 0.12, 1)))
    base.data.transform(Matrix.Translation((0, -0.4, -0.02)))
    parts.append(base)
    return parts


def pocket_watch():
    return [household_props.watch_case(), household_props.watch_face()]


def haul(*names):
    """One haul out of field_parts' set (they are all built at the same spot)."""
    objects = field_parts.hauls().objects()
    keep = [o for o in objects if o.name.removeprefix("haul-") in names]
    discard(*[o for o in objects if o not in keep])
    return keep


def field(build, *drop):
    """A field fixture without the parts named in `drop` (a glowing band, loose coals)."""
    objects = build().objects()
    gone = [o for o in objects if o.name.rsplit("-", 1)[-1] in drop]
    discard(*gone)
    return [o for o in objects if o not in gone]


def kiln():
    """The Kiln with the glowing band its legs meet (the game draws the band itself)."""
    band = relics.Relic("band", prefix="kiln-print")
    band.add("band", relics.cylinder(1.55, 1.2, 0.3, 32), relics.mat((0, 2.35, 0)))
    return field(field_parts.kiln) + band.objects()


def great_clock():
    """The Great Clock's case with its face put in: dial plate, dial, bezel, two hands, and the
    pendulum hanging in its window (parts placed as greatClock.ts places them)."""
    case = home_parts.clock_case().objects()
    parts = {o.name.removeprefix("clockpart-"): o for o in home_parts.clock_parts().objects()}
    m = relics.mat
    placed = [
        ("disc", m((0, 5.6, 1.12), scale=(1.5, 1.5, 1))),
        ("disc", m((0, 5.6, 1.15), scale=(1.25, 1.25, 1))),
        ("ring", m((0, 5.6, 1.2), scale=(1.6, 1.6, 1))),
        ("hand", m((0, 5.6, 1.19), (0, 0, 2.1), scale=(0.75, 0.75, 1))),
        ("hand", m((0, 5.6, 1.21), (0, 0, -0.4), scale=(1.1, 1.1, 1))),
        ("bar", m((0, 2.9, 1.12), (0, 0, math.pi / 2), scale=(1.9, 1, 1))),
        ("disc", m((0, 1.95, 1.14), scale=(0.32, 0.32, 1))),
    ]
    out = list(case)
    for shape, placement in placed:
        out.append(put(parts[shape], placement))
    discard(*parts.values())
    return out


def ship():
    return home_parts.ship().objects()


# name: (group, builder, longest side in millimetres)
def mushrooms():
    """The toadstool ring stands on a thin round of turf, so it prints as one piece."""
    import bmesh as bm_

    from common import mesh_object

    bm = bm_.new()
    bm_.ops.create_cone(bm, cap_ends=True, segments=24, radius1=0.5, radius2=0.48, depth=0.06)
    bm_.ops.translate(bm, verts=bm.verts, vec=(0.05, -0.1, 0.0))
    return [hub_decor.mushrooms(), mesh_object("turf", bm)]


MODELS = {
    "skitter": ("creatures", skitter, 60),
    "mossback": ("creatures", mossback, 60),
    "spitter": ("creatures", spitter, 50),
    "ramhorn": ("creatures", ramhorn, 65),
    "mound": ("creatures", mound, 50),
    "gravelmaw": ("creatures", gravelmaw, 75),
    "bellwether": ("creatures", bellwether, 60),
    "snuffer": ("creatures", snuffer, 65),
    "moth": ("creatures", moth, 75),
    "grub": ("creatures", grub, 50),
    "shellback": ("creatures", shellback, 60),
    "slug": ("creatures", slug, 60),
    "newt": ("creatures", newt, 70),
    "hedgehog": ("creatures", hedgehog, 50),
    "mimic": ("creatures", mimic, 40),
    "waspnest": ("creatures", waspnest, 55),
    "sparkwasp": ("creatures", sparkwasp, 45),
    "lanternroot": ("creatures", lanternroot, 60),
    "rootknot": ("creatures", rootknot, 45),
    "warden": ("sproutlings", warden, 60),
    "galewing": ("bosses", galewing, 90),
    "mirelord": ("bosses", mirelord, 90),
    "hollowwarden": ("bosses", hollowwarden, 90),
    "emberling-hero": ("sproutlings", emberling_hero, 45),
    **{kind: ("sproutlings", lambda kind=kind: sproutling_kind(kind), 45) for kind in CROWNS},
    "flowerpot": ("props", gp.potted_plant, 45),
    "watering-can": ("props", meadow_props.watering_can, 60),
    "trowel": ("props", trowel, 70),
    "glove": ("props", meadow_props.glove, 60),
    "croquet-hoop": ("props", meadow_props.croquet_hoop, 50),
    "button": ("props", meadow_props.button, 35),
    "teacup": ("props", household_props.teacup, 55),
    "acorn-cap": ("props", household_props.acorn_cap, 35),
    "conker": ("props", household_props.conker, 35),
    "spool": ("props", household_props.spool, 40),
    "pocket-watch": ("props", pocket_watch, 45),
    "thimble": ("props", household_props.thimble, 30),
    "coin": ("props", household_props.coin, 35),
    "candle": ("props", household_props.candle, 50),
    "book-stack": ("props", household_props.book_stack, 55),
    "plant-label": ("props", household_props.plant_label, 70),
    "lily-pad": ("props", household_props.lily_pad, 60),
    "gear": ("props", flat_gear, 45),
    **{f"relic-{shape}": ("relics", lambda shape=shape: relics.BUILDERS[shape]().objects(), 50) for shape in relics.SHAPES},
    "kiln": ("field", kiln, 80),
    "beacon": ("field", lambda: field(field_parts.beacon), 50),
    "telescope": ("field", lambda: field(field_parts.telescope), 90),
    "spark-coil": ("field", lambda: field(field_parts.coil), 60),
    "glowcap": ("field", lambda: haul("bloom-stem", "bloom-cap"), 40),
    "emberpod": ("field", lambda: haul("pod-seed", "pod-sepal"), 40),
    "sapdrop": ("field", lambda: haul("sap"), 35),
    "span-log": ("field", lambda: haul("log-bark", "log-end"), 60),
    "great-clock": ("home", great_clock, 100),
    "ship": ("home", ship, 100),
    "ruin-wall": ("scenery", ruin_wall, 90),
    "tree-round": ("scenery", hub_decor.tree_round, 75),
    "tree-pine": ("scenery", hub_decor.tree_pine, 75),
    "tree-fruit": ("scenery", hub_decor.tree_fruit, 65),
    "bush-berry": ("scenery", lambda: hub_decor.bush("bush-berry", True), 40),
    "mushrooms": ("scenery", mushrooms, 40),
    "lamp": ("scenery", hub_decor.lamp, 80),
    "log": ("scenery", hub_decor.log, 60),
    "rock": ("scenery", hub_decor.rock, 40),
}

# Voxels across the longest side: fine enough for feelers and fronds, coarse enough to fuse
# every overlapping piece. And the most triangles a file keeps (about 50 bytes each).
VOXELS = 260
MAX_TRIANGLES = 20000


def solid(objects, name, size_mm):
    """Joins, fuses, trims and sizes the objects into one printable mesh."""
    objects = objects if isinstance(objects, list) else [objects]
    obj = join(objects, name) if len(objects) > 1 else objects[0]
    obj.name = name
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    longest = max(obj.dimensions)
    obj.data.transform(Matrix.Scale(size_mm / longest, 4))  # millimetres
    voxel = size_mm / VOXELS
    # Inflate a hair first, so the thinnest parts (a bolt, a frond) are a few voxels thick and
    # come through the remesh whole instead of in crumbs.
    obj.data.update()
    for v in obj.data.vertices:
        v.co += v.normal * voxel * 0.8
    remesh = obj.modifiers.new("fuse", "REMESH")
    remesh.mode = "VOXEL"
    remesh.voxel_size = voxel
    remesh.adaptivity = 0
    bpy.ops.object.modifier_apply(modifier="fuse")
    # Crumbs that still came loose would print as debris: keep only the big pieces.
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    islands, seen = [], set()
    for start in bm.verts:
        if start.index in seen:
            continue
        stack, island = [start], []
        seen.add(start.index)
        while stack:
            v = stack.pop()
            island.append(v)
            for e in v.link_edges:
                o = e.other_vert(v)
                if o.index not in seen:
                    seen.add(o.index)
                    stack.append(o)
        islands.append(island)
    biggest = max(len(i) for i in islands)
    crumbs = [v for i in islands if len(i) < biggest * 0.02 for v in i]
    if crumbs:
        bmesh.ops.delete(bm, geom=crumbs, context="VERTS")
        print(f"  {name}: dropped {sum(1 for i in islands if len(i) < biggest * 0.02)} loose crumbs")
    bm.to_mesh(obj.data)
    bm.free()
    count = len(obj.data.polygons) * 2  # the remesh makes quads
    if count > MAX_TRIANGLES:
        trim = obj.modifiers.new("trim", "DECIMATE")
        trim.ratio = MAX_TRIANGLES / count
        bpy.ops.object.modifier_apply(modifier="trim")
    # A flat thing (a label, a coin) lies on its broadest face: printed on edge it would snap. A
    # pole (a lamp post), thin both ways across, stays standing.
    d = obj.dimensions
    if d.y < 0.15 * max(d) and d.y < d.z and d.y < 0.5 * d.x:
        obj.data.transform(Matrix.Rotation(math.pi / 2, 4, "X"))
    elif d.x < 0.15 * max(d) and d.x < d.z and d.x < 0.5 * d.y:
        obj.data.transform(Matrix.Rotation(math.pi / 2, 4, "Y"))
    # On the build plate: lowest point at z = 0, centred on x and y.
    lo = Vector(map(min, zip(*(v.co for v in obj.data.vertices))))
    hi = Vector(map(max, zip(*(v.co for v in obj.data.vertices))))
    obj.data.transform(Matrix.Translation((-(lo.x + hi.x) / 2, -(lo.y + hi.y) / 2, -lo.z)))
    return obj


def main():
    only = sys.argv[1:] if __name__ == "__main__" else []
    for name, (group, build, size_mm) in MODELS.items():
        if only and not any(o in name for o in only):
            continue
        bpy.ops.wm.read_factory_settings(use_empty=True)
        obj = solid(build(), name, size_mm)
        for o in bpy.context.view_layer.objects:
            o.select_set(o is obj)
        os.makedirs(os.path.join(OUT, group), exist_ok=True)
        path = os.path.join(OUT, group, name + ".stl")
        bpy.ops.wm.stl_export(filepath=path, export_selected_objects=True, ascii_format=False, apply_modifiers=True)
        d = obj.dimensions
        print(f"{group}/{name}.stl  {d.x:.0f} x {d.y:.0f} x {d.z:.0f} mm  {len(obj.data.polygons)} faces  {os.path.getsize(path) // 1024} KB")


if __name__ == "__main__":
    main()
