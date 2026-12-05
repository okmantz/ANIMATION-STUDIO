#!/usr/bin/env python3
"""
Add a new art sheet to the studio's built-in packs (the in-app "Import sheet" page does the same per device;
this tool bakes the result into the repo so every visitor gets it).

  pip install pillow numpy scipy            # required
  pip install "rembg[cpu]"                   # optional: AI cut-outs for busy / dark / card backgrounds

Characters (each figure is cut out and added to SPRITE_CAST in js/packs.js):
  python tools/slice_sheet.py characters my_sheet.png --group "Fantasy Cast" --names names.txt
    names.txt has one line per figure, left→right, top→bottom:
      id | Display Name | gender m/f/n | keyword, keyword | height (0.6 child … 1 adult … 1.4 giant) | voice preset
      e.g.  sir-bram | Sir Bram | m | knight, paladin, soldier | 1.05 | hero
    Without --names the figures get ids like fantasy-cast-1 and you can rename them in js/packs.js.

Landscapes (each grid cell becomes a painted backdrop in SCENE_PACK):
  python tools/slice_sheet.py scenes my_landscapes.png --rows 5 --cols 8 [--top 80] --names scenes.txt
    scenes.txt:  id | Display Name | keyword, keyword | group (City/Nature/Home/Indoor/Fantasy) | emoji | ambience
      e.g.  harbor-night | Harbor at Night | harbor, docks, pier | City | ⚓ | waves

Voice presets: man, woman, boy, girl, teen-m, teen-f, dad, mom, hero, hero-f, old, old-woman, king, queen, princess,
pirate, witch, wizard→old, robot, alien, monster, dragon, fairy, ogre, santa, villain, zombie, skeleton, beast, noir.
"""
import argparse, json, os, re, sys
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PACKS = os.path.join(ROOT, 'js', 'packs.js')


def slug(s):
    return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')


# ------------------------------------------------------------------ background removal
def border_colors(a):
    edge = np.concatenate([a[0], a[-1], a[:, 0], a[:, -1], a[2], a[-3], a[:, 2], a[:, -3]])[:, :3].astype(int)
    q = (edge // 16)
    keys, inv, cnt = np.unique(q[:, 0] * 256 + q[:, 1] * 16 + q[:, 2], return_inverse=True, return_counts=True)
    order = np.argsort(-cnt)
    out = []
    for k in order[:3]:
        if cnt[k] > len(edge) * 0.08:
            out.append(edge[inv == k].mean(0))
    return out


def flood_mask(rgb, tol=34):
    bgs = border_colors(rgb)
    near = np.zeros(rgb.shape[:2], bool)
    x = rgb[..., :3].astype(int)
    edge_px = np.concatenate([x[0], x[-1], x[:, 0], x[:, -1]])
    if (edge_px.min(-1) > 200).mean() > 0.5:
        # light / checkerboard ("fake transparent") backgrounds: any pale, unsaturated pixel can be background
        near |= (x.min(-1) > 214) & (x.max(-1) - x.min(-1) < 20)
    for c in bgs:
        near |= np.abs(rgb[..., :3].astype(int) - c).sum(-1) < tol * 3
    lab, _ = ndimage.label(near)
    edge_ids = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bg = np.isin(lab, list(edge_ids))
    return ~bg  # foreground


def cut(img, model=None):
    """Return RGBA with background removed."""
    if model:
        try:
            from rembg import remove, new_session
            return remove(img, session=new_session(model))
        except Exception as e:  # rembg missing or failed — fall back
            print('  rembg unavailable (%s); using flood fill' % e)
    a = np.asarray(img.convert('RGB'))
    fg = flood_mask(a)
    fg = ndimage.binary_opening(fg, iterations=1)
    alpha = (ndimage.gaussian_filter(fg.astype(float), 0.7) * 255).astype(np.uint8)
    out = np.dstack([a, alpha])
    return Image.fromarray(out, 'RGBA')


# ------------------------------------------------------------------ figure detection
def figures(sheet):
    a = np.asarray(sheet.convert('RGB'))
    fg = ndimage.binary_opening(flood_mask(a), iterations=2)  # drop checker / grid speckle
    lab, n = ndimage.label(fg)
    objs = ndimage.find_objects(lab)
    H, W = fg.shape
    boxes = []
    for i, sl in enumerate(objs):
        if sl is None:
            continue
        area = (lab[sl] == i + 1).sum()
        if area < H * W * 0.0006:
            continue
        boxes.append([sl[1].start, sl[0].start, sl[1].stop, sl[0].stop, area])
    # card-style sheets (every figure on its own panel): the blobs are the cards — find the figure inside each
    fills = [b[4] / max(1, (b[2] - b[0]) * (b[3] - b[1])) for b in boxes]
    if boxes and sum(f > 0.82 for f in fills) >= max(2, len(boxes) * 0.5):
        inner = []
        for b, f in zip(boxes, fills):
            if f <= 0.82:
                inner.append(b)
                continue
            card = a[b[1]:b[3], b[0]:b[2]]
            cf = flood_mask(card)
            cl, cn = ndimage.label(cf)
            if not cn:
                continue
            sizes = ndimage.sum(cf, cl, range(1, cn + 1))
            main = int(np.argmax(sizes)) + 1
            sl = ndimage.find_objects(cl)[main - 1]
            mh = sl[0].stop - sl[0].start
            # include pieces that belong to the figure, skip the caption text under it
            ys, xs = sl[0], sl[1]
            x0, y0, x1, y1 = xs.start, ys.start, xs.stop, ys.stop
            for k, s2 in enumerate(ndimage.find_objects(cl)):
                if s2 is None or k + 1 == main or sizes[k] < sizes.max() * 0.02:
                    continue
                if (s2[0].stop - s2[0].start) > mh * 0.35 and s2[0].start < y1:
                    x0, y0, x1, y1 = min(x0, s2[1].start), min(y0, s2[0].start), max(x1, s2[1].stop), max(y1, s2[0].stop)
            inner.append([b[0] + x0, b[1] + y0, b[0] + x1, b[1] + y1, int(sizes[main - 1])])
        boxes = inner
        return sorted(boxes, key=lambda b: (round(b[1] / max(1, H * 0.08)), b[0]))
    gap = W * 0.005
    big = sorted(b[2] - b[0] for b in boxes if b[4] > H * W * 0.003)
    maxw = (big[len(big) // 2] * 1.7) if big else W  # never merge into something wider than ~1.7 figures
    merged = True
    while merged:  # join parts of one figure (hat, sword…)
        merged = False
        for i in range(len(boxes)):
            for j in range(i + 1, len(boxes)):
                a_, b_ = boxes[i], boxes[j]
                if a_[0] - gap <= b_[2] and b_[0] - gap <= a_[2] and a_[1] - gap <= b_[3] and b_[1] - gap <= a_[3] \
                        and max(a_[2], b_[2]) - min(a_[0], b_[0]) <= maxw:
                    boxes[i] = [min(a_[0], b_[0]), min(a_[1], b_[1]), max(a_[2], b_[2]), max(a_[3], b_[3]), a_[4] + b_[4]]
                    boxes.pop(j)
                    merged = True
                    break
            if merged:
                break
    hs = sorted(b[3] - b[1] for b in boxes)
    med = hs[len(hs) // 2] if hs else 1
    boxes = [b for b in boxes if b[3] - b[1] > med * 0.45]  # drop name labels
    # reading order: group into rows by vertical centre, then left→right
    boxes.sort(key=lambda b: (b[1] + b[3]) / 2)
    rows, cur = [], []
    for b in boxes:
        if cur and (b[1] + b[3]) / 2 - (cur[0][1] + cur[0][3]) / 2 > med * 0.6:
            rows.append(cur)
            cur = []
        cur.append(b)
    if cur:
        rows.append(cur)
    return [b for r in rows for b in sorted(r, key=lambda b: b[0])]


# ------------------------------------------------------------------ rig metadata for the puppet renderer
def meta(im):
    a = np.asarray(im)[..., 3] > 90
    H, W = a.shape
    rows = a.sum(1).astype(float)
    yb = int(H * 0.94)
    xs = np.where(a[yb:].any(0))[0]
    fx = float((xs.min() + xs.max()) / 2 / W) if len(xs) else 0.5
    sm = ndimage.uniform_filter1d(rows, max(3, H // 50))
    hy = int(H * 0.04) + int(np.argmax(sm[int(H * 0.04):int(H * 0.32)]))
    n = (hy + int(np.argmin(sm[hy:int(H * 0.5)]))) / H
    cy = lx = None
    for y in range(int(H * 0.97), int(H * 0.45), -1):
        idx = np.where(a[y])[0]
        if len(idx) < 4:
            continue
        x0, x1 = idx.min(), idx.max()
        span = x1 - x0
        g = [x for x in np.where(~a[y, x0:x1 + 1])[0] if span * 0.25 < x < span * 0.75]
        if len(g) >= max(2, span * 0.02):
            cy, lx = y, (x0 + np.median(g)) / W
        else:
            break
    legs = cy is not None and (H * 0.97 - cy) > H * 0.12
    bot = a[H - 3:].any(0)
    run = best = 0
    for v in bot:
        run = run + 1 if v else 0
        best = max(best, run)
    cols = np.where(a.any(0))[0]
    bust = best / max(1, cols.max() - cols.min() + 1) > 0.5
    c = round(min(max(cy / H, 0.6), 0.86), 3) if legs else None
    n = n if 0.16 < n < 0.42 else 0.29
    return dict(n=round(min(max(n, 0.15), 0.45), 3), c=c, lx=round(float(lx), 3) if legs else None, fx=round(fx, 3), bust=bool(bust), ar=round(W / H, 3))


# ------------------------------------------------------------------ packs.js editing
def append_entries(array_name, entries):
    src = open(PACKS, encoding='utf-8').read()
    m = re.search(r'export const %s = (\[.*?\]);\n' % array_name, src, re.S)
    arr = json.loads(m.group(1))
    ids = {e['id'] for e in entries}
    arr = [x for x in arr if x['id'] not in ids] + entries
    js = json.dumps(arr, ensure_ascii=False, separators=(',', ':')).replace('},{', '},\n  {')
    open(PACKS, 'w', encoding='utf-8').write(src[:m.start(1)] + js + src[m.end(1):])


def read_names(path, n_fields):
    if not path:
        return []
    out = []
    for line in open(path, encoding='utf-8'):
        if line.strip() and not line.strip().startswith('#'):
            parts = [p.strip() for p in line.split('|')]
            out.append(parts + [''] * (n_fields - len(parts)))
    return out


def do_characters(args):
    sheet = Image.open(args.sheet).convert('RGB')
    boxes = figures(sheet)
    names = read_names(args.names, 6)
    print('found %d figures' % len(boxes))
    os.makedirs(os.path.join(ROOT, 'assets', 'cast'), exist_ok=True)
    entries = []
    for i, (x0, y0, x1, y1, _) in enumerate(boxes):
        nm = names[i] if i < len(names) else []
        if nm and nm[0] == '-':
            continue  # "-" skips a figure
        pad = 6
        crop = sheet.crop((max(0, x0 - pad), max(0, y0 - pad), min(sheet.width, x1 + pad), min(sheet.height, y1 + pad)))
        rgba = cut(crop, args.model)
        al = np.asarray(rgba)[..., 3]
        lab, n = ndimage.label(al > 100)
        if n > 1:  # keep the figure, drop neighbours' fragments
            sizes = ndimage.sum(al > 100, lab, range(1, n + 1))
            keep = np.isin(lab, [k + 1 for k, s in enumerate(sizes) if s >= sizes.max() * 0.08])
            arr = np.asarray(rgba).copy()
            arr[..., 3] = np.where(ndimage.binary_dilation(keep, iterations=2), arr[..., 3], 0)
            rgba = Image.fromarray(arr, 'RGBA')
        rgba = rgba.crop(rgba.getbbox())
        if rgba.height > 600:
            rgba = rgba.resize((round(rgba.width * 600 / rgba.height), 600), Image.LANCZOS)
        elif rgba.height < 420:  # small sheets: upscale and sharpen so they hold up on screen
            k = 600 / rgba.height
            rgba = rgba.resize((round(rgba.width * k), 600), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.6, 60, 2))
        cid = slug(nm[0]) if nm and nm[0] else '%s-%d' % (slug(args.group), i + 1)
        rgba.save(os.path.join(ROOT, 'assets', 'cast', cid + '.webp'), 'WEBP', quality=88, method=6)
        g = (nm[2] if len(nm) > 2 and nm[2] else 'm')[0]
        kw = [k.strip().lower() for k in (nm[3] if len(nm) > 3 else '').split(',') if k.strip()]
        entries.append(dict(id=cid, name=nm[1] if len(nm) > 1 and nm[1] else cid.replace('-', ' ').title(), g=g, kw=kw or [cid.replace('-', ' ')],
                            h=float(nm[4]) if len(nm) > 4 and nm[4] else 1, voice=nm[5] if len(nm) > 5 and nm[5] else ('woman' if g == 'f' else 'monster' if g == 'n' else 'man'),
                            group=args.group, **meta(rgba)))
        print('  %-18s %s' % (cid, entries[-1]['name']))
    append_entries('SPRITE_CAST', entries)
    print('added %d characters to js/packs.js (group "%s")' % (len(entries), args.group))


def groups_hint(group):
    src = open(os.path.join(ROOT, 'js', 'characters.js'), encoding='utf-8').read()
    if "'%s'" % group not in src:
        print("note: add '%s' to CHARACTER_GROUPS in js/characters.js to give it its own section on the Characters page" % group)


def do_scenes(args):
    sheet = Image.open(args.sheet).convert('RGB')
    names = read_names(args.names, 6)
    W, H = sheet.size
    top = args.top
    cw, ch = W / args.cols, (H - top) / args.rows
    os.makedirs(os.path.join(ROOT, 'assets', 'scenes'), exist_ok=True)
    entries = []
    k = 0
    for r in range(args.rows):
        for c in range(args.cols):
            nm = names[k] if k < len(names) else []
            k += 1
            if nm and nm[0] == '-':
                continue
            ins = int(min(cw, ch) * 0.012)
            cell = sheet.crop((int(c * cw) + ins, int(top + r * ch) + ins, int((c + 1) * cw) - ins, int(top + (r + 1) * ch) - ins))
            cell = trim_caption(cell)
            cell = cell.resize((1280, round(cell.height * 1280 / cell.width)), Image.LANCZOS).filter(ImageFilter.UnsharpMask(2.2, 70, 3))
            sid = slug(nm[0]) if nm and nm[0] else 'scene-%d' % k
            cell.save(os.path.join(ROOT, 'assets', 'scenes', sid + '.jpg'), 'JPEG', quality=86, optimize=True, progressive=True)
            entries.append(dict(id=sid, name=nm[1] if len(nm) > 1 and nm[1] else sid.replace('-', ' ').title(),
                                kw=[x.strip().lower() for x in (nm[2] if len(nm) > 2 else sid).split(',') if x.strip()],
                                group=nm[3] if len(nm) > 3 and nm[3] else 'Nature', emoji=nm[4] if len(nm) > 4 and nm[4] else '🖼️',
                                ground='#4a4a4a', gtype='grass', time='day', tint=None, amb=nm[5] if len(nm) > 5 and nm[5] else 'roomtone'))
            print('  %-20s %s' % (sid, entries[-1]['name']))
    append_entries('SCENE_PACK', entries)
    print('added %d scenes to js/packs.js' % len(entries))


def trim_caption(cell):
    """Cut a flat caption strip (text on a plain band) off the bottom of a cell."""
    a = np.asarray(cell).astype(int)
    h = a.shape[0]
    flat = (np.abs(np.diff(a, axis=1)).sum(-1) < 12).mean(1)
    y = h - 1
    while y > h * 0.75 and flat[y] > 0.7:
        y -= 1
    return cell.crop((0, 0, cell.width, y + 1)) if h - y > h * 0.05 else cell


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('kind', choices=['characters', 'scenes'])
    ap.add_argument('sheet')
    ap.add_argument('--names')
    ap.add_argument('--group', default='My Cast')
    ap.add_argument('--model', default='isnet-anime', help='rembg model (isnet-anime, isnet-general-use, u2net) or "" for flood fill')
    ap.add_argument('--rows', type=int, default=5)
    ap.add_argument('--cols', type=int, default=8)
    ap.add_argument('--top', type=int, default=0, help='pixels of header to skip (landscape sheets)')
    a = ap.parse_args()
    (do_characters if a.kind == 'characters' else do_scenes)(a)
