import sys,json
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg = b.new_page(viewport={'width':1280,'height':720})
    pg.goto(sys.argv[1]); pg.wait_for_function('window.__sim', timeout=240000)
    for lid in sys.argv[2].split(','):
        r = pg.evaluate("""(lid)=>{const s=window.__sim; s.renderer.setAnimationLoop(null); const l=s.LOCATIONS.find(x=>x.id===lid); s.actions.go(l); s.advance(0.5);
        const THREE_F = s.camera; s.camera.updateMatrixWorld(); 
        const cnt={}; const m=s.camera.projectionMatrix.clone().multiply(s.camera.matrixWorldInverse);
        const fr = new (s.camera.constructor.prototype.constructor === undefined ? Object : Object)();
        let vis=(o)=>{let p=o; while(p){ if(!p.visible) return false; p=p.parent;} return true;};
        s.scene.traverse(o=>{ if(!(o.isMesh||o.isSprite||o.isLine||o.isPoints)) return; if(!vis(o)) return;
          const k = o.isSkinnedMesh?'skinned':o.isInstancedMesh?'instanced':o.isSprite?'sprite':o.isLine?'line':o.isPoints?'points':(o.material&&o.material.isMeshBasicMaterial&&o.material.map)?'basicMap':(o.parent&&o.parent.parent&&o.parent.parent.isBone)?'gear':'mesh';
          cnt[k]=(cnt[k]||0)+1;});
        s.renderer.render(s.scene,s.camera); cnt.calls=s.renderer.info.render.calls; return cnt;}""", lid)
        print(lid, json.dumps(r))
    b.close()
