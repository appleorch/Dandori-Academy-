"""The meadow's giant garden things, as props for the kit (docs-design/ART_DIRECTION.md).

Each is built at its game size and lying as its built-in version in src/game/rendering/kit.ts
does (game frame: +Y up; `G()` converts to Blender's), in full colour per vertex:

    watering-can   6 across, 5.2 tall, spout to +X, handle to -X          (metal)
    trowel-blade   blade to +X lying flat, with its shank and ferrule     (metal)
    trowel-handle  wooden handle to -X                                    (matte)
    glove          palm down, fingers to -Z, thumb to +X, cuff to +Z      (matte)
    croquet-hoop   a painted wire hoop, feet at x = +-2, 3.6 tall          (matte)
    button         a four-hole button, 4 across, sewn with thread          (matte)
"""

import math

import bpy
import bmesh
from mathutils import Vector

from common import fbm, hex_rgb, join, lathe, mesh_object, mix, paint, subdivide, transform, tube, uv_sphere


def G(x, y, z):
    """Game coordinates (+Y up) to Blender's (+Z up, -Y forward)."""
    return Vector((x, -z, y))


def game(p):
    """Blender coordinates back to game ones, for painting by game height."""
    return Vector((p.x, p.z, -p.y))


def chips(p, scale, threshold):
    """0..1: where paint has chipped off, in small irregular patches."""
    return max(0.0, min(1.0, (fbm(p, scale, 4) - threshold) * 8))


# ---- Watering can ----------------------------------------------------------------------------

ENAMEL = hex_rgb("#5e8f6a")
ENAMEL_DARK = hex_rgb("#3f6a4c")
ENAMEL_LIGHT = hex_rgb("#86b48f")
RUST = hex_rgb("#8a4a26")
STEEL = hex_rgb("#a7aeb2")


def watering_can():
    profile = [
        (0.0, 0.0),
        (2.8, 0.0),
        (2.95, 0.06),
        (3.02, 0.2),
        (3.0, 0.35),
        (2.96, 0.45),
        (2.97, 1.0),
        (3.04, 1.06),  # a seam band
        (3.04, 1.18),
        (2.98, 1.24),
        (3.0, 4.0),
        (3.06, 4.06),  # another
        (3.06, 4.18),
        (3.0, 4.24),
        (3.0, 5.0),
        (3.12, 5.1),  # rolled top rim
        (3.14, 5.24),
        (3.06, 5.32),
        (2.92, 5.3),
        (2.86, 5.18),
        (2.84, 4.9),  # inside, down to the water
        (2.82, 4.4),
        (0.0, 4.4),
    ]
    body = mesh_object("can", lathe(profile, 48))
    # Water inside, a little below the brim.
    water = mesh_object("water", lathe([(0.0, 4.75), (2.83, 4.75)], 32))
    for face in water.data.polygons:  # an open disc: face it up
        if face.normal.z < 0:
            face.flip()
    paint(water, lambda p, n: hex_rgb("#3e6670"))

    spout_pts = [G(2.6, 1.1, 0), G(4.2, 2.4, 0), G(6.0, 4.3, 0), G(7.6, 6.0, 0)]
    spout = mesh_object("spout", tube(spout_pts, 0.5, lambda t: 1 - 0.4 * t, 12, steps=6))
    # The rose: a flared cap on the spout's tip, facing along it, its face pricked with holes.
    d = (spout_pts[-1] - spout_pts[-2]).normalized()
    rose_bm = lathe([(0.0, 0.0), (0.42, 0.0), (0.9, 0.7), (0.98, 0.78), (0.0, 0.8)], 24)
    rot = Vector((0, 0, 1)).rotation_difference(d).to_matrix()
    bmesh.ops.rotate(rose_bm, verts=rose_bm.verts, matrix=rot)
    transform(rose_bm, loc=spout_pts[-1] - d * 0.25)
    rose = mesh_object("rose", rose_bm)
    tip = spout_pts[-1] - d * 0.25 + d * 0.8

    handle = mesh_object(
        "handle",
        tube(
            [G(-2.5, 5.15, 0), G(-3.9, 5.1, 0), G(-4.7, 3.9, 0), G(-4.4, 2.3, 0), G(-2.95, 1.5, 0)],
            0.32,
            None,
            10,
            steps=6,
        ),
    )
    # A carrying bar across the top, front to back.
    bar = mesh_object(
        "bar",
        tube([G(-2.4, 5.2, 0), G(-1.2, 6.6, 0), G(1.2, 6.6, 0), G(2.4, 5.2, 0)], 0.26, None, 10, steps=6),
    )
    subdivide(body, 1)

    def enamel(p, n):
        q = game(p)
        c = mix(ENAMEL, ENAMEL_LIGHT, 0.35 + 0.3 * fbm(q, 0.5))
        c = mix(c, ENAMEL_DARK, 0.2 + 0.25 * max(0.0, -n.z))
        c = mix(c, ENAMEL_DARK, max(0.0, 1 - q.y / 1.2) * 0.5)  # grimy foot
        bare = chips(q, 1.7, 0.42)
        c = mix(c, STEEL, bare * 0.85)
        rust = chips(q * Vector((1, 0.4, 1)), 2.6, 0.38) * max(0.0, 1 - q.y / 2.5)
        c = mix(c, RUST, min(1.0, rust + bare * 0.35))
        return c

    for part in (body, spout, handle, bar):
        paint(part, enamel)

    def rose_col(p, n):
        q = game(p)
        c = mix(enamel(p, n), STEEL, 0.25)
        face = (p - tip).length < 0.95 and n.dot(d) > 0.6
        if face:
            # a ring of holes: dark dots on the face
            local = p - tip
            r = local.length
            a = math.atan2(local.dot(Vector((0, 1, 0))), local.dot(d.cross(Vector((0, 1, 0))).normalized()))
            for ring, count in ((0.25, 6), (0.55, 12), (0.8, 16)):
                if abs(r - ring) < 0.07 and math.cos(a * count) > 0.6:
                    c = hex_rgb("#1a2620")
        return c

    paint(rose, rose_col)
    return join([body, water, spout, rose, handle, bar], "watering-can")


# ---- Trowel ----------------------------------------------------------------------------------


def trowel():
    rows = []
    bm = bmesh.new()
    U, V = 22, 10
    for i in range(U + 1):
        u = i / U
        half = 2.0 * math.sin(math.pi * min(1, 0.18 + u * 0.82)) ** 0.7 * (1 - 0.1 * u)
        half = max(half, 0.04)
        row = []
        for j in range(V + 1):
            v = j / V * 2 - 1
            x = -0.4 + 7.0 * u
            z = v * half
            y = 0.06 + 0.42 * v * v * (half / 2) + 0.25 * u**3  # a shallow scoop, tip lifted
            row.append(bm.verts.new(G(x, y, z)))
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        for j in range(V):
            bm.faces.new((a[j], a[j + 1], b[j + 1], b[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    for f in bm.faces:
        if f.normal.z < 0:
            f.normal_flip()
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.09)
    blade = mesh_object("blade", bm)

    shank = mesh_object(
        "shank",
        tube([G(0.2, 0.1, 0), G(-0.5, 0.18, 0), G(-1.0, 0.55, 0), G(-1.6, 0.62, 0)], 0.2, None, 8, steps=5),
    )
    ferrule_bm = lathe([(0.0, 0.0), (0.62, 0.0), (0.66, 0.06), (0.66, 0.5), (0.6, 0.56), (0.0, 0.56)], 24)
    transform(ferrule_bm, rot=(0, math.pi / 2, 0), loc=G(-2.15, 0.62, 0))
    ferrule = mesh_object("ferrule", ferrule_bm)

    steel = hex_rgb("#9aa2a8")

    def metal(p, n):
        q = game(p)
        c = mix(steel, hex_rgb("#c9d0d4"), 0.4 + 0.4 * fbm(q, 1.2))
        soil = max(0.0, (q.x - 3.5) / 3.0) * (0.6 + 0.4 * fbm(q, 2.5))  # earth near the tip
        c = mix(c, hex_rgb("#5a4030"), min(0.8, soil))
        c = mix(c, RUST, chips(q, 3.0, 0.45) * 0.7)
        return c

    for part in (blade, shank, ferrule):
        paint(part, metal)
    metal_part = join([blade, shank, ferrule], "trowel-blade")

    # The handle: a turned wooden grip along -X, with a hole to hang it by.
    handle_profile = [
        (0.0, 0.0),
        (0.5, 0.0),
        (0.58, 0.3),
        (0.52, 1.2),
        (0.6, 2.6),
        (0.66, 3.8),
        (0.6, 4.6),
        (0.42, 4.95),
        (0.0, 5.0),
    ]
    hb = lathe(handle_profile, 20)
    transform(hb, rot=(0, -math.pi / 2, 0), loc=G(-2.1, 0.62, 0))
    handle = mesh_object("handle", hb)
    subdivide(handle, 1)
    wood = hex_rgb("#a8673a")

    def grain(p, n):
        q = game(p)
        streak = 0.5 + 0.5 * math.sin(q.z * 18 + q.y * 14 + fbm(q * Vector((0.3, 3, 3)), 2) * 6)
        c = mix(hex_rgb("#7a4422"), wood, 0.45 + 0.4 * streak)
        c = mix(c, hex_rgb("#c4864e"), max(0.0, n.dot(Vector((0, 0, 1)))) * 0.25)  # worn top
        hole = abs(q.x + 6.4) < 0.18 and abs(q.z) < 0.18 and q.y > 0.8
        return hex_rgb("#2a1d14") if hole else c

    paint(handle, grain)
    handle.name = handle.data.name = "trowel-handle"
    return metal_part, handle


# ---- Glove -----------------------------------------------------------------------------------


def glove():
    # Overlapping soft shapes, fused into one surface by a voxel remesh, then smoothed: cloth
    # with no seams between palm, fingers and cuff.
    shapes = [uv_sphere(G(0, 0.62, 0.0), (2.3, 2.25, 0.72), 24, 14)]
    fingers = [(-1.56, 0.12), (-0.52, 0.03), (0.52, -0.03), (1.5, -0.14)]
    for i, (x, splay) in enumerate(fingers):
        reach = 4.3 if i in (1, 2) else 3.8
        tip = (x + math.sin(splay) * 1.2, -reach)
        shapes.append(tube([G(x, 0.55, -1.0), G((x + tip[0]) / 2, 0.52, (-1.0 + tip[1]) / 2), G(tip[0], 0.48, tip[1])], 0.42, lambda t: 1 - 0.12 * t, 12, steps=4))
    shapes.append(tube([G(1.4, 0.55, 0.3), G(2.4, 0.52, -0.5), G(3.1, 0.48, -1.4)], 0.55, lambda t: 1 - 0.1 * t, 12, steps=4))
    cuff_tube = tube([G(0, 0, 1.3), G(0, 0, 2.95)], 1.0, lambda t: 1 + 0.08 * t, 24, steps=3)
    transform(cuff_tube, (1.95, 1.0, 0.8), loc=G(0, 0.82, 0))  # a flattened sleeve, open end flat
    shapes.append(cuff_tube)
    parts = [mesh_object("glove-part", bm) for bm in shapes]
    mesh = join(parts, "glove")
    remesh = mesh.modifiers.new("Fuse", "REMESH")
    remesh.mode = "VOXEL"
    remesh.voxel_size = 0.11
    smooth = mesh.modifiers.new("Smooth", "SMOOTH")
    smooth.iterations = 4
    smooth.factor = 0.6
    decimate = mesh.modifiers.new("Budget", "DECIMATE")  # to about 2,500 triangles
    decimate.ratio = 0.22
    from common import apply_modifiers

    apply_modifiers(mesh)
    # Sit it on the ground.
    low = min(v.co.z for v in mesh.data.vertices)
    for v in mesh.data.vertices:
        v.co.z -= low
        v.co.z *= 1.0 if v.co.z > 0.25 else 0.6 + 1.6 * v.co.z  # a flat underside
    for poly in mesh.data.polygons:
        poly.use_smooth = True

    canvas = hex_rgb("#d8a24a")
    cuff = hex_rgb("#9a5a28")

    def col(p, n):
        q = game(p)
        c = mix(canvas, hex_rgb("#e8bd6a"), 0.4 + 0.35 * fbm(q, 2.2))
        band = min(1.0, max(0.0, (q.z - 1.3) / 0.3))  # the cuff, ribbed
        if band > 0:
            rib = 0.5 + 0.5 * math.sin(q.x * 9)
            c = mix(c, mix(cuff, hex_rgb("#b87436"), 0.3 + 0.4 * rib), band)
            c = mix(c, hex_rgb("#5a3418"), max(0.0, 1 - abs(q.z - 1.5) / 0.18) * 0.8)  # its seam
            facing = -n.y  # toward game +Z: the open end, looking into the glove
            inside = min(1.0, max(0.0, (facing - 0.55) / 0.35)) * min(1.0, max(0.0, (q.z - 2.7) / 0.2))
            c = mix(c, hex_rgb("#3a2414"), inside)
        dirt = max(0.0, -q.z - 2.6) / 1.6  # earthy fingertips
        c = mix(c, hex_rgb("#6a4a30"), min(0.75, dirt * (0.6 + 0.6 * fbm(q, 3))))
        c = mix(c, hex_rgb("#9a7a44"), max(0.0, -n.z) * 0.3)
        return c

    paint(mesh, col)
    return mesh


# ---- Croquet hoop ----------------------------------------------------------------------------


def croquet_hoop():
    pts = []
    for i in range(7):  # left post up
        pts.append(G(-2, -0.4 + i / 6 * 2.0, 0))
    for i in range(1, 24):  # the arch
        a = math.pi * (1 - i / 24)
        pts.append(G(2 * math.cos(a), 1.6 + 2.0 * math.sin(a), 0))
    for i in range(7):  # right post down
        pts.append(G(2, 1.6 - i / 6 * 2.0, 0))
    hoop = mesh_object("hoop", tube(pts, 0.16, None, 10, steps=2))

    def paintwork(p, n):
        q = game(p)
        c = mix(hex_rgb("#bcb4a0"), hex_rgb("#ccc4b0"), 0.4 + 0.4 * fbm(q, 2))  # cream, kept under the bloom
        if q.y > 3.25:
            c = hex_rgb("#2f62b8")  # a blue top: this is the first hoop
        c = mix(c, RUST, chips(q, 3.5, 0.4) * 0.9)
        c = mix(c, hex_rgb("#5a4030"), max(0.0, 1 - (q.y + 0.1) / 0.5))  # earthy feet
        return c

    paint(hoop, paintwork)
    mounds = []
    for x in (-2, 2):  # little heaps of earth where it was pushed in
        m = uv_sphere(G(x, 0, 0), (0.55, 0.55, 0.16), 14, 6)
        mounds.append(mesh_object("mound", m))
    for m in mounds:
        paint(m, lambda p, n: mix(hex_rgb("#4a3424"), hex_rgb("#6a4c34"), max(0, fbm(p, 6)) * 1.5))
    return join([hoop, *mounds], "croquet-hoop")


# ---- Button ----------------------------------------------------------------------------------


def button():
    profile = [
        (0.0, 0.0),
        (1.88, 0.0),
        (1.98, 0.08),
        (2.0, 0.36),
        (1.94, 0.48),
        (1.8, 0.52),
        (1.62, 0.46),
        (1.45, 0.36),
        (0.0, 0.32),
    ]
    disc = mesh_object("disc", lathe(profile, 48))
    holes = [(-0.5, -0.5), (0.5, -0.5), (-0.5, 0.5), (0.5, 0.5)]
    red = hex_rgb("#d8504a")

    def col(p, n):
        q = game(p)
        c = mix(red, hex_rgb("#f07a6a"), max(0.0, n.z) * 0.25 + 0.15 * fbm(q, 3))
        c = mix(c, hex_rgb("#a83a34"), max(0.0, 1 - q.y / 0.25) * 0.4)
        for hx, hz in holes:
            if math.hypot(q.x - hx, q.z - hz) < 0.22 and q.y > 0.25:
                c = hex_rgb("#3a1412")
        return c

    paint(disc, col)
    # Cream thread sewn crosswise through the four holes, standing a little proud.
    threads = []
    for (ax, az), (bx, bz) in (((-0.5, -0.5), (0.5, 0.5)), ((0.5, -0.5), (-0.5, 0.5))):
        mid = ((ax + bx) / 2, (az + bz) / 2)
        threads.append(
            mesh_object(
                "thread",
                tube([G(ax, 0.3, az), G(mid[0], 0.46, mid[1]), G(bx, 0.3, bz)], 0.07, None, 8, steps=6),
            )
        )
    for t in threads:
        paint(t, lambda p, n: hex_rgb("#d8caa4"))
    return join([disc, *threads], "button")


def all_props():
    blade, handle = trowel()
    return [watering_can(), blade, handle, glove(), croquet_hoop(), button()]
