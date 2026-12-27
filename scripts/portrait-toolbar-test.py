"""Run with python3 scripts/portrait-toolbar-test.py client/build and optional CHROMIUM_BIN."""
import json
import os
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread

from playwright.sync_api import expect, sync_playwright


class StaticFiles(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def exercise(page, expanded):
    page.get_by_test_id("input-tech-name").fill("Fictional toolbar check")
    page.get_by_test_id("button-login").tap()
    bar = page.get_by_test_id("nail-design-studio-command-bar")
    sidebar = page.get_by_test_id("app-sidebar")

    touch = page.context.new_cdp_session(page)

    def command(label, check_rail=True):
        button = bar.get_by_role("button", name=label, exact=True)
        # Reveal the control with the same native horizontal pan available to a finger.
        for _ in range(24):
            pane = bar.bounding_box()
            box = button.bounding_box()
            middle = box["x"] + box["width"] / 2
            left, right = pane["x"], pane["x"] + pane["width"]
            if left + 2 <= middle <= right - 2:
                break
            direction = 1 if middle > right else -1
            distance = min(90, pane["width"] * .5)
            start = left + pane["width"] / 2 + direction * distance / 2
            y = pane["y"] + pane["height"] / 2
            for step in range(6):
                touch.send("Input.dispatchTouchEvent", {
                    "type": "touchStart" if step == 0 else "touchMove",
                    "touchPoints": [{"x": start - direction * distance * step / 5, "y": y}],
                })
                page.wait_for_timeout(30)
            touch.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
            # A tap during inertial scrolling can stop the pan without activating.
            bar.evaluate("""async e => {
                let still = 0, previous = e.scrollLeft;
                while (still < 5) {
                    await new Promise(requestAnimationFrame);
                    still = e.scrollLeft === previous ? still + 1 : 0;
                    previous = e.scrollLeft;
                }
            }""")
        box = button.bounding_box()
        center = [box["x"] + box["width"] / 2, box["y"] + box["height"] / 2]
        assert button.evaluate("(b, p) => b.contains(document.elementFromPoint(...p))", center), (label, center)
        if check_rail:
            expect(sidebar).to_have_attribute("data-sidebar-mode", "expanded" if expanded else "collapsed")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.touchscreen.tap(*center)

    command("Save Design", check_rail=False)
    slot = "anitaset.hero-design.v1:nail-desk-hero"
    page.wait_for_function("key => localStorage.getItem(key)", arg=slot)
    original = page.evaluate("key => localStorage.getItem(key)", slot)
    def saved_documents():
        return page.evaluate("""Object.fromEntries(Object.entries(localStorage)
            .filter(([key]) => key.startsWith('anitaset.hero-design.v1:')))""")

    documents = saved_documents()
    name = json.loads(original)["metadata"]["name"]

    def settle_rail():
        sidebar.evaluate("""async e => {
            await new Promise(requestAnimationFrame);
            await new Promise(requestAnimationFrame);
            await Promise.all(e.getAnimations().map(a => a.finished));
        }""")

    def set_rail():
        settle_rail()
        # Touch login can leave a synthesized mouse hover on the rail.
        # Establish both starting states before testing actual touch gestures.
        if not expanded and sidebar.get_attribute("data-sidebar-mode") != "collapsed":
            page.mouse.move(page.viewport_size["width"] - 8, 12)
            settle_rail()
        if expanded and sidebar.get_attribute("data-sidebar-mode") != "expanded":
            sidebar.get_by_alt_text("AnitaSet").tap()
        expect(sidebar).to_have_attribute("data-sidebar-mode", "expanded" if expanded else "collapsed")
        settle_rail()

    def pick_original():
        set_rail()
        command("Open Saved Design")
        page.get_by_role("dialog").get_by_role("button", name=name, exact=True).tap()

    pick_original()
    expect(page.get_by_role("dialog")).to_have_count(0)
    set_rail()
    command("Save As")
    expect(bar.get_by_text(name + " Copy", exact=True)).to_be_visible()
    pick_original()
    page.get_by_role("button", name="Keep Editing").tap()
    expect(bar.get_by_text(name + " Copy", exact=True)).to_be_visible()
    pick_original()
    page.get_by_role("button", name="Discard and Open").tap()
    expect(bar.get_by_text(name, exact=True)).to_be_visible()
    set_rail()
    command("Export")
    expect(page.get_by_role("dialog")).to_contain_text("Export Center")
    assert saved_documents() == documents
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(StaticFiles, directory=sys.argv[1])) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        origin = f"http://127.0.0.1:{server.server_port}"
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_BIN"))
            for width, height in [(360, 800), (393, 727), (412, 915)]:
                for expanded in (False, True):
                    context = browser.new_context(viewport={"width": width, "height": height},
                                                  device_scale_factor=2.75, has_touch=True,
                                                  is_mobile=True, service_workers="block")
                    context.route("**/*", lambda r: r.fulfill(json=[]) if r.request.url.startswith(origin + "/api/")
                                  else r.continue_() if r.request.url.startswith(origin + "/") else r.abort())
                    page = context.new_page()
                    page.goto(origin)
                    exercise(page, expanded)
                    print(width, height, "expanded" if expanded else "collapsed", "passed", flush=True)
                    context.close()
            browser.close()
        server.shutdown()
