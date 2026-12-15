"""Generate the 1180 mm avionics rack. Run python3 models/avionics.py from the root.

All placements are given as X, height, depth of the front face from the wall.
The screen openings match the live instrument planes in the walkthrough.
"""

import subprocess
import sys


# sRGB, metal fraction, roughness, optional emissive power
palette = {
    "ceramic": ("dedfdf", 0.29, 0.31),
    "enamel": ("b0bdc7", 0.36, 0.32),
    "chrome": ("ccd8e0", 0.9, 0.19),
    "alloy": ("778896", 0.78, 0.28),
    "slate": ("526074", 0.66, 0.29),
    "ink": ("273345", 0.35, 0.32),
    "ebony": ("161f2d", 0.52, 0.24),
    "glass": ("07111b", 0.32, 0.12),
    "seal": ("10171f", 0.08, 0.48),
    "vent": ("060911", 0.1, 0.68),
    "safety": ("f88024", 0.28, 0.4),
    "brass": ("be8356", 0.88, 0.26),
    "honey": ("ff8228", 0.1, 0.2, 4.7),
    "amber": ("ffc764", 0.1, 0.2, 5.5),
    "aqua": ("44dfff", 0.1, 0.22, 4.8),
    "ice": ("c4eeff", 0.12, 0.17, 3.9),
    "red": ("ff3818", 0.13, 0.24, 3.2),
}
script = ['units("mm")']
materials = {}
for name, (rgb, metal, rough, *glow) in palette.items():
    color = tuple(round(n / 255, 4) for n in bytes.fromhex(rgb))
    light = f",emissive={color},emissive_strength={glow[0]}" if glow else ""
    materials[name] = f'mat("rack_{name}",color={color},metallic={metal},roughness={rough}{light})'


def place(part, mat, x, y, depth, shape):
    # Rotate from XY drafting plane to Sculta's Z-up convention. Extrusions
    # start at zero and run toward the observer along the negative Y axis.
    script.append(f"{part}_{len(script)} = {shape} | rot(90,0,0) | move({x},{-depth},{y}) | {materials[mat]}")


def plate(part, mat, x, y, d, w, h, t, radius=0, lip=0, opening=None, offset=0):
    shape = f"box({w},{h},{t},z0=0)"
    if radius:
        shape += f" | bevel(vertical,{radius},segs=2)"
    if lip:
        shape += f" | bevel(top_rim,{lip})"
    if opening:
        width, height, r = opening
        shape += f" | cut(box({width},{height},{t+8},z0=-4) | bevel(vertical,{r},segs=2) | move(0,{offset},0))"
    place(part, mat, x, y, d-t, shape)


def disc(part, mat, x, y, d, r, t, n=12):
    place(part, mat, x, y, d-t, f"cyl({r},{t},segs={n},z0=0)")


def screws(x, y, d, w, h):
    for a in (-1, 1):
        for b in (-1, 1):
            u, v = x+a*w/2, y+b*h/2
            disc("seat", "ink", u, v, d+1, 7, 3, 10)
            disc("screw", "chrome", u, v, d+2, 5, 3, 8)
            disc("socket", "vent", u, v, d+3, 2.8, 2, 6)


def legend(text, mat, x, y, d, h):
    place("legend", mat, x, y, d-1, f'text3d("{text}",height={h},depth=2)')


def display(x, y, d, w, h):
    # Recess the glass behind two stepped seals and a bright machined bevel.
    plate("base", "seal", x, y, d-5, w+43, h+43, 34, 15, 4)
    plate("glass", "glass", x, y, d-2, w+17, h+17, 4, 5)
    plate("rim", "alloy", x, y, d+3, w+38, h+38, 10, 12, 2, (w+27, h+27, 8))
    plate("bezel", "ebony", x, y, d+5, w+26, h+26, 13, 7, 2, (w+2, h+2, 4))


# The continuous chassis is visible through all the seams. Slightly proud
# corner stiles protect the equipment when racks are installed side by side.
plate("chassis", "ink", 0, 1160, 165, 1174, 2320, 165, 29, 7)
plate("backplane", "seal", 0, 1170, 194, 1080, 2228, 74, 20, 7)
for side in (-1, 1):
    x = 557*side
    plate("stile", "enamel", x, 1180, 200, 58, 2272, 140, 20, 8)
    plate("keyway", "alloy", x, 1180, 202, 22, 2168, 8, 9, 2)
    for y, h in ((470, 852), (1192, 556), (1899, 836)):
        plate("cap", "ceramic", x, y, 239, 60, h, 48, 14, 7)
        plate("cheek", "enamel", 584*side, y, 189, 8, h-12, 132, 3, 2)
        plate("track", "slate", 586*side, y, 109, 8, h-100, 24)
        for j in range(6):
            port = "box(6,13,42,z0=0) | rot(17,0,0)"
            place("vent", "ink", 587*side, y-64+j*23, 130, port)
        for k in (-1, 1):
            v = y+k*(h/2-39)
            plate("notch", "slate", x, v, 241, 13, 34, 3, 5)
            disc("lock", "chrome", x, v, 243, 8, 4, 6)
        if side < 0:
            plate("index", "ink", x, y+113, 241, 28, 94, 3, 4)
            for j in range(4):
                plate("chevron", "safety" if j < 3 else "ice", x, y+84+j*19, 243, 19, 10, 4)

# Upper cowl, running light and the main display.
plate("hood", "ceramic", 0, 2241, 255, 1045, 146, 87, 26, 11)
plate("visor", "ink", 0, 2240, 265, 920, 73, 15, 17, 5)
plate("shade", "vent", 0, 2240, 267, 897, 49, 4, 12)
for i in range(3):
    x = (i-1)*255
    plate("light", "honey", x, 2238, 272, 248, 14, 8, 5, 2)
    plate("filament", "amber", x, 2239, 273, 239, 5, 2)
for side in (-1, 1):
    for i in range(4):
        plate("shutter", "alloy", side*(393+14*i), 2240, 272, 6, 44, 6)
screws(0, 2241, 255, 968, 62)
plate("monitor", "enamel", 0, 1819, 235, 1045, 679, 54, 27, 8)
plate("surround", "slate", 0, 1830, 247, 956, 552, 22, 28, 6)
display(0, 1830, 258, 882, 478)
screws(0, 1819, 235, 983, 613)
for side in (-1, 1):
    for i in range(14):
        plate("louvre", "seal", (230+17*i)*side, 2131, 237, 9, 23, 5)
    # Stainless vertical pull handles.
    x = 493*side
    for y in (1665, 1995):
        plate("foot", "ink", x, y, 247, 36, 63, 14, 9, 4)
    path = [(x, y, d) for y, d in [(1665, 241), (1665, 272), (1674, 281),
                                   (1986, 281), (1995, 272), (1995, 241)]]
    place("pull", "chrome", 0, 0, 0, f"tube({path},r=9,segs=8)")
legend("AVIONICS", "ink", 0, 2131, 235, 16)
plate("keys", "ink", -154, 1519, 241, 608, 48, 10, 8, 3)
for i in range(13):
    x = -426+i*45
    mat = "aqua" if i in (0, 4, 5, 9) else "alloy"
    plate("key", "slate", x, 1519, 254, 40, 35, 14, 5, 3)
    plate("inlay", mat, x, 1525, 255, 24, 4, 2)
plate("status", "seal", 352, 1519, 238, 194, 31, 6, 8)
for i in range(8):
    disc("led", ["aqua", "ice", "slate", "slate", "amber", "amber", "honey", "ink"][i],
         275+i*22, 1519, 241, 6, 4, 8)

# Mid-level telemetry and six cartridge drawers with individual eject buttons.
plate("telemetry", "ceramic", 253, 1218, 216, 538, 500, 37, 16, 6)
for x in (135, 371):
    display(x, 1218, 239, 184, 364)
    plate("index", "slate", x, 1439, 219, 104, 14, 5, 4)
    for i in range(5):
        mat = "aqua" if i < (2 if x == 135 else 3) else "alloy"
        plate("status", mat, x-38+19*i, 1439, 221, 15, 6, 3)
    for i in range(4):
        plate("selector", "ink", x-66+44*i, 995, 228, 38, 23, 14, 4, 2)
        plate("legend", "enamel", x-66+44*i, 995, 230, 15, 3, 3)
screws(253, 1218, 216, 476, 450)
plate("cassette", "enamel", -274, 1218, 220, 498, 500, 40, 19, 6)
plate("bay", "ebony", -275, 1218, 229, 421, 422, 16, 16, 4)
plate("well", "vent", -275, 1218, 231, 396, 400, 5, 7)
for i in range(6):
    y = 1053+66*i
    plate("drawer", "ink", -292, y, 240, 343, 59, 12, 7, 3)
    plate("channel", "glass", -291, y, 243, 251, 34, 6, 6)
    plate("pin", "chrome", -444, y, 252, 16, 39, 14, 4, 2)
    plate("eject", "alloy", -101, y, 251, 29, 55, 22, 5, 4)
    disc("lens", ["red", "aqua", "aqua", "honey", "honey", "ice"][i], -101, y+9, 255, 6, 6, 8)
    plate("line", "slate", -290, y-3, 246, 228, 9, 5)
    length = [7, 9, 3, 8, 5, 9][i]
    for j in range(length):
        mat = "amber" if j in (0, length-1) else "honey"
        plate("lamp", mat, -392+25*j, y-3, 247, 22, 11, 5)
    plate("id", "enamel", -378, y+20, 242, 59, 4, 4)
    for j in range(3):
        mat = "chrome" if (i+1) & (1 << j) else "slate"
        plate("address", mat, -337+j*12, y+20, 242, 6, 4, 4)
    disc("stud", "brass", -143, y, 245, 7, 6, 6)
screws(-274, 1218, 220, 451, 449)
legend("BUS", "ink", -401, 1446, 220, 14)

# Protective belt between active instruments and lower access doors.
plate("bumper", "alloy", 0, 909, 263, 1047, 95, 86, 22, 10)
plate("gasket", "seal", 0, 912, 268, 997, 46, 9, 9)
plate("grip", "slate", 0, 910, 279, 976, 30, 19, 11, 5)
for x in (-452, -286, 286, 452):
    plate("band", "chrome", x, 910, 282, 12, 49, 26, 5, 3)

# Lower terminal and power regulator.
plate("aux", "ceramic", 244, 526, 210, 554, 648, 36, 21, 8)
plate("tray", "slate", 244, 521, 219, 460, 536, 26, 22, 5)
display(244, 570, 233, 342, 284)
screws(244, 526, 210, 496, 587)
legend("AUX", "ceramic", 244, 762, 219, 16)
for side in (-1, 1):
    plate("line", "alloy", 244+side*115, 761, 221, 129, 5, 3)
for x in (75, 413):
    disc("collar", "seal", x, 329, 225, 46, 12, 20)
    disc("trim", "chrome", x, 329, 234, 39, 12, 20)
    disc("dial", "ink", x, 329, 259, 34, 27, 16)
    disc("cap", "alloy", x, 329, 263, 28, 6, 16)
    for angle in range(-120, 121, 20):
        mark = "amber" if angle == 120 else "chrome"
        tick = f"box(4,8,3,z0=0) | move(0,52,0) | rot(0,0,{angle})"
        place("tick", mark, x, 329, 218, tick)
    angle = -40 if x == 75 else 80
    pointer = f"box(4,18,2,z0=0) | move(0,19,0) | rot(0,0,{angle})"
    place("pointer", "ice", x, 329, 262, pointer)
for i in range(3):
    y = 291+37*i
    plate("rail", "ink", 244, y, 226, 220, 31, 9, 5)
    for j in range(6):
        mat = "amber" if j < [3, 1, 6][i] else "alloy"
        plate("relay", mat, 159+34*j, y, 230, 29, 12, 6)

plate("locker", "enamel", -283, 526, 221, 478, 648, 44, 22, 8)
screws(-283, 526, 221, 417, 586)
for i in range(2):
    y = 393+267*i
    plate("seal", "seal", -283, y, 230, 391, 256, 14, 16, 6)
    plate("module", "ceramic", -283, y, 248, 376, 241, 25, 13, 6, (280, 101, 10), 39)
    plate("recess", "slate", -283, y+39, 251, 290, 111, 23, 12, 3, (269, 90, 9))
    plate("well", "vent", -283, y+39, 232, 277, 95, 5, 9)
    plate("lever", "alloy", -283, y+64, 264, 267, 46, 35, 8, 4)
    plate("stripe", "safety", -283, y+64, 266, 128, 10, 4)
    for dx in (-110, 110):
        disc("bolt", "chrome", -283+dx, y+64, 266, 8, 4, 6)
    for dx, w in ((-48, 76), (9, 10), (24, 10), (58, 45)):
        plate("stamp", "alloy", -283+dx, y-27, 250, w, 6, 3)
    plate("trip", "ink", -387, y-62, 253, 76, 46, 9, 7, 3)
    plate("lamp", "amber" if i else "honey", -387, y-62, 258, 52, 19, 7, 5, 2)
    for j in range(10):
        plate("vent", "seal", -298+17*j, y-63, 250, 10, 41, 5)
    disc("lock", "slate", -324, y-62, 254, 10, 9, 8)
    disc("key", "brass", -324, y-62, 258, 6, 7, 6)

# Air intake above the floor edge.
plate("skirt", "slate", 0, 98, 212, 1043, 187, 60, 18, 6)
for x in (-262, 262):
    plate("intake", "vent", x, 102, 214, 451, 105, 12, 12)
    for i in range(5):
        plate("fin", "alloy", x, 60+i*21, 229, 435, 7, 18, 2, 1)
    for dx in (-165, 0, 165):
        plate("bar", "ink", x+dx, 102, 234, 10, 112, 26, 4, 2)

if __name__ == "__main__":
    result = subprocess.run(
        ["sculta", "eval", "--strict", "--scene", "--out", "public/models/avionics.glb", *sys.argv[1:]],
        input="\n".join(script), text=True, stdout=subprocess.PIPE,
    )
    if result.returncode:
        sys.exit(result.stdout or result.returncode)
    print(result.stdout.splitlines()[0], "public/models/avionics.glb")
