"""Original synthetic bench supply. Run blender -b -t 5 -P tools/instrument.py."""
import bpy as b, math as m, os
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
s.render.engine='CYCLES'
s.cycles.samples=14
s.cycles.use_denoising=True
s.render.resolution_x=1500
s.render.resolution_y=1120
s.render.film_transparent=True
s.render.filepath=os.path.abspath('public/instrument.png')
s.world=b.data.worlds.new("studio")
s.world.color=(.13,.15,.19)
def mat(rgb,metal=.2,rough=.32,power=0):
    a=b.data.materials.new(str(rgb))
    a.use_nodes=True
    p=a.node_tree.nodes.get("Principled BSDF").inputs
    p["Base Color"].default_value=(*rgb,1)
    p["Metallic"].default_value=metal
    p["Roughness"].default_value=rough
    if power:
        p["Emission Color"].default_value=(*rgb,1)
        p["Emission Strength"].default_value=power
    return a
alloy=mat((.28,.32,.36),.7)
graph=mat((.065,.078,.095),.48)
dark=mat((.019,.022,.029))
rubber=mat((.009,.011,.016),.1,.48)
black=mat((.002,.003,.005),.1,.24)
glass=mat((.004,.017,.024),.35,.14)
silver=mat((.58,.61,.67),.85,.22)
red=mat((.6,.021,.009))
white=mat((.84,.87,.93))
mint=mat((.018,.68,.55),.15,.21,3)
green=mat((.03,.95,.32),.1,.2,4)
def finish(a,r=0):
    o=b.context.object
    o.data.materials.append(a)
    if r:
        v=o.modifiers.new("Edge","BEVEL")
        v.width=r
        v.segments=4
        v.harden_normals=True
        o.modifiers.new('Normal','WEIGHTED_NORMAL')
    return o
def box(x,y,z,w,d,h,a,r=.02):
    b.ops.mesh.primitive_cube_add(location=(x,y,z))
    o=b.context.object
    o.dimensions=(w,d,h)
    b.ops.object.transform_apply(location=False,rotation=False,scale=True)
    return finish(a,r)
def cyl(x,y,z,r,d,a,bev=.01):
    b.ops.mesh.primitive_cylinder_add(vertices=64,radius=r,depth=d,location=(x,y,z),rotation=(m.pi/2,0,0))
    return finish(a,bev)
def label(x,y,z,t,f,a=white):
    b.ops.object.text_add(location=(x,y,z),rotation=(m.pi/2,0,0))
    o=finish(a)
    o.data.body=t
    o.data.align_x='CENTER'
    o.data.align_y='CENTER'
    o.data.size=f
    o.data.space_character=1.11
box(0,.3,0,5.6,4.3,3.64,graph,.21)
box(0,.22,0,5.62,3.6,3.66,alloy,.17)
for x in [-1,1]:
    for y in [-1.41,1.85]:
        box(2.16*x,y,-1.92,.78,.64,.26,rubber,.09)
    for k in range(19):
        for z in [.72,-.59]:
            box(2.805*x,-1.21+.154*k,z,.026,.071,1.06,black,.013)
    for y in [-1.37,1.86]:
        for z in [-1.47,1.47]:
            cyl(2.81*x,y,z,.067,.024,dark).rotation_euler=(0,m.pi/2,0)
for i in range(27):
    box(-2.08+i*.16,1.09,1.826,.072,1.29,.024,dark,.011)
box(0,-1.82,0,5.86,.66,3.94,rubber,.24)
box(0,-2,0,5.69,.41,3.8,alloy,.17)
box(0,-2.12,0,5.58,.25,3.69,graph,.12)
for x in [-2.57,2.57]:
    for z in [-1.59,1.59]:
        cyl(x,-2.25,z,.077,.03,black)
        cyl(x,-2.269,z,.057,.025,alloy)
        for angle in [.4,1.97]:
            box(x,-2.285,z,.082,.008,.015,black,0).rotation_euler[1]=angle
label(-1.78,-2.25,1.53,"SL-305D",.168)
label(-.11,-2.25,1.53,"DC POWER SUPPLY",.107)
box(-.82,-2.26,.525,3.43,.17,1.57,dark,.075)
box(-.82,-2.355,.525,3.23,.05,1.37,glass,.024)
def digit(x,z,n):
    for i,(dx,dz) in enumerate([(0,.32),(.172,.161),(.172,-.161),(0,-.32),(-.172,-.161),(-.172,.161),(0,0)]):
        h=i in [0,3,6]
        box(x+dx,-2.387,z+dz,.292 if h else .057,.009,.056 if h else .264,mint if str(i) in ['12','01346','1256','0123456'][n] else glass,.004)
for i,x in enumerate([-1.96,-1.415,-.74,-.195]):
    digit(x,.56,i)
cyl(-1.09,-2.389,.246,.048,.01,mint)
label(.39,-2.39,.37,"V",.29,mint)
label(1.86,-2.25,1.49,"VOLTAGE",.135)
label(1.86,-2.25,-.245,"CURRENT",.135)
for z,r in [(.65,.55),(-1.015,.455)]:
    x=1.86
    cyl(x,-2.29,z,r+.052,.14,black)
    cyl(x,-2.523,z,r,.438,dark)
    for k in range(54):
        a=k*m.pi/27
        cyl(x+r*m.sin(a),-2.53,z+r*m.cos(a),.016,.36,rubber,.004)
    cyl(x,-2.755,z,r-.025,.072,alloy)
    cyl(x,-2.79,z,r-.066,.035,graph)
    box(x,-2.815,z+r*.68,.036,.014,r*.43,white)
    for k in range(-13,14):
        a=k*.179
        box(x+(r+.13)*m.sin(a),-2.26,z+(r+.13)*m.cos(a),.017,.016,.076 if k%3==0 else .035,white,.003).rotation_euler[1]=a
for i,t in enumerate(["SET","LOCK","OUT"]):
    x=-2.19+.76*i
    box(x,-2.29,-.639,.61,.18,.303,rubber,.055)
    label(x,-2.39,-.639,t,.112)
cyl(.27,-2.265,-.64,.124,.06,black)
cyl(.27,-2.31,-.64,.084,.063,green)
label(.646,-2.25,-.64,"C.V",.115)
box(-2.17,-2.32,-1.31,.534,.2,.611,black,.058)
box(-2.17,-2.438,-1.31,.41,.145,.505,dark,.042).rotation_euler[0]=-.19
label(-2.17,-2.55,-1.201,"I",.15)
label(-2.17,-2.53,-1.43,"O",.115)
for x,a,t in [(-1.05,rubber,"−"),(-.24,alloy,"GND"),(.57,red,"+")]:
    label(x,-2.25,-.97,t,.139)
    for y,r,d,c in [(-2.31,.306,.155,black),(-2.45,.26,.26,a),(-2.603,.205,.05,a),(-2.634,.154,.021,silver),(-2.65,.102,.025,black)]:
        cyl(x,y,-1.371,r,d,c)
    for k in range(30):
        cyl(x+.257*m.sin(k*.2094),-2.469,-1.371+.257*m.cos(k*.2094),.016,.213,a,.005)
def aim(o,target):
    o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
b.ops.object.camera_add(location=(8,-16,6.6))
s.camera=c=b.context.object
c.data.type='ORTHO'
c.data.ortho_scale=8.55
aim(c,(0,-.12,-.12))
for pos,size,color,energy in [((-4,-6,7),5,(.78,.88,1),890),((3,4,5),4,(.28,.88,1),870),((5,-6,1),4,(.73,.82,1),285),((-5,1,2),3,(.32,.65,1),410)]:
    b.ops.object.light_add(type='AREA',location=pos)
    l=b.context.object
    l.data.shape='DISK'
    l.data.size=size
    l.data.energy=energy
    l.data.color=color
    aim(l,(0,0,0))
b.context.view_layer.update()
for p in [(.27,-2.35,-.64),(-2.39,-2.39,1.14),(.73,-2.39,-.1)]:
    q=world_to_camera_view(s,c,Vector(p))
    print('ROI',q.x,1-q.y)
b.ops.render.render(write_still=True)
