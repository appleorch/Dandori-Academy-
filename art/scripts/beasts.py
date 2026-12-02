"""The rest of the creatures, for src/game/rendering/EnemyMeshes.tsx: built by creatures.py into
the same creature-parts.glb.

Like the first creatures, each part sits in the frame its component in EnemyMeshes.tsx uses (game
terms: +Y up, facing +Z) at a radius of 1. What the game moves stays a separate part (legs swing
from the hip, jaws gape, wings flap round the body's long axis), and anything that glows (the
snuffer's feelers and belly, the knot's core, the lantern's light, the Warden's heart) is still
drawn by the game, so its glow and the hit flash work as before.

    snuffer-body       the velvety digger: body, tail, head, gaping mouth with fangs, eyes
    snuffer-leg        a short leg with digging claws, for a hip length of 1
    moth-body          a furry body, a ruff, feathered antennae
    moth-wing          the right wing (fore and hind) hinged at the body, eye-spotted; the
                       game mirrors it for the left
    grub-body          a fat curled larva in rings, its ringed mouth to the front
    shellback-shell    a glossy beetle's domed wing-cases over a pale underside, a head shield
    shellback-leg      a thin jointed leg, for a hip length of 1
    slug-body          a slug with a mantle, a frilled foot and eye-stalks
    slug-mouth         its round mouth, in the jaw group's frame
    newt-body          the newt's body, tail and orange crest, spotted
    newt-head          its wedge head and mouth, in the jaw group's frame (the eyes stay built-in)
    newt-leg           a short splayed leg with toes
    hedgehog-body      a round body under a coat of spines, a pointed snout and ears
    hedgehog-leg       a short leg
    mimic-stalk        the false Glowcap's stalk, with a frilled ring
    mimic-cap          its cap, in the jaw group's frame, gills and a ragged rim of teeth beneath
    waspnest-body      a papery nest in scalloped bands, a doorway, a twig through the top
    sparkwasp-body     a striped wasp with a sting (its wings stay built-in)
    galewing-body      the boss moth's furred body, ruff and plumed antennae
    galewing-wing      its right wing, broad and eye-spotted
    lanternroot-stump  the gnarled stump and roots the lantern grows from, and its calyx
    lanternroot-lantern the papery lantern husk in ribs (the game lights it)
    rootknot-knot      a gnarled knot of roots (its glowing core stays built-in)
    mirelord-crest     the Mirelord's gilded crest fins and its garland of pond weed, over the
                       newt it is drawn from
    hollowwarden-body  the clockwork Warden's brass barrel body, rivets, gears and arms
    hollowwarden-face  its clock face and bezel, in the face group's frame
    hollowwarden-leg   a riveted brass leg
"""

import math
import random

import bmesh
import bpy
from mathutils import Vector

from common import apply_modifiers, fbm, hex_rgb, join, lathe, mesh_object, mix, outward, paint, tube

from creatures import G, ellipsoid, ellipsoid_along_z, game, reshape, stout_leg


def lathe_y(profile, segments=16, center=(0, 0, 0)):
    """A lathe round the game's Y axis: profile points are (radius, game y)."""
    bm = lathe(profile, segments)
    c = Vector(center)
    for v in bm.verts:
        v.co = G(v.co.x + c.x, v.co.z + c.y, -v.co.y + c.z)
    return bm


def cone(base, tip, radius, sides=5):
    return tube([G(*base), G(*tip)], radius, lambda t: 1 - 0.95 * t, sides=sides, steps=1)


def fur(obj, dark, mid, light, scale=6.0):
    paint(obj, lambda q, n: mix(mix(dark, mid, min(1.0, 0.45 + 0.6 * game(n).y)), light, max(0.0, fbm(q * scale, 1.0, 2)) * 0.9))


# --- snuffer ---------------------------------------------------------------------------------

SN_FUR = hex_rgb("#ded3dc")
SN_DARK = hex_rgb("#a898a6")
SN_LIGHT = hex_rgb("#f4eef2")
SN_MOUTH = hex_rgb("#5a2636")
SN_TOOTH = hex_rgb("#fff6e6")


def snuffer_body():
    centre = Vector((0, 0.55, -0.3))
    bm = ellipsoid_along_z((0, 0.55, -0.3), (0.7, 0.62, 1.1), around=20, along=24)

    def shape(p):
        d = p - centre
        t = max(0.0, min(1.0, (d.z + 1.1) / 2.2))  # 0 at the tail end, 1 at the front
        k = (0.72 + 0.28 * t) * (1 + 0.04 * fbm(p * 7, 1.0, 2))
        return centre + Vector((d.x * k, d.y * k * (1.0 if d.y > 0 else 0.75), d.z))

    reshape(bm, shape)
    body = mesh_object("sn-body", bm)
    fur(body, SN_DARK, SN_FUR, SN_LIGHT, 7)
    tail = mesh_object("sn-tail", tube([G(0, 0.5, -1.3), G(0, 0.42, -1.65), G(0, 0.5, -2.0)], 0.2, lambda t: 1 - 0.85 * t, sides=8, steps=3))
    paint(tail, lambda q, n: mix(SN_DARK, hex_rgb("#d2c5cf"), 0.6))
    parts = [body, tail]
    # The head, as the built-in group at (0, 0.58, 0.85): broad and flat, a gaping mouth below.
    head = ellipsoid((0, 0.62, 0.85), (0.74, 0.48, 0.62), 20, 14)
    reshape(head, lambda p: Vector((p.x, p.y + 0.05 * max(0.0, p.z - 1.1), p.z + 0.08 * max(0.0, p.z - 1.0))))
    head = mesh_object("sn-head", head)

    def head_col(q, n):
        g = game(q)
        c = mix(mix(SN_DARK, SN_FUR, min(1.0, 0.5 + 0.6 * game(n).y)), SN_LIGHT, max(0.0, fbm(q * 7, 1.0, 2)))
        return mix(c, hex_rgb("#f0b8c4"), 0.6) if g.z > 1.38 and g.y > 0.55 else c  # a pink nose

    paint(head, head_col)
    parts.append(head)
    mouth = mesh_object("sn-mouth", ellipsoid((0, 0.42, 1.15), (0.58, 0.11, 0.38), 16, 8))
    paint(mouth, lambda q, n: SN_MOUTH)
    parts.append(mouth)
    for t in (-2, -1, 0, 1, 2):
        tooth = mesh_object("tooth", cone((t * 0.2, 0.52, 1.43 - abs(t) * 0.06), (t * 0.2, 0.36, 1.45 - abs(t) * 0.06), 0.05, 5))
        paint(tooth, lambda q, n: SN_TOOTH)
        parts.append(tooth)
    for side in (-1, 1):
        eye = mesh_object("eye", ellipsoid((side * 0.16, 0.73, 1.38), (0.045, 0.045, 0.045), 8, 6))
        paint(eye, lambda q, n: hex_rgb("#3a2030"))
        parts.append(eye)
    return join(parts, "snuffer-body")


def snuffer_leg():
    obj = stout_leg("snuffer-leg", 0.36, toes=4)
    paint(obj, lambda q, n: mix(hex_rgb("#cfc2cc"), hex_rgb("#f2e6d0"), 1.0 if game(q).y < -0.85 and game(q).z > 0.2 else 0.0))
    return obj


# --- moths -----------------------------------------------------------------------------------


def wing(name, span, chord, sweep, base, band, spot, edge, eye_at=0.62, thickness=0.025):
    """A right wing hinged at the origin, lying flat (game XZ), out to +X: a forewing and a
    rounded hindwing as one plate, painted with a darker band, an eye-spot and a pale edge."""
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=26, y_segments=16, size=0.5)
    for v in bm.verts:
        u = v.co.x + 0.5  # 0 at the hinge, 1 at the tip
        s = v.co.y * 2  # -1 at the back edge, 1 at the front
        e = math.sqrt(max(0.0, 1 - u**2.6)) * (0.75 + 0.25 * math.sin(math.pi * u))  # rounded tip
        front = (0.32 + 0.12 * u) * chord * e + sweep * u * u  # the forewing sweeps forward
        back = -(0.62 - 0.25 * u) * chord * e  # the hindwing bulges back near the body
        z = back + (front - back) * (s + 1) / 2
        x = 0.08 + u * span
        v.co = G(x, 0, z)
    obj = mesh_object(name + "-plate", bm, smooth=False)
    mod = obj.modifiers.new("solid", "SOLIDIFY")
    mod.thickness = thickness
    mod.offset = 0
    apply_modifiers(obj)
    eye = Vector((0.08 + eye_at * span, 0, 0.05))

    def col(q, n):
        g = game(q)
        d = math.hypot(g.x - eye.x, g.z - eye.z)
        r = math.hypot(g.x, g.z) / (span + 0.1)
        c = mix(base, band, 0.85 * math.exp(-(((r - 0.42) / 0.08) ** 2)))  # a dark band across
        c = mix(c, base, 0.25 * max(0.0, fbm(q * 9, 1.0, 2)))
        if d < 0.11 * span:
            c = spot if d > 0.05 * span else hex_rgb("#2a1d14")
        elif d < 0.15 * span:
            c = mix(c, band, 0.8)
        if r > 0.9:
            c = mix(c, edge, 0.7)
        return c

    paint(obj, col)
    return join([obj], name)


def moth_body():
    body = ellipsoid((0, 0, 0), (0.26, 0.26, 0.68), 14, 10)
    reshape(body, lambda p: p * (1 + 0.06 * fbm(p * 9, 1.0, 2)) + Vector((0, 0, 0)))
    body = mesh_object("m-body", body)
    paint(body, lambda q, n: mix(hex_rgb("#a88a5a"), hex_rgb("#e8d4a0"), max(0.0, min(1.0, 0.5 + 0.5 * math.sin(game(q).z * 18)))))
    ruff = mesh_object("m-ruff", ellipsoid((0, 0.04, 0.38), (0.32, 0.3, 0.2), 12, 8))
    fur(ruff, hex_rgb("#c8b080"), hex_rgb("#efe0b8"), hex_rgb("#fff6dc"), 10)
    parts = [body, ruff]
    for side in (-1, 1):  # feathered antennae: a stem with little barbs
        pts = [(side * 0.1, 0.18, 0.55), (side * 0.25, 0.42, 0.8), (side * 0.4, 0.5, 0.95)]
        stem = mesh_object("ant", tube([G(*p) for p in pts], 0.018, None, sides=4, steps=2))
        paint(stem, lambda q, n: hex_rgb("#5a4024"))
        parts.append(stem)
        for k in range(5):
            t = 0.25 + k * 0.15
            a = Vector(pts[0]).lerp(Vector(pts[2]), t)
            for s2 in (-1, 1):
                barb = mesh_object("barb", cone(tuple(a), (a.x + side * 0.04, a.y + 0.03, a.z + s2 * 0.09), 0.012, 3))
                paint(barb, lambda q, n: hex_rgb("#7a5a34"))
                parts.append(barb)
    return join(parts, "moth-body")


def galewing_body():
    body = ellipsoid((0, 0, 0), (0.29, 0.26, 0.72), 16, 12)
    reshape(body, lambda p: p * (1 + 0.08 * fbm(p * 8, 1.0, 2)))
    body = mesh_object("g-body", body)
    paint(body, lambda q, n: mix(hex_rgb("#3e3050"), hex_rgb("#6a5a82"), max(0.0, min(1.0, 0.5 + 0.5 * math.sin(game(q).z * 16)))))
    ruff = mesh_object("g-ruff", ellipsoid((0, 0.05, 0.4), (0.36, 0.32, 0.22), 14, 8))
    fur(ruff, hex_rgb("#5a4a6a"), hex_rgb("#9a8ab0"), hex_rgb("#d8ccec"), 10)
    parts = [body, ruff]
    for side in (-1, 1):  # plumes: long, curling feelers with wide barbs
        pts = [(side * 0.1, 0.18, 0.6), (side * 0.2, 0.5, 0.9), (side * 0.38, 0.62, 1.05)]
        stem = mesh_object("ant", tube([G(*p) for p in pts], 0.02, None, sides=4, steps=2))
        paint(stem, lambda q, n: hex_rgb("#2e2238"))
        parts.append(stem)
        for k in range(6):
            t = 0.2 + k * 0.13
            a = Vector(pts[0]).lerp(Vector(pts[2]), t)
            for s2 in (-1, 1):
                barb = mesh_object("barb", cone(tuple(a), (a.x + side * 0.05, a.y + 0.02, a.z + s2 * 0.12), 0.014, 3))
                paint(barb, lambda q, n: hex_rgb("#4a3a5a"))
                parts.append(barb)
    return join(parts, "galewing-body")


# --- grub ------------------------------------------------------------------------------------

GRUB = hex_rgb("#e8c9a8")
GRUB_DARK = hex_rgb("#b88e68")


def grub_body():
    # A curled larva: rings along a gentle arc from the head (front, high) to the tail (low, back).
    pts = [G(0, 0.48, 0.32), G(0, 0.52, 0.0), G(0, 0.45, -0.45), G(0, 0.32, -0.85), G(0.05, 0.22, -1.1)]
    bm = tube(pts, 0.58, lambda t: (1 - 0.45 * t) * (1 + 0.07 * math.cos(t * 9 * math.tau)), sides=16, steps=10)
    body = mesh_object("grub", bm)

    def col(q, n):
        g = game(q)
        ring = 0.5 + 0.5 * math.cos((g.z + 1.2) * 9 * math.tau / 1.6)
        return mix(mix(GRUB_DARK, GRUB, 0.55 + 0.4 * ring), hex_rgb("#f6e2c8"), max(0.0, game(n).y) * 0.35)

    paint(body, col)
    mouth = lathe_y([(0.0, -0.04), (0.18, -0.04), (0.27, 0.0), (0.22, 0.05), (0.12, 0.03), (0.0, 0.0)], 14)
    for v in mouth.verts:  # face forward: the lathe's axis (game Y) turned onto +Z
        g = game(v.co)
        v.co = G(g.x, 0.45 - g.z, 0.62 + g.y)
    mouth = mesh_object("mouth", mouth)
    paint(mouth, lambda q, n: hex_rgb("#5a2a2a") if math.hypot(game(q).x, game(q).y - 0.45) < 0.16 else hex_rgb("#8a4a3a"))
    head = mesh_object("head", ellipsoid((0, 0.47, 0.32), (0.56, 0.52, 0.36), 16, 10))
    paint(head, lambda q, n: mix(GRUB, hex_rgb("#f6e2c8"), max(0.0, game(n).y) * 0.35))
    parts = [body, head, mouth]
    for side in (-1, 1):
        jaw = mesh_object("mandible", tube([G(side * 0.2, 0.42, 0.6), G(side * 0.18, 0.36, 0.78), G(side * 0.06, 0.34, 0.84)], 0.05, lambda t: 1 - 0.7 * t, sides=5, steps=2))
        paint(jaw, lambda q, n: hex_rgb("#4a2a1a"))
        parts.append(jaw)
    return join(parts, "grub-body")


# --- shellback -------------------------------------------------------------------------------

SB_SHELL = hex_rgb("#2e5a3a")
SB_LIGHT = hex_rgb("#6aa878")
SB_DARK = hex_rgb("#183224")
SB_BELLY = hex_rgb("#e6c86a")


def shellback_shell():
    under = mesh_object("sb-under", ellipsoid((0, 0.32, 0), (0.8, 0.24, 1.0), 18, 10))
    paint(under, lambda q, n: mix(SB_BELLY, hex_rgb("#b8984a"), 0.4 * max(0.0, math.sin(game(q).z * 20))))
    bm = ellipsoid((0, 0.42, -0.05), (0.88, 0.5, 1.12), 28, 16)
    reshape(bm, lambda p: Vector((p.x, max(p.y, 0.34) + 0.05 * math.exp(-((p.x / 0.05) ** 2)) * (p.y > 0.6), p.z)))
    shell = mesh_object("sb-shell", bm)

    def col(q, n):
        g = game(q)
        nn = game(n)
        c = mix(SB_DARK, SB_SHELL, min(1.0, 0.3 + nn.y))
        c = mix(c, SB_LIGHT, 0.6 * max(0.0, nn.y - 0.5) * (0.6 + 0.4 * math.cos(g.x * 14)))  # ribbed sheen
        if abs(g.x) < 0.025 and g.z < 0.7:
            c = SB_DARK  # the seam between the wing cases
        return c

    paint(shell, col)
    shield = mesh_object("sb-head", ellipsoid((0, 0.46, 0.95), (0.42, 0.22, 0.28), 14, 8))
    paint(shield, lambda q, n: mix(SB_DARK, SB_SHELL, min(1.0, 0.4 + game(n).y)))
    parts = [under, shell, shield]
    for side in (-1, 1):
        horn = mesh_object("mandible", tube([G(side * 0.18, 0.38, 1.12), G(side * 0.22, 0.36, 1.32), G(side * 0.08, 0.34, 1.42)], 0.05, lambda t: 1 - 0.75 * t, sides=5, steps=2))
        paint(horn, lambda q, n: SB_DARK)
        parts.append(horn)
    return join(parts, "shellback-shell")


def shellback_leg():
    pts = [G(0, 0, 0), G(0.2, 0.05, 0), G(0.35, -0.3, 0.02), G(0.4, -0.9, 0.05), G(0.42, -1.0, 0.1)]
    obj = mesh_object("shellback-leg", tube(pts, 0.11, lambda t: 1 - 0.6 * t, sides=6, steps=3))
    paint(obj, lambda q, n: mix(hex_rgb("#1e2a20"), hex_rgb("#3e5a44"), max(0.0, game(n).y) * 0.6))
    return obj


# --- slug ------------------------------------------------------------------------------------

SLUG = hex_rgb("#9a7ab8")
SLUG_DARK = hex_rgb("#6a4a88")
SLUG_LIGHT = hex_rgb("#c8a8e0")


def slug_body():
    bm = ellipsoid_along_z((0, 0.32, -0.05), (0.62, 0.38, 1.25), around=20, along=24)
    reshape(bm, lambda p: Vector((p.x * (1 + 0.08 * math.cos(p.z * 12) * (p.y < 0.2)), max(p.y, 0.02), p.z)))
    body = mesh_object("sl-body", bm)

    def col(q, n):
        g = game(q)
        c = mix(SLUG_DARK, SLUG, min(1.0, 0.4 + game(n).y))
        c = mix(c, SLUG_LIGHT, 0.5 * max(0.0, fbm(q * 5, 1.0, 2)))
        if g.y < 0.12:
            c = mix(c, hex_rgb("#d8c0e8"), 0.6)  # the pale frill of the foot
        return c

    paint(body, col)
    mantle = mesh_object("mantle", ellipsoid((0, 0.55, 0.35), (0.48, 0.2, 0.55), 16, 8))
    paint(mantle, lambda q, n: mix(SLUG_DARK, SLUG_LIGHT, 0.3 + 0.4 * max(0.0, fbm(q * 9, 1.0, 2))))
    parts = [body, mantle]
    for side in (-1, 1):
        stalk = mesh_object("stalk", tube([G(side * 0.18, 0.55, 0.95), G(side * 0.24, 0.8, 1.05), G(side * 0.28, 0.98, 1.0)], 0.05, lambda t: 1 - 0.3 * t, sides=6, steps=2))
        knob = mesh_object("knob", ellipsoid((side * 0.28, 1.0, 1.0), (0.07, 0.07, 0.07), 8, 6))
        paint(stalk, lambda q, n: hex_rgb("#7a5a98"))
        paint(knob, lambda q, n: hex_rgb("#2a1a3a"))
        parts += [stalk, knob]
    return join(parts, "slug-body")


def slug_mouth():
    mouth = mesh_object("slug-mouth", ellipsoid((0, 0, 0), (0.3, 0.13, 0.19), 12, 8))
    paint(mouth, lambda q, n: hex_rgb("#2a1030") if game(q).z > 0.12 and abs(game(q).y) < 0.05 else hex_rgb("#4a2a5a"))
    return join([mouth], "slug-mouth")


# --- newt and the Mirelord -------------------------------------------------------------------

NEWT = hex_rgb("#3a8a78")
NEWT_DARK = hex_rgb("#245a50")
NEWT_BELLY = hex_rgb("#e8a040")
CREST = hex_rgb("#e86a3a")


def spots(q, n, base):
    if fbm(q * 6, 1.0, 2) > 0.28 and game(n).y > -0.2:
        return mix(base, hex_rgb("#1a3a34"), 0.75)
    return base


def newt_body():
    bm = ellipsoid_along_z((0, 0.3, 0), (0.52, 0.3, 1.2), around=18, along=22)
    body = mesh_object("nw-body", bm)
    paint(body, lambda q, n: spots(q, n, NEWT_BELLY if game(n).y < -0.4 else mix(NEWT_DARK, NEWT, min(1.0, 0.4 + game(n).y))))
    tail = mesh_object("nw-tail", tube([G(0, 0.3, -0.9), G(0.1, 0.25, -1.4), G(-0.05, 0.2, -1.9)], 0.24, lambda t: 1 - 0.92 * t, sides=10, steps=4))
    paint(tail, lambda q, n: spots(q, n, mix(NEWT_DARK, NEWT, min(1.0, 0.4 + game(n).y))))
    # A wavy crest from the neck to the tail.
    crest_pts = []
    for k in range(13):
        t = k / 12
        crest_pts.append(G(0, 0.6 - 0.25 * t + 0.07 * math.sin(t * 10), 0.6 - 2.2 * t))
    crest = mesh_object("crest", tube(crest_pts, 0.11, lambda t: 0.6 + 0.4 * abs(math.sin(t * 6 * math.pi)), sides=4, steps=3))
    for v in crest.data.vertices:  # flatten the tube into a fin
        v.co.x *= 0.25
    paint(crest, lambda q, n: mix(CREST, hex_rgb("#ffb05a"), max(0.0, game(q).y - 0.5) * 2))
    return join([body, tail, crest], "newt-body")


def newt_head():
    """In the jaw group's frame: the built-in cone pointing forward from the origin."""
    head = ellipsoid((0, 0.02, 0.05), (0.32, 0.17, 0.42), 16, 10)
    reshape(head, lambda p: Vector((p.x * (1 - 0.35 * max(0.0, p.z) / 0.45), p.y, p.z)))
    head = mesh_object("nw-head", head)

    def col(q, n):
        g = game(q)
        c = mix(NEWT_DARK, NEWT, min(1.0, 0.4 + game(n).y))
        if abs(g.y + 0.01) < 0.02 and g.z > 0.0:
            c = hex_rgb("#1a3a34")  # the mouth line
        if game(n).y < -0.5:
            c = NEWT_BELLY
        return c

    paint(head, col)
    return join([head], "newt-head")


def newt_leg():
    obj = stout_leg("newt-leg", 0.28, toes=4)
    paint(obj, lambda q, n: mix(NEWT_DARK, NEWT, 0.5) if game(q).y > -0.85 else hex_rgb("#245a50"))
    return obj


GOLD = hex_rgb("#d8b04a")
GOLD_DARK = hex_rgb("#8a6a20")
WEED = hex_rgb("#4a7a3a")


def mirelord_crest():
    parts = []
    for along in (-0.5, 0.0, 0.5):  # three gilded fins along the back, the built-in cones' places
        fin = lathe_y([(0.0, 0.52), (0.16, 0.52), (0.12, 0.7), (0.04, 0.95), (0.0, 1.02)], 6, center=(0, 0, along))
        fin = mesh_object("fin", fin, smooth=False)
        for v in fin.data.vertices:
            v.co.x *= 0.45
        paint(fin, lambda q, n: mix(GOLD_DARK, GOLD, min(1.0, 0.5 + 0.7 * game(n).y)))
        parts.append(fin)
    # A garland of pond weed slung over the shoulder, with trailing fronds.
    loop = [G(0.32 * math.cos(a) + 0.12, 0.45 + 0.28 * math.sin(a), 0.25 + 0.1 * math.sin(2 * a)) for a in (i / 16 * math.pi for i in range(17))]
    garland = mesh_object("garland", tube(loop, 0.06, lambda t: 0.8 + 0.3 * math.sin(t * 20), sides=5, steps=1))
    paint(garland, lambda q, n: mix(WEED, hex_rgb("#7aa84a"), max(0.0, fbm(q * 8, 1.0, 2))))
    parts.append(garland)
    rnd = random.Random(4)
    for k in range(5):
        a = 0.3 + k * 0.6
        top = loop[int(a / math.pi * 16)]
        g = game(top)
        frond = mesh_object("frond", tube([top, G(g.x + rnd.uniform(-0.05, 0.05), g.y - 0.2, g.z + 0.03), G(g.x, g.y - 0.32, g.z + 0.06)], 0.035, lambda t: 1 - 0.7 * t, sides=4, steps=2))
        paint(frond, lambda q, n: hex_rgb("#5a8a3a"))
        parts.append(frond)
    return join(parts, "mirelord-crest")


# --- hedgehog --------------------------------------------------------------------------------

HH_BODY = hex_rgb("#7a5a40")
HH_FACE = hex_rgb("#c8a888")
HH_SPINE = hex_rgb("#e8d8b0")
HH_SPINE_DARK = hex_rgb("#6a5038")


def hedgehog_body():
    body = mesh_object("hh-body", ellipsoid((0, 0.55, -0.05), (0.7, 0.62, 0.78), 18, 12))
    fur(body, hex_rgb("#5a4030"), HH_BODY, hex_rgb("#9a7a58"), 8)
    snout = mesh_object("snout", tube([G(0, 0.48, 0.5), G(0, 0.44, 0.78), G(0, 0.4, 0.95)], 0.24, lambda t: 1 - 0.75 * t, sides=10, steps=3))
    paint(snout, lambda q, n: HH_FACE)
    nose = mesh_object("nose", ellipsoid((0, 0.4, 0.97), (0.06, 0.05, 0.05), 8, 6))
    paint(nose, lambda q, n: hex_rgb("#2a1d14"))
    parts = [body, snout, nose]
    for side in (-1, 1):
        ear = mesh_object("ear", ellipsoid((side * 0.3, 0.86, 0.45), (0.09, 0.1, 0.05), 8, 6))
        paint(ear, lambda q, n: hex_rgb("#a8806a"))
        parts.append(ear)
    rnd = random.Random(7)
    centre = Vector((0, 0.55, -0.05))
    count = 0
    for i in range(400):
        # Spines over the back and sides, sweeping back: none on the face or the belly.
        u = rnd.uniform(-1, 1)
        a = rnd.uniform(0, math.tau)
        d = Vector((math.sqrt(1 - u * u) * math.cos(a), u, math.sqrt(1 - u * u) * math.sin(a)))
        if d.y < -0.15 or (d.z > 0.45 and d.y < 0.55):
            continue
        base = centre + Vector((d.x * 0.68, d.y * 0.6, d.z * 0.76))
        out = (d + Vector((0, 0.25, -0.8))).normalized()
        tip = base + out * rnd.uniform(0.32, 0.45)
        spine = mesh_object("spine", cone(tuple(base), tuple(tip), 0.045, 3), smooth=False)
        paint(spine, lambda q, n, b=base: mix(HH_SPINE_DARK, HH_SPINE, min(1.0, (game(q) - b).length / 0.3)))
        parts.append(spine)
        count += 1
        if count >= 150:
            break
    return join(parts, "hedgehog-body")


def hedgehog_leg():
    obj = stout_leg("hedgehog-leg", 0.3, toes=3)
    paint(obj, lambda q, n: hex_rgb("#5a4030") if game(q).y > -0.85 else hex_rgb("#c8a888"))
    return obj


# --- mimic -----------------------------------------------------------------------------------

STALK = hex_rgb("#efe4c8")
CAP = hex_rgb("#9adf6a")


def mimic_stalk():
    stalk = mesh_object("mm-stalk", lathe_y([(0.0, 0.0), (0.3, 0.0), (0.27, 0.06), (0.22, 0.35), (0.19, 0.6), (0.2, 0.82), (0.0, 0.82)], 14))
    paint(stalk, lambda q, n: mix(STALK, hex_rgb("#c8b898"), max(0.0, fbm(q * 10, 1.0, 2))))
    ring = mesh_object("ring", lathe_y([(0.18, 0.5), (0.34, 0.44), (0.32, 0.4), (0.18, 0.46)], 16))
    paint(ring, lambda q, n: hex_rgb("#e0d4b4"))
    return join([stalk, ring], "mimic-stalk")


def mimic_cap():
    """In the jaw group's frame (the built-in squashed half-sphere, 0.7 across, at the origin)."""
    cap = lathe_y([(0.0, 0.42), (0.3, 0.38), (0.55, 0.26), (0.72, 0.08), (0.74, 0.0), (0.66, -0.03), (0.0, -0.01)], 24)
    cap = mesh_object("mm-cap", cap)

    def col(q, n):
        g = game(q)
        if game(n).y < -0.5:
            return mix(hex_rgb("#d8c8a0"), hex_rgb("#a89870"), 0.5 + 0.5 * math.cos(math.atan2(g.z, g.x) * 30))  # gills
        c = mix(hex_rgb("#6aa84a"), CAP, min(1.0, 0.4 + game(n).y))
        return mix(c, hex_rgb("#e8f4b0"), 0.8) if fbm(q * 4, 1.0, 2) > 0.3 else c

    paint(cap, col)
    parts = [cap]
    for k in range(12):  # the giveaway: a ragged rim of teeth under the cap
        a = k / 12 * math.tau
        r = 0.62
        tooth = mesh_object("tooth", cone((math.cos(a) * r, -0.01, math.sin(a) * r), (math.cos(a) * r * 0.95, -0.14, math.sin(a) * r * 0.95), 0.045, 4))
        paint(tooth, lambda q, n: hex_rgb("#fff6e6"))
        parts.append(tooth)
    return join(parts, "mimic-cap")


# --- wasps -----------------------------------------------------------------------------------

PAPER = hex_rgb("#cbb89a")
PAPER_DARK = hex_rgb("#9a8668")


def waspnest_body():
    prof = []
    for k in range(25):
        y = 0.0 + k * 0.075
        r = 0.78 * math.sin(math.pi * min(1.0, (y + 0.15) / 2.0)) ** 0.8
        r *= 1 + 0.06 * math.cos(k * math.pi / 1.5)  # scalloped bands
        prof.append((max(0.02, r), y))
    prof = [(0.0, 0.0)] + prof + [(0.0, prof[-1][1] + 0.02)]
    nest = mesh_object("nest", lathe_y(prof, 20))

    def col(q, n):
        g = game(q)
        band = 0.5 + 0.5 * math.cos(g.y / 0.075 * math.pi / 1.5)
        c = mix(PAPER_DARK, PAPER, 0.4 + 0.5 * band)
        c = mix(c, hex_rgb("#e0d0b0"), 0.35 * max(0.0, fbm(q * 12, 1.0, 2)))
        if math.hypot(g.x, g.y - 0.7) < 0.2 and g.z > 0.4:
            c = hex_rgb("#2a1d14")  # the doorway
        return c

    paint(nest, col)
    twig = mesh_object("twig", tube([G(-0.5, 1.75, 0.1), G(0, 1.82, 0), G(0.55, 1.9, -0.05)], 0.06, lambda t: 1 - 0.4 * t, sides=6, steps=2))
    paint(twig, lambda q, n: hex_rgb("#5a3a20"))
    return join([nest, twig], "waspnest-body")


def sparkwasp_body():
    body = ellipsoid((0, 0, 0.12), (0.22, 0.22, 0.3), 12, 8)
    body = mesh_object("thorax", body)
    paint(body, lambda q, n: hex_rgb("#3a2a14"))
    abdomen = ellipsoid((0, -0.02, -0.38), (0.28, 0.27, 0.42), 14, 10)
    abdomen = mesh_object("abdomen", abdomen)
    paint(abdomen, lambda q, n: hex_rgb("#f0c83a") if math.cos((game(q).z + 0.38) * 22) > -0.2 else hex_rgb("#2a1d14"))
    head = mesh_object("head", ellipsoid((0, 0.04, 0.48), (0.18, 0.16, 0.15), 12, 8))
    paint(head, lambda q, n: hex_rgb("#f0c83a") if game(n).z < 0.6 else hex_rgb("#2a1d14"))
    sting = mesh_object("sting", cone((0, -0.04, -0.78), (0, -0.07, -0.98), 0.05, 5))
    paint(sting, lambda q, n: hex_rgb("#1a120a"))
    parts = [body, abdomen, head, sting]
    for side in (-1, 1):
        ant = mesh_object("ant", tube([G(side * 0.06, 0.14, 0.56), G(side * 0.14, 0.3, 0.66), G(side * 0.2, 0.34, 0.8)], 0.015, None, sides=4, steps=2))
        paint(ant, lambda q, n: hex_rgb("#2a1d14"))
        parts.append(ant)
    return join(parts, "sparkwasp-body")


# --- roots -----------------------------------------------------------------------------------

BARK = hex_rgb("#4a3524")
BARK_DARK = hex_rgb("#2a1e14")
BARK_LIGHT = hex_rgb("#7a5a3a")
HUSK = hex_rgb("#e3a03a")


def bark(obj):
    paint(obj, lambda q, n: mix(mix(BARK_DARK, BARK, min(1.0, 0.5 + 0.5 * game(n).y)), BARK_LIGHT, max(0.0, fbm(q * 9, 1.0, 2)) * 0.8))


def lanternroot_stump():
    stump = lathe_y([(0.0, 0.0), (0.58, 0.0), (0.48, 0.15), (0.36, 0.45), (0.3, 0.8), (0.0, 0.8)], 10)
    reshape(stump, lambda p: p + Vector((0.05 * fbm(p * 3, 1.0, 2), 0, 0.05 * fbm(p * 3 + Vector((5, 0, 0)), 1.0, 2))))
    stump = mesh_object("stump", stump, smooth=False)
    bark(stump)
    parts = [stump]
    for k in range(5):  # roots splaying out over the ground
        a = k / 5 * math.tau + 0.3
        root = mesh_object("root", tube([G(math.cos(a) * 0.35, 0.25, math.sin(a) * 0.35), G(math.cos(a) * 0.7, 0.08, math.sin(a) * 0.7), G(math.cos(a + 0.2) * 0.95, 0.02, math.sin(a + 0.2) * 0.95)], 0.12, lambda t: 1 - 0.75 * t, sides=6, steps=3), smooth=False)
        bark(root)
        parts.append(root)
    calyx = mesh_object("calyx", lathe_y([(0.0, 1.95), (0.26, 1.98), (0.12, 2.15), (0.05, 2.3), (0.0, 2.32)], 8, center=(0, 0, 0)), smooth=False)
    paint(calyx, lambda q, n: hex_rgb("#5b3a1e"))
    parts.append(calyx)
    return join(parts, "lanternroot-stump")


def lanternroot_lantern():
    """The husk at (0, 1.25, 0) as the built-in sphere: ten papery ribs, a pointed top."""
    prof = []
    for k in range(17):
        t = k / 16
        prof.append((0.75 * math.sin(math.pi * t) ** 0.9, 1.25 - 0.86 + t * 1.72))
    husk = mesh_object("husk", lathe_y(prof, 30))
    for v in husk.data.vertices:
        g = game(v.co)
        a = math.atan2(g.z, g.x)
        k = 1 - 0.1 * (0.5 - 0.5 * math.cos(a * 10))  # ten ribs
        v.co = G(g.x * k, g.y, g.z * k)
    paint(husk, lambda q, n: mix(hex_rgb("#c87a2a"), HUSK, 0.5 + 0.5 * math.cos(math.atan2(game(q).z, game(q).x) * 10)))
    return join([husk], "lanternroot-lantern")


def rootknot_knot():
    parts = []
    rnd = random.Random(11)
    for k in range(7):  # a tangle of thick roots looping round each other
        a = k / 7 * math.tau
        pts = []
        for s in range(6):
            t = s / 5
            r = 0.55 * math.sin(math.pi * t) + 0.15
            b = a + t * 2.2
            pts.append(G(math.cos(b) * r, 0.05 + t * 0.95 + rnd.uniform(-0.05, 0.05), math.sin(b) * r))
        root = mesh_object("root", tube(pts, 0.17, lambda t: 1 - 0.35 * abs(t - 0.5) * 2, sides=6, steps=3), smooth=False)
        bark(root)
        parts.append(root)
    base = mesh_object("base", ellipsoid((0, 0.25, 0), (0.6, 0.3, 0.6), 10, 6), smooth=False)
    bark(base)
    parts.append(base)
    return join(parts, "rootknot-knot")


# --- the Hollow Warden -----------------------------------------------------------------------

BRASS = hex_rgb("#b8863a")
BRASS_LIGHT = hex_rgb("#e8c070")
BRASS_DARK = hex_rgb("#6a4a1e")
IRON = hex_rgb("#3a3028")


def brass(obj, rivets_every=None):
    def col(q, n):
        c = mix(BRASS_DARK, BRASS, min(1.0, 0.45 + 0.6 * game(n).y))
        c = mix(c, BRASS_LIGHT, 0.35 * max(0.0, fbm(q * 3, 1.0, 2)))
        return mix(c, BRASS_DARK, 0.4 * max(0.0, fbm(q * 14, 1.0, 1)))  # tarnish

    paint(obj, col)


def gear(center, radius, teeth, thickness, axis="z"):
    prof_r = []
    for k in range(teeth * 2):
        prof_r.append(radius * (1.0 if k % 2 == 0 else 0.82))
    bm = bmesh.new()
    top = []
    bot = []
    for k, r in enumerate(prof_r):
        a = k / len(prof_r) * math.tau
        x, y = math.cos(a) * r, math.sin(a) * r
        top.append(bm.verts.new((x, y, thickness / 2)))
        bot.append(bm.verts.new((x, y, -thickness / 2)))
    bm.faces.new(top)
    bm.faces.new(list(reversed(bot)))
    for i in range(len(top)):
        j = (i + 1) % len(top)
        bm.faces.new([bot[i], bot[j], top[j], top[i]])
    c = Vector(center)
    for v in bm.verts:
        x, y, z = v.co
        p = Vector((x, y, z)) if axis == "z" else Vector((z, y, x))
        v.co = G(p.x + c.x, p.y + c.y, p.z + c.z)
    obj = mesh_object("gear", bm, smooth=False)
    outward(obj)
    return obj


def hollowwarden_body():
    barrel = lathe_y([(0.0, 0.82), (0.64, 0.82), (0.66, 0.9), (0.58, 1.0), (0.54, 1.5), (0.5, 2.1), (0.56, 2.18), (0.5, 2.24), (0.0, 2.24)], 24)
    barrel = mesh_object("barrel", barrel)
    brass(barrel)
    parts = [barrel]
    for y in (1.05, 1.95):  # iron hoops, studded with rivets
        hoop = mesh_object("hoop", lathe_y([(0.57 - (y - 1.05) * 0.04, y - 0.04), (0.6 - (y - 1.05) * 0.04, y - 0.04), (0.6 - (y - 1.05) * 0.04, y + 0.04), (0.57 - (y - 1.05) * 0.04, y + 0.04)], 24))
        paint(hoop, lambda q, n: IRON)
        parts.append(hoop)
        for k in range(14):
            a = k / 14 * math.tau
            rr = 0.6 - (y - 1.05) * 0.04
            rivet = mesh_object("rivet", ellipsoid((math.cos(a) * rr, y, math.sin(a) * rr), (0.03, 0.03, 0.03), 6, 4))
            paint(rivet, lambda q, n: BRASS_LIGHT)
            parts.append(rivet)
    # Gears showing through a window on the back, and one on each shoulder.
    for c, r, t, ax in (((0, 1.5, -0.5), 0.22, 10, "z"), ((0.15, 1.3, -0.48), 0.13, 8, "z"), ((0.6, 2.05, 0), 0.18, 9, "x"), ((-0.6, 2.05, 0), 0.18, 9, "x")):
        g = gear(c, r, t, 0.06, ax)
        brass(g)
        parts.append(g)
    for side in (-1, 1):  # arms: hanging brass pipes with a ball joint and a clamp hand
        sh = (side * 0.62, 1.95, 0)
        arm = mesh_object("arm", tube([G(*sh), G(side * 0.85, 1.5, 0.05), G(side * 0.9, 1.0, 0.1)], 0.11, lambda t: 1 - 0.15 * t, sides=10, steps=3))
        brass(arm)
        ball = mesh_object("joint", ellipsoid((side * 0.84, 1.5, 0.05), (0.14, 0.14, 0.14), 10, 8))
        paint(ball, lambda q, n: IRON)
        parts += [arm, ball]
        for f in (-1, 1):
            claw = mesh_object("claw", tube([G(side * 0.9, 1.0, 0.1), G(side * (0.92 + 0.06 * f), 0.88, 0.1 + 0.08 * f), G(side * 0.9, 0.78, 0.1 + 0.04 * f)], 0.05, lambda t: 1 - 0.6 * t, sides=5, steps=2))
            paint(claw, lambda q, n: IRON)
            parts.append(claw)
    key = mesh_object("key", tube([G(0, 1.6, -0.45), G(0, 1.6, -0.9)], 0.05, None, sides=6, steps=1))
    cross = mesh_object("cross", tube([G(-0.26, 1.6, -0.9), G(0.26, 1.6, -0.9)], 0.04, None, sides=5, steps=1))
    paint(cross, lambda q, n: BRASS_DARK)
    parts.append(cross)
    paint(key, lambda q, n: BRASS_DARK)
    bow = mesh_object("bow", tube([G(0.25 * math.cos(a), 1.6 + 0.2 * math.sin(a), -0.9) for a in (i / 12 * math.tau for i in range(13))], 0.04, None, sides=5, steps=1))
    brass(bow)
    parts += [key, bow]
    return join(parts, "hollowwarden-body")


def hollowwarden_face():
    """In the face group's frame at (0, 2.45, 0): a dial facing +Z, a bezel and twelve marks."""
    dial = lathe_y([(0.0, -0.125), (0.5, -0.125), (0.5, 0.125), (0.0, 0.125)], 32)
    for v in dial.verts:
        g = game(v.co)
        v.co = G(g.x, g.z, g.y)  # turn the disc to face +Z
    dial = mesh_object("dial", dial)
    paint(dial, lambda q, n: hex_rgb("#efe4c8") if game(n).z > 0.5 and math.hypot(game(q).x, game(q).y) < 0.44 else BRASS)
    bezel = lathe_y([(0.46, -0.1), (0.56, -0.1), (0.58, 0.0), (0.56, 0.16), (0.46, 0.16), (0.46, 0.13), (0.53, 0.13), (0.53, -0.07)], 32)
    for v in bezel.verts:
        g = game(v.co)
        v.co = G(g.x, g.z, g.y)
    bezel = mesh_object("bezel", bezel)
    brass(bezel)
    parts = [dial, bezel]
    for k in range(12):
        a = k / 12 * math.tau
        mark = mesh_object("mark", ellipsoid((math.sin(a) * 0.38, math.cos(a) * 0.38, 0.13), (0.025, 0.05 if k % 3 == 0 else 0.03, 0.01), 6, 4))
        for v in mark.data.vertices:  # point each mark at the centre
            g = game(v.co)
            c = Vector((math.sin(a) * 0.38, math.cos(a) * 0.38))
            lx, ly = g.x - c.x, g.y - c.y
            ca, sa = math.cos(-a), math.sin(-a)
            v.co = G(c.x + lx * ca - ly * sa, c.y + lx * sa + ly * ca, g.z)
        paint(mark, lambda q, n: hex_rgb("#2a1d14"))
        parts.append(mark)
    return join(parts, "hollowwarden-face")


def hollowwarden_leg():
    pts = [G(0, 0.05, 0), G(0, -0.5, 0.04), G(0, -0.9, 0.0)]
    leg = mesh_object("hw-leg", tube(pts, 0.15, lambda t: 1 - 0.2 * t, sides=10, steps=2))
    brass(leg)
    knee = mesh_object("knee", ellipsoid((0, -0.48, 0.04), (0.19, 0.17, 0.19), 10, 8))
    paint(knee, lambda q, n: IRON)
    foot = mesh_object("foot", ellipsoid((0, -0.94, 0.1), (0.24, 0.08, 0.32), 10, 6))
    paint(foot, lambda q, n: IRON)
    return join([leg, knee, foot], "hollowwarden-leg")


def all_parts():
    return [
        snuffer_body(), snuffer_leg(),
        moth_body(), wing("moth-wing", 1.45, 1.0, 0.25, hex_rgb("#cdb47e"), hex_rgb("#8a6a3e"), hex_rgb("#f0d890"), hex_rgb("#efe0b8")),
        grub_body(),
        shellback_shell(), shellback_leg(),
        slug_body(), slug_mouth(),
        newt_body(), newt_head(), newt_leg(), mirelord_crest(),
        hedgehog_body(), hedgehog_leg(),
        mimic_stalk(), mimic_cap(),
        waspnest_body(), sparkwasp_body(),
        galewing_body(), wing("galewing-wing", 1.7, 1.15, 0.35, hex_rgb("#7a5a9a"), hex_rgb("#4a3060"), hex_rgb("#ffcf6a"), hex_rgb("#c8b0e0"), eye_at=0.6, thickness=0.03),
        lanternroot_stump(), lanternroot_lantern(), rootknot_knot(),
        hollowwarden_body(), hollowwarden_face(), hollowwarden_leg(),
    ]
