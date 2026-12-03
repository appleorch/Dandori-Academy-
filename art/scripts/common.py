"""Shared helpers for the procedural Blender model scripts.

Run any model script with Blender's Python (`bpy` from PyPI works headless):

    python art/scripts/sproutling.py      # writes art/export/emberling.glb
    python art/scripts/flowerpot.py       # writes art/export/flowerpot.glb

Conventions (see src/assets/models/README.md): Blender is Z-up, the model faces -Y, feet on
the ground at the origin; the glTF exporter turns that into +Y up, facing +Z.
"""

import math
import os

import bpy  # bpy first: it makes bmesh and mathutils importable
import bmesh
from mathutils import Vector, noise

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
EXPORT = os.path.join(ROOT, "art", "export")


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def hex_rgb(value):
    """'#rrggbb' to linear RGB (what Blender and glTF store)."""
    value = value.lstrip("#")
    srgb = [int(value[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb)


def mix(a, b, t):
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def material(name, color=None, rough=0.6, metal=0.0, emit=None, emit_strength=1.0, vcol=False):
    """A Principled material. With vcol, base colour comes from the 'Col' attribute."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = True  # exported as single-sided
    nodes = mat.node_tree.nodes
    bsdf = nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if vcol:
        attr = nodes.new("ShaderNodeVertexColor")
        attr.layer_name = "Col"
        mat.node_tree.links.new(attr.outputs["Color"], bsdf.inputs["Base Color"])
    elif color:
        bsdf.inputs["Base Color"].default_value = (*hex_rgb(color), 1)
    if emit:
        bsdf.inputs["Emission Color"].default_value = (*hex_rgb(emit), 1)
        bsdf.inputs["Emission Strength"].default_value = emit_strength
    return mat


def mesh_object(name, bm, mat=None, smooth=True):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(obj)
    if mat:
        me.materials.append(mat)
    if smooth is not None:  # None keeps the smoothing set on the bmesh's faces
        for poly in me.polygons:
            poly.use_smooth = smooth
    return obj


def lathe(profile, segments=32, close_top=True, close_bottom=True):
    """Spins (radius, z) points round Z. Returns a bmesh."""
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        if r < 1e-6:
            rings.append([bm.verts.new((0, 0, z))])
            continue
        ring = []
        for i in range(segments):
            a = i / segments * math.tau
            ring.append(bm.verts.new((r * math.cos(a), r * math.sin(a), z)))
        rings.append(ring)
    for lo, hi in zip(rings, rings[1:]):
        if len(lo) == 1 and len(hi) == 1:
            continue
        if len(lo) == 1:
            for i in range(segments):
                bm.faces.new((lo[0], hi[i], hi[(i + 1) % segments]))
        elif len(hi) == 1:
            for i in range(segments):
                bm.faces.new((lo[i], hi[0], lo[(i + 1) % segments]))
        else:
            for i in range(segments):
                j = (i + 1) % segments
                bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
    if profile[0][0] < 1e-6 and profile[-1][0] < 1e-6:
        # A closed solid: face every side outward (the game draws one side of each face).
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.normal_update()
    return bm


def outward(obj):
    """Flips a closed mesh whose faces point inward (negative signed volume)."""
    me = obj.data
    vol = 0.0
    for poly in me.polygons:
        vs = [me.vertices[i].co for i in poly.vertices]
        for k in range(1, len(vs) - 1):
            vol += vs[0].dot(vs[k].cross(vs[k + 1])) / 6
    if vol < 0:
        for poly in me.polygons:
            poly.flip()
        me.update()
    return obj


def subdivide(obj, levels=2):
    mod = obj.modifiers.new("Subsurf", "SUBSURF")
    mod.levels = levels
    mod.render_levels = levels
    apply_modifiers(obj)


def apply_modifiers(obj):
    bpy.context.view_layer.objects.active = obj
    for o in bpy.context.view_layer.objects:
        o.select_set(o == obj)
    for mod in list(obj.modifiers):
        bpy.ops.object.modifier_apply(modifier=mod.name)


def uv_sphere(center, radii, segments=24, rings=14):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segments, v_segments=rings, radius=1)
    for v in bm.verts:
        v.co = Vector((v.co.x * radii[0], v.co.y * radii[1], v.co.z * radii[2])) + Vector(center)
    return bm


def tube(points, radius, taper=None, sides=12, cap=True, steps=8):
    """A smooth tube through points (Catmull-Rom sampled). taper(t) scales the radius."""
    pts = [Vector(p) for p in points]
    samples = []
    ext = [pts[0] * 2 - pts[1]] + pts + [pts[-1] * 2 - pts[-2]]
    for i in range(1, len(ext) - 2):
        p0, p1, p2, p3 = ext[i - 1], ext[i], ext[i + 1], ext[i + 2]
        for s in range(steps):
            t = s / steps
            t2, t3 = t * t, t * t * t
            samples.append(
                0.5
                * (
                    (2 * p1)
                    + (-p0 + p2) * t
                    + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2
                    + (-p0 + 3 * p1 - 3 * p2 + p3) * t3
                )
            )
    samples.append(pts[-1])
    bm = bmesh.new()
    rings = []
    n = len(samples)
    up = Vector((0, 0, 1))
    for k, p in enumerate(samples):
        d = (samples[min(k + 1, n - 1)] - samples[max(k - 1, 0)]).normalized()
        side = d.cross(up)
        if side.length < 1e-4:
            side = d.cross(Vector((1, 0, 0)))
        side.normalize()
        other = d.cross(side).normalized()
        r = radius * (taper(k / (n - 1)) if taper else 1)
        ring = []
        for i in range(sides):
            a = i / sides * math.tau
            ring.append(bm.verts.new(p + (side * math.cos(a) + other * math.sin(a)) * r))
        rings.append(ring)
    for lo, hi in zip(rings, rings[1:]):
        for i in range(sides):
            j = (i + 1) % sides
            bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
    if cap:
        for ring, end in ((rings[0], samples[0]), (rings[-1], samples[-1])):
            c = bm.verts.new(end)
            for i in range(sides):
                j = (i + 1) % sides
                bm.faces.new((ring[i], ring[j], c) if ring is rings[-1] else (ring[j], ring[i], c))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def leaf(length, width, fold=0.25, curl=0.25, segments=10):
    """A leaf lying along +X from the origin, folded along its midrib and curled down."""
    bm = bmesh.new()
    rows = []
    for i in range(segments + 1):
        t = i / segments
        w = math.sin(math.pi * t**0.8) * width * (1 - 0.25 * t)
        row = []
        for s in (-1, -0.5, 0, 0.5, 1):
            y = s * w
            z = abs(s) * w * fold - curl * length * t * t
            row.append(bm.verts.new((t * length, y, z)))
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        for k in range(4):
            bm.faces.new((a[k], a[k + 1], b[k + 1], b[k]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=width * 0.08)
    bm.normal_update()
    return bm


def transform(bm, scale=1.0, rot=(0, 0, 0), loc=(0, 0, 0)):
    from mathutils import Euler, Matrix

    m = Matrix.Translation(loc) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Diagonal(
        (scale, scale, scale, 1) if isinstance(scale, (int, float)) else (*scale, 1)
    )
    bmesh.ops.transform(bm, matrix=m, verts=bm.verts)
    return bm


def paint(obj, fn):
    """Sets the 'Col' corner colour of every loop from fn(world_position, normal) -> rgb."""
    me = obj.data
    if "Col" not in me.color_attributes:
        me.color_attributes.new("Col", "FLOAT_COLOR", "CORNER")
    layer = me.color_attributes["Col"]
    for loop in me.loops:
        v = me.vertices[loop.vertex_index]
        rgb = fn(obj.matrix_world @ v.co, v.normal)
        layer.data[loop.index].color = (*rgb, 1)
    me.color_attributes.active_color = layer


def white(obj):
    paint(obj, lambda p, n: (1, 1, 1))


def fbm(p, scale=1.0, octaves=3):
    return noise.fractal(Vector(p) * scale, 0.5, 2.0, octaves, noise_basis="PERLIN_ORIGINAL")


def join(objects, name):
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active
    # The joined name is the exported part name the game looks up, so it must be exact: move any
    # other object (a child part named the same, made earlier) out of its way.
    other = bpy.data.objects.get(name)
    if other is not None and other is not obj:
        other.name = name + "-old"
    obj.name = name
    obj.data.name = name
    return obj


def export(path, animations=False):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    kwargs = dict(
        filepath=path,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_animations=animations,
        export_vertex_color="ACTIVE",
    )
    if animations:
        kwargs.update(export_animation_mode="NLA_TRACKS", export_force_sampling=True)
    bpy.ops.export_scene.gltf(**kwargs)
    print("wrote", path, os.path.getsize(path), "bytes")
