"""Cero Tickets. Escala métrica, eje vertical Z en Blender e Y en glTF."""
import sys, pathlib
root=pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'.tmp/blender'))
import bpy
from math import pi
out=root/'assets/models'
out.mkdir(parents=True,exist_ok=True)
for arena in range(2):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mats=[]
    for col in [(0.035,0.06,0.09,1),(0.93,0.39,0.025,1),(0.12,0.43,0.62,1),(0.43,0.52,0.54,1)]:
        m=bpy.data.materials.new('Acabado '+str(len(mats)))
        m.diffuse_color=col
        m.metallic=.44
        mats.append(m)
    def box(x,y,z,w,d,h,i):
        bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z))
        o=bpy.context.object
        o.scale=(w,d,h)
        bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
        mod=o.modifiers.new('Bisel','BEVEL')
        mod.width=.008
        mod.segments=2
        bpy.ops.object.modifier_apply(modifier=mod.name)
        o.data.materials.append(mats[i])
    # Baliza de suelo. La base está en cero y cabe dentro de la marca.
    box(0,0,.035,.48,.34,.07,0)
    box(0,0,.084,.38,.26,.06,1+arena)
    for side in (-1,1):
        box(side*.213,0,.092,.046,.31,.092,3)
        box(0,side*.148,.072,.41,.035,.075,0)
        for j in range(4):
            box(.015+j*.04,side*.076,.119,.024,.063,.017,0)
    box(-.091,0,.124,.13,.19,.025,0)
    box(-.091,0,.14,.106,.16,.014,2-arena)
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.join()
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    bpy.ops.wm.save_as_mainfile(filepath=str(root/'.tmp'/('baliza'+str(arena)+'.blend')))
    bpy.ops.export_scene.gltf(filepath=str(out/('baliza'+str(arena)+'.glb')),export_format='GLB',export_yup=True)
