"""Builds the codex materials from museum scans and CC0 photographs.

    python tools/materials.py <downloads> art [troyes bruges vellum leather desk]

<downloads> holds, under these names:
  2011.61_print.jpg  https://openaccess-cdn.clevelandart.org/2011.61/2011.61_print.jpg
  2011.59_print.jpg  https://openaccess-cdn.clevelandart.org/2011.59/2011.59_print.jpg
  blank.tif          https://openaccess-cdn.clevelandart.org/2014.24.b/2014.24.b_full.tif
  ph_fabric_leather_02_4k.jpg, ph_wood_table_worn_4k.jpg  (Poly Haven 4K diffuse, see sources.html)

Paint is lifted off its original vellum by dividing each scan by a local estimate of the bare
skin, so pigment keeps its translucency and multiplies onto the new page instead of sitting on it.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

Image.MAX_IMAGE_PIXELS = None
DL = Path(sys.argv[1])
OUT = Path(sys.argv[2])
rng = np.random.default_rng(1403)


def load(name):
    return np.asarray(Image.open(DL / name).convert('RGB'), dtype=np.float32) / 255


def resize(a, size):
    a = a if a.ndim == 3 else a[..., None]
    out = [np.asarray(Image.fromarray(a[..., c]).resize(size, Image.LANCZOS)) for c in range(a.shape[2])]
    return np.stack(out, -1)


def smooth(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def to_img(a, mode='RGB'):
    return Image.fromarray(np.clip(a * 255 + 0.5, 0, 255).astype(np.uint8), mode)


def periodic(u):
    """Moisan periodic + smooth decomposition: the periodic part tiles without seams."""
    h, w = u.shape
    v = np.zeros_like(u)
    v[0, :] += u[-1, :] - u[0, :]
    v[-1, :] += u[0, :] - u[-1, :]
    v[:, 0] += u[:, -1] - u[:, 0]
    v[:, -1] += u[:, 0] - u[:, -1]
    q = np.arange(h)[:, None]
    r = np.arange(w)[None, :]
    den = 2 * np.cos(2 * np.pi * q / h) + 2 * np.cos(2 * np.pi * r / w) - 4
    den[0, 0] = 1
    s = np.fft.fft2(v) / den
    s[0, 0] = 0
    return u - np.real(np.fft.ifft2(s))


# Paint layers -------------------------------------------------------------------------------


def lift_paint(a):
    """Over-white appearance of the paint alone: scan divided by the bare vellum around it."""
    h, w, _ = a.shape
    k = 8
    small = resize(a, (w // k, h // k))
    skin = np.stack([ndi.percentile_filter(small[..., c], 86, size=41) for c in range(3)], -1)
    skin = resize(ndi.gaussian_filter(skin, (5, 5, 0)), (w, h))
    m = np.clip(a / np.maximum(skin, 1e-3), 0, 1)
    d = 1 - m
    # Bare skin grain and faint foxing fall away; pigment and ink stay.
    dmax = d.max(-1, keepdims=True)
    chroma = dmax - d.min(-1, keepdims=True)
    keep = smooth(0.055, 0.17, dmax) * np.maximum(smooth(0.05, 0.12, chroma), smooth(0.24, 0.42, dmax))
    return 1 - d * keep


def keep_mask(shape, polygon, blur=5):
    im = Image.new('L', (shape[1], shape[0]), 0)
    ImageDraw.Draw(im).polygon(polygon, fill=255)
    return ndi.gaussian_filter(np.asarray(im, dtype=np.float32) / 255, blur)[..., None]


def masked(m, mask):
    return 1 - (1 - m) * mask


def place(canvas_shape, piece, x, y):
    layer = np.ones(canvas_shape, np.float32)
    h, w, _ = piece.shape
    layer[y : y + h, x : x + w] = np.minimum(layer[y : y + h, x : x + w], piece)
    return layer


def darkest(*layers):
    out = layers[0]
    for layer in layers[1:]:
        out = out * layer
    return out


def stitch(top, bottom, y0, y1):
    """Join two canvas layers along the emptiest horizontal path inside rows y0..y1."""
    cost = (1 - top[y0:y1]).max(-1) + (1 - bottom[y0:y1]).max(-1)
    cost = ndi.gaussian_filter(cost, 1.5) + 1e-4
    rows, cols = cost.shape
    acc = cost.copy()
    for c in range(1, cols):
        prev = acc[:, c - 1]
        up = np.r_[np.inf, prev[:-1]]
        down = np.r_[prev[1:], np.inf]
        acc[:, c] += np.minimum(np.minimum(up, down), prev)
    path = np.empty(cols, int)
    path[-1] = int(np.argmin(acc[:, -1]))
    for c in range(cols - 2, -1, -1):
        r = path[c + 1]
        lo, hi = max(r - 1, 0), min(r + 2, rows)
        path[c] = lo + int(np.argmin(acc[lo:hi, c]))
    h = top.shape[0]
    rr = np.arange(h)[:, None]
    seam = (y0 + path)[None, :]
    w_top = ndi.gaussian_filter((rr < seam).astype(np.float32), 2.0)[..., None]
    return top ** w_top * bottom ** (1 - w_top)


def age(m):
    """Old pigment: a little duller, warmer and darker, never brighter than the skin beneath."""
    d = 1 - m
    gray = d.mean(-1, keepdims=True)
    d = gray + (d - gray) * 0.84
    d = d * np.array([0.97, 1.0, 1.06], np.float32)
    d = 1 - (1 - np.clip(d, 0, 1)) ** 1.08
    return 1 - np.clip(d, 0, 1)


def to_rgba(m):
    """Color-to-alpha against white. Multiply blending of the result reproduces m exactly."""
    a = (1 - m).max(-1, keepdims=True)
    c = 1 - (1 - m) / np.maximum(a, 1e-4)
    return np.concatenate([np.where(a > 1e-4, c, 0), a], -1)


def save_paint(m, width, name):
    h = round(m.shape[0] * width / m.shape[1])
    m = np.clip(resize(age(m), (width, h)), 0, 1)
    to_img(to_rgba(m), 'RGBA').save(OUT / f'{name}.webp', quality=90, alpha_quality=92, method=6)
    print(name, width, h)


def troyes():
    a = load('2011.61_print.jpg')
    lifted = lift_paint(a)
    # Outer margin, upper acanthus and lower border, outside the miniature's frame.
    polygon = [
        (1080, 170), (2110, 170), (2110, 2970), (120, 2970), (120, 2466), (1652, 2466), (1652, 700),
        (1590, 700), (1590, 650), (1505, 640), (1462, 600), (1440, 545), (1400, 475), (1350, 415),
        (1300, 372), (1260, 348), (1200, 316), (1080, 280),
    ]
    m = masked(lifted, keep_mask(lifted.shape, polygon))
    save_paint(m[170:1010, 1080:2110][::-1], 700, 'flourish')

    # Pre-mirror canvas with origin at (120, 170). A length of the lower border, turned upright,
    # lengthens the outer column so the border can run the height of a narrower page.
    x0, y0 = 120, 170
    W = 2110 - x0
    cut, ov, insert = 1270, 150, 640
    H = (cut - y0) + insert + (2970 - cut)
    shape = (H, W, 3)
    upper = place(shape, m[y0 : cut + ov, x0:2110], 0, 0)
    turned = np.rot90(m[2466:2966, 560 : 560 + insert + 2 * ov], 1)
    middle = place(shape, turned, W - turned.shape[1], cut - y0 - ov)
    lower = place(shape, m[cut - ov : 2970, x0:2110], 0, cut - y0 + insert - ov)
    out = stitch(upper, middle, cut - y0 - ov, cut - y0)
    out = stitch(out, lower, cut - y0 + insert - ov, cut - y0 + insert)
    save_paint(out[:, ::-1], 1000, 'troyes')


def bruges():
    a = load('2011.59_print.jpg')
    m = lift_paint(a)
    polygon = [(62, 140), (642, 140), (642, 2418), (2270, 2418), (2270, 3062), (62, 3062)]
    border = masked(m, keep_mask(m.shape, polygon))
    sprig_poly = [
        (1640, 120), (2330, 120), (2330, 790), (2058, 790), (2058, 575), (1945, 575), (1925, 500),
        (1895, 430), (1830, 370), (1720, 318), (1640, 300),
    ]
    sprig = masked(m, keep_mask(m.shape, sprig_poly, 4))[120:790, 1640:2330]
    save_paint(sprig[::-1], 380, 'sprig')

    # The left border is lengthened with two lengths of the lower border, turned upright.
    x0, y0 = 62, 140
    W = 2270 - x0
    cuts, ov, insert = (1010, 1900), 150, 600
    H = (3062 - y0) + 2 * insert
    shape = (H, W, 3)
    band = border[2402:3062]
    turned_a = np.rot90(band[:, 900 : 900 + insert + 2 * ov], 1)
    turned_b = np.rot90(band[:, 1560 : 1560 + insert + 2 * ov], -1)
    parts = [
        place(shape, border[y0 : cuts[0] + ov, x0:2270], 0, 0),
        place(shape, turned_a, 0, cuts[0] - y0 - ov),
        place(shape, border[cuts[0] - ov : cuts[1] + ov, x0:2270], 0, cuts[0] - y0 + insert - ov),
        place(shape, turned_b, 0, cuts[1] - y0 + insert - ov),
        place(shape, border[cuts[1] - ov : 3062, x0:2270], 0, cuts[1] - y0 + 2 * insert - ov),
    ]
    joins = [cuts[0] - y0, cuts[0] - y0 + insert, cuts[1] - y0 + insert, cuts[1] - y0 + 2 * insert]
    out = parts[0]
    for part, j in zip(parts[1:], joins):
        out = stitch(out, part, j - ov, j)
    # A ruled inner edge, a little inside the original frame, keeps the column off the text.
    band_top = H - (3062 - 2418)
    inner = np.zeros((H, W, 1), np.float32)
    inner[: band_top + 20, 530:] = 1
    out = masked(out, 1 - ndi.gaussian_filter(inner, 2.5))
    save_paint(out[:, :, :], 900, 'bruges')


# Vellum -------------------------------------------------------------------------------------


def blob_field(shape, scale, seed):
    g = np.random.default_rng(seed).standard_normal((shape[0] // scale + 3, shape[1] // scale + 3))
    g = ndi.gaussian_filter(g, 1.2)
    f = resize(g.astype(np.float32), (shape[1] + 3 * scale, shape[0] + 3 * scale))[..., 0]
    f = f[scale : scale + shape[0], scale : scale + shape[1]]
    return (f - f.mean()) / (f.std() + 1e-6)


def vellum():
    a = np.asarray(Image.open(DL / 'blank.tif').convert('RGB'), dtype=np.float32) / 255
    a = a[720:5714, 260:4330][:, ::-1]  # inner margin to the right, as on a verso
    h, w, _ = a.shape
    small = resize(a, (w // 4, h // 4))
    lum = ndi.gaussian_filter(small.mean(-1), 2)[..., None]
    chroma = ndi.gaussian_filter(small, (2, 2, 0)) / np.maximum(lum, 1e-3)
    warm = (small[..., 0] - small[..., 2]) / np.maximum(small.mean(-1), 1e-3)
    clean = smooth(0.25, 0.31, ndi.gaussian_filter(warm, 4))[..., None]

    def fill(x):
        near = ndi.gaussian_filter(clean, (60, 60, 0))
        far = ndi.gaussian_filter(clean, (240, 240, 0))
        f1 = ndi.gaussian_filter(x * clean, (60, 60, 0)) / np.maximum(near, 1e-6)
        f2 = ndi.gaussian_filter(x * clean, (240, 240, 0)) / np.maximum(far, 1e-6)
        t = smooth(0.01, 0.12, near)
        return t * f1 + (1 - t) * f2

    # The illumination on the other side shows through as cool, darker shapes. Where it does,
    # tone and colour are taken from the bare skin around; the grain itself is untouched.
    target = clean * lum * chroma + (1 - clean) * fill(lum) * fill(chroma)
    gain = resize(target / np.maximum(lum * chroma, 1e-3), (w, h))
    a = np.clip(a * gain, 0, 1)

    # Brighter than the museum's flat light, as vellum reads under a lamp; contrast of grain kept.
    a = a / np.percentile(a.reshape(-1, 3)[::97], 60, axis=0) * np.array([0.85, 0.77, 0.635], np.float32)
    out_w, out_h = 1700, 2086
    base = resize(a, (out_w, out_h))
    yy, xx = np.mgrid[0:out_h, 0:out_w].astype(np.float32)
    u, v = xx / out_w, yy / out_h
    cockle = blob_field((out_h, out_w), 260, 7) * 0.022 + blob_field((out_h, out_w), 90, 8) * 0.008

    def finish(img, seed):
        # The skin's own unevenness, stronger than the museum's even light lets it read.
        lum = img.mean(-1, keepdims=True)
        low = ndi.gaussian_filter(lum, (22, 22, 0))
        b = img * (1 + (low / low.mean() - 1) * 0.8)
        b = b * (1 + cockle[..., None])
        # Handling: the fore-edge and the lower corner, where the leaf is turned, darken with grime.
        thumb = np.exp(-(((u - 0.0) / 0.2) ** 2 + ((v - 1.0) / 0.16) ** 2))
        edge = np.exp(-u / 0.035) * 0.5 + np.exp(-(1 - v) / 0.03) * 0.35 + np.exp(-v / 0.025) * 0.3
        grime = np.clip(thumb * 0.16 + edge * 0.14, 0, 0.35)[..., None]
        stain = np.array([0.62, 0.5, 0.36], np.float32)
        b = b * (1 - grime) + b * stain * grime
        return np.clip(b, 0, 1)

    to_img(finish(base, 1)).save(OUT / 'vellum-verso.webp', quality=78, method=6)
    to_img(finish(base[::-1], 2)[:, ::-1]).save(OUT / 'vellum-recto.webp', quality=78, method=6)

    # A tile of the skin's own grain, centred on mid grey, laid over ink and paint alike.
    region = a[1800:3848, 900:2948].mean(-1)
    hp = region / ndi.gaussian_filter(region, 18)
    hp = resize(hp.astype(np.float32), (1024, 1024))[..., 0]
    hp = periodic(hp - hp.mean())
    hp = 0.5 + hp / (hp.std() * 7.5)
    to_img(np.clip(hp, 0, 1), 'L').save(OUT / 'grain.webp', quality=60, method=6)
    print('vellum', out_w, out_h)


# Binding and desk ---------------------------------------------------------------------------


def leather():
    a = load('ph_fabric_leather_02_4k.jpg')
    h, w, _ = a.shape
    a = a[:, int(w * 0.43) :][: int(w * 0.57)]
    a = resize(a, (1400, 1400))
    lum = a.mean(-1)
    detail = lum / ndi.gaussian_filter(lum, 60)
    low = ndi.gaussian_filter(lum, 60)
    low = 0.5 + (low - low.mean()) * 0.8
    tone = np.stack([periodic(detail * low * k) for k in (0.42, 0.205, 0.12)], -1)
    to_img(np.clip(tone, 0, 1)).save(OUT / 'leather.webp', quality=84, method=6)
    print('leather')


def desk():
    a = load('ph_wood_table_worn_4k.jpg')
    a = a[400:2900, 200:4000]
    a = resize(a, (2400, 1579))
    lum = a.mean(-1, keepdims=True)
    a = lum + (a - lum) * 0.78
    a = np.clip(a * np.array([0.6, 0.47, 0.36], np.float32) * 1.05, 0, 1) ** 1.12
    to_img(a).save(OUT / 'wood.webp', quality=80, method=6)
    print('wood')


jobs = {'troyes': troyes, 'bruges': bruges, 'vellum': vellum, 'leather': leather, 'desk': desk}
for name in sys.argv[3:] or jobs:
    jobs[name]()
