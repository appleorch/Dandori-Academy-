"""The giant household things lying about the fields, as props for the kit.

Each is built at its game size, lying as its built-in version in src/game/rendering/kit.ts does
(game frame, +Y up; `G()` converts to Blender's), in full colour per vertex. The part names and
finishes are what src/game/rendering/KitMeshes.tsx draws them with:

    teacup         saucer 8.5 across, cup 6 across and 4 tall, handle to +X     (matte)
    acorn-cap      a scaly cap 4.4 across, dome up, its stalk leaning           (matte)
    conker         3.8 across, its pale scar on top                             (metal: polished)
    spool          wooden flanges 4.4 across, red thread wound 3.6 across       (matte)
    watch-case     gold case 7 across, the crown and bow to -Z                   (metal)
    watch-face     the dial, its ticks and hands                                (matte)
    thimble        3 across, 3.4 tall, dimpled                                  (metal)
    coin           4.2 across, 0.4 thick, a rim and a worn leaf                  (metal)
    candle         2 across, 6 tall, with drips and a wick (the flame stays the kit's glow)
    book-stack     three books, pages showing                                   (matte)
    plant-label    a stake and its label                                        (matte)
    lily-pad       7 across, a notch to the centre, veins                       (matte)

Painted colours stay below about #e6e0d4: brighter near-whites set off the game's bloom.
"""

import math

import bmesh
from mathutils import Vector

from common import fbm, hex_rgb, join, lathe, mesh_object, mix, outward, paint, tube, uv_sphere


def G(x, y, z):
    """Game coordinates (+Y up) to Blender's (+Z up, -Y forward)."""
    return Vector((x, -z, y))


def game(p):
    return Vector((p.x, p.z, -p.y))


PORCELAIN = hex_rgb("#d2ccc0")  # kept low: brighter glaze blooms in the game's light
GOLD = hex_rgb("#d4a84a")
GOLD_DARK = hex_rgb("#8a6a2a")
INK = hex_rgb("#2a1d14")


def box(size, center, bevel=0.0, segments=1, cuts=0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    if cuts:  # vertices across the faces, for painted detail
        bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=cuts, use_grid_fill=True)
    for v in bm.verts:
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2])) + Vector(center)
    if bevel:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=segments, profile=0.5, affect="EDGES", clamp_overlap=True)
    return bm


# ---- Teacup ----------------------------------------------------------------------------------


def teacup():
    saucer = mesh_object(
        "saucer",
        lathe([(0, 0.0), (2.6, 0.0), (2.9, 0.05), (3.0, 0.14), (3.9, 0.24), (4.25, 0.4), (4.2, 0.46), (3.8, 0.36), (3.0, 0.3), (2.0, 0.3), (0, 0.3)], 48),
    )
    cup_profile = [(0, 0.4), (1.6, 0.4), (1.75, 0.5), (1.9, 0.62), (2.3, 1.2), (2.75, 2.2), (3.0, 3.2), (3.06, 3.9),
                   (3.02, 4.42), (2.9, 4.42), (2.86, 3.9), (2.78, 3.2), (2.5, 2.2), (2.0, 1.2), (0, 0.9)]
    cup = mesh_object("cup", lathe(cup_profile, 48))
    tea = mesh_object("tea", lathe([(0, 3.7), (2.83, 3.7)], 40))
    for f in tea.data.polygons:  # an open disc: face it up
        if f.normal.z < 0:
            f.flip()
    handle_pts = [G(2.75, 3.6, 0), G(3.7, 3.85, 0), G(4.25, 3.0, 0), G(3.85, 1.9, 0), G(2.75, 1.6, 0)]
    handle = mesh_object("handle", tube(handle_pts, 0.26, None, 10, steps=5))
    obj = join([saucer, cup, tea, handle], "teacup")
    blue = hex_rgb("#5a8ac8")

    def col(p, n):
        q = game(p)
        r = math.hypot(q.x, q.z)
        c = mix(PORCELAIN, hex_rgb("#d8d0c2"), 0.3 * max(0.0, -n.z))
        if q.y > 3.69 and q.y < 3.72 and r < 2.84:
            return mix(hex_rgb("#8a5a32"), hex_rgb("#a8743e"), 0.3 + 0.3 * fbm(q, 2))  # tea
        if abs(q.y - 3.2) < 0.22 and r > 2.7:  # the blue band round the cup
            c = blue
        if abs(q.y - 4.0) < 0.06 and r > 2.95:
            c = mix(c, GOLD, 0.8)  # a gilt line under the rim
        if q.y < 0.5 and 3.3 < r < 3.55 and n.z > 0.3:
            c = blue  # a ring on the saucer
        # little blue sprigs on the cup's outside
        if 1.0 < q.y < 2.9 and r > 2.2 and n.z < 0.8:
            a = math.atan2(q.z, q.x)
            sprig = math.sin(a * 6) * math.sin(q.y * 4.2)
            if sprig > 0.82:
                c = mix(c, blue, 0.85)
        return c

    paint(obj, col)
    return obj


# ---- Acorn cap -------------------------------------------------------------------------------


def acorn_cap():
    prof = [(2.2 * math.sin(a), 1.8 * math.cos(a)) for a in [i / 14 * math.pi / 2 for i in range(15)]]
    prof = [(0.0, 1.8)] + prof[1:] + [(2.25, 0.0), (2.0, 0.1), (0.0, 0.25)]
    prof = [(r, z) for r, z in reversed(prof)]
    cap = outward(mesh_object("cap", lathe(prof, 40)))
    for v in cap.data.vertices:  # scales: a bump on each, in staggered rows
        r = math.hypot(v.co.x, v.co.y)
        if v.co.z < 0.12 or r < 1e-4:
            continue
        a = math.atan2(v.co.y, v.co.x)
        row = v.co.z * 4.2
        off = 0.5 * (int(row) % 2)
        s = max(0.0, math.sin((a / math.tau * 18 + off) * math.tau / 2) * math.sin(row * math.pi)) ** 0.6
        k = 1 + 0.05 * s
        v.co.x *= k
        v.co.y *= k
    stalk = mesh_object("stalk", tube([G(0, 1.7, 0), G(0.25, 2.2, 0), G(0.55, 2.55, 0)], 0.26, lambda t: 1 - 0.25 * t, 10, steps=4))
    obj = join([cap, stalk], "acorn-cap")

    def col(p, n):
        q = game(p)
        a = math.atan2(q.z, q.x)
        row = q.y * 4.2
        off = 0.5 * (int(max(0, row)) % 2)
        s = max(0.0, math.sin((a / math.tau * 18 + off) * math.tau / 2) * math.sin(row * math.pi))
        c = mix(hex_rgb("#6a4626"), hex_rgb("#a07a46"), 0.25 + 0.6 * s)
        if q.y < 0.3 and n.z < 0.2:
            c = hex_rgb("#c8a878")  # the pale inside rim
        if q.y > 1.7:
            c = mix(hex_rgb("#6a4a26"), hex_rgb("#8a6234"), 0.4 + 0.3 * fbm(q, 4))
        return c

    paint(obj, col)
    return obj


# ---- Conker ----------------------------------------------------------------------------------


def conker():
    bm = uv_sphere(G(0, 1.8, 0), (1.9, 1.9, 1.75), 32, 20)
    obj = mesh_object("conker", bm)
    for v in obj.data.vertices:  # not quite round
        d = v.co - G(0, 1.8, 0)
        v.co += d.normalized() * 0.08 * fbm(d, 0.7)
    scar = G(0, 3.3, 0.6)

    def col(p, n):
        q = game(p)
        grain = 0.5 + 0.5 * math.sin(q.x * 3 + q.y * 1.5 + fbm(q, 0.8) * 5)  # the wavy figure
        c = mix(hex_rgb("#5a2a12"), hex_rgb("#8a4a22"), grain * 0.7)
        d = (p - scar).length
        if d < 1.05:
            c = mix(c, hex_rgb("#c8a878"), min(1.0, (1.05 - d) / 0.2) * (0.8 + 0.2 * fbm(q, 6)))
        return c

    paint(obj, col)
    return obj


# ---- Spool -----------------------------------------------------------------------------------


def spool():
    flange = [(0, 0), (2.1, 0), (2.2, 0.08), (2.2, 0.52), (2.1, 0.6), (0.9, 0.6)]
    bottom = mesh_object("flange-lo", lathe(flange + [(0.9, 0.62), (0.0, 0.62)], 40))
    top = mesh_object("flange-hi", lathe([(0, 4.2), (0.9, 4.18), (0.9, 4.2), (2.1, 4.2), (2.2, 4.28), (2.2, 4.72), (2.1, 4.8), (0.5, 4.8), (0.5, 4.5), (0, 4.5)], 40))
    thread = mesh_object("thread", lathe([(0, 0.6), (1.75, 0.6), (1.8, 0.7), (1.82, 2.4), (1.8, 4.1), (1.75, 4.2), (0, 4.2)], 48))
    obj = join([bottom, top, thread], "spool")

    def col(p, n):
        q = game(p)
        r = math.hypot(q.x, q.z)
        if 0.62 < q.y < 4.18 and r > 1.7:
            a = math.atan2(q.z, q.x)
            wind = 0.5 + 0.5 * math.sin(q.y * 26 + a * 2)  # the wound thread
            return mix(hex_rgb("#a83a3a"), hex_rgb("#d45a52"), 0.3 + 0.5 * wind)
        c = mix(hex_rgb("#b8905e"), hex_rgb("#d4ad7a"), 0.4 + 0.4 * math.sin(r * 9 + fbm(q, 1.5) * 4))
        if r < 0.55:
            c = hex_rgb("#4a3424")  # the hole
        return c

    paint(obj, col)
    return obj


# ---- Pocket watch ----------------------------------------------------------------------------


def watch_case():
    body = mesh_object(
        "case",
        lathe([(0, 0), (3.1, 0), (3.4, 0.12), (3.5, 0.35), (3.45, 0.62), (3.25, 0.74), (3.05, 0.74), (3.0, 0.7), (0, 0.7)], 64),
    )
    crown = mesh_object("crown", lathe([(0, 0), (0.5, 0), (0.5, 0.5), (0.35, 0.6), (0.35, 0.9), (0, 0.9)], 16))
    for v in crown.data.vertices:
        r = math.hypot(v.co.x, v.co.y)
        if r > 0.45:  # knurled
            a = math.atan2(v.co.y, v.co.x)
            k = 1 + 0.08 * (math.cos(a * 16) > 0)
            v.co.x *= k
            v.co.y *= k
    transform_obj(crown, rot=(-math.pi / 2, 0, 0), loc=G(0, 0.35, -3.4))
    bow = mesh_object("bow", tube([G(0.62 * math.cos(a), 0.35, -4.8 + 0.62 * math.sin(a)) for a in [i / 24 * math.tau for i in range(25)]], 0.12, None, 8, cap=False, steps=1))
    obj = join([body, crown, bow], "watch-case")

    def col(p, n):
        q = game(p)
        c = mix(GOLD, hex_rgb("#f0cc70"), 0.3 + 0.4 * max(0.0, n.z))
        c = mix(c, GOLD_DARK, 0.35 * max(0.0, fbm(q, 3) - 0.1))  # tarnish
        return c

    paint(obj, col)
    return obj


def transform_obj(obj, rot=(0, 0, 0), loc=(0, 0, 0)):
    from mathutils import Euler, Matrix

    m = Matrix.Translation(loc) @ Euler(rot).to_matrix().to_4x4()
    obj.data.transform(m)


def watch_face():
    dial = mesh_object("dial", lathe([(0, 0.7), (3.0, 0.7), (3.0, 0.74), (0, 0.76)], 64))
    parts = [dial]
    for i in range(12):  # hour ticks
        a = i / 12 * math.tau
        long = i % 3 == 0
        r0, r1 = (2.3 if long else 2.5), 2.8
        parts.append(mesh_object("tick", box((0.14 if long else 0.08, (r1 - r0), 0.03), (0, 0, 0))))
        transform_obj(parts[-1], rot=(0, 0, -a), loc=G(math.sin(a) * (r0 + r1) / 2, 0.77, -math.cos(a) * (r0 + r1) / 2))
    hour = mesh_object("hour", box((0.2, 1.6, 0.04), (0, 0.8, 0)))
    transform_obj(hour, rot=(0, 0, -1.2), loc=G(0, 0.8, 0))
    minute = mesh_object("minute", box((0.12, 2.4, 0.04), (0, 1.2, 0)))
    transform_obj(minute, rot=(0, 0, 0.0), loc=G(0, 0.82, 0))
    pin = mesh_object("pin", uv_sphere(G(0, 0.84, 0), (0.18, 0.18, 0.06), 10, 6))
    obj = join(parts + [hour, minute, pin], "watch-face")

    def col(p, n):
        q = game(p)
        if q.y > 0.765:
            return INK
        r = math.hypot(q.x, q.z)
        c = mix(hex_rgb("#e0d8c4"), hex_rgb("#d0c6ae"), min(1.0, r / 3))
        if abs(r - 2.15) < 0.04:
            c = hex_rgb("#a8986e")  # a fine ring inside the ticks
        return c

    paint(obj, col)
    return obj


# ---- Thimble ---------------------------------------------------------------------------------


def thimble():
    prof = [(0, 3.4)]
    for i in range(1, 7):
        a = i / 6 * math.pi / 2
        prof.append((1.25 * math.sin(a), 2.9 + 0.5 * math.cos(a)))
    prof += [(1.32, 2.0), (1.42, 0.5), (1.5, 0.3), (1.52, 0.0), (1.4, 0.0), (1.3, 0.3), (1.2, 2.8), (0, 3.2)]
    obj = mesh_object("thimble", lathe(prof, 48))
    def dimple(q):
        a = math.atan2(q.z, q.x)
        row = q.y * 6.5
        off = 0.5 * (int(row) % 2)
        return max(0.0, math.cos((a / math.tau * 36 + off) * math.tau) * math.cos(row * math.tau / 2)) ** 3

    for v in obj.data.vertices:
        q = game(v.co)
        r = math.hypot(q.x, q.z)
        if 0.7 < q.y < 3.3 and r > 0.4:
            k = 1 - 0.035 * dimple(q)
            v.co.x *= k
            v.co.y *= k
    silver = hex_rgb("#c8ccd2")

    def col(p, n):
        q = game(p)
        c = mix(silver, hex_rgb("#7c8088"), 0.6 * dimple(q) if 0.7 < q.y < 3.3 else 0.0)
        if q.y < 0.55:
            c = mix(silver, hex_rgb("#e0e2e6"), 0.4)  # the plain band
        return c

    paint(obj, col)
    return obj


# ---- Coin ------------------------------------------------------------------------------------


def coin():
    prof = [(0, 0), (2.0, 0), (2.1, 0.04), (2.1, 0.36), (2.0, 0.4), (1.86, 0.4), (1.82, 0.34), (0, 0.33)]
    obj = mesh_object("coin", lathe(prof, 40))
    # A worn leaf in relief on the face: raise the face's vertices inside the leaf shape.
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    face = [f for f in bm.faces if f.normal.z > 0.9 and f.calc_center_median().z > 0.3]
    bmesh.ops.subdivide_edges(bm, edges=list({e for f in face for e in f.edges}), cuts=3, use_grid_fill=True)
    bm.to_mesh(obj.data)
    bm.free()

    def leaf(q):
        x, z = q.x / 1.4, q.z / 0.75
        return x * x + z * z < 1 and abs(x) < 0.95

    for v in obj.data.vertices:
        q = game(v.co)
        if q.y > 0.32 and math.hypot(q.x, q.z) < 1.8 and leaf(q):
            v.co.z += 0.05
    copper = hex_rgb("#c8843a")

    def col(p, n):
        q = game(p)
        c = mix(copper, hex_rgb("#e0a050"), 0.3 * max(0.0, n.z))
        c = mix(c, hex_rgb("#4a7a5a"), 0.5 * max(0.0, fbm(q, 2.5) - 0.25))  # verdigris
        if q.y > 0.36 and leaf(q):
            c = mix(c, hex_rgb("#f0b468"), 0.35)
        return c

    paint(obj, col)
    return obj


# ---- Candle ----------------------------------------------------------------------------------


def candle():
    prof = [(0, 0), (1.0, 0), (1.02, 0.4)]
    for i in range(1, 12):
        prof.append((1.0 + 0.015 * math.sin(i * 2.1), 0.4 + i * 0.5))
    prof += [(0.98, 5.95), (0.8, 6.0), (0.3, 5.82), (0, 5.8)]
    body = mesh_object("candle", lathe(prof, 32))
    parts = [body]
    for i, (a, length) in enumerate(((0.3, 1.8), (1.9, 1.1), (3.4, 2.4), (4.8, 0.8))):  # drips
        x, z = math.cos(a), math.sin(a)
        pts = [G(x * 0.97, 5.9, z * 0.97), G(x * 1.03, 5.9 - length * 0.5, z * 1.03), G(x * 1.02, 5.9 - length, z * 1.02)]
        parts.append(mesh_object("drip", tube(pts, 0.13, lambda t: 1 - 0.3 * t + 0.4 * t ** 8, 8, steps=3)))
    parts.append(mesh_object("pool", uv_sphere(G(0, 5.85, 0), (0.85, 0.85, 0.08), 20, 6)))
    parts.append(mesh_object("wick", tube([G(0, 5.8, 0), G(0.03, 6.25, 0), G(0.08, 6.6, 0)], 0.05, None, 6, steps=3)))
    obj = join(parts, "candle")
    wax = hex_rgb("#e2d6b8")

    def col(p, n):
        q = game(p)
        if q.y > 5.95 and math.hypot(q.x, q.z) < 0.12:
            return mix(INK, hex_rgb("#5a3a1a"), max(0.0, 6.6 - q.y))  # the wick, charred at the tip
        c = mix(wax, hex_rgb("#c8b896"), 0.3 * max(0.0, 1 - q.y / 2))
        c = mix(c, hex_rgb("#f0e6c8"), 0.2 * max(0.0, (q.y - 4.5) / 1.5))  # translucent near the flame
        return c

    paint(obj, col)
    return obj


# ---- Book stack ------------------------------------------------------------------------------


def book_stack():
    books = [((8, 1.2, 5.6), (0, 0.6, 0), 0.0, "#2e4a6a"), ((7.2, 1.0, 5.0), (0.3, 1.7, 0.2), 0.15, "#7a2e2a"), ((6.6, 0.8, 4.6), (-0.2, 2.6, -0.1), -0.1, "#3e5a32")]
    parts = []
    for i, (size, c, turn, cover) in enumerate(books):
        sx, sy, sz = size
        o = mesh_object(f"book{i}", box((sx, sz, sy), (0, 0, 0), bevel=0.06, cuts=5))
        transform_obj(o, rot=(0, 0, turn), loc=G(*c))
        parts.append(o)
    obj = join(parts, "book-stack")
    # Colour by which book's box a point falls in: pages show where the cover is cut back (+X edge).
    centres = [(Vector(G(*c)), turn, size, hex_rgb(cover)) for size, c, turn, cover in books]

    def col(p, n):
        best = None
        for centre, turn, size, cover in centres:
            d = p - centre
            x = d.x * math.cos(-turn) - d.y * math.sin(-turn)
            y = d.x * math.sin(-turn) + d.y * math.cos(-turn)
            inside = abs(x) <= size[0] / 2 + 0.01 and abs(y) <= size[2] / 2 + 0.01 and abs(d.z) <= size[1] / 2 + 0.01
            if inside:
                best = (x, y, d.z, size, cover)
                break
        if best is None:
            return hex_rgb("#d8ccb0")
        x, y, z, size, cover = best
        cut = abs(z) < size[1] / 2 - 0.12 and (x > size[0] / 2 - 0.05 or abs(y) > size[2] / 2 - 0.05)
        if cut:  # the page edges, where the cover is cut back
            return mix(hex_rgb("#d8ccb0"), hex_rgb("#c0b292"), 0.3 + 0.3 * fbm(p, 12))
        c = mix(cover, (0, 0, 0), 0.15 * fbm(p, 2))
        if x < -size[0] / 2 + 0.25 and abs(math.sin(y * 2.2)) < 0.12:
            c = mix(cover, GOLD, 0.8)  # gilt bands on the spine
        return c

    paint(obj, col)
    return obj


# ---- Plant label -----------------------------------------------------------------------------


def plant_label():
    stake = box((0.6, 0.12, 5.0), G(0, 2.5, 0), bevel=0.03)
    for v in stake.verts:  # pointed at the foot
        if v.co.z < 0.6:
            v.co.x *= max(0.1, v.co.z / 0.6)
    label = box((2.2, 0.12, 1.4), G(0, 5.4, 0), bevel=0.05, segments=2)
    writing = [box((1.6, 0.16, 0.18), G(0, 5.55, 0)), box((1.0, 0.16, 0.14), G(-0.3, 5.15, 0))]
    obj = join([mesh_object("stake", stake), mesh_object("label", label)] + [mesh_object("writing", w) for w in writing], "plant-label")
    white = hex_rgb("#e2dccc")
    green = hex_rgb("#3a6a3a")

    def col(p, n):
        q = game(p)
        c = mix(white, hex_rgb("#a89a7a"), max(0.0, 1 - q.y / 1.5) * 0.7)  # earth on the foot
        if abs(p.y) > 0.065:  # the written name, standing just proud of both faces
            c = green
        return c

    paint(obj, col)
    return obj


# ---- Lily pad --------------------------------------------------------------------------------


def lily_pad():
    bm = bmesh.new()
    rings, segs = 6, 48
    notch = 0.22  # the slit from the edge to the middle, as an angle
    center = bm.verts.new((0, 0, 0.12))
    grid = []
    for i in range(1, rings + 1):
        r = 3.5 * i / rings
        row = []
        for j in range(segs + 1):
            a = notch / 2 + (math.tau - notch) * j / segs
            z = 0.12 - 0.03 * (r / 3.5) ** 2 + 0.05 * (i == rings)
            row.append(bm.verts.new((r * math.cos(a), r * math.sin(a), z)))
        grid.append(row)
    for j in range(segs):
        bm.faces.new((center, grid[0][j], grid[0][j + 1]))
    for lo, hi in zip(grid, grid[1:]):
        for j in range(segs):
            bm.faces.new((lo[j], lo[j + 1], hi[j + 1], hi[j]))  # wound as the centre fan: up
    # Thickened by hand (solidify misbehaves at the raised lip): extrude the top up by 0.1, keep the
    # original as the underside, facing down.
    ext = bmesh.ops.extrude_face_region(bm, geom=bm.faces[:], use_keep_orig=True)
    raised = {e for e in ext["geom"] if isinstance(e, bmesh.types.BMVert)}
    bmesh.ops.translate(bm, vec=(0, 0, 0.1), verts=list(raised))
    bm.normal_update()
    for f in bm.faces:  # the raised layer faces up, the original one down; side walls outward
        layer = [v in raised for v in f.verts]
        if all(layer) and f.normal.z < 0 or not any(layer) and f.normal.z > 0:
            f.normal_flip()
        elif any(layer) and not all(layer):
            past = f.calc_center_median() + f.normal * 0.05  # just past the wall: inside the pad?
            a = math.atan2(past.y, past.x) % math.tau
            if notch / 2 < a < math.tau - notch / 2 and math.hypot(past.x, past.y) < 3.49:
                f.normal_flip()
    bm.normal_update()
    obj = mesh_object("lily-pad", bm)
    for v in obj.data.vertices:  # a gently rippled edge
        r = math.hypot(v.co.x, v.co.y)
        a = math.atan2(v.co.y, v.co.x)
        v.co.z += 0.06 * (r / 3.5) ** 3 * math.sin(a * 7)
    green, light, dark = hex_rgb("#4f8a3a"), hex_rgb("#7ab050"), hex_rgb("#3a6a2a")

    def col(p, n):
        r = math.hypot(p.x, p.y)
        a = math.atan2(p.y, p.x)
        if n.z < -0.3:
            return mix(hex_rgb("#7a4a5a"), green, 0.4)  # the reddish underside
        c = mix(green, light, 0.25 + 0.25 * fbm(p, 0.8))
        vein = abs(math.sin(a * 9)) < 0.06 + 0.02 * (1 - r / 3.5)
        if vein and r > 0.2:
            c = mix(c, light, 0.6)
        c = mix(c, dark, max(0.0, r - 3.2) * 2)  # a darker rim
        return c

    paint(obj, col)
    return obj


def all_props():
    return [teacup(), acorn_cap(), conker(), spool(), watch_case(), watch_face(), thimble(), coin(), candle(), book_stack(), plant_label(), lily_pad()]
