import sys, json, time
from playwright.sync_api import sync_playwright
url = sys.argv[1]
iwer = open(sys.argv[2] if len(sys.argv) > 2 else 'node_modules/iwer/build/iwer.min.js').read()
init = iwer + """
;(function(){ const d = new IWER.XRDevice(IWER.metaQuest3); d.installRuntime({ forceInstall: true }); window.__xrdev = d; })();
"""
errs=[]
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg = b.new_page(viewport={'width':1280,'height':720})
    pg.on('console', lambda m: errs.append(m.type+': '+m.text) if m.type=='error' else None)
    pg.on('pageerror', lambda e: errs.append('PAGEERROR '+str(e)))
    pg.add_init_script(init)
    pg.goto(url); pg.wait_for_function('window.__sim', timeout=240000)
    pg.wait_for_function("document.getElementById('vr').textContent==='Entrar a VR'", timeout=30000)
    pg.click('#vr'); pg.wait_for_function('window.__sim.renderer.xr.isPresenting', timeout=30000)
    print('1. Sesión VR iniciada:', pg.evaluate('window.__sim.renderer.xr.isPresenting'))
    time.sleep(3)
    r = pg.evaluate("""()=>{const pl=window.__sim.player; return pl.ctrl.map(c=>({hand:c.hand, model:c.model.children.length, fb: c.fb? c.fb.visible:null}));}""")
    print('2. Controles (modelo cargado):', json.dumps(r))
    # X: ocultar/mostrar tablet
    def btn(hand, name, v):
        pg.evaluate(f"window.__xrdev.controllers['{hand}'].updateButtonValue('{name}', {v})"); time.sleep(0.4)
    v0 = pg.evaluate('window.__sim.player.tabletVisible'); btn('left','x-button',1); btn('left','x-button',0); v1 = pg.evaluate('window.__sim.player.tabletVisible')
    btn('left','x-button',1); btn('left','x-button',0); v2 = pg.evaluate('window.__sim.player.tabletVisible')
    print('3. Botón X tablet:', v0, '->', v1, '->', v2)
    y0 = pg.evaluate('window.__sim.S.showNetwork'); btn('left','y-button',1); btn('left','y-button',0); print('4. Botón Y red:', y0, '->', pg.evaluate('window.__sim.S.showNetwork'))
    # teletransporte: stick derecho hacia adelante y soltar
    p0 = pg.evaluate('window.__sim.player.dolly.position.toArray()')
    pg.evaluate("window.__xrdev.controllers.right.quaternion.set(-0.38,0,0,0.92)")
    pg.evaluate("window.__xrdev.controllers.right.updateAxes('thumbstick', 0, -1)"); time.sleep(1.0)
    arc = pg.evaluate('window.__sim.player.arc.visible')
    pg.evaluate("window.__xrdev.controllers.right.updateAxes('thumbstick', 0, 0)"); time.sleep(0.8)
    p1 = pg.evaluate('window.__sim.player.dolly.position.toArray()')
    print('5. Teletransporte: arco visible', arc, 'posición', [round(x,2) for x in p0], '->', [round(x,2) for x in p1])
    # láser sobre el tablet: apuntar el control derecho al centro de la pestaña "Recorrido"
    pg.evaluate("window.__xrdev.controllers.right.position.set(0.12, 1.5, 0.05)"); time.sleep(0.5)
    pg.evaluate("""()=>{const s=window.__sim, d=window.__xrdev, pl=s.player, V=s.camera.position.constructor, Q=s.camera.quaternion.constructor;
      const T=s.hud.tablet.mesh; T.updateMatrixWorld(true); const t=T.localToWorld(new V(0, 0.36*680/1024*0.5 - 0.36*680/1024*(108/680), 0));
      const R=pl.right; R.c.updateMatrixWorld(true); const o=R.c.getWorldPosition(new V());
      const dl=pl.dolly; dl.updateMatrixWorld(true); const v=t.clone().sub(o).normalize().applyQuaternion(dl.getWorldQuaternion(new Q()).invert());
      const q=new Q().setFromUnitVectors(new V(0,0,-1), v); d.controllers.right.quaternion.set(q.x,q.y,q.z,q.w);}""")
    time.sleep(0.8)
    hov = pg.evaluate('window.__sim.hud.hover')
    print('dbg', pg.evaluate("""()=>{const s=window.__sim,pl=s.player,T=s.hud.tablet.mesh; pl.rayFrom(pl.right.c); const h=pl.ray.intersectObject(T,false)[0]; const n=new (s.camera.position.constructor)(0,0,1).transformDirection(T.matrixWorld);
     return {hit: h?Object.keys(h).join(","):null, uv: h&&h.uv?h.uv.toArray():null, dir: pl.ray.ray.direction.toArray().map(x=>+x.toFixed(2)), normal: n.toArray().map(x=>+x.toFixed(2)), vis: T.visible, parent: T.parent&&T.parent.type, tp: T.getWorldPosition(new (s.camera.position.constructor)()).toArray().map(x=>+x.toFixed(2)), o: pl.ray.ray.origin.toArray().map(x=>+x.toFixed(2))};}"""))
    btn('right','trigger',1); btn('right','trigger',0)
    print('6. Láser sobre tablet: hover =', hov, '· pestaña tras gatillo =', pg.evaluate('window.__sim.S.ui.tab'))
    pg.screenshot(path='xr_test.png')
    b.close()
print('errores:', errs[:10])
