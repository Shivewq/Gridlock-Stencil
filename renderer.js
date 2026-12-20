'use strict';

function createStencilRenderer() {
  let layer = null;
  let previous = null;
  const transform = new DOMMatrix();

  function remove() {
    layer?.host.remove();
    layer = previous = null;
  }

  function createLayer(canvas, art) {
    const host = document.createElement('div');
    host.id = 'gridlock-layer';
    host.setAttribute('aria-hidden', 'true');
    host.style.cssText = 'position:absolute;inset:0;overflow:hidden;pointer-events:none!important;';
    const surface = document.createElement('canvas');
    surface.style.cssText = 'display:block;width:100%;height:100%;image-rendering:pixelated;pointer-events:none!important;';
    host.attachShadow({ mode: 'closed' }).append(surface);
    const ctx = surface.getContext('2d');
    canvas.after(host);
    return { host, ctx, pattern: ctx.createPattern(art, 'repeat') };
  }

  function prepare(ctx, view) {
    const { canvas } = ctx;
    // A backing-size change already clears the canvas and resets its state.
    if (canvas.width !== view.pixelsX || canvas.height !== view.pixelsY) {
      if (canvas.width !== view.pixelsX) canvas.width = view.pixelsX;
      if (canvas.height !== view.pixelsY) canvas.height = view.pixelsY;
    } else if (previous) {
      ctx.clearRect(previous.x, previous.y, previous.width, previous.height);
    }
    ctx.imageSmoothingEnabled = false;
  }

  function draw(view, state) {
    const { anchor, art, hidden, test, opacity, grid } = state;
    if (!anchor || hidden || !view?.canvas.isConnected || view.tilted) return remove();
    const rect = StencilGrid.bounds(view, anchor, art);
    if (!rect) return remove();

    layer ??= createLayer(view.canvas, art);
    const { ctx, pattern } = layer;
    prepare(ctx, view);

    transform.a = view.scale * rect.sx;
    transform.d = view.scale * rect.sy;
    transform.e = rect.left * rect.sx;
    transform.f = rect.top * rect.sy;
    pattern.setTransform(transform);
    ctx.globalAlpha = test ? 1 : opacity / 100;
    ctx.fillStyle = pattern;
    ctx.fillRect(rect.x, rect.y, rect.width, rect.height);

    const showGrid = grid && !test && view.scale >= 6;
    if (showGrid) drawGrid(ctx, view, rect, art);
    // The last grid line can extend one pixel past the image.
    const extra = showGrid ? 1 : 0;
    previous = { x: rect.x, y: rect.y, width: rect.width + extra, height: rect.height + extra };
  }

  function drawGrid(ctx, view, rect, art) {
    const { left, top, sx, sy, x, y, width, height } = rect;
    const { scale } = view;
    const lastX = Math.min(art.width, Math.floor((view.width - left) / scale));
    const lastY = Math.min(art.height, Math.floor((view.height - top) / scale));
    ctx.globalAlpha = 0.42;
    ctx.fillStyle = '#111827';
    // Only visit visible lines. Rounding individual cell widths would accumulate drift.
    for (let i = Math.max(0, Math.ceil(-left / scale)); i <= lastX; i++) {
      ctx.fillRect(Math.round((left + i * scale) * sx), y, 1, height);
    }
    for (let i = Math.max(0, Math.ceil(-top / scale)); i <= lastY; i++) {
      ctx.fillRect(x, Math.round((top + i * scale) * sy), width, 1);
    }
  }

  return { draw, remove };
}
