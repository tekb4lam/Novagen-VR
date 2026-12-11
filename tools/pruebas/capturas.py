import sys, json, time, subprocess
from playwright.sync_api import sync_playwright
url = sys.argv[1]; out = sys.argv[2]; which = sys.argv[3] if len(sys.argv) > 3 else 'tour'
errs = []
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 1280, 'height': 720})
    pg.on('console', lambda m: errs.append(m.type + ': ' + m.text) if m.type in ('error', 'warning') else None)
    pg.on('pageerror', lambda e: errs.append('PAGEERROR: ' + str(e)))
    pg.goto(url); pg.wait_for_function('window.__sim', timeout=240000)
    pg.evaluate("document.getElementById('panel').style.display='none'; window.__sim.renderer.setAnimationLoop(null)")
    def shot(name):
        pg.evaluate("(()=>{const s=window.__sim; s.renderer.render(s.scene, s.camera);})()")
        pg.screenshot(path=f'{out}/{name}.png')
    if which == 'tour':
        n = pg.evaluate('window.__sim.LOCATIONS.length')
        for i in range(n):
            lid = pg.evaluate(f"(()=>{{const s=window.__sim,l=s.LOCATIONS[{i}]; s.actions.go(l); s.advance(0.5); return l.id;}})()")
            shot(f'{i:02d}_{lid}')
            print(lid, pg.evaluate("(()=>{const r=window.__sim.renderer.info.render; return r.calls+' calls '+r.triangles+' tris';})()"))
    else:
        sc, deff = which.split(':')
        pg.evaluate(f"(()=>{{const s=window.__sim; s.S.defenses={ 'true' if deff=='on' else 'false'}; s.S.narration=false; s.actions.start('{sc}'); }})()")
        last = -1
        for t in range(0, 48, 2):
            pg.evaluate("window.__sim.advance(2)")
            n = pg.evaluate("window.__sim.engine.log.length")
            if n != last:
                last = n
                pg.evaluate("document.getElementById('panel').style.display=''")
                shot(f'{sc}_{deff}_{t:02d}')
                pg.evaluate("document.getElementById('panel').style.display='none'")
    info = pg.evaluate("(()=>{const r=window.__sim.renderer.info.render; return {calls:r.calls, tris:r.triangles};})()")
    print(json.dumps(info))
    b.close()
print('\n'.join(errs[:30]))
