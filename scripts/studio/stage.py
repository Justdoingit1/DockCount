"""DockCount's small-scale virtual set. World-space units are metres, Y up."""
from math import *
import moderngl as gl, numpy as np, os, sys
from pyglm import glm as g
from functools import lru_cache
from contextlib import contextmanager
from pathlib import Path
base = Path(os.environ.get("STUDIO_OUT","../../work/studio"))
vec = g.vec3
def mesh(kind):
    v,t=[],[]
    def patch(points):
        start=len(v)
        w=len(points[0])
        for j,row in enumerate(points):
            for i,p in enumerate(row):
                v.append(p)
                if i*j:
                    k=start+i+j*w
                    t.extend([k-w-1,k-w,k,k,k-1,k-w-1])
    if kind=='box':
        for axis in range(3):
            for side in (-1,1):
                def vertex(i,j):
                    a=[0,0,0]
                    a[axis]=side
                    a[(axis+1)%3]=max(-1,min(1,i))
                    a[(axis+2)%3]=max(-1,min(1,j))
                    n=g.normalize(vec(a))
                    q=[copysign(1,x) for x in a]
                    return [*q,*n]
                r=(-1,-.45,-0.,0.,.45,1)
                patch([[vertex(i,j) for i in r] for j in r])
    else:
        if kind=='tube':
            profile=[(cos(phi),sin(phi),s) for s in [-1,1] for phi in ((-pi/2,-1.08,-.52,0) if s==-1 else (0,.52,1.08,pi/2))]
            segs=36
        else:
            segs=12 if kind=='seed' else 28
            profile=[(cos(phi),sin(phi),None) for phi in np.linspace(-pi/2,pi/2,segs//2+1)]
        def vertex(i,r,z,s):
            x,y=cos(i*tau/segs),sin(i*tau/segs)
            n=[x*r,y*r,z]
            return [*([x,y,s] if s else n),*n]
        patch([[vertex(i,*p) for i in range(segs+1)] for p in profile])
        if kind=='tube':
            for j in (0,len(profile)-1):
                for i in range(1,segs-1):
                    t.extend([j*(segs+1)+k for k in (0,i,i+1)])
    return np.array(v,'f4'),np.array(t,'i4')

class Scene:
    def __init__(self):
        self.frames={k:[] for k in ['box','tube','orb','seed']}
        self.m=g.mat4(1)
    @contextmanager
    def move(self,x=0,y=0,z=0,ry=0,rx=0,rz=0):
        prev=self.m
        self.m=xform(prev,x,y,z,ry,rx,rz)
        yield
        self.m=prev
    def add(self,kind,pos,dims,col,r=0,ry=0,rx=0,rz=0,shine=.04,tex=0):
        m=xform(self.m,*pos,ry,rx,rz)
        self.pack(m,kind,dims,col,r,shine,tex)
    def pack(self,m,kind,dims,col,r,shine,tex):
        w,h,d=dims
        self.frames[kind].append((*m[0].xyz,*m[1].xyz,*m[2].xyz,*m[3].xyz,w*.5,h*.5,d*.5,r,*rgb(col),shine,tex))
    def box(self,x,y,z,w,h,d,c,r=.015,**kw):
        self.add('box',(x,y,z),(w,h,d),c,min(r,min(w,h,d)*.49),**kw)
    def ball(self,x,y,z,w,h,d,c,**kw):
        self.add('orb',(x,y,z),(w,h,d),c,**kw)
    def dot(self,x,y,z,w,h,d,c,**kw):
        self.add('seed',(x,y,z),(w,h,d),c,**kw)
    def disk(self,x,y,z,w,d,c,r=.01,**kw):
        self.add('tube',(x,y,z),(w,w,d),c,min(r,min(w,d)*.49),**kw)
    def rod(self,a,b,width,c,r=None):
        a,b=vec(a),vec(b)
        L=g.distance(a,b)
        if L<.0001: return
        m=g.translate(self.m,(a+b)*.5)*g.mat4_cast(g.quat(vec(0,0,1),(b-a)/L))
        self.pack(m,'tube',(width,width,L),c,min(L*.48,width*.48 if r==None else r),.035,0)
def xform(m,x,y,z,ry,rx,rz):
    m=g.translate(m,vec(x,y,z))
    if ry:m=g.rotate(m,ry,vec(0,1,0))
    if rx:m=g.rotate(m,rx,vec(1,0,0))
    if rz:m=g.rotate(m,rz,vec(0,0,1))
    return m
@lru_cache(None)
def rgb(code):
    return tuple(int(code[i:i+2],16)/255 for i in [0,2,4])

head='#version 330\n'
vert=head+"""
in vec3 pos,normal,xx,yy,zz,base;
in vec4 ext,col;
in float label;
out vec3 wp,n;
out vec2 uv;
flat out vec4 tint;
flat out float decal;
uniform mat4 view;
void main(){
 mat3 R=mat3(xx,yy,zz);
 vec3 local=pos*(ext.xyz-ext.w)+normal*ext.w;
 wp=R*local+base;
 n=R*normalize(normal/ext.xyz*step(ext.w,0.)+normal*step(.000001,ext.w));
 uv=local.xy/ext.xy*vec2(.5,-.5)+.5;
 tint=col;
 decal=normal.z>.90?label:0.;
 gl_Position=view*vec4(wp,1.);
}"""
frag=head+"""
in vec3 wp,n;
in vec2 uv;
flat in vec4 tint;
flat in float decal;
uniform sampler2DShadow shadows;
uniform sampler2D atlas;
uniform mat4 lightPV;
uniform mat3 cam;
uniform vec3 sun,eye;
uniform float span;
layout(location=0) out vec4 color;
layout(location=1) out vec4 geo;
float shadow(vec3 p,float ndl){
 vec3 v=(lightPV*vec4(p,1.)).xyz*.5+.5;
 if(max(abs(v.x-.5),abs(v.y-.5))>.499)return 1.;
 v.z-=.000048+.00012*(1.-ndl);
 float z=0.;
 vec2 o=vec2(.00025,0);
 for(int i=0;i<12;i++){
    z+=texture(shadows,vec3(v.xy+o*sqrt(float(i)+.2),v.z));
    o=mat2(-.737,.675,-.675,-.737)*o;
 }
 return z/12.;
}
void main(){
 vec3 N=normalize(n),V=normalize(eye-wp);
 vec3 c=tint.rgb;
 if(decal>.5){
    vec2 cell=vec2(mod(decal-1.,2.),floor((decal-1.)/2.));
    vec4 tex=texture(atlas,(cell+clamp(uv,vec2(.001),vec2(.999)))*vec2(.5,.125));
    c=mix(c,tex.rgb,tex.a);
 }
 vec3 H=normalize(V+sun);
 float day=max(dot(N,sun),0.);
 float sunlit=day>0.?shadow(wp+N*span*.00085,day):0.;
 float rim=pow(1.-max(0.,dot(N,V)),3.);
 float sh=tint.w;
 vec3 a=c*c;
 vec3 bounce=mix(vec3(.324,.215,.156),vec3(.409,.565,.73),N.y*.5+.5);
 vec3 direct=vec3(1.,.828,.577)*1.48*sunlit;
 vec3 radiance=a*(bounce+direct*day)+sh*(direct*(.45*pow(max(dot(H,N),0.),24.)+1.25*pow(max(dot(H,N),0.),84.))+vec3(.55,.7,.79)*rim*.92);
 if(sh>1.)radiance+=a*1.35;
 vec3 v=cam*(wp-eye);
 color=vec4(sqrt(max(radiance,vec3(0))),1.);
 geo=vec4(cam*N,-v.z);
}"""
quad=head+"""
out vec2 uv;
void main(){
 uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 gl_Position=vec4(uv*2.-1.,0.,1.);
}"""
ao=head+"""
uniform sampler2D lit,depth;
uniform float focus,rat,fl,blur;
in vec2 uv;
out vec4 dest;
void main(){
 vec4 a=texture(depth,uv);
 vec3 c=texture(lit,uv).rgb;
 if (a.w<.01){dest=vec4(mix(vec3(.99,.88,.67),vec3(.49,.8,.95),uv.y),.95);return;}
 vec2 dir=vec2(.866,.5);
 vec2 aspect=vec2(rat,1.);
 vec2 v=(uv-.5)*2./(fl*aspect);
 float occ=0.;
 float radius=focus*.058;
 for (int i=0;i<20;i++){
   float r=(float(i)+1.)/20.;
   vec2 delta=dir*r*r*radius;
   float z=texture(depth,uv+delta*aspect*.5*fl/a.w).w;
   vec3 diff=vec3(delta*(z/a.w)+v*(z-a.w),a.w-z);
   float dist=length(diff);
   float d=dot(a.xyz,diff)/(dist+.0001);
   occ+=max(0.,d-.11)*max(1.-dist/radius,0.);
   dir=mat2(-.737,.675,-.675,-.737)*dir;
 }
 c*=exp(-vec3(.091,.103,.110)*occ);
 float haze=clamp((a.w/focus-1.22)*.275,0.,.64);
 c=mix(c,vec3(.99,.868,.688),haze);
 float coc=clamp((abs(1.-focus/a.w)-.051)*blur,0.,1.);
 dest=vec4(c,coc);
}"""
post=head+"""
in vec2 uv;
uniform sampler2D src;
uniform float rat;
out vec4 dest;
void main(){
 vec4 b=texture(src,uv);
 vec3 col=b.xyz;
 vec2 dir=vec2(0,1);
 float f=1.;
 if (b.a>.035) {
    for(int i=0;i<24;i++){
       float d=sqrt((float(i)+.5)/24.);
       vec4 p=texture(src,uv+dir*vec2(rat,1.)*d*.017*b.a);
       float w=clamp(p.a*5./b.a,.035,1.);
       col+=w*p.rgb; f+=w;
       dir=mat2(-.737,.675,-.675,-.737)*dir;
    }
    col/=f;
 }
 col=col*1.06-.035;
 col=max(vec3(0.),col);
 vec3 peak=max(vec3(0.),col-.76);
 col=col-peak+peak/(1.+peak*2.95);
 col=col*.983+vec3(.010,.019,.024);
 col*=1.031-.37*dot(uv-.5,uv-.5);
 col+=.014*(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5);
 dest=vec4(col,1.);
}"""
class Stage:
    def __init__(self,w,h):
        self.w,self.h=w,h
        c=self.c=gl.create_standalone_context()
        print(c.info['GL_RENDERER'],w,h,flush=True)
        self.p=c.program(vertex_shader=vert,fragment_shader=frag)
        self.sunp=c.program(vertex_shader=vert,fragment_shader=head+"void main(){}")
        self.mats={}
        for kind in ('tube','orb','seed','box'):
            raw,idx=mesh(kind)
            v=c.buffer(raw)
            i=c.buffer(idx)
            buf=c.buffer(reserve=15000*84,dynamic=True)
            def vao(p):
                return c.vertex_array(p,[(v,'3f 3f','pos','normal'),(buf,'3f 3f 3f 3f 4f 4f 1f /i','xx','yy','zz','base','ext','col','label')],i,skip_errors=True)
            self.mats[kind]=(buf,vao(self.sunp),vao(self.p))
        self.atlas=c.texture((2048,2048),4,(base/'signs.rgba').read_bytes())
        self.atlas.build_mipmaps()
        self.atlas.anisotropy=8
        self.sm=c.depth_texture((3072,3072))
        self.sm.repeat_x=self.sm.repeat_y=False
        self.shadows=c.framebuffer([],self.sm)
        def tex(form='f2'):
            a=c.texture((w,h),4,dtype=form)
            a.repeat_x=a.repeat_y=False
            return a
        self.lit,self.depth,self.ao=tex(),tex('f4'),tex()
        self.depth.filter=gl.NEAREST,gl.NEAREST
        self.gbuf=c.framebuffer([self.lit,self.depth],c.depth_renderbuffer((w,h)))
        self.surface=c.framebuffer([self.ao])
        self.final=c.framebuffer([tex('f1')])
        self.pass1=c.program(vertex_shader=quad,fragment_shader=ao)
        self.pass2=c.program(vertex_shader=quad,fragment_shader=post)
        self.first=c.vertex_array(self.pass1,[])
        self.last=c.vertex_array(self.pass2,[])
    def frame(self,scene,eye,target,fov,span,focus=0,blur=1.7,sun=(.75,1.,.38)):
        eye,target=vec(eye),vec(target)
        sun=g.normalize(vec(sun))
        up=vec(0,1,0)
        c=self.c
        view=g.lookAt(eye,target,up)
        proj=g.perspective(radians(fov),self.w/self.h,.03,110.)
        if self.w/self.h>1.9:
            proj[0][0]*=.823
            proj[1][1]*=.823
            proj[2][0]=-.317
            proj[2][1]=-.039
        pv=g.ortho(-span,span,-span,span,.1,65.)*g.lookAt(target+sun*30,target,up)
        self.shadows.use()
        self.shadows.clear(depth=1)
        c.enable(gl.DEPTH_TEST)
        self.sunp['view'].write(pv)
        for k,(buf,b,a) in self.mats.items():
            items=scene.frames[k]
            if items:
                buf.write(np.asarray(items,dtype='f4'))
                b.render(instances=len(items))
        self.gbuf.use()
        self.gbuf.clear(0,0,0,0,depth=1)
        p=self.p
        p['view'].write(proj*view)
        p['eye'].value=tuple(eye)
        p['sun'].value=tuple(sun)
        p['span'].value=span
        p['cam'].write(g.mat3(view))
        p['lightPV'].write(pv)
        self.sm.use(0)
        self.atlas.use(1)
        p['atlas'].value=1
        p['shadows'].value=0
        for k,(buf,b,a) in self.mats.items():
            if scene.frames[k]:a.render(instances=len(scene.frames[k]))
        c.disable(gl.DEPTH_TEST)
        self.surface.use()
        self.depth.use(2)
        self.lit.use(3)
        self.pass1['lit'].value=3
        self.pass1['depth'].value=2
        self.pass1['focus'].value=focus or g.distance(eye,target)
        self.pass1['fl'].value=proj[1][1]
        self.pass1['blur'].value=blur
        self.pass1['rat'].value=self.h/self.w
        self.first.render(vertices=3)
        self.final.use()
        self.ao.use(4)
        self.pass2['src'].value=4
        self.pass2['rat'].value=self.h/self.w
        self.last.render(vertices=3)
        return self.final.read(components=4)
