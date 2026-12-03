// Local storage writes block painting. Give the pending state a frame before
// writing, with a fallback for tabs where animation frames are throttled.
export function waitForDeskPaint() {
  if (document.hidden) return Promise.resolve();
  return new Promise(resolve => {
    let frame;
    const timer = window.setTimeout(() => {
      window.cancelAnimationFrame(frame);
      resolve();
    }, 100);
    frame = window.requestAnimationFrame(() => {
      frame = window.requestAnimationFrame(() => {
        window.clearTimeout(timer);
        resolve();
      });
    });
  });
}
