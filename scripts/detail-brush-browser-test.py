"""Run with a local client build path, Playwright and optional CHROMIUM_BIN."""
import json
import base64
from math import isclose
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
    page.get_by_test_id('nail-design-studio-command-bar').get_by_role('button', name='Save Design').click()
    key = 'anitaset.hero-design.v1:nail-desk-hero'
    page.wait_for_function('k => JSON.parse(localStorage.getItem(k))?.metadata.frenchTips[0]', arg=key)
    saved = page.evaluate('k => localStorage.getItem(k)', key)
    page.reload()
    login(page)
    tab.click()
    assert page.locator('[data-design-layer="french-tip"]').count() >= 1
    assert page.get_by_label('French Tip height').input_value() == '32'
    return key, saved


def relative_vertices(mark):
    """Measure every painted vertex against this nail's visible silhouette."""
    return mark.evaluate("""async mark => {
      await new Promise(requestAnimationFrame);
      await Promise.all(mark.closest('[data-testid="nail-stage-container"]').getAnimations({subtree:true}).map(a => a.finished));
      const svg = mark.ownerSVGElement;
      const bounds = svg.querySelector('[data-hero-lighting-layer="full-surface-depth"]').getBoundingClientRect();
      const vertices = Array.from(mark.points, point => {
        const p = point.matrixTransform(mark.getScreenCTM());
        return [(p.x-bounds.left)/bounds.width, (p.y-bounds.top)/bounds.height];
      });
      return {nail:svg.getAttribute('aria-label'), height:bounds.height, vertices};
    }""")


def assert_anchored(before, after):
    assert before['nail'] == after['nail'] == 'Hero Nail 8'
    assert len(before['vertices']) == len(after['vertices'])
    drift = max(abs(x-y) for a,b in zip(before['vertices'], after['vertices'])
                for x,y in zip(a,b))
    assert drift < 0.001, drift
    return drift


def appended_layers(before, after):
    """These gestures append records. Every existing record must keep its content and position."""
    previous = before['layers']
    layers = after['layers']
    assert layers[:len(previous)] == previous
    assert len({layer['id'] for layer in layers}) == len(layers)
    return layers[len(previous):]


def trace(page, viewport):
    page.set_viewport_size(viewport)
    key, saved = french_fixture(page)
    page.get_by_role('tab', name='Brush', exact=True).click()
    # Hydrate opaque legacy and future brush layers alongside the old brush-free fixture.
    saved = page.evaluate("""k => {
      const doc = JSON.parse(localStorage[k]);
      const layer = {type:'brush', visible:true, locked:false, opacity:1, blendMode:'normal',
        transform:{x:0,y:0,scaleX:1,scaleY:1,rotation:0}};
      doc.layers.push({...layer,id:'legacy-ink',name:'Archived drawing',payload:{strokes:[{tool:'solid'}]}},
        {...layer,id:'future-ink',name:'Future ink',payload:{kind:'anitaset.detail-brush',version:99,extra:[4]}});
      doc.metadata.fixtureTag = 'preserve-me';
      return localStorage[k] = JSON.stringify(doc);
    }""",key)
    page.reload()
    login(page)
    page.get_by_role('tab',name='Brush',exact=True).click()
    bar = page.get_by_test_id('nail-design-studio-command-bar')
    target = page.locator('.studio-detail-brush-hit')
    target.scroll_into_view_if_needed()
    box = target.bounding_box()
    for kind in ['pointercancel','lostpointercapture']:
        x,y = box['x']+box['width']/2, box['y']+box['height']/2
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(x+2,y+2)
        if kind=='pointercancel':
            target.dispatch_event(kind,{'pointerId':1})
        else:
            target.evaluate('e=>e.releasePointerCapture(1)')
        page.mouse.move(x+3,y+3)
        page.mouse.up()
        assert bar.get_by_role('button',name='Save Changes',exact=True).is_disabled()
        assert bar.get_by_role('button',name='Undo',exact=True).is_disabled()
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
    assert error < 1 and measured[4:6] == [True,False]
    # HeroSurface pads each side by max(6 SVG units, 4% of nail width).
    view_width = mark.evaluate("e=>e.ownerSVGElement.viewBox.baseVal.width")
    hero_width = min(view_width - 12, view_width / 1.08)
    assert width.input_value() == '12'
    assert isclose(measured[6], hero_width * .12, rel_tol=1e-6)
    original = relative_vertices(mark)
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
    assert colors[0][1] > 220 and max(colors[0][0], colors[0][2]) < 85 and colors[1] != colors[0], colors
    assert slot.locator('[data-brush-marks] [data-brush-grain]').count() == 2
    width.press('Home')
    assert width.input_value() == '1'
    hit.scroll_into_view_if_needed()
    box = hit.bounding_box()
    x, y = round(box['x'] + box['width']/2), round(box['y'] + box['height']/2)
    for kind in ['pointercancel','lostpointercapture']:
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(x+2,y+2)
        assert slot.locator('[data-brush-preview]').count() == 1
        fine_width = float(slot.locator('[data-brush-preview] polyline').get_attribute('stroke-width'))
        assert isclose(fine_width, hero_width * .01, rel_tol=1e-6)
        assert isclose(measured[6] / fine_width, 12)
        hit.evaluate("""(e,kind)=>{
          if(kind==='pointercancel') e.dispatchEvent(new PointerEvent(kind,{pointerId:1,bubbles:true}));
          else e.releasePointerCapture(1);
        }""",kind)
        page.mouse.move(x+4,y+4)
        page.mouse.up()
        assert marks.count() == 1 and slot.locator('[data-brush-preview]').count() == 0
    page.get_by_role('button',name='Fit to View').click()
    assert page.get_by_label('Zoom level').inner_text() == '100%'
    fitted = relative_vertices(mark)
    assert isclose(fitted['height']/original['height'], .8, abs_tol=.01)
    fit_drift = assert_anchored(original, fitted)
    size_button = page.get_by_role('button', name='Nail Size', exact=True)
    size_button.click()
    size = page.get_by_role('slider', name='Nail size')
    size.press('End')
    assert size.input_value() == '300' and size.get_attribute('aria-valuetext') == '3 in'
    size_button.click()
    resized = relative_vertices(mark)
    assert abs(resized['height'] - fitted['height']) > 1
    size_drift = assert_anchored(original, resized)
    page.get_by_test_id('nail-slot').nth(1).click()
    assert slot.get_attribute('data-active') == 'false' and marks.count() == 1
    page.get_by_role('tab',name='Polish',exact=True).click()
    assert page.locator('.studio-detail-brush-hit').count() == 0
    page.get_by_label('Finish', exact=True).select_option('Matte')
    active = page.locator('[data-testid="nail-slot"][data-active="true"]')
    assert active.locator('[data-material-profile="MatteMaterial"]').count() == 1
    # A committed stroke and resize can autosave while the artist changes tools.
    page.wait_for_function('''k => document.querySelector('button[aria-label="Save Changes"]:disabled')
        && JSON.parse(localStorage[k]).layers.some(l => l.payload.kind==='anitaset.detail-brush' && l.payload.version===1)''', arg=key)
    interim = json.loads(page.evaluate('k=>localStorage[k]',key))
    intermediate_stroke, = appended_layers(json.loads(saved), interim)
    assert intermediate_stroke['payload']['color'] == '#00FF00'
    assert intermediate_stroke['payload']['nailId'] == 'right-middle'
    assert interim['metadata']['frenchTips'] == json.loads(saved)['metadata']['frenchTips']
    page.get_by_role('button', name='Apply Polish', exact=True).click()
    page.get_by_role('tab', name='Effects', exact=True).click()
    effect = page.get_by_label('Effect', exact=True)
    assert effect.get_by_role('button', name='Marble', exact=True).count() == 0
    page.get_by_role('tab', name='Brush', exact=True).click()
    bar = page.get_by_test_id('nail-design-studio-command-bar')
    def command(label):
        return bar.get_by_role('button', name=label, exact=True)
    def read():
        return json.loads(page.evaluate('k=>localStorage[k]',key))
    def draw(cross=False):
        target = page.locator('.studio-detail-brush-hit')
        target.scroll_into_view_if_needed()
        box = target.bounding_box()
        x, y = box['x']+box['width']/2, box['y']+box['height']/2
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(x+(box['width']*2 if cross else 3),y+5,steps=3)
        page.mouse.up()
    def settled_document():
        page.wait_for_function('''() => !!document.querySelector('button[aria-label="Save Changes"]:disabled')''')
        return read()

    def streaks():
        return active.locator('[data-marble-brush-streak]').evaluate_all(
            "nodes => nodes.map(n => n.querySelector('polygon').getAttribute('points'))")

    solid = settled_document()
    assert solid['metadata']['polishFormulations'][6]['finish'] == 'Matte'
    assert solid['layers'] == interim['layers']
    page.get_by_role('button', name='Marble Brush', exact=True).click()
    draw()
    authored = streaks()
    assert len(authored) == 5
    command('Undo').click()
    assert not streaks()
    slot.click()
    page.get_by_test_id('nail-slot').nth(1).click()
    assert active.get_by_test_id('stage-nail').get_attribute('aria-label') == 'Hero Nail 7'
    assert not streaks() and command('Redo').is_enabled()
    command('Undo').click()
    assert settled_document()['metadata']['polishFormulations'] == interim['metadata']['polishFormulations']
    command('Redo').click()
    assert settled_document()['metadata']['polishFormulations'] == solid['metadata']['polishFormulations']
    command('Redo').click()
    assert streaks() == authored
    command('Undo').click()
    assert not streaks()
    page.get_by_role('button', name='Detail Brush', exact=True).click()

    draw()
    command('Undo').click()
    assert command('Redo').is_enabled()
    slot.click()
    command('Undo').click()
    draw(cross=True)
    assert command('Redo').is_disabled()
    page.get_by_test_id('nail-slot').nth(1).click()
    command('Redo').click()
    command('Save Changes').click()
    page.wait_for_function("k=>JSON.parse(localStorage[k]).layers.filter(l=>l.payload.kind==='anitaset.detail-brush' && l.payload.version===1).length===2",arg=key)
    snapshot = read()
    records = appended_layers(json.loads(saved), snapshot)
    assert snapshot['metadata']['fixtureTag']=='preserve-me'
    assert snapshot['metadata']['activeNailId'] == 'right-index'
    active_nail = page.locator('[data-testid="nail-slot"][data-active=true]')
    assert active_nail.get_by_test_id('stage-nail').get_attribute('aria-label') == 'Hero Nail 7'
    active_mark = active_nail.locator('[data-brush-marks] polyline')
    saved_points = active_mark.get_attribute('points')
    saved_color = active_mark.get_attribute('stroke')
    assert [r['payload']['nailId'] for r in records] == ['right-index','right-middle']
    assert len({r['id'] for r in records})==2
    assert any(p['x'] > 1 or p['x'] < 0 for p in records[1]['payload']['points'])
    assert snapshot['metadata']['frenchTips']==json.loads(saved)['metadata']['frenchTips']
    assert snapshot['metadata']['polishFormulations'][6]['finish']=='Matte'
    assert 'marbleNailStates' in snapshot['metadata']
    command('Undo').click()
    assert command('Save Changes').is_enabled()
    command('Redo').click()
    assert command('Save Changes').is_disabled()
    draw()
    page.once('dialog',lambda dialog:dialog.dismiss())
    command('New Design').click()
    assert page.locator('[data-brush-marks] polyline').count()==3
    page.once('dialog',lambda dialog:dialog.dismiss())
    page.get_by_role('navigation',name='Primary navigation').get_by_role('button',name='Headquarters').click()
    assert page.locator('[data-brush-marks] polyline').count()==3
    page.evaluate("""() => {window.originalSet = Storage.prototype.setItem;
        Storage.prototype.setItem=function(){throw new DOMException('Fixture quota','QuotaExceededError')}}""")
    command('Save Changes').click()
    page.get_by_role('alert').wait_for(state='visible')
    assert 'Save failed' in page.get_by_role('alert').inner_text() and read()==snapshot
    page.evaluate('()=>Storage.prototype.setItem=window.originalSet')
    command('Undo').click()
    page.reload()
    login(page)
    assert active_nail.get_by_test_id('stage-nail').get_attribute('aria-label') == 'Hero Nail 7'
    assert active_mark.get_attribute('points') == saved_points
    assert active_mark.get_attribute('stroke') == saved_color
    assert page.locator('[data-design-layer="french-tip"]').count() >= 1
    command('Open Saved Design').click()
    page.get_by_role('button', name=snapshot['metadata']['name'], exact=True).click()
    assert active_mark.get_attribute('points') == saved_points
    assert not streaks() and read() == snapshot
    page.get_by_label('Workspace View selector',exact=True).select_option('full')
    page.get_by_role('tab', name='Brush', exact=True).click()
    assert command('Undo').is_disabled() and command('Redo').is_disabled()
    for hand in ('Left', 'Right'):
        for finger in ('Thumb', 'Index', 'Middle', 'Ring', 'Pinky'):
            nail = page.get_by_role('button', name=f'Select {hand} {finger}', exact=True)
            count = nail.locator('[data-brush-marks] polyline').count()
            assert count == int(hand == 'Right' and finger in ('Index', 'Middle'))
    assert read()==snapshot
    # Exercise a brush-only save on a different, previously unpainted nail.
    page.get_by_test_id('nail-slot').nth(0).click()
    assert active_nail.get_by_test_id('stage-nail').get_attribute('aria-label') == 'Hero Nail 1'
    assert active_mark.count() == 0
    draw()
    command('Save Changes').click()
    command('Save Changes').wait_for()
    assert command('Save Changes').is_disabled()
    brush_only = read()
    extra, = appended_layers(snapshot, brush_only)
    assert extra['payload']['kind'] == 'anitaset.detail-brush' and extra['payload']['nailId'] == 'left-thumb'
    assert brush_only['metadata']['updatedAt'] > snapshot['metadata']['updatedAt']
    assert brush_only == {**snapshot, 'layers': snapshot['layers'] + [extra],
                          'revision': snapshot['revision'] + 1,
                          'metadata': {**snapshot['metadata'], 'updatedAt': brush_only['metadata']['updatedAt']}}
    snapshot = brush_only
    draw()
    page.once('dialog',lambda dialog:dialog.accept())
    command('New Design').click()
    assert page.locator('[data-brush-marks] polyline').count()==0 and read()==snapshot
    print('Hero width',hero_width,'fine preview',fine_width,'fit/size drift',fit_drift,size_drift,
          'silhouette heights',original['height'],fitted['height'],resized['height'])
    print(viewport, 'endpoint error px',round(error,4),'stroke SVG width',measured[6],'clip',measured[7],'interior/exterior RGB',colors)


def fan_roundtrip(page):
    key = 'anitaset.hero-design.v1:nail-desk-hero'
    page.get_by_role('tab', name='Brush', exact=True).click()
    page.get_by_role('group', name='Brush tools').get_by_role('button', name='Signature Fan Brush', exact=True).click()
    page.get_by_role('slider', name='Brush width').fill('12')
    page.get_by_role('slider', name='Bristle Spread').fill('100')
    page.get_by_role('slider', name='Opacity').fill('75')
    target = page.locator('.studio-detail-brush-hit')
    target.scroll_into_view_if_needed()
    box = target.bounding_box()
    x, y = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
    page.mouse.move(x, y - 12)
    cursor = page.locator('[data-fan-cursor]')
    cursor.wait_for()
    width_control = page.get_by_role('slider', name='Brush width')
    full_width = cursor.bounding_box()['width']
    width_control.fill('4')
    assert cursor.bounding_box()['width'] < full_width * .5
    width_control.fill('12')
    assert abs(cursor.bounding_box()['width'] - full_width) < 1
    page.mouse.down()
    page.mouse.move(x + 2, y, steps=5)
    page.mouse.move(x, y + 10, steps=5)
    preview = page.locator('[data-brush-preview] polyline')
    preview.first.wait_for()
    preview_points = preview.evaluate_all("marks => marks.map(mark => mark.getAttribute('points'))")
    page.mouse.up()
    marks = page.locator('[data-brush-marks] polyline')
    assert len(preview_points) > 7
    assert page.locator('[data-brush-marks] [data-brush-grain]').count() > 0
    assert marks.evaluate_all("marks => marks.map(mark => mark.getAttribute('points'))") == preview_points
    bar = page.get_by_test_id('nail-design-studio-command-bar')
    bar.get_by_role('button', name='Undo', exact=True).click()
    assert marks.count() == 0
    bar.get_by_role('button', name='Redo', exact=True).click()
    assert marks.count() == len(preview_points)
    page.get_by_role('radio', name='Eraser', exact=True).check()
    page.get_by_role('slider', name='Eraser width').fill('1')
    ink = marks.nth(1).evaluate('''mark => {
      const p = mark.points[0].matrixTransform(mark.getScreenCTM());
      return [p.x, p.y];
    }''')
    page.mouse.click(*ink)
    masked = page.locator('[data-brush-marks] [data-artwork-layer][mask]')
    assert masked.count() == 1
    bar.get_by_role('button', name='Undo', exact=True).click()
    assert masked.count() == 0
    bar.get_by_role('button', name='Redo', exact=True).click()
    assert masked.count() == 1
    bar.get_by_role('button', name='Save Design', exact=True).click()
    page.wait_for_function("k => JSON.parse(localStorage.getItem(k))?.layers.length === 2", arg=key)
    saved = json.loads(page.evaluate('k => localStorage.getItem(k)', key))
    assert saved['layers'][0]['payload']['settings']['opacity'] == 75
    assert saved['layers'][1]['payload']['targets'] == [saved['layers'][0]['id']]
    bar.get_by_role('button', name='Open Saved Design', exact=True).click()
    page.get_by_role('button', name=saved['metadata']['name'], exact=True).click()
    assert marks.evaluate_all("marks => marks.map(mark => mark.getAttribute('points'))") == preview_points
    assert masked.count() == 1
    page.reload()
    login(page)
    marks.first.wait_for()
    assert masked.count() == 1
    assert marks.evaluate_all("marks => marks.map(mark => mark.getAttribute('points'))") == preview_points


def angled_roundtrip(page):
    key = 'anitaset.hero-design.v1:nail-desk-hero'
    page.get_by_role('tab', name='Brush', exact=True).click()
    page.get_by_role('group', name='Brush tools').get_by_role('button', name='Angled Brush', exact=True).click()
    page.get_by_role('textbox', name='First color HEX').fill('#AD236B')
    page.get_by_role('textbox', name='Second color HEX').fill('#FFE7F3')
    width = page.get_by_role('slider', name='Brush width')
    width.press('End')
    assert width.input_value() == '24'
    brush = page.get_by_role('group', name='Brush tools')
    brush.get_by_role('button', name='Signature Fan Brush', exact=True).click()
    assert width.get_attribute('max') == '12'
    brush.get_by_role('button', name='Angled Brush', exact=True).click()
    assert width.input_value() == '24'
    target = page.locator('.studio-detail-brush-hit')
    target.scroll_into_view_if_needed()
    box = target.bounding_box()
    x, y = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
    page.mouse.move(x, y - 12)
    page.mouse.down()
    page.mouse.move(x + 4, y + 5, steps=8)
    page.mouse.move(x - 2, y + 11, steps=6)
    page.mouse.move(x - 4, y + 1, steps=6)
    preview = page.locator('[data-brush-preview] polyline')
    preview.first.wait_for()
    read = "marks => marks.map(e => [e.getAttribute('stroke'), e.getAttribute('points')])"
    snapshot = preview.evaluate_all(read)
    colors = {record[0] for record in snapshot}
    assert {'#AD236B', '#FFE7F3'} < colors
    assert len(colors) == 4
    page.mouse.up()
    marks = page.locator('[data-brush-marks] polyline')
    assert marks.evaluate_all(read) == snapshot
    bar = page.get_by_test_id('nail-design-studio-command-bar')
    bar.get_by_role('button', name='Undo', exact=True).click()
    assert marks.count() == 0
    bar.get_by_role('button', name='Redo', exact=True).click()
    assert marks.evaluate_all(read) == snapshot
    page.get_by_role('radio', name='Eraser', exact=True).check()
    ink = marks.nth(3).evaluate("""mark => {
      const p = mark.points[0].matrixTransform(mark.getScreenCTM());
      return [p.x, p.y];
    }""")
    page.mouse.click(*ink)
    masked = page.locator('[data-brush-marks] [data-artwork-layer][mask]')
    assert masked.count() == 1
    bar.get_by_role('button', name='Save Design', exact=True).click()
    page.wait_for_function("k => JSON.parse(localStorage.getItem(k))?.layers.length === 2", arg=key)
    saved = json.loads(page.evaluate('k => localStorage.getItem(k)', key))
    assert page.locator('[data-brush-marks] [data-brush-grain]').count() == 8
    assert saved['layers'][0]['payload']['width'] == 24
    assert saved['layers'][0]['payload']['settings']['bristleTexture'] is True
    assert saved['layers'][0]['payload']['settings']['secondColor'] == '#FFE7F3'
    assert saved['layers'][1]['payload']['targets'] == [saved['layers'][0]['id']]
    page.reload()
    login(page)
    assert masked.count() == 1
    assert marks.evaluate_all(read) == snapshot


def first_coat_history(page, reload_after_undo):
    key = 'anitaset.hero-design.v1:nail-desk-hero'
    bar = page.get_by_test_id('nail-design-studio-command-bar')
    slots = page.get_by_test_id('nail-slot')

    def command(label):
        bar.get_by_role('button', name=label, exact=True).click()

    def tab(label):
        page.get_by_role('tab', name=label, exact=True).click()

    def full_set():
        page.get_by_label('Workspace View selector', exact=True).select_option('full')

    def observed():
        page.wait_for_function("""() => document.querySelector('button[aria-label="Save Changes"]:disabled') !== null""")
        page.mouse.move(1, 1)
        doc = page.evaluate('k => JSON.parse(localStorage[k])', key)
        images = [slots.nth(i).get_by_test_id('stage-nail').screenshot(animations='disabled') for i in (0, 1)]
        return doc, images

    def paint(color):
        tab('Polish')
        field = page.get_by_label('Base Color HEX', exact=True)
        field.fill(color)
        field.press('Tab')
        page.get_by_label('Finish', exact=True).select_option('Matte')
        page.get_by_role('button', name='Apply Polish', exact=True).click()
        tab('Brush')

    def reopen(doc):
        command('Open Saved Design')
        page.get_by_role('dialog', name='Saved Designs').get_by_role('button', name=doc['metadata']['name'], exact=True).click()
        full_set()
        tab('Brush')

    login(page)
    full_set()
    command('Save Design')
    tab('Brush')
    bare, neutral_images = observed()
    paint('#B50E48')
    painted, painted_images = observed()
    formulation = painted['metadata']['polishFormulations'][0]
    assert formulation['colorHex'] == '#B50E48' and formulation['finish'] == 'Matte'
    assert 'left-thumb' not in painted['metadata']['unpaintedNails']
    assert painted_images[0] != neutral_images[0] and painted_images[1] == neutral_images[1]
    command('Undo')
    restored, images = observed()
    assert restored['metadata']['polishFormulations'] == bare['metadata']['polishFormulations']
    assert restored['metadata']['unpaintedNails'] == bare['metadata']['unpaintedNails']
    assert restored['layers'] == bare['layers'] and images == neutral_images
    if reload_after_undo:
        page.reload()
        login(page)
        full_set()
        tab('Brush')
        assert observed() == (restored, neutral_images)
        reopen(restored)
        assert observed() == (restored, neutral_images)
    else:
        command('Redo')
        redone, images = observed()
        assert images == painted_images
        for field in ('polishFormulations', 'unpaintedNails'):
            assert redone['metadata'][field] == painted['metadata'][field]
        reopen(redone)
        assert observed() == (redone, painted_images)
        paint('#3355AA')
        recolored, images = observed()
        assert recolored['metadata']['polishFormulations'][0]['colorHex'] == '#3355AA'
        assert images[0] != painted_images[0] and images[1] == painted_images[1]
        tab('Polish')
        slots.nth(1).click()
        slots.nth(0).click()
        command('Undo')
        tab('Brush')
        previous, images = observed()
        assert previous['metadata']['polishFormulations'][0] == formulation
        assert 'left-thumb' not in previous['metadata']['unpaintedNails'] and images == painted_images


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
            coat_page = browser.new_page(viewport={'width': w, 'height': h})
            coat_page.route('**/*', lambda r: r.fulfill(json=[]) if r.request.url.startswith(origin+'/api/')
                            else r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
            coat_page.goto(origin)
            first_coat_history(coat_page, reload_after_undo=w == 1440)
            coat_page.close()
            fan_page = browser.new_page(viewport={'width':w,'height':h})
            fan_page.route('**/*',lambda r:r.fulfill(json=[]) if r.request.url.startswith(origin+'/api/')
                       else r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
            fan_page.goto(origin)
            login(fan_page)
            fan_roundtrip(fan_page)
            fan_page.close()
            angled_page = browser.new_page(viewport={'width':w,'height':h})
            angled_page.route('**/*',lambda r:r.fulfill(json=[]) if r.request.url.startswith(origin+'/api/')
                              else r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
            angled_page.goto(origin)
            login(angled_page)
            angled_roundtrip(angled_page)
            angled_page.close()
        browser.close()
    server.shutdown()
