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
    bar = page.get_by_test_id('nail-design-studio-command-bar')
    save = bar.get_by_role('button', name='Save Changes', exact=True)
    def choose_shape(shape):
        page.get_by_role('button', name='Nail Shape', exact=True).click()
        page.get_by_role('option', name=shape, exact=True).click()
    assert save.is_disabled() and not page.locator('.studio-save-notice').count()
    choose_shape('Almond')
    assert save.is_disabled()
    choose_shape('Square')
    assert save.is_enabled()
    prompts = []
    def cancel_new(dialog):
        prompts.append(dialog.message)
        dialog.dismiss()
    page.once('dialog', cancel_new)
    bar.get_by_role('button', name='New Design', exact=True).click()
    assert prompts and page.locator('[data-nail-shape="square"]').count()
    bar.get_by_role('button', name='Open Saved Design', exact=True).click()
    page.get_by_role('dialog', name='Saved Designs').get_by_role('button', name='Untitled Design').click()
    guard = page.get_by_role('alertdialog', name='Unsaved Changes')
    assert guard.get_by_role('button', name='Keep Editing').evaluate('e=>e===document.activeElement')
    guard.get_by_role('button', name='Discard and Open').click()
    assert save.is_disabled() and page.locator('[data-nail-shape="almond"]').count()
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
    page.get_by_role('radiogroup', name='Apply Polish To').get_by_role('radio', name='Full Set').check()
    page.get_by_role('button', name='Save polish to Polish Rack').click()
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
    page.get_by_label('Effect', exact=True).select_option('Marble')
    if not width.is_visible():
        page.get_by_text('Accessible geometry', exact=True).click()
    width.press('End')
    opacity.press('End')
    assert slot.locator('[data-effect-layer="marble"]').count() == 2
    assert slot.locator('[data-effect-layer="marble"]:has([data-marble-hit-target])').count() == 1
    button('Rename current design: Untitled Design').click()
    entry = page.get_by_label('Rename design', exact=True)
    entry.fill(name)
    entry.press('Enter')
    command('Save Changes')
    bar.get_by_role('button', name='Save Changes', exact=True).wait_for()
    assert bar.get_by_role('button', name='Save Changes', exact=True).is_disabled()
    notice = page.locator('.studio-save-notice')
    assert list(filter(None, notice.inner_text().splitlines())) == ['Design Updated', 'Your latest changes have been saved.']
    page.screenshot(path=str(evidence / 'design-updated.png'))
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

    tab('Polish')
    recent = page.get_by_test_id('recently-used').inner_text()
    rack = page.get_by_role('region', name='Polish Rack').inner_text()
    assert page.get_by_test_id('project-palette').get_by_role('listitem').count()
    command('New Design')

    def neutral(count):
        assert slots.count() == count
        assert slots.locator('[data-hero-base-surface]').count() == count
        assert slots.locator('[data-design-layer="polish"],[data-design-layer="french-tip"],[data-brush-marks] polyline,[data-brush-marks] [mask],[data-effect-layer]').count() == 0
        assert slots.locator('[data-nail-shape="almond"]').count() == count
        assert page.locator('#nail-length').input_value() == '100'
        assert slot.get_by_test_id('stage-nail').get_attribute('aria-label') == 'Hero Nail 1'
        assert bar.get_by_role('button', name='Undo').is_disabled()
        assert bar.get_by_role('button', name='Redo').is_disabled()
    neutral(1)
    assert page.get_by_test_id('recently-used').inner_text() == recent
    assert page.get_by_role('region', name='Polish Rack').inner_text() == rack
    assert page.get_by_test_id('project-palette').get_by_role('listitem').count() == 0
    page.screenshot(path=str(evidence / 'neutral-single.png'))
    page.get_by_label('Workspace View selector', exact=True).select_option('full')
    neutral(10)
    page.screenshot(path=str(evidence / 'neutral-full-set.png'))
    assert read() == original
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
    del doc['metadata']['unpaintedNails']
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
    command('Save Design')
    assert name in page.get_by_role('alertdialog').inner_text()
    peer_write(original)
    page.get_by_role('alertdialog').get_by_role('button', name='Save Design').click()
    assert read() == original and 'changed' in page.get_by_role('alert').inner_text()
    assert notice.count() == 0
    page.reload()
    fixture['login'](page)
    command('New Design')
    command('Save Design')
    prompt = page.get_by_role('alertdialog', name='Save Design?')
    assert prompt.get_by_text('Would you like to save your current design?', exact=True).count()
    assert prompt.get_by_text(f'Your previously saved design, “{name},” will no longer be available. Currently, one design can be saved per browser.', exact=True).count()
    assert prompt.get_by_role('button', name='Cancel').evaluate('e=>e===document.activeElement')
    page.keyboard.press('Tab')
    assert prompt.get_by_role('button', name='Save Design', exact=True).evaluate('e=>e===document.activeElement')
    page.keyboard.press('Shift+Tab')
    assert prompt.get_by_role('button', name='Cancel').evaluate('e=>e===document.activeElement')
    page.screenshot(path=str(evidence / 'named-replacement.png'))
    prompt.get_by_role('button', name='Cancel').click()
    assert read() == original and notice.count() == 0
    command('Save Design')
    page.evaluate("""() => {const write=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){
        Storage.prototype.setItem=write;throw new DOMException('Fixture quota','QuotaExceededError')}}""")
    prompt.get_by_role('button', name='Save Design', exact=True).click()
    assert 'Save failed' in page.get_by_role('alert').inner_text() and read() == original and notice.count() == 0
    command('Save Design')
    prompt.get_by_role('button', name='Save Design', exact=True).click()
    assert list(filter(None, notice.inner_text().splitlines())) == ['Design Saved', 'Your nail design has been successfully saved.']
    page.screenshot(path=str(evidence / 'design-saved.png'))
    new_raw = read()
    new = json.loads(new_raw)
    assert new['nail']['width'] == new['nail']['length'] == 1
    assert len(new['metadata']['unpaintedNails']) == 10 and new['layers'] == []
    assert new['metadata']['activePolishFormulation'] is None
    page.reload()
    fixture['login'](page)
    neutral(1)
    command('Open Saved Design')
    dialog.get_by_role('button', name='Untitled Design').click()
    neutral(1)
    assert read() == new_raw
    tab('French Tip')
    button('+ Add French Tip').click()
    assert slot.locator('[data-design-layer="french-tip"]').count() == 1
    tab('Brush')
    draw([(.5,.4),(.5,.6)])
    assert slot.locator('[data-brush-marks] polyline').count() == 1 and slot.locator('[data-design-layer="polish"]').count() == 0
    tab('Polish')
    button('Apply Polish').click()
    assert slot.locator('[data-design-layer="polish"]').count() == 1
    tab('Effects')
    page.get_by_label('Effect', exact=True).select_option('Marble')
    assert slot.locator('[data-effect-layer="marble"]').count()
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
