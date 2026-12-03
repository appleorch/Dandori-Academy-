"""The field's fixtures and hauls, written into field-parts.glb.

    kiln-legs, kiln-dome, kiln-chimney         the Kiln (Terrain.tsx), also the kind Kilns (KindKilns.tsx)
    beacon-pillar, beacon-bowl                 a beacon (Beacons.tsx)
    telescope-tripod, -tube, -trim             the Observatory's telescope (Telescope.tsx)
    coil-pylon, coil-wire, vent-grate          the spark coils and flame vents (HazardMeshes.tsx)
    haul-*                                     the things Sproutlings carry home (CarryableMeshes.tsx),
                                               built at radius 1

Every part carries shading only (near white) unless it is a `-detail` part; the game tints it
with the colour its built-in shape used, so a painted Kiln or a kind's colour still shows. Each is
built in the frame the game draws it in, written in game coordinates (Y up) with three.js's
conventions, as in relics.py.

    python art/scripts/field_parts.py
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy  # noqa: E402,F401  (bpy first: it makes bmesh importable)
import bmesh  # noqa: E402
from mathutils import Vector  # noqa: E402

from common import fbm, reset  # noqa: E402
import game_parts  # noqa: E402
from relics import Relic, box, cone, cylinder, lathe_y, mat, sphere, torus, srgb  # noqa: E402

LEG_ANGLES = [0, math.tau / 3, 2 * math.tau / 3]


def shade(base=0.88, top=0.1, grain=0.06, scale=4.0):
    """Near-white shading: paler on top (Blender Z), a little mottled."""

    def f(p, n):
        c = base + top * n.z + grain * fbm(p, scale)
        return (max(0.0, min(1.0, c)),) * 3

    return f


def wood(p, n):
    # Long grain along the leg: stretched noise, so it reads as wood not stone.
    g = fbm(Vector((p.x * 9, p.y * 9, p.z * 1.2)), 1.0)
    c = 0.84 + 0.1 * n.z + 0.12 * g
    return (max(0.0, min(1.0, c)),) * 3


def stone(p, n):
    c = 0.82 + 0.12 * n.z + 0.1 * fbm(p, 3.0) + 0.05 * fbm(p, 11.0)
    return (max(0.0, min(1.0, c)),) * 3


def flat(rgb):
    def f(p, n):
        k = 0.88 + 0.12 * max(0.0, n.z)
        return tuple(min(1.0, c * k) for c in rgb)

    return f


def bumpy(bm, amount, scale, seed=0.0):
    """Pushes every vertex out along its direction from the centre by noise: a hand-made wobble."""
    for v in bm.verts:
        d = v.co.length
        if d > 1e-6:
            v.co *= 1 + amount * fbm(v.co * scale + Vector((seed, seed * 0.5, 0)), 1.0, 2)
    return bm


# ---------------------------------------------------------------------------------------------
# The Kiln.


def kiln():
    K = Relic("kiln", prefix="kiln")
    for angle in LEG_ANGLES:
        # Feet splayed out, tops in under the glowing band (the built-in legs lean the other way).
        place = mat((math.sin(angle) * 1.5, 1.15, math.cos(angle) * 1.5), (-math.cos(angle) * 0.25, 0, math.sin(angle) * 0.25))
        leg = cylinder(0.13, 0.2, 2.3, 10)
        for v in leg.verts:  # a little crooked, as a branch would be
            v.co.x += 0.03 * math.sin(v.co.y * 2.2 + angle)
            v.co.z += 0.03 * math.cos(v.co.y * 1.7 + angle)
        K.add("legs", leg, place, wood)
        K.add("legs", sphere(0.27, 12, 6, scale=(1, 0.45, 1)), place @ mat((0, -1.1, 0)), wood)
        for y in (0.55, -0.35):  # bindings round the leg
            K.add("legs", torus(0.165 + (0.02 if y < 0 else 0), 0.035, 6, 14), place @ mat((0, y, 0), (math.pi / 2, 0, 0)), shade(0.7, 0.1))
    # The dome: built up of clay coils, smoothed but not quite, on a flat lip.
    # Twelve coils, each a rounded roll of clay with a groove between it and the next.
    COILS = 12

    def coil_at(t):
        return abs(math.sin(t / (math.pi / 2) * COILS * math.pi))

    prof = []
    steps = COILS * 6
    for k in range(steps + 1):
        t = k / steps * math.pi / 2  # elevation
        r = 1.53 + 0.04 * coil_at(t) ** 0.5
        prof.append((r * math.cos(t), r * math.sin(t)))
    prof[-1] = (0, prof[-1][1])
    prof = [(0, 0)] + prof
    dome = lathe_y(prof, 48)
    bumpy(dome, 0.01, 2.5, 3.0)

    def clay(p, n):
        # Blender frame: dome base at z 2.5. Grooves dark, rolls light, a scorch low down.
        h = max(0.0, min(1.0, (p.z - 2.5) / 1.57))
        roll = coil_at(math.asin(h)) ** 0.7
        c = 0.66 + 0.3 * roll + 0.06 * n.z + 0.06 * fbm(p, 6.0) - 0.12 * max(0.0, 0.2 - h) / 0.2
        return (max(0.0, min(1.0, c)),) * 3

    K.add("dome", dome, mat((0, 2.5, 0)), clay)
    # Four lugs round the dome, as a potter leaves to lift it by.
    for i in range(4):
        a = i / 4 * math.tau + math.pi / 4
        t = 0.45
        pos = (math.sin(a) * 1.55 * math.cos(t), 2.5 + 1.55 * math.sin(t), math.cos(a) * 1.55 * math.cos(t))
        K.add("dome", torus(0.16, 0.05, 6, 12, math.pi), mat(pos, (0, a, 0)) @ mat(rot=(0, math.pi / 2, 0)) @ mat(rot=(0, 0, -math.pi / 2 + t)), clay)
    # The collar the chimney stands in.
    K.add("dome", cylinder(0.5, 0.62, 0.14, 24, bevel=0.04), mat((0, 2.5 + 1.5, 0)), clay)
    # The chimney: courses of fired brick, a flared cap.
    chim = []
    for k in range(5):
        y0 = -0.4 + k * 0.16
        r0 = 0.38 - (0.1 * (k / 5))
        chim += [(r0, y0 + 0.01), (r0 + 0.02, y0 + 0.03), (r0 + 0.02, y0 + 0.13), (r0, y0 + 0.15)]
    chim = [(0, -0.4)] + chim + [(0.36, 0.4), (0.4, 0.42), (0.4, 0.5), (0.24, 0.5), (0.22, 0.3), (0, 0.3)]
    K.add("chimney", lathe_y(chim, 16), mat((0, 3.95, 0)), shade(0.86, 0.1, 0.06, 5.0))
    return K


# ---------------------------------------------------------------------------------------------
# A beacon: a stone pillar of three courses on a plinth, an iron brazier on top.


def beacon():
    B = Relic("beacon", prefix="beacon")
    courses = [(0.0, 0.18, 0.78, 0.76), (0.18, 0.45, 0.66, 0.62), (0.45, 0.72, 0.6, 0.55), (0.72, 0.98, 0.54, 0.48)]
    for i, (y0, y1, rb, rt) in enumerate(courses):
        block = cylinder(rt, rb, y1 - y0 - 0.02, 8, bevel=0.03)
        bumpy(block, 0.025, 3.0, i * 1.7)
        B.add("pillar", block, mat((0, (y0 + y1) / 2, 0), (0, i * 0.2, 0)), stone)
    bowl = lathe_y([(0, 0.0), (0.5, 0.0), (0.56, 0.04), (0.82, 0.32), (0.9, 0.36), (0.9, 0.42), (0.84, 0.42), (0.74, 0.34), (0.0, 0.3)], 24)
    B.add("bowl", bowl, mat((0, 0.95, 0)), shade(0.82, 0.12, 0.08, 6.0))
    for i in range(4):  # iron straps down the bowl
        a = i / 4 * math.tau
        B.add("bowl", box(0.08, 0.42, 0.04, bevel=0.01), mat((math.sin(a) * 0.71, 1.12, math.cos(a) * 0.71), (0, a, 0)) @ mat(rot=(0.75, 0, 0)), shade(0.7, 0.1))
    # Coals heaped in the bowl, their own colour (the bowl's glow is the game's).
    for i in range(9):
        a = i * 2.4
        r = 0.18 + 0.4 * ((i * 0.37) % 1)
        coal = bumpy(sphere(0.14, 8, 5), 0.25, 5.0, i)
        B.add("detail", coal, mat((math.sin(a) * r, 1.3, math.cos(a) * r), (i, i * 0.7, 0)), flat(srgb("#2a2020")))
    return B


# ---------------------------------------------------------------------------------------------
# The telescope on its tripod.


def telescope():
    T = Relic("telescope", prefix="telescope")
    for i in range(3):
        a = i / 3 * math.tau
        # Feet out, tops in at the head, as a tripod stands.
        place = mat((math.sin(a) * 0.7, 1.1, math.cos(a) * 0.7), (-math.cos(a) * 0.35, 0, math.sin(a) * 0.35))
        T.add("tripod", cylinder(0.06, 0.09, 2.4, 8), place, wood)
        T.add("tripod", cylinder(0.1, 0.12, 0.14, 8, bevel=0.02), place @ mat((0, -1.15, 0)), shade(0.6, 0.1))
    T.add("tripod", cylinder(0.24, 0.28, 0.2, 12, bevel=0.04), mat((0, 2.3, 0)), wood)
    T.add("tripod", cylinder(0.06, 0.06, 0.4, 8), mat((0.2, 2.42, 0.15), (0.5, 0.4, 0)), wood)
    tube = mat((0.4, 2.5, 0.3), (0.9, 0.4, 0))
    body = lathe_y([(0, -1.7), (0.43, -1.7), (0.45, -1.62), (0.45, -1.1), (0.4, -1.05), (0.38, 0.2), (0.33, 0.25), (0.32, 1.6), (0.36, 1.62), (0.36, 1.7), (0.0, 1.7)], 24)
    T.add("tube", body, tube, shade(0.88, 0.12, 0.04, 3.0))
    for y in (-1.1, -0.2, 0.9):
        T.add("trim", torus(0.42 - (y + 1.1) * 0.025, 0.05, 8, 24), tube @ mat((0, y, 0), (math.pi / 2, 0, 0)), shade(0.82, 0.12, 0.03))
    T.add("trim", torus(0.48, 0.06, 8, 24), tube @ mat((0, 0, 0)), shade(0.82, 0.12, 0.03))
    T.add("trim", cylinder(0.12, 0.14, 0.4, 12, bevel=0.03), tube @ mat((0, 1.9, 0)), shade(0.82, 0.12, 0.03))
    T.add("trim", cylinder(0.16, 0.16, 0.08, 12, bevel=0.02), tube @ mat((0, 2.1, 0)), shade(0.82, 0.12, 0.03))
    T.add("trim", cylinder(0.06, 0.06, 0.3, 8), tube @ mat((0.4, 1.3, 0), (0, 0, math.pi / 2)), shade(0.82, 0.12, 0.03))
    T.add("detail", cylinder(0.4, 0.4, 0.02, 24), tube @ mat((0, -1.71, 0)), flat(srgb("#3a5a7a")))
    return T


# ---------------------------------------------------------------------------------------------
# Hazards: the spark coils' pylons and windings, the flame vent's grate.


def coil():
    C = Relic("coil", prefix="coil")
    C.add("pylon", lathe_y([(0, 0), (0.42, 0), (0.42, 0.08), (0.3, 0.14), (0.28, 0.2), (0.18, 1.55), (0.22, 1.58), (0.22, 1.62), (0.12, 1.66), (0, 1.66)], 16), mat(), shade(0.86, 0.12, 0.03))
    # A copper wire wound round the pylon, in place of four plain rings.
    turns, lo, hi = 9, 0.3, 1.38
    pts = []
    steps = turns * 16
    for k in range(steps + 1):
        u = k / steps
        a = u * turns * math.tau
        y = lo + (hi - lo) * u
        r = 0.28 - 0.08 * (y - 0.2) / 1.4 + 0.035
        pts.append(Vector((math.sin(a) * r, y, math.cos(a) * r)))
    C.add("wire", tube_path(pts, 0.04, 6), mat(), shade(0.86, 0.12, 0.03))
    return C


def tube_path(points, radius, sides):
    """A round tube along a path of game-frame points, capped."""
    bm = bmesh.new()
    rings = []
    for i, p in enumerate(points):
        a = points[max(0, i - 1)]
        b = points[min(len(points) - 1, i + 1)]
        t = (b - a).normalized()
        side = t.cross(Vector((0, 1, 0)))
        if side.length < 1e-4:
            side = t.cross(Vector((1, 0, 0)))
        side.normalize()
        up = side.cross(t)
        rings.append([bm.verts.new(p + (side * math.cos(j / sides * math.tau) + up * math.sin(j / sides * math.tau)) * radius) for j in range(sides)])
    for lo, hi in zip(rings, rings[1:]):
        for j in range(sides):
            k = (j + 1) % sides
            bm.faces.new((lo[j], lo[k], hi[k], hi[j]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return bm


def vent():
    V = Relic("vent", prefix="vent")
    frame = lathe_y([(1.12, 0), (1.38, 0), (1.38, 0.08), (1.32, 0.12), (1.18, 0.12), (1.12, 0.08), (1.12, 0)], 32)
    V.add("grate", frame, mat(), shade(0.8, 0.14, 0.08))
    for x in (-0.6, -0.2, 0.2, 0.6):
        length = 2 * math.sqrt(max(0.0, 1.2**2 - x**2))
        V.add("grate", box(0.12, 0.08, length, bevel=0.015), mat((x, 0.06, 0)), shade(0.8, 0.14, 0.08))
    V.add("grate", box(2.3, 0.06, 0.1, bevel=0.01), mat((0, 0.05, 0)), shade(0.8, 0.14, 0.08))
    for i in range(6):  # rivets round the frame
        a = i / 6 * math.tau
        V.add("grate", sphere(0.05, 8, 4, theta1=math.pi / 2), mat((math.sin(a) * 1.25, 0.12, math.cos(a) * 1.25)), shade(0.8, 0.14, 0.08))
    return V


# ---------------------------------------------------------------------------------------------
# Hauls, at radius 1, each part tinted by the game as its built-in shape was.


def hauls():
    H = Relic("haul", prefix="haul")
    # Glowcap bloom: a stem with a skirt, a cap with gills beneath and a soft ruffle.
    H.add("bloom-stem", lathe_y([(0, -0.8), (0.4, -0.8), (0.34, -0.7), (0.26, -0.3), (0.24, 0.1), (0.3, 0.2), (0.36, 0.26), (0.24, 0.3), (0.22, 0.55), (0, 0.55)], 16), mat(), shade(0.9, 0.08))
    cap = []
    for k in range(13):
        t = k / 12 * math.pi / 2
        cap.append((0.95 * math.cos(t), 0.45 + 0.85 * math.sin(t)))
    cap[-1] = (0, 1.3)
    cap = [(0, 0.5), (0.3, 0.5), (0.7, 0.42)] + cap
    capm = lathe_y(cap, 32)
    for v in capm.verts:  # a ruffled rim
        rr = math.hypot(v.co.x, v.co.z)
        if rr > 0.8:
            a = math.atan2(v.co.x, v.co.z)
            v.co.y += 0.05 * math.sin(a * 9) * (rr - 0.8) / 0.15
    H.add("bloom-cap", capm, mat(), shade(0.9, 0.1, 0.05))
    # Emberpod: five plump segments, five sepals in a cup, a curled tip.
    for i in range(5):
        a = i / 5 * math.tau
        H.add("pod-seed", sphere(1.0, 14, 10, scale=(0.55, 1.25, 0.55)), mat((math.sin(a) * 0.28, 0, math.cos(a) * 0.28)), shade(0.86, 0.12, 0.05))
    for i in range(5):
        a = i / 5 * math.tau + 0.6
        sep = sphere(0.7, 10, 6, scale=(0.5, 0.15, 1.0))
        for v in sep.verts:  # cupped, pointed
            v.co.y += 0.12 * (v.co.z / 0.7) ** 2
            if v.co.z > 0:
                v.co.x *= 1 - 0.6 * (v.co.z / 0.7)
        H.add("pod-sepal", sep, mat((math.sin(a) * 0.6, -0.75, math.cos(a) * 0.6), (math.cos(a) * 0.9, 0, -math.sin(a) * 0.9)) @ mat(rot=(0, a, 0)), shade(0.86, 0.12, 0.06))
    H.add("pod-sepal", torus(0.18, 0.06, 6, 12, math.pi * 1.5), mat((0, 1.3, 0), (0, 0, math.pi / 2)), shade(0.86, 0.12, 0.06))
    H.add("pod-sepal", cylinder(0.05, 0.08, 0.3, 8), mat((0, 1.1, 0)), shade(0.86, 0.12, 0.06))
    # Berries: three glossy berries, each with a little crown where its flower was.
    for i in range(3):
        at = (math.sin(i * 2.1) * 0.4, (i % 2) * 0.3, math.cos(i * 2.1) * 0.4)
        H.add("berry", sphere(0.6, 16, 10), mat(at), shade(0.9, 0.1, 0.03))
        for k in range(5):
            a = k / 5 * math.tau
            H.add("berry", cone(0.06, 0.12, 4), mat((at[0] + math.sin(a) * 0.08, at[1] + 0.6, at[2] + math.cos(a) * 0.08), (math.cos(a) * 0.6, 0, -math.sin(a) * 0.6)), shade(0.55, 0.1, 0.03))
    H.add("berry", cylinder(0.03, 0.04, 0.4, 6), mat((0, 0.75, 0), (0.2, 0, 0.3)), shade(0.5, 0.1, 0.03))
    # Sap: a teardrop bead in one smooth piece, the built-in sphere and cone made one.
    drop = [(0, -1.0)]
    for k in range(1, 9):  # the round bottom
        t = k / 8 * math.pi / 2
        drop.append((math.sin(t), -math.cos(t)))
    for k in range(1, 12):  # drawn up into a point at 1.6
        y = k / 12 * 1.6
        drop.append((math.cos(y / 1.6 * math.pi / 2) ** 1.4, y))
    drop.append((0, 1.6))
    tear = lathe_y(drop, 24)
    H.add("sap", tear, mat(), shade(0.92, 0.08, 0.02))
    # Log: bark in long ridges with a stub of branch; the cut ends show their rings.
    bark = cylinder(0.55, 0.6, 3.2, 28, bevel=0.06)
    for v in bark.verts:
        rr = math.hypot(v.co.x, v.co.z)
        if rr > 0.3:
            a = math.atan2(v.co.x, v.co.z)
            k = 1 + 0.05 * abs(math.sin(a * 7 + v.co.y * 0.4)) + 0.03 * fbm(v.co * 3, 1.0)
            v.co.x *= k
            v.co.z *= k
    H.add("log-bark", bark, mat(rot=(0, 0, math.pi / 2)), wood)
    H.add("log-bark", cylinder(0.12, 0.2, 0.5, 8), mat((0.6, 0.6, 0.1), (0, 0, -0.5)), wood)
    for end in (-1, 1):
        disc = cylinder(0.56, 0.56, 0.02, 20)

        def rings(p, n):
            r = math.hypot(p.y, p.z) / 0.56
            band = 0.5 + 0.5 * math.sin(r * 30 + fbm(p, 5.0) * 2)
            base = srgb("#c9a46a")
            dark = srgb("#8a6a3a")
            t = 0.35 * band + (0.5 if r > 0.9 else 0)
            return tuple(b + (d - b) * min(1.0, t) for b, d in zip(base, dark))

        H.add("log-end", disc, mat((end * 1.61, 0, 0), (0, 0, math.pi / 2)), rings)
    # Carcass: a beetle on its back, shell ridged down the middle, legs bent in the air.
    shell = sphere(1.0, 20, 12, scale=(1, 0.55, 1.2))
    for v in shell.verts:
        if v.co.y < 0:  # a ridge down the back (it lies upside down: the back is below)
            v.co.y -= 0.06 * max(0.0, 1 - abs(v.co.x) / 0.15)
    H.add("carcass-body", shell, mat(), stone)
    H.add("carcass-body", sphere(0.42, 12, 8, scale=(1, 0.6, 0.8)), mat((0, 0.05, 1.15)), stone)
    for side in (-1, 1):
        for along in (-1, 0, 1):
            hip = Vector((side * 0.45, 0.45, along * 0.5))
            knee = hip + Vector((side * 0.25, 0.35, along * 0.1))
            foot = knee + Vector((-side * 0.1, 0.3, along * 0.12))
            H.add("carcass-leg", tube_path([hip, knee, foot], 0.08, 6), mat(), stone)
    return H


def all_parts():
    out = []
    for build in (kiln, beacon, telescope, coil, vent, hauls):
        out += build().objects()
    return out


def main():
    reset()
    game_parts.SHARED = game_parts.material("Vertex", rough=0.6, vcol=True)
    parts = all_parts()
    for o in parts:
        print(o.name, game_parts.triangles(o))
    game_parts.export_selected(parts, os.path.join(game_parts.OUT, "field-parts.glb"))


if __name__ == "__main__":
    main()
