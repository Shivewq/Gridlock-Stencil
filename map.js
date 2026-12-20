// No global map variable is required. Only numerical camera and click data
// cross into the extension's isolated world. No tile requests or paint calls.
(() => {
  'use strict';
  const WORLD = 2048 * 1000;
  const tau = 2 * Math.PI;
  const channel = 'gridlock:camera:v1';
  let active = null;

  function connect(map, canvas) {
    if (active || !canvas.isConnected || map.getCanvas() !== canvas) return;
    active = map;
    let moved = false;
    let last = '';
    const emit = data => canvas.dispatchEvent(new CustomEvent(channel, {
      bubbles: true, detail: JSON.stringify(data)
    }));

    function render(force = false) {
      if (active !== map) return;
      const tr = map.transform;
      const center = map.getCenter();
      const middle = map.project(center);
      const size = tr.worldSize;
      const mx = (center.lng + 180) / 360;
      const my = 0.5 - Math.log(Math.tan(Math.PI / 4 + center.lat * Math.PI / 360)) / tau;
      const moving = map.isMoving();
      // At rest MapLibre snaps its raster origin to CSS pixels. During a
      // gesture the unrounded projection is used, including fractional zoom.
      function align(c, extent) {
        if (moving) return 0;
        const d = c - Math.round(c) + (extent % 2) / 2;
        return d > 0.5 ? d - 1 : d;
      }
      const view = [tr.width, tr.height, canvas.width, canvas.height,
        mx * WORLD, my * WORLD, size / WORLD,
        middle.x + align(mx * size, tr.width), middle.y + align(my * size, tr.height),
        map.getZoom(), Number(Math.abs(map.getBearing()) > 1e-6 || Math.abs(map.getPitch()) > 1e-6)];
      const signature = view.join(',');
      if (force === true || signature !== last) {
        last = signature;
        emit(view);
      }
    }

    function select(e) {
      if (moved || e.originalEvent?.button > 0 || e.originalEvent?.target !== canvas) return;
      const {lat,lng} = e.lngLat;
      // Use the same meter conversion and floor convention as the Wplace
      // selector, including wrapping the click to the canonical map copy.
      const half = Math.PI * 6378137;
      const res = 2 * half / WORLD;
      const lon = ((lng + 180) % 360 + 360) % 360 - 180;
      const x = Math.floor((lon / 180 * half + half) / res);
      const y = Math.floor((half - Math.log(Math.tan((90 + lat) * Math.PI / 360))
                           / (Math.PI / 180) * half / 180) / res);
      if (y >= 0 && y < WORLD) emit([x, y, map.getZoom()]);
    }
    const begin = () => { moved = false; };
    const cancel = () => { moved = true; };
    const sync = () => render(true);
    map.on('mousedown', begin);
    map.on('touchstart', begin);
    map.on('dragstart', cancel);
    map.on('click', select);
    map.on('render', render);
    document.addEventListener('gridlock:sync:v1', sync);
    map.once('remove', () => {
      document.removeEventListener('gridlock:sync:v1', sync);
      map.off('render', render);
      map.off('click', select);
      map.off('mousedown', begin);
      map.off('touchstart', begin);
      map.off('dragstart', cancel);
      active = null;
      document.dispatchEvent(new Event('gridlock:removed:v1'));
      observeSetup();
    });
    sync();
  }

  // Wplace bundles MapLibre as a module. During construction its event
  // dispatcher calls each initial listener with the map as its receiver.
  // Observe only the synchronous setup of the #map WebGL canvas. Always
  // restore call before the next microtask, even if construction fails.
  function capture(canvas, finish) {
    const originalCall = Function.prototype.call;
    const restore = () => {
      if (Function.prototype.call === duringSetup) Function.prototype.call = originalCall;
    };
    function duringSetup(receiver, ...args) {
      if (receiver && args.length === 1 && args[0]?.target === receiver &&
          receiver._canvas === canvas && typeof receiver.project === 'function' &&
          typeof receiver.getCanvas === 'function' && typeof receiver.on === 'function') {
        restore();
        finish();
        queueMicrotask(() => connect(receiver, canvas));
      }
      return Reflect.apply(originalCall, this, [receiver, ...args]);
    }
    Function.prototype.call = duringSetup;
    queueMicrotask(restore);
  }
  function observeSetup() {
    const proto = HTMLCanvasElement.prototype;
    const getContext = proto.getContext;
    function finish() {
      if (proto.getContext === observe) proto.getContext = getContext;
    }
    function observe(type, ...args) {
      const gl = Reflect.apply(getContext, this, [type, ...args]);
      if (gl && (type === 'webgl2' || type === 'webgl') &&
          this.matches('#map canvas.maplibregl-canvas')) capture(this, finish);
      return gl;
    }
    proto.getContext = observe;
  }
  observeSetup();
})();
