"""Preview renders (Cycles, CPU) of the procedural models.

    python art/scripts/render.py emberling <out_dir>
    python art/scripts/render.py flowerpot <out_dir>
    python art/scripts/render.py meadow <out_dir>
    python art/scripts/render.py crowns <out_dir>
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402

from common import hex_rgb  # noqa: E402


def stage(size=900, samples=64):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    try:
        scene.cycles.use_denoising = True
        scene.cycles.denoiser = "OPENIMAGEDENOISE"
    except Exception:
        pass
    scene.render.resolution_x = size
    scene.render.resolution_y = size
    scene.render.film_transparent = False
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"

    world = bpy.data.worlds.new("World")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (*hex_rgb("#cfe2f2"), 1)
    bg.inputs["Strength"].default_value = 0.9

    sun = bpy.data.objects.new("Sun", bpy.data.lights.new("Sun", "SUN"))
    sun.data.energy = 3.2
    sun.data.color = hex_rgb("#fff1d8")
    sun.data.angle = math.radians(6)
    sun.rotation_euler = (math.radians(50), 0, math.radians(-35))
    scene.collection.objects.link(sun)

    ground_mat = bpy.data.materials.new("Ground")
    ground_mat.use_nodes = True
    ground_mat.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (*hex_rgb("#7fb04f"), 1)
    ground_mat.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.95
    bpy.ops.mesh.primitive_plane_add(size=200)
    bpy.context.active_object.data.materials.append(ground_mat)


def camera(location, target, lens=70):
    cam = bpy.data.objects.get("Cam")
    if cam is None:
        cam = bpy.data.objects.new("Cam", bpy.data.cameras.new("Cam"))
        bpy.context.scene.collection.objects.link(cam)
        bpy.context.scene.camera = cam
    cam.data.lens = lens
    cam.location = location
    direction = Vector(target) - Vector(location)
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()


def shot(path):
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print("rendered", path)


def emberling(out):
    import sproutling

    sys.argv.append("--no-export")
    rig = sproutling.main()
    for track in rig.animation_data.nla_tracks:  # the rest pose, not the clips
        track.mute = True
    for pb in rig.pose.bones:
        pb.location, pb.rotation_euler, pb.scale = (0, 0, 0), (0, 0, 0), (1, 1, 1)
    stage()
    views = {
        "front": ((0.6, -2.9, 1.1), (0, 0, 0.55)),
        "back": ((-1.4, 2.5, 1.3), (0, 0, 0.55)),
        "side": ((2.9, -0.2, 0.95), (0, 0, 0.55)),
    }
    for name, (loc, tgt) in views.items():
        camera(loc, tgt)
        shot(os.path.join(out, f"emberling-{name}.png"))
    # one frame of each clip, from the front three-quarter view
    camera((1.0, -2.8, 1.2), (0, 0, 0.55))
    frames = {"Idle": 1, "Walk": 7, "Run": 5, "Carry": 7, "Thrown": 4}
    for name, frame in frames.items():
        rig.animation_data.action = bpy.data.actions[name]
        bpy.context.scene.frame_set(frame)
        shot(os.path.join(out, f"emberling-pose-{name.lower()}.png"))


def flowerpot(out):
    import flowerpot as fp

    sys.argv.append("--no-export")
    fp.main()
    stage()
    camera((7, -17, 11), (0, 0, 4.2), 55)
    shot(os.path.join(out, "flowerpot-front.png"))
    camera((0.5, -8, 20), (0, 0, 4), 45)
    shot(os.path.join(out, "flowerpot-top.png"))
    camera((3.2, -6.5, 7.6), (0, 0, 5.3), 50)
    shot(os.path.join(out, "flowerpot-close.png"))


def meadow(out):
    from common import reset
    import meadow_props

    reset()
    from common import material

    props = meadow_props.all_props()
    vcol = material("Vertex", rough=0.6, vcol=True)
    for obj in props:  # the game supplies the material; here, one that shows vertex colours
        obj.data.materials.clear()
        obj.data.materials.append(vcol)
    # Laid out in a row for one picture: can, trowel (two parts), glove, hoop, button.
    spots = {"watering-can": (-15, 2), "trowel-blade": (-3, 3), "trowel-handle": (-3, 3), "glove": (8, 3), "croquet-hoop": (15, 2), "button": (2, -5)}
    for obj in props:
        x, y = spots[obj.name]
        obj.location = (x, y, 0)
    stage(size=1400)
    bpy.context.scene.render.resolution_y = 800
    camera((0, -36, 24), (0, 0, 1.5), 40)
    shot(os.path.join(out, "meadow-props.png"))
    camera((-10, -10, 9), (-12, 2, 3), 45)
    shot(os.path.join(out, "meadow-close-can.png"))
    camera((8, -6, 8), (8, 3, 0.4), 45)
    shot(os.path.join(out, "meadow-close-glove.png"))


def crowns(out):
    from common import material, reset
    import game_parts as gp

    reset()
    tints = {"ember": "#ff8a3a", "dew": "#7fc8ff", "stone": "#b8a890", "spark": "#ffe04a", "thorn": "#b07ad8"}
    for i, name in enumerate(tints):
        obj = getattr(gp, name)()
        obj.data.materials.clear()
        mat = material(name, rough=0.6, vcol=True)
        tint = mat.node_tree.nodes.new("ShaderNodeMix")  # vertex shading times the game's tint
        tint.data_type = "RGBA"
        tint.blend_type = "MULTIPLY"
        tint.inputs[0].default_value = 1.0
        nodes = mat.node_tree.nodes
        mat.node_tree.links.new(nodes["Color Attribute"].outputs["Color"], tint.inputs[6])
        tint.inputs[7].default_value = (*hex_rgb(tints[name]), 1)
        mat.node_tree.links.new(tint.outputs[2], nodes["Principled BSDF"].inputs["Base Color"])
        obj.data.materials.append(mat)
        obj.scale = (6, 6, 6)
        obj.location = ((i - 2) * 2.6, 0, 0)
    stage(size=1400)
    bpy.context.scene.render.resolution_y = 560
    camera((0, -15, 6.5), (0, 0, 0.9), 50)
    shot(os.path.join(out, "crowns.png"))


if __name__ == "__main__":
    which, out = sys.argv[1], sys.argv[2]
    os.makedirs(out, exist_ok=True)
    {"emberling": emberling, "flowerpot": flowerpot, "meadow": meadow, "crowns": crowns}[which](out)
