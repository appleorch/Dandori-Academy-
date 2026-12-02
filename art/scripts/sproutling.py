"""The Emberling: a rigged, animated Sproutling built entirely from code.

Proportions follow src/game/rendering/WorkerInstances.tsx (BODY_PROFILE, eye placement, basket,
stalk and crown) and colours follow src/game/rendering/palette.ts (default palette, ember).

    python art/scripts/sproutling.py  ->  art/export/emberling.glb

Clips: Idle, Walk, Run, Carry, Thrown (30 fps, looping).
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy  # noqa: E402  (bpy first: it makes bmesh importable)
import bmesh  # noqa: E402
from mathutils import Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402

from common import (  # noqa: E402
    EXPORT,
    apply_modifiers,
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
    subdivide,
    transform,
    tube,
    uv_sphere,
    white,
)

BASE = 0.10  # the body sits on short legs
BODY = [  # (radius, height): a soft pear, after BODY_PROFILE but rounder
    (0.0, 0.0),
    (0.15, 0.005),
    (0.24, 0.045),
    (0.285, 0.13),
    (0.295, 0.24),
    (0.275, 0.36),
    (0.225, 0.48),
    (0.155, 0.585),
    (0.085, 0.65),
    (0.035, 0.674),
    (0.0, 0.68),
]
TOP = BASE + BODY[-1][1]

RED = hex_rgb("#e8432d")
RED_TOP = hex_rgb("#ff7a4e")
RED_LOW = hex_rgb("#a92a1a")
BELLY = hex_rgb("#ff9a72")
BLUSH = hex_rgb("#ff6f7d")


def build():
    mats = {
        "skin": material("Skin", rough=0.55, vcol=True),
        "eye": material("EyeWhite", "#fff8ec", rough=0.25),
        "ink": material("Pupil", "#2a1d14", rough=0.15),
        "shine": material("Shine", "#ffffff", rough=0.2, emit="#ffffff", emit_strength=1.5),
        "leaf": material("Leaf", rough=0.5, vcol=True),
        "flame": material("Flame", rough=0.4, vcol=True, emit="#ff4a0a", emit_strength=0.6),
        "wicker": material("Wicker", rough=0.8, vcol=True),
        "foot": material("Foot", "#8c2416", rough=0.6),
    }
    parts = []

    # Body ---------------------------------------------------------------------------------
    body = mesh_object("Body", lathe([(r, z + BASE) for r, z in BODY], 40), mats["skin"])
    for v in body.data.vertices:  # a little belly forward, a little flatter front to back
        front = max(0.0, -v.co.y) / 0.3
        mid = math.exp(-(((v.co.z - BASE - 0.22) / 0.16) ** 2))
        v.co.y -= 0.025 * front * mid
        v.co.y *= 0.94
    subdivide(body, 1)
    bvh = BVHTree.FromObject(body, bpy.context.evaluated_depsgraph_get())

    def surface(x, z):
        hit, normal, _, _ = bvh.ray_cast(Vector((x, -2, z)), Vector((0, 1, 0)))
        return hit, normal

    cheeks = [surface(s * 0.165, BASE + 0.27) for s in (-1, 1)]

    def skin(p, n):
        h = (p.z - BASE) / (TOP - BASE)
        c = mix(RED_LOW, RED, min(1, h * 2.2))
        c = mix(c, RED_TOP, max(0, h - 0.55) / 0.45 * 0.8)
        front = max(0.0, -n.y)
        belly = math.exp(-(((h - 0.28) / 0.2) ** 2)) * front**2 * 0.45
        c = mix(c, BELLY, belly)
        for hit, _ in cheeks:
            d = (p - hit).length
            c = mix(c, BLUSH, max(0.0, 1 - d / 0.055) ** 1.5 * 0.85)
        c = mix(c, RED_LOW, max(0, fbm(p, 18) * 0.12))  # faint mottling
        return c

    paint(body, skin)
    body.vertex_groups.new(name="body").add(range(len(body.data.vertices)), 1, "REPLACE")
    parts.append(body)

    # Face ---------------------------------------------------------------------------------
    eyes = []
    for s in (-1, 1):
        hit, n = surface(s * 0.098, BASE + 0.36)
        q = Vector((0, -1, 0)).rotation_difference(n)
        white_bm = uv_sphere((0, 0, 0), (0.064, 0.024, 0.084), 16, 10)
        bmesh.ops.rotate(white_bm, verts=white_bm.verts, matrix=q.to_matrix())
        transform(white_bm, loc=hit - n * 0.006)
        eyes.append(mesh_object("EyeWhite", white_bm, mats["eye"]))
        pupil = uv_sphere((0, 0, 0), (0.044, 0.014, 0.06), 14, 8)
        bmesh.ops.rotate(pupil, verts=pupil.verts, matrix=q.to_matrix())
        transform(pupil, loc=hit + n * 0.01 + Vector((-s * 0.006, 0, -0.004)))
        eyes.append(mesh_object("Pupil", pupil, mats["ink"]))
        for off, r in (((s * 0.012, 0.024), 0.015), ((-s * 0.012, -0.022), 0.007)):
            shine = uv_sphere((0, 0, 0), (r, r * 0.5, r), 8, 5)
            bmesh.ops.rotate(shine, verts=shine.verts, matrix=q.to_matrix())
            transform(shine, loc=hit + n * 0.02 + Vector((off[0] - s * 0.006, 0, off[1])))
            eyes.append(mesh_object("Shine", shine, mats["shine"]))
    for e in eyes:
        white(e)
        e.vertex_groups.new(name="eyes").add(range(len(e.data.vertices)), 1, "REPLACE")
    parts += eyes

    smile = []
    for i in range(7):
        x = (i / 6 - 0.5) * 0.075
        hit, n = surface(x, BASE + 0.255 + 9 * x * x)
        smile.append(hit + n * 0.003)
    mouth = mesh_object("Mouth", tube(smile, 0.0075, lambda t: 0.55 + 0.45 * math.sin(math.pi * t), 8, steps=3), mats["ink"])
    white(mouth)
    mouth.vertex_groups.new(name="body").add(range(len(mouth.data.vertices)), 1, "REPLACE")
    parts.append(mouth)

    # Arms and legs ------------------------------------------------------------------------
    for s, side in ((1, "L"), (-1, "R")):
        arm = tube(
            [(s * 0.25, -0.01, BASE + 0.36), (s * 0.33, -0.02, BASE + 0.29), (s * 0.36, -0.035, BASE + 0.2)],
            0.037,
            lambda t: 1 - 0.2 * t,
            12,
        )
        hand = uv_sphere((s * 0.362, -0.04, BASE + 0.18), (0.05, 0.047, 0.05), 12, 8)
        objs = [mesh_object("Arm", arm, mats["skin"]), mesh_object("Hand", hand, mats["skin"])]
        for o in objs:
            paint(o, lambda p, n: mix(RED, RED_LOW, 0.25))
            o.vertex_groups.new(name="arm." + side).add(range(len(o.data.vertices)), 1, "REPLACE")
        parts += objs

        leg = tube([(s * 0.1, 0.0, BASE + 0.08), (s * 0.1, -0.005, 0.05)], 0.042, None, 12)
        foot = uv_sphere((s * 0.1, -0.03, 0.036), (0.06, 0.085, 0.04), 12, 8)
        objs = [mesh_object("Leg", leg, mats["foot"]), mesh_object("Foot", foot, mats["foot"])]
        for o in objs:
            white(o)
            o.vertex_groups.new(name="leg." + side).add(range(len(o.data.vertices)), 1, "REPLACE")
        parts += objs

    # Stalk, leaves and the flame crown ----------------------------------------------------
    stalk_pts = [(0, 0.0, TOP - 0.04), (0, 0.012, TOP + 0.05), (0, 0.035, TOP + 0.13), (0, 0.065, TOP + 0.19)]
    stalk = mesh_object("Stalk", tube(stalk_pts, 0.017, lambda t: 1 - 0.35 * t, 10), mats["leaf"])
    s1 = stalk.vertex_groups.new(name="stalk1")
    s2 = stalk.vertex_groups.new(name="stalk2")
    for v in stalk.data.vertices:
        t = min(1, max(0, (v.co.z - (TOP + 0.04)) / 0.08))
        s1.add([v.index], 1 - t, "REPLACE")
        s2.add([v.index], t, "REPLACE")
    green = hex_rgb("#4f9a34")
    paint(stalk, lambda p, n: mix(hex_rgb("#3c7a26"), green, min(1, (p.z - TOP) / 0.15)))
    parts.append(stalk)

    for i in range(5):  # a little green collar where the stalk meets the head
        bm = leaf(0.07, 0.03, fold=0.3, curl=-0.35, segments=4)
        transform(bm, rot=(0, 0.35, i / 5 * math.tau + 0.3), loc=(0, 0.0, TOP - 0.012))
        sep = mesh_object("Sepal", bm, mats["leaf"])
        paint(sep, lambda p, n: hex_rgb("#4c9430"))
        sep.vertex_groups.new(name="body").add(range(len(sep.data.vertices)), 1, "REPLACE")
        parts.append(sep)

    for s in (1, -1):
        bm = leaf(0.14, 0.055, fold=0.35, curl=0.3, segments=7)
        transform(bm, rot=(0, -0.55, 0 if s > 0 else math.pi), loc=(0, 0.04, TOP + 0.13))
        lf = mesh_object("Leaf", bm, mats["leaf"])

        def leaf_col(p, n, s=s):
            reach = abs(p.x) / 0.14
            vein = math.exp(-((p.y - 0.04) / 0.006) ** 2)
            return mix(mix(hex_rgb("#3f8a2a"), hex_rgb("#8fd05a"), reach), hex_rgb("#c6ef8a"), vein * 0.5)

        paint(lf, leaf_col)
        lf.vertex_groups.new(name="stalk2").add(range(len(lf.data.vertices)), 1, "REPLACE")
        parts.append(lf)

    tip = Vector(stalk_pts[-1])
    flames = []
    for size, offset, lean, twist in (
        (0.072, (0, 0, 0.03), (0, 0.25), 0.9),
        (0.046, (0.05, 0.0, 0.0), (0.55, 0.15), -0.6),
        (0.046, (-0.05, 0.01, 0.0), (-0.55, 0.15), 0.6),
    ):
        bm = uv_sphere((0, 0, 0), (1, 1, 1), 14, 10)
        for v in bm.verts:
            x, y, z = v.co
            if z > 0:
                k = (1 - z**1.4) ** 1.2
                x, y, z = x * k, y * k, z * 2.4
            a = twist * max(0, z)
            x, y = x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a)
            x += lean[0] * max(0, z) ** 2 * 0.5
            y += lean[1] * max(0, z) ** 2 * 0.5
            v.co = Vector((x, y, z)) * size
        transform(bm, loc=tip + Vector(offset))
        f = mesh_object("Flame", bm, mats["flame"])
        paint(
            f,
            lambda p, n: mix(
                hex_rgb("#d8260a"), hex_rgb("#ffc21a"), min(1, max(0, (p.z - tip.z + 0.02) / 0.16)) ** 0.8
            ),
        )
        f.vertex_groups.new(name="stalk2").add(range(len(f.data.vertices)), 1, "REPLACE")
        flames.append(f)
    parts += flames

    # Basket on the back -------------------------------------------------------------------
    prof = []
    raw = [(0, 0), (0.1, 0), (0.13, 0.04), (0.15, 0.2), (0.155, 0.22)]
    for (r0, z0), (r1, z1) in zip(raw, raw[1:]):
        steps = 1 if r0 == 0 else 5
        for k in range(steps):
            t = k / steps
            prof.append((r0 + (r1 - r0) * t, z0 + (z1 - z0) * t))
    prof.append(raw[-1])
    bm = lathe(prof, 48)
    for v in bm.verts:
        r = math.hypot(v.co.x, v.co.y)
        if r < 0.11:
            continue
        a = math.atan2(v.co.y, v.co.x)
        k = 1 + 0.045 * math.sin(16 * a) * math.sin(v.co.z * math.pi / 0.033)
        v.co.x *= k
        v.co.y *= k
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.012)
    rim = tube(
        [(0.158 * math.cos(a), 0.158 * math.sin(a), 0.222) for a in [i / 24 * math.tau for i in range(25)]],
        0.014,
        None,
        8,
        cap=False,
        steps=1,
    )
    basket = []
    for name, b in (("Basket", bm), ("Rim", rim)):
        transform(b, scale=0.85, rot=(-0.3, 0, 0), loc=(0, 0.22, BASE + 0.16))
        basket.append(mesh_object(name, b, mats["wicker"]))

    def wicker(p, n):
        w = 0.5 + 0.5 * math.sin(p.x * 120) * math.sin(p.z * 95)
        return mix(hex_rgb("#8a5a2c"), hex_rgb("#d6a466"), 0.35 + 0.65 * w)

    paint(basket[0], wicker)
    paint(basket[1], lambda p, n: hex_rgb("#9a6634"))
    for b in basket:
        b.vertex_groups.new(name="body").add(range(len(b.data.vertices)), 1, "REPLACE")
    parts += basket

    return join(parts, "Emberling")


BONES = {  # name: (head, tail, parent)
    "root": ((0, 0, 0), (0, 0, 0.08), None),
    "body": ((0, 0, BASE + 0.02), (0, 0, BASE + 0.4), "root"),
    "eyes": ((0, -0.2, BASE + 0.36), (0, -0.3, BASE + 0.36), "body"),
    "stalk1": ((0, 0, TOP - 0.03), (0, 0.015, TOP + 0.07), "body"),
    "stalk2": ((0, 0.015, TOP + 0.07), (0, 0.065, TOP + 0.19), "stalk1"),
    "arm.L": ((0.25, -0.01, BASE + 0.36), (0.36, -0.035, BASE + 0.2), "body"),
    "arm.R": ((-0.25, -0.01, BASE + 0.36), (-0.36, -0.035, BASE + 0.2), "body"),
    "leg.L": ((0.1, 0, BASE + 0.08), (0.1, 0, 0.02), "root"),
    "leg.R": ((-0.1, 0, BASE + 0.08), (-0.1, 0, 0.02), "root"),
}


def rig(mesh):
    arm_data = bpy.data.armatures.new("Rig")
    rig_obj = bpy.data.objects.new("Rig", arm_data)
    bpy.context.scene.collection.objects.link(rig_obj)
    bpy.context.view_layer.objects.active = rig_obj
    bpy.ops.object.mode_set(mode="EDIT")
    for name, (head, tail, parent) in BONES.items():
        b = arm_data.edit_bones.new(name)
        b.head, b.tail = head, tail
        b.roll = 0
        if parent:
            b.parent = arm_data.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    mesh.parent = rig_obj
    mod = mesh.modifiers.new("Armature", "ARMATURE")
    mod.object = rig_obj
    for pb in rig_obj.pose.bones:
        pb.rotation_mode = "XYZ"
    return rig_obj


def tri(t, a, b):
    """0 outside [a, b], rising to 1 at the middle and back."""
    if t < a or t > b:
        return 0.0
    return 1 - abs((t - a) / (b - a) * 2 - 1)


def walk_pose(p, legs, arms, bob, lean, flutter):
    s = math.sin(p)
    return {
        "leg.L": {"rot": (legs * s, 0, 0)},
        "leg.R": {"rot": (-legs * s, 0, 0)},
        "arm.L": {"rot": (arms * s, 0, -0.12)},
        "arm.R": {"rot": (-arms * s, 0, 0.12)},
        "body": {
            "loc": (0, bob * (1 - abs(s)), 0),
            "rot": (lean, 0, 0.07 * s),
            "scale": (1 + 0.015 * math.cos(2 * p), 1 - 0.035 * math.cos(2 * p), 1 + 0.015 * math.cos(2 * p)),
        },
        "stalk1": {"rot": (-lean * 1.3 - flutter * 0.6 * math.sin(2 * p - 0.8), 0, -0.1 * s)},
        "stalk2": {"rot": (-lean * 0.8 - flutter * math.sin(2 * p - 1.7), 0, -0.14 * math.sin(p - 0.9))},
    }


CLIPS = {
    "Idle": (
        60,
        lambda t: {
            "body": {
                "scale": (1 - 0.012 * math.sin(t * math.tau), 1 + 0.028 * math.sin(t * math.tau), 1 - 0.012 * math.sin(t * math.tau)),
                "rot": (0, 0, 0.025 * math.sin(t * math.tau)),
            },
            "stalk1": {"rot": (0.05 * math.sin(t * math.tau - 1), 0, 0.07 * math.sin(t * math.tau))},
            "stalk2": {"rot": (0.07 * math.sin(t * math.tau - 2), 0, 0.1 * math.sin(t * math.tau - 0.8))},
            "arm.L": {"rot": (0.06 * math.sin(t * math.tau), 0, -0.05)},
            "arm.R": {"rot": (0.06 * math.sin(t * math.tau + 0.5), 0, 0.05)},
            "eyes": {"scale": (1, 1, 1 - 0.92 * tri(t, 0.6, 0.68))},
        },
    ),
    "Walk": (24, lambda t: walk_pose(t * math.tau, 0.65, 0.55, 0.022, 0.08, 0.12)),
    "Run": (16, lambda t: walk_pose(t * math.tau, 1.0, 0.95, 0.04, 0.24, 0.22)),
    "Carry": (
        24,
        lambda t: {
            **walk_pose(t * math.tau, 0.45, 0, 0.012, -0.04, 0.08),
            "arm.L": {"rot": (-0.25, 0, -2.25 + 0.06 * math.sin(t * math.tau))},
            "arm.R": {"rot": (-0.25, 0, 2.25 + 0.06 * math.sin(t * math.tau))},
            "eyes": {"scale": (1, 1, 0.72)},
        },
    ),
    "Thrown": (
        12,
        lambda t: {
            "leg.L": {"rot": (-0.8, 0, 0.2)},
            "leg.R": {"rot": (-0.8, 0, -0.2)},
            "arm.L": {"rot": (-0.3, 0, -1.9 - 0.2 * math.sin(t * math.tau * 2))},
            "arm.R": {"rot": (-0.3, 0, 1.9 + 0.2 * math.sin(t * math.tau * 2))},
            "body": {"scale": (0.95, 1.08, 0.95)},
            "stalk1": {"rot": (0.45 + 0.1 * math.sin(t * math.tau * 2), 0, 0)},
            "stalk2": {"rot": (0.5 + 0.25 * math.sin(t * math.tau * 2 - 1), 0, 0.1 * math.sin(t * math.tau))},
            "eyes": {"scale": (1.1, 1, 0.45)},
        },
    ),
}


def animate(rig_obj):
    rig_obj.animation_data_create()
    for name, (frames, fn) in CLIPS.items():
        action = bpy.data.actions.new(name)
        rig_obj.animation_data.action = action
        for f in range(frames + 1):
            pose = fn((f % frames) / frames)
            for pb in rig_obj.pose.bones:
                key = pose.get(pb.name, {})
                pb.location = key.get("loc", (0, 0, 0))
                pb.rotation_euler = key.get("rot", (0, 0, 0))
                pb.scale = key.get("scale", (1, 1, 1))
                for path in ("location", "rotation_euler", "scale"):
                    pb.keyframe_insert(path, frame=f + 1)
        track = rig_obj.animation_data.nla_tracks.new()
        track.name = name
        track.strips.new(name, 1, action)
        rig_obj.animation_data.action = None


def main():
    from common import reset

    reset()
    mesh = build()
    rig_obj = rig(mesh)
    animate(rig_obj)
    bpy.context.scene.render.fps = 30
    if "--no-export" not in sys.argv:
        export(os.path.join(EXPORT, "emberling.glb"), animations=True)
    return rig_obj


if __name__ == "__main__":
    main()
