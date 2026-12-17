"""Run against a production client build using Chromium, Playwright and PyMuPDF."""
import os
import re
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread

import fitz
from playwright.sync_api import sync_playwright

CARD = {'Price': '$110', 'Duration': '90 min', 'Client message or offer': 'A-ONLY OFFER',
        'Booking link (optional)': 'https://example.com/book-a'}
BLUEPRINT = {'Set notes': 'A-ONLY NOTE', 'Tip size': 'A-03', 'Finger notes': 'Thumb A',
             'Tools and materials': 'Blue A', 'Application sequence': 'Steps A',
             'Artist reference link (optional)': 'https://example.com/reference-a'}


def verify(page):
    def button(name):
        return page.get_by_role('button', name=name, exact=True)

    def rename(name):
        page.get_by_role('button', name=re.compile('Rename current design:')).click()
        field = page.get_by_label('Rename design', exact=True)
        field.fill(name)
        field.press('Enter')

    def open_saved(name):
        button('Open Saved Design').click()
        page.get_by_role('dialog').get_by_role('button', name=name, exact=True).click()

    def exports(populated, initialize=False, download=False, check_palette=False):
        button('Export').click()
        dialog = page.get_by_role('dialog', name='Export Center')
        for label, fields, link in [('Client Card', CARD, CARD['Booking link (optional)']),
                                    ('Nail Blueprint', BLUEPRINT, BLUEPRINT['Artist reference link (optional)'])]:
            button(label).click()
            if label == 'Nail Blueprint':
                dialog.get_by_label('Blueprint nail').select_option('0')
            palette = dialog.get_by_label("Palette")
            if initialize:
                palette.select_option("ice")
            if populated or check_palette:
                assert palette.input_value() == "ice"
            for name, value in fields.items():
                field = dialog.get_by_role('textbox', name=name, exact=True)
                if initialize:
                    field.fill(value)
                assert field.input_value() == (value if populated else ''), name
            if download:
                with page.expect_download() as event:
                    button('Download PDF').click()
                result = event.value
                with fitz.open(result.path(), filetype='pdf') as pdf:
                    links = [item['uri'] for sheet in pdf for item in sheet.get_links() if 'uri' in item]
                    assert links == ([link] if populated else []), links
        dialog.get_by_label('Close Export Center').click()

    page.get_by_test_id('input-tech-name').fill('Fictional Artist')
    page.get_by_test_id('button-login').click()
    rename('Sapphire Sample')
    button('Save Design').click()
    slot = 'anitaset.hero-design.v1:nail-desk-hero'
    page.wait_for_function('k => localStorage[k]', arg=slot)
    exports(True, initialize=True, download=True)
    rename('Sapphire Updated')
    button('Save Changes').click()
    page.wait_for_function("k => JSON.parse(localStorage[k]).metadata.name === 'Sapphire Updated'", arg=slot)
    original = page.evaluate('k => localStorage[k]', slot)
    exports(True)
    button('Save As').click()
    open_saved('Sapphire Updated')
    button('Keep Editing').click()
    exports(True)
    rename('Amber Sample')
    page.get_by_role('tab', name='French Tip', exact=True).click()
    button('+ Add French Tip').click()
    page.evaluate("""() => { window.originalWrite = Storage.prototype.setItem;
        Storage.prototype.setItem = function(k,v) {
            if (k.startsWith('anitaset.hero-design.v1:')) throw new Error('fixture quota');
            return window.originalWrite.call(this,k,v);
        }; }""")
    button('Save Design').click()
    page.get_by_text(re.compile('Save failed')).first.wait_for()
    exports(True)
    page.evaluate('() => { Storage.prototype.setItem = window.originalWrite; }')
    button('Save Design').click()
    page.wait_for_function("Object.keys(localStorage).filter(k=>k.startsWith('anitaset.hero-design.v1:')).length === 2")
    exports(False, download=True, check_palette=True)
    open_saved('Amber Sample')
    exports(False, download=True)
    button('New Design').click()
    exports(False)
    open_saved('Sapphire Updated')
    assert page.evaluate('k => localStorage[k]', slot) == original


with ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=sys.argv[1])) as server:
    Thread(target=server.serve_forever, daemon=True).start()
    origin = f'http://127.0.0.1:{server.server_port}'
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'))
        page = browser.new_page(viewport={'width': 1500, 'height': 950}, service_workers='block')
        page.route('**/*', lambda r: r.fulfill(json=[]) if r.request.url.startswith(origin+'/api/')
                   else r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
        page.goto(origin)
        verify(page)
        browser.close()
    server.shutdown()
    print('PASS: export fields across save, copy, cancelled Open, failure, retry, Open and New')
