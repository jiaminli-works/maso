// Full-screen height, published as the CSS length --app-h on
// the root element. Cards B-D size their frames and their type
// from this height (via --uy in style.css), and the design
// reference - the desktop emulator - has no browser toolbars,
// so the basis is the LARGE viewport height (toolbars hidden),
// not the visible one: measured from the visible height, the
// type came out about 10% small on the user's iPhone 16e,
// where Safari's URL bar eats into the view. The measure uses
// a 100lvh probe element, with screen.height as the fallback
// for browsers without lvh units. Re-measured only when the
// width changes (rotation, a real resize); browser toolbars
// showing/hiding change only the visible height, and
// re-measuring then would resize the cards mid-scroll.
(function () {
  var root = document.documentElement;
  var probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:100lvh;visibility:hidden;pointer-events:none;';
  document.body.appendChild(probe);
  var lastWidth = 0;
  function measure() {
    var h = probe.getBoundingClientRect().height || window.screen.height || window.innerHeight;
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

// Desktop nav colour scheme by background (the user's
// direction, 2026-12-08): the bar is transparent, so its
// text stays readable only if its scheme follows whatever
// is sliding underneath. The script samples the page just
// below the bar at its left end (under the title) and its
// right end (under the link row) and flags the bar
// .logo-on-dark / .links-on-dark while a dark surface - a
// photo, a red section, the footer - is under that end;
// the desktop block in style.css gives those states the
// cream scheme. The ends are sampled separately because
// they travel over different backgrounds (the detail
// pages' photo rail on the left, the reading column on
// the right). Desktop sizes only; phones and tablets
// keep the scroll-state scheme above.
(function () {
  var mq = window.matchMedia('(min-width:900px) and (min-height:600px) and (hover:hover) and (pointer:fine)');
  var nav = document.getElementById('nav');
  var logo = nav ? nav.querySelector('.logo') : null;
  var links = nav ? nav.querySelector('.nav-links') : null;
  if (!nav || !logo || !links) return;
  // Homepage only (the user's direction, 2026-12-08):
  // the detail pages keep their earlier scheme - cream
  // at the top, terra once scrolled - and never take
  // these classes.
  if (!document.querySelector('.page.home')) return;
  var DARK = 'img,picture,video,.footer,.section-red';
  // The first opaque surface at the point decides: the
  // walk down the point's element stack stops at a dark
  // surface (a photo, a red section, the footer) or at
  // the first element with a fully opaque background of
  // its own. Translucent overlays - the hero photos
  // carry a full-cover shade div at black 10% - are
  // walked through, and the bar's own elements (an open
  // dropdown) are skipped: the dropdown has no panel, so
  // what shows through it is the page underneath.
  function overDark(x, y) {
    var stack = document.elementsFromPoint(x, y);
    for (var i = 0; i < stack.length; i++) {
      var el = stack[i];
      if (nav.contains(el)) continue;
      if (el.closest(DARK)) return true;
      var bg = window.getComputedStyle(el).backgroundColor;
      var m = /rgba?\(([^)]+)\)/.exec(bg || '');
      if (m) {
        var parts = m[1].split(',');
        if (parts.length < 4 || parseFloat(parts[3]) >= 1) return false;
      }
    }
    return false;
  }
  var queued = false;
  function sample() {
    queued = false;
    // While the bar is mid-slide (its show/hide transition
    // runs after the scroll that triggered it) its bottom
    // can sit above the viewport: clamp the probe to the
    // top edge, where it reads the surface the bar is
    // about to cover, and sample again when the slide
    // ends (below) so the resting state is exact.
    var y = Math.max(0, nav.getBoundingClientRect().bottom + 2);
    var lb = logo.getBoundingClientRect();
    var kb = links.getBoundingClientRect();
    var dLogo = overDark(lb.left + lb.width / 2, y);
    var dLinks = overDark(kb.left + kb.width / 2, y);
    if (dLogo !== null) nav.classList.toggle('logo-on-dark', dLogo);
    if (dLinks !== null) nav.classList.toggle('links-on-dark', dLinks);
  }
  function request() {
    if (!mq.matches || queued) return;
    queued = true;
    window.requestAnimationFrame(sample);
  }
  window.addEventListener('scroll', request, { passive: true });
  window.addEventListener('resize', request);
  window.addEventListener('load', request);
  nav.addEventListener('transitionend', function (e) {
    if (e.propertyName === 'transform') request();
  });
  if (mq.addEventListener) mq.addEventListener('change', request);
  request();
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
    var head = group.querySelector('h3 button');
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

// Soft settle (2026-12-04): replaces CSS scroll snapping, which
// ate the flick momentum on iOS Safari and made scrolling feel
// dry/sticky (the user's report). Nothing here touches the
// gesture itself: scrolling is fully native, and only once it
// has come to a complete stop does this check whether the page
// stopped near a card edge - within 50% of a screen - and, if
// so, glide the remaining distance with a native smooth
// scroll. The effect starts at card B (the user's direction):
// the targets are the tops of card B, card C's pin wrapper and
// card D, and while the viewport top is still inside card A
// (above card B's top) nothing ever settles - card A stays
// completely free. A touch cancels a pending settle, and the
// settle never runs while the menu is open. When a settle
// lands, the landed card's active progress dot plays the
// dot-ping bounce (see style.css) - the user's requested
// pairing, a hint of which of the three cards you are on.
(function () {
  if (!document.querySelector('.card-b')) return; // homepage only
  var timer = null;
  var settling = false;
  var rows = document.querySelectorAll('.card-dots');
  var watch = null;
  function stopWatch() { if (watch) { clearInterval(watch); watch = null; } }
  function ping(idx) {
    var row = rows[idx];
    if (!row) return;
    row.classList.remove('ping');
    void row.offsetWidth; // restart the animation
    row.classList.add('ping');
    row.addEventListener('animationend', function () {
      row.classList.remove('ping');
    }, { once: true });
  }
  function watchArrival(target, idx) {
    stopWatch();
    var tries = 0;
    watch = setInterval(function () {
      tries++;
      var arrived = Math.abs(window.scrollY - target) < 3;
      if (arrived || tries > 24) {
        stopWatch();
        if (arrived) ping(idx);
      }
    }, 50);
  }
  function targets() {
    var list = [];
    var sels = ['.card-b', '.card-c-pin', '.card-d'];
    for (var i = 0; i < sels.length; i++) {
      var el = document.querySelector(sels[i]);
      if (el) list.push(el.getBoundingClientRect().top + window.scrollY);
    }
    return list.sort(function (a, b) { return a - b; });
  }
  function settle() {
    timer = null;
    if (settling) return;
    if (document.body.classList.contains('menu-open')) return;
    // Desktop sizes are out (see the desktop layer in
    // style.css): a wide, mouse-driven screen keeps plain
    // native scrolling, with no gliding into card edges
    // and no paging dots.
    if (window.matchMedia('(min-width:900px) and (min-height:600px) and (hover:hover) and (pointer:fine)').matches) return;
    var list = targets();
    if (!list.length) return;
    var y = window.scrollY;
    if (y < list[0] - 1) return; // still in card A: free scroll
    var best = null;
    var bestIdx = -1;
    var bestDist = Infinity;
    for (var i = 0; i < list.length; i++) {
      var d = Math.abs(list[i] - y);
      if (d < bestDist) { bestDist = d; best = list[i]; bestIdx = i; }
    }
    if (best === null || bestDist < 2 || bestDist > window.innerHeight * 0.50) return;
    settling = true;
    window.scrollTo({ top: best, behavior: 'smooth' });
    watchArrival(best, bestIdx);
    setTimeout(function () { settling = false; }, 650);
  }
  window.addEventListener('scroll', function () {
    if (settling) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(settle, 140);
  }, { passive: true });
  window.addEventListener('touchstart', function () {
    if (timer) { clearTimeout(timer); timer = null; }
    stopWatch();
  }, { passive: true });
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
  var floorCfgs = [['floor3f', 'floor3fHead', 'f3-open'],
   ['floor4f', 'floor4fHead', 'f4-open'],
   ['floorTg', 'floorTgHead', 'tg-open'],
   ['floorJg', 'floorJgHead', 'jg-open']];
  floorCfgs.forEach(function (cfg) {
    var floor = document.getElementById(cfg[0]);
    var fHead = document.getElementById(cfg[1]);
    if (!floor || !fHead) return;
    fHead.addEventListener('click', function () {
      var open = floor.classList.toggle('open');
      main.classList.toggle(cfg[2], open);
      fHead.setAttribute('aria-expanded', String(open));
    });
  });
  // Arriving with a floor's hash (the homepage's 媽祖について
  // link points at gods.html#floor3f) opens that floor: the
  // floors start closed, so without this the jump would land
  // on a collapsed row instead of the floor's gods. Opening a
  // floor never moves its own top - only what is below it
  // slides - so the browser's hash jump stays on target.
  if (window.location.hash.length > 1) {
    var target = document.getElementById(window.location.hash.slice(1));
    var targetFloor = target && target.closest('.gfloor');
    if (targetFloor && !targetFloor.classList.contains('open')) {
      floorCfgs.forEach(function (cfg) {
        if (cfg[0] === targetFloor.id) {
          targetFloor.classList.add('open');
          main.classList.add(cfg[2]);
          document.getElementById(cfg[1]).setAttribute('aria-expanded', 'true');
          targetFloor.scrollIntoView();
        }
      });
    }
  }
})();

// FAQ page: each question row toggles its answer. The motion
// is pure CSS - the answer wrapper unfolds on a grid row
// (0fr/1fr, the gods page's floor-body mechanism; see
// .faq-a-wrap in style.css) so the items, links and footer
// below slide in step, and the chevron rotates to point
// right while the item is closed. This script only toggles
// the class: an earlier version drove the height from JS
// with measured px values, which fought the class rule and
// jittered on open (the user's report, 2026-12-04). Items
// start closed and open on tap (the user's direction).
(function () {
  var items = document.querySelectorAll('.faq-item');
  if (!items.length) return;
  items.forEach(function (item) {
    var head = item.querySelector('.faq-head');
    head.addEventListener('click', function () {
      var closed = item.classList.toggle('closed');
      head.setAttribute('aria-expanded', String(!closed));
    });
  });
})();

// Homepage, tablet sizes only: align the three sections'
// links. Section 1 (Mazu) is the reference and is never
// touched - its links keep the position the centred
// layout gives them. Sections 2 and 3 carry one link
// each, which the centred layout leaves higher up; they
// get extra top margin on their links until their link's
// bottom matches section 1's bottom link's bottom (the
// user's direction, 2026-12-05). CSS cannot express
// "where another element's content landed", so the
// margin is measured: in the centred column an added
// margin moves the link by half its size (the stack
// re-centres around it), hence the doubled adjustment,
// with a second pass to top up any residue. Below the
// tablet range the margins are cleared and the phone
// design's own positions rule.
(function () {
  var bodies = document.querySelectorAll('.home .section-body');
  if (bodies.length < 3) return;
  var links = [];
  for (var i = 0; i < 3; i++) {
    var el = bodies[i].querySelector('.section-links');
    if (!el) return;
    links.push(el);
  }
  var mq = window.matchMedia('(min-width:600px) and (min-height:600px)');
  function gapBelow(el) {
    var section = el.closest('.section');
    return section.getBoundingClientRect().bottom - el.getBoundingClientRect().bottom;
  }
  function align() {
    links[1].style.marginTop = '';
    links[2].style.marginTop = '';
    if (!mq.matches) return;
    var target = gapBelow(links[0]);
    for (var pass = 0; pass < 2; pass++) {
      for (var k = 1; k < 3; k++) {
        var diff = gapBelow(links[k]) - target;
        if (Math.abs(diff) < 1) continue;
        var cur = parseFloat(window.getComputedStyle(links[k]).marginTop) || 0;
        links[k].style.marginTop = (cur + diff * 2) + 'px';
      }
    }
  }
  var queued = false;
  function queue() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () { queued = false; align(); });
  }
  window.addEventListener('load', queue);
  window.addEventListener('resize', queue);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(queue);
  queue();
})();

// Desktop smooth scroll (2026-12-06, the user's reference:
// enkouji.jp): at desktop sizes the wheel no longer drives
// the page directly - Lenis (lenis.min.js, loaded before
// this file) keeps a target scroll position and eases the
// real scroll towards it every frame (its lerp), so the
// page glides and settles like it is on ice. That lag plus
// easing is the whole effect; the scroll position itself
// stays real, so the sticky hero choreography and card C's
// scroll scrub read it exactly as before. Desktop only:
// phones and tablets keep their native scrolling (and the
// soft settle above). While the menu is open the page is
// stopped (the overlay scrolls itself - it carries
// data-lenis-prevent in the markup), and a reduced-motion
// preference skips the effect entirely. Leaving the
// desktop size range destroys the instance; entering it
// creates one.
(function () {
  if (!window.Lenis) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var mq = window.matchMedia('(min-width:900px) and (min-height:600px) and (hover:hover) and (pointer:fine)');
  var lenis = null;
  var rafId = 0;
  function raf(time) {
    if (!lenis) return;
    lenis.raf(time);
    rafId = requestAnimationFrame(raf);
  }
  function start() {
    if (lenis) return;
    lenis = new window.Lenis({ lerp: 0.1 });
    if (document.body.classList.contains('menu-open')) lenis.stop();
    rafId = requestAnimationFrame(raf);
  }
  function stop() {
    if (!lenis) return;
    cancelAnimationFrame(rafId);
    lenis.destroy();
    lenis = null;
  }
  function apply() { if (mq.matches) start(); else stop(); }
  if (mq.addEventListener) mq.addEventListener('change', apply);
  else if (mq.addListener) mq.addListener(apply);
  new MutationObserver(function () {
    if (!lenis) return;
    if (document.body.classList.contains('menu-open')) lenis.stop();
    else lenis.start();
  }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  apply();
})();
