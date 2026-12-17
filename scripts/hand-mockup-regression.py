"""HM-02. Run from the repo root with client dependencies, esbuild, Pillow
and Python Playwright. Set CHROMIUM_PATH to override the default executable.
Only temporary storage and local assets are used.
"""
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile

from PIL import Image
from playwright.sync_api import sync_playwright

CLIENT = Path("client").resolve()
ORIGIN = "http://localhost:8181/"
ASSET = "assets/everyday-foils/zebra.webp"
def test_browser(page, folder):
    # Avoid a network server and exercise actual same-origin image fetching.
    routes = {"": '<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/desk.css"><main></main><script src="/desk.js"></script>'}

    def respond(route):
        path = route.request.url[len(ORIGIN):]
        if path in routes:
            route.fulfill(content_type="text/html", body=routes[path])
        elif path in ("desk.js", "desk.css"):
            route.fulfill(path=folder / path)
        elif path.startswith("gems/") or path in ("nail-check.webp","nail-check-variants.webp",ASSET, "anitaset-logo-secondary.png", "export-textures.webp"):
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
    doc["metadata"]["frenchTips"] = [dict(colorHex="#FFFFFF", tipType="Cream", smileWidth=1, tipHeight=.42)] * 10
    points = [dict(x=x, y=y) for x, y in [(.15, -1), (.15, 2), (.5, 2), (.5, -1), (.85, -1), (.85, 2)]]
    doc["layers"] = [dict(
        id="test-foil", name="Transfer Foils", type="brush", visible=True, locked=False,
        opacity=1, blendMode="normal", transform=dict(x=0, y=0, scaleX=1, scaleY=1, rotation=0),
        payload=dict(nailId="left-thumb", version=1, kind="anitaset.transfer-foil",
                     color="#111111", width=48, points=points, target="french-tip",
                     settings=dict(foil="everyday-zebra", coverage="full-length", scale=100, x=0, y=0)))]
    doc["metadata"]["nailGeometry"] = [dict(shapeId="Square", length=3)] * 10
    pieces = ["hardware-dome-stud", "gem-emerald-cut", "hardware-open-hoop",
              "rhinestone-clear-round", "hardware-pyramid-stud"]
    for i, finger in enumerate(["thumb", "index", "middle", "ring", "pinky"]):
        doc["layers"].append(dict(
            id="raised"+str(i), name=pieces[i], type="sticker", visible=True,
            locked=False, opacity=1, blendMode="normal",
            transform=dict(x=.96 if i%2 == 0 else .04, y=.98 if i == 2 else .87,
                           scaleX=.55, scaleY=.55, rotation=0),
            payload=dict(kind="anitaset.sticker", version=1, assetId=pieces[i],
                         target="french-tip", nailId="left-"+finger)))
    page.evaluate("([k,v])=>localStorage.setItem(k,v)", [key, json.dumps(doc)])
    page.reload()
    page.set_viewport_size(dict(width=360, height=780))
    page.get_by_role("button", name="Export", exact=True).tap()
    dialog = page.get_by_role("dialog", name="Export Center")
    dialog.get_by_text("Hand Mockups").tap()
    preview = dialog.locator('canvas[width="2244"]')
    preview.wait_for()
    def choose(name):
        control = dialog.get_by_role("button", name=name, exact=True)
        control.tap()
        assert control.get_attribute("aria-pressed") == "true"
        preview.wait_for()
        page.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))")

    assert dialog.get_by_role("button", name="Medium").get_attribute("aria-pressed") == "true"
    assert dialog.get_by_role("button", name="Skin tone 6").get_attribute("aria-pressed") == "true"
    assert dialog.get_by_role("group", name="Skin tone").get_by_role("button").count() == 10
    samples = set()
    for model in ("Slender", "Medium", "Full"):
        choose(model)
        for tone in range(1, 11):
            choose(f"Skin tone {tone}")
            # Compare actual preview pixels with decoded PNG bytes without
            # transporting the entire 6-megapixel preview through Playwright.
            digest = preview.evaluate("""async c => {
              const ctx = c.getContext('2d');
              const data = ctx.getImageData(0, 0, c.width, c.height).data;
              return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', data)));
            }""")
            samples.add(bytes(digest))
            with page.expect_download() as event:
                dialog.get_by_text("Download PNG").tap()
            with Image.open(event.value.path()) as im:
                assert im.size == (2244, 2804)
                assert hashlib.sha256(im.convert("RGBA").tobytes()).digest() == bytes(digest)
        print("PASS", model, "10 preview/download pairs", flush=True)
    assert len(samples) == 30
    choose("Medium")
    choose("Skin tone 6")
    assert page.locator('[data-export-index][data-nail-length="3"]').count() == 10
    assert page.locator("[data-sticker-id]").count() == 5
    assert not dialog.locator("details").evaluate("e=>e.open")
    dialog.get_by_text("More Options").tap()
    select = dialog.get_by_role("combobox", name="Nail bed width")
    assert select.input_value() == "Standard"
    results = {}
    for w, h, bed in [(320,568,"Narrow"), (360,780,"Standard"), (390,844,"Wide"),
                      (430,932,"Extra Wide"), (844,390,"Standard")]:
        page.set_viewport_size(dict(width=w,height=h))
        select.select_option(bed)
        assert dialog.evaluate("e=>e.scrollWidth<=e.clientWidth+1")
        assert preview.is_visible()
        assert dialog.get_by_text("Download PNG").bounding_box()["y"] < h
        with page.expect_download() as event:
            dialog.get_by_text("Download PNG").tap()
        with Image.open(event.value.path()) as im:
            assert im.format == "PNG" and im.size == (2244, 2804)
            pixels = im.resize((200,250)).tobytes()
            assert results.setdefault(bed,pixels) == pixels
        print("PASS", w, h, bed, flush=True)
    assert len(set(results.values())) == 4
    dialog.get_by_text("Presentation Designer", exact=True).first.tap()
    assert dialog.get_by_role("combobox", name="Background", exact=True).input_value() == "transparent"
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
        test_browser(browser.new_context(has_touch=True,is_mobile=True,viewport=dict(width=1500, height=950)).new_page(), folder)
        browser.close()
        print("PASS: HM-02")
