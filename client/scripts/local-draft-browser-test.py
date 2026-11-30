"""From repository root: python3 client/scripts/local-draft-browser-test.py BUILD EVIDENCE_DIR."""
import hashlib
import json
import math
import os
import runpy
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

fixture = runpy.run_path('scripts/detail-brush-browser-test.py')
build, evidence = map(Path, sys.argv[1:])
evidence.mkdir(exist_ok=True, parents=True)


def exercise(context, origin):
    def route(request):
        url = request.request.url
        if url.startswith(origin + '/api/'):
            request.fulfill(json=[])
        elif url.startswith(origin + '/'):
            request.continue_()
        else:
            request.abort()

    context.route('**/*', route)
    page = context.new_page()
    page.goto(origin)
    fixture['login'](page)
    key, _ = fixture['french_fixture'](page)
    name = 'DS-SAVE01 Fictional Orchid'
    slot = page.locator('[data-testid="nail-slot"][data-active=true]')
    slots = page.get_by_test_id('nail-slot')
    desk = page.get_by_test_id('nail-stage-container')
    bar = page.get_by_test_id('nail-design-studio-command-bar')
    dialog = page.get_by_role('dialog', name='Saved Designs')

    def button(label):
        return page.get_by_role('button', name=label, exact=True)

    def command(label):
        bar.get_by_role('button', name=label, exact=True).click()

    def tab(label):
        page.get_by_role('tab', name=label, exact=True).click()

    def settle():
        desk.evaluate('async e=>{await new Promise(requestAnimationFrame); await Promise.all(e.getAnimations({subtree:true}).map(a=>a.finished))}')

    def draw(points):
        bounds = slot.locator('[data-hero-lighting-layer="full-surface-depth"]').bounding_box()
        for i, (x, y) in enumerate(points):
            page.mouse.move(bounds['x'] + x * bounds['width'], bounds['y'] + y * bounds['height'])
            if i == 0:
                page.mouse.down()
        page.mouse.up()

    def read():
        return page.evaluate('key => localStorage.getItem(key)', key)

    def art():
        # Compare every actual mounted nail at the same viewport, tool, desk zoom and active nail.
        tab('Brush')
        button('Fit to View').click()
        page.mouse.move(1, 1)
        settle()
        result = []
        assert slots.count() == 10
        for node in slots.all():
            svg = node.get_by_test_id('stage-nail')
            paths = svg.locator('[data-effect-layer="marble"]:not(:has([data-marble-hit-target])) path').evaluate_all(
                "els=>els.map(e=>[e.getAttribute('d'),e.getAttribute('fill'),e.getAttribute('opacity')])")
            result.append((svg.get_attribute('aria-label'), paths, hashlib.sha256(svg.screenshot()).hexdigest()))
        return result

    tab('Brush')
    for _ in range(6):
        button('Zoom in').click()
    settle()
    page.get_by_label('Brush color HEX').fill('#00EBD5')
    page.get_by_role('slider', name='Brush width').press('End')
    draw([(.5 + .2 * math.sin(i * math.pi / 25), .27 + .48 * i / 50) for i in range(51)])
    page.get_by_role('radio', name='Eraser').check()
    draw([(.32, .51), (.68, .51)])
    page.get_by_role('radio', name='Pen').check()
    page.get_by_label('Brush color HEX').fill('#FFE338')
    draw([(.3, .51), (.7, .51)])
    tab('Polish')
    page.get_by_label('Finish', exact=True).select_option('Matte')
    button('Apply Polish').click()
    tab('Effects')
    page.get_by_label('Effect', exact=True).select_option('Marble')
    page.get_by_label('Workspace View selector', exact=True).select_option('full')
    opacity = page.get_by_role('slider', name='Selected Vein Opacity')
    page.get_by_text('Accessible geometry', exact=True).click()
    width = page.get_by_role('slider', name='Selected Vein Overall Width')
    width.press('Home')
    opacity.press('Home')
    slots.nth(6).click()
    width.press('End')
    opacity.press('End')
    assert slot.locator('[data-effect-layer="marble"]').count() == 2
    assert slot.locator('[data-effect-layer="marble"]:has([data-marble-hit-target])').count() == 1
    button('Rename current design: Untitled Design').click()
    entry = page.get_by_label('Rename design', exact=True)
    entry.fill(name)
    entry.press('Enter')
    command('Save Changes')
    bar.get_by_role('button', name='Saved', exact=True).wait_for()
    original = read()
    doc = json.loads(original)
    assert doc['metadata']['activeNailId'] == 'right-index'
    states = doc['metadata']['marbleNailStates']
    assert states['nail-0'] != states['nail-6']
    stroke, mask, repaint = doc['layers']
    assert mask['payload']['targets'] == [stroke['id']]
    assert stroke['payload']['color'] != repaint['payload']['color']
    assert all(layer['payload']['nailId'] == 'left-thumb' for layer in doc['layers'])
    reference = art()

    def restored():
        # Check first render before any nail-selection action.
        assert slot.get_by_test_id('stage-nail').get_attribute('aria-label') == 'Hero Nail 7'
        assert slots.count() == 10
        assert button('Rename current design: ' + name).count()
        assert slots.first.locator('[data-design-layer="french-tip"]').count()
        assert slots.first.locator('[data-brush-marks] polyline').count() == 2
        assert slots.first.locator('[data-brush-marks] [mask]').count() == 1
        assert art() == reference

    command('Open Saved Design')
    dialog.scroll_into_view_if_needed()
    page.screenshot(path=str(evidence / 'saved-card.png'))
    dialog.get_by_role('button', name=name).click()
    restored()
    page.screenshot(path=str(evidence / 'restored-full-set.png'))
    command('Save As')
    command('Open Saved Design')
    dialog.get_by_role('button', name=name).click()
    assert button('Keep Editing').evaluate('e=>e===document.activeElement')
    page.screenshot(path=str(evidence / 'protective-prompt.png'))
    button('Keep Editing').click()
    assert button('Rename current design: ' + name + ' Copy').count()
    command('Open Saved Design')
    dialog.get_by_role('button', name=name).click()
    button('Discard and Open').click()
    restored()
    page.reload()
    fixture['login'](page)
    restored()
    assert read() == original

    # A pre-DS-SAVE01 Marble document has the same two local states but no saved active ID.
    del doc['metadata']['activeNailId']
    legacy = json.dumps(doc)
    peer = context.new_page()
    peer.goto(origin + '/anitaset-favicon.png')
    def peer_write(value):
        peer.evaluate('([k,v])=>localStorage.setItem(k,v)', [key, value])
    peer_write(legacy)
    page.reload()
    fixture['login'](page)
    restored()
    assert read() == legacy
    command('Save As')
    command('Save Changes')
    assert name in page.get_by_role('alertdialog').inner_text()
    peer_write(original)
    button('Replace Local Draft').click()
    assert read() == original and 'changed' in page.get_by_role('alert').inner_text()
    print('Ten nail identities, Marble paths and nail screenshots matched after Open, discard/Open, reload and legacy reload.')
    print('Right index restored on first render. Original document and targeted mask preserved. Stale replacement blocked.')


with ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=str(build))) as server:
    Thread(target=server.serve_forever, daemon=True).start()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'))
        context = browser.new_context(viewport={'width': 1440, 'height': 900}, service_workers='block')
        exercise(context, f'http://127.0.0.1:{server.server_port}')
        browser.close()
    server.shutdown()
