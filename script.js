// Nav: hide on scroll down, show on scroll up; solid background after scrolling
(function () {
  var nav = document.getElementById('nav');
  var lastY = window.scrollY;
  window.addEventListener('scroll', function () {
    var y = window.scrollY;
    nav.classList.toggle('scrolled', y > 40);
    if (y > 140 && y > lastY) nav.classList.add('nav-hidden');
    else nav.classList.remove('nav-hidden');
    lastY = y;
  }, { passive: true });
})();

// Menu overlay
(function () {
  var overlay = document.getElementById('menuOverlay');
  document.getElementById('menuBtn').addEventListener('click', function () {
    overlay.hidden = false;
    document.body.style.overflow = 'hidden';
  });
  document.getElementById('menuClose').addEventListener('click', function () {
    overlay.hidden = true;
    document.body.style.overflow = '';
  });
})();

// Concept cards A-D: a vertical Swiper slider - TikTok-style, one
// card per gesture, the whole card moving as a unit. Gestures hand
// back to ordinary page scrolling at both ends (releaseOnEdges):
// up from card A, down from card D into the sections below, and
// scrolling back to the top of the page re-enters the slider where
// it sits. The slider is the vendored Swiper 11 (vendor/), the
// same library this project used for its earlier slider.
//
// Card C's photo switch becomes a sub-step of the slider (the
// switch itself - bottom-up erase, captions cross-fading - is
// unchanged): the first gesture on card C plays the switch via the
// .switched class, the next gesture moves on to card D; on the way
// back, the first gesture on card C undoes the switch, the next
// moves back to card B. While card C is active the slider's own
// touch/wheel handling is suspended and the small state machine
// below reads the gestures instead (and keeps the page itself
// from scrolling underneath).
(function () {
  var cardC = document.querySelector('.card-c');
  var sliderEl = document.querySelector('.concept-swiper');
  if (!cardC || !sliderEl || typeof Swiper === 'undefined') return;
  var cSwitched = false;
  var lastStepAt = 0;
  var swiper = new Swiper(sliderEl, {
    direction: 'vertical',
    slidesPerView: 1,
    speed: 650,
    touchReleaseOnEdges: true,
    mousewheel: { releaseOnEdges: true }
  });
  function onC() { return swiper.activeIndex === 2; }
  function syncCMode() {
    var c = onC();
    swiper.allowTouchMove = !c;
    if (c) swiper.mousewheel.disable(); else swiper.mousewheel.enable();
  }
  function setSwitched(v) {
    cSwitched = v;
    cardC.classList.toggle('switched', v);
  }
  swiper.on('slideChange', function () {
    if (onC()) {
      // Coming back from card D, the second photo is already up;
      // coming from card B, the first one is.
      setSwitched(swiper.previousIndex === 3);
    }
    syncCMode();
  });
  function stepFromC(dir) {
    var now = Date.now();
    if (now - lastStepAt < 800) return;
    lastStepAt = now;
    if (dir > 0) {
      if (!cSwitched) setSwitched(true); else swiper.slideNext();
    } else {
      if (cSwitched) setSwitched(false); else swiper.slidePrev();
    }
  }
  sliderEl.addEventListener('wheel', function (e) {
    if (!onC()) return;
    e.preventDefault();
    if (Math.abs(e.deltaY) > 4) stepFromC(e.deltaY > 0 ? 1 : -1);
  }, { passive: false });
  sliderEl.addEventListener('touchmove', function (e) {
    if (onC()) e.preventDefault();
  }, { passive: false });
  var touchY = null;
  sliderEl.addEventListener('touchstart', function (e) {
    touchY = e.touches[0].clientY;
  }, { passive: true });
  sliderEl.addEventListener('touchend', function (e) {
    if (touchY === null) return;
    var dy = touchY - e.changedTouches[0].clientY;
    touchY = null;
    if (onC() && Math.abs(dy) > 48) stepFromC(dy > 0 ? 1 : -1);
  }, { passive: true });
  syncCMode();
})();
