"""Run against a production client build using Chromium, Playwright, PyMuPDF, Pillow and Tesseract."""
import io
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

    page.get_by_test_id('input-tech-name').fill('Fictional Artist')
    page.get_by_test_id('button-login').click()
    working = 'Working Draft A91'
    rename(working)
    button('Save Design').click()
    slot = 'anitaset.hero-design.v1:nail-desk-hero'
    page.wait_for_function('k => localStorage[k]', arg=slot)
    original = page.evaluate('k => localStorage[k]', slot)
    card, blueprint = 'Client Card', 'Nail Blueprint'
    dialog = page.get_by_role('dialog', name='Export Center')
    field = dialog.get_by_role('textbox', name='Design title', exact=True)

    def select(panel):
        if not dialog.is_visible():
            button('Export').click()
        button(panel).click()

    def check_heading(image, title):
        buffer = io.BytesIO()
        image.save(buffer, format='PNG')
        words = subprocess.check_output(['tesseract', 'stdin', 'stdout', '--psm', '6'],
                                        input=buffer.getvalue(), stderr=subprocess.DEVNULL).decode().strip()
        if title:
            assert title.split()[0] in words, (title, words)
        else:
            assert not words, words

    def capture(panel, title, slug):
        assert field.input_value() == title
        stem = '-'.join(filter(None, ('AnitaSet', slug, panel.replace(' ', '-'))))
        images = []
        for extension in (['PDF', 'PNG'] if panel == card else ['PDF']):
            with page.expect_download() as event:
                button('Download ' + extension).click()
            file = event.value
            assert file.suggested_filename == stem + '.' + extension.lower(), file.suggested_filename
            if extension == 'PNG':
                with Image.open(file.path()) as image:
                    check_heading(image.crop((80, 166, 1000, 251)), title)
                    images.append(image.convert('RGB').tobytes())
            else:
                with fitz.open(file.path(), filetype='pdf') as document:
                    assert document.metadata['title'] == ' · '.join(filter(None, (title, panel)))
                    assert len(document) >= (2 if panel == blueprint else 1)
                    for sheet in document:
                        box = (40, 83, 500, 125) if panel == card else (33, 80, 413, 116)
                        pixels = sheet.get_pixmap(matrix=fitz.Matrix(2, 2), clip=fitz.Rect(box))
                        check_heading(Image.frombytes('RGB', (pixels.width, pixels.height), pixels.samples), title)
                        images.append(sheet.get_pixmap().samples)
        return images

    for panel in (blueprint, card):
        select(panel)
        capture(panel, working, 'Working-Draft-A91')
    field.fill('')
    blank_card = capture(card, '', '')
    select(blueprint)
    assert field.input_value() == working
    field.fill('')
    blank_blueprint = capture(blueprint, '', '')
    maker, public = 'Atelier / Étude', 'Client / Café'
    field.fill(maker)
    maker_images = capture(blueprint, maker, 'Atelier-Étude')
    assert len(maker_images) == len(blank_blueprint)
    assert all(a != b for a, b in zip(maker_images, blank_blueprint))
    select(card)
    assert capture(card, '', '') == blank_card
    field.fill(public)
    public_images = capture(card, public, 'Client-Café')
    assert all(a != b for a, b in zip(public_images, blank_card))
    dialog.get_by_label('Close Export Center').click()
    select(blueprint)
    assert capture(blueprint, maker, 'Atelier-Étude') == maker_images
    dialog.get_by_label('Close Export Center').click()
    button('Save As').click()
    for panel in (card, blueprint):
        select(panel)
        assert field.input_value() == working + ' Copy'
    field.fill('Private copy')
    dialog.get_by_label('Close Export Center').click()
    open_saved(working)
    button('Discard and Open').click()
    for panel, title in ((card, public), (blueprint, maker)):
        select(panel)
        assert field.input_value() == title
    dialog.get_by_label('Close Export Center').click()
    button('Save As').click()
    select(card)
    field.fill('Copy terms')
    dialog.get_by_label('Close Export Center').click()
    button('Save Design').click()
    page.wait_for_function("Object.keys(localStorage).filter(k=>k.startsWith('anitaset.hero-design.v1:')).length === 2")
    select(card)
    assert field.input_value() == 'Copy terms'
    dialog.get_by_label('Close Export Center').click()
    open_saved(working)
    for panel in (card, blueprint):
        select(panel)
        assert field.input_value() == working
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
    print('PASS: independent titles, PDF pages, PNG, filenames, copy and discard')
