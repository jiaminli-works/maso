// Smooth scrolling with the resistance Enkouji uses: Lenis
// (vendored in vendor/lenis.min.js, v1.2.3) with Enkouji's easing,
// cubic-bezier(.25, 0, .35, 1); the duration started at Enkouji's
// 1.5 but the user found that too resistant; it now sits at 0.1
// (see the duration history at the init below). Lenis
// animates the real window scroll position, so the sticky card B,
// its scroll-scrubbed photo switch and the nav all keep working on
// native scroll events.
var masoLenis = null;
function cubicBezier(x1, y1, x2, y2) {
  var NEWTON_ITERATIONS = 4, NEWTON_MIN_SLOPE = 0.001,
    SUBDIVISION_PRECISION = 0.0000001, SUBDIVISION_MAX_ITERATIONS = 10,
    kSplineTableSize = 11, kSampleStepSize = 1 / (kSplineTableSize - 1),
    sampleValues = new Float32Array(kSplineTableSize);
  function A(a1, a2) { return 1 - 3 * a2 + 3 * a1; }
  function B(a1, a2) { return 3 * a2 - 6 * a1; }
  function C(a1) { return 3 * a1; }
  function calcBezier(t, a1, a2) { return ((A(a1, a2) * t + B(a1, a2)) * t + C(a1)) * t; }
  function getSlope(t, a1, a2) { return 3 * A(a1, a2) * t * t + 2 * B(a1, a2) * t + C(a1); }
  for (var i = 0; i < kSplineTableSize; ++i) sampleValues[i] = calcBezier(i * kSampleStepSize, x1, x2);
  function getTForX(x) {
    var intervalStart = 0, currentSample = 1;
    for (; currentSample !== kSplineTableSize - 1 && sampleValues[currentSample] <= x; ++currentSample) intervalStart += kSampleStepSize;
    --currentSample;
    var dist = (x - sampleValues[currentSample]) / (sampleValues[currentSample + 1] - sampleValues[currentSample]);
    var guessForT = intervalStart + dist * kSampleStepSize;
    var initialSlope = getSlope(guessForT, x1, x2);
    if (initialSlope >= NEWTON_MIN_SLOPE) {
      for (var j = 0; j < NEWTON_ITERATIONS; ++j) {
        var currentSlope = getSlope(guessForT, x1, x2);
        if (currentSlope === 0) return guessForT;
        guessForT -= (calcBezier(guessForT, x1, x2) - x) / currentSlope;
      }
      return guessForT;
    }
    if (initialSlope === 0) return guessForT;
    var a = intervalStart, b = intervalStart + kSampleStepSize, t = guessForT, k = 0;
    while (Math.abs(calcBezier(t, x1, x2) - x) > SUBDIVISION_PRECISION && ++k < SUBDIVISION_MAX_ITERATIONS) {
      if (x > calcBezier(t, x1, x2)) a = t; else b = t;
      t = (b - a) * 0.5 + a;
    }
    return t;
  }
  return function (x) {
    if (x1 === y1 && x2 === y2) return x;
    if (x === 0) return 0;
    if (x === 1) return 1;
    return calcBezier(getTForX(x), y1, y2);
  };
}
(function () {
  if (typeof Lenis === 'undefined') return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  masoLenis = new Lenis({
    duration: 0.1,
    easing: cubicBezier(0.25, 0, 0.35, 1),
    syncTouch: true
    // Duration history: Enkouji's 1.5 felt too resistant. At 0.9
    // with syncTouch on, the page only started moving after a
    // delay; the duration then went to 0.1 (user's suggestion).
    // syncTouch was toggled off and on again while tuning, and
    // the user settled on ON with the 0.1 duration.
  });
  function raf(time) { masoLenis.raf(time); requestAnimationFrame(raf); }
  requestAnimationFrame(raf);
})();

// Nav: pinned - always fixed and visible at the top (the user
// asked on 2026-12-02 to fix it in place; the earlier
// hide-on-scroll-down behaviour is removed). It only gains its
// solid background after the page scrolls a little.
(function () {
  var nav = document.getElementById('nav');
  window.addEventListener('scroll', function () {
    nav.classList.toggle('scrolled', window.scrollY > 40);
  }, { passive: true });
})();

// Menu overlay (pauses the smooth scroll while open)
(function () {
  var overlay = document.getElementById('menuOverlay');
  document.getElementById('menuBtn').addEventListener('click', function () {
    overlay.hidden = false;
    document.body.style.overflow = 'hidden';
    if (masoLenis) masoLenis.stop();
  });
  document.getElementById('menuClose').addEventListener('click', function () {
    overlay.hidden = true;
    document.body.style.overflow = '';
    if (masoLenis) masoLenis.start();
  });
})();

// Card B photo switch, the Enkouji way: card B sits in a wrapper one
// viewport taller than the card (.card-b-pin) and is position:sticky
// inside it, so while the wrapper's extra height scrolls by, the
// card stands still in the viewport - the page itself never locks.
// The scroll progress through that extra height scrubs the front
// photo's bottom-up erase directly (clip-path, top fixed, revealing
// the second photo underneath), and the captions cross-fade on the
// same progress. Scrolling back up reverses everything exactly.
(function () {
  var pin = document.querySelector('.card-b-pin');
  var cardB = document.querySelector('.card-b');
  if (!pin || !cardB) return;
  var front = cardB.querySelector('.card-b-front');
  var captions = cardB.querySelectorAll('.card-b-caption');
  var capMain = captions[0];
  var capAlt = captions[1];
  var ticking = false;
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function update() {
    ticking = false;
    // 0 while card B approaches and at the moment it sticks;
    // 1 once the wrapper's extra 100dvh of scroll room has passed.
    var p = clamp01(-pin.getBoundingClientRect().top / window.innerHeight);
    front.style.clipPath = 'inset(0 0 ' + (p * 100).toFixed(2) + '% 0)';
    var f = clamp01((p - 0.3) / 0.4);
    capMain.style.opacity = String(1 - f);
    capAlt.style.opacity = String(f);
  }
  window.addEventListener('scroll', function () {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }, { passive: true });
  window.addEventListener('resize', update);
  update();
})();
