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

// KV + concept cards A-E: one self-contained vertical slider (Swiper).
// The hero is slide 0, so the one-slide-at-a-time paging starts right
// from the KV: KV -> A -> B -> C -> D -> E, exactly one slide per
// gesture; skipping is impossible by construction. While sliding, the
// script never corrects the page's scroll position (the old
// hand-rolled pager's align / re-engage steps were what made the ends
// "bounce"). At E, swiping down, Swiper hands the gesture back to
// page scrolling (touchReleaseOnEdges / mousewheel.releaseOnEdges)
// and the page scrolls on to the Mazu section; coming back up, the
// entry alignment at the bottom of this block lands on E again.
(function () {
  var el = document.querySelector('.concept-swiper');
  if (!el || typeof Swiper === 'undefined') return;
  var B_INDEX = 2; // slides: 0 KV, 1 A, 2 B, 3 C, 4 D, 5 E
  var swiper = new Swiper(el, {
    direction: 'vertical',
    slidesPerView: 1,
    speed: 650,
    resistanceRatio: 0.85,
    touchReleaseOnEdges: true,
    mousewheel: { releaseOnEdges: true, forceToAxis: true },
    keyboard: { enabled: true, onlyInViewport: true }
  });

  // Card B carries a second photo (IMG_8982) behind the first, with a
  // two-step behaviour: the first downward gesture on B erases the
  // front photo from the bottom up (clip-path, top fixed), revealing
  // the second; only the next gesture slides on to C. An upward
  // gesture on B first restores the front photo. The blocked direction
  // is closed via allowSlideNext / allowSlidePrev, and the gesture
  // that arrives while it is closed is what triggers the photo switch.
  var cardB = el.querySelector('.card-b');
  var bAlt = false;
  var bBusy = false;
  function refreshGuards() {
    var onB = swiper.activeIndex === B_INDEX;
    swiper.allowSlideNext = !(onB && !bAlt) && !bBusy;
    swiper.allowSlidePrev = !(onB && bAlt) && !bBusy;
  }
  function setBAlt(on) {
    bAlt = on;
    bBusy = true;
    cardB.classList.toggle('show-alt', on);
    refreshGuards();
    setTimeout(function () { bBusy = false; refreshGuards(); }, 680);
  }
  swiper.on('slideChange', refreshGuards);
  refreshGuards();

  // Blocked-direction gesture intents on card B (touch): Swiper
  // reports the drag distance on touchEnd; diff < 0 is a swipe up
  // ("next"), diff > 0 a swipe down ("prev").
  swiper.on('touchEnd', function () {
    if (bBusy || swiper.activeIndex !== B_INDEX) return;
    var d = swiper.touches.diff;
    if (!bAlt && d < -45) setBAlt(true);
    else if (bAlt && d > 45) setBAlt(false);
  });
  // Wheel / trackpad intents on card B: observe only; Swiper itself
  // performs the moves that are allowed.
  var wheelAcc = 0;
  var wheelTimer = null;
  el.addEventListener('wheel', function (ev) {
    if (bBusy || swiper.activeIndex !== B_INDEX) return;
    wheelAcc += ev.deltaY;
    if (wheelTimer) clearTimeout(wheelTimer);
    wheelTimer = setTimeout(function () { wheelAcc = 0; }, 200);
    if (!bAlt && wheelAcc >= 30) { wheelAcc = 0; setBAlt(true); }
    else if (bAlt && wheelAcc <= -30) { wheelAcc = 0; setBAlt(false); }
  }, { passive: true });
  // Keyboard intents on card B (Swiper's own keyboard handling is
  // blocked by the same guards and runs first, so this never doubles).
  window.addEventListener('keydown', function (ev) {
    if (bBusy || swiper.activeIndex !== B_INDEX) return;
    if (document.body.style.overflow === 'hidden') return; // menu open
    var r = el.getBoundingClientRect();
    if (r.bottom < 0 || r.top > window.innerHeight) return;
    if (!bAlt && (ev.key === 'ArrowDown' || ev.key === 'PageDown')) setBAlt(true);
    if (bAlt && (ev.key === 'ArrowUp' || ev.key === 'PageUp')) setBAlt(false);
  });

  // Section entry alignment: when page scrolling comes to rest with
  // this section dominating the viewport, align the page so the
  // slider fills the screen exactly - while the cards are browsed,
  // no neighbouring section shows above or below. Only the SECTION
  // is ever aligned, never a slide; and an exit gesture at an edge
  // suppresses the align briefly, so leaving is never pulled back.
  var section = el.closest('.concept') || el.parentElement;
  var exitStamp = 0;
  swiper.on('touchEnd', function () {
    if (swiper.isBeginning || swiper.isEnd) exitStamp = Date.now();
  });
  el.addEventListener('wheel', function (ev) {
    if ((swiper.isBeginning && ev.deltaY < 0) || (swiper.isEnd && ev.deltaY > 0)) exitStamp = Date.now();
  }, { passive: true });
  var alignTimer = null;
  window.addEventListener('scroll', function () {
    if (document.body.style.overflow === 'hidden') return;
    if (alignTimer) clearTimeout(alignTimer);
    alignTimer = setTimeout(function () {
      if (document.body.style.overflow === 'hidden') return;
      if (Date.now() - exitStamp < 1500) return;
      var r = section.getBoundingClientRect();
      var vh = window.innerHeight;
      if (r.top > vh / 2 || r.bottom < vh / 2) return; // not dominating
      var dTop = Math.abs(r.top);
      var dBottom = Math.abs(r.bottom - vh);
      if (Math.min(dTop, dBottom) <= 2) return;        // already aligned
      var target = window.scrollY + (dTop <= dBottom ? r.top : r.bottom - vh);
      window.scrollTo({ top: target, behavior: 'smooth' });
    }, 180);
  }, { passive: true });
})();
