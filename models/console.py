"""Build the navigation console with the Sculta CLI. Dimensions are in millimetres.

Run 'python3 models/console.py' from the project root. Optional arguments such as
'--render /tmp/console.png --size 1600' are passed through to sculta eval.
"""
from contextlib import contextmanager
import math
from pathlib import Path
import subprocess
import sys

# Coordinates refer to centre X, depth from wall toward crew, height. In Sculta
# the depth axis is negative Y. GLB export maps this to positive Z.
surfaces = {
    "gap":     ("10151c", 0.18, 0.54),
    "rubber":  ("181d26", 0.09, 0.38),
    "frame":   ("293542", 0.68, 0.32),
    "gun":     ("434d59", 0.66, 0.31),
    "panel":   ("58616a", 0.53, 0.35),
    "paint":   ("a1b3c0", 0.52, 0.36),
    "tin":     ("b4bbc1", 0.91, 0.23),
    "gold":    ("ad8553", 0.71, 0.32),
    "yellow":  ("d39229", 0.23, 0.40),
    "red":     ("8a3129", 0.28, 0.38),
    "glass":   ("081722", 0.14, 0.17),
    "cobalt":  ("425779", 0.40, 0.37),
    "ivory":   ("c2c2ac", 0.31, 0.40),
    "ledRed":  ("ff2c18", 0.1, 0.26, 2.65),
    "ledGold": ("ffb447", 0.1, 0.22, 3.8),
    "ledIce":  ("2fbfff", 0.1, 0.21, 2.4),
    "ledMint": ("74fdb5", 0.1, 0.27, 2.2),
    "safety":  ("fd1525", 0.16, 0.29, 1.7),
    "lacquer": ("111924", 0.49, 0.21),
    "dull":    ("8294a1", 0.47, 0.40),
    "wire":    ("26151d", 0.17, 0.33),
    "wireBlue":("242f40", 0.21, 0.33),
    "key":     ("ff3822", 0.24, 0.28, 1.9),
}
script = ['units("mm")']
materials = {}
for name, (hexcode, metal, rough, *power) in surfaces.items():
    c = tuple(round(channel / 255, 4) for channel in bytes.fromhex(hexcode))
    glow = f", emissive={c}, emissive_strength={power[0]}" if power else ""
    materials[name] = f'mat("console_{name}", color={c}, metallic={metal}, roughness={rough}{glow})'


# Sculta's -Y, Z correspond to the application's Z, Y, respectively.
# Nest transforms from the centre of a display's texture plane or control panel.
transforms = []


@contextmanager
def mount(x, d, z, pitch=0, roll=0):
    transforms.append(f" | rot(0,{-roll},0) | rot({pitch},0,0) | move({x},{-d},{z})")
    try:
        yield
    finally:
        transforms.pop()


def place(part, shape, mat, x=0, d=0, z=0, rot=None):
    orient = f" | rot{rot}" if rot else ""
    pos = f" | move({x},{-d},{z})" if (x or d or z) else ""
    transform = "".join(reversed(transforms))
    script.append(f"{part}_{len(script)} = {shape}{orient}{pos}{transform} | {materials[mat]}")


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
    place(part, f"tube({path},r={radius},segs=8)", mat)


def screws(x, d, z, span, height, size=5, tint="tin"):
    for h in (-1, 1):
        for v in (-1, 1):
            disc("dog", tint, x+h*span/2, d+2, z+v*height/2, size, 10, 6)


def loom(mat, radius, points, steps=2):
    """Smooth cables between the anchor points with a Catmull-Rom spline."""
    knots = [points[0], *points, points[-1]]
    path = []
    for i in range(len(points)-1):
        for j in range(steps):
            t = j/steps
            path.append(tuple(round(b + 0.5*t*((c-a) + t*((2*a-5*b+4*c-d) + t*(3*b-3*c+d-a))), 2)
                              for a,b,c,d in zip(*knots[i:i+4])))
    tube("loom", mat, radius, [*path, points[-1]])


def bezel(name, mat, w, h, trim, r, aperture_r, depth, front, chamfer):
    shell = rounded(w+2*trim,h+2*trim,depth,r,chamfer)
    cutout = rounded(w,h,depth+12,aperture_r,0)
    place(name, f"{shell} | cut({cutout})", mat, 0,front-depth/2,0,(90,0,0))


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

# Screen coordinates are shared with src/scene.js. The texture centre is the
# local origin of each assembly, 1.5 mm in front of the black faceplate.
def monitor(name, w, h, trim, depth, crt=False):
    radius = 55 if crt else 16
    face(name+"Shell", "frame", 0,-14,0, w+2*trim+12,h+2*trim+12,depth,radius+7,9)
    face(name+"Metal", "tin", 0,-10,0, w+2*trim+2,h+2*trim+2,9,radius+3,3)
    face(name+"Glass", "glass", 0,-1.5,0, w+14,h+14,14,15 if crt else 8)
    if crt:
        # Rounded inner masks overlap the corners of the phosphor surface.
        bezel(name+"Case","frame",w-4,h-4,trim+2,radius,34,39,26,11)
        bezel(name+"Lens","lacquer",w-5,h-5,15,45,31,28,29,6)
    else:
        bezel(name+"Outer","frame",w+3,h+3,trim-1,radius,7,30,18,6)
        bezel(name+"Seal","lacquer",w+2,h+2,8,10,6,20,15,3)
        screws(0,18,0,w+trim,h+trim,5)
        screws(0,20,0,w+trim,h+trim,2,"gap")
    for side in (-1,1):
        x = side*(w/2+trim+3)
        face("grip","lacquer",x,9,0,14,h*.55,43,6,2)
        for z in (-h*.18,h*.18):
            face("catch","gun",x,14,z,17,13,35,lip=3)


with mount(183,483.5,1250):
    monitor("guidance",976,504,38,205)
    for s in (-1,1):
        # Spring clips and flush hex drive fasteners.
        for x in (228,356):
            face("clip","gun",s*x,20,282,80,27,28,11,3)
            face("slot","gap",s*x,21,284,51,7,6,3)
        disc("washer","lacquer",s*508,25,-272,17,13)
        disc("lug","tin",s*508,30,-272,12,8,8)
        disc("socket","gap",s*508,31,-272,6,6,6)
        tube("rail","tin",4.5,[(s*512,-11,-181),(s*549,-3,-181),(s*558,-3,-173),
                              (s*558,-3,173),(s*549,-3,181),(s*512,-11,181)])
    face("badge","panel",-108,20,273,130,26,19,lip=3)
    face("docking","gun",0,22,-277,398,24,20,8,3)
    tube("detent","tin",7,[(-209,0,-274),(-209,48,-274),(-183,57,-274),
                          (-105,57,-274),(-73,57,-303),(-54,57,-305),(54,57,-305),
                          (73,57,-303),(105,57,-274),(183,57,-274),(209,48,-274),(209,0,-274)])
    box("grip","frame",0,57,-305,100,16,17,4)
    for i,mat in enumerate(("ledIce","ledMint","gold","ledRed","rubber")):
        face("indicator",mat,314+19*i,21,-273,13,6,6)

with mount(-763,444,1168,-8):
    monitor("tracking",408,281,20,107)
    for x in (-154,154):
        face("clamp","panel",x,23,-146,32,33,43,lip=5)
        disc("screw","tin",x,26,-148,6,6,6)
face("visor","panel",-731,380,1392,540,113,215,17,9)
face("visorSeal","frame",-723,381,1392,420,59,8,11,3)
face("lipLight","safety",-481,378,1367,26,47,11,lip=4)
screws(-730,382,1392,479,73)

# The forward-tilted orbital instrument hangs from a swivel yoke.
with mount(-25,490,2111,19,4):
    monitor("orbit",585,315,19,103)
    face("clamp","gun",0,-15,171,305,51,72,11,5)
    face("serial","tin",189,15,166,47,10,6)
    for s in (-1,1):
        x=s*269
        face("pivot","frame",x,-25,0,98,271,121,22,6)
        place("pin","cyl(31,72,axis=x,segs=20)","gold",s*294,-90,0)
        place("hub","cyl(24,35,axis=x,segs=12)","gun",s*329,-90,0)
        face("notch","red",s*310,13,72,11,37,5)
box("yoke","gun",-25,264,2141,666,176,60,12)
for x in (-325,275):
    box("hinge","frame",x,281,2214,51,126,259,12)

with mount(119,395,1737):
    monitor("comms",235,225,33,197,True)
    face("cover","gun",0,20,-143,287,55,96,19,7)
    face("controls","lacquer",0,25,-145,167,28,24,12,3)
    for k in range(5):
        face("signal",("tin","gold","ledRed","red","ledRed")[k],-46+23*k,30,-145,17,16,10,lip=3)
    for s in (-1,1):
        disc("encoder","gap",s*113,30,-143,18,20)
        disc("rotor","tin",s*113,39,-143,13,12,12)
        disc("hub","frame",s*113,42,-143,7,7)
with mount(540,391,1950):
    monitor("telemetry",246,611,21,178)
    face("lower","frame",0,17,-370,291,100,126,12,5)
    face("plate","gun",0,20,-379,158,43,11,5,2)
    for x in (-103,103):
        for j in range(2):
            face("light","ledGold" if j else "red",x+15*j,21,-348,10,15,6)
    tube("bail","tin",4,[(-148,-32,-179),(-179,-20,-165),(-184,-20,-144),
                        (-184,-20,137),(-179,-20,163),(-148,-32,184)])
with mount(-912,453,2129):
    monitor("guide",206,175,27,115,True)
    face("controls","gun",136,21,0,30,136,43,10,4)
    for z in (14,-14):
        disc("push","gap",136,23,z,12,10)
        disc("push","ledRed" if z>0 else "red",136,28,z,8,9)
box("arm","panel",-932,243,2140,65,259,56,9)
# Upper avionics. Removable data recorder with captive grab rails.
face("canopy","dull",0,321,2430,2024,226,237,39,11)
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


# Light-blue structural brackets hold the recorder tray over the hanging CRTs.
for x in (-514,662):
    web = [(-410,2538),(-245,2538),(-245,2346),(-331,2297),(-402,2297),(-432,2338)]
    place("bracket",f"extrude2d({web},-14,14) | bevel(all,5)","paint",x,0,0,(90,0,90))
    disc("rivet","frame",x,427,2383,9,19,8)
    face("gusset","panel",x,431,2345,18,28,23,lip=4)

# Layered instrument racks. Each bank has independent readouts, breaker
# toggles, intake slots and quarter-turn screws.
for x,z,w,h in [(-743,1731,514,609),(-268,1755,390,495)]:
    face("cage","panel",x,226,z,w,h,159,29,7)
    face("recess","gap",x,239,z,w-34,h-33,26,23,5)
    face("rail","gun",x,245,z,w-61,h-48,17,13,5)
    screws(x,248,z,w-84,h-71,8)
    face("signals","rubber",x,263,1902,315,103,27,11,4)
    for i in range(7):
        xx = x-126+42*i
        face("unit","safety" if i!=5 else "red",xx,268,1902,35,72,13,7,3)
        for j in range(2):
            face("louvers","red",xx-6+j*13,270,1902,3,70,4)
    face("bay","frame",x,266,1719,314,244,25,14,4)
    for k in range(2):
        zz=1642+155*k
        face("airway","gap",x,269,zz,283,60,8,8)
        for j in range(4):
            face("grill","gun",x,277,zz-21+14*j,274,6,9,lip=2)
    for i in range(7):
        xx=x-114+i*38
        face("breaker","gap",xx,277,1719,31,72,15,lip=4)
        disc("snap","gun",xx,285,1721,11,9,10)
        place("lever","cyl(4,34,segs=8)","tin",xx,297,1711 if i%3 else 1731,
              (52 if i%3 else 128,0,0))
    for s in (-1,1):
        for zz in (1655,1780):
            disc("dog","tin",x+149*s,270,zz,5,9,6)
face("manifold","lacquer",-551,312,1772,85,438,83,18,6)
place("core","cyl(24,258,segs=16)","tin",-551,323,1757)
for z in (1627,1654,1779,1860,1894):
    place("wrap","cyl(32,19,segs=12)","frame",-551,323,z)
face("light","safety",-551,358,1922,64,35,55,9,4)
for i,x in enumerate((-913,-740,-567)):
    for mat,d,r,t in [("frame",286,76,56),("tin",299,65,18),("lacquer",318,57,24),
                      ("ledIce",319,49,5),("glass" if i==2 else "cobalt",320,44,7)]:
        disc("gauge",mat,x,d,1519,r,t,24)
    if i<2:
        place("lens","sphere(39,segs=16,rings=8) | scale(1,0.37,1)",
              "ledIce",x,318,1519)
        for k in range(-3,4):
            a = k*.39
            place("tick",block(4,5,6,0),"ivory",x+41*math.sin(a),322,1519+41*math.cos(a),
                  (0,math.degrees(a),0))

# High-current looms and thin data leads. The upper screen, CRT and
# instruments are on separate cable runs with individual grommets.
for k,mat in enumerate(("lacquer","wireBlue","gap","wire","rubber")):
    xx = -637+27*k
    place("grommet","cyl(12,58,segs=12)","tin",xx,289,2317)
    loom(mat,7+k%3,[(xx,289,2315),(xx,291,2270),(-581+28*k,298,2143),
                    (-488+18*k,328,2024-17*k),(-415+14*k,318,1989-16*k),
                    (-383+16*k,298,1917-10*k),(-387+11*k,192,1840)])
for k in range(3):
    loom(("red","lacquer","wireBlue")[k],5,[
        (-899+34*k,286,2344),(-839+36*k,283,2243),(-734+31*k,282,2187-k*23),
        (-651+23*k,288,2164-k*23),(-570+21*k,299,2182-k*27),(-482+24*k,288,2274),
        (-469+29*k,231,2344)])
    loom(("rubber","gap","wireBlue")[k],10,[
        (-248+k*26,382,2002),(-230+k*26,385,1947),(-184+k*22,364,1854+22*k),
        (-118+12*k,345,1815+19*k),(-58+5*k,339,1816+19*k),(7,338,1840+19*k)])
    loom(("lacquer","wire","rubber")[k],8,[
        (-948+23*k,294,1394),(-974+8*k,306,1454),(-1000+8*k,310,1681),
        (-1004+7*k,316,1820+k*17),(-992+10*k,322,1992),(-956+16*k,331,2065)])
    loom(("rubber","gap","wireBlue")[k],11,[
        (243,316,1941),(261+k*13,332,1851),(307+22*k,342,1729),(312+21*k,339,1664),
        (283+22*k,358,1610),(251+24*k,320,1590),(199+31*k,232,1542)])
loom("yellow",4,[(-114,341,1924),(-78,366,1813),(-79,388,1718),(-56,391,1636),(17,328,1580)],3)
loom("lacquer",8,[(-30,326,1833),(-90,331,1749),(-116,328,1668),(-94,330,1622),(-56,325,1642),(-22,306,1703)],3)
for x in (-899,-848,-797,-746,-695):
    place("coupler","cyl(15,48,segs=12)","gold",x,285,2319)

# Palm-sized angled warning annunciator beside the lower bus readout.
face("stalk","gun",-454,320,1154,151,363,241,18,5)
for z in (1293,1327):
    face("bus","frame",-454,346,z,161,29,36,lip=5)
    for k in range(8):
        face("rib","tin",-519+k*18,351,z,7,25,8)
with mount(-454,432,1161,-32):
    face("pad","gun",0,-3,0,127,217,71,19,6)
    face("detent","lacquer",0,3,0,124,204,19,13,5)
    face("emitter","safety",0,10,0,109,187,13,11,4)
disc("hinge","frame",-454,388,1161,51,120,12)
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


# Supply and return hoses to the right of the log display.
for k in range(5):
    xx=743+30*k
    place("junction","cyl(18,75,segs=12)","panel",xx,261,2325)
    loom(("lacquer","rubber","wire","gap","lacquer")[k],13,
         [(xx,261,2290),(xx,266,2185-43*k),(xx+24,305,2053-49*k),
          (xx+64,319,1986-50*k),(xx+112,309,1944-50*k),(xx+126,243,1904-41*k),
          (xx+126,146,1815-50*k),(xx+60,121,1545)])

face("vent","frame",843,197,1940,278,633,127,21,6)
for k in range(15):
    face("baffle","gun",827,209,1674+34*k,206,21,18,lip=4)
for x in (733,987):
    box("flange","panel",x,191,1940,17,71,566,5)
# Keyboard slants up 9.5 degrees away from the crew.
angle = 9.5
sin,cos = math.sin(math.radians(angle)),math.cos(math.radians(angle))


def deck(part,mat,x,v,h,w,l,t,b=0):
    # v follows the inclined plane from its lower (front) edge.
    place(part, block(w,l,t,b), mat, x, 967-v*cos+h*sin, 743+v*sin+h*cos, (angle,0,0))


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

# Flush front apron in worn enamel, separate plates and overhanging pulls.
for x,w in [(-770,267),(-311,526),(278,551),(758,269)]:
    face("apron","dull",x,975,701,w,79,20,lip=6)
    face("seam","gun",x,977,671,w-48,6,7)
    if x==-311:
        face("grille","gap",-174,977,705,176,21,13,7)
    else:
        face("pull","gap",x,976,707,w*.63,19,6,8)
        face("tab","gun",x,980,710,w*.46,10,9,lip=3)
    for k in range(4):
        disc("dot","gap",x+w*.5-22-k*10,976,686,3,3,8)
for x,w in [(-884,241),(-529,454),(-110,373),(337,511),(799,400)]:
    deck("flange","rubber",x,280,1,w,550,16,5)
    deck("worktop","paint",x,280,10,w-6,541,15,5)
    for sign in (-1,1):
        for v in (27,533):
            h = 16
            place("bolt","cyl(6,6,segs=6)","gun",x+sign*(w/2-18),
                  967-v*cos+h*sin,743+v*sin+h*cos,(angle,0,0))


def cap(x,v,w=31,l=38,color="key"):
    deck("keycap","lacquer",x,v,37,w,l,21,5)
    deck("legend",color,x,v+1,48,w-11,l-15,4)
    if color!="gap":
        deck("letter","red",x,v+2,50,8,5,1)


# Main keybed, with backlit rows, distinct function clusters and black
# near-row modifiers. The long red bar at the front is a physical bail.
deck("keyShelf","frame",325,291,20,507,333,17,6)
deck("keyWell","gap",325,289,27,489,310,8,3)
for row in range(5):
    for col in range(11):
        x=106+col*40+row%2*9
        v=203+row*47
        if row==0 and col in (0,1,2):
            if col==0:
                cap(x+40,v,112,37,"red")
            continue
        color="gap" if row==0 or (row+col*3)%17==1 else "key"
        cap(x,v,36,42,color)
for i in range(4):
    cap(542,195+i*60,33,48,"key" if i!=1 else "gun")
for x in (112,399):
    deck("slot","frame",x,151,31,127,21,13,4)
deck("Channel","gap",311,477,18,509,30,14,4)
for k in range(7):
    deck("pin","panel",95+62*k,477,28,51,33,14,4)
deck("sink","dull",-107,57,20,346,81,14,6)
for i in range(17):
    deck("fin","gap",-249+17*i,55,27,8,41,5)
deck("slot","lacquer",-93,121,24,329,41,18,5)
deck("space","safety",-93,121,35,302,21,10,4)
for i in (-1,1):
    deck("hook","gun",-93+i*165,121,38,17,43,31,4)

# Three-position lever and asymmetric key clusters on an inset plate.
deck("well","frame",-121,271,21,331,233,15,6)
deck("inlay","gap",-121,271,29,314,212,11,4)
for i in range(4):
    cap(-244,201+47*i,73,36,"key" if i!=1 else "ledMint")
    cap(-31,201+47*i,66,36,"key")
deck("selector","panel",-132,270,35,115,152,15,6)
deck("runner","lacquer",-132,270,45,49,140,10,4)
with mount(-132,725,830,-18):
    face("handle","frame",0,15,0,50,80,38,10,4)
    face("tip","dull",0,15,29,72,49,39,8,4)
    face("tipLight","safety",0,18,28,48,7,5)
for i in range(7):
    deck("dash","ivory",-177,215+18*i,44,14,4,3)
for i in range(2):
    cap(-103+54*i,331,40,32,"red")
deck("functions","lacquer",-526,235,21,328,211,17,7)
for row in range(4):
    for col in range(6):
        color = "key" if (col+2*row)%7!=0 else "gap"
        cap(-655+51*col,166+row*47,46,39,color)
for x in (-638,-552,-466):
    deck("channel","gun",x,63,19,4,91,5)
for x in (-671,-391):
    deck("hat","panel",x,68,19,27,12,6)
for x in (-279,49,299):
    deck("tab","rubber",x,101,25,44,18,21,3)
    deck("catch","tin",x,102,36,19,13,6,2)

# Raised sloping electrical panels and rocker switch banks.
with mount(-588,567,898,-51):
    face("body","dull",0,0,0,448,248,145,16,6)
    face("plate","paint",0,7,0,423,236,17,12,5)
    for i in range(10):
        x=-172+37*i
        face("track","frame",x,10,16,19,166,12,5)
        face("slot","gap",x,13,53,14,113,8,3)
        if i in (0,3,6,8):
            face("switch","panel",x,23,79,21,57,22,lip=4)
        for j in range(2):
            z=17-56*j
            if i==2:
                continue
            face("rocker","lacquer",x,28,z,34,41,27,lip=5)
            face("witness","key",x,30,z,26,26,9,lip=3)
            face("bar","red",x,32,z,19,4,5)
        face("tick","ledIce" if i%3==0 else "gun",x,11,-91,3,24,6)
    screws(0,8,0,390,192,5)
with mount(-896,702,902,-62):
    face("body","dull",0,0,0,238,464,109,16,6)
    face("bed","frame",0,5,0,186,422,17,12,4)
    face("gasket","gap",0,9,0,162,407,13,11,3)
    for row in range(4):
        for col in range(3):
            x,z=-49+48*col,-174+44*row
            face("tab","frame",x,18,z,43,41,14,lip=4)
            face("backlight","key",x,21,z,34,21,7,lip=3)
    for i in (-1,1):
        x = 41*i
        face("slider","gun",x,14,97,38,170,13,9,3)
        face("groove","lacquer",x,15,96,15,151,7,6)
        for k in range(9):
            face("lamp","key" if k<5+i*2 else "red",x,17,30+16*k,15,11,4)
        face("slider","panel",x,31,102+i*35,58,36,24,lip=5)
        face("marker","ledRed",x,34,102+i*35,40,8,8)
    screws(0,6,0,196,412)
with mount(160,477,888,-46):
    face("desk","dull",0,0,0,1025,169,107,17,7)
    for x,w in ((-406,165),(-91,432),(306,335)):
        face("gasket","frame",x,5,0,w,141,15,14,4)
        face("panel","paint",x,11,0,w-15,127,13,9,3)
        face("latch","gap",x,14,14,w*.53,19,8,6)
        screws(x,13,0,w-39,96,5)
# Right-hand cooling grille. Two layers of slats create a dark lattice.
deck("shroud","gun",799,316,22,342,381,14,6)
deck("mesh","gap",799,316,29,321,362,11,4)
for k in range(27):
    deck("screen","frame",643+12*k,316,36,4,349,5)
for k in range(30):
    deck("screen","gun",799,141+12*k,39,312,4,5)
for i in range(4):
    x=680+73*i
    deck("socket","frame",x,72,20,64,62,16,6)
    deck("lever","lacquer",x,72,34,47,53,23,5)
    deck("lamp","red" if i else "safety",x,68,46,28,20,7,3)
for k in range(3):
    loom(("rubber","wire","wireBlue")[k],9,
         [(626+21*k,330,1031),(651+18*k,447,990),(679+23*k,525,943),
          (735+29*k,531,938),(796+33*k,501,981),(804+31*k,354,1020)])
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


# Distribution block, deck light and return harness under the desk.
face("feeder","frame",124,532,459,424,195,136,19,6)
face("breaker","lacquer",124,543,460,371,162,23,15,4)
for i in range(5):
    x=70+43*i
    face("plug","gun",x,565,455,36,115,28,lip=5)
    face("pilots","ledRed" if i in (0,3) else "red",x,569,475,17,21,8)
for x in (-11,291):
    disc("coupler","gold",x,562,454,38,24,8)
    disc("socket","rubber",x,584,454,29,26)
    disc("collet","panel",x,592,454,24,12,12)
for k,mat in enumerate(("rubber","wireBlue","lacquer","wire","rubber","wireBlue")):
    loom(mat,8,[
        (-12,588,442+k*5),(-6,674+k*7,426),(28+k*8,741+k*4,331-k*21),
        (114+k*9,753,282-k*21),(223+k*10,734,299-k*17),
        (278+k*11,684,369-k*9),(296+k*6,631,440),(290,581,447+k*5)])
for k in range(4):
    loom(("rubber","yellow","gap","rubber")[k],6,[
        (-94-k*14,768,631),(-82-k*12,757,537),(-67-k*9,725,483),(-64-k*13,673,425),
        (-31-k*11,604,395),(-11,524,391)])
face("strap","gold",-106,774,534,72,21,44,lip=3)
box("lamphouse","gun",-319,840,623,336,104,32,5)
box("decklight","ledGold",-319,842,604,275,60,13,5)


if __name__ == "__main__":
    output = Path("public/models/console.glb")
    output.parent.mkdir(parents=True, exist_ok=True)
    process = subprocess.run(
        ["sculta", "eval", "--strict", "--scene", "--out", str(output), *sys.argv[1:]],
        input="\n".join(script), text=True, stdout=subprocess.PIPE)
    if process.returncode:
        sys.exit(process.stdout or process.returncode)
    print(process.stdout.splitlines()[0], output)
