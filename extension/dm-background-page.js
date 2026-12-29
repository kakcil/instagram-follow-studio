'use strict';

// Runs in Instagram's own JavaScript world, before Instagram loads. Browsers
// pause animation frames and layout observers in a background tab, which stops
// Instagram from rendering older messages. While a message job runs in a hidden
// chat tab, the job sends pulses and this file delivers the paused callbacks.
// Timers are included: after about five minutes in the background, browsers run
// them only once a minute, too slowly for Instagram's menus to open in time.
// Without a pulse everything goes through the browser's native behavior.
(() => {
  const pulse = 'follow-studio-pulse';
  const report = error => setTimeout(() => { throw error; });

  const nativeRequest = window.requestAnimationFrame.bind(window);
  const nativeCancel = window.cancelAnimationFrame.bind(window);
  const frames = new Map();
  window.requestAnimationFrame = callback => {
    if (typeof callback !== 'function') return nativeRequest(callback);
    const id = nativeRequest(time => { frames.delete(id); callback(time); });
    frames.set(id, callback);
    return id;
  };
  window.cancelAnimationFrame = id => { frames.delete(id); nativeCancel(id); };

  function flushFrames() {
    for (const [id, callback] of [...frames]) {
      if (!frames.delete(id)) continue;
      nativeCancel(id);
      try { callback(performance.now()); } catch (error) { report(error); }
    }
  }

  const nativeTimer = {timeout: window.setTimeout.bind(window), interval: window.setInterval.bind(window)};
  const nativeClear = window.clearTimeout.bind(window);
  const timers = new Map();
  function schedule(kind) {
    return (callback, ms, ...values) => {
      if (typeof callback !== 'function') return nativeTimer[kind](callback, ms, ...values);
      const wait = Math.max(0, Number(ms) || 0);
      const timer = {due: performance.now() + wait, every: kind === 'interval' ? Math.max(4, wait) : null,
        run: () => callback.apply(window, values)};
      const id = nativeTimer[kind](() => {
        if (timer.every === null) timers.delete(id);
        else timer.due = performance.now() + timer.every;
        timer.run();
      }, ms);
      timers.set(id, timer);
      return id;
    };
  }
  window.setTimeout = schedule('timeout');
  window.setInterval = schedule('interval');
  window.clearTimeout = window.clearInterval = id => { timers.delete(Number(id)); nativeClear(id); };

  function flushTimers() {
    const now = performance.now();
    const due = [...timers].filter(([, timer]) => timer.due <= now).sort((a, b) => a[1].due - b[1].due);
    for (const [id, timer] of due) {
      // An earlier callback may have cleared this one.
      if (timers.get(id) !== timer) continue;
      if (timer.every === null) {
        timers.delete(id);
        nativeClear(id);
      } else timer.due = now + timer.every;
      try { timer.run(); } catch (error) { report(error); }
    }
  }

  // Weak references let the browser release observers and elements as usual.
  const observers = new Set();
  let pruneAt = 500;
  function prune() {
    for (const reference of observers) if (!reference.deref()) observers.delete(reference);
    pruneAt = Math.max(500, observers.size * 2);
  }

  function tracked(Native, measure, keyOf) {
    return class extends Native {
      #callback;
      #targets = new Map();
      constructor(callback, options) {
        if (typeof callback !== 'function') { super(callback, options); return; }
        let self;
        super(entries => {
          for (const entry of entries) self.#remember(entry.target, keyOf(entry, self));
          callback.call(self, entries, self);
        }, options);
        self = this;
        this.#callback = callback;
        if (observers.size >= pruneAt) prune();
        observers.add(new WeakRef(this));
      }
      #find(target) {
        for (const [reference, state] of this.#targets) {
          const element = reference.deref();
          if (!element) this.#targets.delete(reference);
          else if (element === target) return {reference, state};
        }
        return null;
      }
      #remember(target, key) {
        const found = this.#find(target);
        if (found) found.state.key = key;
      }
      observe(target, options) {
        super.observe(target, options);
        if (!this.#find(target)) this.#targets.set(new WeakRef(target), {key: undefined});
      }
      unobserve(target) {
        super.unobserve(target);
        const found = this.#find(target);
        if (found) this.#targets.delete(found.reference);
      }
      disconnect() {
        super.disconnect();
        this.#targets.clear();
      }
      deliver() {
        const entries = [];
        for (const [reference, state] of this.#targets) {
          const target = reference.deref();
          if (!target) { this.#targets.delete(reference); continue; }
          const entry = measure(target, this);
          const key = keyOf(entry, this);
          if (key === state.key) continue;
          state.key = key;
          entries.push(entry);
        }
        if (!entries.length) return;
        try { this.#callback.call(this, entries, this); } catch (error) { report(error); }
      }
    };
  }

  const rect = (left, top, right, bottom) => new DOMRect(left, top, Math.max(0, right - left), Math.max(0, bottom - top));

  function measureIntersection(target, observer) {
    const bounds = target.getBoundingClientRect();
    const root = observer.root instanceof Element ? observer.root : null;
    const base = root ? root.getBoundingClientRect() : rect(0, 0, innerWidth, innerHeight);
    const margins = (observer.rootMargin || '0px').split(/\s+/);
    const [top, right = top, bottom = top, left = right] = margins;
    const size = (value, length) => value.endsWith('%') ? parseFloat(value) * length / 100 : parseFloat(value) || 0;
    const rootBounds = rect(base.left - size(left, base.width), base.top - size(top, base.height),
      base.right + size(right, base.width), base.bottom + size(bottom, base.height));
    let area = {left: bounds.left, top: bounds.top, right: bounds.right, bottom: bounds.bottom};
    const clip = box => {
      area = {left: Math.max(area.left, box.left), top: Math.max(area.top, box.top),
        right: Math.min(area.right, box.right), bottom: Math.min(area.bottom, box.bottom)};
    };
    let parent = target.parentElement;
    for (; parent && parent !== root && parent !== document.body && parent !== document.documentElement; parent = parent.parentElement) {
      const style = getComputedStyle(parent);
      if (style.overflowX !== 'visible' || style.overflowY !== 'visible') clip(parent.getBoundingClientRect());
    }
    clip(rootBounds);
    const isIntersecting = target.isConnected && target.getClientRects().length > 0 &&
      (!root || root.contains(target)) && area.right >= area.left && area.bottom >= area.top;
    const intersectionRect = isIntersecting ? rect(area.left, area.top, area.right, area.bottom) : rect(0, 0, 0, 0);
    const total = bounds.width * bounds.height;
    return {target, time: performance.now(), rootBounds, boundingClientRect: bounds, intersectionRect, isIntersecting,
      intersectionRatio: total ? intersectionRect.width * intersectionRect.height / total : Number(isIntersecting)};
  }

  const intersectionKey = (entry, observer) => entry.isIntersecting + ':' +
    (observer.thresholds || [0]).filter(threshold => entry.intersectionRatio >= threshold).length;

  function measureSize(target) {
    const style = getComputedStyle(target);
    const sum = (...names) => names.reduce((total, name) => total + (parseFloat(style[name]) || 0), 0);
    const outerWidth = target.offsetWidth ?? target.getBoundingClientRect().width;
    const outerHeight = target.offsetHeight ?? target.getBoundingClientRect().height;
    const width = Math.max(0, (target.clientWidth || outerWidth) - sum('paddingLeft', 'paddingRight'));
    const height = Math.max(0, (target.clientHeight || outerHeight) - sum('paddingTop', 'paddingBottom'));
    const box = (inlineSize, blockSize) => [{inlineSize, blockSize}];
    return {target, contentRect: new DOMRect(parseFloat(style.paddingLeft) || 0, parseFloat(style.paddingTop) || 0, width, height),
      contentBoxSize: box(width, height), borderBoxSize: box(outerWidth, outerHeight),
      devicePixelContentBoxSize: box(width * devicePixelRatio, height * devicePixelRatio)};
  }

  const sizeKey = entry => Math.round(entry.contentRect.width) + 'x' + Math.round(entry.contentRect.height);

  window.IntersectionObserver = tracked(window.IntersectionObserver, measureIntersection, intersectionKey);
  window.ResizeObserver = tracked(window.ResizeObserver, measureSize, sizeKey);

  function deliverObservers() {
    for (const reference of [...observers]) {
      const observer = reference.deref();
      if (observer) observer.deliver();
      else observers.delete(reference);
    }
  }

  let pulsed = false;
  document.addEventListener(pulse, () => {
    if (!document.hidden) return;
    pulsed = true;
    flushTimers();
    flushFrames();
    deliverObservers();
  });
  // The browser compares with what it last saw itself, so settle any
  // difference left by the pulses once the tab is visible again.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !pulsed) return;
    pulsed = false;
    setTimeout(deliverObservers, 300);
  });
})();
