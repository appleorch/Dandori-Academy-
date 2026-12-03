"""Game-ready models: the Sproutling as parts for the instanced crowd, and garden pots for the kit.

    python art/scripts/game_parts.py
      -> src/assets/models/sproutling-parts.glb
      -> src/assets/models/garden-props.glb

The Sproutling is drawn by src/game/rendering/WorkerInstances.tsx as one instanced mesh per part,
placed every frame from the simulation. So each part here is its own mesh, built in the local
frame that file places it in (in game terms: +Y up, facing +Z), and coloured with *shading only*
(near white) because the game tints each instance with its kind's colour and state:

    body    origin at the feet; eyes sit at (+-0.09, 0.46, 0.22) on its surface; mouth painted on
    eye     centred, blinks by scaling Y
    pupil   placed 0.055 in front of the eye's centre, so built 0.03 back; with its highlights
    arm     hangs from the shoulder pivot (origin) down -Y, hand at the end
    leg     centred on the hip; foot centred on the ankle
    stalk   centred (the game puts its middle 0.7 up the body); the crown sits at y = 0.13
    leaf    base at the origin, pointing +X (the game turns the left one round)
    ember   the Emberling's flame crown, base at y = 0
    dew, stone, spark, thorn   the other kinds' crowns, outlines and sizes as sproutCrowns.ts

The kit's `pot` shape is a unit pot (base at 0, rim at 1, rim radius 0.5), also shading only,
tinted by each piece's clay colour; `flowerpot` is the whole potted plant prop at scale 1 in full
colour (6 across), with soil, pebbles and a seedling. The meadow props (art/scripts/meadow_props.py)
are in full colour at scale 1 in kit.ts's prop frames: watering-can, trowel-blade, trowel-handle
(two parts, so each can take its own finish), glove, croquet-hoop, button. The walls' unit parts
(brick, plank, clump, bark, book, slate, gear) are in art/scripts/wall_parts.py, and the household
props (teacup, conker, pocket watch...) in art/scripts/household_props.py.
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy  # noqa: E402  (bpy first: it makes bmesh importable)
from mathutils import Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402

import flowerpot as fp  # noqa: E402
import household_props  # noqa: E402
import meadow_props  # noqa: E402
import wall_parts  # noqa: E402
from common import (  # noqa: E402
    ROOT,
    fbm,
    join,
    lathe,
    leaf,
    material,
    mesh_object,
    mix,
    paint,
    reset,
    subdivide,
    tube,
    uv_sphere,
)

OUT = os.path.join(ROOT, "src", "assets", "models")
BASE = 0.06  # the body's underside: the feet show below it
BODY = [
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


def G(x, y, z):
    """Game coordinates (+Y up, facing +Z) to Blender's (+Z up, facing -Y)."""
    return Vector((x, -z, y))


def shade(v):
    return (v, v, v)


def body():
    obj = mesh_object("body", lathe([(r, z + BASE) for r, z in BODY], 24))
    for v in obj.data.vertices:  # a little belly forward, a little flatter front to back
        front = max(0.0, -v.co.y) / 0.3
        mid = math.exp(-(((v.co.z - BASE - 0.22) / 0.16) ** 2))
        v.co.y -= 0.025 * front * mid
        v.co.y *= 0.94
    subdivide(obj, 1)
    # A crowd of up to 100, each drawn twice (shadows): keep the body near a thousand triangles.
    budget = obj.modifiers.new("Budget", "DECIMATE")
    budget.ratio = 0.5
    from common import apply_modifiers

    apply_modifiers(obj)
    for poly in obj.data.polygons:
        poly.use_smooth = True
    bvh = BVHTree.FromObject(obj, bpy.context.evaluated_depsgraph_get())

    def surface(x, y):
        hit, normal, _, _ = bvh.ray_cast(G(x, y, 2), Vector((0, 1, 0)))
        return hit, normal

    cheeks = [surface(s * 0.165, 0.36)[0] for s in (-1, 1)]
    top = BASE + BODY[-1][1]

    def skin(p, n):
        h = (p.z - BASE) / (top - BASE)
        c = 0.64 + 0.3 * min(1.0, h * 2.0) + 0.06 * max(0.0, h - 0.6) / 0.4
        c = shade(c)
        front = max(0.0, -n.y)
        c = mix(c, (1.0, 0.97, 0.92), math.exp(-(((h - 0.3) / 0.2) ** 2)) * front**2 * 0.5)
        for hit in cheeks:
            d = (p - hit).length
            c = mix(c, (1.0, 0.6, 0.66), max(0.0, 1 - d / 0.06) ** 1.4 * 0.75)
        return mix(c, shade(0.7), max(0.0, fbm(p, 18) * 0.12))

    paint(obj, skin)

    smile = []
    for i in range(7):
        x = (i / 6 - 0.5) * 0.08
        hit, n = surface(x, 0.335 + 8 * x * x)
        smile.append(hit + n * 0.003)
    mouth = mesh_object(
        "mouth", tube(smile, 0.0085, lambda t: 0.55 + 0.45 * math.sin(math.pi * t), 6, steps=3)
    )
    paint(mouth, lambda p, n: (0.03, 0.02, 0.015))
    return join([obj, mouth], "body")


def eye():
    obj = mesh_object("eye", uv_sphere((0, 0, 0), (0.062, 0.03, 0.082), 12, 8))
    paint(obj, lambda p, n: shade(1.0))
    return obj


def pupil():
    parts = [mesh_object("pupil", uv_sphere(G(0, -0.004, -0.03), (0.044, 0.014, 0.058), 10, 6))]
    paint(parts[0], lambda p, n: (0.022, 0.012, 0.008))
    for (x, y), r in (((0.014, 0.02), 0.015), ((-0.012, -0.022), 0.007)):
        shine = mesh_object("shine", uv_sphere(G(x, y, -0.014), (r, r * 0.5, r), 6, 4))
        paint(shine, lambda p, n: shade(1.0))
        parts.append(shine)
    return join(parts, "pupil")


def arm():
    parts = [
        mesh_object("arm", tube([G(0, 0.02, 0), G(0, -0.1, 0.005), G(0, -0.19, 0.0)], 0.037, lambda t: 1 - 0.18 * t, 8, steps=3)),
        mesh_object("hand", uv_sphere(G(0, -0.205, 0.005), (0.05, 0.047, 0.05), 10, 6)),
    ]
    for o in parts:
        paint(o, lambda p, n: shade(0.9))
    return join(parts, "arm")


def leg():
    obj = mesh_object("leg", tube([G(0, 0.07, 0), G(0, -0.07, 0.005)], 0.042, None, 10, steps=2))
    paint(obj, lambda p, n: shade(1.0))
    return obj


def foot():
    obj = mesh_object("foot", uv_sphere(G(0, 0, 0.02), (0.062, 0.042, 0.088), 10, 6))
    paint(obj, lambda p, n: shade(1.0))
    return obj


def stalk():
    obj = mesh_object(
        "stalk",
        tube([G(0, -0.17, 0.0), G(0, -0.04, -0.012), G(0, 0.06, -0.006), G(0, 0.135, 0.0)], 0.022, lambda t: 1 - 0.35 * t, 8, steps=3),
    )
    paint(obj, lambda p, n: mix((0.24, 0.48, 0.15), (0.36, 0.66, 0.22), min(1, (p.z + 0.17) / 0.3)))
    return obj


def leaf_part():
    bm = leaf(0.16, 0.062, fold=0.35, curl=0.28, segments=7)
    obj = mesh_object("leaf", bm)

    def col(p, n):
        reach = abs(p.x) / 0.16
        vein = math.exp(-((p.y / 0.006) ** 2))
        return mix(mix((0.25, 0.54, 0.16), (0.56, 0.82, 0.35), reach), (0.78, 0.94, 0.54), vein * 0.5)

    paint(obj, col)
    return obj


def ember():
    parts = []
    for size, offset, lean, twist in (
        (0.1, (0, 0.03, 0), (0, -0.25), 0.9),
        (0.064, (0.065, 0.0, 0.0), (0.55, -0.15), -0.6),
        (0.064, (-0.065, 0.0, -0.01), (-0.55, -0.15), 0.6),
    ):
        bm = uv_sphere((0, 0, 0), (1, 1, 1), 10, 8)
        for v in bm.verts:
            x, y, z = v.co
            if z > 0:
                k = (1 - z**1.4) ** 1.2
                x, y, z = x * k, y * k, z * 2.4
            a = twist * max(0, z)
            x, y = x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a)
            x += lean[0] * max(0, z) ** 2 * 0.5
            y -= lean[1] * max(0, z) ** 2 * 0.5
            v.co = Vector((x, y, z + 1.0)) * size + G(*offset)
        parts.append(mesh_object("ember", bm))
    for o in parts:
        paint(o, lambda p, n: mix((0.9, 0.3, 0.1), (1.0, 0.85, 0.5), min(1, max(0, (p.z - 0.02) / 0.26)) ** 1.2))  # orange, warming to gold
    return join(parts, "ember")


# ---- The other four crowns: same outlines and footprints as src/game/rendering/sproutCrowns.ts
# (base at y = 0), so each kind still reads by silhouette alone. Shading only: the game tints each
# by its kind's crown colour and glow.


def dew():
    # A plump droplet with a little lean at the tip, a highlight and a glint.
    profile = [(0, 0), (0.05, 0.004), (0.085, 0.022), (0.108, 0.055), (0.114, 0.095), (0.104, 0.135),
               (0.08, 0.175), (0.052, 0.212), (0.026, 0.245), (0.009, 0.27), (0, 0.285)]
    obj = mesh_object("dew", lathe(profile, 16))
    for v in obj.data.vertices:
        v.co.x += 0.012 * max(0.0, v.co.z - 0.15) / 0.13
    glint = Vector((-0.06, -0.07, 0.15))

    def col(p, n):
        # dark enough that the game's glow (up to 1.9x) does not burn the shape out to white
        c = 0.42 + 0.26 * max(0.0, n.z) + 0.12 * min(1, p.z / 0.28)
        c += 0.5 * max(0.0, 1 - (p - glint).length / 0.035)
        return shade(min(1.0, c))

    paint(obj, col)
    return obj


def stone():
    # A chunky square cap with bevelled, chipped edges, a button on top and a tassel.
    import bmesh

    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co = Vector((v.co.x * 0.34, v.co.y * 0.34, (v.co.z + 0.5) * 0.06))
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=0.016, segments=3, profile=0.5, affect="EDGES")
    for v in bm.verts:  # a little uneven on top, like cut stone
        if v.co.z > 0.05:
            v.co.z += 0.004 * fbm(v.co, 22)
    cap = mesh_object("stone", bm)
    button = mesh_object("cap-button", uv_sphere((0, 0, 0.064), (0.03, 0.03, 0.016), 10, 6))
    tassel = mesh_object(
        "tassel",
        tube([(0, 0, 0.07), (0.1, -0.1, 0.07), (0.16, -0.16, 0.05), (0.17, -0.17, -0.02)], 0.009, None, 6, steps=3),
    )
    end = mesh_object("end", lathe([(0, -0.07), (0.022, -0.06), (0.014, -0.02), (0, -0.015)], 8))
    end.location = (0.17, -0.17, 0)
    obj = join([cap, button, tassel, end], "stone")

    def col(p, n):
        c = 0.7 + 0.2 * max(0.0, n.z) + 0.12 * fbm(p, 30)
        if p.z > 0.04 and n.z > 0.5:
            c += 0.06 * (fbm(p, 60) > 0.3)  # speckles
        return shade(min(1.0, c))

    paint(obj, col)
    return obj


def spark():
    # The crossed zig-zag bolt, thickened with rounded edges, brightest at its tip.
    import bmesh

    points = [(-0.035, 0), (0.05, 0.13), (0.0, 0.13), (0.07, 0.32), (-0.06, 0.15), (-0.01, 0.15), (-0.07, 0)]
    plates = []
    for turn in (0, math.pi / 2):
        bm = bmesh.new()
        verts = [bm.verts.new((x + 0.005, -0.019, y)) for x, y in points]
        face = bm.faces.new(verts)
        ext = bmesh.ops.extrude_face_region(bm, geom=[face])
        moved = [e for e in ext["geom"] if isinstance(e, bmesh.types.BMVert)]
        bmesh.ops.translate(bm, vec=(0, 0.038, 0), verts=moved)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        bmesh.ops.triangulate(bm, faces=bm.faces[:], quad_method="BEAUTY", ngon_method="BEAUTY")
        for v in bm.verts:
            x, y = v.co.x, v.co.y
            v.co.x, v.co.y = x * math.cos(turn) - y * math.sin(turn), x * math.sin(turn) + y * math.cos(turn)
        plates.append(mesh_object("spark", bm, smooth=False))
    obj = join(plates, "spark")
    paint(obj, lambda p, n: shade(min(1.0, 0.4 + 0.5 * max(0.0, p.z / 0.32) ** 0.8 + 0.1 * max(0.0, n.z))))
    return obj


def thorn():
    # A woody knot with five curved thorns splayed out and one standing up.
    parts = [mesh_object("knot", uv_sphere((0, 0, 0.04), (0.07, 0.07, 0.055), 8, 6))]
    for i in range(6):
        if i < 5:
            a = i / 5 * math.tau
            out = Vector((math.cos(a), math.sin(a), 0))
            pts = [Vector((0, 0, 0.04)) + out * 0.04, Vector((0, 0, 0.1)) + out * 0.12, Vector((0, 0, 0.2)) + out * 0.17]
        else:
            pts = [Vector((0, 0, 0.06)), Vector((0.004, 0, 0.2)), Vector((0, 0, 0.33))]
        r = 0.05 if i < 5 else 0.058
        parts.append(mesh_object("spike", tube(pts, r, lambda t: (1 - t) ** 1.1 + 0.02, 6, steps=3)))
    obj = join(parts, "thorn")
    paint(obj, lambda p, n: shade(min(1.0, 0.4 + 0.5 * min(1, max(0.0, p.z / 0.3) ** 0.9 + max(0, p.xy.length - 0.05) * 2.5))))
    return obj


def unit_pot():
    obj = fp.pot(segments=40, relative=True)
    for v in obj.data.vertices:
        v.co.x *= 0.5 / 3.07
        v.co.y *= 0.5 / 3.07
        v.co.z /= 5.4
    obj.name = obj.data.name = "pot"
    return obj


def potted_plant():
    return join([fp.pot(segments=56), *fp.soil(), *fp.seedling()], "flowerpot")


# Triangle caps for the garden parts. A prop stands in the field a few times over and is drawn
# again into the shadow map, so weak laptops pay for every triangle more than once. The common
# pieces (pots, bricks) stay well under the cap; hero props are trimmed to it by a collapse
# decimate, which keeps the outline and the painted colours.
PROP_BUDGET = 2400
BUDGETS = {"pot": 1600, "flowerpot": 3600, "masonry": 900, "moss": 500, "rubble": 200}


def triangles(obj):
    return sum(len(p.vertices) - 2 for p in obj.data.polygons)


def cap(obj, budget):
    count = triangles(obj)
    if count <= budget:
        return obj
    mod = obj.modifiers.new("cap", "DECIMATE")
    mod.ratio = budget / count
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier="cap")
    print(f"capped {obj.name}: {count} -> {triangles(obj)}")
    return obj


def export_selected(objects, path):
    for o in bpy.context.view_layer.objects:
        o.select_set(o in objects)
    for o in objects:  # glTF needs a material slot; one plain material, colours are per vertex
        if not o.data.materials:
            o.data.materials.append(SHARED)
        else:
            for i in range(len(o.data.materials)):
                o.data.materials[i] = SHARED
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        use_selection=True,
        export_animations=False,
        export_vertex_color="ACTIVE",
        export_normals=True,
        export_texcoords=False,
    )
    print("wrote", path, os.path.getsize(path), "bytes")


SHARED = None


def main():
    global SHARED
    reset()
    SHARED = material("Vertex", rough=0.6, vcol=True)
    os.makedirs(OUT, exist_ok=True)
    sprout = [body(), eye(), pupil(), arm(), leg(), foot(), stalk(), leaf_part(), ember(), dew(), stone(), spark(), thorn()]
    export_selected(sprout, os.path.join(OUT, "sproutling-parts.glb"))
    garden = [unit_pot(), potted_plant(), *meadow_props.all_props(), *household_props.all_props(), *wall_parts.all_parts()]
    garden = [cap(o, BUDGETS.get(o.name, PROP_BUDGET)) for o in garden]
    export_selected(garden, os.path.join(OUT, "garden-props.glb"))


if __name__ == "__main__":
    main()
