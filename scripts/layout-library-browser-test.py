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


def stored(page, key, replacement=None):
    return page.evaluate(
        """([key, replacement]) => new Promise((resolve,reject) => {
        const open = indexedDB.open('anitaset-layouts');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
            const db = open.result, tx = db.transaction('libraries', replacement ? 'readwrite':'readonly');
            const store = tx.objectStore('libraries');
            const req = replacement ? store.put(replacement,key) : store.get(key);
            tx.oncomplete = () => { db.close(); resolve(req.result); };
            tx.onabort = () => reject(tx.error);
        };
    })""",
        [key, replacement],
    )


def audit(browser, origin, scope):
    context = browser.new_context(viewport={'width': 1500, 'height': 950})
    context.route(
        '**/*',
        lambda r: (
            r.fulfill(json=[])
            if r.request.url.startswith(origin + '/api/')
            else r.continue_() if r.request.url.startswith(origin + '/') else r.abort()
        ),
    )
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
        return stored(a, key)['entries']

    add(a, 'Sapphire')
    add(b, 'Amber')
    b.get_by_text('Layout saved on this browser.', exact=True).wait_for()
    assert [x['name'] for x in records()] == ['Sapphire', 'Amber']
    enter(a, origin, scope)
    enter(b, origin, scope)
    button(b, 'Delete Sapphire').click()
    remove(a, 'Sapphire')
    add(a, 'Sapphire')
    assert any(x['name'] == 'Sapphire' for x in records())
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
    b.evaluate(
        """k => {
      const get = Storage.prototype.getItem, before = localStorage.getItem(k);
      window.staleReads = 0;
      Storage.prototype.getItem = function(name) {
        if (name !== k) return get.call(this, name);
        if (++window.staleReads === 1) setTimeout(() => {
          Storage.prototype.getItem = get;
          window.dispatchEvent(new StorageEvent('storage', {key: k}));
        }, 100);
        return before;
      };
    }""",
        key,
    )
    a.evaluate('() => window.unlock()')
    button(b, 'Queued B').wait_for()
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
    a.wait_for_function(
        "async k => (await navigator.locks.query()).pending.filter(l=>l.name===k).length===2", arg=key
    )
    a.evaluate('() => window.unlock()')
    button(b, 'Concurrent').wait_for()
    assert {x['name'] for x in records()} == {'Sapphire', 'Pearl', 'Queued B', 'Concurrent'}
    remove(b, 'Concurrent')
    remove(b, 'Queued B')
    assert {x['name'] for x in records()} == {'Sapphire', 'Pearl'}
    other = 'single' if scope == 'set' else 'set'
    enter(b, origin, other)
    add(b, 'Other scope')
    assert {x['name'] for x in records()} == {'Sapphire', 'Pearl'}

    previous = stored(a, key)
    a.evaluate("""() => {window.write = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put =
        function(){throw new DOMException('fixture quota','QuotaExceededError')}}""")
    a.set_viewport_size(dict(width=390, height=844))
    button(a, 'Delete Sapphire').click()
    button(a, 'Confirm delete').click()
    a.get_by_text('Could not save on this browser.', exact=False).wait_for()
    assert stored(a, key) == previous
    button(a, 'Cancel').click()
    add(a, 'Retry', expect_saved=False)
    a.get_by_text('Could not save on this browser.', exact=False).wait_for()
    assert a.get_by_label('Layout name').input_value() == 'Retry'
    assert stored(a, key) == previous
    a.evaluate("""() => {
      window.statuses=[];
      const status=document.querySelector('.pd-library [role=status]');
      new MutationObserver(()=>statuses.push(status.innerText)).observe(status,{subtree:true,childList:true,characterData:true});
      IDBObjectStore.prototype.put=function(...args){
        const req=write.apply(this,args);
        req.onsuccess=()=>{window.abortSeen=true; this.transaction.abort()};
        return req;
      };
    }""")
    button(a, 'Save layout').click()
    a.wait_for_function('window.abortSeen === true')
    a.get_by_text('Could not save on this browser.', exact=False).wait_for()
    assert not a.evaluate("statuses.some(s=>s.includes('Layout saved'))")
    assert stored(a, key) == previous and a.get_by_label('Layout name').input_value() == 'Retry'
    a.evaluate('()=>{IDBObjectStore.prototype.put=window.write}')
    button(a, 'Save layout').click()
    a.get_by_text('Layout saved on this browser.', exact=True).wait_for()
    assert records()[-1]['name'] == 'Retry'
    assert a.evaluate('k=>localStorage[k]', doc) == source
    assert a.evaluate('k=>localStorage.getItem(k)', key) is None
    current = stored(a, key)
    stored(a, key, dict(current, entries=[{'bad': True}]))
    enter(a, origin, scope)
    a.get_by_text('Saved layouts are unavailable in this browser.').wait_for()
    assert not button(a, 'Save layout').count()
    assert stored(a, key)['entries'] == [{'bad': True}]
    stored(a, key, current)
    button(a, 'Retry layouts').click()
    button(a, 'Retry').wait_for()
    assert stored(a, key) == current
    legacy = json.dumps([{'name': 'Legacy', 'settings': records()[0]['settings']}])
    context.close()

    # Simulate an actual pre-upgrade browser in an independent origin storage partition.
    context = browser.new_context(viewport={'width': 1500, 'height': 950})
    context.route(
        '**/*',
        lambda r: (
            r.fulfill(json=[])
            if r.request.url.startswith(origin + '/api/')
            else r.continue_() if r.request.url.startswith(origin + '/') else r.abort()
        ),
    )
    a, b = context.new_page(), context.new_page()
    a.goto(origin)
    b.goto(origin)
    a.evaluate('([k,v])=>localStorage.setItem(k,v)', [old, legacy])
    a.get_by_test_id('input-tech-name').fill('Fictional Legacy')
    a.get_by_test_id('button-login').click()
    button(a, 'Save Design').click()
    a.wait_for_function('k=>localStorage[k]', arg=doc)
    source = a.evaluate('k=>localStorage[k]', doc)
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
    button(a, 'Keep current layouts').click()
    button(a, 'Keep current layouts').wait_for(state='detached')
    assert a.evaluate('k=>localStorage[k]', doc) == source

    a.evaluate('k=>localStorage.setItem(k,"broken")', key)
    add(a, 'Do not overwrite', expect_saved=False)
    a.get_by_text('Could not save on this browser.', exact=False).wait_for()
    assert a.evaluate('k=>localStorage[k]', key) == 'broken'
    a.evaluate('([k,v])=>localStorage.setItem(k,v)', [key, json.dumps(imported)])
    assert records() == imported
    add(a, 'Conflict', expect_saved=False)
    button(a, 'Keep current layouts').wait_for()
    assert a.get_by_label('Layout name').input_value() == 'Conflict'
    assert records() == imported
    button(a, 'Keep current layouts').click()
    button(a, 'Keep current layouts').wait_for(state='detached')
    remove(a, 'Legacy')
    a.evaluate('([k,v])=>localStorage.setItem(k,v)', [old, legacy])
    enter(a, origin, scope)
    button(a, 'Keep current layouts').wait_for()
    assert records() == [] and not button(a, 'Legacy').count()
    button(a, 'Keep current layouts').click()
    button(a, 'Keep current layouts').wait_for(state='detached')
    other_key = key.removesuffix('.single') if scope == 'single' else key + '.single'
    other_bytes = a.evaluate('k=>localStorage[k]', other_key)
    # Corrupt legacy input must never overwrite current entries.
    a.evaluate('k=>localStorage.removeItem(k)', key)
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
    context.close()
    context = browser.new_context()
    a = context.new_page()
    a.goto(origin)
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


def transactions(browser, origin, scope, width, stale, old_build):
    from pathlib import Path

    context = browser.new_context(viewport={'width': width, 'height': 900})
    context.route(
        '**/*',
        lambda r: (
            r.fulfill(json=[])
            if r.request.url.startswith(origin + '/api/')
            else r.continue_() if r.request.url.startswith(origin + '/') else r.abort()
        ),
    )
    key = 'anitaset.presentation.templates.v2' + ('.single' if scope == 'single' else '')
    a, b, old = [context.new_page() for _ in range(3)]

    def previous(route):
        path = route.request.url[len(origin) + 1 :] or 'index.html'
        if path.startswith('api/'):
            route.fulfill(json=[])
        else:
            route.fulfill(path=Path(old_build) / path)

    old.route(origin + '/**', previous)
    enter(old, origin, scope)
    add(old, 'Legacy Sapphire')
    add(old, 'Second')
    original = old.evaluate('k=>localStorage[k]', key)
    # Abort a real import after the add request succeeds. No marker or
    # partial library can survive. Other unavailable states also stay closed.
    a.add_init_script("""(() => {
      const add=IDBObjectStore.prototype.add;
      IDBObjectStore.prototype.add=function(...args){
        const req=add.apply(this,args);
        if(this.name==='libraries') req.onsuccess=()=>{window.interrupted=true;this.transaction.abort()};
        return req;
      };
      window.resetAdd=()=>IDBObjectStore.prototype.add=add;
    })()""")
    enter(a, origin, scope)
    alert = a.get_by_text('Saved layouts are unavailable in this browser.')
    alert.wait_for()
    assert a.evaluate('window.interrupted') and stored(a, key) is None
    assert a.evaluate("k=>localStorage.getItem(k+'.indexed')", key) is None
    a.evaluate('() => { window.resetAdd(); }')
    for mode in ('blocked', 'denied', 'unavailable'):
        a.evaluate(
            """mode=>{
          const factory=indexedDB;window.probed=false;
          window.resetDB=()=>Object.defineProperty(window,'indexedDB',{configurable:true,value:factory});
          Object.defineProperty(window,'indexedDB',{configurable:true,get(){window.probed=true;return mode==='unavailable'?undefined:{
            open(){
              if(mode==='denied') throw new DOMException('Denied','SecurityError');
              const req={};setTimeout(()=>req.onblocked(),0);return req;
            }
          }}});
        }""",
            mode,
        )
        button(a, 'Retry layouts').click()
        a.wait_for_function('window.probed')
        alert.wait_for()
        assert not button(a, 'Save layout').count()
        a.evaluate('() => { window.resetDB(); }')
    button(a, 'Retry layouts').click()
    button(a, 'Legacy Sapphire').wait_for()
    assert stored(a, key)['entries'] == json.loads(original)
    enter(b, origin, scope)
    button(b, 'Legacy Sapphire').wait_for()
    if stale:
        b.evaluate(
            """k=>{
          const get=Storage.prototype.getItem, frozen=localStorage[k];
          window.reads=0;
          Storage.prototype.getItem=function(name){
            if(name===k){window.reads++;return frozen}
            return get.call(this,name)
          };
        }""",
            key,
        )

    for which in ('close', 'refresh', 'drain', 'duplicate'):
        first, second = 'A ' + which, 'B ' + which
        if which == 'duplicate':
            second = first.upper()
        if which != 'drain':
            b.evaluate(
                """k=>{window.releaseA=null;window.releaseB=null;
                navigator.locks.request(k,()=>new Promise(r=>window.releaseA=r))}""",
                key,
            )
            b.wait_for_function("!!window.releaseA")
            add(a, first, False)
            b.evaluate("k=>{navigator.locks.request(k,()=>new Promise(r=>window.releaseB=r))}", key)
            add(b, second, False)
            b.wait_for_function(
                "async k=>(await navigator.locks.query()).pending.filter(x=>x.name===k).length===3", arg=key
            )
            b.evaluate("releaseA()")
            b.wait_for_function("!!window.releaseB")
            button(a, first).wait_for()
            a.get_by_text('Layout saved on this browser.', exact=True).wait_for()
            if which == 'close':
                a.close()
                a = context.new_page()
            elif which == 'refresh':
                a.reload()
            b.evaluate("releaseB()")
        else:
            add(a, first)
            b.wait_for_function("async k=>!(await navigator.locks.query()).held.some(x=>x.name===k)", arg=key)
            add(b, second, False)
        if which == 'duplicate':
            b.get_by_text('That name is in use.', exact=False).wait_for()
            assert b.get_by_label('Layout name').input_value() == second
        else:
            button(b, second).wait_for()
        enter(a, origin, scope)
        button(a, first).wait_for()
        names = [x['name'] for x in stored(a, key)['entries']]
        assert names.count(first) == 1 and names.count(second) == int(which != 'duplicate')
        assert stored(a, key)['entries'][:2] == json.loads(original)
        assert a.evaluate('k=>localStorage[k]', key) == original
    if stale:
        assert b.evaluate('reads') >= 4
    # Old tab creates a layout after upgrade. Preserve both versions,
    # including a later deletion by a reopened rollback build.
    before = stored(a, key)['entries']
    add(old, 'Old tab')
    if stale:
        # An old tab can change legacy storage while B still sees its frozen
        # import. B must preserve all committed entries and the old write.
        add(b, 'Frozen save')
        assert stored(b, key)['entries'][:-1] == before
        before = stored(b, key)['entries']
        assert json.loads(old.evaluate('k=>localStorage[k]', key))[-1]['name'] == 'Old tab'
    enter(a, origin, scope)
    button(a, 'Keep current layouts').wait_for()
    assert button(a, 'Delete Legacy Sapphire').is_disabled()
    button(a, 'Apply older Old tab').click()
    enter(old, origin, scope)
    remove(old, 'Legacy Sapphire')
    rollback = old.evaluate('k=>localStorage[k]', key)
    a.wait_for_function('([k,v])=>localStorage[k]===v', arg=[key, rollback])
    button(a, 'Keep current layouts').click()
    button(a, 'Apply older Legacy Sapphire').wait_for(state='detached')
    assert stored(a, key)['entries'] == before
    button(a, 'Keep current layouts').click()
    button(a, 'Keep current layouts').wait_for(state='detached')
    add(a, 'Recovered')
    enter(a, origin, scope)
    button(a, 'Recovered').wait_for()
    assert stored(a, key)['entries'][:-1] == before
    assert a.evaluate('k=>localStorage[k]', key) == rollback
    # Simulate loss of only the new database in this disposable context.
    a.evaluate("""() => new Promise((resolve,reject)=>{
      const req=indexedDB.deleteDatabase('anitaset-layouts');
      req.onsuccess=()=>resolve(); req.onerror=()=>reject(req.error);
    })""")
    enter(a, origin, scope)
    a.get_by_text('Saved layouts are unavailable in this browser.').wait_for()
    assert stored(a, key) is None and a.evaluate('k=>localStorage[k]', key) == rollback
    print(
        scope,
        width,
        'frozen' if stale else 'normal',
        'transactions, reopen, failure and rollback passed',
        flush=True,
    )
    context.close()


with ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=sys.argv[1])) as server:
    Thread(target=server.serve_forever, daemon=True).start()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'))
        for scope in ('set', 'single'):
            origin = f'http://127.0.0.1:{server.server_port}'
            if len(sys.argv) == 2:
                audit(browser, origin, scope)
            else:
                for width in (1440, 1024):
                    for stale in (False, True):
                        transactions(browser, origin, scope, width, stale, sys.argv[2])
        browser.close()
    server.shutdown()
