import React, { act } from "react";
import { createRoot } from "react-dom/client";
import PolishBottle from "./PolishBottle";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

test("Muse isolates finishes, labels, selection and paint servers across a rack", () => {
  const host = document.createElement("div");
  const root = createRoot(host);
  const pick = jest.fn();
  const finishes = ["Cream", "Jelly", "Matte", "Glass", "Chrome-ready", "Chrome", "Glitter", "Glitter", "Milky"];
  try {
    act(() => root.render(<>
      {finishes.map((finish, i) => <PolishBottle key={i} polishType={finish} selected={i === 1}
        colorHex="#B48ECF" onClick={() => pick(i)} />)}
      <PolishBottle size="medium" label="Active polish" finish="Glitter" glitterDensity={0} />
    </>));
    const buttons = [...host.querySelectorAll("button")];
    expect(buttons).toHaveLength(finishes.length);
    buttons.forEach((button, i) => {
      const svg = button.querySelector("svg");
      expect(button.getAttribute("aria-label")).toContain(finishes[i]);
      expect(svg.classList.contains("is-selected")).toBe(i === 1);
      expect(svg.querySelector("image").getAttribute("href")).toBe("/anitaset-logo-main.png");
      expect(svg.querySelector('[data-bottle-layer="polish-content"]').getAttribute("fill")).toBe("#B48ECF");
      expect(!!svg.querySelector('[data-bottle-layer="meniscus"]')).toBe(i === 1);
      expect(!!svg.querySelector('[data-bottle-layer="frost"]')).toBe(i === 2);
      expect(!!svg.querySelector("[data-bottle-material-layer] circle")).toBe(finishes[i] === "Glitter");
      for (const [, id] of svg.innerHTML.matchAll(/url\(#([^)]+)\)/g)) {
        expect(svg.querySelector('[id="' + id + '"]')).toBeTruthy();
      }
    });
    const ids = [...host.querySelectorAll("[id]")].map(el => el.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(host.querySelector('[aria-label="Active polish"] [data-bottle-material-layer]')).toBeNull();
    act(() => buttons[7].click());
    expect(pick).toHaveBeenCalledWith(7);
  } finally {
    act(() => root.unmount());
  }
});
