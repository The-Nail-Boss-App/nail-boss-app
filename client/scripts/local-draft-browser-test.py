"""From repository root: python3 client/scripts/local-draft-browser-test.py BUILD EVIDENCE_DIR."""
import hashlib
import json
import math
import os
import shutil
import subprocess
import tempfile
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
    key, french_saved = fixture['french_fixture'](page)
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
    page.get_by_label('Effect', exact=True).get_by_role('button', name='Marble', exact=True).click()
    page.get_by_label('Workspace View selector', exact=True).select_option('full')
    opacity = page.get_by_role('slider', name='Selected Vein Opacity')
    page.get_by_text('Accessible geometry', exact=True).click()
    width = page.get_by_role('slider', name='Selected Vein Overall Width')
    width.press('Home')
    opacity.press('Home')
    slots.nth(6).click()
    page.get_by_label('Effect', exact=True).get_by_role('button', name='Marble', exact=True).click()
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
    layers = doc['layers']
    (evidence / 'layer-inventory.json').write_text(json.dumps(layers, indent=2))
    kinds = [layer['payload']['kind'] for layer in layers]
    assert kinds == ['french-tip', 'anitaset.detail-brush', 'anitaset.detail-erase', 'anitaset.detail-brush']
    french, = json.loads(french_saved)['layers']
    assert layers[0] == french
    stroke, mask, repaint = [layer for layer in layers if layer['payload']['kind'].startswith('anitaset.detail-')]
    assert len({layer['id'] for layer in layers}) == 4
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
        actual = art()
        (evidence / 'art-comparison.json').write_text(json.dumps({'reference': reference, 'actual': actual}))
        assert actual == reference
        assert json.loads(read())['layers'] == layers

    tab('Polish')
    recent = page.get_by_test_id('recently-used').inner_text()
    def rack_entries():
        shelf = page.locator('details[aria-label="Polish Rack"]')
        if shelf.get_attribute('open') is None:
            shelf.locator('summary').click()
        entries = shelf.get_by_role('listitem').all_text_contents()
        assert entries
        return entries
    rack = rack_entries()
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
    assert rack_entries() == rack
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
    page.keyboard.press('Tab')
    assert button('Discard and Open').evaluate('e=>e===document.activeElement')
    page.keyboard.press('Shift+Tab')
    assert button('Keep Editing').evaluate('e=>e===document.activeElement')
    def records():
        return page.evaluate("()=>Object.fromEntries(Object.entries(localStorage).filter(([k])=>k.startsWith('anitaset.hero-design.v1:')))")
    before_cancel = records()
    button('Keep Editing').click()
    assert records() == before_cancel and notice.count() == 0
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
    def open_named(label):
        command('Open Saved Design')
        dialog.get_by_role('button',name=label,exact=True).click()
        dialog.wait_for(state='detached')
    def clean():
        page.wait_for_function("""()=>!!document.querySelector('button[aria-label="Save Changes"]:disabled')""")
    command('Save As')
    command('Save Design')
    clean()
    copy_name = name + ' Copy'
    copy_key, = set(records()) - {key}
    copy_bytes = records()[copy_key]
    assert read() == legacy and json.loads(copy_bytes)['layers'] == layers
    open_named(copy_name)
    assert art() == reference
    open_named(name)
    restored()
    # A separate tab writes a newer revision of this exact named document.
    peer_write(original)
    choose_shape('Square')
    command('Save Changes')
    assert 'changed' in page.get_by_role('alert').inner_text()
    assert notice.count() == 0
    assert read() == original and records()[copy_key] == copy_bytes
    assert slot.locator('[data-nail-shape="square"]').count()
    command('Save As')
    button('Rename current design: ' + copy_name).click()
    entry.fill('Fictional Recovery')
    entry.press('Enter')
    command('Save Design')
    clean()
    recovery_key, = set(records()) - {key, copy_key}
    assert read()==original and records()[copy_key]==copy_bytes
    open_named('Fictional Recovery')
    assert slot.locator('[data-nail-shape="square"]').count()
    prior=records()
    choose_shape('Oval')
    page.evaluate("""()=>{const write=Storage.prototype.setItem; Storage.prototype.setItem=function(k,v){
        if(k.startsWith('anitaset.hero-design.v1:'))throw new DOMException('fixture','QuotaExceededError');
        return write.call(this,k,v)};window.restoreWrite=()=>Storage.prototype.setItem=write}""")
    command('Save Changes')
    assert 'Save failed' in page.get_by_role('alert').inner_text()
    assert notice.count() == 0
    assert records()==prior and slot.locator('[data-nail-shape="oval"]').count() and save.is_enabled()
    page.evaluate('() => {window.restoreWrite()}')
    command('Save Changes')
    clean()
    assert records()[recovery_key]!=prior[recovery_key] and read()==original and records()[copy_key]==copy_bytes
    open_named('Fictional Recovery')
    assert slot.locator('[data-nail-shape="oval"]').count() and json.loads(records()[recovery_key])['layers']==layers
    open_named(name)
    restored()
    prior = records()
    command('New Design')
    command('Save Design')
    clean()
    assert list(filter(None, notice.inner_text().splitlines())) == ['Design Saved', 'Your nail design has been successfully saved.']
    page.screenshot(path=str(evidence / 'design-saved.png'))
    new_key, = set(records()) - set(prior)
    new_raw = records()[new_key]
    new = json.loads(new_raw)
    assert new['nail']['width'] == new['nail']['length'] == 1
    assert len(new['metadata']['unpaintedNails']) == 10 and new['layers'] == []
    assert new['metadata']['activePolishFormulation'] is None
    page.reload()
    fixture['login'](page)
    neutral(1)
    open_named('Untitled Design')
    neutral(1)
    assert records()[new_key] == new_raw
    assert read()==original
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
    page.get_by_label('Effect', exact=True).get_by_role('button', name='Marble', exact=True).click()
    assert slot.locator('[data-effect-layer="marble"]').count()
    print('Ten nail identities, Marble paths and nail screenshots matched after Open, discard/Open, reload and legacy reload.')
    print('Right index restored on first render. Original document and targeted mask preserved. Stale replacement blocked.')



def shipping(context, origin):
    raw = Path(__file__).with_name('fixtures').joinpath('legacy-marble-ten-nails.json').read_text()
    doc = json.loads(raw)
    key = 'anitaset.hero-design.v1:' + doc['metadata']['id']
    name = doc['metadata']['name']
    del doc['metadata']['activeNailId'], doc['metadata']['unpaintedNails']
    reference = None
    for data in (raw, json.dumps(doc)):
        page = context.new_page()
        page.goto(origin + '/anitaset-favicon.png')
        page.evaluate('([k,v])=>localStorage.setItem(k,v)', [key, data])
        page.goto(origin)
        fixture['login'](page)
        for phase in ('startup', 'manual'):
            if phase == 'manual':
                page.get_by_role('button', name='Open Saved Design', exact=True).click()
                page.get_by_role('dialog').get_by_role('button', name=name, exact=True).click()
            page.get_by_label('Workspace View selector').select_option('full')
            page.get_by_role('tab', name='Effects', exact=True).click()
            assert not page.get_by_role('group', name='Effect', exact=True).get_by_role('button', name='Marble', exact=True).count()
            assert not page.locator('[data-marble-hit-target]').count()
            page.mouse.move(1, 1)
            page.evaluate('document.fonts.ready')
            nails = {}
            veins = {}
            for slot in page.get_by_test_id('nail-slot').all():
                svg = slot.get_by_test_id('stage-nail')
                identity = svg.get_attribute('aria-label')
                paths = svg.locator('[data-effect-layer="marble"] path').evaluate_all(
                    "els=>els.map(e=>['d','fill','stroke','stroke-width','opacity'].map(a=>e.getAttribute(a)))")
                if paths:
                    veins[identity] = paths
                nails[identity] = (paths, hashlib.sha256(svg.screenshot()).hexdigest())
                if identity == 'Hero Nail 1':
                    assert svg.locator('[data-design-layer="french-tip"]').count() == 1
                    assert svg.locator('[data-brush-marks] polyline').count() == 2
                    assert svg.locator('[data-brush-marks] [mask]').count() == 1
            assert len(nails) == 10 and set(veins) == {'Hero Nail 1', 'Hero Nail 7'}
            assert veins['Hero Nail 1'] != veins['Hero Nail 7']
            if reference is None:
                reference = nails
            assert nails == reference
            assert page.evaluate('k=>localStorage[k]', key) == data
        page.close()
    print('Shipping Marble compatibility: ten nails, two distinct veins, both document formats and both Open paths.')


def run(browser, directory, check):
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=str(directory))) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        origin = f'http://127.0.0.1:{server.server_port}'
        context = browser.new_context(viewport={'width': 1440, 'height': 900}, service_workers='block')
        context.route('**/*', lambda request: request.fulfill(json=[]) if request.request.url.startswith(origin + '/api/')
                      else request.continue_() if request.request.url.startswith(origin + '/') else request.abort())
        try:
            check(context, origin)
        finally:
            context.close()
            server.shutdown()


with sync_playwright() as pw, tempfile.TemporaryDirectory() as tmp:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'))
    run(browser, build, shipping)
    # Enable the shelved authoring controls exclusively in this temporary client copy.
    client = Path(__file__).resolve().parents[1]
    isolated = Path(tmp) / 'client'
    shutil.copytree(client, isolated, ignore=shutil.ignore_patterns('build', 'node_modules', 'coverage'))
    (isolated / 'node_modules').symlink_to((client / 'node_modules').resolve(), target_is_directory=True)
    flags = isolated / 'src/config/features.js'
    disabled = 'marbleEffect: Object.freeze({ enabled: false })'
    source = flags.read_text()
    assert source.count(disabled) == 1
    flags.write_text(source.replace(disabled, disabled.replace('false', 'true')))
    subprocess.run(['npm', 'run', 'build'], cwd=isolated, env={**os.environ, 'CI': 'false'}, check=True)
    run(browser, isolated / 'build', exercise)
    browser.close()
