"""Build the editable, self-contained B studio project from its exported GLB."""
import os
import sys
import bpy
from mathutils import Vector

args = sys.argv[sys.argv.index('--')+1:]
dest = os.path.abspath(args[0])
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = 24
scene.render.film_transparent = True
scene.render.engine = 'CYCLES'
scene.cycles.samples = 80
scene.cycles.use_denoising = False
scene.render.resolution_x = 1600
scene.render.resolution_y = 1600
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
bpy.ops.import_scene.gltf(filepath=os.path.join(dest,'model','Dida-B.glb'),merge_vertices=False)
scene.frame_set(1)
clips = {'Idle':144, 'Collect':84, 'Nibble':54, 'Sort':48, 'Listen':36, 'Hop':24, 'Sleep':144,'Scout':84,'Wash':90,'Cache':78}
starts = {}
cursor = 1
for name, length in clips.items():
    starts[name] = cursor
    scene.timeline_markers.new(name, frame=cursor)
    cursor += length
scene.frame_start = 1
scene.frame_end = cursor-1

# Imported glTF actions are stored on both transforms and shape keys.
# Lay them out end to end so Space plays every gesture in one pass.
takes = set()
for owner in [*bpy.data.objects, *bpy.data.shape_keys]:
    anim = owner.animation_data
    if not anim:
        continue
    anim.action = None
    for track in anim.nla_tracks:
        if track.name not in starts:
            raise ValueError('Unexpected action '+track.name)
        takes.add(track.name)
        track.lock = False
        track.mute = False
        for strip in track.strips:
            strip.extrapolation = 'NOTHING'
            strip.frame_start_ui = starts[track.name]
            assert abs(strip.frame_end - starts[track.name] - clips[track.name]) < .01
assert takes == set(clips)
scene.frame_set(1)
studio = bpy.data.collections.new('Studio')
scene.collection.children.link(studio)
target = Vector((.032,0,.15))
def place(name, data, location):
    obj = bpy.data.objects.new(name, data)
    studio.objects.link(obj)
    obj.location = location
    obj.rotation_euler = (target-obj.location).to_track_quat('-Z','Y').to_euler()
    return obj

cam = bpy.data.cameras.new('Portrait')
cam.type = 'ORTHO'
cam.ortho_scale = .343
cam.clip_start = .005
scene.camera = place('Portrait',cam,(.032,-1.48,.17))
for name, location, size, power, color in [
    ('Key',(-.39,-.42,.53),.42,6.3,(1,.9,.81)),
    ('Fill',(.57,-.42,.38),.53,3.1,(.79,.89,1)),
    ('Rim',(.25,.34,.54),.34,8.2,(1,.78,.6)),
    ('Edge',(-.32,.08,.27),.25,2.2,(1,.79,.62))]:
    lamp = bpy.data.lights.new(name,'AREA')
    lamp.energy = power
    lamp.color = color
    lamp.shape = 'DISK'
    lamp.size = size
    place(name,lamp,location)
scene.world = bpy.data.worlds.new('Ambient')
scene.world.use_nodes = True
bg = scene.world.node_tree.nodes.get('Background')
bg.inputs[0].default_value = (.8,.79,.81,1)
bg.inputs[1].default_value = .28
for obj in bpy.data.objects:
    if obj.type == 'EMPTY':
        obj.empty_display_size = .02 if not obj.parent else 12
    obj.select_set(False)
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == 'VIEW_3D':
            view = area.spaces.active
            view.clip_start = .001
            view.overlay.show_overlays = False
            view.shading.color_type = 'VERTEX'
            view.region_3d.view_distance = .48
            view.region_3d.view_location = target
            view.region_3d.view_rotation = scene.camera.rotation_euler.to_quaternion()
            view.region_3d.view_perspective = 'CAMERA'
            view.region_3d.view_camera_zoom = 14
scene.render.filepath = '//Dida-B-'
bpy.ops.file.pack_all()
bpy.context.preferences.filepaths.save_version = 0

# Test both edges of the visible interval and each animation boundary.
for frame in sorted({1, 162, 163, 164, 175, 197, 202, 203, 236, 400, 524, 534, *starts.values()}):
    scene.frame_set(frame)
    card = bpy.data.objects['File']
    print('Frame',frame,'file',round(card.scale[0],4),'nut',round(bpy.data.objects['Acorn'].scale[0],3))
    assert (card.scale[0] > .0001) == (164 <= frame <= 202)
    if frame == 175:
        assert card.scale[0] > .99 and bpy.data.objects['Acorn'].scale[0] < .001
assert len([i for i in bpy.data.images if i.packed_file]) >= 5
scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(dest,'model','Dida-B.blend'),compress=True)
if '--check' in args:
    scene.frame_set(1)
    scene.render.resolution_percentage = 40
    scene.cycles.samples = 12
    scene.render.filepath = os.path.join(dest,'render','studio-check.png')
    bpy.ops.render.render(write_still=True)
