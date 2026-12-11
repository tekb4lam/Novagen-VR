import sys, json
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg = b.new_page(); pg.goto(sys.argv[1] + '?dbgprims'); pg.wait_for_function('window.__sim', timeout=240000)
    prims = pg.evaluate("globalThis.__prims.map(p=>[p.b.min.x,p.b.min.y,p.b.min.z,p.b.max.x,p.b.max.y,p.b.max.z,p.mat])")
    people = pg.evaluate("(()=>{const o=[]; window.__sim.scene.traverse(x=>{ if(x.isSkinnedMesh){ const r=x.parent.parent||x.parent; const w=new (x.position.constructor)(); r.getWorldPosition(w); o.push([w.x,w.y,w.z]); }}); return o;})()")
    b.close()
STRUCT = {'muro', 'fachada'}
struct = [q for q in prims if q[6] in STRUCT]
other = [q for q in prims if q[6] not in STRUCT and q[6] not in ('plafon', 'marco', 'vidrio') and (q[4]-q[1]) > 0.03]
def ov(a, c, e=0.02): return all(min(a[i+3], c[i+3]) - max(a[i], c[i]) > e for i in range(3))
hits = []
TUBE = '__tube__'
for a in other:
    for c in struct:
        if ov(a, c): hits.append((a, c)); break
print('primitivas', len(prims), 'estructura', len(struct), 'objetos', len(other))
print('objetos que atraviesan muros:', len(hits))
for a, c in hits[:40]: print('  obj', [round(v, 2) for v in a[:6]], a[6], '| muro', [round(v, 2) for v in c[:6]])
# personas dentro de muros
bad = [pp for pp in people if any(c[0]-0.15 < pp[0] < c[3]+0.15 and c[2]-0.15 < pp[2] < c[5]+0.15 and c[1] < 1.0 for c in struct)]
print('personas dentro de muros:', len(bad), [[round(v,2) for v in x] for x in bad[:10]])
