"""Run with a local build path and the Detail Brush Chromium prerequisites."""
import json
import base64
import time
import os
import runpy
import sys
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

brush = runpy.run_path(str(Path(__file__).with_name('detail-brush-browser-test.py')))


def trace(page):
    key, baseline = brush['french_fixture'](page)
    page.get_by_role('tab', name='Brush', exact=True).click()
    mode = lambda name: page.get_by_role('radio', name=name, exact=True)
    bar = page.get_by_test_id('nail-design-studio-command-bar')
    command = lambda name: bar.get_by_role('button', name=name, exact=True)
    marks = page.locator('[data-brush-marks] polyline')
    hit = page.locator('.studio-detail-brush-hit')
    desk = page.get_by_test_id('nail-stage-container')
    stage = desk.locator('[aria-label$="nail stage"]')
    session = page.context.new_cdp_session(page)
    def read():
        return page.evaluate('key=>JSON.parse(localStorage[key])', key)
    def center():
        slot = page.locator('[data-testid="nail-slot"][data-active=true] svg')
        slot.scroll_into_view_if_needed()
        box = slot.locator('[data-hero-lighting-layer="full-surface-depth"]').bounding_box()
        return round(box['x']+box['width']/2), round(box['y']+box['height']/2)
    def pen(kind,x,y):
        session.send('Input.dispatchMouseEvent', dict(type=kind, x=x, y=y, pointerType='pen',
            button='left' if kind!='mouseMoved' else 'none',buttons=0 if kind=='mouseReleased' else 1))
    def finger(kind,x,y):
        session.send('Input.dispatchTouchEvent', dict(type=kind,touchPoints=[] if kind=='touchEnd' else [dict(x=x,y=y,id=1)]))
    def swipe(x,y):
        page.mouse.move(x-6,y);page.mouse.down();page.mouse.move(x+6,y,steps=4);page.mouse.up()
    def pixel(x,y):
        image=base64.b64encode(page.screenshot()).decode()
        return page.evaluate("""async ([image,x,y])=>{
          const img=new Image(); img.src='data:image/png;base64,'+image; await img.decode();
          const canvas=document.createElement('canvas'), ctx=canvas.getContext('2d');
          ctx.drawImage(img,x,y,1,1,0,0,1,1);return [...ctx.getImageData(0,0,1,1).data].slice(0,3);
        }""",[image,x,y])
    def save():
        command('Save Changes').click()
        command('Saved').wait_for()
        return read()
    assert mode('Pen').is_checked()
    for view in ['Left Hand','Right Hand','Full Set','Single Nail']:
        mode(view).check()
        assert hit.count()==1
    x,y=center()
    paper=pixel(x,y)
    swipe(x,y)
    ink=pixel(x,y)
    assert ink!=paper
    initial=save()
    assert len(initial['layers'])==1
    mode('Pen').focus()
    page.keyboard.press('ArrowRight')
    assert mode('Eraser').is_checked() and mode('Eraser').evaluate('e=>e===document.activeElement')
    x,y=center()
    for cancel in ['pointercancel','capture loss','blur','tool change']:
        page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+1,y)
        assert marks.locator('..').get_attribute('mask')
        if cancel=='capture loss': hit.evaluate('e=>e.releasePointerCapture(1)')
        elif cancel=='pointercancel': hit.dispatch_event('pointercancel',dict(pointerId=1))
        elif cancel=='blur': page.evaluate("window.dispatchEvent(new Event('blur'))")
        else: mode('Pan').focus();page.keyboard.press('Space')
        page.mouse.move(x+2,y);page.mouse.up()
        assert marks.locator('..').get_attribute('mask') is None
        assert command('Saved').is_disabled() and read()==initial
        mode('Eraser').check()
    page.mouse.click(x,y)
    page.mouse.move(1,1)
    page.evaluate("""() => {const write=Storage.prototype.setItem;Storage.prototype.setItem=function(){
      Storage.prototype.setItem=write;throw new DOMException('Fixture quota','QuotaExceededError')}}""")
    command('Save Changes').click()
    assert page.get_by_role('alert').is_visible() and command('Save Changes').is_enabled() and read()==initial
    erased=save()
    x,y=center()
    assert pixel(x,y)==paper, (paper,ink,pixel(x,y))
    assert erased['layers'][0]==initial['layers'][0]
    assert erased['layers'][1]['payload']['targets']==[initial['layers'][0]['id']]
    assert erased['metadata']['frenchTips']==json.loads(baseline)['metadata']['frenchTips']
    assert marks.locator('..').get_attribute('mask')
    page.mouse.click(x,y)
    assert command('Saved').is_disabled()
    command('Undo').click()
    assert marks.locator('..').get_attribute('mask') is None
    command('Redo').click()
    assert command('Saved').is_disabled()
    mode('Pen').check()
    x,y=center()
    pen('mousePressed',x-3,y)
    finger('touchStart',x+4,y)
    finger('touchMove',x+6,y+4)
    finger('touchEnd',x+6,y+4)
    pen('mouseMoved',x+3,y);pen('mouseReleased',x+3,y)
    assert marks.count()==2
    painted=save()
    assert painted['layers'][:2]==erased['layers']
    assert marks.nth(1).locator('..').get_attribute('mask') is None
    for name in ['Pen','Eraser','Pan']:
        mode(name).check()
        page.get_by_role('button', name='Zoom in').click()
        x,y=center()
        old=stage.get_attribute('style')
        finger('touchStart',x,y)
        pen('mousePressed',x,y);pen('mouseMoved',x+2,y);pen('mouseReleased',x+2,y)
        finger('touchMove',x+10,y+9);finger('touchEnd',x+10,y+9)
        assert stage.get_attribute('style')!=old, name
        assert marks.count()==2 and command('Saved').is_disabled() and read()==painted
        page.get_by_role('button',name='Fit to View').click()
    page.reload()
    brush['login'](page)
    assert marks.count()==2 and read()==painted
    assert marks.first.locator('..').get_attribute('mask')
    assert marks.last.locator('..').get_attribute('mask') is None
    page.get_by_role('tab',name='Brush',exact=True).click()
    mode('Left Hand').check()
    active=page.locator('[data-testid="nail-slot"][data-active=true]')
    first=active.get_attribute('aria-label')
    other=desk.get_by_test_id('nail-slot').nth(1)
    box=other.bounding_box()
    ox,oy=round(box['x']+box['width']/2),round(box['y']+box['height']/2)
    x,y=center()
    for device in ['pen','mouse']:
        if device=='pen': pen('mousePressed',x,y)
        else: page.mouse.move(x,y);page.mouse.down()
        finger('touchStart',ox,oy);finger('touchEnd',ox,oy)
        assert active.get_attribute('aria-label')==first
        if device=='pen': pen('mouseMoved',x+3,y);pen('mouseReleased',x+3,y)
        else: page.mouse.move(x+3,y);page.mouse.up()
        assert marks.count()==3
        command('Undo').click()
        assert marks.count()==2 and command('Saved').is_disabled()
    finger('touchStart',ox,oy);finger('touchMove',ox+8,oy+6);finger('touchEnd',ox+8,oy+6)
    assert active.get_attribute('aria-label')==first
    mode('Single Nail').check()
    # Native touch scroll on the surrounding page or its scrollable properties panel.
    panel=page.locator('#design-properties-panel')
    region=panel.bounding_box()
    sx,sy=round(region['x']+region['width']/2),round(region['y']+min(region['height']*.8,150))
    def scroll_offset():
        return page.evaluate("()=>window.scrollY+document.querySelector('#design-properties-panel').scrollTop")
    before=scroll_offset()
    finger('touchStart',sx,sy)
    for delta in [10,25,45,65]: finger('touchMove',sx,sy-delta)
    finger('touchEnd',sx,sy-65)
    page.wait_for_function("before=>window.scrollY+document.querySelector('#design-properties-panel').scrollTop>before",arg=before,timeout=2500)
    # Repeat the center contact with each actual mounted Hero clip.
    for shape in ['Almond','Coffin','Stiletto','Square','Round','Oval','Lipstick']:
        page.get_by_role('button',name='Nail Shape',exact=True).click()
        page.get_by_role('option',name=shape,exact=True).click()
        page.get_by_role('tab',name='Brush',exact=True).click()
        mode('Pen').check()
        x,y=center()
        swipe(x,y)
        mode('Eraser').check()
        x,y=center()
        page.mouse.click(x,y)
        layers=save()['layers']
        assert layers[-1]['payload']['kind']=='anitaset.detail-erase'
        assert layers[-2]['id'] in layers[-1]['payload']['targets']
    print(page.viewport_size,'center RGB paper/ink/erased',paper,ink,paper)
    print(page.viewport_size, 'ordered saved IDs', [l['id'] for l in painted['layers']], flush=True)

    # Measure local draft bytes and end-to-end reopening/painting; timings include login.
    for count,samples,target_count in [(16,32,4),(256,128,32)]:
        size=page.evaluate("""([key,doc,n,samples,k])=>{
          const [ink,erase]=doc.layers, layers=[];
          for (let i=0;i<n;i++) {
            const p=structuredClone(ink);p.id='ink-'+i;
            p.payload.points=Array.from({length:samples},(_,j)=>({x:.15+.7*j/samples,y:.2+.6*i/n}));
            layers.push(p);
          }
          for (let i=0;i<n;i++) {
            const e=structuredClone(erase);e.id='mask-'+i;
            e.payload.targets=Array.from({length:k},(_,j)=>'ink-'+((i+j)%n));
            e.payload.points=Array.from({length:samples},(_,j)=>({x:.2+.6*i/n,y:.15+.7*j/samples}));
            layers.push(e);
          }
          const text=JSON.stringify({...doc,layers});localStorage.setItem(key,text);
          return new Blob([text]).size;
        }""",[key,painted,count,samples,target_count])
        start=time.perf_counter()
        page.reload()
        brush['login'](page)
        assert marks.count()==count
        page.locator('[data-testid="stage-nail"]').screenshot()
        print(page.viewport_size,'strokes/erases',count,count,'points/record',samples,
              'targets/erase',target_count,'bytes',size,'reopen through capture ms',round(1000*(time.perf_counter()-start)),flush=True)


if __name__=='__main__':
    assert os.environ['NODE_ENV']=='test' and os.environ['DATABASE_URL']==''
    path=Path(os.environ['ANITASET_TEST_DB_FILE'])
    assert path.is_absolute() and not path.exists()
    server=ThreadingHTTPServer(('127.0.0.1',0), partial(SimpleHTTPRequestHandler,directory=sys.argv[1]))
    Thread(target=server.serve_forever,daemon=True).start()
    origin=f'http://127.0.0.1:{server.server_port}'
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'))
        for width,height in [(1440,900),(1024,768)]:
            page=browser.new_page(viewport=dict(width=width,height=height),has_touch=True)
            page.route('**/*',lambda r:r.fulfill(json=[]) if r.request.url.startswith(origin+'/api/')
                       else r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
            page.goto(origin)
            brush['login'](page)
            trace(page)
            page.close()
        browser.close()
    server.shutdown()
