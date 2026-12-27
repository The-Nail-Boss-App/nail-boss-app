"""Standalone local Chromium check for Studio artwork and Export Center downloads.

Run from the repo root with client dependencies, esbuild, Python Playwright, Pillow
and numpy installed. CHROMIUM_PATH can point at a local browser.
All design data lives in a disposable browser context.
"""
import io
import json
import os
import shutil
import subprocess
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

CLIENT = Path("client").resolve()
ORIGIN = "http://localhost:8181/"
ASSET = "assets/everyday-foils/zebra.webp"


def download(page, scope):
    page.get_by_role("button", name="Export", exact=True).click()
    dialog = page.get_by_role("dialog", name="Export Center")
    assert not dialog.get_by_role("button", name="PNG", exact=True).count()
    assert dialog.get_by_role("button", name="Presentation Designer").get_attribute("aria-pressed") == "true"
    assert dialog.get_by_role("button", name="Original", exact=True).get_attribute("aria-pressed") == "true"
    assert dialog.get_by_role("combobox", name="Background", exact=True).input_value() == "transparent"
    dialog.get_by_label("Artwork").select_option(scope)
    with page.expect_download() as event:
        dialog.get_by_text("Download PNG").click()
    dialog.get_by_label("Close Export Center").click()
    with Image.open(event.value.path()) as image:
        assert image.format == "PNG"
        return image.convert("RGBA")


def compare(reference, image):
    assert reference.size == image.size == (480, 960)
    a, b = [np.asarray(i, dtype=int) for i in (reference, image)]
    opaque = (a[:, :, 3] == 255) & (b[:, :, 3] == 255)
    assert np.max(abs(a[:, :, 3] - b[:, :, 3])) <= 12
    assert np.max(abs(a[opaque] - b[opaque])) <= 12
    for tone in (0, 128, 255):
        bg = Image.new("RGBA", image.size, (tone, tone, tone, 255))
        x, y = [np.asarray(Image.alpha_composite(bg, i), dtype=int) for i in (reference, image)]
        assert np.max(abs(x - y)) <= 12


def test_presentations(page, dialog):
    dialog.get_by_role("button", name="Presentation Designer", exact=True).click()
    dialog.get_by_role("button", name="Customize", exact=True).click()
    preview = dialog.get_by_role("region", name="Presentation preview").locator("canvas")
    preview.wait_for()
    # Invisible captions may not displace an existing arrangement, even at
    # the largest font sizes. Check preview and completed downloads separately.
    title = dialog.get_by_label("Presentation title", exact=True)
    original_title = title.input_value()
    title.fill("   ")
    dialog.get_by_label("Show artist or studio").check()
    artist = dialog.get_by_label("Presentation artist", exact=True)
    original_artist = artist.input_value()
    artist.fill("")
    for transparent in (False, True):
        dialog.get_by_label("Transparent background", exact=True).set_checked(transparent)
        def snapshot():
            with page.expect_download() as event:
                dialog.get_by_text("Download PNG", exact=True).click()
            with Image.open(event.value.path()) as image:
                return preview.evaluate("c => c.toDataURL()"), image.convert("RGBA").tobytes()
        before = snapshot()
        dialog.get_by_label("Design title size", exact=False).fill("150")
        dialog.get_by_label("Artist name size", exact=False).fill("160")
        assert snapshot() == before
        dialog.get_by_label("Design title size", exact=False).fill("100")
        dialog.get_by_label("Artist name size", exact=False).fill("100")
    dialog.get_by_label("Transparent background", exact=True).uncheck()
    artist.fill(original_artist)
    dialog.get_by_label("Show artist or studio").uncheck()
    title.fill(original_title)
    buttons = dialog.get_by_role("group", name="Nail arrangement").get_by_role("button")
    assert buttons.count() == 8
    thumbnails = set()
    for button in buttons.all():
        button.click()
        assert button.get_attribute("aria-pressed") == "true"
        with page.expect_download() as event:
            dialog.get_by_text("Download PNG", exact=True).click()
        with Image.open(event.value.path()) as image:
            assert image.size == (2400, 1500)
            thumbnails.add(image.resize((96, 60)).tobytes())
    assert len(thumbnails) == 8
    dialog.get_by_role("combobox", name="Signature nail", exact=True).select_option("7")
    dialog.get_by_label("Canvas size").select_option("Portrait")
    dialog.get_by_label("Layout name").fill("My spotlight")
    dialog.get_by_text("Save layout", exact=True).click()
    buttons.first.click()
    dialog.get_by_text("My spotlight", exact=True).click()
    assert dialog.get_by_role("combobox", name="Signature nail", exact=True).input_value() == "7"
    assert dialog.get_by_label("Canvas size").input_value() == "Portrait"
    before = preview.evaluate("c => c.toDataURL()")
    box = preview.bounding_box()
    x = box["x"] + box["width"] * (480 - 253) / 960
    y = box["y"] + box["height"] * 605 / 1200
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x + 40, y + 30, steps=5)
    page.mouse.up()
    assert dialog.get_by_label("Horizontal", exact=False).input_value() != "-253"
    dialog.get_by_text("Undo", exact=True).click()
    assert dialog.get_by_label("Horizontal", exact=False).input_value() == "-253"
    dialog.get_by_text("Hide outline", exact=True).click()
    assert preview.evaluate("c => c.toDataURL()") == before
    page.set_viewport_size(dict(width=390, height=844))
    assert preview.is_visible()
    assert dialog.evaluate("el => el.scrollWidth <= el.clientWidth + 1")
    dialog.get_by_text("Delete", exact=True).click()
    dialog.get_by_text("Confirm delete", exact=True).click()
    dialog.get_by_text("Layout removed.", exact=True).wait_for(timeout=5000)
    assert not dialog.get_by_text("My spotlight", exact=True).count()
    dialog.get_by_role("combobox", name="Artwork", exact=True).select_option("single")
    preview.wait_for()
    assert buttons.count() == 0
    dialog.get_by_label("Transparent background", exact=True).check()
    with page.expect_download() as event:
        dialog.get_by_text("Download PNG", exact=True).click()
    with Image.open(event.value.path()) as image:
        assert image.size == (2400, 1500)
        assert image.convert("RGBA").getpixel((0, 0))[3] == 0
    dialog.get_by_role("button", name="Original", exact=True).click()
    dialog.get_by_role("combobox", name="Background", exact=True).select_option("#808080")
    with page.expect_download() as event:
        dialog.get_by_text("Download PNG", exact=True).click()
    with Image.open(event.value.path()) as image:
        assert image.size == (480, 960)
        assert image.convert("RGBA").getpixel((0, 0)) == (128, 128, 128, 255)
    dialog.get_by_role("button", name="Customize", exact=True).click()
    dialog.get_by_role("combobox", name="Artwork", exact=True).select_option("set")
    preview.wait_for()
    assert dialog.get_by_label("Canvas size").input_value() == "Portrait"
    dialog.get_by_label("Layout name").wait_for(timeout=5000)
    assert not dialog.get_by_text("My spotlight", exact=True).count()
    dialog.get_by_role("button", name="Original", exact=True).click()
    assert dialog.get_by_role("combobox", name="Background", exact=True).input_value() == "transparent"


def test_browser(page, folder):
    # Avoid a network server and exercise actual same-origin image fetching.
    routes = {"": '<link rel="stylesheet" href="/desk.css"><main></main><script src="/desk.js"></script>'}

    def respond(route):
        path = route.request.url[len(ORIGIN):]
        if path in routes:
            route.fulfill(content_type="text/html", body=routes[path])
        elif path in ("desk.js", "desk.css"):
            route.fulfill(path=folder / path)
        elif path in (ASSET, "anitaset-logo-secondary.png", "export-textures.webp"):
            route.fulfill(path=CLIENT / "public" / path)
        else:
            route.fulfill(status=404, body="")

    page.context.route("**/*", respond)
    page.goto(ORIGIN)
    page.get_by_label("Finish", exact=True).first.select_option("Cream")
    page.get_by_role("button", name="Save Design", exact=True).click()
    page.wait_for_function("Object.keys(localStorage).some(k=>k.startsWith('anitaset.hero-design.'))")
    key, raw = page.evaluate("Object.entries(localStorage).find(([k])=>k.startsWith('anitaset.hero-design.'))")
    doc = json.loads(raw)
    doc["metadata"]["nailGeometry"] = [dict(shapeId="Square", length=3)] + [{}] * 9
    doc["metadata"]["frenchTips"] = [dict(colorHex="#FFFFFF", tipType="Cream", smileWidth=1, tipHeight=.42)] + [None] * 9
    points = [dict(x=x, y=y) for x, y in [(.15, -1), (.15, 2), (.5, 2), (.5, -1), (.85, -1), (.85, 2)]]
    doc["layers"] = [dict(
        id="test-foil", name="Transfer Foils", type="brush", visible=True, locked=False,
        opacity=1, blendMode="normal", transform=dict(x=0, y=0, scaleX=1, scaleY=1, rotation=0),
        payload=dict(nailId="left-thumb", version=1, kind="anitaset.transfer-foil",
                     color="#111111", width=48, points=points, target="french-tip",
                     settings=dict(foil="everyday-zebra", coverage="full-length", scale=100, x=0, y=0)))]
    page.evaluate("([k,v])=>localStorage.setItem(k,v)", [key, json.dumps(doc)])
    page.reload()
    page.locator('[data-desk-action="diffused"]').click()
    nail = page.locator('[data-export-index="0"]')
    assert nail.locator("[data-printed-transfer] image").count() == 1
    assert nail.locator("[data-diffused-light]").count() >= 1
    ref = page.context.new_page()
    ref.set_viewport_size(dict(width=480, height=960))
    for zoom in [1, 2]:
        if zoom == 2:
            page.get_by_label("Workspace View selector").select_option("full")
            # Prepare the same close-up on every finger before the preview captures the set.
            page.locator("[data-export-index]").evaluate_all("es=>es.forEach(e=>e.setAttribute('viewBox','72.48 -3.52 95.04 367.04'))")
        routes["reference"] = "<style>body{margin:0}svg{display:block;width:480px;height:960px}</style>" + nail.evaluate("e=>e.outerHTML")
        ref.goto(ORIGIN + "reference")
        ref.wait_for_load_state("load")
        reference = Image.open(io.BytesIO(ref.screenshot(omit_background=True))).convert("RGBA")
        single = download(page, "single")
        compare(reference, single)
        print("Testing set", zoom, nail.get_attribute("viewBox"))
        full = download(page, "set")
        assert full.size == (2400, 1920)
        assert single.tobytes() == full.crop((0, 0, 480, 960)).tobytes()
        assert page.locator("[data-export-index]").count() == (10 if zoom == 2 else 1)
    page.get_by_role("button", name="Export", exact=True).click()
    dialog = page.get_by_role("dialog", name="Export Center")
    dialog.get_by_role("button", name="Client Card", exact=True).click()
    dialog.locator(".ec-preview canvas").wait_for()
    def check_layouts(labels):
        buttons = dialog.get_by_role("group", name="Layout", exact=True).get_by_role("button")
        assert buttons.count() == len(labels)
        previews = set()
        for label in labels:
            button = dialog.get_by_role("button", name=label, exact=True)
            button.click()
            assert button.get_attribute("aria-pressed") == "true"
            # Sample the actual document canvas rather than the picker thumbnails.
            fingerprint = dialog.locator(".ec-preview canvas").evaluate("""canvas => {
                const mini = document.createElement('canvas');
                mini.width = mini.height = 64;
                mini.getContext('2d').drawImage(canvas, 0, 0, 64, 64);
                return mini.toDataURL();
            }""")
            previews.add(fingerprint)
        assert len(previews) == len(labels)

    check_layouts(["The Atelier", "The Remix", "The Gold Standard", "After Dark",
                   "The Escape", "The Artisan", "The Glam Edit", "The Studio Standard"])
    dialog.get_by_label("Palette").select_option("lilac")
    dialog.get_by_label("Decorative background").uncheck()
    dialog.get_by_label("Show design details and swatches").uncheck()
    assert not dialog.get_by_label("Appointment").count()
    dialog.get_by_label("Booking link (optional)").fill("javascript:alert(1)")
    assert dialog.get_by_text("Download PDF", exact=True).is_disabled()
    dialog.get_by_label("Booking link (optional)").fill("https://example.com/book")
    dialog.get_by_text("Nail Blueprint", exact=True).click()
    check_layouts(["The Professional", "The Assembly Guide", "The Creative Playbook"])
    assert dialog.get_by_label("Palette").input_value() == "original"
    dialog.get_by_label("Artist reference link (optional)").fill("https://example.com/private")
    dialog.get_by_label("Set notes").fill("Long notes for the artist.\n" * 85)
    dialog.get_by_text("Next", exact=True).click()
    for current, other in [(b"https://example.com/private", b"https://example.com/book"), (b"https://example.com/book", b"https://example.com/private")]:
        with page.expect_download() as event:
            dialog.get_by_text("Download PDF", exact=True).click()
        pdf = event.value.path().read_bytes()
        assert pdf.startswith(b"%PDF") and current in pdf and other not in pdf
        dialog.get_by_text("Client Card", exact=True).click()
        assert dialog.get_by_label("Palette").input_value() == "lilac"
        assert not dialog.get_by_label("Decorative background").is_checked()
        assert dialog.get_by_role("button", name="The Studio Standard").get_attribute("aria-pressed") == "true"
    with page.expect_download() as event:
        dialog.get_by_text("Download PNG", exact=True).click()
    with Image.open(event.value.path()) as image:
        assert image.format == "PNG" and image.size == (1080, 1350)
    test_presentations(page, dialog)
    dialog.get_by_label("Close Export Center").click()
    assert json.loads(page.evaluate("k=>localStorage.getItem(k)", key)) == doc


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
        folder = Path(tmp)
        esbuild = shutil.which("esbuild") or CLIENT / "node_modules/.bin/esbuild"
        subprocess.run([esbuild, "--bundle", "--jsx=automatic", "--loader:.js=jsx",
                        "--loader=jsx", "--outfile=" + str(folder / "desk.js")], cwd=CLIENT,
                       input=b"import {createRoot} from 'react-dom/client';import Studio from './src/nail-design-studio/NailDesignStudio';createRoot(document.querySelector('main')).render(<Studio/>);",
                       check=True)
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        test_browser(browser.new_context(viewport=dict(width=1500, height=950)).new_page(), folder)
        browser.close()
        print("PASS: zebra PNG at 1x and 2x, single and full set, Client Card PNG, PDF links, Blueprint pagination and presentation layouts")
