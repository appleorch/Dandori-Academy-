"""The Warden as parts, for src/game/rendering/CaptainMesh.tsx: warden-parts.glb.

    python art/scripts/warden_parts.py   -> src/assets/models/warden-parts.glb

Each part sits in the frame of the group CaptainMesh moves (game terms: +Y up, facing +Z), so
the game's own walk (legs and arms swinging, the torso leaning, coat tails and hat on springs)
drives them as before. The outfit colours the coat, the trim and the hat, so those parts are
painted in light greys (1 is the outfit's own colour; the greys are folds and seams) and the
game multiplies them by the outfit's colour. The rest have their own colours. The glass dome,
the lanterns and their light stay the game's.

    warden-coat     torso frame: a long coat with a collar, lapels, pockets and a hem
    warden-trim     torso frame: belt and brass buttons (the outfit's trim colour)
    warden-gear     torso frame: buckle, shoulder straps, the pack with its pockets and bedroll
    warden-tail     tails frame (0, 0.12, -0.2): the two coat tails
    warden-sleeve   arm frame (shoulder at the origin): sleeve and cuff
    warden-glove    arm frame: a leather glove
    warden-leg      leg frame (hip at the origin): trouser leg and laced boot
    warden-head     head frame: face, ears, nose, cheeks, a curl of hair
    warden-hat      hat frame: the wide-brimmed hat (the outfit's hat colour)
    warden-hatband  hat frame: its band (the trim colour)
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy  # noqa: E402
import bmesh  # noqa: E402
from mathutils import Vector  # noqa: E402

from common import fbm, hex_rgb, join, mesh_object, mix, paint, tube  # noqa: E402
from creatures import G, ellipsoid, game, reshape  # noqa: E402
from beasts import lathe_y  # noqa: E402

TINT = (1.0, 1.0, 1.0)
FOLD = (0.72, 0.72, 0.72)
SEAM = (0.55, 0.55, 0.55)


def grey(v):
    return (v, v, v)


def coat():
    # The body: a lathe from the hem up to the shoulders, wider at the hem.
    prof = [(0.0, -0.2), (0.34, -0.2), (0.35, -0.16), (0.33, 0.05), (0.31, 0.3), (0.31, 0.55), (0.29, 0.68), (0.22, 0.76), (0.12, 0.8), (0.0, 0.8)]
    body = lathe_y(prof, 28)
    reshape(body, lambda p: Vector((p.x * 1.06, p.y, p.z * (0.92 if p.z < 0 else 1.0))))
    body = mesh_object("coat-body", body)

    def col(q, n):
        g = game(q)
        nn = game(n)
        c = mix(FOLD, TINT, min(1.0, 0.55 + 0.5 * nn.y + 0.35 * max(0.0, nn.z)))
        if g.z > 0 and abs(g.x) < 0.012:
            c = SEAM  # the coat's opening down the front
        if g.z > 0.15 and 0.0 < g.y < 0.08 and 0.08 < abs(g.x) < 0.2:
            c = SEAM  # pocket flaps
        if g.y < -0.14:
            c = mix(c, SEAM, 0.5)  # a darker hem
        return mix(c, FOLD, 0.25 * max(0.0, fbm(q * 9, 1.0, 2)))

    paint(body, col)
    parts = [body]
    # The collar: a turned-up band round the neck.
    collar = mesh_object("collar", lathe_y([(0.17, 0.72), (0.23, 0.72), (0.24, 0.86), (0.21, 0.86), (0.18, 0.76)], 24))
    paint(collar, lambda q, n: mix(FOLD, TINT, 0.6 + 0.4 * max(0.0, game(n).y)))
    parts.append(collar)
    for side in (-1, 1):  # lapels: two raised triangles folded back on the chest
        bm = bmesh.new()
        pts = [(side * 0.02, 0.3), (side * 0.2, 0.68), (side * 0.06, 0.72)]
        top = [bm.verts.new(G(x, y, 0.3 + 0.01 * (1 if y > 0.5 else 0))) for x, y in pts]
        bot = [bm.verts.new(G(x, y, 0.27)) for x, y in pts]
        bm.faces.new(top if side > 0 else list(reversed(top)))
        bm.faces.new(list(reversed(bot)) if side > 0 else bot)
        for i in range(3):
            j = (i + 1) % 3
            f = [bot[i], bot[j], top[j], top[i]]
            bm.faces.new(f if side > 0 else list(reversed(f)))
        lapel = mesh_object("lapel", bm, smooth=False)
        for v in lapel.data.vertices:  # sit them on the coat's curve
            g = game(v.co)
            z = math.sqrt(max(0.0, 0.33**2 - g.x**2)) - (0.0 if g.z > 0.285 else 0.03)
            v.co = G(g.x, g.y, z)
        paint(lapel, lambda q, n: mix(FOLD, TINT, 0.75))
        parts.append(lapel)
    return join(parts, "warden-coat")


BRASS = hex_rgb("#e8d07a")


def trim():
    belt = mesh_object("belt", lathe_y([(0.33, 0.08), (0.36, 0.08), (0.365, 0.12), (0.36, 0.16), (0.33, 0.16)], 28))
    paint(belt, lambda q, n: mix(FOLD, TINT, 0.7 + 0.3 * max(0.0, game(n).y)))
    parts = [belt]
    for y in (0.28, 0.42, 0.56):
        b = mesh_object("button", ellipsoid((0.0, y, 0.315), (0.028, 0.028, 0.014), 10, 6))
        paint(b, lambda q, n: mix(FOLD, TINT, 0.6 + 0.4 * max(0.0, game(n).z)))
        parts.append(b)
    return join(parts, "warden-trim")


LEATHER = hex_rgb("#6b4a2e")
LEATHER_DARK = hex_rgb("#4a3020")
STRAP = hex_rgb("#5a3a22")
CANVAS = hex_rgb("#8a7a5a")


def box(center, size, bevel=0.02):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    c = Vector(center)
    sx, sy, sz = size
    for v in bm.verts:
        v.co = G(v.co.x * sx + c.x, v.co.z * sy + c.y, v.co.y * sz + c.z)
    obj = mesh_object("box", bm, smooth=False)
    if bevel:
        mod = obj.modifiers.new("bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 2
        from common import apply_modifiers

        apply_modifiers(obj)
    return obj


def gear():
    parts = []
    buckle = box((0, 0.12, 0.36), (0.11, 0.09, 0.025), 0.008)
    paint(buckle, lambda q, n: BRASS if abs(game(q).x) > 0.03 or abs(game(q).y - 0.12) > 0.025 else LEATHER_DARK)
    parts.append(buckle)
    pack = box((0, 0.38, -0.33), (0.42, 0.46, 0.22), 0.05)
    paint(pack, lambda q, n: mix(LEATHER_DARK, LEATHER, min(1.0, 0.5 + 0.5 * game(n).y)))
    parts.append(pack)
    pocket = box((0, 0.3, -0.45), (0.28, 0.18, 0.05), 0.02)
    paint(pocket, lambda q, n: LEATHER_DARK)
    flap = box((0, 0.5, -0.45), (0.3, 0.14, 0.04), 0.015)
    paint(flap, lambda q, n: STRAP)
    parts += [pocket, flap]
    roll = mesh_object("bedroll", tube([G(-0.24, 0.66, -0.33), G(0.24, 0.66, -0.33)], 0.08, None, sides=10, steps=1))
    paint(roll, lambda q, n: mix(CANVAS, hex_rgb("#a8986a"), 0.5 + 0.5 * math.sin(game(q).x * 40)))
    parts.append(roll)
    for side in (-1, 1):  # shoulder straps over the coat to the belt
        pts = [G(side * 0.14, 0.62, -0.2), G(side * 0.16, 0.76, 0.0), G(side * 0.14, 0.6, 0.3), G(side * 0.12, 0.2, 0.34)]
        strap = mesh_object("strap", tube(pts, 0.025, None, sides=4, steps=4))
        for v in strap.data.vertices:
            v.co.x = side * 0.13 + (v.co.x - side * 0.13) * 1.8  # flatter, wider
        paint(strap, lambda q, n: STRAP)
        parts.append(strap)
    return join(parts, "warden-gear")


def tails():
    parts = []
    for side in (-1, 1):
        pts = [G(side * 0.1, 0.0, 0.0), G(side * 0.11, -0.16, -0.03), G(side * 0.12, -0.32, -0.02)]
        t = mesh_object("tail", tube(pts, 0.09, lambda t: 1 - 0.25 * t, sides=8, steps=3))
        for v in t.data.vertices:  # flatten into a cloth panel
            g = game(v.co)
            v.co = G(side * 0.1 + (g.x - side * 0.1) * 0.95, g.y, -0.02 + (g.z + 0.02) * 0.2)
        paint(t, lambda q, n: mix(FOLD, TINT, 0.6 + 0.4 * max(0.0, -game(n).z)) if game(q).y > -0.3 else SEAM)
        parts.append(t)
    return join(parts, "warden-tail")


def sleeve():
    s = mesh_object("sleeve", tube([G(0, 0.06, 0), G(0, -0.12, 0.005), G(0, -0.3, 0.02)], 0.085, lambda t: 1 - 0.1 * t, sides=12, steps=3))
    paint(s, lambda q, n: mix(FOLD, TINT, 0.6 + 0.4 * max(0.0, game(n).y + 0.5)))
    cuff = mesh_object("cuff", tube([G(0, -0.25, 0.02), G(0, -0.31, 0.022)], 0.092, None, sides=12, steps=1))
    paint(cuff, lambda q, n: mix(FOLD, TINT, 0.85))
    shoulder = mesh_object("shoulder", ellipsoid((0, 0.04, 0), (0.1, 0.09, 0.1), 12, 8))
    paint(shoulder, lambda q, n: mix(FOLD, TINT, 0.7 + 0.3 * max(0.0, game(n).y)))
    return join([s, cuff, shoulder], "warden-sleeve")


GLOVE = hex_rgb("#6a4a36")


def glove():
    palm = mesh_object("palm", ellipsoid((0, -0.35, 0.02), (0.07, 0.085, 0.06), 12, 8))
    thumb = mesh_object("thumb", tube([G(0.04, -0.33, 0.05), G(0.06, -0.38, 0.08)], 0.025, None, sides=6, steps=1))
    for o in (palm, thumb):
        paint(o, lambda q, n: mix(hex_rgb("#4a3020"), GLOVE, min(1.0, 0.5 + 0.6 * game(n).y)))
    return join([palm, thumb], "warden-glove")


TROUSER = hex_rgb("#3a3440")
BOOT = hex_rgb("#4a3020")
SOLE = hex_rgb("#2a1a12")


def leg():
    t = mesh_object("trouser", tube([G(0, 0.04, 0), G(0, -0.15, 0.005), G(0, -0.3, 0)], 0.095, lambda t: 1 - 0.12 * t, sides=10, steps=3))
    paint(t, lambda q, n: mix(hex_rgb("#2a2430"), TROUSER, min(1.0, 0.55 + 0.5 * game(n).y)))
    boot = ellipsoid((0, -0.35, 0.04), (0.105, 0.085, 0.15), 14, 10)
    reshape(boot, lambda p: Vector((p.x, max(p.y, -0.42), p.z + 0.02 * max(0.0, p.z))))
    boot = mesh_object("boot", boot)

    def col(q, n):
        g = game(q)
        if g.y < -0.405:
            return SOLE
        c = mix(hex_rgb("#2e1e14"), BOOT, min(1.0, 0.5 + 0.6 * game(n).y))
        if g.z > 0.05 and abs(g.x) < 0.035 and math.sin(g.z * 120) > 0.3 and g.y > -0.36:
            c = hex_rgb("#c8b088")  # laces
        return c

    paint(boot, col)
    shaft = mesh_object("shaft", tube([G(0, -0.34, 0.0), G(0, -0.24, 0.0)], 0.1, None, sides=10, steps=1))
    paint(shaft, lambda q, n: BOOT)
    return join([t, boot, shaft], "warden-leg")


SKIN = hex_rgb("#f2d3b1")
CHEEK = hex_rgb("#f0b098")
HAIR = hex_rgb("#7a4a2a")


def head():
    h = mesh_object("face", ellipsoid((0, 0, 0), (0.25, 0.25, 0.24), 22, 16))

    def col(q, n):
        g = game(q)
        c = mix(hex_rgb("#d8b090"), SKIN, min(1.0, 0.6 + 0.5 * game(n).y + 0.3 * max(0.0, game(n).z)))
        for side in (-1, 1):
            d = math.hypot(g.x - side * 0.13, g.y + 0.05)
            if g.z > 0.15 and d < 0.05:
                c = mix(c, CHEEK, 0.7 * (1 - d / 0.05))
        if g.z > 0.2 and abs(g.x) < 0.06 and abs(g.y + 0.11 + 0.6 * g.x * g.x) < 0.008:
            c = hex_rgb("#8a4a3a")  # a small smile
        return c

    paint(h, col)
    parts = [h]
    nose = mesh_object("nose", ellipsoid((0, -0.04, 0.245), (0.045, 0.035, 0.035), 10, 6))
    paint(nose, lambda q, n: hex_rgb("#e2a888"))
    parts.append(nose)
    for side in (-1, 1):
        ear = mesh_object("ear", ellipsoid((side * 0.245, -0.01, 0.0), (0.035, 0.06, 0.045), 8, 6))
        paint(ear, lambda q, n: mix(SKIN, CHEEK, 0.4))
        eye = mesh_object("eye", ellipsoid((side * 0.085, 0.03, 0.225), (0.035, 0.04, 0.025), 10, 6))
        paint(eye, lambda q, n: hex_rgb("#1c1410") if game(n).y < 0.5 else hex_rgb("#4a3a30"))
        glint = mesh_object("glint", ellipsoid((side * 0.085 + 0.012, 0.045, 0.245), (0.01, 0.01, 0.006), 6, 4))
        paint(glint, lambda q, n: (1, 1, 1))
        brow = mesh_object("brow", tube([G(side * 0.05, 0.1, 0.22), G(side * 0.085, 0.112, 0.222), G(side * 0.12, 0.1, 0.21)], 0.012, None, sides=4, steps=2))
        paint(brow, lambda q, n: HAIR)
        parts += [ear, eye, glint, brow]
    # Hair: a fringe of curls under where the hat sits.
    for k in range(9):
        a = -1.2 + k * 0.3
        curl = mesh_object("curl", ellipsoid((math.sin(a) * 0.2, 0.17 - 0.03 * abs(a), math.cos(a) * 0.15), (0.07, 0.05, 0.06), 8, 6))
        paint(curl, lambda q, n: mix(hex_rgb("#5a3420"), HAIR, min(1.0, 0.5 + 0.6 * game(n).y)))
        parts.append(curl)
    back = ellipsoid((0, 0.06, -0.06), (0.255, 0.2, 0.22), 14, 10)
    reshape(back, lambda p: p if p.z < 0.05 else Vector((p.x, p.y, 0.05)))
    back = mesh_object("hair", back)
    paint(back, lambda q, n: mix(hex_rgb("#5a3420"), HAIR, min(1.0, 0.5 + 0.6 * game(n).y)))
    parts.append(back)
    return join(parts, "warden-head")


def hat():
    brim = []
    for k in range(13):
        r = 0.62 * k / 12
        brim.append((r, 0.025 + 0.06 * max(0.0, (r - 0.45) / 0.17) ** 2))  # turned up at the rim
    prof = [(0.0, -0.02)] + [(r, y - 0.04) for r, y in brim[1:]] + [(0.62, 0.11), (0.6, 0.12)] + [(r, y) for r, y in reversed(brim[1:-1])]
    prof = [(0.0, -0.02)] + [(r, y - 0.04) for r, y in brim[1:]] + [(r, y) for r, y in reversed(brim[1:])] + [(0.0, 0.025)]
    b = mesh_object("brim", lathe_y(prof, 36))
    paint(b, lambda q, n: mix(FOLD, TINT, 0.65 + 0.35 * max(0.0, game(n).y)))
    crown = lathe_y([(0.0, 0.02), (0.32, 0.02), (0.3, 0.12), (0.22, 0.26), (0.1, 0.33), (0.0, 0.3)], 28)
    reshape(crown, lambda p: Vector((p.x, p.y - 0.04 * math.exp(-((p.x / 0.08) ** 2)) * (p.y > 0.25), p.z)))  # a dent
    crown = mesh_object("crown", crown)
    paint(crown, lambda q, n: mix(FOLD, TINT, 0.6 + 0.4 * max(0.0, game(n).y + 0.3)))
    return join([b, crown], "warden-hat")


def hatband():
    band = mesh_object("band", lathe_y([(0.305, 0.02), (0.325, 0.02), (0.315, 0.09), (0.295, 0.09)], 28))
    paint(band, lambda q, n: TINT)
    return join([band], "warden-hatband")


def all_parts():
    return [coat(), trim(), gear(), tails(), sleeve(), glove(), leg(), head(), hat(), hatband()]


def main():
    import game_parts

    bpy.ops.wm.read_factory_settings(use_empty=True)
    game_parts.SHARED = game_parts.material("Vertex", rough=0.6, vcol=True)
    parts = all_parts()
    for o in parts:
        print(o.name, game_parts.triangles(o))
    game_parts.export_selected(parts, os.path.join(game_parts.OUT, "warden-parts.glb"))


if __name__ == "__main__":
    main()
