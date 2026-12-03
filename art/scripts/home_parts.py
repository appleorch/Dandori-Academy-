"""The home base, written into home-parts.glb.

    clock-case, clock-trim, clock-roof, clock-detail     the Great Clock's case (GreatClock.tsx), in
                                                          the Clock's own units, its foot at y = 0
    clock-dais                                            the stone dais it stands on (HubWorld.tsx)
    clockpart-<shape>                                     each kind of Clock part at size 1, flat ones
                                                          facing +Z (the game scales x and y by the
                                                          part's size and keeps its thickness)
    ship-*                                                the expedition's ship at the pier
    bld-*                                                 pieces the buildings are put together from
                                                          (BuildingMesh.tsx): a window, a door, a roof
                                                          panel, a turret cap, a chimney pot, a lantern

Parts carry shading only (near white) unless named `-detail`; the game tints them as its
built-in shapes were tinted. Written in game coordinates (Y up), as relics.py is.

    python art/scripts/home_parts.py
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
from field_parts import bumpy, shade, stone, tube_path, wood  # noqa: E402
from relics import Relic, box, cone, cylinder, gear_profile, lathe_y, mat, sphere, srgb, torus  # noqa: E402

FACE_Z = mat(rot=(math.pi / 2, 0, 0))  # a shape built along +Y, turned to face +Z


def extrude(outline, thickness):
    """A flat shape in the XY plane from a closed outline of (x, y) points, `thickness` deep in Z."""
    bm = bmesh.new()
    front = [bm.verts.new((x, y, thickness / 2)) for x, y in outline]
    back = [bm.verts.new((x, y, -thickness / 2)) for x, y in outline]
    bm.faces.new(front)
    bm.faces.new(back[::-1])
    n = len(outline)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((front[i], back[i], back[j], front[j]))
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return bm


def grain(p, n):
    """Wood for flat boards: grain along X, gentle."""
    g = fbm(Vector((p.x * 1.5, p.y * 14, p.z * 14)), 1.0)
    c = 0.86 + 0.1 * n.z + 0.1 * g
    return (max(0.0, min(1.0, c)),) * 3


def metal(p, n):
    c = 0.88 + 0.1 * n.z + 0.03 * fbm(p, 9.0)
    return (min(1.0, c),) * 3


# ---------------------------------------------------------------------------------------------
# The Great Clock's case, in its own units (the game draws it 1.15 times bigger).


def clock_case():
    C = Relic("clock", prefix="clock")
    # Plinth: a moulded skirt, the block, a lip at the top.
    C.add("trim", box(4.0, 0.2, 3.0, bevel=0.05), mat((0, 0.1, 0)), grain)
    C.add("trim", box(3.8, 1.1, 2.8, bevel=0.04), mat((0, 0.75, 0)), grain)
    C.add("trim", box(3.9, 0.16, 2.9, bevel=0.05), mat((0, 1.36, 0)), grain)
    for sx in (-1, 1):  # raised panels on the plinth's front and sides
        C.add("case", box(1.4, 0.7, 0.06, bevel=0.03), mat((sx * 0.95, 0.75, 1.42)), grain)
        C.add("case", box(0.06, 0.7, 2.0, bevel=0.03), mat((sx * 1.92, 0.75, 0)), grain)
    # Body: the main box, framed panels on its sides, pilasters at its front corners.
    C.add("case", box(3.4, 5.8, 2.2, bevel=0.03), mat((0, 4.3, 0)), grain)
    for sx in (-1, 1):
        for y, h in ((2.9, 2.4), (5.75, 2.5)):
            C.add("trim", box(0.06, h, 1.7, bevel=0.025), mat((sx * 1.72, y, 0)), grain)
        C.add("trim", box(0.18, 5.8, 0.16, bevel=0.03), mat((sx * 1.62, 4.3, 1.12)), grain)
        C.add("trim", box(0.26, 0.2, 0.22, bevel=0.03), mat((sx * 1.62, 7.1, 1.12)), grain)
        C.add("trim", box(0.26, 0.2, 0.22, bevel=0.03), mat((sx * 1.62, 1.5, 1.12)), grain)
    # The movement window's frame, and its dark backing.
    for y in (1.52, 4.38):
        C.add("trim", box(3.0, 0.1, 0.1, bevel=0.02), mat((0, y, 1.13)), grain)
    C.add("detail", box(2.9, 2.75, 0.02), mat((0, 2.95, 1.1)), lambda p, n: srgb("#2a1f17"))
    # A cornice over the body, stepped out in three.
    for k, (w, d, y) in enumerate(((3.55, 2.35, 7.24), (3.7, 2.5, 7.34), (3.85, 2.65, 7.44))):
        C.add("trim", box(w, 0.1, d, bevel=0.03), mat((0, y, 0)), grain)
    # The belfry: a floor, four turned posts, and the shingled roof with a finial.
    C.add("trim", box(3.5, 0.08, 2.3, bevel=0.02), mat((0, 7.53, 0)), grain)
    post = lathe_y([(0, 0), (0.15, 0), (0.15, 0.08), (0.09, 0.14), (0.08, 0.45), (0.11, 0.6), (0.08, 0.75), (0.08, 1.05), (0.14, 1.12), (0.14, 1.2), (0, 1.2)], 10)
    for sx in (-1, 1):
        for sz in (-1, 1):
            C.add("trim", post.copy(), mat((sx * 1.55, 7.55, sz * 0.95)), grain)
    post.free()
    roof = [(0, 0)]
    for k in range(6):  # courses of shingles, each lower edge standing proud of the slope
        y0, y1 = k / 6 * 0.95, (k + 1) / 6 * 0.95
        r = lambda y: 2.5 * (1 - y / 1.02)  # noqa: E731
        roof += [(r(y0) + 0.1, y0), (r(y0) + 0.1, y0 + 0.04), (r(y1) + 0.01, y1)]
    roof += [(0.08, 1.02), (0, 1.02)]
    C.add("roof", lathe_y(roof, 4), mat((0, 8.25, 0), (0, math.pi / 4, 0)), shade(0.84, 0.12, 0.08, 4.0))
    C.add("roof", lathe_y([(0, 0), (0.1, 0), (0.06, 0.2), (0.12, 0.3), (0.0, 0.55)], 10), mat((0, 9.25, 0)), metal)
    return C


def clock_dais():
    """The stone dais the Clock stands on in the grounds: two steps of dressed stone."""
    D = Relic("dais", prefix="clock")
    for k, (w, h, y) in enumerate(((9.0, 0.8, 0.4), (8.0, 0.2, 0.9))):
        slab = box(w, h, w, bevel=0.08)
        bumpy(slab, 0.004, 1.5, k)
        D.add("dais", slab, mat((0, y, 0)), stone)
    for i in range(4):  # flagstone seams on the top step, as low ridges
        a = (i - 1.5) * 2.0
        D.add("dais", box(0.06, 0.02, 7.9), mat((a, 1.0, 0)), lambda p, n: (0.6, 0.6, 0.6))
        D.add("dais", box(7.9, 0.02, 0.06), mat((0, 1.0, a)), lambda p, n: (0.6, 0.6, 0.6))
    return D


# ---------------------------------------------------------------------------------------------
# The Clock's parts, each kind at size 1.


def clock_parts():
    P = Relic("parts", prefix="clockpart")

    def add(shape, bm, m=None, fn=metal):
        m = m if m is not None else mat()
        P.parts.setdefault(shape, [])
        P.add(shape, bm, m, fn)

    # A gear: toothed rim, five spokes, a hub. Thickness 0.08 (the game keeps it).
    add("gear", gear_profile(12, 0.86, 1.0, 0.66, 0.08), FACE_Z)
    for i in range(5):
        add("gear", box(0.1, 0.62, 0.06), mat(rot=(0, 0, i / 5 * math.tau)) @ mat((0, 0.4, 0)))
    add("gear", cylinder(0.18, 0.18, 0.1, 16, bevel=0.02), FACE_Z)
    # The balance wheel: a rim with timing screws, two crossing arms, a hub.
    add("wheel", torus(1.0, 0.12, 8, 32))
    for a in (0, math.pi / 2):
        add("wheel", box(2.0, 0.12, 0.05), mat(rot=(0, 0, a)))
    for i in range(8):
        a = i / 8 * math.tau + math.pi / 8
        add("wheel", sphere(0.07, 8, 4), mat((math.cos(a) * 1.12, math.sin(a) * 1.12, 0)))
    add("wheel", cylinder(0.14, 0.14, 0.08, 12), FACE_Z)
    # A disc: a coin with a bevelled edge, a turned groove and a boss.
    add("disc", lathe_y([(0, -0.025), (0.97, -0.025), (1.0, -0.01), (1.0, 0.012), (0.97, 0.025), (0.86, 0.025), (0.84, 0.018), (0.8, 0.025), (0.12, 0.025), (0.1, 0.035), (0, 0.035)], 40), FACE_Z)
    # A ring: a bezel with a bead along it.
    add("ring", torus(1.0, 0.07, 8, 48))
    add("ring", torus(0.94, 0.025, 6, 48), mat((0, 0, 0.05)))
    # A hand: a tapered blade with a pierced-look loop, a spade tip, a tail and counterweight.
    blade = [(-0.05, 0.0), (-0.035, 0.6), (-0.06, 0.66), (-0.025, 0.72), (-0.02, 0.86), (-0.1, 0.9), (0.0, 1.06), (0.1, 0.9), (0.02, 0.86), (0.025, 0.72), (0.06, 0.66), (0.035, 0.6), (0.05, 0.0), (0.03, -0.14), (-0.03, -0.14)]
    add("hand", extrude(blade, 0.03), mat())
    add("hand", torus(0.05, 0.016, 6, 16), mat((0, 0.66, 0.0)))
    add("hand", cylinder(0.07, 0.07, 0.034, 16), mat((0, -0.17, 0)) @ FACE_Z)
    add("hand", cylinder(0.06, 0.06, 0.04, 16), FACE_Z)
    # A bar (a lever, a bridge, a rod): length 1, rounded ends, a pivot boss at each end.
    ends = []
    for k in range(9):
        a = -math.pi / 2 + k / 8 * math.pi
        ends.append((0.46 + 0.04 * math.cos(a), 0.04 * math.sin(a)))
    ends += [(-x, -y) for x, y in ends]
    add("bar", extrude(ends, 0.06), mat())
    for x in (-0.44, 0.44):
        add("bar", cylinder(0.032, 0.032, 0.09, 10), mat((x, 0, 0)) @ FACE_Z)
    # The fusee: a cone cut with a spiral groove, its point along -X as the game turns it.
    prof = [(0, -1.1)]
    for k in range(12):
        y = -1.1 + k * (2.2 / 12)
        r = 1.0 - (y + 1.1) / 2.2 * 0.85
        prof += [(r, y), (r * 0.9, y + 0.09)]
    prof += [(0.12, 1.1), (0, 1.1)]
    fusee = lathe_y(prof, 18)
    for v in fusee.verts:
        v.co.y *= -1  # wide end up the axis, as three.js's cone has its point up: flip to match
    bmesh.ops.reverse_faces(fusee, faces=fusee.faces[:])
    add("cone", fusee, mat(rot=(0, 0, math.pi / 2)) @ mat(rot=(math.pi, 0, 0)))
    # A spring: a flat spiral of steel strip, four turns.
    pts = []
    for k in range(4 * 24 + 1):
        u = k / (4 * 24)
        a = u * 4 * math.tau
        r = 0.18 + 0.82 * u
        pts.append(Vector((math.cos(a) * r, math.sin(a) * r, 0)))
    add("spring", tube_path(pts, 0.025, 6), mat())
    add("spring", cylinder(0.14, 0.14, 0.06, 12), FACE_Z)
    # The fly fan: four vanes on a hub, each turned a little to the air.
    for i in range(4):
        add("fan", box(0.35, 0.8, 0.03, bevel=0.01), mat(rot=(0, 0, i * math.pi / 2)) @ mat((0, 0.58, 0), (0, 0.35, 0)))
    add("fan", cylinder(0.12, 0.12, 0.1, 12), FACE_Z)
    # The star wheel: five points.
    star = []
    for k in range(10):
        a = k / 10 * math.tau + math.pi / 2
        r = 1.0 if k % 2 == 0 else 0.42
        star.append((math.cos(a) * r, math.sin(a) * r))
    add("star", extrude(star, 0.07), mat())
    add("star", cylinder(0.16, 0.16, 0.1, 12), FACE_Z)
    # The winding key: a trefoil bow, a collar, the shaft, a square socket at the end.
    for i in range(3):
        a = i / 3 * math.tau + math.pi
        add("key", torus(0.16, 0.05, 6, 16), mat((-0.5 + math.cos(a) * 0.14, math.sin(a) * 0.14, 0)))
    add("key", cylinder(0.07, 0.07, 0.08, 10), mat((-0.3, 0, 0), (0, 0, math.pi / 2)))
    add("key", cylinder(0.045, 0.045, 0.85, 10), mat((0.15, 0, 0), (0, 0, math.pi / 2)))
    add("key", box(0.14, 0.14, 0.14, bevel=0.02), mat((0.62, 0, 0)))
    # The equation cam: a snail, its edge winding out and stepping back.
    snail = []
    for k in range(40):
        a = k / 40 * math.tau
        r = 0.55 + 0.45 * (k / 40)
        snail.append((math.cos(a) * r, math.sin(a) * r * 0.85))
    add("cam", extrude(snail, 0.06), mat())
    add("cam", cylinder(0.1, 0.1, 0.09, 12), FACE_Z)
    # The bell housing: a bell hung under an arched strap.
    bell = lathe_y([(0, 0.95), (0.25, 0.92), (0.38, 0.75), (0.42, 0.45), (0.5, 0.2), (0.58, 0.12), (0.56, 0.08), (0.46, 0.14), (0.36, 0.42), (0.3, 0.74), (0, 0.84)], 24)
    add("arch", bell, mat((0, -0.15, 0)))
    add("arch", torus(1.0, 0.1, 8, 24, math.pi), mat((0, 0.3, 0)))
    add("arch", cylinder(0.04, 0.04, 0.5, 6), mat((0, 1.05, 0)))
    return P


# ---------------------------------------------------------------------------------------------
# The ship at the pier: 7 wide, 13 long, bow to -Z, its deck about 1.4 up.


def ship():
    S = Relic("ship", prefix="ship")
    W, L = 7.0, 13.0
    # The hull: stations along its length, round in section, full-bowed, a transom aft.
    stations = 14
    rings = []
    for i in range(stations + 1):
        u = i / stations  # 0 at the bow, 1 at the stern
        z = -L / 2 + u * L
        beam = (W / 2) * (1 - (1 - min(1, u / 0.35)) ** 2.2) if u < 0.35 else (W / 2) * (1 - 0.15 * ((u - 0.35) / 0.65) ** 2)
        beam = max(beam, 0.08)
        sheer = 1.45 + 0.45 * (1 - u) ** 3 + 0.25 * u**4  # the rail rises to bow and stern
        keel = -0.35 + 0.9 * (1 - min(1.0, u / 0.3)) ** 2  # the forefoot curves up to the stem
        ring = []
        for k in range(13):
            t = k / 12 * math.pi  # round the section, from one rail to the other
            x = -math.cos(t) * beam
            y = sheer - (sheer - keel) * math.sin(t) ** 0.7
            ring.append(Vector((x, y, z)))
        rings.append(ring)
    bm = bmesh.new()
    vrings = [[bm.verts.new(p) for p in ring] for ring in rings]
    for a, b in zip(vrings, vrings[1:]):
        for k in range(12):
            bm.faces.new((a[k], a[k + 1], b[k + 1], b[k]))
    bm.faces.new(vrings[0])
    bm.faces.new(vrings[-1][::-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])

    def planks(p, n):
        # Blender frame: game y is p.z. Strakes as bands up the hull, a darker wale under the rail.
        y = p.z
        band = 0.5 + 0.5 * math.sin(y * 18)
        c = 0.84 + 0.08 * band + 0.06 * fbm(p, 2.0) - (0.2 if 0.55 < y < 0.75 else 0.0)
        return (max(0.0, min(1.0, c)),) * 3

    S.add("hull", bm, mat(), planks)
    # The deck, a little inside the rail, and a rail of posts and a cap.
    deck = []
    for k in range(20):
        u = k / 19
        z = -L / 2 + 0.5 + u * (L - 1.0)
        uu = (z + L / 2) / L
        beam = (W / 2) * (1 - (1 - min(1, uu / 0.35)) ** 2.2) if uu < 0.35 else (W / 2) * (1 - 0.15 * ((uu - 0.35) / 0.65) ** 2)
        deck.append((max(beam - 0.35, 0.1), z))
    outline = [(-x, z) for x, z in deck] + [(x, z) for x, z in reversed(deck)]
    d = extrude([(x, -z) for x, z in outline], 0.1)
    S.add("deck", d, mat((0, 1.35, 0), (-math.pi / 2, 0, 0)), grain)
    for side in (-1, 1):
        for k in range(1, 19, 2):
            x, z = deck[k]
            S.add("hull", cylinder(0.05, 0.05, 0.5, 6), mat((side * (x + 0.15), 1.65, z)), wood)
        rail = [Vector((side * (x + 0.15), 1.92, z)) for x, z in deck[1:19]]
        S.add("hull", tube_path(rail, 0.07, 6), mat(), wood)
    # The cabin aft: walls, two round windows each side, a door, and a roof.
    cz = L / 2 - 2.6
    S.add("cabin", box(W - 1.4, 1.4, 2.4, bevel=0.04), mat((0, 2.05, cz)), grain)
    for side in (-1, 1):
        for zz in (-0.5, 0.5):
            S.add("detail", cylinder(0.18, 0.18, 0.04, 14), mat((side * (W - 1.4) / 2, 2.15, cz + zz), (0, 0, math.pi / 2)), lambda p, n: srgb("#ffe2a0"))
            S.add("roof", torus(0.2, 0.04, 6, 14), mat((side * (W - 1.4) / 2, 2.15, cz + zz), (0, math.pi / 2, 0)), metal)
    S.add("detail", box(0.7, 1.1, 0.04), mat((0, 1.95, cz - 1.21)), lambda p, n: srgb("#6a4426"))
    S.add("roof", box(W - 1.1, 0.16, 2.7, bevel=0.05), mat((0, 2.82, cz)), grain)
    # The mast, a yard, a billowing sail and the pennant.
    S.add("mast", cylinder(0.12, 0.17, 8.4, 10), mat((0, 5.5, -1)), wood)
    S.add("mast", cylinder(0.07, 0.07, 4.8, 8), mat((0, 8.2, -1), (math.pi / 2, 0, 0)), wood)
    S.add("mast", cylinder(0.06, 0.06, 4.6, 8), mat((0, 3.85, -1), (math.pi / 2, 0, 0)), wood)
    sail = bmesh.new()
    cols, rows = 8, 6
    grid = []
    for r in range(rows + 1):
        v = r / rows
        row = []
        for c in range(cols + 1):
            u = c / cols
            z = -2.3 + 4.6 * u
            y = 8.1 - 4.2 * v
            x = 0.6 * math.sin(u * math.pi) * math.sin(v * math.pi * 0.9 + 0.15)
            row.append(sail.verts.new((x + 0.1, y, z - 1)))
        grid.append(row)
    for r in range(rows):
        for c in range(cols):
            sail.faces.new((grid[r][c], grid[r][c + 1], grid[r + 1][c + 1], grid[r + 1][c]))
    bmesh.ops.solidify(sail, geom=sail.faces[:], thickness=0.04)
    S.add("sail", sail, mat(), shade(0.9, 0.08, 0.04, 2.0))
    S.add("flag", extrude([(0, 0), (1.3, 0.25), (0, 0.6)], 0.03), mat((0, 9.4, -1), (0, -math.pi / 2, 0)), shade(0.9, 0.08))
    # The globe's stand amidships: a turned brass pedestal (the globe itself turns, the game's).
    S.add("stand", lathe_y([(0, 0), (0.45, 0), (0.45, 0.08), (0.2, 0.2), (0.14, 0.7), (0.24, 0.85), (0.3, 0.9), (0, 0.9)], 16), mat((0, 1.4, 2)), metal)
    return S


# ---------------------------------------------------------------------------------------------
# Pieces the buildings are put together from (BuildingMesh.tsx), each centred where the game's
# box for it was, at its real size unless noted.


def building_pieces():
    B = Relic("bld", prefix="bld")
    # A window, 0.9 by 0.8, facing +Z: a frame with a cross of glazing bars, a sill, and shutters
    # folded back either side; four panes of lit glass set in a little.
    fw, fh = 0.9, 0.8
    for x in (-fw / 2, fw / 2):
        B.add("window-frame", box(0.08, fh + 0.08, 0.12), mat((x, 0, 0)), grain)
    for y in (-fh / 2, fh / 2):
        B.add("window-frame", box(fw + 0.08, 0.08, 0.12), mat((0, y, 0)), grain)
    B.add("window-frame", box(0.04, fh, 0.06), mat((0, 0, 0.01)), grain)
    B.add("window-frame", box(fw, 0.04, 0.06), mat((0, 0, 0.01)), grain)
    B.add("window-frame", box(fw + 0.24, 0.07, 0.2), mat((0, -fh / 2 - 0.06, 0.05)), grain)
    for sx in (-1, 1):
        for k in range(3):  # each shutter of three boards
            B.add("window-frame", box(0.11, fh + 0.02, 0.035), mat((sx * (fw / 2 + 0.1 + k * 0.115), 0, -0.02)), grain)
        B.add("window-frame", box(0.36, 0.05, 0.05), mat((sx * (fw / 2 + 0.215), fh * 0.28, 0.0)), grain)
        B.add("window-frame", box(0.36, 0.05, 0.05), mat((sx * (fw / 2 + 0.215), -fh * 0.28, 0.0)), grain)
    B.add("window-glass", box(fw - 0.02, fh - 0.02, 0.02), mat((0, 0, -0.02)), lambda p, n: (1, 1, 1))
    # A door, 1.1 by 1.8: boards with ledges and iron straps, a ring pull, in a frame.
    dw, dh = 1.1, 1.8
    for k in range(5):
        B.add("door", box(dw / 5 - 0.01, dh, 0.08), mat((-dw / 2 + dw / 10 + k * dw / 5, 0, 0)), grain)
    for y in (-0.55, 0.55):
        B.add("door-iron", box(dw * 0.8, 0.07, 0.02), mat((-0.08, y, 0.05)), metal)
        B.add("door-iron", sphere(0.04, 8, 4), mat((dw * 0.32, y, 0.06)), metal)
    B.add("door-iron", torus(0.07, 0.015, 6, 14), mat((dw * 0.32, 0.0, 0.07)), metal)
    for x in (-dw / 2 - 0.07, dw / 2 + 0.07):
        B.add("door-frame", box(0.14, dh + 0.1, 0.14, bevel=0.02), mat((x, 0.05, 0)), grain)
    B.add("door-frame", box(dw + 0.4, 0.16, 0.18, bevel=0.03), mat((0, dh / 2 + 0.1, 0)), grain)
    # A doorstep of stone, 1.8 by 0.16 by 0.8.
    step = box(1.8, 0.16, 0.8, bevel=0.04)
    bumpy(step, 0.01, 2.0)
    B.add("step", step, mat(), stone)
    # A roof panel at unit size (the game stretches it to each roof): courses of tiles running
    # across, each lapping the one below. The eave is at +z.
    prof = [(-0.5, -0.09)]
    rows = 8
    for k in range(rows):
        z0 = -0.5 + k / rows
        z1 = -0.5 + (k + 1) / rows
        prof += [(z0, 0.03), (z1 - 0.012, 0.09), (z1, 0.05)]
    prof += [(0.5, -0.09)]
    tiles = extrude([(z, y) for z, y in prof], 1.0)

    def lapped(p, n):
        # Darker in the shadow under each tile's lip (Blender y is game -z).
        k = ((-p.y + 0.5) * rows) % 1.0
        c = 0.72 + 0.26 * k + 0.05 * n.z
        return (max(0.0, min(1.0, c)),) * 3

    B.add("roof", tiles, mat(rot=(0, -math.pi / 2, 0)), lapped)
    # A turret's cap at unit size (radius 1 at its foot, 1 high): courses of shingles to a point.
    # Each course's lower edge stands a little proud of the cone, as shingles lap.
    cap = [(0, 0)]
    courses = 7
    for k in range(courses):
        y0, y1 = k / courses * 0.92, (k + 1) / courses * 0.92
        cap += [(1.0 - y0 + 0.05, y0), (1.0 - y0 + 0.05, y0 + 0.03), (1.0 - y1 + 0.005, y1)]
    cap += [(0.03, 1.0), (0, 1.0)]
    B.add("turret-cap", lathe_y(cap, 16), mat(), shade(0.82, 0.14, 0.06, 3.0))
    # A chimney: a flowerpot upside down, 1 high (the game makes it 1.9): rim at the foot.
    B.add("chimney", lathe_y([(0, 0), (0.57, 0), (0.58, 0.02), (0.58, 0.16), (0.53, 0.18), (0.5, 0.2), (0.4, 0.98), (0.38, 1.0), (0.12, 1.0), (0.12, 0.9), (0, 0.9)], 20), mat(), shade(0.86, 0.1, 0.06, 4.0))
    # A lantern by the door, centred where its glowing box was: a pyramid cap and ring, a base,
    # four corner posts and the lit glass.
    B.add("lantern", lathe_y([(0, 0), (0.24, 0), (0.24, 0.03), (0.0, 0.16)], 4), mat((0, 0.17, 0), (0, math.pi / 4, 0)), metal)
    B.add("lantern", torus(0.05, 0.015, 6, 12), mat((0, 0.36, 0)), metal)
    B.add("lantern", box(0.3, 0.04, 0.3, bevel=0.01), mat((0, -0.17, 0)), metal)
    for sx in (-1, 1):
        for sz in (-1, 1):
            B.add("lantern", box(0.03, 0.34, 0.03), mat((sx * 0.13, 0, sz * 0.13)), metal)
    B.add("lantern-glass", box(0.24, 0.3, 0.24), mat(), lambda p, n: (1, 1, 1))
    return B


def all_parts():
    out = []
    for build in (clock_case, clock_dais, clock_parts, ship, building_pieces):
        out += build().objects()
    return out


def main():
    reset()
    game_parts.SHARED = game_parts.material("Vertex", rough=0.6, vcol=True)
    parts = all_parts()
    for o in parts:
        print(o.name, game_parts.triangles(o))
    game_parts.export_selected(parts, os.path.join(game_parts.OUT, "home-parts.glb"))


if __name__ == "__main__":
    main()
