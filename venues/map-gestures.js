// Some map SDKs handle a mouse double-click but miss a one-finger double tap.
// Give native zoom time to run, then fill in only when the zoom did not change.
export function enableDoubleTapZoom(container, map) {
  const pointers = new Map();
  let firstTap, zoomTimer;
  const blocked = event => event.target.closest('a, button, input, select, .surf-marker, .provider-marker-wrap, .leaflet-tooltip');
  const down = event => {
    if (event.pointerType !== 'touch') return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, time: event.timeStamp, valid: !blocked(event) });
    if (pointers.size > 1) {
      firstTap = null;
      clearTimeout(zoomTimer);
      for (const point of pointers.values()) point.valid = false;
    }
  };
  const move = event => {
    const point = pointers.get(event.pointerId);
    if (point && Math.hypot(event.clientX - point.x, event.clientY - point.y) > 12) {
      point.valid = false;
      firstTap = null;
    }
  };
  const up = event => {
    const point = pointers.get(event.pointerId);
    pointers.delete(event.pointerId);
    if (!point) return;
    if (!point.valid || event.timeStamp - point.time > 300 || blocked(event)) {
      firstTap = null;
      return;
    }
    if (firstTap && event.timeStamp - firstTap.time < 350
        && Math.hypot(event.clientX - firstTap.x, event.clientY - firstTap.y) < 28) {
      const zoom = firstTap.zoom;
      firstTap = null;
      clearTimeout(zoomTimer);
      zoomTimer = setTimeout(() => {
        if (map.getZoom() === zoom) map.zoomIn();
      }, 350);
    } else {
      firstTap = { x: event.clientX, y: event.clientY, time: event.timeStamp, zoom: map.getZoom() };
    }
  };
  const cancel = event => {
    pointers.delete(event.pointerId);
    firstTap = null;
    clearTimeout(zoomTimer);
  };
  const handlers = { pointerdown: down, pointermove: move, pointerup: up, pointercancel: cancel };
  for (const [name, handler] of Object.entries(handlers)) container.addEventListener(name, handler, { passive: true });
  return () => {
    clearTimeout(zoomTimer);
    for (const [name, handler] of Object.entries(handlers)) container.removeEventListener(name, handler);
    pointers.clear();
  };
}
