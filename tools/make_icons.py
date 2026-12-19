"""Draw the app icons (no external library)."""
import struct, zlib, math, os

S = 512
PIX = []

def blend(dst, src, a):
    return tuple(int(round(d + (s - d) * a)) for d, s in zip(dst, src))

img = [[(0, 0, 0) for _ in range(S)] for _ in range(S)]

BG_TOP = (108, 196, 255)
BG_BOT = (63, 155, 255)
DOG = (255, 244, 230)
DOG_SH = (236, 214, 190)
EAR = (92, 64, 51)
CAP = (255, 183, 3)
CAPD = (204, 143, 0)
NOSE = (60, 45, 45)

cx = cy = S / 2

def rounded_rect(x, y):
    # fond plein écran : lisible sur tous les lanceurs Android
    return True

for y in range(S):
    for x in range(S):
        if rounded_rect(x, y):
            t = y / S
            img[y][x] = tuple(int(BG_TOP[i] + (BG_BOT[i] - BG_TOP[i]) * t) for i in range(3))

def disc(cx0, cy0, r, color, shade=None, soft=1.2):
    for y in range(max(0, int(cy0 - r - 2)), min(S, int(cy0 + r + 3))):
        for x in range(max(0, int(cx0 - r - 2)), min(S, int(cx0 + r + 3))):
            d = math.hypot(x - cx0, y - cy0)
            if d <= r:
                a = min(1, (r - d) / soft)
                img[y][x] = blend(img[y][x], color, a)

def ellipse(cx0, cy0, rx, ry, color, rot=0.0, soft=1.2):
    ca, sa = math.cos(rot), math.sin(rot)
    for y in range(max(0, int(cy0 - ry - 2)), min(S, int(cy0 + ry + 3))):
        for x in range(max(0, int(cx0 - rx - 2)), min(S, int(cx0 + rx + 3))):
            dx, dy = x - cx0, y - cy0
            u = dx * ca + dy * sa
            v = -dx * sa + dy * ca
            d = (u / rx) ** 2 + (v / ry) ** 2
            if d <= 1:
                a = min(1, (1 - d) * (min(rx, ry) / soft))
                img[y][x] = blend(img[y][x], color, a)

# --- puppy badge ---
# ears
ellipse(cx - 150, cy - 40, 52, 96, EAR, rot=0.25)
ellipse(cx + 150, cy - 40, 52, 96, EAR, rot=-0.25)
# head
ellipse(cx, cy + 5, 152, 140, DOG)
# muzzle
ellipse(cx, cy + 78, 92, 66, DOG_SH)
# eyes
disc(cx - 58, cy - 18, 16, NOSE)
disc(cx + 58, cy - 18, 16, NOSE)
disc(cx - 52, cy - 24, 5.5, (255, 255, 255), soft=0.8)
disc(cx + 64, cy - 24, 5.5, (255, 255, 255), soft=0.8)
# nose
ellipse(cx, cy + 46, 22, 16, NOSE)
# sourire
for i in range(70):
    t = -1 + 2 * i / 69
    disc(cx + t * 46, cy + 52 + (1 - t * t) * 20, 5, NOSE, soft=0.8)
# cap
ellipse(cx, cy - 104, 118, 40, CAP, rot=0.0)
for y in range(0, S):
    for x in range(0, S):
        pass
disc(cx, cy - 118, 62, CAP)
# cap brim
ellipse(cx + 10, cy - 72, 96, 20, CAPD)
# paw star on cap
for (ox, oy, rr) in [(-40, -136, 11), (-14, -150, 12), (14, -150, 12), (40, -136, 11), (0, -118, 20)]:
    disc(cx + ox, cy + oy, rr, (255, 255, 255))

# write png
raw = bytearray()
for y in range(S):
    raw.append(0)
    for x in range(S):
        r, g, b = img[y][x]
        raw += bytes((r, g, b, 255))

def png(size, path):
    # simple nearest downscale
    step = S // size
    out = bytearray()
    for y in range(size):
        out.append(0)
        for x in range(size):
            r = g = b = 0
            for yy in range(step):
                for xx in range(step):
                    pr, pg, pb = img[y * step + yy][x * step + xx]
                    r += pr; g += pg; b += pb
            n = step * step
            out += bytes((r // n, g // n, b // n, 255))
    def chunk(tag, data):
        c = struct.pack('>I', len(data)) + tag + data
        return c + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)
    ihdr = struct.pack('>IIBBBBB', size, size, 8, 6, 0, 0, 0)
    blob = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', ihdr) + chunk(b'IDAT', zlib.compress(bytes(out), 9)) + chunk(b'IEND', b'')
    with open(path, 'wb') as f:
        f.write(blob)
    print('wrote', path, size)

os.makedirs('icones', exist_ok=True)
png(192, 'icones/icon-192.png')
png(512, 'icones/icon-512.png')
png(512, 'icones/icon-maskable-512.png')
