"""Run with a local client build path, Playwright and optional CHROMIUM_BIN."""
import base64
import os
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


def login(page):
    page.get_by_test_id('input-tech-name').fill('Detail Brush Fixture')
    page.get_by_test_id('button-login').click()


def french_fixture(page):
    tab = page.get_by_role('tab', name='French Tip', exact=True)
    tab.click()
    page.get_by_role('button', name='+ Add French Tip', exact=True).click()
    page.get_by_test_id('nail-design-studio-command-bar').get_by_role('button', name='Save Changes').click()
    key = 'anitaset.hero-design.v1:nail-desk-hero'
    page.wait_for_function('k => JSON.parse(localStorage.getItem(k))?.metadata.frenchTips[0]', arg=key)
    saved = page.evaluate('k => localStorage.getItem(k)', key)
    page.reload()
    login(page)
    tab.click()
    assert page.locator('[data-design-layer="french-tip"]').count() >= 1
    assert page.get_by_label('French Tip height').input_value() == '32'
    return key, saved


def trace(page, viewport):
    page.set_viewport_size(viewport)
    key, saved = french_fixture(page)
    page.get_by_role('tab', name='Brush', exact=True).click()
    page.get_by_label('Brush color HEX').fill('#00FF00')
    width = page.get_by_role('slider', name='Brush width')
    width.focus()
    width.press('End')
    page.get_by_role('radio', name='Right Hand', exact=True).check()
    slot = page.get_by_test_id('nail-slot').nth(2)
    slot.click()
    assert slot.get_attribute('data-active') == 'true'
    page.get_by_role('button', name='Zoom in').click()
    desk = page.get_by_test_id('nail-stage-container')
    desk.scroll_into_view_if_needed()
    stage = desk.locator('[aria-label$="nail stage"]')
    rect = desk.bounding_box()
    x, y = rect['x'] + 14, rect['y'] + 14
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x + 11, y + 8)
    page.mouse.up()
    assert stage.evaluate("s=>s.style.getPropertyValue('--stage-x')") == '11px'
    hit = slot.locator('.studio-detail-brush-hit')
    hit.scroll_into_view_if_needed()
    hit.evaluate("async e=>{await Promise.all(e.getAnimations({subtree:true}).map(a=>a.finished));}")
    # Use screen coordinates for physical input, then independently project the
    # rendered polyline back into screen space to check the committed geometry.
    box = hit.bounding_box()
    x, y = round(box['x'] + box['width']/2), round(box['y'] + box['height']/2)
    end = round(box['x']+box['width']+12)
    marks = slot.locator('[data-brush-marks] polyline')
    page.mouse.move(x,y)
    page.mouse.down()
    page.mouse.move(end,y,steps=5)
    page.mouse.move(x+2,y+4,steps=3)
    page.mouse.move(end,y+6,steps=4)
    assert marks.count() == 0 and slot.locator('[data-brush-preview]').count() == 1
    page.mouse.up()
    assert marks.count() == 1 and slot.locator('[data-brush-preview]').count() == 0
    mark = marks.first
    assert mark.get_attribute('stroke') == '#00FF00'
    measured = mark.evaluate("""e=>{
      const m=e.getScreenCTM(), p=e.points;
      const first=p[0].matrixTransform(m), last=p[p.length-1].matrixTransform(m);
      const clip=e.closest('[clip-path]').getAttribute('clip-path');
      const path=document.getElementById(clip.slice(5,-1)).querySelector('path');
      return [first.x,first.y,last.x,last.y,path.isPointInFill(p[0]),path.isPointInFill(p[p.length-1]),
        +e.getAttribute('stroke-width'),clip];
    }""")
    error = max(abs(a-b) for a,b in zip(measured[:4],[x,y,end,y+6]))
    assert error < 1 and measured[4:6] == [True,False] and measured[6] > 0
    assert page.locator('[data-brush-marks] polyline').count() == 1
    screenshot = base64.b64encode(page.screenshot()).decode()
    colors = page.evaluate("""async ([png,x,y,end])=>{
      const image = new Image();
      image.src='data:image/png;base64,'+png;
      await image.decode();
      const canvas=document.createElement('canvas');
      canvas.width=image.width; canvas.height=image.height;
      const ctx=canvas.getContext('2d'); ctx.drawImage(image,0,0);
      return [[x+2,y],[end,y+6]].map(([a,b])=>Array.from(ctx.getImageData(a,b,1,1).data).slice(0,3));
    }""",[screenshot,x,y,end])
    assert colors[0] == [0,255,0] and colors[1] != colors[0], colors
    for kind in ['pointercancel','lostpointercapture']:
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(x+2,y+2)
        assert slot.locator('[data-brush-preview]').count() == 1
        hit.evaluate("""(e,kind)=>{
          if(kind==='pointercancel') e.dispatchEvent(new PointerEvent(kind,{pointerId:1,bubbles:true}));
          else e.releasePointerCapture(1);
        }""",kind)
        page.mouse.move(x+4,y+4)
        page.mouse.up()
        assert marks.count() == 1 and slot.locator('[data-brush-preview]').count() == 0
    page.get_by_role('button',name='Fit to View').click()
    page.get_by_test_id('nail-slot').nth(1).click()
    assert slot.get_attribute('data-active') == 'false' and marks.count() == 1
    page.get_by_role('tab',name='Polish',exact=True).click()
    assert page.locator('.studio-detail-brush-hit').count() == 0
    assert page.evaluate('k=>localStorage.getItem(k)',key) == saved
    page.reload()
    login(page)
    assert page.locator('[data-brush-marks] polyline').count() == 0
    assert page.locator('[data-design-layer="french-tip"]').count() >= 1
    print(viewport, 'endpoint error px',round(error,4),'stroke SVG width',measured[6],'clip',measured[7],'interior/exterior RGB',colors)


if __name__ == '__main__':
    assert os.environ['NODE_ENV'] == 'test' and os.environ['DATABASE_URL'] == ''
    fixture = Path(os.environ['ANITASET_TEST_DB_FILE'])
    assert fixture.is_absolute() and not fixture.exists()
    handler = partial(SimpleHTTPRequestHandler, directory=sys.argv[1])
    server = ThreadingHTTPServer(('127.0.0.1',0),handler)
    Thread(target=server.serve_forever,daemon=True).start()
    origin = f'http://127.0.0.1:{server.server_port}'
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'))
        for w,h in [(1440,900),(1024,768)]:
            page = browser.new_page(viewport={'width':w,'height':h})
            page.route('**/*',lambda r:r.fulfill(json=[]) if r.request.url.startswith(origin+'/api/')
                       else r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
            page.goto(origin)
            login(page)
            trace(page,{'width':w,'height':h})
            page.close()
        browser.close()
    server.shutdown()
