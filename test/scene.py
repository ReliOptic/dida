"""Verify animation and packing in the re-opened .blend, without rendering."""
import bpy
import math

scene = bpy.context.scene
assert scene.render.film_transparent
assert scene.render.fps == 24 and scene.frame_end == 786
assert sorted(m.frame for m in scene.timeline_markers) == [1,145,229,283,331,367,391,535,619,709]
assert len([i for i in bpy.data.images if i.packed_file]) >= 5
for name in ['Spruce_Wool', 'Copper_Flock']:
    mat = bpy.data.materials[name]
    shader = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    assert shader.inputs['Roughness'].default_value > .99
    assert shader.inputs['Metallic'].default_value == 0
    assert shader.inputs['Normal'].is_linked
    assert shader.inputs['Base Color'].is_linked
    print(name, 'linked normal and base colour, roughness', shader.inputs['Roughness'].default_value)
card = bpy.data.objects['File']
for track in card.animation_data.nla_tracks:
    assert not track.mute
    for strip in track.strips:
        assert strip.frame_end > strip.frame_start
# Evaluate the node transforms without repeatedly rebuilding the dense mesh cache.
for obj in scene.objects:
    if obj.type == 'MESH':
        obj.hide_viewport = True
def smooth(a, b, t):
    k = min(1, max(0, (t - a) / (b - a)))
    return k*k*(3 - 2*k)

visible = []
for f in range(1,787):
    scene.frame_set(f)
    assert math.isfinite(card.scale[0])
    if card.scale[0] > .0001:
        visible.append(f)
        t = (f - 145) / 24
        if t < 1.625:
            h = 742 + 26 * (1 - smooth(0, .32, t - .75))
        else:
            p = t - 1.625
            h = 742 - 22 * smooth(.09, .57, p) * (1 - smooth(.79, 1.34, p))
        assert abs(card.location.z - h) < .001, (f,card.location.z,h)
assert visible == list(range(164,203)), visible
print('786 frames checked. File visible on 164-202 only.')
