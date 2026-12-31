"""Exercise same-browser preset mutations on a built Studio with fictional data."""
import json
import os
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright


def button(page, name):
    return page.get_by_role('button', name=name, exact=True)


def enter(page, origin, scope):
    page.goto(origin)
    page.get_by_test_id('input-tech-name').fill('Fictional QA')
    page.get_by_test_id('button-login').click()
    button(page, 'Export').click()
    page.get_by_label('Artwork').select_option(scope)
    button(page, 'Customize').click()


def add(page, name, expect_saved=True):
    page.get_by_label('Layout name').fill(name)
    button(page, 'Save layout').click()
    if expect_saved:
        button(page, name).wait_for()


def remove(page, name):
    button(page, 'Delete ' + name).click()
    button(page, 'Confirm delete').click()
    button(page, name).wait_for(state='detached')


def audit(browser, origin, scope):
    context = browser.new_context(viewport={'width': 1500, 'height': 950})
    context.route('**/*', lambda r: r.fulfill(json=[]) if r.request.url.startswith(origin+'/api/')
                  else r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
    a, b = context.new_page(), context.new_page()
    enter(a, origin, scope)
    a.get_by_label('Close Export Center').click()
    button(a, 'Save Design').click()
    doc = 'anitaset.hero-design.v1:nail-desk-hero'
    a.wait_for_function('k => localStorage[k]', arg=doc)
    source = a.evaluate('k => localStorage[k]', doc)
    enter(a, origin, scope)
    enter(b, origin, scope)
    key = 'anitaset.presentation.templates.v2' + ('.single' if scope == 'single' else '')
    old = key.replace('.v2', '.v1')

    def records():
        return json.loads(a.evaluate('k => localStorage[k]', key))

    add(a, 'Sapphire')
    add(b, 'Amber')
    b.get_by_text('Layout saved on this browser.', exact=True).wait_for()
    assert [x['name'] for x in records()] == ['Sapphire', 'Amber']
    enter(a, origin, scope)
    enter(b, origin, scope)
    button(b, 'Delete Sapphire').click()
    remove(a, 'Sapphire')
    add(a, 'Sapphire')
    a.wait_for_function("k => JSON.parse(localStorage[k]).some(x=>x.name==='Sapphire')", arg=key)
    replacement = records()
    button(b, 'Confirm delete').click()
    assert records() == replacement, (records(), replacement)
    b.get_by_text('That layout changed.', exact=False).wait_for()
    remove(a, 'Amber')
    add(b, 'Pearl')
    assert [x['name'] for x in records()] == ['Sapphire', 'Pearl']
    add(b, 'sAPPHIRE', expect_saved=False)
    b.get_by_text('That name is in use.', exact=False).wait_for()
    assert b.get_by_label('Layout name').input_value() == 'sAPPHIRE'

    # Queue both real Save buttons behind a held Web Lock so both tabs
    # request the same scope before either can write.
    assert a.evaluate('Boolean(navigator.locks)')
    a.evaluate("""k => {navigator.locks.request(k, () => new Promise(r => window.unlock = r))}""", key)
    a.wait_for_function("typeof window.unlock === 'function'")
    add(a, 'Queued A', expect_saved=False)
    add(b, 'Queued B', expect_saved=False)
    assert all(x['name'] != 'Queued A' for x in records())
    a.get_by_label('Layout name').fill('Next idea')
    # Force the second renderer to see its old snapshot until a later
    # storage notification. The first stale read must never become a write.
    b.evaluate("""k => {
      const get = Storage.prototype.getItem, before = localStorage[k];
      window.staleReads = 0;
      Storage.prototype.getItem = function(name) {
        if (name !== k) return get.call(this, name);
        if (++window.staleReads === 1) setTimeout(() => {
          Storage.prototype.getItem = get;
          window.dispatchEvent(new StorageEvent('storage', {key: k}));
        }, 100);
        return before;
      };
    }""", key)
    a.evaluate('() => window.unlock()')
    a.wait_for_function("k => JSON.parse(localStorage[k]).some(x=>x.name==='Queued B')", arg=key)
    assert {x['name'] for x in records()} >= {'Queued A', 'Queued B'}
    assert a.get_by_label('Layout name').input_value() == 'Next idea'
    assert b.evaluate('window.staleReads') > 0
    b.get_by_text('Layout saved on this browser.', exact=True).wait_for()

    enter(a, origin, scope)
    enter(b, origin, scope)
    for page in (a, b):
        for name in ('Sapphire', 'Pearl', 'Queued A', 'Queued B'):
            button(page, name).wait_for()
    # A real concurrent delete and save must not resurrect the deleted ID.
    a.evaluate("""k => {navigator.locks.request(k, () => new Promise(r => window.unlock = r))}""", key)
    a.wait_for_function("typeof window.unlock === 'function'")
    button(a, 'Delete Queued A').click()
    button(a, 'Confirm delete').click()
    add(b, 'Concurrent', expect_saved=False)
    a.wait_for_function("async k => (await navigator.locks.query()).pending.filter(l=>l.name===k).length===2", arg=key)
    a.evaluate('() => window.unlock()')
    button(b, 'Concurrent').wait_for()
    a.wait_for_function("k => JSON.parse(localStorage[k]).some(x=>x.name==='Concurrent')", arg=key)
    assert {x['name'] for x in records()} == {'Sapphire', 'Pearl', 'Queued B', 'Concurrent'}
    remove(b, 'Concurrent')
    remove(b, 'Queued B')
    assert {x['name'] for x in records()} == {'Sapphire', 'Pearl'}
    other = 'single' if scope == 'set' else 'set'
    enter(b, origin, other)
    add(b, 'Other scope')
    assert {x['name'] for x in records()} == {'Sapphire', 'Pearl'}

    previous = a.evaluate('k => localStorage[k]', key)
    a.evaluate("""k => {window.write = Storage.prototype.setItem; Storage.prototype.setItem =
        function(n,v){if(n===k) throw Error('fixture quota'); return window.write.call(this,n,v)}}""", key)
    a.set_viewport_size(dict(width=390, height=844))
    button(a, 'Delete Sapphire').click()
    button(a, 'Confirm delete').click()
    a.get_by_text('Could not save on this browser.', exact=False).wait_for()
    assert a.evaluate('k => localStorage[k]', key) == previous
    button(a, 'Cancel').click()
    add(a, 'Retry', expect_saved=False)
    a.get_by_text('Could not save on this browser.', exact=False).wait_for()
    assert a.get_by_label('Layout name').input_value() == 'Retry'
    assert a.evaluate('k => localStorage[k]', key) == previous
    a.evaluate('()=>{Storage.prototype.setItem=window.write}')
    button(a, 'Save layout').click()
    a.get_by_text('Layout saved on this browser.', exact=True).wait_for()
    assert records()[-1]['name'] == 'Retry'

    # Simulate a pre-upgrade library and the old writer's whole-list replacement.
    legacy = json.dumps([{'name': 'Legacy', 'settings': records()[0]['settings']}])
    a.evaluate('([k,v,old])=>{localStorage.removeItem(k);localStorage.setItem(old,v)}', [key, legacy, old])
    enter(a, origin, scope)
    button(a, 'Legacy').click()
    imported = records()
    assert imported[0]['settings'] == json.loads(legacy)[0]['settings']
    assert a.evaluate('k=>localStorage[k]', old) == legacy
    b.evaluate('k=>localStorage.setItem(k,"[]")', old)
    assert records() == imported
    a.get_by_label('Close Export Center').click()
    button(a, 'New Design').click()
    button(a, 'Export').click()
    a.get_by_label('Artwork').select_option(scope)
    button(a, 'Customize').click()
    button(a, 'Legacy').click()
    a.get_by_text('Applied Legacy', exact=True).wait_for()
    assert a.evaluate('k=>localStorage[k]', doc) == source

    a.evaluate('k=>localStorage.setItem(k,"broken")', key)
    add(a, 'Do not overwrite', expect_saved=False)
    a.get_by_text('Could not save on this browser.', exact=False).wait_for()
    assert a.evaluate('k=>localStorage[k]', key) == 'broken'
    a.evaluate('([k,v])=>localStorage.setItem(k,v)', [key, json.dumps(imported)])
    remove(a, 'Legacy')
    a.evaluate('([k,v])=>localStorage.setItem(k,v)', [old, legacy])
    enter(a, origin, scope)
    assert records() == [] and not button(a, 'Legacy').count()
    other_key = key.removesuffix('.single') if scope == 'single' else key + '.single'
    other_bytes = a.evaluate('k=>localStorage[k]', other_key)
    for broken in ('', ' ', 'null', '[{'):
        for bad_key in (old, key):
            a.evaluate('([k,v])=>localStorage.setItem(k,v)', [bad_key, broken])
            if bad_key == old:
                a.evaluate('k=>localStorage.removeItem(k)', key)
            enter(a, origin, scope)
            a.get_by_text('Saved layouts are unavailable in this browser.').wait_for()
            assert not button(a, 'Save layout').count()
            assert a.evaluate('k=>localStorage[k]', bad_key) == broken
            assert a.evaluate('k=>localStorage[k]', other_key) == other_bytes
            assert a.evaluate('k=>localStorage[k]', doc) == source
    print(scope, 'passed malformed/empty checks', flush=True)
    print(scope, 'passed legacy import, stale mutations, retry and cross-design application', flush=True)
    # A browser without locks may apply old presets but must not write either key.
    a.evaluate('([k,v])=>localStorage.setItem(k,v)', [old, legacy])
    a.evaluate('k=>localStorage.removeItem(k)', key)
    a.add_init_script("Object.defineProperty(navigator,'locks',{value:undefined})")
    enter(a, origin, scope)
    button(a, 'Legacy').click()
    a.get_by_label('Layout name').fill('Unavailable')
    assert button(a, 'Save layout').is_disabled() and button(a, 'Delete Legacy').is_disabled()
    assert a.evaluate('k=>localStorage.getItem(k)', key) is None
    assert a.evaluate('k=>localStorage[k]', old) == legacy
    context.close()


with ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=sys.argv[1])) as server:
    Thread(target=server.serve_forever, daemon=True).start()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'))
        for scope in ('set', 'single'):
            audit(browser, f'http://127.0.0.1:{server.server_port}', scope)
        browser.close()
    server.shutdown()
