"""Browser geometry test for the actual generated CSS, with simulated PDF.js pages."""
from pathlib import Path
from subprocess import check_output
from playwright.sync_api import sync_playwright
import json
root=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'],headless=True)
    page=browser.new_page(viewport={'width':900,'height':700})
    for scale in [1,1.5,2]:
        for gap in [0,8,32]:
            for skip in [True,False]:
                cfg=dict(enabled=True,top=10,bottom=15,left=10,right=20,gap=gap,skipFirst=skip)
                css=check_output(['node','-e','console.log(require("./core.js").css('+json.dumps(cfg)+',true))'],cwd=root,text=True)
                page.set_content(f'<style>body{{margin:0}}#viewerContainer{{width:900px;height:700px;overflow:auto}}.page{{position:relative;width:{600*scale}px;height:{800*scale}px;border:9px solid transparent;--total-scale-factor:{scale};background:white;--ps-t:calc(80px * var(--total-scale-factor));--ps-b:calc(120px * var(--total-scale-factor));--ps-l:calc(60px * var(--total-scale-factor));--ps-r:calc(120px * var(--total-scale-factor))}}{css}</style><div id="viewerContainer"><div id="viewer">'+''.join(f'<div class="page" data-page-number="{i}"><span style="position:absolute;top:200px;left:150px">text</span></div>' for i in range(1,4))+'</div></div>')
                rects=page.locator('.page').evaluate_all('(els)=>els.map(e=>{const r=e.getBoundingClientRect();const s=e.querySelector("span").getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,dx:s.x-r.x,dy:s.y-r.y}})')
                visible=[]
                for i,r in enumerate(rects):
                    assert abs(r['w']-600*scale)<.1 and abs(r['h']-800*scale)<.1
                    assert r['dx']==150 and r['dy']==200
                    t,b,l,rr=(0,0,0,0) if i==0 and skip else (80*scale,120*scale,60*scale,120*scale)
                    visible.append((r['x']+l,r['y']+t,r['x']+r['w']-rr,r['y']+r['h']-b))
                for i in range(1,3):
                    assert abs(visible[i][1]-visible[i-1][3]-gap)<.1,(scale,gap,skip,visible)
                for l,t,r,b in visible:
                    if r-l<=900: assert abs((l+r)/2-450)<.1,(scale,gap,skip,visible)
    browser.close()
print('PASS: 18 browser layout combinations, exact page gap, centered asymmetric crop, unchanged layer offsets.')
