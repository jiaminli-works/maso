// Real visible viewport height, published as the CSS length
// --app-h on the root element. 100dvh under-reports the visible
// height on some phones and in-app browsers - on the user's
// iPhone 16e the concept cards came out small and narrow, with
// the Mazu section peeking in below them - so card C's pin and
// its sticky offset use this measured height instead (see
// .card-c-pin in style.css), with 100dvh as the pre-JS fallback.
// Re-measured when the width changes (rotation, a real resize);
// browser toolbars showing/hiding only change the height, and
// re-measuring then would resize the cards mid-scroll.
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
  // it back; they start open (the user's choice, 2026-12-04),
  // and the chevron turns right when closed.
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

// Card C's photo switch: the card sits in a pin wrapper (the
// card plus one screen of scroll per photo transition) and
// sticks at the top while the wrapper scrolls through; the
// scroll progress through the pin drives the switch directly -
// each photo in turn erases bottom-up (its bottom edge rises),
// revealing the next one underneath, and the captions
// cross-fade alongside. This is the scroll scrub the switch
// used before the script-driven paging, restored when the
// cards went back to native CSS scroll snapping (2026-12-04)
// and generalised the same day when the user appended four
// photos of their own to the original two.
(function () {
  var pin = document.querySelector('.card-c-pin');
  var card = document.querySelector('.card-c');
  if (!pin || !card) return;
  var photos = card.querySelectorAll('.card-c-photo');
  var caps = card.querySelectorAll('.card-c-caption');
  var n = photos.length;
  function clamp01(x) { return Math.max(0, Math.min(1, x)); }
  function update() {
    var measured = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--app-h'));
    var vh = measured || window.innerHeight;
    var total = pin.offsetHeight - vh;
    if (total <= 0) return;
    // A card taller than the screen first scrolls naturally
    // until it sticks (see .card-c in style.css); the scrub
    // runs over the stuck stretch only.
    var lead = Math.max(0, card.offsetHeight - vh);
    var p = clamp01((-pin.getBoundingClientRect().top - lead) / (total - lead));
    // The scrub is divided into one segment per transition:
    // within segment i, photo i erases and caption i + 1 fades
    // in over caption i.
    var seg = p * (n - 1);
    for (var i = 0; i < n - 1; i++) {
      photos[i].style.clipPath = 'inset(0 0 ' + (clamp01(seg - i) * 100) + '% 0)';
    }
    for (var k = 0; k < n; k++) {
      if (!caps[k]) continue;
      var fadeIn = k === 0 ? 1 : clamp01(seg - (k - 1));
      var fadeOut = k === n - 1 ? 1 : 1 - clamp01(seg - k);
      caps[k].style.opacity = String(fadeIn * fadeOut);
    }
  }
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  update();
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
