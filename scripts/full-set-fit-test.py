"""Run from the repository root with client npm dependencies, Python 3 and Playwright.
Install the browser with python3 -m playwright install chromium, or set CHROMIUM_BIN
to a compatible Chromium executable. Builds the current client in a temporary directory.
"""
import os
import subprocess
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread

from playwright.sync_api import sync_playwright


class StaticFiles(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def measure(page):
    return page.get_by_test_id("nail-stage-container").evaluate("""async desk => {
        const frame = () => new Promise(requestAnimationFrame);
        await frame();
        await Promise.all(desk.getAnimations({subtree: true}).map(a => a.finished));
        const bounds = desk.getBoundingClientRect();
        const left = bounds.left + desk.clientLeft;
        const top = bounds.top + desk.clientTop;
        return Array.from(desk.querySelectorAll('[data-hero-lighting-layer="full-surface-depth"]'), path => {
            const r = path.getBoundingClientRect();
            return {x: r.x, y: r.y, width: r.width, height: r.height,
                clearance: Math.min(r.left-left, left+desk.clientWidth-r.right,
                                    r.top-top, top+desk.clientHeight-r.bottom)};
        });
    }""")


def check_high_zoom_pan(page, baseline):
    for _ in range(6):
        page.get_by_role("button", name="Zoom in", exact=True).click()
    assert page.get_by_label("Zoom level").inner_text() == "250%"
    for before, after in zip(baseline, measure(page), strict=True):
        for key in ("width", "height"):
            assert abs(after[key] - 2.5 * before[key]) < 0.5

    # Bring each initially hidden part of each silhouette into the visible desk.
    # Hit-test just inside the contour to avoid antialiasing at the exact boundary.
    desk = page.get_by_test_id("nail-stage-container")
    seen = set()
    for attempt in range(80):
        state = desk.evaluate("""desk => {
            const d = desk.getBoundingClientRect();
            const left = Math.max(0, d.left) + 8, right = Math.min(innerWidth, d.right) - 8;
            const top = Math.max(0, d.top) + 8, bottom = Math.min(innerHeight, d.bottom) - 8;
            const paths = desk.querySelectorAll('[data-hero-lighting-layer="full-surface-depth"]');
            const points = Array.from(paths).flatMap(path => {
                const r = path.getBoundingClientRect(), length = path.getTotalLength();
                return Array.from({length: 32}, (_, i) => {
                    const q = path.getPointAtLength(length*i/32).matrixTransform(path.getScreenCTM());
                    const x = q.x*0.99 + (r.left+r.width/2)*0.01;
                    const y = q.y*0.99 + (r.top+r.height/2)*0.01;
                    return [x, y, path.ownerSVGElement.contains(document.elementFromPoint(x,y))];
                });
            });
            return {left, right, top, bottom, points};
        }""")
        points = state["points"]
        assert len(points) == 320
        seen.update(i for i, (_, _, visible) in enumerate(points) if visible)
        if len(seen) == len(points):
            assert attempt > 0, "fixture must require a real pan"
            return
        x, y, _ = next(point for i, point in enumerate(points) if i not in seen)
        cx = (state["left"] + state["right"]) / 2
        cy = (state["top"] + state["bottom"]) / 2
        end_x = max(state["left"], min(state["right"], cx + cx - x))
        end_y = max(state["top"], min(state["bottom"], cy + cy - y))
        page.mouse.move(cx, cy)
        page.mouse.down()
        page.mouse.move(end_x, end_y, steps=4)
        page.mouse.up()
        measure(page)  # Wait for the stage transform to settle.
    raise AssertionError(f"250% pan exposed only {len(seen)}/{len(points)} contour samples")


def check(browser, base, width, height):
    page = browser.new_page(viewport={"width": width, "height": height})
    try:
        def local_only(route):
            if not route.request.url.startswith(base + "/"):
                route.abort()
            elif route.request.url.startswith(base + "/api/"):
                route.fulfill(json=[])
            else:
                route.continue_()

        page.route("**/*", local_only)
        page.goto(base)
        page.get_by_test_id("input-tech-name").fill("Fixture Artist")
        page.get_by_test_id("button-login").click()
        page.get_by_role("button", name="Nail Shape", exact=True).click()
        page.get_by_role("option", name="Square", exact=True).click()
        page.get_by_label("Workspace View selector", exact=True).select_option("full")
        reset = page.get_by_role("button", name="Fit to View", exact=True)
        reset.click()
        baseline = measure(page)
        assert len(baseline) == 10
        page.get_by_role("button", name="Zoom in", exact=True).click()
        zoomed = measure(page)
        assert len(zoomed) == 10
        for index, (before, after) in enumerate(zip(baseline, zoomed)):
            for key in ("width", "height"):
                assert before[key] > 0 and abs(after[key] - 1.25 * before[key]) < 0.5, (index, key, after)
            for key in ("x", "y"):
                offset = after[key] - zoomed[0][key]
                assert abs(offset - 1.25 * (before[key] - baseline[0][key])) < 0.5, (index, key, offset)
            assert before["clearance"] >= 0 and after["clearance"] >= 0, (
                f"{width}x{height}, Square slot {index+1}, 125% clearance {after['clearance']:.2f}px")
        reset.click()
        restored = measure(page)
        assert len(restored) == 10
        for before, after in zip(baseline, restored):
            assert all(abs(before[key] - after[key]) < 0.5 for key in before)
        print(f"{width}x{height}: all ten Square paths fit at 125% and reset")
        check_high_zoom_pan(page, baseline)
        reset.click()
        for before, after in zip(baseline, measure(page), strict=True):
            assert all(abs(before[key] - after[key]) < 0.5 for key in before)
        print(f"{width}x{height}: 250% pan reached all 320 contour samples and reset")
    finally:
        page.close()


def main():
    with TemporaryDirectory() as directory:
        build = Path(directory) / "client"
        subprocess.run(["npm", "run", "build", "--prefix", "client"], check=True,
                       env={**os.environ, "BUILD_PATH": str(build)})
        with ThreadingHTTPServer(("127.0.0.1", 0), partial(StaticFiles, directory=build)) as server:
            Thread(target=server.serve_forever, daemon=True).start()
            try:
                with sync_playwright() as playwright:
                    browser = playwright.chromium.launch(executable_path=os.environ.get("CHROMIUM_BIN"))
                    try:
                        for width, height in [(1440, 900), (1024, 768)]:
                            check(browser, f"http://127.0.0.1:{server.server_port}", width, height)
                    finally:
                        browser.close()
            finally:
                server.shutdown()


if __name__ == "__main__":
    main()
