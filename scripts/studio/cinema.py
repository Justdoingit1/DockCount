"""Shoot the miniature market. Run from the DockCount folder after signs.mjs."""
from cast import *
from time import perf_counter
from subprocess import Popen,PIPE,run
def take(i,u):
    s=Scene()
    if i==0:
        x=-14+20*u-2*u*u
        road(s)
        truck(s,x,0,0,u*3.6,-x/.39)
        return s,(x+6.4-2.87*u,4.07+1.1*u,7.63+1.12*u),(x,1.035,0),29,9,9.85,1.51,(.57,1,.54)
    shop(s)
    action(s,i,u)
    if i==1:
        return s,(-2.67+2.15*u,2.29+.255*u,6.93-2.29*u),(-.39+.33*u,1.371-.113*u,0),29,5,0,1.7
    if i==2:
        return s,(-.017-.453*u,1.759+.214*u,1.593+.135*u),(-.787,1.121+.085*sin(u*pi),.3),27,2.2,0,2.
    if i==3:
        return s,(1.157-2.36*u,1.602+.484*u,4.271+1.01*u),(-.162-.612*u,1.348,0),30,4.1,0,1.95
    truck(s, -3.0+17.25*u,-.106,3.371,u*3.6,-u*17.25/.39)
    return s,(-2.14+2.91*u,2.704-.648*u,8.23-3.624*u),(0,1.429-.135*u,0),31,8,0,1.52
if __name__=='__main__':
    args=sys.argv[1:]
    proof='--proof' in args
    width=int(os.environ.get("WIDTH",960 if proof else 3840))
    height=width*9//16 if width not in (1024,2560) else width*15//32
    stage=Stage(width,height)
    ff=[os.environ.get('FFMPEG','ffmpeg'),'-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgba','-s',f'{width}x{height}','-r','25','-i','-','-vf','vflip']
    if not proof:
        enc=Popen(ff+['-an','-c:v','libx264','-pix_fmt','yuv420p','-crf','14','-preset','veryfast','-threads','4','-movflags','+faststart',str(base/f'market-{width}.mp4')],stdin=PIPE)
    start=perf_counter()
    for k,i in enumerate([int(n) for n in args if n.isdigit()] if proof else range(450)):
        pixels=stage.frame(*take(i//90,(i%90)/89))
        if proof:
            run(ff+['-frames:v','1','-threads','1',str(base/f'frame-{i}.png')],input=pixels,check=True)
        else:
            enc.stdin.write(pixels)
        if proof or k%15==0: print(i,round(perf_counter()-start,2),'seconds',flush=True)
    if not proof:
        enc.stdin.close()
        if enc.wait():raise RuntimeError("The encoder stopped before the final shot")
