"""Run against a locally built client with Playwright, Chromium and PyMuPDF."""
import os
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread

import fitz
from playwright.sync_api import sync_playwright, expect


def verify(page):
    button = lambda name: page.get_by_role('button', name=name, exact=True)
    page.get_by_test_id('input-tech-name').fill('Fictional Fit QA')
    page.get_by_test_id('button-login').click()
    page.get_by_label('Workspace View selector', exact=True).select_option('single')
    page.get_by_label('Active nail', exact=True).select_option(label='Left Middle')
    dialog = page.get_by_role('dialog', name='Export Center')

    def open_blueprint():
        button('Export').click()
        button('Nail Blueprint').click()

    def select_finger(name):
        dialog.get_by_label('Blueprint nail').select_option(label=name)

    def download():
        with page.expect_download() as event:
            button('Download PDF').click()
        with fitz.open(event.value.path(), filetype='pdf') as doc:
            return ' '.join(' '.join(p.get_text().split()) for p in doc)

    def shape(value, scope='current'):
        button('Nail Shape').click()
        menu = page.locator('.nail-design-studio__shape-menu')
        menu.get_by_role('combobox').select_option(scope)
        menu.get_by_role('option', name=value, exact=True).click()
        if menu.is_visible():
            button('Nail Shape').click()

    def close():
        dialog.get_by_label('Close Export Center').click()

    shape('Square')
    open_blueprint()
    for name, size in [('Left Middle', '5.5'), ('Right Middle', '000')]:
        select_finger(name)
        dialog.get_by_label('Tip size', exact=True).fill(size)
    button('The Assembly Guide').click()
    text = download()
    for name, value in [('Left Middle', '5.5'), ('Right Middle', '000')]:
        assert name + ' Tip size ' + value in text
        assert text.count('Tip size ' + value) == 2, text
    close()
    shape('Stiletto')
    open_blueprint()
    expect(button('Download PDF')).to_be_disabled()
    group = dialog.get_by_role('group', name='Left Middle', exact=True)
    expect(group).to_contain_text('5.5')
    button('Client Card').click()
    assert 'Tip size' not in download()
    button('Nail Blueprint').click()
    group.get_by_role('button', name='Keep Size').click()
    assert 'Left Middle / Stiletto · 1 in · Tip size 5.5' in download()
    close()
    button('Nail Size').click()
    size = page.get_by_role('dialog', name='Nail Size')
    size.get_by_role('combobox').select_option('current')
    size.get_by_role('button', name='Extendo', exact=True).click()
    button('Nail Size').click()
    open_blueprint()
    expect(button('Download PDF')).to_be_disabled()
    group.get_by_role('button', name='Clear Size').click()
    text = download()
    assert 'Left Middle / Stiletto · 3 in · Bare' in text and 'Tip size 5.5' not in text
    assert 'Right Middle / Almond · 1 in · Tip size 000' in text

    select_finger('Left Middle')
    dialog.get_by_label('Tip size', exact=True).fill('5.5')
    close()
    button('Copy Nail').click()
    button('Paste Nail').click()
    open_blueprint()
    assert 'Left Middle / Stiletto · 3 in · Tip size 5.5' in download()
    close()
    button('Clear Nail').click()
    open_blueprint()
    expect(button('Download PDF')).to_be_disabled()
    close()
    button('Undo').click()
    open_blueprint()
    assert 'Left Middle / Stiletto · 3 in · Tip size 5.5' in download()
    close()
    button('Redo').click()
    open_blueprint()
    expect(button('Download PDF')).to_be_disabled()
    close()
    button('Paste Nail').click()
    page.get_by_role('tab', name='Polish', exact=True).click()
    page.get_by_role('radio', name='Current Nail', exact=True).check()
    page.get_by_label('Finish', exact=True).select_option('Matte')
    button('Apply Polish').click()
    open_blueprint()
    assert 'Left Middle / Stiletto · 3 in · Tip size 5.5 · Matte' in download()
    close()
    page.get_by_label('Workspace View selector', exact=True).select_option('full')
    for name in ('Left Middle', 'Left Ring'):
        page.get_by_role('button', name='Select ' + name, exact=True).click(modifiers=['Control'])
    shape('Square', 'selected')
    open_blueprint()
    expect(group).to_be_visible()
    expect(dialog.get_by_role('group', name='Right Middle', exact=True)).to_have_count(0)
    group.get_by_role('button', name='Keep Size').click()
    assert 'Right Middle / Almond · 1 in · Tip size 000' in download()
    close()
    shape('Stiletto', 'full')
    open_blueprint()
    expect(group).to_be_visible()
    group.get_by_role('button', name='Clear Size').click()
    expect(button('Download PDF')).to_be_disabled()
    dialog.get_by_role('group', name='Right Middle', exact=True).get_by_role('button', name='Keep Size').click()
    text = download()
    assert 'Right Middle / Stiletto · 1 in · Tip size 000' in text and 'Tip size 5.5' not in text


with ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=sys.argv[1])) as server:
    Thread(target=server.serve_forever, daemon=True).start()
    origin = f'http://127.0.0.1:{server.server_port}'
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'))
        page = browser.new_page(viewport={'width': 1500, 'height': 950}, service_workers='block')
        page.route('**/*', lambda r: r.fulfill(json=[]) if r.request.url.startswith(origin + '/api/')
                   else r.continue_() if r.request.url.startswith(origin + '/') else r.abort())
        page.goto(origin)
        verify(page)
        browser.close()
    server.shutdown()
    print('PASS Blueprint named size review, independent Card download and exact PDF recipes')
