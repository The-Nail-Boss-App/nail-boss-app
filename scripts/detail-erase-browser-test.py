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
    def saved_after(previous):
        page.wait_for_function('''([key, revision]) => {
          const button = document.querySelector('button[aria-label="Save Changes"]');
          return button?.disabled && JSON.parse(localStorage.getItem(key))?.revision > revision;
        }''', arg=[key, previous['revision']])
        return read()
    assert mode('Pen').is_checked()
    for view in ['Left Hand','Right Hand','Full Set','Single Nail']:
        mode(view).check()
        assert hit.count()==1
    # Returning from Right Hand / Full Set may leave Right Thumb selected.
    # Paint on the saved fixture nail so reload and neighbor checks observe the same owner.
    page.get_by_label('Active nail', exact=True).select_option('0')
    assert desk.locator('[data-testid="nail-slot"][data-active=true]').get_attribute('aria-label') == 'Select Left Thumb'
    x,y=center()
    paper=pixel(x,y)
    swipe(x,y)
    ink=pixel(x,y)
    assert ink!=paper
    initial=saved_after(json.loads(baseline))
    initial_bytes=page.evaluate("k=>localStorage[k]",key)
    assert json.loads(initial_bytes)==initial
    stroke, = brush['appended_layers'](json.loads(baseline), initial)
    assert stroke['payload']['kind'] == 'anitaset.detail-brush' and stroke['payload']['nailId'] == 'left-thumb'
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
        assert command('Save Changes').is_disabled() and read()==initial
        mode('Eraser').check()
    page.mouse.click(x,y)
    page.mouse.move(1,1)
    page.evaluate("""() => {const write=Storage.prototype.setItem;Storage.prototype.setItem=function(){
      Storage.prototype.setItem=write;throw new DOMException('Fixture quota','QuotaExceededError')}}""")
    command('Save Changes').click()
    page.get_by_role('alert').wait_for(state='visible')
    assert command('Save Changes').is_enabled()
    assert page.evaluate('k=>localStorage[k]',key)==initial_bytes
    x,y=center()
    assert marks.locator('..').get_attribute('mask') and pixel(x,y)==paper
    command('Save Changes').click()
    erased=saved_after(initial)
    x,y=center()
    assert pixel(x,y)==paper, (paper,ink,pixel(x,y))
    mask, = brush['appended_layers'](initial, erased)
    assert mask['payload']['kind'] == 'anitaset.detail-erase'
    assert mask['payload']['targets'] == [stroke['id']]
    assert mask['payload']['nailId'] == stroke['payload']['nailId']
    assert erased['metadata']['frenchTips']==json.loads(baseline)['metadata']['frenchTips']
    assert marks.locator('..').get_attribute('mask')
    # Reopen in a second tab to preserve the active tab's undo history.
    retry_bytes=page.evaluate('k=>localStorage[k]',key)
    assert json.loads(retry_bytes)==erased
    viewer=page.context.new_page()
    viewer.goto(page.url)
    brush['login'](viewer)
    viewer.get_by_role('button',name='Open Saved Design',exact=True).click()
    viewer.get_by_role('button',name=erased['metadata']['name'],exact=True).click()
    viewer.locator('[data-brush-marks] [mask] polyline').first.wait_for(state='attached')
    assert viewer.evaluate('k=>localStorage[k]',key)==retry_bytes
    viewer.close()
    page.mouse.click(x,y)
    assert command('Save Changes').is_disabled()
    command('Undo').click()
    assert marks.locator('..').get_attribute('mask') is None
    command('Redo').click()
    assert command('Save Changes').is_disabled()
    mode('Pen').check()
    x,y=center()
    pen('mousePressed',x-3,y)
    finger('touchStart',x+4,y)
    finger('touchMove',x+6,y+4)
    finger('touchEnd',x+6,y+4)
    pen('mouseMoved',x+3,y);pen('mouseReleased',x+3,y)
    assert marks.count()==2
    painted=saved_after(erased)
    later, = brush['appended_layers'](erased, painted)
    assert later['payload']['kind'] == stroke['payload']['kind']
    assert later['payload']['nailId'] == stroke['payload']['nailId']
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
        assert marks.count()==2 and command('Save Changes').is_disabled() and read()==painted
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
        assert marks.count()==2 and command('Save Changes').is_disabled()
    finger('touchStart',ox,oy);finger('touchMove',ox+8,oy+6);finger('touchEnd',ox+8,oy+6)
    assert active.get_attribute('aria-label')==first
    mode('Single Nail').check()
    # Native touch scroll on the surrounding page or its scrollable properties panel.
    panel=page.locator('#design-properties-panel')
    original_viewport = page.viewport_size
    # At desktop height the compact Properties panel can fit without any overflow.
    # Exercise native scrolling in the same mounted Brush panel at a shorter height.
    if panel.evaluate('e=>e.scrollHeight-e.clientHeight < 80'):
        page.set_viewport_size({**original_viewport, 'height': 480})
        panel.locator('summary', has_text='Design Details').click()
    assert panel.evaluate('e=>e.scrollHeight-e.clientHeight >= 65')
    panel.evaluate('e=>{e.scrollTop=0}')
    region=panel.bounding_box()
    sx,sy=round(region['x']+region['width']/2),round(region['y']+min(region['height']*.8,150))
    def scroll_offset():
        return page.evaluate("()=>window.scrollY+document.querySelector('#design-properties-panel').scrollTop")
    before=scroll_offset()
    finger('touchStart',sx,sy)
    for delta in [10,25,45,65]: finger('touchMove',sx,sy-delta)
    finger('touchEnd',sx,sy-65)
    page.wait_for_function("before=>window.scrollY+document.querySelector('#design-properties-panel').scrollTop>before",arg=before,timeout=2500)
    page.set_viewport_size(original_viewport)
    # Repeat the center contact with each actual mounted Hero clip.
    for shape in ['Almond','Coffin','Stiletto','Square','Round','Oval','Lipstick']:
        page.get_by_role('button',name='Nail Shape',exact=True).click()
        page.get_by_role('option',name=shape,exact=True).click()
        page.get_by_role('tab',name='Brush',exact=True).click()
        mode('Pen').check()
        x,y=center()
        before_shape_ink=read()
        swipe(x,y)
        mode('Eraser').check()
        x,y=center()
        page.mouse.click(x,y)
        page.wait_for_function('''([key, count]) => {
          const doc = JSON.parse(localStorage.getItem(key));
          return doc.layers.length === count + 2 && doc.layers.at(-1)?.payload.kind === 'anitaset.detail-erase';
        }''',arg=[key,len(before_shape_ink['layers'])])
        layers=saved_after(before_shape_ink)['layers']
        assert layers[-1]['payload']['kind']=='anitaset.detail-erase'
        assert layers[-2]['id'] in layers[-1]['payload']['targets']
    print(page.viewport_size,'center RGB paper/ink/erased',paper,ink,paper)
    print(page.viewport_size, 'ordered saved IDs', [l['id'] for l in painted['layers']], flush=True)

    # Measure local draft bytes and end-to-end reopening/painting; timings include login.
    for count,samples,target_count in [(16,32,4),(256,128,32)]:
        size=page.evaluate("""([key,doc,ink,erase,n,samples,k])=>{
          const layers=doc.layers.filter(l=>l.type!=='brush');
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
        }""",[key,painted,stroke,mask,count,samples,target_count])
        start=time.perf_counter()
        page.reload()
        brush['login'](page)
        assert marks.count()==count
        page.locator('[data-testid="stage-nail"]').screenshot()
        print(page.viewport_size,'strokes/erases',count,count,'points/record',samples,
              'targets/erase',target_count,'bytes',size,'reopen through capture ms',round(1000*(time.perf_counter()-start)),flush=True)


def zoom_ownership(page):
    key, initial = brush['french_fixture'](page)
    page.get_by_role('tab', name='Brush', exact=True).click()
    radio = lambda label: page.get_by_role('radio', name=label, exact=True)
    radio('Left Hand').check()
    slots = page.get_by_test_id('nail-slot')
    slots.nth(2).click()
    active = slots.nth(2)
    stage = page.locator('[aria-label="Left Hand nail stage"]')
    desk = page.get_by_test_id('nail-stage-container')
    bar = page.get_by_test_id('nail-design-studio-command-bar')
    command = lambda label: bar.get_by_role('button', name=label, exact=True)
    session = page.context.new_cdp_session(page)
    reset = page.get_by_role('button', name='Fit to View')
    zoom_in = page.get_by_role('button', name='Zoom in', exact=True)
    zoom_out = page.get_by_role('button', name='Zoom out', exact=True)
    marks = active.locator('[data-brush-marks] polyline')
    page.evaluate("""() => {
      window.ownership = {};
      document.addEventListener('pointerdown', e => {
        window.ownership = {target:e.target, id:e.pointerId, type:e.pointerType, bubbled:false};
      }, true);
      document.addEventListener('pointerdown', () => window.ownership.bubbled=true);
    }""")

    def frame():
        return stage.evaluate("""async stage => {
          await new Promise(requestAnimationFrame);
          await Promise.all(stage.getAnimations().map(a=>a.finished));
          const m=stage.querySelector('[data-active=true] svg').getScreenCTM();
          return [parseFloat(stage.style.getPropertyValue('--stage-x')),
                  parseFloat(stage.style.getPropertyValue('--stage-y')),m.a,m.b,m.c,m.d,m.e,m.f];
        }""")

    def tip():
        frame()
        box = active.locator('[data-hero-lighting-layer="full-surface-depth"]').bounding_box()
        x,y = round(box['x']+box['width']/2), round(box['y']+box['height']/2)
        assert active.evaluate('(slot,[x,y])=>slot.contains(document.elementFromPoint(x,y))',[x,y])
        return x,y

    def event(device, phase, x, y):
        if device == 'mouse':
            if phase == 'down':
                page.mouse.move(x,y)
                page.mouse.down()
            elif phase == 'move':
                page.mouse.move(x,y,steps=2)
            else:
                page.mouse.up()
        elif device == 'pen':
            session.send('Input.dispatchMouseEvent',dict(type={'down':'mousePressed','move':'mouseMoved','up':'mouseReleased'}[phase],
                x=x,y=y,pointerType='pen',button='none' if phase=='move' else 'left',buttons=0 if phase=='up' else 1))
        else:
            session.send('Input.dispatchTouchEvent',dict(type={'down':'touchStart','move':'touchMove','up':'touchEnd'}[phase],
                touchPoints=[] if phase=='up' else [dict(x=x,y=y,id=1)]))

    def owner():
        return page.evaluate("""() => {const o=window.ownership;
          return [o.type,o.target.hasPointerCapture(o.id),o.bubbled,o.target.matches('.studio-detail-brush-hit')];
        }""")

    def zoom(level):
        reset.click()
        for _ in range((level-100)//25):
            zoom_in.click()
        assert page.get_by_label('Zoom level').inner_text()==f'{level}%'
        frame()

    def art():
        return desk.locator('[data-design-layer="brush"] mask, [data-brush-marks] polyline').count()

    def pixel(x,y):
        png=base64.b64encode(page.screenshot(clip=dict(x=x,y=y,width=1,height=1))).decode()
        return page.evaluate("""async png=>{const img=new Image();img.src='data:image/png;base64,'+png;
          await img.decode();const ctx=document.createElement('canvas').getContext('2d');ctx.drawImage(img,0,0);
          return [...ctx.getImageData(0,0,1,1).data].slice(0,3)}""",png)

    # Five-nail view at 1024px needs a stroke wide enough to resolve inside a device pixel.
    width = page.get_by_role('slider',name='Brush width')
    width.press('Home')
    for _ in range(5):
        width.press('ArrowRight')
    radio('Eraser').check()
    page.get_by_role('slider',name='Eraser width').press('End')
    # Cancel a clean gesture before any committed edits or pending autosave.
    zoom(125)
    radio('Pen').check()
    x,y=tip()
    event('mouse','down',x-3,y)
    event('mouse','move',x+3,y)
    assert owner()[1]
    hit = page.locator('.studio-detail-brush-hit')
    hit.dispatch_event('pointercancel', dict(pointerId=1, pointerType='mouse'))
    event('mouse','up',x+3,y)
    assert not owner()[1] and art()==0
    assert all(command(name).is_disabled() for name in ('Undo','Redo','Save Changes'))
    assert page.evaluate('k=>localStorage[k]',key)==initial

    original = json.loads(initial)
    for level in [125,200,250]:
        zoom(level)
        endpoint_errors=[]
        for device in ['mouse','pen']:
            for tool in ['Pen','Eraser']:
                radio(tool).check()
                x,y=tip()
                before=frame()
                if tool=='Pen':
                    background=pixel(x,y)
                event(device,'down',x-3,y)
                assert owner()==[device,True,False,True], owner()
                event(device,'move',x+3,y)
                assert frame()==before and owner()[1]
                event(device,'up',x+3,y)
                assert frame()==before and not owner()[1], (level,device,tool,before,frame(),owner())
                assert marks.count()==1 and desk.locator('[data-brush-marks] polyline').count()==1
                page.mouse.move(x+20,y+12)
                color=pixel(x,y)
                if tool=='Pen':
                    ink_delta=max(abs(a-b) for a,b in zip(color,background))
                    assert ink_delta>=12, (device,level,color,background)
                    endpoints=marks.evaluate("""line=>{
                      const m=line.getScreenCTM(), points=line.points;
                      const clip=line.closest('[clip-path]').getAttribute('clip-path');
                      const path=document.getElementById(clip.slice(5,-1)).querySelector('path');
                      return [points[0],points[points.length-1]].map(p=>{
                        const q=p.matrixTransform(m);return [q.x,q.y,path.isPointInFill(p)];
                      });
                    }""")
                    assert all(p[2] for p in endpoints)
                    error=max(abs(a-b) for p,q in zip(endpoints,[[x-3,y],[x+3,y]]) for a,b in zip(p[:2],q))
                    assert error<.01,(level,device,error)
                    endpoint_errors.append(error)
                else:
                    # On a subpixel-width nail line an antialiased edge can occupy part of the pixel.
                    residual=max(abs(a-b) for a,b in zip(color,background))
                    assert residual<=5 and residual<ink_delta/4 and art()==2, (device,level,color,background,ink_delta)
                    assert marks.locator('..').get_attribute('mask')
            command('Undo').click()
            assert art()==1
            command('Undo').click()
            assert art()==0 and command('Undo').is_disabled()
        # Put erasable ink under every navigation start. Undo alone must remove it.
        radio('Pen').check()
        x,y=tip()
        event('mouse','down',x-3,y);event('mouse','move',x+3,y);event('mouse','up',x+3,y)
        seed=marks.get_attribute('points')
        deltas=[]
        for tool,device in [('Pan','mouse'),('Pan','pen'),('Pen','touch'),('Eraser','touch'),('Pan','touch')]:
            zoom(level)
            radio(tool).check()
            x,y=tip()
            before=frame()
            event(device,'down',x,y)
            assert owner()[:3]==[device,True,True],owner()
            event(device,'move',x+9,y+7)
            event(device,'up',x+9,y+7)
            after=frame()
            delta=[after[i]-before[i] for i in (0,1)]
            assert delta==[9,7] and not owner()[1],(level,tool,device,delta)
            assert art()==1 and marks.get_attribute('points')==seed and active.get_attribute('data-active')=='true'
            deltas.append(delta)
        command('Undo').click()
        assert art()==0 and command('Undo').is_disabled()
        for tool in ['Pen','Eraser','Pan']:
            for change in ['mode','zoom']:
                zoom(level)
                radio('Pen').check()
                x,y=tip()
                if tool=='Eraser':
                    event('mouse','down',x-3,y);event('mouse','move',x+3,y);event('mouse','up',x+3,y)
                radio(tool).check()
                count=art()
                x,y=tip()
                event('pen','down',x,y)
                event('pen','move',x+4,y)
                assert owner()[1] and owner()[2]==(tool=='Pan'), (tool,owner())
                if change=='mode':
                    radio('Pen' if tool=='Pan' else 'Pan').focus()
                    page.keyboard.press('Space')
                else:
                    (zoom_out if level==250 else zoom_in).focus()
                    page.keyboard.press('Enter')
                assert not owner()[1], (level,tool,change,owner())
                held=frame()
                event('pen','move',x+12,y+6)
                event('pen','up',x+12,y+6)
                assert frame()==held and art()==count and active.get_attribute('data-active')=='true'
                if tool=='Eraser':
                    command('Undo').click()
                assert command('Undo').is_disabled() and art()==0
        page.wait_for_function('''key => {
            const save = document.querySelector('button[aria-label="Save Changes"]');
            return save?.disabled && localStorage.getItem(key) !== null;
        }''', arg=key)
        stored = json.loads(page.evaluate('k=>localStorage[k]',key))
        assert stored['revision'] >= original['revision']
        assert stored['metadata']['updatedAt'] >= original['metadata']['updatedAt']
        assert stored == {**original, 'revision': stored['revision'],
                          'metadata': {**original['metadata'], 'updatedAt': stored['metadata']['updatedAt']}}

        reset.click()
        assert frame()[:2]==[0,0]
        print(page.viewport_size, level,'ink 4, navigation 5, interruptions 6; max endpoint error',max(endpoint_errors),'pan delta',deltas[0],flush=True)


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
            context=browser.new_context(viewport=dict(width=width,height=height),has_touch=True)
            page=context.new_page()
            context.route('**/*',lambda r:r.fulfill(json=[]) if r.request.url.startswith(origin+'/api/')
                       else r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
            page.goto(origin)
            brush['login'](page)
            zoom_ownership(page)
            page.evaluate('localStorage.clear()')
            page.reload()
            brush['login'](page)
            trace(page)
            context.close()
        browser.close()
    server.shutdown()
