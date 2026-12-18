"""Pose the people, their cargo and the return. Units are metres."""
from market_set import *
def tomato(s,x,y,z,i):
    with s.move(x,y,z,ry=i*2.61,rz=.17*sin(i)):
        s.ball(0,0,0,.152,.137,.149,['ee3214','fb4821','df3119'][i%3],shine=.205)
        s.rod((0,.054,0),(.013,.093,0),.012,green)
        for j in range(5):
            with s.move(ry=j*tau/5):
                s.dot(.023,.064,0,.063,.012,.024,green,rz=-.27)
def cucumber(s,x,y,z,i):
    with s.move(x,y,z,ry=.06*sin(i),rz=.07*cos(i)):
        s.box(0,0,0,.089,.09,.357,['387132','589231','2b6232'][i%3],.044,rx=.029,shine=.11)
        for j in range(3):
            s.rod((.022,.04,-.1),(.022,.04,.124),.004,'92bf46')
            s.dot(-.012,.045,-.086+j*.088,.008,.007,.009,'a5c846')
def pepper(s,x,y,z,i):
    with s.move(x,y,z,ry=1.85*i,rx=.17*cos(i),rz=.157*sin(i)):
        c=['ffac0b','ff8316','ffbc0d'][i%3]
        for j in range(4):
            a=j*pi/2
            s.ball(.039*cos(a),0,.039*sin(a),.108,.181,.114,c,shine=.23,rz=-cos(a)*.12,rx=sin(a)*.12)
        s.ball(0,.072,0,.085,.029,.084,'497521')
        s.rod((0,.069,0),(.015,.117,0),.028,'689634')
        s.rod((.012,.11,0),(.036,.129,0),.022,'689634')
        if i==5:
            s.ball(.014,.001,-.089,.053,.066,.015,'ad4e1e',ry=-.22,rz=-.28)
            s.ball(.022,-.013,-.098,.036,.039,.008,'7a3822',ry=-.19)
            s.ball(-.015,.026,-.093,.019,.016,.005,'b9681e')

def crate(s,x,y,z,k,angle=0,tilt=0,skip=False,tag=0):
    with s.move(x,y,z,ry=angle,rz=tilt):
        b=s.box
        wall='d89149'
        b(0,.031,0,.735,.062,.489,wall,.021)
        b(0,.114,-.235,.734,.191,.029,tan,.009)
        b(-.352,.121,0,.036,.204,.461,tan,.009)
        if k==2:
            # The front-right edge of the pepper carton has caved inward.
            b(-.067,.103,.235,.599,.183,.029,wall,.007)
            b(-.087,.208,.235,.56,.047,.029,tan,.006)
            b(.22,.167,.24,.091,.068,.025,tan,.003,rz=-.53)
            b(.349,.115,-.056,.032,.197,.379,tan,.006)
            b(.287,.058,.186,.188,.109,.043,wall,.009,ry=.67)
            b(.311,.12,.139,.135,.083,.028,'8d491f',.005,ry=.42,rz=.33)
            b(.312,.146,.154,.132,.063,.019,'e6a754',.005,ry=.82,rz=.43)
            b(.29,.10,.213,.16,.052,.036,'c4772e',.004,ry=.65,rz=.047)
            b(.25,.136,.19,.112,.064,.026,'f4b564',.004,ry=1.12,rz=-.66)
            s.rod((.186,.229,.25),(.269,.177,.256),.009,'ffdda0')
            s.rod((.16,.19,.249),(.222,.141,.26),.006,'995434')
            s.rod((.181,.029,.25),(.255,.103,.245),.008,'8e451f')
            for j in range(6):b(.18+.013*j,.205-.01*j,.241,.006,.024,.014,'8e4820',.002,rz=-.34)
        else:
            b(.352,.121,0,.036,.204,.461,tan,.009)
            b(0,.121,.235,.737,.211,.032,wall,.009)
            b(0,.209,.24,.737,.03,.034,'eeb571',.009)
            for xx in [-.308,.308]:
                for yy in [.051,.171]:
                    s.disk(xx,yy,.255,.014,.007,wood)
            b(0,.027,.25,.717,.024,.01,green)
        b(-.049 if k==2 else 0,.121,.255,.405,.104,.013,ivory,.006,tex=3+k)
        for side in [-1,1]:
            b(side*.373,.145,-.015,.009,.05,.15,'784425',.004)
        for j in range(2):
            if k==0:
                for l in range(4):tomato(s,-.241+.16*l,.201+.009*sin(l*5+j),-.105+.197*j,l+j)
            elif k==1:
                for l in range(6):cucumber(s,-.25+.1*l,.128+.086*j,.016*(l%2),l*3+j+l)
            else:
                for l in range(3):
                    if skip and l==2 and j==1:continue
                    pepper(s,-.217+.206*l,.199+.012*cos(l+7*j),-.106+.191*j,l+3*j)
        if tag:
            with s.move(-.049,.121,.272,rx=-.06,rz=-.062):
                b(0,0,0,.426,.120,.014,red,.006,tex=10)
                s.disk(0,.058,.012,.018,.013,ivory)
def smile(s,y,up):
    for j in range(-3,3):
        ends=[]
        for k in [j,j+1]:
            x=k*.016
            yy=y+up*(k/3)**2
            zz=.045+.2915*sqrt(1-((yy+.018)/.3225)**2-(x/.3265)**2)
            ends.append((x,yy,zz+.003))
        d=(vec(ends[1])-vec(ends[0]))*.37
        s.rod(vec(ends[0])-d,vec(ends[1])+d,.014,hair)

def face(s,mia,tilt,turn,t,frown=False):
    c=skin if mia else brown
    h=hair if mia else '302320'
    with s.move(0,1.684,0,ry=turn,rx=tilt,rz=.036*sin(t*2.1)):
        if mia:
            s.ball(0,.012,-.115,.758,.787,.654,h)
            s.ball(.125,.339,-.161,.378,.354,.381,h)
            s.disk(.085,.285,-.139,.306,.053,orange,.022,rx=pi/2,ry=.1)
            for a in [-1,1]:
                s.ball(.269*a,.025,-.023,.17,.514,.447,h,rz=.05*a)
        else:
            s.ball(0,.025,-.035,.695,.669,.621,h)
        s.ball(0,-.018,.045,.653,.645,.583,c,shine=.035)
        for j in [-1,1]:
            s.ball(j*.315,-.051,.045,.106,.144,.097,c)
            s.ball(j*.323,-.053,.084,.05,.074,.033,'b15b35')
            if mia:s.ball(j*.319,-.127,.074,.04,.042,.04,gold,shine=.26)
            blink=pow(max(0.,cos((t+.58*mia)*2.67)),300)
            s.ball(j*.123,.001,.313,.042,.064-.056*blink,.027,'2e1c1b',shine=.165)
            if blink<.1:s.ball(j*.123-.005,.017,.324,.012,.012,.012,white)
            s.ball(j*.126,.086,.296,.089,.019,.028,h,rz=(-.32 if frown else .095)*j)
            s.ball(j*.198,-.065,.274,.062,.031,.017,'da7347' if mia else 'ae5632',ry=j*.56)
        s.ball(0,-.05,.34,.083,.067,.078,'dd7842' if mia else 'b45a31')
        if mia:
            s.ball(-.136,.223,.173,.413,.197,.243,h,rz=.4)
            s.ball(.18,.211,.155,.291,.205,.256,h,rz=-.54)
        else:
            s.ball(0,.242,-.017,.756,.421,.681,orange)
            s.disk(0,.194,-.015,.753,.134,orange,.044,rx=pi/2)
            s.ball(0,.158,.245,.711,.063,.462,orange,rx=.025)
            s.ball(0,.45,0,.065,.04,.064,ink)
            s.disk(0,.268,.326,.119,.022,ivory,.009,rx=-.26)
            s.box(0,.266,.338,.064,.034,.009,ink)
            s.ball(-.033,-.118,.313,.087,.039,.028,h,rz=.194)
            s.ball(.033,-.118,.313,.087,.039,.028,h,rz=-.194)
        smile(s,-.168 if not mia else -.129,-.018 if frown else .024)

def person(s,x,z,t,mia,look,turn,goals,posture=0,step=0,frown=False):
    c=skin if mia else brown
    jacket=ivory if mia else 'ff782e'
    pants=ink if mia else '273e49'
    y=.015*abs(step)
    for j in [-1,1]:
        dx=x+.147*j+.092*step*j
        s.rod((x+.138*j,.716+y,z),(dx,.085,z),.221,pants)
        s.box(dx,.102+.073*max(0,step*j),z+.047,.226,.18,.339,dark,.078)
    with s.move(x,.7+y,z,rx=posture):
        s.box(0,.313,0,.652,.703,.406,jacket,.169)
        s.box(0,.009,.006,.623,.113,.401,pants,.049)
        s.disk(0,.683,0,.213,.237,c,rx=pi/2)
        s.disk(0,.657,0,.324,.088,ink,.035,rx=pi/2)
        if mia:
            s.box(0,.208,.196,.533,.562,.069,green,.032)
            for j in [-1,1]:
                s.box(j*.196,.546,.181,.065,.219,.042,green,.01,rx=-.16)
                s.disk(j*.192,.438,.231,.032,.009,gold)
            s.box(0,.295,.235,.256,.117,.018,ink,.008)
            s.rod((-.06,.315,.25),(.076,.315,.25),.012,cream)
        else:
            for j in [-1,1]:
                s.box(j*.223,.326,.193,.071,.532,.036,cream,.011)
            s.box(0,.319,.205,.018,.56,.022,ink)
            s.box(.144,.38,.225,.133,.071,.018,ivory,.008)
        with s.move(0,-.7,0):
            face(s,mia,look,turn,t,frown)
        shoulders=[vec(s.m*g.vec4(j*.297,.498,0,1)) for j in [-1,1]]
    # Reach from the shoulders through a bent elbow, ahead of the apron.
    for j,(a,b) in enumerate(zip(shoulders,goals)):
        side=2*j-1
        b=vec(b)
        d=b-a
        down=vec(side*.57,-1,.05)
        axis=g.normalize(d)
        mid=(a+b)*.5+g.normalize(down-axis*g.dot(axis,down))*sqrt(max(.004,.318**2-g.dot(d,d)/4))
        s.rod(a,mid,.198,jacket)
        s.ball(*a,.204,.204,.204,jacket)
        s.ball(*mid,.164,.174,.168,jacket)
        s.rod(mid,b,.139,c)
        s.rod(mid-.035*g.normalize(d),mid+.074*g.normalize(b-mid),.189,cream if mia else orange,.014)
        s.ball(*b,.154,.166,.178,c)
        s.ball(b.x-.047*side,b.y+.046,b.z+.034,.074,.086,.088,c)

def action(s,i,u):
    t=(i+u)*3.6
    top=.929
    damaged=-.888
    tomatoX=.045
    cucumberX=.91
    if i==4:tomatoX=-.456;cucumberX=.456
    crate(s,tomatoX,top,.234,0,-.03)
    crate(s,cucumberX,top,.234,1,.043)
    miaX=.541
    hands=[(.143,1.248,.038),(.98,1.082,-.075)]
    look=.283
    turn=-.361
    lean=.08
    worried=False
    if i!=4:
        q=smooth((u-.117)/.608) if i==1 else 1-smooth((u-.106)/.779) if i==3 else 1.
        step=sin((1-q)*pi*3.6)
        dx=damaged-(1-q)*1.041 if i!=2 else -1.463
        lift=(1-smooth((u-.36)/.366)) if i==1 else smooth((u-.083)/.276) if i==3 else 0
        h=top+lift*(.179+.021*sin((1-q)*pi*7))
        z=.234-.164*lift
        a,b=dx-.39,dx+.39
        handsD=[(a,h+.128,z),(b,h+.128,z)]
        if i==1:
            away=smooth((u-.71)/.27)
            handsD=[(a-.087*away,h+.128+.084*away,z-.356*away),(b+.038*away,h+.128+.077*away,z-.356*away)]
            turn=-.53-.132*cos(t*1.71)
            look=.16+.217*u
            hands=[(.081+.166*sin(pi*u),1.171+.121*sin(pi*u),.035),(.979,1.216,-.03)]
        if i==2:
            dx=-1.201
            handsD=[(-1.45,1,-.119),(-1.06,1.077,.036)]
            miaX=-.385
            take=smooth((u-.09)/.39)-smooth((u-.611)/.35)
            px=damaged+.195+.091*take
            py=top+.192+.222*take
            pz=z+.085+.084*take
            with s.move(px,py,pz,ry=.235*sin(2*pi*u),rx=-.236*take):
                pepper(s,0,0,0,5)
            hands=[(px-.059,py+.104,pz-.043),(-.423,1.152,.118)]
            turn=-.31
            lean=.242
            look=.38-.195*take
            worried=True
        if i==3:
            turn=-.66-.41*u
            look=.281-.27*u
            hands=[(.033,1.213+.046*sin(t*3),-.03),(.884,1.17,.01)]
        crate(s,dx if i!=2 else damaged,h,z,2,0,0,i==2,i==3)
        person(s,dx,-.32,t,False,.153+.063*sin(6*u),.125+(.312 if i==1 else -.528)*(1-q),handsD,.171-.069*lift,step,i==2)
    else:
        miaX=.117
        turn=-.39+.82*smooth(u)
        look=.067-.09*smooth(u)
        wave=sin(u*pi*5)
        hands=[(-.263,1.246,.005),(.609+.102*wave,1.582+.061*cos(pi*5*u),.041)]
    person(s,miaX,-.367,t,True,look,turn,hands,lean,0,worried)
