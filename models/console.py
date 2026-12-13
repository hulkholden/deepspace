"""Build the navigation console with the Sculta CLI. Dimensions are in millimetres.

Run 'python3 models/console.py' from the project root. Optional arguments such as
'--render /tmp/console.png --size 1600' are passed through to sculta eval.
"""
import math
from pathlib import Path
import subprocess
import sys

# Coordinates refer to centre X, depth from wall toward crew, height. In Sculta
# the depth axis is negative Y. GLB export maps this to positive Z.
surfaces = {
    "gap":     ("10151c", 0.18, 0.54),
    "rubber":  ("202632", 0.08, 0.42),
    "frame":   ("333c47", 0.63, 0.35),
    "gun":     ("434d59", 0.66, 0.31),
    "panel":   ("58616a", 0.53, 0.35),
    "paint":   ("778088", 0.39, 0.39),
    "tin":     ("b4bbc1", 0.91, 0.23),
    "gold":    ("ad8553", 0.71, 0.32),
    "yellow":  ("d39229", 0.23, 0.40),
    "red":     ("8a3129", 0.28, 0.38),
    "glass":   ("081722", 0.14, 0.17),
    "cobalt":  ("425779", 0.40, 0.37),
    "ivory":   ("c2c2ac", 0.31, 0.40),
    "ledRed":  ("ff4121", 0.1, 0.26, 3.3),
    "ledGold": ("ffb447", 0.1, 0.22, 3.8),
    "ledIce":  ("60cfff", 0.1, 0.21, 3.6),
    "ledMint": ("74fdb5", 0.1, 0.27, 2.2),
    "key":     ("ec633f", 0.2, 0.30, 1.55),
}
script = ['units("mm")']
materials = {}
for name, (hexcode, metal, rough, *power) in surfaces.items():
    c = tuple(round(channel / 255, 4) for channel in bytes.fromhex(hexcode))
    glow = f", emissive={c}, emissive_strength={power[0]}" if power else ""
    materials[name] = f'mat("console_{name}", color={c}, metallic={metal}, roughness={rough}{glow})'


def place(part, shape, mat, x=0, d=0, z=0, rot=None):
    orient = f" | rot{rot}" if rot else ""
    pos = f" | move({x},{-d},{z})" if (x or d or z) else ""
    script.append(f"{part}_{len(script)} = {shape}{orient}{pos} | {materials[mat]}")


def block(w, h, t, bevel):
    return f"box({w},{h},{t})" + (f" | bevel(all,{bevel})" if bevel else "")


def rounded(w, h, t, radius, lip):
    return (f"box({w},{h},{t}) | bevel(vertical,{radius},segs=3)"
            + (f" | bevel(top_rim,{lip})" if lip else ""))


def box(part, mat, x, d, z, w, depth, h, bevel=0):
    place(part, block(w, depth, h, bevel), mat, x, d, z)


def face(part, mat, x, d, z, w, h, t, r=0, lip=0):
    # Use the front surface position for stacking panels.
    shape = rounded(w, h, t, r, lip) if r else block(w, h, t, lip)
    place(part, shape, mat, x, d - t/2, z, (90, 0, 0))


def disc(part, mat, x, d, z, r, t, n=16):
    place(part, f"cyl({r},{t},axis=y,segs={n})", mat, x, d - t/2, z)


def tube(part, mat, radius, points):
    path = [(x, -d, z) for x, d, z in points]
    place(part, f"tube({path},r={radius})", mat)


def screws(x, d, z, span, height, size=5, tint="tin"):
    for h in (-1, 1):
        for v in (-1, 1):
            disc("dog", tint, x+h*span/2, d+2, z+v*height/2, size, 10, 6)


# Recessed service spine, cable routes and bus conduit.
box("spine", "gap", 0, 46, 1275, 2132, 92, 2550, 14)
for s in (-1, 1):
    box("rail", "frame", s*1040, 103, 1300, 64, 178, 2480, 12)
    box("extrusion", "tin", s*1040, 194, 1740, 23, 10, 1555, 4)
    for z in (1030, 1610, 2285):
        face("clip", "gun", s*1040, 211, z, 68, 67, 28, lip=6)
        disc("stud", "gold", s*1040, 217, z, 12, 9, 6)
for x in (-947, -627, -353, -249, 358, 511, 940):
    place("bus", "cyl(26,1560,segs=12)", "gun", x, 108, 1690)
for k in range(5):
    tube("patch", ("rubber","red","gap","gold","rubber")[k], 7, [
        (-497,174,2410), (-435+14*k,200,2230), (-435+14*k,207,2000),
        (-362+14*k,220,1830-23*k), (-245,218,1680-17*k), (390,224,1554-12*k)])
    tube("cathode", "rubber" if k%2 else "gun", 9, [
        (192,166,2300), (195,180,1990), (291+12*k,203,1870),
        (371+15*k,207,1760), (385+15*k,222,1490)])
for x in (-402, 409):
    box("tie", "gold", x, 210, 1850 if x<0 else 1710, 120, 38, 15, 4)


def screen(name, x, d, z, w, h, trim, crt=False):
    # Full black glass plane is unobscured. Display textures float 1.5 mm in front.
    r = 58 if crt else 20
    face(name+"Shell", "frame", x,d-13,z, w+trim*2+18,h+trim*2+18,d-95,r+9,7)
    face(name+"Seam", "tin", x,d-7,z, w+trim*2+7,h+trim*2+7,10,r+4,3)
    face(name+"Backing", "gap", x,d-4,z, w+trim*2-4,h+trim*2-4,9,r-1)
    face(name+"Glass", "glass", x,d,z, w+12,h+12,8,10)
    depth = 39 if crt else 23
    rim = rounded(w+2*trim,h+2*trim,depth,r,6)
    cutout = rounded(w+9,h+9,depth+10,14 if crt else 8,0)
    place(name+"Bezel", f"{rim} | cut({cutout})", "gun" if crt else "frame",
          x,d+depth/2-6,z,(90,0,0))
    # Outer gasket shoulders and latch screws.
    if not crt:
        screws(x, d+depth-6, z, w+trim, h+trim, 6)
        screws(x, d+depth-3, z, w+trim, h+trim, 3.5, "gap")
        for s in (-1, 1):
            face("dampener", "rubber", x+s*(w/2+trim), d+15, z, 31, h*0.45, 56, lip=5)
            face("inlay", "panel", x+s*(w/2+trim), d+17, z, 10, h*.38, 4)
    for k in range(3):
        face("indicator", ("ledMint","gold","ledRed")[k], x+w*.26+16*k,
             d+depth-4,z-h/2-trim*.56,10,5,5)
    face("sign", "tin", x-w*.28,d+depth-4,z-h/2-trim*.56,w*.22,8,3)


screen("guidance", 183,482,1250,976,504,38)
screen("tracking", -674,398,1165,518,307,33)
screen("orbit", -25,360,2090,623,326,31)
screen("comms", 122,335,1718,284,192,44,True)
screen("telemetry", 730,352,1952,326,564,37)

# Secondary coaxial ports and paired cable bundles.
for s in (-1, 1):
    x = 122+s*126
    disc("encoder", "gap", x,382,1589,16,21)
    disc("encoder", "tin", x,390,1589,12,10,12)
for k in range(3):
    tube("umbilical", ("rubber","gold","gap")[k], 6, [
        (304,257,1710+29*k), (346,293,1630+24*k), (405,300,1616+24*k),
        (453,300,1633+24*k), (488,285,1699+24*k), (520,235,1828+16*k)])

# Upper avionics. Removable data recorder with captive grab rails.
face("canopy","panel",0,321,2430,2024,226,237,39,11)
for x,w in [(-734,488),(-178,589),(390,481),(804,274)]:
    face("bay","frame",x,332,2430,w,191,24,17,5)
    face("slot","gap",x,337,2430,w-26,153,10,10,3)
    screws(x,338,2430,w-50,167,5)
for k in range(15):
    face("louver","gun",-731,349,2368+k*9,393,4,15)
for x in (-897,-580):
    face("comb","panel",x,355,2430,24,161,12,lip=3)
face("recorder","yellow",-179,361,2430,521,130,41,17,7)
face("bayDoor","frame",-179,364,2430,318,91,9,14,3)
face("bayRecess","gap",-179,366,2430,283,67,4,13)
tube("grab","gold",10,[(-280,359,2430),(-280,386,2430),(-265,398,2430),(-91,398,2430),(-76,386,2430),(-76,359,2430)])
for x in (-386,29):
    disc("lock","gun",x,365,2430,20,10)
    disc("lock","tin",x,373,2430,13,10,6)
for k in range(9):
    x = 196+k*48
    face("relay","panel" if k else "red",x,363,2430,38,132,35,lip=5)
    face("status", ("ledGold","rubber","rubber","ledRed")[k%4],x,366,2466,22,14,5)
    face("relayLatch","gap",x,367,2406,17,35,6)
disc("speaker","gun",804,350,2430,68,20,24)
disc("speaker","gap",804,354,2430,57,10,24)
for k in range(-4,5):
    face("fins","panel",804,359,2430+k*11,2*math.sqrt(57**2-(11*k)**2),5,7)

# Annunciator panel. Three pressure gauges have recessed bright rings.
face("instrumentRack","gun",-710,269,1838,565,890,192,26,10)
face("instrumentRecess","gap",-710,273,1838,511,832,17,17,4)
screws(-710,271,1838,512,838,9)
for i,x in enumerate((-875,-710,-545)):
    for mat,d,r,t in [("panel",290,77,23),("tin",299,66,13),("gap",316,57,19),
                      ("ledIce",317,49,4),("glass" if i==2 else "cobalt",318,44,7),
                      ("ledIce" if i!=2 else "frame",321,31,7)]:
        disc("gauge",mat,x,d,1518,r,t,28)
    for k in range(-2,3):
        a = k*.50
        place("tick",block(4,5,8,0),"ivory",x+40*math.sin(a),320,1518+40*math.cos(a),
              (0,math.degrees(a),0))
for side in (-1,1):
    x = -710+side*125
    face("speakerPlate","frame",x,290,1923,235,620,26,lip=6)
    face("speakerMask","gap",x,296,1858,210,394,9,lip=3)
    for k in range(20):
        face("grille","gun",x,305,1681+19*k,192,6,10)
    for a in range(-2,3):
        xx = x+a*41
        face("status","rubber",xx,304,2141,36,108,22,lip=4)
        for b in range(4):
            color = "ledRed" if (b+a*3+side)%7!=1 else "red"
            face("meter",color,xx,308,2108+b*22,27,18,6)
    tube("detent","tin",7,[(x-55,284,1638),(x-55,322,1638),(x-45,332,1638),
                            (x+45,332,1638),(x+55,322,1638),(x+55,284,1638)])
face("fuseRack","frame",-222,247,1738,241,296,167,24,5)
screws(-222,249,1738,198,256)
for j in range(5):
    z=1649+44*j
    face("fuse","gap",-222,253,z,180,37,12,lip=4)
    face("fuseCap","gun",-196,267,z,115,28,16,lip=5)
    face("tellTale",("ledRed","ledGold","red","gap","ledRed")[j],-286,260,z,27,16,8)
for k in range(4):
    tube("return","rubber" if k else "red",7,[
        (-597,303,1360),(-690,305,1381+14*k),(-984,319+12*k,1392+14*k),
        (-1006,322+12*k,1419+14*k),(-1006,300+15*k,2010),(-970,220,2273)])

# Port assignment matrix beside the wide navigational display.
face("routing","panel",876,340,1264,248,614,260,23,9)
face("routeRecess","gap",876,345,1264,215,562,18,lip=5)
screws(876,341,1264,202,563,7)
for x in (826,926):
    for j in range(3):
        z = 1030+92*j
        disc("jack","gold",x,357,z,37,18,8)
        disc("pin","frame",x,365,z,30,14)
        disc("jackPlug","rubber",x,371,z,23,10)
        if x == 826:
            tube("jumpers","rubber" if j else "red",9,[
                (826,364,z),(826,413,z),(850,436,z-22),(895,435,z-29),
                (926,419,z),(926,364,z)])
for k in range(5):
    x = 804+36*k
    face("slot","gun",x,359,1401,32,251,20,lip=3)
    for row in range(11):
        mat = ("ledRed","red","ledGold","frame","red","frame","ledRed")[(row*row+2*k)%7]
        face("signal",mat,x,362,1305+19*row,19,11,5)

# Keyboard slants up 9.5 degrees away from the crew.
angle = 9.5
sin,cos = math.sin(math.radians(angle)),math.cos(math.radians(angle))


def deck(part,mat,x,v,h,w,l,t,b=0):
    # v follows the inclined plane from its lower (front) edge.
    place(part, block(w,l,t,b), mat, x, 967-v*cos+h*sin, 743+v*sin+h*cos, (angle,0,0))


def dial(x,v,r,mat):
    for surface,h,t,rad,n in [("gap",22,13,r+8,20),("tin",29,6,r+3,20),
                              (mat,44,28,r,12),("gun",59,4,r*.73,16)]:
        place("selector",f"cyl({rad},{t},segs={n})",surface,x,967-v*cos+h*sin,
              743+v*sin+h*cos,(angle,0,0))
    deck("pointer","ivory",x,v+r*.44,62,4,r*.82,2)


cross_section = [(-967,661),(-901,621),(-559,621),(-420,534),(-65,534),
                 (-65,926),(-269,926),(-411,836),(-967,743)]
place("desk",f"extrude2d({cross_section},-1035,1035) | bevel(all,6)","gun",rot=(90,0,90))
for side in (-1,1):
    place("cheek",f"extrude2d({cross_section},-19,19) | bevel(all,7)","panel",side*1054,1,6,(90,0,90))
    for v in (53,362,518):
        place("bolt","cyl(11,10,segs=6,axis=x)","tin",side*1069,967-v,707+v*.154)
    # Structural trim at the edge of the wrist rest.
    deck("edge","rubber",side*1019,279,9,32,539,22,7)
    deck("trim","tin",side*1019,279,22,13,490,6,2)
    for x in (side*603,side*934):
        face("rib","panel",x,976,699,46,85,27,lip=5)
        disc("fastener","gap",x,978,694,11,5,8)
        disc("dog","tin",x,980,694,7,5,6)
for x,w in [(-766,263),(-286,516),(286,516),(766,263)]:
    face("bumper","frame",x,975,699,w,67,14,lip=5)
    face("bumperLine","gun",x,979,703,w-42,31,10,lip=4)
    face("serial","ivory" if x<0 else "yellow",x-w*.23,980,705,w*.31,10,3)

for x,w in [(-828,342),(-445,407),(164,789),(803,385)]:
    deck("flange","rubber",x,280,1,w,550,16,5)
    deck("worktop","paint",x,280,10,w-9,541,15,6)
    for sign in (-1,1):
        for v in (27,533):
            h = 16
            place("bolt","cyl(6,6,segs=6)","gun",x+sign*(w/2-18),
                  967-v*cos+h*sin,743+v*sin+h*cos,(angle,0,0))

# Keybed, arming row and status lamp legend.
deck("keyShelf","frame",164,258,20,731,314,15,6)
deck("keyWell","gap",164,264,27,710,289,7,2)
for row in range(5):
    for col in range(18):
        x=-158+col*38
        if row == 0 and 4<=col<=11:
            if col==4:
                deck("space","panel",x+133,166,41,299,38,24,5)
                deck("legend","ledGold",x+133,166,53,154,4,3)
            continue
        v=166+row*48
        finish="red" if col in (0,17) else ("panel" if row==4 else "frame")
        deck("cap",finish,x,v,40,34,40,22,6)
        color="key" if (row+col)%5 else ("ledGold" if col<3 else "gun")
        deck("legend",color,x,v+2,51,20,16 if row>0 else 6,2)
deck("ridge","panel",162,61,21,636,63,14,6)
for i in range(14):
    deck("sink","gap",288+12*i,65,29,6,49,6)
deck("channel","gun",164,474,18,737,84,18,5)
for i in range(16):
    x=-170+44*i
    deck("softkey","gap",x,473,29,39,59,15,5)
    deck("softLight",("key","red","key","key","ledGold")[i%5],x,482,37,27,24,5)
    deck("sign","ivory",x,455,37,24,4,2)

# Left thruster faders. Stagger the settings and light output.
deck("sliderBase","frame",-828,271,20,282,399,16,5)
for i,setting in enumerate((4,6,7,3,8)):
    x=-933+53*i
    deck("slider","gap",x,268,27,14,315,5)
    for k in range(12):
        deck("scale","key" if k<=setting else "panel",x+18,122+26*k,28,10,9,2)
    deck("fader","red" if i==4 else "gun",x,122+26*setting,44,45,52,30,7)
    deck("marker","ivory",x,122+26*setting,59,39,6,2)
for k in range(6):
    deck("limit","ledRed" if k!=2 else "gap",-943+45*k,505,20,37,18,7)
deck("functionBase","gun",-446,363,19,350,236,15,6)
for row in range(4):
    for i in range(6):
        x,v=-583+55*i,286+52*row
        deck("function","gap",x,v,35,46,44,24,6)
        deck("litCap",("key","key","panel","key","red","ledGold","gap")[(row+i*3)%7],
             x,v,48,34,31,9,4)
for i in range(3):
    dial(-553+i*108,148,35,"frame" if i!=0 else "gold")
deck("fan","gap",805,402,18,306,210,13,5)
for k in range(15):
    deck("fanVent","panel",805,317+k*12,27,286,5,6)
for x in (719,891):
    deck("fanBar","frame",x,403,31,14,208,7,2)
for i in range(3):
    x=705+i*98
    deck("toggleBase","gun",x,158,21,81,178,20,7)
    deck("safety","yellow" if i!=1 else "red",x,211,44,70,58,34,8)
    deck("switch","gap",x,128,38,61,74,21,5)
    deck("lamp","ledRed" if i!=1 else "ledGold",x,132,48,39,17,6,2)

# Hinged status bar above the sloped controls.
for x,w in [(-734,502),(-322,290),(174,665),(785,362)]:
    face("strut","frame",x,420,904,w,88,165,15,6)
    face("mask","gap",x,427,906,w-45,54,12,12,4)
    screws(x,424,905,w-23,51,4)
for k in range(19):
    face("fault","ledRed" if k in (5,16) else "red",-932+22*k,430,906,16,26,5)
for k in range(3):
    disc("selector","gold",-397+76*k,443,906,22,23,8)
    disc("selector","gun",-397+76*k,453,906,16,12,16)
for k in range(26):
    face("louver","gun",-103+22*k,434,907,9,46,9)
for k in range(6):
    face("bank","yellow" if k==0 else "panel",657+51*k,453,906,39,43,27,lip=6)
    face("sticker","gap",657+51*k,455,906,20,19,4)

# Under-desk docking rail, grips, plinth and service access.
box("footing","frame",0,215,54,2074,430,108,19)
box("skirt","gun",0,204,308,2055,361,477,13)
face("hatch","panel",0,414,317,869,438,50,31,9)
face("shoulder","rubber",0,421,332,788,357,16,23,5)
face("kick","gun",0,429,332,767,332,12,23,4)
screws(0,431,333,709,276,8)
for k in range(6):
    face("groove","frame",0,432,240+16*k,575,7,5)
face("identifier","gold",-180,434,440,238,32,7)
for s in (-1,1):
    x = 765*s
    box("pod","frame",x,414,54,582,657,106,22)
    box("case","panel",x,390,341,558,598,566,26)
    face("seal","rubber",x,711,340,530,517,42,38,9)
    face("frame","gun",x,731,341,507,496,35,33,7)
    face("recess","gap",x,740,336,436,441,17,23,6)
    screws(x,732,336,461,449,9)
    screws(x,735,336,461,449,4,"gap")
    for u in (-1,1):
        tube("grab","gold",10,[(x+u*219,727,214),(x+u*219,763,214),
                              (x+u*219,779,232),(x+u*219,779,446),
                              (x+u*219,763,464),(x+u*219,727,464)])
    for y,z in ((521,211),(521,472)):
        place("socket","cyl(22,18,segs=12,axis=x)","tin",s*1046,y,z)
        place("bolt","cyl(13,15,segs=6,axis=x)","frame",s*1055,y,z)
    x=321*s
    for u in (-1,1):
        box("foot","gun",x+u*177,798,596,56,106,73,8)
        disc("boss","gold",x+u*177,864,588,23,35)
    tube("handle","gold",13,[(x-177,848,588),(x-177,906,588),(x-155,930,588),
                            (x+155,930,588),(x+177,906,588),(x+177,848,588)])
    box("hold","rubber",x,930,588,236,34,34,9)

# Removable power conditioning units and a harness to the forward sockets.
for k in range(4):
    z = 241+87*k
    face("unit","gun",-765,761,z,401,80,32,lip=7)
    face("interface","gap",-824,769,z,236,49,16,lip=4)
    for j in range(11):
        face("comb","panel",-932+21*j,774,z,9,45,12)
    face("label","tin",-627,769,z,93,42,11,lip=3)
    face("flash","ledGold" if k==1 else "red",-627,774,z,76,20,7)
for i in range(3):
    x=-903+i*138
    disc("plug","gold",x,773,157,37,39,8)
    disc("socket","rubber",x,804,157,26,43)
    tube("line","rubber" if i!=2 else "gun",14,[
        (x,794,157),(x,842,157),(x+15,873,133),(x+48,870,82),
        (x+154,851,51),(x+274,772,47),(x+350,671,58),(x+362,405,72)])
for k in range(3):
    z = 322+85*k
    face("data","frame",765,769,z,400,76,35,lip=6)
    face("display","gap",683,774,z,193,47,13,lip=4)
    for j in range(6):
        face("index",("ledRed","red","rubber","ledGold","red")[(j*3+k)%5],612+28*j,
             777,z,22,22,6)
    disc("service","tin",833,777,z,21,12,8)
    disc("socket","gap",833,781,z,13,11)
    face("latch","panel",909,782,z,76,56,28,lip=5)
    face("mark","yellow",909,784,z,49,18,3)
face("cooler","frame",764,773,202,398,140,39,14,7)
for j in range(7):
    face("vent","gap",764,775,158+j*14,350,9,5)
for x in (612,765,918):
    face("brace","gun",x,779,202,22,117,8,lip=3)


# Service covers on both end cheeks. All geometry is within the rack pitch.
for s in (-1,1):
    box("cover", "gap", s*1072, 282, 713, 4, 337, 261, 1)
    box("lid", "frame", s*1072.5, 282, 714, 4, 314, 241, 1)
    for k in range(10):
        box("cut", "gap", s*1073, 283, 629+13*k, 4, 242, 7, 1)
    for k in range(9):
        place("stripe",block(4,16,41,0),"yellow",s*1073,157+31*k,795,(25,0,0))
    for k in range(11):
        z=1094+28*k
        box("vent","gap",s*1071,141,z,7,68,14,2)
    box("plate","frame",s*1050,282,356,7,318,398,2)
    box("service","gun",s*1052,282,356,8,294,375,3)
    box("tab","yellow",s*1057,282,463,7,214,72,2)
    box("latch","frame",s*1058,282,463,13,176,50,4)
    for k in range(9):
        box("gap","frame",s*1058,283,203+18*k,6,217,12,2)
    for depth in (160,404):
        for z in (195,520):
            place("bolt","cyl(12,10,axis=x,segs=6)","tin",s*1056,depth,z)

# Etched legends on the main armrest and toggle guard shields.
for text,x,v,h,size in [("NAV",-2,60,27.5,18),("AUX",705,211,60,17),
                        ("PWR",803,211,60,17),("COM",901,211,60,17)]:
    place("legend",f'text3d("{text}",height={size},depth=2)',"ivory" if x==803 else "gap",
          x,967-v*cos+h*sin,743+v*sin+h*cos,(angle,0,0))


if __name__ == "__main__":
    output = Path("public/models/console.glb")
    output.parent.mkdir(parents=True, exist_ok=True)
    process = subprocess.run(
        ["sculta", "eval", "--strict", "--scene", "--out", str(output), *sys.argv[1:]],
        input="\n".join(script), text=True, stdout=subprocess.PIPE)
    if process.returncode:
        sys.exit(process.stdout or process.returncode)
    print(process.stdout.splitlines()[0], output)
