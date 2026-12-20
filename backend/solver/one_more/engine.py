"""ONE MORE: discrete no-fit masks, bottom-left decoder and repeated-piece blocks.

All placements are rigid quarter turns of the original input. The raster search
is conservative; exported solutions still undergo independent exact validation.
"""
import argparse
import json
import math
import random
import time
from collections import Counter, defaultdict
from dataclasses import dataclass
from pathlib import Path

import cv2
import numpy as np
from shapely.geometry import Polygon, box
from shapely.affinity import translate
from shapely.strtree import STRtree

cv2.setNumThreads(1)


@dataclass
class Variant:
    kind: str
    parts: list
    width: float
    height: float
    area: float
    mask: np.ndarray


def rotate(points, turn):
    x, y = points.T
    return (points.copy(), np.column_stack((-y, x)), -points,
            np.column_stack((y, -x)))[turn % 4]


def build_variant(kind, parts, step, clearance):
    all_points = np.concatenate([p for _, p in parts])
    low, high = all_points.min(axis=0), all_points.max(axis=0)
    parts = [(name, p - low) for name, p in parts]
    width, height = high - low
    pad = math.ceil(clearance / step) + 3
    mask = np.zeros((math.ceil(height / step) + 2 * pad + 1,
                     math.ceil(width / step) + 2 * pad + 1), dtype=np.uint8)
    area = 0.0
    for _, p in parts:
        poly = Polygon(p)
        area += poly.area
        expanded = poly.buffer(clearance, quad_segs=8)
        coords = np.asarray(expanded.exterior.coords)
        raster = np.rint((coords / step + pad) * 256).astype(np.int32)
        cv2.fillPoly(mask, [raster], 1, shift=8)
    return Variant(kind, parts, width, height, area, mask)


def add_parallel_guards(mask, a, b, step, ox, oy):
    """Conservative endpoint-box guard for the published checker's parallel edges."""
    for _, pa in a.parts:
        aa = np.roll(pa, -1, axis=0)
        va = aa - pa
        for _, pb in b.parts:
            bb = np.roll(pb, -1, axis=0)
            vb = bb - pb
            det = va[:, 0, None] * vb[None, :, 1] - va[:, 1, None] * vb[None, :, 0]
            for i, j in zip(*np.where(np.abs(det) < 1e-8)):
                al, ah = np.minimum(pa[i], aa[i]), np.maximum(pa[i], aa[i])
                bl, bh = np.minimum(pb[j], bb[j]), np.maximum(pb[j], bb[j])
                for lo, hi in ((pa[i]-bh, pa[i]-bl), (aa[i]-bh, aa[i]-bl),
                               (al-pb[j], ah-pb[j]), (al-bb[j], ah-bb[j])):
                    x, y = np.ceil((lo - 1e-8) / step).astype(int) + [ox, oy]
                    X, Y = np.floor((hi + 1e-8) / step).astype(int) + [ox, oy]
                    left, right = max(0,x), min(mask.shape[1],X+1)
                    bottom, top = max(0,y), min(mask.shape[0],Y+1)
                    if left < right and bottom < top:
                        mask[bottom:top,left:right] = True


def no_fit(a, b, step, guard, weighted=False):
    """Correlation gives forbidden offsets of the two conservative masks."""
    h, w = b.mask.shape
    padded = np.pad(a.mask, ((h-1, h-1), (w-1, w-1)))
    correlation = cv2.matchTemplate(padded, b.mask, cv2.TM_CCORR)
    result = correlation > 0.5
    if guard:
        add_parallel_guards(result, a, b, step, w-1, h-1)
    if weighted:
        # The binary guard is also a physical placement exclusion in the search.
        penalty = np.maximum(np.rint(correlation).astype(np.int32),result)
        return np.ascontiguousarray(penalty.T), w-1,h-1
    return np.ascontiguousarray(result.T), w-1, h-1


def pair_variants(name, singles, step, clearance, guard):
    """Choose compact pairs of identical pieces, including complementary 180° turns."""
    a = singles[0]
    candidates = []
    for b in singles:
        forbidden, ox, oy = no_fit(a, b, step, guard)
        x, y = np.where(~forbidden)
        dx, dy = (x-ox)*step, (y-oy)*step
        bw = np.maximum(a.width, dx+b.width) - np.minimum(0, dx)
        bh = np.maximum(a.height, dy+b.height) - np.minimum(0, dy)
        score = bw*bh
        # Tight envelope first, then avoid disproportionately long blocks.
        ap = Polygon(a.parts[0][1])
        bp = Polygon(b.parts[0][1])
        for k in np.lexsort((np.maximum(bw, bh), score)):
            if ap.distance(translate(bp,float(dx[k]),float(dy[k]))) >= 1.001:
                candidates.append((float(score[k]), b, float(dx[k]), float(dy[k])))
                break
    _, b, dx, dy = min(candidates, key=lambda c: c[0])
    parts = a.parts + [(pid, p + [dx, dy]) for pid, p in b.parts]
    return [build_variant(name, [(pid, rotate(p, k)) for pid, p in parts], step, clearance)
            for k in range(4)]


class Decoder:
    def __init__(self, variants, stock, step, guard, deadline, exact=False, weighted=False):
        self.variants = variants
        self.step = step
        self.L, self.W = stock
        self.exact = exact
        self.polygons = [[Polygon(p) for _, p in v.parts] for v in variants]
        self.by_kind = defaultdict(list)
        for i, variant in enumerate(variants):
            self.by_kind[variant.kind].append(i)
        self.limits = [(math.floor((self.L-v.width)/step)+1,
                        math.floor((self.W-v.height)/step)+1) for v in variants]
        self.nfps = {}
        self.penalties = {}
        for i, a in enumerate(variants):
            for j in range(i, len(variants)):
                if time.perf_counter() >= deadline:
                    raise TimeoutError('precomputation budget exhausted')
                b = variants[j]
                mask, ox, oy = no_fit(a, b, step, guard, weighted)
                if weighted:
                    self.penalties[i,j]=(mask,ox,oy)
                    if j!=i:
                        self.penalties[j,i]=(mask[::-1,::-1],mask.shape[0]-1-ox,mask.shape[1]-1-oy)
                    mask=mask>0
                self.nfps[i, j] = mask, ox, oy
                if j != i:
                    self.nfps[j, i] = mask[::-1, ::-1], mask.shape[0]-1-ox, mask.shape[1]-1-oy

    def decode(self, order, mode, rng, deadline):
        blocked = [np.zeros((max(0, w), max(0, h)), np.bool_) for w,h in self.limits]
        placements = []
        remaining = Counter(order)
        active = {i for kind in remaining for i in self.by_kind[kind]}
        used = 0.0
        placed_geom = []

        def legal(vi, x, y):
            if not self.exact:
                return True, []
            v = self.variants[vi]
            X, Y = x*self.step, y*self.step
            near = [p for a,b,c,d,p in placed_geom
                    if c+1.001 >= X and d+1.001 >= Y and a <= X+v.width+1.001 and b <= Y+v.height+1.001]
            shapes = [translate(p, X, Y) for p in self.polygons[vi]]
            return (all(a.distance(b) >= 1.001 for a in shapes for b in near)
                    and all(a.distance(b) >= 1.001 for i,a in enumerate(shapes) for b in shapes[i+1:])), shapes

        for index, kind in enumerate(order):
            if index % 8 == 0 and time.perf_counter() >= deadline:
                break
            options = []
            for vi in self.by_kind[kind]:
                v, grid = self.variants[vi], blocked[vi]
                if not grid.size:
                    continue
                # A blank vertical strip to the right is always available if it fits.
                xmax = min(grid.shape[0], math.ceil(used/self.step)+8)
                open_x = np.flatnonzero(np.any(~grid[:xmax], axis=1))
                if not len(open_x):
                    continue
                x = int(open_x[0])
                for xx in open_x[:1 if mode < 3 else 8]:
                    xx = int(xx)
                    ys = np.flatnonzero(~grid[xx])
                    if mode < 6:
                        candidates = [int(ys[0] if mode % 3 == 0 else ys[-1] if mode % 3 == 1 else
                                          (ys[0] if index % 2 == 0 else ys[-1]))]
                    else:
                        breaks = np.flatnonzero(np.diff(ys)>1)
                        candidates = np.unique(np.r_[ys[0],ys[breaks],ys[breaks+1],ys[-1]]).tolist()
                    for y in candidates:
                        right = xx*self.step+v.width
                        if mode < 3:
                            score = (right, xx, y if mode % 3 == 0 else -y)
                        elif mode < 6:
                            score = (max(used, right), xx, y if mode % 3 == 0 else -y)
                        else:
                            radius = 3
                            neighborhood = grid[max(0,xx-radius):xx+radius+1,max(0,y-radius):y+radius+1]
                            contact = int(np.count_nonzero(neighborhood)) + (radius+1 if y in (0,grid.shape[1]-1) else 0)
                            score = (max(used,right)+.12*xx*self.step-1.5*contact, xx, y)
                        options.append((score, vi, xx, int(y)))
            if not options:
                remaining[kind] -= 1
                if remaining[kind] == 0:
                    active.difference_update(self.by_kind[kind])
                continue
            selected = None
            for _, vi, x, y in sorted(options):
                valid, shapes = legal(vi,x,y)
                if valid:
                    selected = vi,x,y,shapes
                    break
            if selected is None:
                # Fall back to the first physically safe grid point near an NFP contact.
                for vi in self.by_kind[kind]:
                    grid=blocked[vi]
                    if not grid.size:
                        continue
                    xmax=min(grid.shape[0],math.ceil(used/self.step)+12)
                    xs=np.flatnonzero(np.any(~grid[:xmax],axis=1))
                    for xx in xs[:16]:
                        for yy in np.flatnonzero(~grid[xx])[:32]:
                            valid, shapes=legal(vi,int(xx),int(yy))
                            if valid:
                                selected=vi,int(xx),int(yy),shapes
                                break
                        if selected:
                            break
                    if selected:
                        break
            if selected is None:
                remaining[kind] -= 1
                if remaining[kind] == 0:
                    active.difference_update(self.by_kind[kind])
                continue
            vi,x,y,shapes=selected
            v = self.variants[vi]
            placements.append((vi, x, y))
            if self.exact:
                placed_geom.extend((*shape.bounds,shape) for shape in shapes)
            used = max(used, x*self.step+v.width)
            remaining[kind] -= 1
            if remaining[kind] == 0:
                active.difference_update(self.by_kind[kind])
            for j in active:
                mask, ox, oy = self.nfps[vi, j]
                grid = blocked[j]
                x0, y0 = x-ox, y-oy
                X, Y = min(grid.shape[0], x0+mask.shape[0]), min(grid.shape[1], y0+mask.shape[1])
                a, b = max(0, x0), max(0, y0)
                if X > a and Y > b:
                    grid[a:X, b:Y] |= mask[a-x0:X-x0, b-y0:Y-y0]
        return placements, used

    def export(self, layout, quantities, width):
        pieces = []
        for vi, x, y in layout:
            for pid, p in self.variants[vi].parts:
                shape = p + [x*self.step, y*self.step]
                pieces.append((pid, shape, float(shape[:,0].min()), float(shape[:,0].max())))
        if not pieces:
            return 0, []
        lefts=sorted({0., *(r[2] for r in pieces), *(max(0.,r[3]-width) for r in pieces)})
        n, left, keep = 0, 0., []
        for lo in lefts:
            subset=[r for r in pieces if r[2]>=lo-1e-8 and r[3]<=lo+width+1e-8]
            counts=Counter(r[0] for r in subset)
            score=min(counts[p]//q for p,q in quantities.items())
            if score>n:
                n,left,keep=score,lo,subset
        groups=defaultdict(list)
        for pid,p,_,_ in keep:
            groups[pid].append(p-[left,0])
        rows = []
        for pid, q in quantities.items():
            for k, p in enumerate(groups[pid][:n*q]):
                rows.append({'set_id': k//q+1, 'piece_id': pid,
                             'vertices': np.round(p, 9).tolist()})
        return n, rows


def exact_validate(data, rows):
    originals = {p['id']: np.asarray(p['vertices']) for p in data['pieces']}
    quantities = {p['id']: p['quantity'] for p in data['pieces']}
    counts, polygons = defaultdict(Counter), []
    for row in rows:
        pid = row['piece_id']
        p, original = np.asarray(row['vertices']), originals[pid]
        assert p.shape == original.shape
        assert any(np.max(np.abs(p-p[0]-(rotate(original, k)-rotate(original, k)[0]))) < 1e-6
                   for k in range(4))
        poly = Polygon(p)
        assert poly.is_valid
        x,y,X,Y = poly.bounds
        assert x >= -1e-6 and y >= -1e-6 and X <= data['L']+1e-6 and Y <= data['W']+1e-6
        polygons.append(poly)
        counts[row['set_id']][pid] += 1
    assert all(c == quantities for c in counts.values())
    tree = STRtree(polygons)
    minimum = math.inf
    for i, a in enumerate(polygons):
        x,y,X,Y = a.bounds
        for j in tree.query(box(x-3,y-3,X+3,Y+3)):
            if j > i:
                distance = a.distance(polygons[j])
                assert distance >= 1-1e-6, (i, j, distance)
                minimum = min(minimum, distance)
    return len(counts), minimum


def solve(input_path, out, budget, step, seed, pair, guard, tight):
    start = time.perf_counter()
    deadline = start + budget
    data = json.loads(input_path.read_text(encoding='utf8'))
    L,W = data['L'],data['W']
    qty = {p['id']: p['quantity'] for p in data['pieces']}
    area = {p['id']: Polygon(p['vertices']).area for p in data['pieces']}
    kit_area = sum(qty[p]*area[p] for p in qty)
    target = math.ceil(.90*L*W/kit_area)
    cap = min(400//sum(qty.values()), int(L*W/kit_area))
    if target > cap:
        target = cap
    clearance = .65 if tight else .5005 + step*math.sqrt(2)/2
    singles = {p['id']: [build_variant(p['id'], [(p['id'], rotate(np.asarray(p['vertices']), k))],
                                      step, clearance) for k in range(4)] for p in data['pieces']}
    pair_kinds = {}
    if pair:
        max_area = max(area.values())
        for pid, vs in singles.items():
            if area[pid] >= max_area*.25:
                name = pid+'-pair'
                pair_kinds[pid] = pair_variants(name, vs, step, clearance, guard)
    variants = [v for pid, vs in singles.items() for v in vs]
    variants.extend(v for vs in pair_kinds.values() for v in vs)
    decoder = Decoder(variants, (L*1.35,W), step, guard, deadline-2, exact=tight)
    print(json.dumps({'stage':'precomputed','seconds':time.perf_counter()-start,'variants':len(variants),
                      'target_sets':target,'target_pct':100*target*kit_area/(L*W)}), flush=True)
    rng = random.Random(seed)
    best_n, best_rows, best_width, attempts = 0, [], math.inf, 0
    best_meta = {}
    elite = {}
    previous_width = L*1.15
    while time.perf_counter() < deadline-3:
        if attempts % 3 == 0:
            count = target
        elif attempts % 3 == 1:
            count = min(cap,max(best_n+1,math.floor(target*L/previous_width)))
        else:
            count = max(1,min(cap,best_n+1))
        order = []
        use_pairs = bool(pair_kinds) and attempts % 4 != 3
        for pid, q in qty.items():
            amount = count*q
            if use_pairs and pid in pair_kinds:
                order.extend([pid+'-pair']*(amount//2))
                amount %= 2
            order.extend([pid]*amount)
        kind_area = {k: decoder.variants[v[0]].area for k,v in decoder.by_kind.items()}
        kind_bbox = {k: decoder.variants[v[0]].width*decoder.variants[v[0]].height for k,v in decoder.by_kind.items()}
        kind_long = {k: max(decoder.variants[v[0]].width,decoder.variants[v[0]].height) for k,v in decoder.by_kind.items()}
        metric = (kind_area, kind_bbox, kind_long)[(attempts//3)%3]
        key=(count,use_pairs)
        if key in elite and attempts%4!=0:
            order=elite[key][1].copy()
            for _ in range(rng.randint(2,max(2,len(order)//12))):
                i,j=rng.sample(range(len(order)),2)
                order[i],order[j]=order[j],order[i]
        elif attempts < 9:
            order.sort(key=lambda k: (-metric[k],k))
        else:
            noise = rng.uniform(.08,.65)
            order.sort(key=lambda k: -math.log(metric[k])+rng.uniform(-noise,noise))
        layout, used = decoder.decode(order, attempts%7, rng, deadline-3)
        if len(layout)==len(order):
            if key not in elite or used<elite[key][0]:
                elite[key]=(used,order.copy())
            if count==target:
                previous_width=used
        n, rows = decoder.export(layout, qty, L)
        attempts += 1
        if n > best_n or n == best_n and n > 0 and used < best_width:
            try:
                verified, gap = exact_validate(data, rows)
            except AssertionError as e:
                print(json.dumps({'stage':'rejected','sets':n,'error':str(e)}),flush=True)
                continue
            assert verified == n
            best_n, best_rows, best_width = n, rows, used
            best_meta = {'sets': n, 'pieces':len(rows),'util_pct':100*n*kit_area/(L*W),
                         'min_gap_mm':gap,'best_at_s':time.perf_counter()-start,'attempt':attempts,
                         'pair':use_pairs,'mode':(attempts-1)%7,'width':used}
            out.mkdir(parents=True,exist_ok=True)
            (out/'placements.json').write_text(json.dumps({'placements':rows},separators=(',',':')),encoding='utf8')
            print(json.dumps({'stage':'best',**best_meta}),flush=True)
            if n >= target and 100*n*kit_area/(L*W)>=90:
                break
    if best_rows:
        exact_validate(data,best_rows)
    result = {'input':input_path.name,'seed':seed,'step_mm':step,'clearance_mm':clearance,
              'guard':guard,'target_sets':target,'attempts':attempts,'elapsed_s':time.perf_counter()-start,
              **best_meta}
    out.mkdir(parents=True,exist_ok=True)
    (out/'stats.json').write_text(json.dumps(result,indent=2),encoding='utf8')
    print(json.dumps({'stage':'done',**result}),flush=True)
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('input',type=Path)
    parser.add_argument('--out',type=Path,required=True)
    parser.add_argument('--budget',type=float,default=115)
    parser.add_argument('--step',type=float,default=2.0)
    parser.add_argument('--seed',type=int,default=42)
    parser.add_argument('--pair',action='store_true')
    parser.add_argument('--guard',action='store_true')
    parser.add_argument('--tight',action='store_true')
    args=parser.parse_args()
    solve(args.input,args.out,args.budget,args.step,args.seed,args.pair,args.guard,args.tight)
