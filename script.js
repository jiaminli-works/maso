// Real visible viewport height, published as the CSS length
// --app-h on the root element. 100dvh under-reports the visible
// height on some phones and in-app browsers - on the user's
// iPhone 16e the concept cards came out small and narrow, with
// the Mazu section peeking in below them - so the concept slider
// and its stage scaling use this measured height instead (see
// .concept in style.css), with 100dvh as the pre-JS fallback.
// Re-measured when the width changes (rotation, a real resize);
// browser toolbars showing/hiding only change the height, and
// re-measuring then would resize the slider mid-scroll.
(function () {
  var root = document.documentElement;
  var lastWidth = 0;
  function measure() {
    var vv = window.visualViewport;
    var h = (vv && Math.abs(vv.scale - 1) < 0.01) ? vv.height : window.innerHeight;
    root.style.setProperty('--app-h', Math.round(h) + 'px');
    lastWidth = window.innerWidth;
  }
  measure();
  window.addEventListener('resize', function () {
    if (window.innerWidth !== lastWidth) measure();
  });
  window.addEventListener('orientationchange', function () {
    setTimeout(measure, 150);
  });
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', function () {
      if (window.innerWidth !== lastWidth) measure();
    });
  }
})();

// Nav: hide on scroll down, show on scroll up. The bar carries
// its opaque background only while it is shown over scrolled
// content: scrolling down never adds it - with the old rule
// (background past 40px, hide past 140px) every downward scroll
// flashed the background on for the stretch just before the
// bar started hiding, which is what the user flagged - while
// scrolling up brings the bar back with its background on, and
// at the top of the page the background fades out (the .at-top
// state in style.css) instead of popping off. The 2px anchor
// keeps tiny direction jitters from toggling anything.
(function () {
  var nav = document.getElementById('nav');
  var anchorY = window.scrollY;
  window.addEventListener('scroll', function () {
    var y = window.scrollY;
    // While the menu is open the bar stays put - its button is
    // the menu's close button for the duration.
    if (document.body.classList.contains('menu-open')) return;
    if (y <= 40) {
      nav.classList.add('at-top');
      nav.classList.remove('scrolled');
      nav.classList.remove('nav-hidden');
      anchorY = y;
    } else if (y > anchorY + 2) {
      nav.classList.remove('at-top');
      nav.classList.remove('scrolled');
      if (y > 140) nav.classList.add('nav-hidden');
      anchorY = y;
    } else if (y < anchorY - 2) {
      nav.classList.remove('at-top');
      nav.classList.remove('nav-hidden');
      nav.classList.add('scrolled');
      anchorY = y;
    }
  }, { passive: true });
})();

// Menu overlay: opens with a top-to-bottom unfold (the .open
// class in style.css) and folds back up on close; the hidden
// attribute is only restored once the fold has finished. One
// button does both jobs: while the menu is open the hamburger
// stays on top of the overlay and its lines morph into the
// close x (the body.menu-open rules in style.css), so opening
// and closing are one smooth switch.
(function () {
  var overlay = document.getElementById('menuOverlay');
  var dim = document.getElementById('menuDim');
  var btn = document.getElementById('menuBtn');
  var closeTimer = null;
  function openMenu() {
    if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
    dim.classList.add('on');
    overlay.hidden = false;
    // A reflow between unhiding and adding .open, so the unfold
    // transition starts from the folded state instead of
    // jumping straight to open.
    void overlay.offsetWidth;
    overlay.classList.add('open');
    document.body.classList.add('menu-open');
    document.getElementById('nav').classList.remove('nav-hidden');
    btn.setAttribute('aria-label', 'メニューを閉じる');
    btn.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
  }
  function closeMenu() {
    overlay.classList.remove('open');
    dim.classList.remove('on');
    document.body.classList.remove('menu-open');
    btn.setAttribute('aria-label', 'メニューを開く');
    btn.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
    closeTimer = setTimeout(function () {
      overlay.hidden = true;
      closeTimer = null;
    }, 820);
  }
  btn.addEventListener('click', function () {
    if (overlay.classList.contains('open')) closeMenu();
    else openMenu();
  });
  // The chevron groups are accordions: tapping the heading
  // (its chevron included) folds its link list away or brings
  // it back; they start closed (the user's choice - the design
  // shows them open), and the chevron turns right when closed.
  // The lone heading has no chevron and no list, so it is
  // skipped - its own link takes the tap instead.
  overlay.querySelectorAll('.menu-group').forEach(function (group) {
    var head = group.querySelector('h3');
    if (!head || !group.querySelector('.menu-chev')) return;
    head.setAttribute('aria-expanded', String(!group.classList.contains('closed')));
    head.addEventListener('click', function () {
      var closed = group.classList.toggle('closed');
      head.setAttribute('aria-expanded', String(!closed));
    });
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

// Gods page: the floor header （民間信仰の神々 本館２階, with the
// chevron at its right) is an accordion button for the gods
// list under it. Tapping it folds the list away; the blocks
// below slide up and the canvas shrinks (the .list-closed
// rules in style.css). It starts open, as designed.
(function () {
  var main = document.querySelector('.gods');
  var head = document.querySelector('.gods-floor-top');
  if (!main || !head) return;
  head.setAttribute('role', 'button');
  head.setAttribute('aria-expanded', 'true');
  head.addEventListener('click', function () {
    var closed = main.classList.toggle('list-closed');
    head.setAttribute('aria-expanded', String(!closed));
  });
  // The floor headers with a body （媽祖殿 3F, Figma 692:1123;
  // 仏教諸尊 4F, Figma 692:1161; 道教諸神・天公廟, Figma
  // 692:1211; 済公道場, Figma 692:1243) open their floors'
  // god lists:
  // the .open class unfolds the grid body inside the floor
  // menu, and the matching .fN-open class on the page sets
  // the shift variable that slides the links and footer down
  // and grows the canvas (see the .gods rule in style.css).
  // They start closed, and each works in any combination
  // with the others and with the 2F collapse above.
  [['floor3f', 'floor3fHead', 'f3-open'],
   ['floor4f', 'floor4fHead', 'f4-open'],
   ['floorTg', 'floorTgHead', 'tg-open'],
   ['floorJg', 'floorJgHead', 'jg-open']].forEach(function (cfg) {
    var floor = document.getElementById(cfg[0]);
    var fHead = document.getElementById(cfg[1]);
    if (!floor || !fHead) return;
    fHead.addEventListener('click', function () {
      var open = floor.classList.toggle('open');
      main.classList.toggle(cfg[2], open);
      fHead.setAttribute('aria-expanded', String(open));
    });
  });
})();
