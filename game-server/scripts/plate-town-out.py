# UNTHANK'S TORCHES, OUT IN THE RAIN (rome, 2026-12-27). Rain puts out an open flame, and the
# town's night and night-torch plates have two of them painted burning. The day plate has the
# same torches unlit, so the rainy pictures are made from it, in the ground's own dark:
#
#   public/room-bg/<ground>-out-night.webp         the day plate at the darkness the night plate
#                                                  has wherever its torches do not reach
#   public/room-bg/<ground>-out-night-torch.webp   ...and the light in your own hand over it: what
#                                                  the torch plate has that the night plate has not
#
# READ-ONLY ON THE PLATES IT READS. Run again after any of the three grounds is redrawn, then
# plate-fx.py and plate-fog.py, and bump BG_V, FX_V and FOG_V in public.ts.
#
#   ~/.plate-fx/bin/python scripts/plate-town-out.py [ground ...]
import sys
import numpy as np
from PIL import Image

SRC = "public/room-bg/"
GROUNDS = sys.argv[1:] or ["unthank-street", "unthank-bar", "unthank-green", "unthank-yards", "unthank-churchyard", "gate-unthank-gatehouse"]
# The gatehouse keeps its lamp, which is glass: only the neighbour's torch goes out, on the left of this share of the picture.
ONLY_LEFT = {"gate-unthank-gatehouse": (.34, .47)}
WARM = 26        # red over blue, smoothed, at which ground counts as lit by a torch
FAR, NEAR = 70, 22  # how smooth the dark is, and the light in your hand (px at 1586 wide)

def load(name, size=None):
    im = Image.open(SRC + name + ".webp").convert("RGBA")
    if size and im.size != size: im = im.resize(size, Image.LANCZOS)
    a = np.asarray(im, dtype=np.float32) / 255
    return a[..., :3], (a[..., 3] > .5).astype(np.float32)

def smooth(c, r):  # a gaussian, down each way in turn
    k = np.exp(-.5 * (np.arange(-int(3 * r), int(3 * r) + 1) / r) ** 2); k /= k.sum()
    for _ in (0, 1): c = np.stack([np.convolve(row, k, "full")[len(k) // 2:len(k) // 2 + len(row)] for row in c]).T
    return c.astype(np.float32)

def blur(a, r):  # worked at a quarter of the size
    chans = [a] if a.ndim == 2 else [a[..., i] for i in range(a.shape[2])]
    big = (chans[0].shape[1], chans[0].shape[0])
    out = [np.asarray(Image.fromarray(smooth(np.asarray(Image.fromarray(c.astype(np.float32)).resize((397, 248), Image.BOX)), r / 4)).resize(big, Image.BILINEAR)) for c in chans]
    return out[0] if a.ndim == 2 else np.stack(out, -1)

for g in GROUNDS:
    im = Image.open(SRC + g + "-day.webp"); size = im.size
    day, solid = load(g + "-day")
    night, ns = load(g + "-night", size); torch, ts = load(g + "-night-torch", size)
    both = solid * ns * ts
    m = both[..., None]
    soft = blur(night * m, 14) / np.maximum(blur(both, 14), .02)[..., None]
    dark = both * np.clip(1 - (soft[..., 0] - soft[..., 2]) * 255 / WARM, 0, 1)   # night ground no torch reaches
    w = dark[..., None]
    gain = (blur(night * w, FAR) + .0006 * night[dark > .9].mean(0)) / (blur(day * w, FAR) + .0006 * day[dark > .9].mean(0))
    cold = np.median(gain[dark > .9], axis=0)                                     # one colour of dark, and nowhere lighter than it
    gain = cold * np.clip((gain / cold).min(-1), 0, 1.1)[..., None]
    out = np.clip(day * gain, 0, 1)
    hand = np.clip(blur((torch - night) * m, NEAR), 0, None) / np.maximum(blur(day * m, NEAR), .02)
    lit = np.clip(out + day * hand, 0, 1)
    if g in ONLY_LEFT:
        a, b = ONLY_LEFT[g]
        keep = np.clip((np.arange(size[0]) / size[0] - a) / (b - a), 0, 1); keep = (keep * keep * (3 - 2 * keep))[None, :, None]
        out = out * (1 - keep) + night * keep; lit = lit * (1 - keep) + torch * keep
    alpha = np.asarray(im.convert("RGBA"))[..., 3]
    for name, px in (("night", out), ("night-torch", lit)):
        rgba = np.dstack([(px * 255).round().astype(np.uint8), alpha])
        Image.fromarray(rgba, "RGBA").save(SRC + g + "-out-" + name + ".webp", "WEBP", quality=90, method=6)
    print(g, "gain", gain.mean((0, 1)).round(3))
