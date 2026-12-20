"""Adaptive ONE MORE decoder with cached no-fit contact candidates."""
import argparse
import json
import math
import random
import time
from collections import Counter
from pathlib import Path


import numpy as np
from shapely.affinity import translate
from shapely.geometry import Polygon

from .engine import Decoder, build_variant, exact_validate, pair_variants, rotate


def dynamic_decode(model, amounts, deadline, rng, penalty, side, bias, initial=()):
    grid=[np.zeros((w,h),dtype=np.bool_) for w,h in model.limits]
    remaining=Counter(amounts)
    active={v for k in remaining for v in model.by_kind[k]}
    cache={}
    layout=[]
    used=0.
    placed=[]
    max_area=max(v.area for v in model.variants)
    step=model.step
    preferences={i:rng.choice([0,1]) for i in active}

    def find(i):
        g=grid[i]
        if not g.size:
            return None
        xmax=min(g.shape[0],math.ceil(used/step)+12)
        xs=np.flatnonzero(np.any(~g[:xmax],axis=1))
        if not len(xs):
            return None
        # The first legal x-contact is enough for the stock-length objective.
        x=int(xs[0]);ys=np.flatnonzero(~g[x]);v=model.variants[i]
        choice=side if side<2 else preferences[i]
        y=int(ys[0] if choice==0 else ys[-1])
        return x,y

    def legal(i,x,y):
        v=model.variants[i]; X,Y=x*step,y*step
        shapes=[translate(p,X,Y) for p in model.polygons[i]]
        near=[p for a,b,c,d,p in placed if c+1.001>=X and d+1.001>=Y and
              a<=X+v.width+1.001 and b<=Y+v.height+1.001]
        ok=all(p.distance(q)>=1.001 for p in shapes for q in near)
        ok=ok and all(p.distance(q)>=1.001 for j,p in enumerate(shapes) for q in shapes[j+1:])
        return ok,shapes

    def update(i,x,y):
        for j in active:
            mask,ox,oy=model.nfps[i,j];g=grid[j]
            x0,y0=x-ox,y-oy
            X,Y=min(g.shape[0],x0+mask.shape[0]),min(g.shape[1],y0+mask.shape[1])
            a,b=max(0,x0),max(0,y0)
            if X>a and Y>b:
                g[a:X,b:Y]|=mask[a-x0:X-x0,b-y0:Y-y0]

    for i,x,y in initial:
        ok,shapes=legal(i,x,y)
        if not ok:
            return [],0.
        v=model.variants[i]
        layout.append((i,x,y));placed.extend((*p.bounds,p) for p in shapes)
        used=max(used,x*step+v.width)
        update(i,x,y)

    while active and time.perf_counter()<deadline:
        options=[]
        for i in sorted(active):
            cached=cache.get(i)
            if cached is None or grid[i][cached]:
                cached=find(i);cache[i]=cached
            if cached is None:
                continue
            x,y=cached;v=model.variants[i]
            right=x*step+v.width
            small_penalty=penalty*math.log(max_area/v.area)
            if bias==0:
                score=right+small_penalty
            elif bias==1:
                score=.65*right+.35*max(used,right)+small_penalty
            elif bias==2:
                score=x*step+.5*v.width+small_penalty
            else:
                score=right+small_penalty-12*math.sqrt(v.area/max_area)
            options.append((score,x,y,i))
        if not options:
            break
        _,x,y,i=min(options)
        ok,shapes=legal(i,x,y)
        if not ok:
            grid[i][x,y]=True
            cache.pop(i,None)
            continue
        v=model.variants[i]
        layout.append((i,x,y));placed.extend((*p.bounds,p) for p in shapes)
        used=max(used,x*step+v.width)
        remaining[v.kind]-=1
        if remaining[v.kind]==0:
            active.difference_update(model.by_kind[v.kind])
        update(i,x,y)
    return layout,used


def solve(input_path,out,budget,step,seed,guard,enable_pairs,on_best=None):
    start=time.perf_counter(); deadline=start+budget
    data=json.loads(input_path.read_text(encoding='utf8')); L,W=data['L'],data['W']
    quantities={p['id']:p['quantity'] for p in data['pieces']}
    areas={p['id']:Polygon(p['vertices']).area for p in data['pieces']}
    A=sum(quantities[p]*areas[p] for p in quantities)
    # The contest specification does not impose the web importer's 400-piece cap.
    cap=math.floor(L*W/A)
    target=min(cap,math.ceil(.9*L*W/A))
    singles={p['id']:[build_variant(p['id'],[(p['id'],rotate(np.asarray(p['vertices']),k))],step,.65)
                      for k in range(4)] for p in data['pieces']}
    pairs={}
    if enable_pairs:
        for p,area in areas.items():
            if area>=.25*max(areas.values()):
                pairs[p]=pair_variants(p+'-pair',singles[p],step,.65,guard)
    variants=[v for vs in singles.values() for v in vs]+[v for vs in pairs.values() for v in vs]
    model=Decoder(variants,(L*1.35,W),step,guard,deadline-3,exact=True)
    out.mkdir(parents=True,exist_ok=True)
    rng=random.Random(seed); best={}; widths={}; trials=0
    print(json.dumps({'stage':'precomputed','seconds':time.perf_counter()-start,'variants':len(variants),'target':target}),flush=True)
    while time.perf_counter()<deadline-3:
        if trials%3==0:
            n=target
        elif trials%3==1:
            n=min(target,max(best.get('sets',0)+1,math.floor(.85*target)))
        else:
            n=min(target,max(1,best.get('sets',0)+1))
        pair=enable_pairs and trials%3!=1
        amounts={}
        for pid,q in quantities.items():
            count=q*n
            if pair and pid in pairs:
                amounts[pid+'-pair']=count//2
                count%=2
            if count:
                amounts[pid]=count
        amounts={k:v for k,v in amounts.items() if v}
        penalty=[15,35,70,110,170,250,400][trials%7]
        if trials>=21:
            penalty=rng.uniform(15,450)
        layout,width=dynamic_decode(model,amounts,deadline-3,rng,penalty,(trials//7)%3,trials%4)
        if len(layout)==sum(amounts.values()):
            widths[n]=min(widths.get(n,math.inf),width)
        count,rows=model.export(layout,quantities,L)
        trials+=1
        if count<=best.get('sets',0):
            continue
        try:
            validated,gap=exact_validate(data,rows)
        except AssertionError as error:
            print(json.dumps({'stage':'rejected','reason':str(error)}),flush=True)
            continue
        assert validated==count
        best={'sets':count,'pieces':len(rows),'util_pct':100*count*A/(L*W),'min_gap_mm':gap,
              'best_at_s':time.perf_counter()-start,'attempt':trials,'penalty':penalty,'pair':pair}
        (out/'placements.json').write_text(json.dumps({'placements':rows},separators=(',',':')),encoding='utf8')
        if on_best is not None:
            on_best(rows)
        print(json.dumps({'stage':'best',**best}),flush=True)
        if best['util_pct']>=90:
            break
    stats={'input':input_path.name,'seed':seed,'step_mm':step,'guard':guard,'target_sets':target,
           'elapsed_s':time.perf_counter()-start,'constructive_trials':trials,'strip_widths':widths,**best}
    (out/'stats.json').write_text(json.dumps(stats,indent=2),encoding='utf8')
    print(json.dumps({'stage':'done',**stats}),flush=True)


if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('input',type=Path);p.add_argument('--out',type=Path,required=True)
    p.add_argument('--budget',type=float,default=115);p.add_argument('--step',type=float,default=2.)
    p.add_argument('--seed',type=int,default=42);p.add_argument('--guard',action='store_true');p.add_argument('--pair',action='store_true')
    a=p.parse_args();solve(a.input,a.out,a.budget,a.step,a.seed,a.guard,a.pair)
