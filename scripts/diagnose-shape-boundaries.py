"""Measure deferred Duck/Lipstick boundary debt, separately from qualification.

Use the Playwright/Chromium setup documented in full-set-fit-test.py. A change
in the observed mismatch is reported for investigation when Duck work resumes
or a user-facing issue is reproduced. No saved design is modified.
"""
import json
import os
import subprocess

from playwright.sync_api import sync_playwright


PROBE = """
import {
  buildNailPath, normalizedToSvg, isPointInsideNailSilhouette,
  projectPointInsideNailSilhouette,
} from './client/src/design-studio/blueprint.js';

const cases = {
  Lipstick: [[.4,.98], [.28,.02], [.15,.14], [.5,.5]],
  Duck: [[.4,.98], [.15,.99], [.6,.98], [.20,.61], [.205,.61], [.5,.5]],
};
const results = Object.entries(cases).map(([shape, points]) => {
  const nail = { shape, width: .52, length: .56 };
  const samples = points.map(([x, y]) => {
    const point = {x, y};
    return {point, svg: normalizedToSvg(point, nail),
      hit: isPointInsideNailSilhouette(point, nail),
      projected: projectPointInsideNailSilhouette(point, nail)};
  });
  return {shape, path: buildNailPath(shape, nail), samples};
});
console.log(JSON.stringify(results));
"""


def main():
    cases = json.loads(subprocess.check_output(
        ["node", "--input-type=module", "-e", PROBE], text=True))
    mismatches = 0
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM_BIN"))
        page = browser.new_page()
        page.set_content('<svg xmlns="http://www.w3.org/2000/svg"><path/></svg>')
        for case in cases:
            path = page.locator("path")
            path.evaluate("(path, d) => path.setAttribute('d', d)", case["path"])
            for sample in case["samples"]:
                filled = path.evaluate(
                    "(path, p) => path.isPointInFill(new DOMPoint(p.x, p.y))", sample["svg"])
                point = sample["point"]
                mismatch = sample["hit"] != filled
                mismatches += mismatch
                print(case["shape"], point, "legacy hit", sample["hit"], "SVG fill", filled,
                      "projected", sample["projected"], "MISMATCH" if mismatch else "agree")
        browser.close()
    print(f"{mismatches} measured mismatches among the pinned samples (accepted boundary debt).")


if __name__ == "__main__":
    main()
