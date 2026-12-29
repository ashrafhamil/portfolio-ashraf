"""Makes the portrait that sits inside the black hole, from src/assets/ashraf.jpg.

Only the background and the light change, never the face: the flat blue is cut away, the drawing is
lit by the ring of the hole. Writes src/assets/ashraf-lit.png, see-through around the figure.
Needs numpy, scipy and pillow: python3 scripts/portrait.py
"""
import numpy as np
from PIL import Image
from scipy import ndimage as nd

here = "src/assets/"
src = np.asarray(Image.open(here + "ashraf.jpg").convert("RGB")).astype(float) / 255
h, w, _ = src.shape
blue = np.median(src[:200, :100].reshape(-1, 3), axis=0)
gap = np.sqrt(((src - blue) ** 2).sum(2))

# Background: everything close to the blue that touches the outside.
spots, _ = nd.label(gap < 0.13)
outside = np.isin(spots, np.unique(np.concatenate([spots[0], spots[:300, 0], spots[:, -1]]))) & (spots > 0)
solid = nd.binary_fill_holes(~outside)
names, count = nd.label(solid)
sizes = nd.sum(solid, names, range(1, count + 1))
figure = names == 1 + int(np.argmax(sizes))
# The artist's signature stands loose beside the neck. It stays, faintly.
sign = np.zeros_like(figure)
sign[355:382, 336:376] = (~outside & ~figure)[355:382, 336:376]
alpha = np.clip(nd.gaussian_filter(figure.astype(float), 0.9) * 1.5 - 0.45, 0, 1)
# Take the blue out of the half covered pixels.
clean = np.clip((src - blue * (1 - alpha[..., None])) / np.maximum(alpha[..., None], 0.25), 0, 1)

grey = clean @ [0.3, 0.55, 0.15]
deep = nd.distance_transform_edt(np.pad(figure, ((0, 80), (80, 0)), mode="edge"))[:h, 80:]
# Light across the whole figure, without edges of its own, so it never draws shapes on the face.
yy, xx = np.mgrid[0:h, 0:w] / h


def wash(x, y, reach):
    return np.exp(-(((xx - x) ** 2 + (yy - y) ** 2) / reach**2))[..., None]


warm, pink, night = np.array([1, 0.72, 0.42]), np.array([0.85, 0.26, 0.5]), np.array([0.3, 0.24, 0.52])
skin = clean * 0.62 + grey[..., None] * 0.38
tone = np.clip(grey, 0, 1)[..., None] ** 1.15
light = night * 0.42 + warm * (wash(0.7, 0.2, 0.44) * 1.2 + 0.1) + pink * wash(0.04, 0.55, 0.3) * 0.3
dark = skin * light * (0.55 + 0.45 * tone)
# White cloth must not outshine the face.
down = np.linspace(0, 1, h)[:, None, None]
dark *= 1 - 0.72 * np.clip((down - 0.52) / 0.48, 0, 1)
dark = np.clip(dark, 0, 1)

# The ring is behind: a thin bright line on the outline, softer further in, strongest at the upper right.
side = 0.45 + 0.55 * np.clip((xx - 0.45) * 1.6 + (0.45 - yy) * 1.1 + 0.35, 0, 1)
edge = (np.exp(-((np.maximum(deep - 1, 0) / 3.2) ** 1.4)) * 0.95 + np.exp(-deep / 16) * 0.4) * side
glow = edge[..., None] * (0.5 + 0.5 * tone) * (warm * [1.0, 0.95, 0.85])


glow = np.clip(glow, 0, 1)
lit = 1 - (1 - dark) * (1 - glow)
ink = np.where(sign, np.clip(gap / 0.5, 0, 1), 0) * 0.5
lit = np.where(sign[..., None], [0.6, 0.45, 0.4], lit)
out = np.dstack([lit, np.maximum(alpha, ink)])
Image.fromarray((np.clip(out, 0, 1) * 255).round().astype("uint8"), "RGBA").save(here + "ashraf-lit.png", optimize=True)
