'use strict';

// The isolated scripts share one extension context, in manifest order.
// Only this module needs to know how the page bridge packs its messages.
const StencilGrid = (() => {
  const tileSize = 1000;
  const world = 2048 * tileSize;
  const minZoom = 10.6;

  function decode({ target, detail }) {
    if (!(target instanceof HTMLCanvasElement) || !target.matches('#map canvas.maplibregl-canvas')) return;
    if (typeof detail !== 'string' || detail.length > 500) return;

    let values;
    try {
      values = JSON.parse(detail);
    } catch {
      return;
    }
    if (!Array.isArray(values) || !values.every(Number.isFinite)) return;

    if (values.length === 3) {
      const [x, y, zoom] = values;
      if (!isCell(x) || !isCell(y) || zoom < minZoom) return;
      return { type: 'click', canvas: target, cell: { x, y } };
    }

    if (values.length !== 11) return;
    const [width, height, pixelsX, pixelsY, centerX, centerY, scale, originX, originY, zoom, tilted] = values;
    if (width <= 0 || height <= 0 || pixelsX <= 0 || pixelsY <= 0 || scale <= 0) return;
    if (pixelsX !== target.width || pixelsY !== target.height) return;
    return {
      type: 'view', canvas: target, width, height, pixelsX, pixelsY,
      centerX, centerY, scale, originX, originY, zoom, tilted: Boolean(tilted)
    };
  }

  function isCell(n) {
    return Number.isInteger(n) && n >= 0 && n < world;
  }

  function label({ x, y }) {
    const tile = Math.floor(x / tileSize) + ', ' + Math.floor(y / tileSize);
    return 'Tile ' + tile + '   ·   Pixel ' + x % tileSize + ', ' + y % tileSize;
  }

  function bounds(view, anchor, art) {
    const { centerX, centerY, originX, originY, width, height, scale } = view;
    // Choose the nearest world copy without changing the stored anchor.
    const dx = anchor.x - centerX;
    const wrap = Math.round((dx + art.width / 2) / world) * world;
    const left = originX + (dx - wrap) * scale;
    const top = originY + (anchor.y - centerY) * scale;
    const right = left + art.width * scale;
    const bottom = top + art.height * scale;
    if (right <= 0 || bottom <= 0 || left >= width || top >= height) return null;

    // Preserve fractional positions for texture sampling. Only the outside
    // edges snap to backing pixels, avoiding an antialiased one-cell rim.
    const sx = view.pixelsX / width;
    const sy = view.pixelsY / height;
    const x = Math.round(left * sx);
    const y = Math.round(top * sy);
    return {
      x, y, width: Math.round(right * sx) - x, height: Math.round(bottom * sy) - y,
      left, top, sx, sy
    };
  }

  return { minZoom, decode, label, bounds };
})();