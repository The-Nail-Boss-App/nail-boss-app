"""Compare two production build directories: python script.py BASE_BUILD CANDIDATE_BUILD."""
import io
import os
import sys
import zlib
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread

from PIL import Image
from playwright.sync_api import sync_playwright


def chunks(data):
    assert data.startswith(b'\x89PNG\r\n\x1a\n')
    pos = 8
    while pos < len(data):
        size = int.from_bytes(data[pos:pos+4], 'big')
        end = pos + 12 + size
        assert end <= len(data)
        body = data[pos+4:end-4]
        assert zlib.crc32(body) == int.from_bytes(data[end-4:end], 'big')
        yield body
        pos = end


def capture(browser, directory):
    results = {}
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=directory)) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        origin = f'http://127.0.0.1:{server.server_port}'
        context = browser.new_context(viewport={'width': 1500, 'height': 950}, service_workers='block')
        context.route('**/*', lambda r: r.fulfill(json=[]) if r.request.url.startswith(origin+'/api/')
                      else r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
        page = context.new_page()
        page.goto(origin)
        page.get_by_test_id('input-tech-name').fill('Fictional PNG check')
        page.get_by_test_id('button-login').click()
        button = lambda name: page.get_by_role('button', name=name, exact=True)
        page.get_by_role('tab', name='French Tip', exact=True).click()
        button('+ Add French Tip').click()
        button('Save Design').click()
        key = 'anitaset.hero-design.v1:nail-desk-hero'
        page.wait_for_function('key => localStorage.getItem(key)', arg=key)
        original = page.evaluate('key => localStorage[key]', key)
        button('Export').click()
        dialog = page.get_by_role('dialog', name='Export Center')
        for mode in ('single', 'set', 'opaque', 'custom', 'custom-single', 'opaque-custom-single'):
            scope = 'single' if mode.endswith('single') else 'set'
            dialog.get_by_role('combobox', name='Artwork', exact=True).select_option(scope)
            if mode == 'opaque':
                dialog.get_by_role('combobox', name='Background', exact=True).select_option('#808080')
            if 'custom' in mode:
                button('Customize').click()
                dialog.get_by_label('Transparent background', exact=True).set_checked(not mode.startswith('opaque'))
            with page.expect_download() as event:
                button('Download PNG').click()
            result = event.value
            results[mode] = result.suggested_filename, result.path().read_bytes()
            if mode == 'custom':
                with page.expect_download() as repeated:
                    button('Download PNG').click()
                assert repeated.value.path().read_bytes() == results[mode][1]
        assert page.evaluate('key => localStorage[key]', key) == original
        context.close()
        server.shutdown()
    return results


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'))
    before, after = [capture(browser, folder) for folder in sys.argv[1:]]
    for mode, (name, data) in after.items():
        old_name, old = before[mode]
        assert name == old_name and name.startswith('AnitaSet-')
        expected = list(chunks(old))
        tag = b'tEXtSoftware\0AnitaSet'
        if mode == 'custom-single':
            assert tag not in expected
            expected.insert(-1, tag)
        assert expected.count(tag) == (0 if mode.startswith('opaque') else 1)
        assert list(chunks(data)) == expected
        image = Image.open(io.BytesIO(data)).convert('RGBA')
        original = Image.open(io.BytesIO(old)).convert('RGBA')
        assert image.size == original.size and image.tobytes() == original.tobytes()
        assert image.getchannel('A').getextrema() == ((255, 255) if mode.startswith('opaque') else (0, 255))
        if mode == 'custom':
            assert image.getchannel('A').crop((1050,1360,1350,1468)).getextrema() == (0,0)
        print(mode, name, image.size, 'passed')
    browser.close()
