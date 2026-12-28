// Entry point for the isolated world. The controller owns the image and its
// one-time placement. Camera updates can redraw it but never set its anchor.
(() => {
  'use strict';

  const renderer = createStencilRenderer();
  const state = {
    art: null, anchor: null, test: false, hidden: false,
    opacity: 50, grid: false, error: ''
  };
  let view = null;
  let panel = null;
  let loadId = 0;

  function refresh() {
    renderer.draw(view, state);
    panel?.update(state, view);
  }

  function reset() {
    state.anchor = null;
    state.hidden = false;
    state.error = '';
    refresh();
  }

  function replace(art, test = false) {
    loadId++;
    state.art?.close?.();
    state.art = art;
    state.test = test;
    reset();
  }

  async function load(file) {
    const id = ++loadId;
    try {
      const image = await StencilImages.decode(file);
      // Ignore a decode that finished after Clear, Test pixel or another image.
      if (id !== loadId) return image.close();
      replace(image);
    } catch (error) {
      if (id !== loadId) return;
      state.error = error instanceof RangeError ? error.message :
        'Could not open image. Try PNG, JPEG, WebP, AVIF, GIF or BMP.';
      panel.updateStatus(state, view);
    }
  }

  const actions = {
    load, reset,
    testPixel: () => replace(StencilImages.testPixel(), true),
    clear: () => replace(null),
    toggle() { state.hidden = !state.hidden; refresh(); },
    opacity(value) { state.opacity = value; refresh(); },
    grid(enabled) { state.grid = enabled; refresh(); }
  };

  function place({ canvas, cell }) {
    if (!state.art || state.anchor || view?.canvas !== canvas || view.tilted) return;
    state.anchor = Object.freeze(cell);
    state.error = '';
    refresh();
  }

  function mount() {
    if (!document.body || panel?.host.isConnected) return;
    panel ??= createStencilPanel(actions);
    document.body.append(panel.host);
    panel.update(state, view);
  }

  function move(next) {
    const previous = view;
    view = next;
    if (previous?.canvas !== next.canvas) renderer.remove();
    if (!panel?.host.isConnected) mount();
    if (state.anchor && !state.hidden) renderer.draw(view, state);

    // A pan changes neither the controls nor the text in the panel.
    if (previous?.scale !== next.scale) panel?.updateScale(next);
    if (!previous || previous.tilted !== next.tilted ||
        (previous.zoom < StencilGrid.minZoom) !== (next.zoom < StencilGrid.minZoom)) {
      panel?.updateStatus(state, next);
    }
  }

  document.addEventListener('gridlock:camera:v1', event => {
    const message = StencilGrid.decode(event);
    if (!message) return;
    if (message.type === 'click') place(message);
    else move(message);
  });

  document.addEventListener('gridlock:removed:v1', () => {
    view = null;
    renderer.remove();
    panel?.host.remove();
  });

  function start() {
    if (location.pathname !== '/' && !document.querySelector('#map')) return;
    mount();
    if (!view) document.dispatchEvent(new Event('gridlock:sync:v1'));
    setTimeout(() => {
      if (view || !panel?.host.isConnected) return;
      panel.updateStatus({ error: 'Map unavailable. Reload Wplace with the extension enabled.' }, null);
    }, 25000);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
