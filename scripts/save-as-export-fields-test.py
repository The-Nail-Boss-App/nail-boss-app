"""Run against a production client build using Chromium, Playwright, PyMuPDF, Pillow and Tesseract."""
import subprocess
import os
import re
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread

import fitz
from PIL import Image
from playwright.sync_api import sync_playwright

CARD = {'Price': '$110', 'Duration': '90 min', 'Client message or offer': 'A-ONLY OFFER',
        'Booking link (optional)': 'https://example.com/book-a'}
COPY_CARD = dict(zip(CARD, ['$75', '45 min', 'Amber deposit $15', 'https://example.com/book-b']))
BLUEPRINT = {'Set notes': 'A-ONLY NOTE', 'Tip size': '5', 'Finger notes': 'Thumb A',
             'Tools and materials': 'Blue A', 'Application sequence': 'Steps A',
             'Artist reference link (optional)': 'https://example.com/reference-a'}

COPY_BLUEPRINT = dict(zip(BLUEPRINT, ['B-ONLY NOTE', '7', 'Ring B', 'Copper B', 'Steps B',
                                     'https://example.com/reference-b']))

NEXT_BLUEPRINT = dict(zip(BLUEPRINT, ['C-ONLY NOTE', '4', 'Index C', 'Silver C', 'Steps C',
                                     'https://example.com/reference-c']))


def check_recipes(pdf, expected, finger):
    text = ' '.join(' '.join(sheet.get_text().split()) for sheet in pdf)
    for sample in (BLUEPRINT, COPY_BLUEPRINT, NEXT_BLUEPRINT):
        for key in ('Set notes', 'Tools and materials', 'Application sequence'):
            assert (sample[key] in text) == (sample[key] == expected.get(key)), (key, text)
    names = [hand + ' ' + digit for hand in ('Left', 'Right')
             for digit in ('Thumb', 'Index', 'Middle', 'Ring', 'Pinky')]
    starts = [text.rindex(name + ' /') for name in names]
    assert starts == sorted(starts)
    for index, start in enumerate(starts):
        row = text[start:starts[index+1] if index+1 < len(starts) else len(text)]
        for sample in (BLUEPRINT, COPY_BLUEPRINT, NEXT_BLUEPRINT):
            for key, prefix in [('Finger notes', ''), ('Tip size', 'Tip size ')]:
                assert (prefix + sample[key] in row) == (
                    index == finger and expected.get(key) == sample[key]), (names[index], row)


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

    def exports(populated, initialize=False, download=False, check_palette=False, card_fields=None, edit_card=False,
                maker_fields=None, edit_maker=False, finger=0):
        button('Export').click()
        dialog = page.get_by_role('dialog', name='Export Center')
        for label, fields, link in [('Client Card', CARD, CARD['Booking link (optional)']),
                                    ('Nail Blueprint', BLUEPRINT, BLUEPRINT['Artist reference link (optional)'])]:
            button(label).click()
            if label == 'Nail Blueprint':
                dialog.get_by_label('Blueprint nail').select_option(str(finger))
            palette = dialog.get_by_label("Palette")
            if initialize:
                palette.select_option("ice")
            if download and not populated and not check_palette:
                palette.select_option("ice")
            if populated or check_palette:
                assert palette.input_value() == "ice"
            for name, value in fields.items():
                field = dialog.get_by_role('textbox', name=name, exact=True)
                expected = value if populated else ''
                if label == 'Client Card' and card_fields is not None:
                    expected = card_fields.get(name, '')
                if label == 'Nail Blueprint' and maker_fields is not None:
                    expected = maker_fields.get(name, '')
                if initialize or (edit_maker and label == 'Nail Blueprint') or (edit_card and label == 'Client Card'):
                    field.fill(expected)
                assert field.input_value() == expected, name
            if download:
                with page.expect_download() as event:
                    button('Download PDF').click()
                result = event.value
                with fitz.open(result.path(), filetype='pdf') as pdf:
                    links = [item['uri'] for sheet in pdf for item in sheet.get_links() if 'uri' in item]
                    expected_link = link if populated else ''
                    if label == 'Nail Blueprint' and maker_fields is not None:
                        expected_link = maker_fields.get('Artist reference link (optional)', '')
                    if label == 'Client Card' and card_fields is not None:
                        expected_link = card_fields.get('Booking link (optional)', '')
                    assert links == ([expected_link] if expected_link else []), links
                    if label == 'Nail Blueprint':
                        expected_maker = maker_fields if maker_fields is not None else BLUEPRINT if populated else {}
                        check_recipes(pdf, expected_maker, finger)
                    if label == 'Client Card':
                        text = pdf[0].get_text()
                        for details in (CARD, COPY_CARD):
                            for key in ('Price', 'Duration', 'Client message or offer'):
                                assert (details[key] in text) == (expected_link == details['Booking link (optional)'])
                        image = pdf.extract_image(pdf[0].get_images()[0][0])
                        assert image['ext'] == 'jpeg'
                if label == 'Client Card':
                    with page.expect_download() as png:
                        button('Download PNG').click()
                    pixels = Image.open(png.value.path()).convert('RGB')
                    assert pixels.size == (1080, 1350)
                    words = subprocess.check_output(
                        ['tesseract', str(png.value.path()), 'stdout'], text=True,
                        stderr=subprocess.DEVNULL)
                    for details in (CARD, COPY_CARD):
                        for key in ('Price', 'Duration', 'Client message or offer'):
                            assert (details[key] in words) == (expected_link == details['Booking link (optional)']), words
                    artwork = pixels.crop((70, 310, 690, 780)).tobytes()
        dialog.get_by_label('Close Export Center').click()
        if download:
            return artwork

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
    sapphire = exports(True, download=True)
    button('Save As').click()
    open_saved('Sapphire Updated')
    button('Discard and Open').click()
    assert exports(False, card_fields=CARD, maker_fields={'Tip size': '5'}, download=True) == sapphire
    assert page.evaluate('k => localStorage[k]', slot) == original
    exports(True, initialize=True)
    button('Save As').click()
    open_saved('Sapphire Updated')
    button('Keep Editing').click()
    assert exports(True, card_fields={}, maker_fields={}, download=True) == sapphire
    rename('Amber Sample')
    page.get_by_role('tab', name='French Tip', exact=True).click()
    button('+ Add French Tip').click()
    amber = exports(True, card_fields=COPY_CARD, edit_card=True, maker_fields=COPY_BLUEPRINT,
                    edit_maker=True, finger=8, download=True)
    assert amber != sapphire
    def attempt_copy_during_write():
        state = page.evaluate("""async () => {
            const button = name => document.querySelector('button[aria-label="' + name + '"]');
            button('Save Design').click();
            await Promise.resolve();
            const copy = button('Save As');
            const state = {saving: !!button('Saving…'), disabled: copy.disabled};
            copy.click();
            return state;
        }""")
        assert state == {'saving': True, 'disabled': True}, state

    page.evaluate("""() => { window.originalWrite = Storage.prototype.setItem;
        Storage.prototype.setItem = function(k,v) {
            if (k.startsWith('anitaset.hero-design.v1:')) throw new Error('fixture quota');
            return window.originalWrite.call(this,k,v);
        }; }""")
    attempt_copy_during_write()
    page.get_by_text(re.compile('Save failed')).first.wait_for()
    assert page.locator('.studio-save-notice').count() == 0
    assert exports(True, card_fields=COPY_CARD, maker_fields=COPY_BLUEPRINT, finger=8, download=True) == amber
    assert page.evaluate('k => localStorage[k]', slot) == original
    page.evaluate('() => { Storage.prototype.setItem = window.originalWrite; }')
    attempt_copy_during_write()
    page.wait_for_function("Object.keys(localStorage).filter(k=>k.startsWith('anitaset.hero-design.v1:')).length === 2")
    assert exports(False, card_fields=COPY_CARD, maker_fields=COPY_BLUEPRINT, finger=8, download=True, check_palette=True) == amber
    rename('Amber Updated')
    button('Save Changes').click()
    page.wait_for_function("Object.values(localStorage).some(v => v.includes('Amber Updated') && v.includes('frenchTips'))")
    assert exports(True, card_fields=COPY_CARD, maker_fields=COPY_BLUEPRINT, finger=8, download=True) == amber
    button('Save As').click()
    open_saved('Amber Updated')
    button('Discard and Open').click()
    assert exports(False, card_fields=COPY_CARD, maker_fields={'Tip size': '7'}, finger=8, download=True) == amber
    open_saved('Amber Updated')
    assert exports(False, download=True) == amber
    exports(True, initialize=True)
    # Delay only the adapter's returned document after a successful local write.
    button('Save As').click()
    rename('Citrine')
    assert exports(True, card_fields={}, maker_fields={}, download=True) == amber
    exports(True, card_fields={}, maker_fields=NEXT_BLUEPRINT, edit_maker=True, finger=1, download=True)
    page.evaluate("""() => {
        const write = Storage.prototype.setItem;
        Storage.prototype.setItem = function(key, raw) {
            write.call(this, key, raw);
            if (!key.startsWith('anitaset.hero-design.v1:')) return;
            Storage.prototype.setItem = write;
            const parse = JSON.parse;
            JSON.parse = function(text, ...args) {
                const record = parse(text, ...args);
                if (text !== raw) return record;
                JSON.parse = parse;
                Object.defineProperty(record, 'then', {configurable: true, value(resolve) {
                    window.releaseCopyAck = () => { delete record.then; resolve(record); };
                }});
                return record;
            };
        };
    }""")
    button('Save Design').click()
    page.wait_for_function("typeof window.releaseCopyAck === 'function'")
    assert button('Saving…').is_visible() and button('Save As').is_enabled()
    button('Save As').click()
    assert exports(True, card_fields={}, maker_fields={}, download=True) == amber
    exports(True, card_fields={}, maker_fields=COPY_BLUEPRINT, edit_maker=True, finger=8, download=True)
    page.evaluate('window.releaseCopyAck()')
    button('Saving…').wait_for(state='detached')
    assert button('Save Design').is_enabled()
    assert exports(True, card_fields={}, maker_fields=COPY_BLUEPRINT, finger=8, download=True) == amber
    open_saved('Citrine')
    button('Discard and Open').click()
    assert exports(False, maker_fields={'Tip size': '4'}, finger=1, download=True) == amber
    assert page.evaluate('k=>localStorage[k]', slot) == original
    open_saved('Amber Updated')
    page.reload()
    if page.get_by_test_id('input-tech-name').is_visible():
        page.get_by_test_id('input-tech-name').fill('Fictional Artist')
        page.get_by_test_id('button-login').click()
    open_saved('Amber Updated')
    assert exports(False, download=True) == amber
    button('New Design').click()
    exports(False)
    open_saved('Sapphire Updated')
    assert page.evaluate('k => localStorage[k]', slot) == original
    records = page.evaluate("Object.entries(localStorage).filter(([k]) => k.startsWith('anitaset.hero-design.v1:'))")
    assert len(records) == 3
    for _, raw in records:
        for maker in (BLUEPRINT, COPY_BLUEPRINT, NEXT_BLUEPRINT):
            assert maker['Set notes'] not in raw and maker['Artist reference link (optional)'] not in raw
    print(f'{len(original.encode())} source bytes preserved; all ten finger recipes and reference links checked')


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
