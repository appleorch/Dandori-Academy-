"""Lists the mesh islands that face inward (negative signed volume) in the game's parts.

    python art/scripts/check_faces.py

The game draws one side of each face; Blender's preview renders draw both, so an inside-out piece
only shows up in the game (as a hole, or the far side showing through). Open pieces (a disc of
tea, a leaf) have no volume to speak of and are skipped.
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy  # noqa: E402,F401
import bmesh  # noqa: E402

import common  # noqa: E402


def islands(obj):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    seen, out = set(), []
    for f in bm.faces:
        if f.index in seen:
            continue
        stack, group = [f], []
        seen.add(f.index)
        while stack:
            g = stack.pop()
            group.append(g)
            for e in g.edges:
                for h in e.link_faces:
                    if h.index not in seen:
                        seen.add(h.index)
                        stack.append(h)
        vol = 0.0
        for g in group:
            vs = [v.co for v in g.verts]
            for k in range(1, len(vs) - 1):
                vol += vs[0].dot(vs[k].cross(vs[k + 1])) / 6
        out.append((len(group), vol, group[0].calc_center_median().copy()))
    bm.free()
    return out


def main():
    import game_parts
    import household_props
    import meadow_props
    import wall_parts

    common.reset()
    game_parts.SHARED = common.material("Vertex", vcol=True)
    objs = [game_parts.unit_pot(), game_parts.potted_plant(), *meadow_props.all_props(), *household_props.all_props(), *wall_parts.all_parts()]
    objs += [game_parts.body(), game_parts.eye(), game_parts.pupil(), game_parts.arm(), game_parts.leg(), game_parts.foot(), game_parts.stalk(), game_parts.ember(), game_parts.dew(), game_parts.stone(), game_parts.spark(), game_parts.thorn()]
    bad = 0
    for obj in objs:
        for faces, vol, at in islands(obj):
            if vol < -1e-6:
                bad += 1
                print(f"inside out: {obj.name}: island of {faces} faces at {tuple(round(c, 2) for c in at)}, volume {vol:.4f}")
    print("inside-out islands:", bad)


if __name__ == "__main__":
    main()
