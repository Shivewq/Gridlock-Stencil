// No global map variable is required. Only numerical camera and click data
// cross into the extension's isolated world. No tile requests or paint calls.
(() => {
  'use strict';
  const WORLD = 2048 * 1000;
  const tau = 2 * Math.PI;
  const channel = 'gridlock:camera:v1';
  let active = null;

  // At rest MapLibre snaps the raster origin to CSS pixels. During a
  // gesture its projection stays fractional, even at an integer zoom.
  function alignment(position, extent) {
    const offset = position - Math.round(position) + (extent % 2) / 2;
    return offset > 0.5 ? offset - 1 : offset;
  }

  function projectView(map, canvas, center, moving) {
    const { width, height, worldSize } = map.transform;
    const middle = map.project(center);
    const mx = (center.lng + 180) / 360;
    const my = 0.5 - Math.log(Math.tan(Math.PI / 4 + center.lat * Math.PI / 360)) / tau;
    const ox = moving ? 0 : alignment(mx * worldSize, width);
    const oy = moving ? 0 : alignment(my * worldSize, height);
    const tilted = Math.abs(map.getBearing()) > 1e-6 || Math.abs(map.getPitch()) > 1e-6;
    return [
      width, height, canvas.width, canvas.height, mx * WORLD, my * WORLD,
      worldSize / WORLD, middle.x + ox, middle.y + oy, map.getZoom(), Number(tilted)
    ];
  }

  function selectedCell({ lat, lng }) {
    // Preserve the Wplace selector's exact order of operations at cell edges.
    const half = Math.PI * 6378137;
    const res = 2 * half / WORLD;
    const lon = ((lng + 180) % 360 + 360) % 360 - 180;
    const x = Math.floor((lon / 180 * half + half) / res);
    const y = Math.floor((half - Math.log(Math.tan((90 + lat) * Math.PI / 360))
                         / (Math.PI / 180) * half / 180) / res);
    return [x, y];
  }

  function connect(map, canvas) {
    if (active || !canvas.isConnected || map.getCanvas() !== canvas) return;
    active = map;
    let moved = false;
    let last = null;
    const emit = data => canvas.dispatchEvent(new CustomEvent(channel, {
      bubbles: true, detail: JSON.stringify(data)
    }));

    function render(force = false) {
      if (active !== map) return;
      const { width, height, worldSize, centerPoint } = map.transform;
      const center = map.getCenter();
      const moving = map.isMoving();
      // Tile refreshes and hover effects trigger renders at an unchanged
      // camera. Check cheap inputs before projecting or encoding a message.
      const current = [
        center.lng, center.lat, worldSize, moving, width, height, canvas.width, canvas.height,
        centerPoint?.x, centerPoint?.y, map.getBearing(), map.getPitch()
      ];
      if (force !== true && last && current.every((value, i) => value === last[i])) return;
      last = current;
      emit(projectView(map, canvas, center, moving));
    }

    function select(e) {
      if (moved || e.originalEvent?.button > 0 || e.originalEvent?.target !== canvas) return;
      const [x, y] = selectedCell(e.lngLat);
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