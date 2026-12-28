'use strict';

const stencilPanelMarkup = `
      <style>
        *{box-sizing:border-box} [hidden]{display:none!important}
        section{font:13px/1.45 system-ui,sans-serif;color:#f7f9ff;background:#151e30;border:1px solid #39455a;
          border-radius:14px;width:min(264px,calc(100vw - 64px));box-shadow:0 5px 22px #09152b35;overflow:hidden}
        header,.row{display:flex;align-items:center;gap:7px}
        header{padding:9px 11px 9px 14px;cursor:grab;touch-action:none;user-select:none;flex-wrap:wrap}
        .grip{width:100%;display:flex;align-items:center;justify-content:center;gap:7px;
          padding:4px;border-radius:7px;background:#222f45;color:#c0cee4;font:600 11px system-ui}
        .grip::before{content:"";width:20px;height:10px;
          background:radial-gradient(circle,currentColor 1.25px,transparent 1.5px) 0 0/5px 5px}
        header:hover:not(:has(#fold:hover)) .grip,header.dragging .grip{color:#72efca;background:#1b403e}
        header.dragging,header.dragging #fold{cursor:grabbing}
        strong{font-size:15px;letter-spacing:-.35px;margin-right:auto}
        .mark{height:16px;width:16px;display:grid;grid-template-columns:1fr 1fr;gap:2px}
        .mark i{background:#72efca;border-radius:1px}.mark i:nth-child(2){opacity:.3}
        main{padding:0 13px 13px}.row>*{flex:1}.row+.row{margin-top:10px}
        button{border:1px solid #42516a;border-radius:7px;background:#27344b;color:#fff;
          font:600 12px system-ui;cursor:pointer;padding:8px 4px;white-space:nowrap}
        button:hover:enabled{filter:brightness(1.18)}button:disabled{opacity:.48;cursor:default}
        #fileButton{color:#0a3330;background:#72efca;border-color:transparent}
        #fold{background:transparent;border:0;font-size:18px;padding:0;width:24px}
        #state{font-size:10px;font-weight:700;color:#78efcc;letter-spacing:.6px}
        #state.place{color:#ffd589}#state.muted{color:#b3bed2}
        .stats{font:12px/1.4 ui-monospace,Consolas,monospace;color:#c0cee4;justify-content:space-between}
        .stats>*{flex:initial}#hint{font-size:12px;margin:8px 0 10px;min-height:18px;white-space:pre-wrap}
        label{display:flex;gap:4px;align-items:center;font-size:12px;color:#dce5f4}
        input{margin:0;accent-color:#72efca}input[type=range]{min-width:0;width:87px;cursor:pointer}
        #percent{flex:0 0 36px;text-align:right;font-size:12px;font-variant-numeric:tabular-nums}
        .row.opts{border-top:1px solid #36425a;padding-top:11px;gap:9px}
        .opts label{flex:initial}section.small{width:min(204px,100vw)}
      </style>
      <section>
        <header title="Drag to move">
          <span class="mark"><i></i><i></i><i></i><i></i></span>
          <strong>Gridlock</strong><span id="state"></span>
          <button id="fold" title="Collapse panel" aria-expanded="true">−</button>
          <span class="grip">Drag to move</span>
        </header>
        <main>
          <input hidden type="file" id="file" accept=".png,.apng,.jpg,.jpeg,.webp,.avif,.gif,.bmp">
          <div class="row"><button id="fileButton" title="PNG, JPEG, WebP, AVIF, GIF or BMP">Choose image</button>
            <button id="pixel" title="Replace the current guide with one opaque black cell">Test pixel</button></div>
          <div class="row stats"><span id="name"></span><span id="size"></span></div>
          <div id="hint" role="status"></div>
          <div class="row opts"><label for="opacity">Opacity</label>
            <input id="opacity" type="range" min="0" max="100" value="50"><span id="percent"></span>
            <label title="Show cell lines at 6 px/cell and closer"><input id="grid" type="checkbox">Grid</label></div>
          <div class="row"><button id="toggle">Hide</button>
          <button id="reset" title="Remove from the map and arm the next click">Reset</button>
          <button id="clear" title="Remove and forget the image">Clear</button></div>
        </main>
      </section>`;

function createStencilPanel(actions) {
  const host = document.createElement('div');
  host.id = 'gridlock-panel';
  host.style.cssText = 'all:initial;position:fixed;left:54px;top:12px;z-index:2147483646;display:block;';
  const root = host.attachShadow({ mode: 'closed' });
  root.innerHTML = stencilPanelMarkup;
  const controls = Object.fromEntries([...root.querySelectorAll('[id]')].map(el => [el.id, el]));
  const { file, opacity, grid, toggle, reset, clear } = controls;
  controls.fileButton.onclick = () => file.click();
  file.onchange = () => {
    const item = file.files[0];
    file.value = '';
    if (item) actions.load(item);
  };
  controls.pixel.onclick = actions.testPixel;
  reset.onclick = actions.reset;
  clear.onclick = actions.clear;
  toggle.onclick = actions.toggle;
  opacity.oninput = () => actions.opacity(opacity.valueAsNumber);
  grid.onchange = () => actions.grid(grid.checked);
  host.addEventListener('keydown', event => event.stopPropagation());
  enablePanelMovement(host, root);

  function hint(state, view) {
    if (state.error) return state.error;
    if (!view) return 'Waiting for the Wplace map…';
    if (view.tilted) return 'Use a flat, north-up view.';
    if (state.anchor) {
      const label = StencilGrid.label(state.anchor);
      return !state.hidden && Math.max(state.art.width, state.art.height) >= 1000
        ? label + '\nZoom out to see the full image.' : label;
    }
    if (!state.art) return 'Choose an image or try one black pixel.';
    if (view.zoom < StencilGrid.minZoom) return 'Zoom in to select a cell.';
    return state.test ? 'Click one cell to test alignment.' : 'Click the top-left cell of your artwork.';
  }

  function updateStatus(state, view) {
    let badge = 'READY';
    if (!view) badge = 'WAITING';
    else if (state.hidden) badge = 'HIDDEN';
    else if (state.anchor) badge = 'LOCKED';
    else if (state.art) badge = 'PLACE';
    controls.state.textContent = badge;
    controls.state.className = !view || state.hidden ? 'muted' : badge === 'PLACE' ? 'place' : '';
    controls.hint.textContent = hint(state, view);
  }

  function updateScale(view) {
    const text = view ? view.scale.toFixed(2) + ' px/cell' : '—';
    if (controls.size.textContent !== text) controls.size.textContent = text;
  }

  function update(state, view) {
    const { art, test, anchor } = state;
    controls.name.textContent = test ? 'Black test pixel' : art ? art.width + ' × ' + art.height + ' px' : 'No image';
    opacity.value = test ? 100 : state.opacity;
    controls.percent.textContent = opacity.value + '%';
    opacity.disabled = grid.disabled = test;
    grid.checked = !test && state.grid;
    toggle.disabled = !anchor;
    toggle.textContent = state.hidden ? 'Show' : 'Hide';
    reset.disabled = clear.disabled = !art;
    updateStatus(state, view);
    updateScale(view);
  }

  return { host, update, updateStatus, updateScale };
}

function enablePanelMovement(host, root) {
  const header = root.querySelector('header');
  const section = root.querySelector('section');
  const fold = root.getElementById('fold');

  function position(x, y) {
    host.style.left = Math.max(0, Math.min(x, innerWidth - host.offsetWidth)) + 'px';
    host.style.top = Math.max(0, Math.min(y, innerHeight - host.offsetHeight)) + 'px';
  }
  const fit = () => position(host.offsetLeft, host.offsetTop);
  window.addEventListener('resize', fit);
  fold.onclick = () => {
    const small = section.classList.toggle('small');
    root.querySelector('main').hidden = small;
    fold.textContent = small ? '+' : '−';
    fold.title = small ? 'Expand panel' : 'Collapse panel';
    fold.setAttribute('aria-expanded', String(!small));
    fit();
  };
  header.onpointerdown = event => {
    if (event.button !== 0 || event.target.closest('button') || header.onpointermove) return;
    const dx = event.clientX - host.offsetLeft;
    const dy = event.clientY - host.offsetTop;
    header.setPointerCapture(event.pointerId);
    header.classList.add('dragging');
    header.onpointermove = next => {
      if (next.pointerId === event.pointerId) position(next.clientX - dx, next.clientY - dy);
    };
    header.onlostpointercapture = next => {
      if (next.pointerId !== event.pointerId) return;
      header.classList.remove('dragging');
      header.onpointermove = header.onlostpointercapture = null;
    };
  };
}
