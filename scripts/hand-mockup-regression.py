"""HM-09. Run from the repo root with client dependencies, esbuild, Pillow
and Python Playwright. Set CHROMIUM_PATH to override the default executable.
Only temporary storage and local assets are used.
"""
import base64
import io
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile

from PIL import Image, ImageChops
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
        elif path.startswith(("gems/","mockups/")) or path in ("nail-check.webp",ASSET, "anitaset-logo-secondary.png", "export-textures.webp"):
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
    dialog.get_by_text("Hand & Toe Mockups").tap()
    preview = dialog.locator('canvas[width="2244"]')
    preview.wait_for()
    assert page.locator('[data-export-index][data-nail-length="3"]').count() == 10
    assert page.locator("[data-sticker-id]").count() == 5
    assert dialog.get_by_role("combobox", name="Pose", exact=True).input_value() == "check"
    assert dialog.get_by_label("Hand model").input_value() == "adult"
    assert dialog.get_by_label("Tone 04").get_attribute("aria-pressed") == "true"
    assert not dialog.get_by_label("Nail bed width").count()
    results = set()
    def verify(label):
        preview.wait_for()
        assert dialog.evaluate("e=>e.scrollWidth<=e.clientWidth+1")
        assert preview.is_visible()
        assert dialog.get_by_text("Download PNG").bounding_box()["y"] < page.viewport_size["height"]
        before = preview.evaluate("c=>c.toDataURL().split(',')[1]")
        with page.expect_download() as event:
            dialog.get_by_text("Download PNG").tap()
        with Image.open(event.value.path()) as im, Image.open(io.BytesIO(base64.b64decode(before))) as shown:
            assert im.format == "PNG" and im.size == (2244, 2804)
            assert im.convert('RGBA').tobytes() == shown.convert('RGBA').tobytes()
            pixels = im.resize((160,200)).tobytes()
            assert pixels not in results
            results.add(pixels)
        print("PASS preview = PNG", label, page.viewport_size, flush=True)

    for w, h, model in [(320,568,"adult"), (360,780,"kids"), (390,844,"masculine"), (430,932,"mature")]:
        page.set_viewport_size(dict(width=w,height=h))
        dialog.get_by_label("Hand model").select_option(model)
        verify(model)
    page.set_viewport_size(dict(width=844,height=390))
    for pose in ["flat","compact","perfume","clutch"]:
        dialog.get_by_role("combobox", name="Pose", exact=True).select_option(pose)
        verify(pose)
    page.set_viewport_size(dict(width=390,height=844))
    dialog.get_by_text("Pedicure",exact=True).tap()
    assert dialog.get_by_role("combobox", name="Pose", exact=True).input_value()=="both"
    verify("both")
    for pose in ["single","close"]:
        dialog.get_by_role("combobox", name="Pose", exact=True).select_option(pose)
        verify(pose)
    dialog.get_by_label("Studio artwork").select_option("1")
    verify("right big toe")
    dialog.get_by_text("Mani-Pedi",exact=True).tap()
    dialog.get_by_label("Studio artwork").select_option("0")
    verify("combo")
    dialog.get_by_text("Manicure",exact=True).tap()
    assert dialog.get_by_role("combobox", name="Pose", exact=True).input_value()=="check"
    dialog.get_by_label("Hand model").select_option("adult")
    for tone in [1,2,3,5,6]:
        dialog.get_by_label(f"Tone 0{tone}").tap()
        verify(f"Tone 0{tone}")
    assert len(results)==18
    dialog.get_by_text("Presentation Designer", exact=True).first.tap()
    assert dialog.get_by_role("combobox", name="Background", exact=True).input_value() == "transparent"
    assert json.loads(page.evaluate("k=>localStorage.getItem(k)", key)) == doc
    check_sheer_export(page, key, doc)

def check_sheer_export(page, key, doc):
    """A second shadow-only broad pass must not change any downloaded color."""
    cream = dict(name="QA blue", colorHex="#34579B", finish="Cream", opacity=1, viscosity=.62, shine=.68)
    jelly = dict(cream, name="QA berry", colorHex="#B50E48", finish="Jelly", opacity=.38, translucency=.72)
    doc["metadata"].update(polishFormulations=[jelly] + [cream] * 9, activePolishFormulation=jelly,
                           defaultNailPolish=cream, unpaintedNails=[],
                           nailGeometry=[dict(shapeId="Stiletto", length=n) for n in (3, 1, 2, 1, 2) * 2])
    doc["nail"]["effect"] = dict(id="Jelly", version="1", parameters=dict(baseColor="#B50E48", opacity=.38, translucency=.72))
    # Put a raised clear gem off-center on the extended Jelly thumb.
    gem = next(layer for layer in doc["layers"] if layer["id"] == "raised3")
    gem["payload"].update(nailId="left-thumb", target="whole-nail")
    gem["transform"].update(x=.72, y=.42, rotation=35)
    raw = json.dumps(doc)
    page.evaluate("([k,v])=>localStorage.setItem(k,v)", [key, raw])
    page.reload()
    page.set_viewport_size(dict(width=390, height=844))
    page.get_by_role("button", name="Export", exact=True).tap()
    dialog = page.get_by_role("dialog", name="Export Center")
    dialog.get_by_text("Hand & Toe Mockups").tap()
    preview = dialog.locator('canvas[width="2244"]')
    preview.wait_for()

    def download():
        with page.expect_download() as event:
            dialog.get_by_text("Download PNG").tap()
        with Image.open(event.value.path()) as image:
            return image.convert("RGB")

    actual = download()
    preview_png = preview.evaluate("c=>c.toDataURL().split(',')[1]")
    with Image.open(io.BytesIO(base64.b64decode(preview_png))) as image:
        assert actual.tobytes() == image.convert("RGB").tobytes()

    # An independent shadow-only control: during this download displace the
    # caster in device coordinates and bring just its shadow back. The contact
    # pass, hand, placements, artwork and logo are drawn by the normal path.
    page.evaluate("""() => {
      const original = CanvasRenderingContext2D.prototype.drawImage;
      window.shadowCalls = { broad: 0, contact: 0 };
      window.shadowProfiles = [];
      CanvasRenderingContext2D.prototype.drawImage = function(image, ...args) {
        if (this.canvas.width !== 2244 || args.length !== 8) return original.call(this, image, ...args);
        if (this.shadowBlur === 6) window.shadowCalls.contact++;
        if (this.shadowBlur !== 24) return original.call(this, image, ...args);
        window.shadowCalls.broad++;
        const [x,y,w,h] = args;
        const ctx = image.getContext('2d');
        window.shadowProfiles.push([.09, .80].map(t =>
            ctx.getImageData(x + w/2, y + h*t, 1, 1).data[3]));
        this.save();
        const m = this.getTransform();
        m.e -= 4096;
        this.setTransform(m);
        this.shadowOffsetX += 4096;
        try { return original.call(this, image, ...args); } finally { this.restore(); }
      };
    }""")
    reference = download()
    assert page.evaluate("window.shadowCalls") == dict(broad=5, contact=5)
    for root, tip in page.evaluate("window.shadowProfiles"):
        assert tip > 0 and root < tip * .25, (root, tip)
    extrema = ImageChops.difference(actual, reference).getextrema()
    assert max(high for _, high in extrema) <= 2, extrema
    assert page.evaluate("k=>localStorage.getItem(k)", key) == raw
    print("PASS: mixed-length Jelly and Cream, raised clear gem, both shadows and one color pass")

    check_local_finishes(page, key, doc)


def check_local_finishes(page, key, doc):
    """Probe the mockup reflection independently of the underlying Studio art."""
    cream = dict(name="Sapphire", colorHex="#284792", finish="Cream", opacity=1, viscosity=.62, shine=.68)
    matte = dict(cream, finish="Matte")
    doc["metadata"].update(polishFormulations=[cream, matte, cream, matte, cream] * 2,
                           activePolishFormulation=cream, defaultNailPolish=cream,
                           nailGeometry=[dict(shapeId="Square", length=3)] * 10)
    doc["nail"]["effect"] = dict(id="Solid", version="1", parameters=dict(baseColor="#284792"))
    gem = next(layer for layer in doc["layers"] if layer["id"] == "raised3")
    doc["layers"] = [gem]
    for finger, finish in [("thumb", "matte"), ("index", "gloss")]:
        doc["layers"].append(dict(
            id="coat-" + finger, name="Top Coat", type="brush", visible=True,
            locked=False, opacity=1, blendMode="normal",
            transform=dict(x=0, y=0, scaleX=1, scaleY=1, rotation=0),
            payload=dict(nailId="left-" + finger, version=1, kind="anitaset.top-coat",
                         color="#ffffff", width=42, points=[dict(x=.3, y=.25), dict(x=.3, y=.65)],
                         settings=dict(finish=finish))))
    raw = json.dumps(doc)
    page.evaluate("([k,v])=>localStorage.setItem(k,v)", [key, raw])
    page.reload()
    page.get_by_role("button", name="Export", exact=True).tap()
    dialog = page.get_by_role("dialog", name="Export Center")
    dialog.get_by_text("Hand & Toe Mockups").tap()
    preview = dialog.locator('canvas[width="2244"]')
    preview.wait_for()
    assert page.locator('[data-artwork-layer^="coat-"]').count() >= 2

    # Capture the very same nail tiles drawn to the preview and to the download.
    # Neutral gray disables the baked highlight. White reveals coverage even
    # where the baked softbox would be dark. Neither changes Studio material.
    page.evaluate("""() => {
        window.probes = [];
        const proto = CanvasRenderingContext2D.prototype;
        const draw = proto.drawImage;
        proto.drawImage = function(img, ...args) {
            if (img.src?.endsWith('/mockups/light.png') && window.probeLight) {
                this.fillStyle = window.probeLight;
                return this.fillRect(...args);
            }
            if (this.canvas.width === 2244 && this.shadowBlur === 6 && args.length === 8) {
                const [x,y,w,h] = args;
                const ctx = img.getContext('2d');
                if (!window.probes.length) {
                    window.depth = [.01, .15, .88, .992].map(t =>
                        [...ctx.getImageData(x + w/2, y + h*t, 1, 1).data]);
                }
                window.probes.push([.30, .72].map(u =>
                    [...ctx.getImageData(x + w*u, y + h*.45, 1, 1).data]));
            }
            return draw.call(this, img, ...args);
        };
    }""")
    for model, pose in [('adult', 'check'), ('kids', 'check'), ('adult', 'close')]:
        if pose == 'close':
            dialog.get_by_text("Pedicure", exact=True).tap()
            dialog.get_by_role("combobox", name="Pose", exact=True).select_option("close")
        else:
            dialog.get_by_label("Hand model").select_option(model)
        preview.wait_for()
        def sample(color):
            page.evaluate("color=>{window.probeLight=color;window.probes=[]}", color)
            # Switching artwork forces a fresh fit without changing the saved set.
            dialog.get_by_label("Studio artwork").select_option("1")
            preview.wait_for()
            page.evaluate("window.probes=[]")
            dialog.get_by_label("Studio artwork").select_option("0")
            preview.wait_for()
            return page.evaluate("window.probes")
        dark, bright = sample('#858585'), sample('white')
        if model == 'adult' and pose == 'check':
            root, bed, surface, tip = page.evaluate("window.depth")
            # The same opaque blue lacquer should darken at both ends
            # without shortening the nail or cutting out the cuticle.
            assert root[2] < bed[2] and tip[2] < surface[2], (root, bed, surface, tip)
            assert min(pixel[3] for pixel in (root, bed, surface, tip)) >= 250
        expected = [[False, True], [True, False], [True, True], [False, False], [True, True]]
        if pose == "close":
            expected = expected[:1]
        assert len(dark) == len(bright) == len(expected), (model, pose, dark, bright)
        for a, b, flags in zip(dark, bright, expected):
            for before, after, glossy in zip(a, b, flags):
                assert before[3] == after[3] and before[3] > 0
                assert (after[0] - before[0] > 20 if glossy else after == before), (before, after, glossy)
        shown = preview.evaluate("c=>c.toDataURL().split(',')[1]")
        with page.expect_download() as event:
            dialog.get_by_text("Download PNG").tap()
        with Image.open(event.value.path()) as saved, Image.open(io.BytesIO(base64.b64decode(shown))) as view:
            assert saved.convert("RGBA").tobytes() == view.convert("RGBA").tobytes()
        print("PASS selective matte and gloss", model, pose, flush=True)
    assert page.evaluate("k=>localStorage.getItem(k)", key) == raw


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
        print("PASS: HM-09 through HM-11")
