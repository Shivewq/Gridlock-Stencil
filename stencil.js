(() => {
  'use strict';
  const WORLD = 2048000;
  let view, mapCanvas, art, anchor, overlay, ctx, pattern, ui, error = '';
  let hidden = false, opacity = 50, grid = false, generation = 0, test = false;
  let panel;
  const byId = id => ui.getElementById(id);
  const setText = (id, text) => {
    const element = byId(id);
    if (element.textContent !== text) element.textContent = text;
  };

  // The overlay is a sibling of the WebGL canvas, below DOM markers. It
  // never receives input. Use exactly the map's backing size even when
  // devicePixelRatio differs from the effective map resolution.
  function removeOverlay() {
    overlay?.remove();
    overlay = ctx = pattern = null;
  }

  function draw() {
    if (!view || !art || !anchor || hidden || view[10] || !mapCanvas?.isConnected) {
      removeOverlay();
      return;
    }
    const [w,h,bw,bh,cx,cy,scale,mx,my] = view;
    let dx = anchor.x - cx;
    dx -= Math.round((dx + art.width / 2) / WORLD) * WORLD;
    const left = mx + dx * scale;
    const top = my + (anchor.y - cy) * scale;
    const right = left + art.width * scale;
    const bottom = top + art.height * scale;
    if (right <= 0 || bottom <= 0 || left >= w || top >= h) {
      removeOverlay();
      return;
    }
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'gridlock-layer';
      overlay.setAttribute('aria-hidden','true');
      overlay.style.cssText = 'position:absolute;inset:0;overflow:hidden;pointer-events:none!important;';
      const layer = document.createElement('canvas');
      layer.style.cssText = 'display:block;width:100%;height:100%;image-rendering:pixelated;pointer-events:none!important;';
      overlay.attachShadow({mode:'closed'}).append(layer);
      ctx = layer.getContext('2d');
      pattern = ctx.createPattern(art,'repeat');
      mapCanvas.after(overlay);
    }
    const canvas = ctx.canvas;
    if (canvas.width !== bw) canvas.width = bw;
    if (canvas.height !== bh) canvas.height = bh;
    ctx.resetTransform();
    ctx.clearRect(0,0,bw,bh);
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = test ? 1 : opacity / 100;
    const sx = bw / w, sy = bh / h;
    // A fractional drawImage rectangle has antialiased outside edges in
    // Chromium, even with smoothing disabled. Sample an exact-scale texture
    // through an integer device-pixel rectangle to avoid partially lit rims.
    const x0 = Math.round(left*sx), x1 = Math.round(right*sx);
    const y0 = Math.round(top*sy), y1 = Math.round(bottom*sy);
    pattern.setTransform(new DOMMatrix([scale*sx,0,0,scale*sy,left*sx,top*sy]));
    ctx.fillStyle = pattern;
    ctx.fillRect(x0,y0,x1-x0,y1-y0);
    if (grid && !test && scale >= 6) {
      ctx.resetTransform();
      ctx.globalAlpha = 0.42;
      ctx.fillStyle = '#111827';
      // Round each line separately. Never round or accumulate cell widths.
      for (let i = Math.max(0,Math.ceil(-left/scale)); i <= art.width && left+i*scale <= w; i++) {
        ctx.fillRect(Math.round((left+i*scale)*sx),Math.round(top*sy),1,Math.round(bottom*sy)-Math.round(top*sy));
      }
      for (let i = Math.max(0,Math.ceil(-top/scale)); i <= art.height && top+i*scale <= h; i++) {
        ctx.fillRect(Math.round(left*sx),Math.round((top+i*scale)*sy),Math.round(right*sx)-Math.round(left*sx),1);
      }
    }
  }

  function status() {
    if (!ui) return;
    const connected = Boolean(view);
    const zoomIn = connected && view[9] < 10.6;
    let message = 'Choose a PNG or try one black pixel.';
    if (anchor) {
      const {x,y} = anchor;
      message = 'Tile ' + Math.floor(x/1000) + ', ' + Math.floor(y/1000) +
                '   ·   Pixel ' + x%1000 + ', ' + y%1000;
    } else if (art) {
      message = zoomIn ? 'Zoom in to select a cell.' :
        test ? 'Click one cell to test alignment.' : 'Click the top-left cell of your artwork.';
    }
    if (!connected) message = error || 'Waiting for the Wplace map…';
    else if (view[10]) message = 'Use a flat, north-up view.';
    else if (error) message = error;
    setText('hint',message);
    setText('state',!connected ? 'WAITING' : hidden ? 'HIDDEN' : anchor ? 'LOCKED' : art ? 'PLACE' : 'READY');
    setText('size',connected ? view[6].toFixed(2) + ' px/cell' : '—');
    byId('state').className = !connected || hidden ? 'muted' : art && !anchor ? 'place' : '';
  }

  function update() {
    draw();
    if (!ui) return;
    setText('name',art ? (test ? 'Black test pixel' : art.width + ' × ' + art.height + ' PNG') : 'No image');
    setText('percent',(test ? 100 : opacity) + '%');
    byId('opacity').value = test ? 100 : opacity;
    byId('opacity').disabled = test;
    byId('grid').disabled = test;
    byId('grid').checked = !test && grid;
    byId('toggle').disabled = !anchor;
    setText('toggle',hidden ? 'Show' : 'Hide');
    byId('reset').disabled = !art;
    byId('clear').disabled = !art;
    status();
  }
  function replace(image, isTest) {
    generation++;
    if (art?.close) art.close();
    art = image;
    test = isTest;
    anchor = null;
    hidden = false;
    error = '';
    update();
  }
  function mount() {
    if (ui || !document.body) return;
    panel = document.createElement('div');
    panel.id = 'gridlock-panel';
    panel.style.cssText = 'all:initial;position:fixed;left:54px;top:12px;z-index:2147483646;display:block;';
    ui = panel.attachShadow({mode:'closed'});
    ui.innerHTML = `
      <style>
        *{box-sizing:border-box} [hidden]{display:none!important}
        section{font:13px/1.45 system-ui,sans-serif;color:#f7f9ff;background:#151e30;border:1px solid #39455a;
          border-radius:14px;width:min(264px,calc(100vw - 64px));box-shadow:0 5px 22px #09152b35;overflow:hidden}
        header,.row{display:flex;align-items:center;gap:7px}
        header{padding:9px 11px 9px 14px;cursor:move;touch-action:none;user-select:none}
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
        .opts label{flex:initial}section.small{width:180px}
      </style>
      <section>
        <header title="Drag to move">
          <span class="mark"><i></i><i></i><i></i><i></i></span>
          <strong>Gridlock</strong><span id="state"></span>
          <button id="fold" title="Collapse panel" aria-expanded="true">−</button>
        </header>
        <main>
          <input hidden type="file" id="file" accept="image/png,.png">
          <div class="row"><button id="fileButton">Choose PNG</button>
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
    document.body.append(panel);
    const file = byId('file');
    byId('fileButton').onclick = () => file.click();
    file.onchange = async () => {
      const item = file.files[0];
      file.value = '';
      if (!item) return;
      const id = ++generation;
      try {
        const bytes = new DataView(await item.slice(0,24).arrayBuffer());
        if (bytes.getUint32(0) !== 0x89504e47 || bytes.getUint32(4) !== 0x0d0a1a0a) throw Error();
        const w = bytes.getUint32(16), h = bytes.getUint32(20);
        if (w*h > 16777216 || Math.max(w,h) > 16384) throw Error('large');
        const image = await createImageBitmap(item,{imageOrientation:'none'});
        if (generation !== id) { image.close(); return; }
        replace(image,false);
      } catch (e) {
        if (id !== generation) return;
        error = e.message === 'large' ? 'Use a PNG up to 16 MP and 16,384 px per side.' : 'Could not open this PNG.';
        status();
      }
    };
    byId('pixel').onclick = () => {
      const single = document.createElement('canvas');
      single.width = single.height = 1;
      single.getContext('2d').fillRect(0,0,1,1);
      replace(single,true);
    };
    byId('reset').onclick = () => { anchor = null; hidden = false; error = ''; update(); };
    byId('clear').onclick = () => replace(null,false);
    byId('toggle').onclick = () => { hidden = !hidden; update(); };
    byId('opacity').oninput = e => { opacity = Number(e.target.value); update(); };
    byId('grid').onchange = e => { grid = e.target.checked; update(); };
    const section = ui.querySelector('section'), header = ui.querySelector('header');
    function position(x,y) {
      panel.style.left = Math.max(0,Math.min(x,innerWidth-panel.offsetWidth))+'px';
      panel.style.top = Math.max(0,Math.min(y,innerHeight-panel.offsetHeight))+'px';
    }
    const fit = () => position(panel.offsetLeft,panel.offsetTop);
    byId('fold').onclick = e => {
      const small = section.classList.toggle('small');
      ui.querySelector('main').hidden = small;
      e.target.textContent = small ? '+' : '−';
      e.target.title = small ? 'Expand panel' : 'Collapse panel';
      e.target.setAttribute('aria-expanded',String(!small));
      fit();
    };
    header.onpointerdown = e => {
      if (e.button !== 0 || e.target.closest('button')) return;
      const dx = e.clientX-panel.offsetLeft, dy = e.clientY-panel.offsetTop;
      header.setPointerCapture(e.pointerId);
      header.onpointermove = p => position(p.clientX-dx,p.clientY-dy);
      header.onlostpointercapture = () => { header.onpointermove = null; };
    };
    panel.addEventListener('keydown',e=>e.stopPropagation());
    window.addEventListener('resize',fit);
    update();
    document.dispatchEvent(new Event('gridlock:sync:v1'));
    setTimeout(() => {
      if (!view) setText('hint','Map unavailable. Reload Wplace with the extension enabled.');
    },25000);
  }

  document.addEventListener('gridlock:camera:v1', e => {
    if (!(e.target instanceof HTMLCanvasElement) || !e.target.matches('#map canvas.maplibregl-canvas')
        || typeof e.detail !== 'string' || e.detail.length > 500) return;
    let data;
    try { data = JSON.parse(e.detail); } catch { return; }
    if (!Array.isArray(data) || !data.every(Number.isFinite)) return;
    if (data.length === 3) {
      const [x,y,z] = data;
      if (e.target !== mapCanvas || !view || view[10] || !art || anchor || z < 10.6 ||
          !Number.isInteger(x) || !Number.isInteger(y) || x<0 || y<0 || x>=WORLD || y>=WORLD) return;
      anchor = Object.freeze({x,y});
      error = '';
      update();
    } else if (data.length === 11 && data[0]>0 && data[1]>0 &&
        data[2] === e.target.width && data[3] === e.target.height && data[6]>0) {
      if (mapCanvas !== e.target) removeOverlay();
      mapCanvas = e.target;
      view = data;
      if (!ui) mount();
      if (panel && !panel.isConnected) document.body.append(panel);
      draw();
      status();
    }
  });
  document.addEventListener('gridlock:removed:v1',() => {
    mapCanvas = view = null;
    removeOverlay();
    panel?.remove();
  });
  function start() {
    if (location.pathname === '/' || document.querySelector('#map')) mount();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',start,{once:true});
  else start();
})();
