import bpy,sys
from mathutils import Matrix
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.fbx(filepath=sys.argv[-2]);s=bpy.context.scene
for o in s.objects:
 o.animation_data_clear()
 if o.type=='MESH':
  if o.data.shape_keys:o.shape_key_clear()
 if o.type=='ARMATURE':
  for p in o.pose.bones:p.matrix_basis=Matrix.Identity(4)
# Normalize using common parent, retaining the original skin and UV.
roots=[o for o in s.objects if not o.parent];e=bpy.data.objects.new('NobleScale',None);s.collection.objects.link(e)
for o in roots:o.parent=e
e.scale=(180,180,180)
bpy.context.view_layer.update()
bpy.ops.export_scene.gltf(filepath=sys.argv[-1],export_format='GLB',export_animations=False,export_yup=True,export_materials='EXPORT',export_morph=False,export_all_influences=False)
