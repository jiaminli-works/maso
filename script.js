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
  var DARK = 'img,picture,video,.footer,.section-red,.zh-panel';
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
    var dLinks = overDark(kb.left + kb.width / 2, y) || overDark(kb.right - 9, y);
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
// settle never runs while the menu is open.
(function () {
  if (!document.querySelector('.card-b')) return; // homepage only
  var timer = null;
  var settling = false;
  var watch = null;
  function stopWatch() { if (watch) { clearInterval(watch); watch = null; } }
  function watchArrival(target, idx) {
    stopWatch();
    var tries = 0;
    watch = setInterval(function () {
      tries++;
      var arrived = Math.abs(window.scrollY - target) < 3;
      if (arrived || tries > 24) {
        stopWatch();
      }
    }, 50);
  }
  function targets() {
    var list = [];
    var sels = ['.card-b', '.card-c-pin', '.card-d'];
    for (var i = 0; i < sels.length; i++) {
      var el = document.querySelector(sels[i]);
      if (el && el.getClientRects().length) list.push(el.getBoundingClientRect().top + window.scrollY);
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
    // and no page numbers.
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

// Language switch (2026-12-14): the footer button toggles
// Japanese / Traditional Chinese. The choice is stored and
// restored before first paint by the inline script in each
// page's head; CSS keys the zh-TW homepage panels off
// html[data-lang]. Homepage text is translated in place
// from the table below - written for Taiwan usage, not
// word-for-word (媽祖娘娘, 拜拜, 求姻緣, 點光明燈) - and
// restored from the stored originals when switching back.
// Detail-page body text is not translated yet; their nav,
// menu and footer terms are, via the shared entries.
(function () {
  var ZH = {
    '東京媽祖廟について': '關於東京媽祖廟',
    '神様たち': '供奉神明',
    'よくある質問': '常見問題',
    'アクセス': '交通指南',
    'お参り': '參拜',
    '境内案内': '境內導覽',
    '参拝手順': '參拜流程',
    'ご祈願': '祈願',
    '縁結び': '求姻緣',
    '光明灯': '光明燈',
    '年間行事': '年度祭典',
    // Card A
    '線香の香りが': '線香香氣裊裊',
    '神様と人の距離を': '人與神明間的距離',
    'そっと近づけてくれる': '於無聲無息間緩緩拉近',
    '仏様も、道教の神様も': '佛祖還有道教的諸神們',
    '海の守り神の媽祖様も': '守護著海洋的媽祖娘娘',
    'さまざまな神様が集う': '眾多神明齊聚在這一堂',
    '台湾式の祈りの場所': '',
    // Card B
    '代表としての媽祖様は、': '身為代表的媽祖娘娘，',
    '遠い昔、福建から来ました。': '很久以前，自福建而來。',
    '海を渡る人々が、': '渡海的人們，',
    '故郷の神様をそっと胸に抱いて。': '把故鄉的神明悄悄放在心上。',
    '台湾の人にとって、': '對台灣人來說，',
    '神様は遠い存在ではありません。': '神明從來不是遙遠的存在。',
    '家族の健康、仕事、恋、受験。': '家人健康、工作、愛情、考試——',
    '願いごとの数だけ、': '有多少心願，',
    '寄り添ってくれる神様がいます。': '就有多少位神明陪伴守護。',
    // Card D
    '線香の煙のなかで、': '在線香的煙霧之中，',
    '人々は静かに手を合わせます。': '人們靜靜地合掌。',
    'そこにあるのは、': '那裡有的，',
    'むずかしい教えより、': '不是什麼艱深的教義，',
    '海の向こうから受けついだ、': '而是自海的另一端傳承而來、',
    'あたたかい祈りの心です。': '溫暖的祈願之心。',
    // Japanese sections (tablet/desktop zh-TW still shows them)
    '神様:': '神明：',
    '湄洲の女性から': '從湄洲的女子，',
    '海の守護神へ': '成為海洋的守護神',
    '媽祖（マソ）は、': '媽祖娘娘，',
    '海の安全を守ってくれる神様です。': '是守護海上平安的神明。',
    'むかし、中国で生まれた女の子が、': '相傳從前有位出生於福建的女子，',
    '人々を助けたことから神様になったといわれています。': '因救助眾人而得道成神。',
    '今では、台湾や中国などで多くの人に大切にされています。': '如今在台灣等地，深受人們敬愛。',
    '船に乗る人や旅行する人たちを見守ってくれる、やさしい神様です。': '她溫柔地守護著出海與遠行的人們。',
    '媽祖について': '認識媽祖娘娘',
    '神様たちのこと': '供奉神明',
    'お祈り:': '祈願：',
    '五感に残る': '留在五感裡的',
    '参拝体験を': '參拜體驗',
    '線香に火をつけて、': '點起一炷香，',
    '海の女神・媽祖様に願いを伝える。': '向海之女神媽祖娘娘訴說心願。',
    'ここは台湾式のお参りができる場所です。': '這裡可以體驗台灣式的拜拜。',
    '作法に自信がなくても大丈夫。手ぶらで来て、気持ちひとつでOK。': '不懂規矩也沒關係，空手前來，心誠則靈。',
    '縁結び、仕事、受験、健康。あなたの願いを、立ちのぼる煙にのせてみませんか？': '姻緣、工作、考試、健康——把你的心願，託付給裊裊升起的香煙吧。',
    '境内:': '境內：',
    '煙をたどって': '循著香煙，',
    '三つの祈りへ': '走進三種祈願',
    '東京媽祖廟には、': '東京媽祖廟有',
    '本館・天公廟・済公道場の3つのお堂があります。': '本館、天公廟、濟公道場三座殿堂。',
    'それぞれに違う神様、違う表情。': '每座殿堂供奉的神明不同，氛圍也不同。',
    'お堂ごとに、飾られているものも、流れる空気も少しずつ違います。': '殿內的陳設與流動的空氣，都各有特色。',
    '朱色の柱、龍の彫刻、ゆらめく灯り。細部まで作り込まれた空間で、台湾の廟の空気にふれてみてください。': '朱紅的柱子、龍的雕刻、搖曳的燈火——來感受台灣廟宇的氛圍吧。'
  };
  // The zh-TW text card (2026-12-14): below the KV, card B
  // carries a short conceptual introduction written for a
  // Taiwan audience - Mazu culture needs no explaining
  // there, so the copy introduces this temple in Tokyo
  // instead. Card D is hidden in zh-TW (style.css), leaving
  // KV, the text card and the photo-switch card.
  var ZH_CARD_B_TEXT =
    '在東京也有一座媽祖廟<br>' +
    '媽祖信仰對台灣人並不陌生<br>' +
    '全台九百多座媽祖廟<br>' +
    '一千五百萬信眾的心之所向<br>' +
    '陌生的是這一座<br>' +
    '旅日華僑盼了三十多年<br>' +
    '終於在東京落成的媽祖廟<br>' +
    '在異鄉的日常裡<br>' +
    '這裡是文化信仰與人情交會之處<br>' +
    '也是讓心安頓下來的所在';
  Object.assign(ZH, {
    "について": "關於",
    "東京媽祖廟へようこそ": "歡迎來到東京媽祖廟",
    "台湾で長く愛されてきた": "在台灣長年深受敬愛的",
    "海の女神": "海之女神",
    "「媽祖（マソ）さま」": "「媽祖娘娘」，",
    "をまつる、あたたかい祈りの場所です。": "這裡是供奉媽祖娘娘、溫暖的祈願之所。",
    "日": "在",
    "本で暮らす台湾の方々にとって、ふるさとを思い出せる、心のよりどころ。そして日本の方や旅で訪れた方にとっては、台湾の文化にそっとふれられる、小さな入口です。": "日本生活的台灣人來說，這裡是能想起故鄉的心靈寄託；對日本朋友與旅人而言，則是一扇輕輕觸碰台灣文化的小門。",
    "台湾と日本は、昔から心の近い隣人同士。震災のとき、台湾から届いたたくさんの思いやりを、私たちは忘れません。この廟が、二つの国をつなぐ、やさしい架け橋になれたらと願っています。": "台灣與日本，自古就是心靈相近的鄰居。震災時來自台灣的種種關懷，我們始終銘記在心。願這座廟，成為連結兩地溫柔的橋樑。",
    "はじめての方も、ふらりと立ち寄っただけの方も、どうぞ気軽にお入りください。": "無論是第一次來，或只是路過，都歡迎輕鬆入內參拜。",
    "ここは、誰にとっても「ただいま」と言える場所でありたい。そんな思いで、今日も扉を開けています。": "我們希望這裡，是任何人都能說一聲「我回來了」的地方。懷著這樣的心意，今天也敞開著大門。",
    "ご挨拶": "董事長的話",
    "媽祖（まそ）様は、台湾及び中国沿海部を中心\nに 信仰を集める女神です。世界中に2000箇所以上も ある媽祖廟（媽祖様をおまつりするお寺）では、 総信徒数2億人以上を擁しています。": "媽祖娘娘是台灣及中國沿海地區廣受信仰的女神。全球供奉媽祖的廟宇超過兩千座，信眾總數逾兩億人。",
    "その媽祖信仰 が最も篤い台湾では、900余りの媽祖廟が存在し、 信徒数は1500万人以上います。このように媽祖信 仰が篤いのは、媽祖様の究極の慈悲の心と、優美 な伝統的文化が融合した結果と言えましょう。": "而媽祖信仰最為虔誠的台灣，有九百多座媽祖廟，信眾超過一千五百萬人。信仰如此深厚，正是媽祖娘娘無邊的慈悲，與優美的傳統文化相融合的結果。",
    "日本における台湾の華僑は、ここ30数年来ずっと 媽祖廟建設を願ってきましたが、このたび多くの ご縁をいただき、皆様のお陰で念願の東京媽祖廟 が誕生いたしました。": "旅日台灣華僑三十多年來一直盼望興建媽祖廟，如今承蒙各方因緣與大家的護持，東京媽祖廟終於誕生。",
    "私達の人生という長い航海には、仏様の教えに よって自分を見つめることがとても大切です。 そして真に幸せな人生を送るためには、正しい 信仰と修行が非常に重要です。言い換えれば、 宗教の支えがあってこそ、弱い心に負けない不 屈の闘志と、社会や家庭などにおける全ての苦 難に打ち勝つ力が養えるのです。": "人生如一場漫長的航行，藉由佛法的教誨觀照自己，至關重要。而要擁有真正幸福的人生，正確的信仰與修行不可或缺。換言之，正因為有宗教的支撐，我們才能培養不向脆弱低頭的意志，以及克服社會與家庭種種苦難的力量。",
    "まさに媽祖廟は、このような文化、宗教、人々 の情熱、心の交流と支えの場所となり、皆さま の心が癒やされる場となることと、私は確信し ています。また媽祖様のお導きによって、天災 の減少、皆様のご健康・ご発展を心よりお祈り申 し上げます。私達一同、この東京媽祖廟を永遠に 守り発展させていきたいと強く願っています。": "我深信，媽祖廟將成為文化、宗教、人情交流與彼此扶持的場所，療癒每一位來訪者的心。並祈願在媽祖娘娘的庇佑下，天災減少，眾人健康、發展順遂。我們全體將齊心守護東京媽祖廟，讓它永續發展。",
    "皆様のご支援、ご協力を心よりお願い申し上げます。": "衷心懇請各位的支持與協助。",
    "2013年10月": "2013年10月",
    "東京媽祖廟　董事長": "東京媽祖廟　董事長",
    "新宿・百人町、": "新宿・百人町，",
    "多様な文化が行き交う街へ。": "一處多元文化交會的街區。",
    "東京媽祖廟までの道のりを、": "前往東京媽祖廟的路，",
    "ご案内します。": "為您指引。",
    "東京都新宿区百人町1丁目-24-12": "東京都新宿區百人町1丁目24-12",
    "Google Mapで確認": "在 Google 地圖查看",
    "開門時間": "開放時間",
    "平日": "平日",
    "電車でお越しの方": "搭電車前來",
    "中央・総武線": "JR中央・總武線",
    "大久保駅南口から徒歩約1分": "大久保站南口步行約1分鐘",
    "山手線": "JR山手線",
    "新大久保駅から徒歩約6分": "新大久保站步行約6分鐘",
    "車でお越しの方": "開車前來",
    "当施設には専用駐車場がございません。": "本廟未設專用停車場。",
    "お車でお越しの際は、近隣のコインパーキングをご利用ください。": "開車前來請利用附近的投幣式停車場。",
    "周辺の道路状況を考慮し、公共交通機関でのご来訪をおすすめしております。": "考量周邊道路狀況，建議搭乘大眾運輸前來。",
    "赤い糸の神様に、": "向紅線之神，",
    "ご縁をお願いする。": "祈求好姻緣。",
    "運": "命",
    "命の赤い糸」の由来となった縁結びの神様・月下老人に、良いご縁を祈る祈願です。初めての方も、流れに沿って進めば大丈夫。東京で、本場の縁結びを体験できます。": "運的紅線」典故所由來的姻緣之神——月下老人，祈求良緣。第一次來也沒關係，跟著流程走即可。在東京，也能體驗道地的求姻緣。",
    "縁結び祈願": "求姻緣",
    "旧暦でめぐる信仰の一年": "以農曆走過信仰的一年",
    "神仏の聖誕と祭典日": "神佛聖誕與祭典日",
    "一般的な旧暦日": "常見農曆日期",
    "玉皇上帝": "玉皇上帝",
    "福徳正神・済公（一部伝統）": "福德正神・濟公（部分傳統）",
    "観音誕": "觀音佛誕",
    "武財神趙公明": "武財神趙公明",
    "準提仏母": "準提佛母",
    "天上聖母媽祖": "天上聖母媽祖",
    "東京媽祖廟の重要な年中祭典": "東京媽祖廟重要的年度祭典",
    "韋駄菩薩": "韋馱菩薩",
    "観音成道": "觀音成道",
    "関聖帝君": "關聖帝君",
    "地蔵王菩薩": "地藏王菩薩",
    "月下老人": "月下老人",
    "中壇元帥哪吒": "中壇元帥哪吒",
    "観音出家": "觀音出家",
    "薬師如来": "藥師如來",
    "一つの日に固定できない神々": "日期不固定的神明",
    "五営将軍、地虎将軍、太歳星君、伽藍護法、": "五營將軍、地虎將軍、太歲星君、伽藍護法、",
    "孔雀明王、摩利支天などは、廟・法派・地域によって": "孔雀明王、摩利支天等，依廟宇、法派與地區不同，",
    "聖誕、成道日、法会日が異なります。": "聖誕、成道日與法會日各有差異。",
    "祭典は誕生日会だけではない": "祭典不只是慶生",
    "祝寿、読経、供物、奉納演劇、進香、遶境などを伴います。": "還包含祝壽、誦經、供品、酬神戲、進香與遶境等。",
    "媽祖誕は東京媽祖廟の重要な年中祭典で、": "媽祖聖誕是東京媽祖廟重要的年度祭典，",
    "天公生は天を敬い福を祈る日です。": "天公生則是敬天祈福的日子。",
    "日付の見方": "日期說明",
    "以上は台湾で一般的な旧暦日です。": "以上為台灣常見的農曆日期。",
    "新暦の日付は毎年変わります。": "國曆日期每年不同。",
    "東京媽祖廟の実施日、申込、公開範囲は": "東京媽祖廟的舉辦日期、報名與開放範圍，",
    "その年の案内を確認してください。": "請以當年度公告為準。"
  });
  Object.assign(ZH, {
    "よくある": "常見",
    "質問": "問題",
    "よく寄せられる質問を掲載しております。": "以下整理常見問題。",
    "誰でも自由に参拝できますか？": "任何人都可以自由參拜嗎？",
    "・はじめてでも、ひとりでも、見学でも、気軽に回って見てください": "・第一次來、一個人來，或只是參觀，都歡迎輕鬆走走看看。",
    "お参りするときに、お賽銭は必要ですか？": "參拜時需要添香油錢嗎？",
    "・お参りは無料です。": "・參拜免費，隨喜功德。",
    "どのような願い事をすることができますか？": "可以祈求哪些心願？",
    "・縁結びや家内安全、無病息災、商売繁盛など、さまざまな願い事を祈願できます。詳しくは受付でご相談ください。": "・姻緣、闔家平安、身體健康、生意興隆等，種種心願皆可祈求。詳情請洽服務台。",
    "おみくじやお守りを購入できますか？": "可以求籤、請平安符嗎？",
    "・はい、受付でお求めいただけます。お守りやおみくじの種類は、時期によって変わります。": "・可以，服務台皆有提供。平安符與籤詩的種類會依時期而有所不同。",
    "どのような行事が行われますか？": "廟裡會舉辦哪些活動？",
    "・媽祖様のご生誕祭など、旧暦に合わせた行事を年間を通して行っています。": "・全年依農曆舉辦各項慶典，如媽祖聖誕等。",
    "写真や動画を撮影してもいいですか？": "可以拍照、錄影嗎？",
    "・境内での撮影は可能ですが、参拝中の方への配慮をお願いします。祈願中の撮影はご遠慮ください。": "・境內可以拍攝，但請顧及正在參拜的信眾；祈願進行中請勿拍攝。",
    "車椅子やベビーカーでも参拝できますか？": "輪椅或嬰兒車可以入內參拜嗎？",
    "・はい、参拝できます。段差のある場所ではスタッフがお手伝いしますので、お声がけください。": "・可以。遇到階梯或高低差處，工作人員會協助，請隨時告知。",
    "開門の時間は何時ですか？": "開放時間是幾點？",
    "・開門は午前9時、閉門は午後5時30分です。": "・上午9點開門，下午5點30分關門。",
    "光明燈をお供えする際、生まれた年月日時と干支を書かなければなりませんか?": "點光明燈時，需要填寫出生年月日時與生肖嗎？",
    "・光明燈に書くのは、姓名、生年月日、住所です。他には書く必要はありません。": "・光明燈上填寫姓名、生年月日與住址即可，其他都不必寫。",
    "廟に参拝できない人のために、代理で光明燈を寄進することは可能ですか?": "無法親自到廟的人，可以代為點光明燈嗎？",
    "・希望があれば、代理でも手続きは可能です。光明燈は、もともとは航海中の安全のための光でしたので、人々の生きる道標になります。他の人のために光明燈をお供えすることは、あなたの功徳を積むことにもなります。": "・可以代為辦理。光明燈原本是守護航海平安的光，如今成為指引人生的明燈。為他人點燈，也是為自己積功德。",
    "光明燈を寄進したあと、他に何かすべきことはありますか?": "點了光明燈之後，還需要做什麼嗎？",
    "・祈り、さらに多くの善行を積むことです。旧暦の毎月1日と15日は廟で読経されますが、各自都合のいい日時に廟に来てお線香、生花や果物をお供えして自分の心と向き合い、仏様のご恩に感謝することも大切です。": "・誠心祈願，並多行善事。廟裡於農曆每月初一、十五誦經，也歡迎在方便的時間來廟裡上香、供花果，沉澱心靈，感念佛恩。",
    "光明燈の寄進には特別な儀式はありますか?有効期限はありますか?": "點光明燈有特別的儀式嗎？有效期限多久？",
    "・廟では点灯の儀式がありますから、生花や果物などのお供え物を持って、ご本人が参拝することをお勧めします。廟の担当者は申込書にあなたの氏名、生年月日、住所を記入して読経します。1年に一度、光明燈を寄進しましょう。": "・廟裡會舉行點燈儀式，建議本人帶著鮮花、水果等供品親自參拜。廟方人員會在申請表上登記姓名、生年月日與住址，並誦經祈福。光明燈一年點一次即可。",
    "多くの燈を寄進すればするほど、願い事は多く叶うのでしょうか?": "點越多盞燈，心願就越容易實現嗎？",
    "・希望があれば多くの燈を寄進することもできます。光明燈を寄進することは、実社会で慈善事業をするなどの功徳を積むことと等しい尊い行為です。": "・若有意願，可以多點幾盞。點光明燈如同在社會上行善布施，是積功德的善舉。",
    "光��燈をお供えする人だけが、ご加護を受けることができるのですか?お金がない場合、どうすれば良いのですか?": "只有點光明燈的人才能得到庇佑嗎？如果沒有錢，該怎麼辦？",
    "・道教では、お金が有るか無いかで人々を区別しません。正しい行いをすることを「心行」と言います。「心燈を灯す」という言葉があるように、常に心行を続けていれば、同じくご加護が受けられます。金銭的なゆとりがある人は、寄付することによって「心行」の気持ちを表すことができるでしょう。": "・道教不以有錢沒錢區分人。行正道稱為「心行」。正如「點亮心燈」所說，只要持續修心行善，同樣能得到庇佑。經濟寬裕的人，則可透過捐獻表達這份心意。",
    "東京媽祖廟には、": "東京媽祖廟有",
    "本館・天公廟・済公道場": "本館、天公廟、濟公道場",
    "の3つのお堂があります。": "三座殿堂。",
    "本": "本",
    "館の2階には民間信仰の神々、3階には代表的な神様である媽祖を祀る「媽祖殿」、4階には仏教の仏様や菩薩、護法神が祀られています。": "館二樓供奉民間信仰諸神，三樓是供奉媽祖娘娘的「媽祖殿」，四樓供奉佛教佛菩薩與護法神。",
    "天公廟は本館の向かい側に、済公道場は本館の左側にあります。": "天公廟在本館對面，濟公道場在本館左側。",
    "本館": "本館",
    "境内マップ": "境內地圖",
    "あなたの願いを、": "讓你的心願，",
    "一年間灯し続ける。": "整年亮著光。",
    "お": "將",
    "名前の入った灯りを廟にお供えし、旧暦の毎月1日と15日の読経とともに、家内安全・無病息災などを祈願します。": "寫有姓名的燈供奉在廟中，配合農曆每月初一、十五的誦經，祈求闔家平安、身體健康。",
    "仏教に伝わる、こんな物語があります。": "佛教裡流傳著這樣一個故事。",
    "貧しい女性が、": "一位貧窮的女子，",
    "仏様の姿に、胸を打たれました。": "被佛陀的身影深深打動。",
    "大きなお布施はできません。": "她供不起豐厚的布施，",
    "あるのは、わずかな小銭だけ。": "只有僅有的幾枚小錢。",
    "それで油を買い、": "她買了油，",
    "小さな灯りをひとつ、供えました。": "供上一盞小小的燈。",
    "「どうか、この光が、": "「願這道光，",
    "永遠に消えませんように。」": "永遠不要熄滅。」",
    "夜が明けると、": "天亮時，",
    "並んでいた灯りは、すべて消えていました。": "並排的燈火全都熄了，",
    "ただひとつ、": "唯有她那一盞，",
    "彼女の灯りだけが、輝いていました。": "依然明亮。",
    "仏様は言いました。": "佛陀說：",
    "「この人は、いつか仏になるだろう」と。": "「此人將來必定成佛。」",
    "お願いの流れ": "點燈流程",
    "お名前と生年月日をご登録いただくと、廟で灯りをともし、読経とともに幸せを祈ります。": "登記姓名與生年月日後，廟方會為您點燈，並誦經祈福。",
    "ご利用の前に": "點燈須知",
    "灯りの種類や受付方法は変更になる場合があります。最新の情報は、受付でご確認ください。": "燈的種類與受理方式可能調整，最新資訊請洽服務台。",
    "はじめてでも、": "第一次來也好，",
    "ふらりと立ち寄った": "只是路過進來看看",
    "だけでも大丈���。": "也沒關係。",
    "けむりに想いをのせて、": "把心意託付給香煙，",
    "四つの階段、三箇所": "走過四個步驟、三處殿堂，",
    "をのぼってみましょう。": "一起上樓參拜吧。",
    "線香を受け取る": "領取線香",
    "1階の受付で線香を受け取るか、香油料を納めて求めます。一般に一人約7本で、各殿に1本ずつ供えます。": "在一樓服務台領取線香，或添香油錢索取。一般一人約七炷，每座殿堂上一炷。",
    "最初に天公炉を拝む": "先拜天公爐",
    "建物を出て、屋外の天公炉で天の神々に焼香し、氏名と参拝の目的を伝えます。": "走出建築，在戶外天公爐向天界諸神上香，稟報姓名與參拜來意。",
    "階順に参拝する": "依樓層順序參拜",
    "2階の関帝殿、3階の媽祖殿、4階の観音殿へ進み、各階で焼香します。": "依序前往二樓關帝殿、三樓媽祖殿、四樓觀音殿，每層樓上香。",
    "心を込めて祈る": "誠心祈願",
    "焼香の際、心の中で氏名、住所、願い事を述べ、神仏へ真心を伝えます。": "上香時在心中默念姓名、住址與心願，向神佛傳達誠意。"
  });
  Object.assign(ZH, {
    "さまざまな神様が、": "眾多神明，",
    "ひとつの場所に": "齊聚一堂",
    "台": "台",
    "湾のお寺には、道教や仏教、民間信仰など、さまざまな背景を持つ神様が祀られています。生まれも役割も異なる神様たちが、同じお寺に集まり、人々の願いや暮らしを見守っています。": "灣的廟宇裡，供奉著道教、佛教與民間信仰等不同背景的神明。出身與職掌各異的祂們齊聚同一座廟，守護人們的心願與生活。",
    "そんな台湾ならではの、懐の深い信仰文化に触れてみませんか？": "來感受這份台灣特有、包容深厚的信仰文化吧。",
    "民間信仰の神々": "民間信仰諸神",
    "本館２階": "本館二樓",
    "三国の武将から忠義の神へ": "從三國武將到忠義之神",
    "関聖帝君（グアンシェンディジュン）は、約束は絶対に守る、ひげがトレードマークの「最強の義理堅い武将」の神様。": "關聖帝君重然諾、守信用，一把美髯是祂的標誌，是最重義氣的武將之神。",
    "三国時代の蜀漢の武将・関羽（字は雲長）が原型。忠義と信義で知られ、武聖として正義と誠実な商いを守ります。": "原型為三國蜀漢名將關羽（字雲長），以忠義信義著稱，被尊為武聖，守護正義與誠信經營。",
    "形にとらわれない慈悲の僧": "不拘形式的慈悲僧人",
    "済公": "濟公",
    "済公（ジーゴン）はボロボロの服で、お酒も肉もOK。でも困っている人は絶対に見捨てない、「ヤバいお坊さん」の神様。": "濟公衣衫襤褸、酒肉不忌，卻從不袖手旁觀有難之人，是位行事出格的活佛。",
    "南宋の僧・道済(俗名・李修縁)が原型。杭州の霊隠寺や浄慈寺にゆかりがあり、善を勧め弱者を助けた慈悲の物語が伝わります。": "原型為南宋僧人道濟（俗名李修緣），與杭州靈隱寺、淨慈寺淵源深厚，流傳著勸善濟弱的慈悲故事。",
    "土地と暮らしの守護": "守護土地與生活",
    "福徳正神": "福德正神",
    "福徳正神（フードゥージョンシェン）は、台湾の街角でおなじみ、あなたの町を見守る「ご近所の神様」。": "福德正神是台灣街頭巷尾熟悉的身影，是守護地方的「鄰里之神」。",
    "台湾では「土地公（トゥーディーゴン）」の名で親しまれ、地域や家庭、毎日の暮らしを守ってくれます。東京の福徳正神は、台湾・南投県にある竹山紫南宮から分霊されました。": "在台灣，人們親切地稱祂為「土地公」，守護地方、家庭與日常。東京的福德正神分靈自台灣南投竹山紫南宮。",
    "赤い糸の縁・": "紅線姻緣・",
    "台北霞海城隍廟からの分霊": "分靈自台北霞海城隍廟",
    "月下老人（ユエシアラオレン）、略して月老（ユエラオ）は、運命の人と赤い糸で結んでくれる、台湾・中国の「縁結びの神様」。": "月下老人，簡稱月老，是台灣與中國的姻緣之神，以紅線牽起有緣人。",
    "結婚や人との縁を司り、月老の赤い糸は人と人とのつながりを表します。東京の月下老人は、台湾・台北の霞海城隍廟から分霊されました。": "祂掌管婚姻與人際緣分，紅線象徵人與人之間的連結。東京的月下老人分靈自台灣台北霞海城隍廟。",
    "東京媽祖廟・縁結び": "東京媽祖廟・求姻緣",
    "黒虎に乗る玄壇元帥": "騎黑虎的玄壇元帥",
    "武財神": "武財神",
    "武財神（ウーツァイシェン）は、黒い顔にムチ、さらに黒い虎にまたがる、見た目が最強の「お金の神様」。": "武財神黑面執鞭、跨騎黑虎，威風凜凜，是掌管財富之神。",
    "一般に趙公明（別名・玄壇元帥）を指します。財運を守り、仕事や取引では勇気・正直さ・信用を大切にする人を応援します。": "一般指趙公明（又稱玄壇元帥），守護財運，特別眷顧在工作與交易中勇敢、正直、重信用的人。",
    "蓮華から蘇った哪吒太子": "蓮花化身的哪吒太子",
    "中壇大元帥": "中壇元帥",
    "中壇大元帥（ジョンタン・ダーユエンシュアイ）こと哪吒太子（ナージャー・タイヅー）は、火の車輪で空を駆ける、大人気の「少年ヒーロー」の神様。": "中壇元帥哪吒太子腳踏風火輪、遨遊天際，是深受喜愛的少年英雄神明。",
    "仏教の守護神と民間伝承が重なって生まれた存在です。風火輪（ふうかりん）と火尖槍（かせんそう）を手にした少年の神将で、勇気、行動力、守る力の象徴とされています。": "祂融合佛教護法與民間傳說，手持火尖槍、腳踏風火輪，是勇氣、行動力與守護的象徵。",
    "神卓の下を守る虎爺": "守護神桌下的虎爺",
    "地虎将軍": "地虎將軍",
    "地虎将軍（ディーフー・ジャンジュン）は、神様の足元で静かに見守る、台湾で大人気の「トラの神様」。": "地虎將軍靜靜守在神明腳邊，是台灣人氣極高的虎神。",
    "台湾で広く信仰されている虎爺（フーイエ）の一つの姿で、神卓の下に祀られることから「下壇将軍」とも呼ばれます。トラの強さで邪気を追い払い、参拝者とお寺の敷地を守ってくれます。": "祂是台灣廣受信仰的虎爺之一，因供奉於神桌之下，又稱「下壇將軍」，以虎威驅邪，守護信眾與廟境。",
    "六十年で巡る年の神": "六十年一巡的值年之神",
    "太歳星君": "太歲星君",
    "太歳星君（タイスイ・シンジュン）は、1年ごとに担当が入れ替わる、60人チームの「その年の守り神」。": "太歲星君每年輪值，由六十位神明輪流擔任「值年守護神」。",
    "特定の1柱ではなく、60年で一巡する干支（六十干支）に合わせて、毎年別の神様が当番になります。年ごとの巡りを見守り、無事を祈るとともに、毎日を慎重に過ごす心も促してくれます。": "祂並非單一位神明，而是依六十甲子干支，每年由不同的太歲當值，守護流年平安，也提醒人們謹慎度日。",
    "五雷を統べ衆生を導く雷祖": "統御五雷、引導眾生的雷祖",
    "九天應元雷聲": "九天應元雷聲",
    "普化天尊": "普化天尊",
    "民間で雷祖（レイズー）とも呼ばれ、雷をまとめて操る、道教の「雷のボス」の神様。": "民間尊稱「雷祖」，是道教統御雷霆之神。",
    "道教で雷の神様として仰がれ、神霄雷法という教えで雷霆（らいてい）を率いる重要な天尊です。雷は、威厳・邪気払い・天地の秩序の象徴とされています。": "祂是道教雷部之尊，以神霄雷法統領雷霆。雷象徵威嚴、驅邪與天地秩序。",
    "媽祖殿": "媽祖殿",
    "本館３階": "本館三樓",
    "台湾・南方澳南天宮からの分霊": "分靈自台灣南方澳南天宮",
    "金面の媽祖": "金面媽祖",
    "東京の金面媽祖（ジンミエマソ）は台湾の宜蘭・南方澳南天宮から分霊されました。金色は聖なる光、尊さ、不変性を表します。": "東京的金面媽祖分靈自台灣宜蘭南方澳南天宮。金色象徵聖光、尊貴與永恆。",
    "金面媽祖の金色の顔は神聖さと荘厳さを表します。ここで紹介する分霊の系譜は南方澳南天宮につながります": "金面媽祖的金色面容展現神聖與莊嚴，其分靈系譜源自南方澳南天宮。",
    "湄洲・泉州天后宮からの分霊": "分靈自湄洲・泉州天后宮",
    "粉面の媽祖": "粉面媽祖",
    "人の肌に近い色で林黙娘の穏やかさを表します。東京の粉面媽祖（フェンミエマソ）は中国の湄洲と泉州天后宮の香脈を受け継ぎます。": "面容接近人的膚色，展現林默娘的溫婉。東京的粉面媽祖承繼中國湄洲與泉州天后宮的香火。",
    "粉面媽祖の柔和な顔は人々に寄り添う姿を示し、ここで紹介する系譜は湄洲と泉州につながります。": "粉面媽祖柔和的面容，展現親近眾生的姿態，其系譜源自湄洲與泉州。",
    "台湾・北港朝天宮からの分霊": "分靈自台灣北港朝天宮",
    "黒面の媽祖": "黑面媽祖",
    "東京の黒面媽祖（ヘイミエンマソ）は台湾の北港朝天宮から分霊されました。黒い顔は長年の香煙と荘厳な威徳を思わせます。": "東京的黑面媽祖分靈自台灣北港朝天宮。黝黑的面容，是長年香火薰陶與莊嚴威德的象徵。",
    "黒面媽祖は香煙や巡行の守護と結びつき、ここで紹介する系譜は北港朝天宮につながります。": "黑面媽祖與香火、遶境守護緊密相連，其系譜源自北港朝天宮。",
    "東西南北と中央を守る神軍": "守護東西南北與中央的神軍",
    "五営将軍": "五營將軍",
    "五営将軍（ウーインジャンジュン）は五営神将、五営兵馬とも呼ばれ、廟と集落の五方を守る護衛体系です。": "五營將軍又稱五營神將、五營兵馬，是守護廟宇與聚落五方的護衛體系。",
    "五営の神将は東西南北と中央を分担し、廟と地域の平安を守ります。": "五營神將分守東西南北與中央，護佑廟宇與地方平安。",
    "媽祖を助け世を見聞きする神将": "輔佐媽祖、耳目通天的神將",
    "千里眼・順風耳": "千里眼・順風耳",
    "千里眼（チエンリーイエン）は千里の彼方を見る力、順風耳（シュンフォンアル）は風に乗る遠い声を聴く力を表す、媽祖を代表する二柱の護法神将です。": "千里眼能望千里之外，順風耳能聽遠方之聲，是媽祖娘娘最具代表性的兩位護法神將。",
    "千里眼は遠くを見、順風耳は遠くを聞き、媽祖とともに危難を察して人々を助ける護法です。": "千里眼觀遠、順風耳聽遠，與媽祖一同察覺危難、救助眾生。"
  });
  Object.assign(ZH, {
    "仏教諸尊": "佛教諸尊",
    "本館４階": "本館四樓",
    "世の苦しみを聴く慈悲": "聆聽世間苦難的慈悲",
    "観世音菩薩": "觀世音菩薩",
    "観世音はサンスクリット Avalokiteśvara の漢訳名の一つで、大乗仏教の深い慈悲を表します。": "觀世音是梵文 Avalokiteśvara 的漢譯名之一，展現大乘佛教深廣的慈悲。",
    "観世音菩薩は人々の苦しみを聴き、必要に応じて救う慈悲の象徴です。": "觀世音菩薩聆聽眾生苦難、隨緣救度，是慈悲的象徵。",
    "清浄無垢の仏母": "清淨無垢的佛母",
    "準提仏母菩薩": "準提佛母菩薩",
    "準提の梵名は Cundī。清浄無垢を意味するとされ、準提仏母、七倶胝仏母とも呼ばれます。": "準提梵名 Cundī，意為清淨無垢，又稱準提佛母、七俱胝佛母。",
    "準提仏母は密教の尊格で、多くの腕はさまざまな智慧と方法で人々を助けることを表します。": "準提佛母為密教尊格，多臂象徵以種種智慧與方便救助眾生。",
    "毒を守護の力へ変える明王": "化毒為守護之力的明王",
    "孔雀明王菩薩": "孔雀明王菩薩",
    "孔雀明王、梵名 Mahāmāyūrī は、忿怒相ではなく慈悲相を示す珍しい明王です。": "孔雀明王梵名 Mahāmāyūrī，是少見不現忿怒相、而現慈悲相的明王。",
    "伝説と由来": "傳說與由來",
    "孔雀明王は孔雀が毒を食べる姿にちなみ、毒や病、災いを鎮める願いを表します。": "孔雀明王源於孔雀食毒的典故，寄託鎮毒、祛病、消災的願望。",
    "最も苦しい場所へ赴く大願": "發願前往最苦之處",
    "地蔵、梵名 Kṣitigarbha は、大地のように受け止め、宝蔵のように功徳を宿す意味を持ちます。": "地藏梵名 Kṣitigarbha，意為如大地般承載、如寶藏般蘊藏功德。",
    "地蔵王菩薩は苦しむ人々を救う大願で知られ、親への思いと亡き人の供養にも結びつきます。": "地藏王菩薩以救度苦難眾生的大願著稱，也與孝親、超度亡者相連。",
    "寺院と仏法を守る将軍": "守護寺院與佛法的將軍",
    "韋駄菩薩、または韋駄天は、漢伝仏教寺院で甲冑を着け金剛杵を持つ護法として表されます。": "韋馱菩薩又稱韋馱天，在漢傳佛教寺院中身披甲冑、手持金剛杵，是護法尊。",
    "韋駄菩薩は甲冑をまとった仏教の護法で、寺院、僧団、仏法を守ります。": "韋馱菩薩是身披甲冑的佛教護法，守護寺院、僧團與佛法。",
    "僧団の園を守る護法": "守護僧團園林的護法",
    "伽藍菩薩": "伽藍菩薩",
    "「伽藍」は梵語 saṃghārāma に由来し、僧団が暮らし修行する園を意味します。伽藍菩薩は寺院を守る護法の総称です。": "「伽藍」源自梵文 saṃghārāma，意為僧團居住修行的園林。伽藍菩薩是守護寺院的護法總稱。",
    "伽藍菩薩は寺院と僧団を守り、漢伝仏教では関羽もこの護法として祀られます。": "伽藍菩薩守護寺院與僧團，在漢傳佛教中，關羽也被奉為伽藍護法。",
    "十二大願で身心を癒やす仏": "以十二大願療癒身心的佛",
    "薬師瑠璃光如来": "藥師琉璃光如來",
    "薬師如来は東方浄瑠璃世界の教主で、大医王仏、十二願王とも呼ばれます。": "藥師如來是東方淨琉璃世界的教主，又稱大醫王佛、十二願王。",
    "薬師如来は十二の大願で人々の病苦に寄り添い、身心の癒やしと澄んだ智慧を表します。": "藥師如來以十二大願陪伴眾生病苦，象徵身心療癒與清淨智慧。",
    "陽光の前を進む護法": "行於日光之前的護法",
    "摩利支天菩薩": "摩利支天菩薩",
    "摩利支天、梵名 Mārīcī は、光線や陽炎を意味する密教の光明守護尊です。": "摩利支天梵名 Mārīcī，意為光線與陽炎，是密教的光明守護尊。",
    "摩利支天は陽光に結びつく守護尊で、旅の安全、危難からの保護、障害の克服を願います。": "摩利支天與日光相連，護佑旅途平安、遠離危難、克服障礙。",
    "道教諸神": "道教諸神",
    "天公廟": "天公廟",
    "天公廟の主神": "天公廟主神",
    "玉皇大帝": "玉皇大帝",
    "玉皇上帝とも呼ばれ、台湾では「天公」と尊称される、天界と天地の秩序を統べる最高神です。": "又稱玉皇上帝，台灣尊稱「天公」，是統御天界與天地秩序的最高神。",
    "2019年4月、東京媽祖廟代表が台南開基玉皇宮の玉帝前で五つの聖筊を得て、玉皇大帝、玉皇四殿下、玉皇三公主、南斗星君、北斗星君の五尊を東京へ分霊する許しを受けました。感染症流行で迎駕と建殿は遅れましたが、2022年に祖廟から台湾ヒノキの扁額「玉皇光澤」を受け、その後、凌霄宝殿への奉迎と安座が行われました。同宮初の五尊の海外分霊です。": "2019年4月，東京媽祖廟代表在台南開基玉皇宮玉帝座前擲得五個聖筊，獲准將玉皇大帝、玉皇四殿下、玉皇三公主、南斗星君、北斗星君五尊分靈至東京。其後因疫情，迎駕與建殿延後；2022年獲祖廟贈台灣檜木匾額「玉皇光澤」，其後完成凌霄寶殿奉迎與安座。這是該宮首度五尊同時海外分靈。",
    "善悪を巡察し、邪を退け民を守る": "巡察善惡、驅邪護民",
    "玉皇四殿下": "玉皇四殿下",
    "玉皇四太子とも呼ばれ、台南開基玉皇宮の地域伝承では巡察と護民を担う重要な神です。": "又稱玉皇四太子，在台南開基玉皇宮的地方傳承中，是擔任巡察與護民的重要神明。",
    "同宮沿革では、1624年頃、福建泉州からの移民が玉皇上帝と玉皇三公主の香火、玉皇四太子の木像を台湾へ携えました。1670年に台南で正式に建廟した時は「玉皇太子宮」と称し、四太子が信仰の中心でした。1800年の修廟後に開基玉皇宮へ改称し、「玉皇四殿下」と尊称されます。2019年、他の四尊とともに東京への分霊が認められました。これは地域宮廟の伝承で、道教全体に共通する系譜ではありません。": "據該宮沿革，約1624年，福建泉州移民將玉皇上帝與玉皇三公主的香火、玉皇四太子木像攜至台灣。1670年在台南正式建廟，稱「玉皇太子宮」，以四太子為信仰中心。1800年修廟後改稱開基玉皇宮，並尊稱「玉皇四殿下」。2019年與其他四尊一同獲准分靈東京。此為地方宮廟傳承，並非道教共通系譜。",
    "天女信仰・衆生の守護": "天女信仰・守護眾生",
    "玉皇三公主": "玉皇三公主",
    "三公主娘、玉皇天女とも尊称され、開基玉皇宮で重要な陪祀神として祀られます。": "尊稱三公主娘、玉皇天女，是開基玉皇宮重要的陪祀神。",
    "同宮の地域沿革では、三公主の香火は玉皇上帝の香火と玉皇四太子像とともに、17世紀初頭に泉州移民によって台南へ迎えられました。1800年の修廟後に像が造られ、同宮の系譜となりました。台湾各地では異なる霊験譚や神格が発展しており、混同はできません。東京の三公主は台南開基玉皇宮の香脈を受け、2019年に五尊の一柱として分霊を認められました。": "據該宮地方沿革，三公主香火與玉皇上帝香火、玉皇四太子像，於17世紀初由泉州移民迎至台南。1800年修廟後塑像，成為該宮系譜。台灣各地另有不同的靈驗傳說與神格，不可混同。東京的三公主承繼台南開基玉皇宮香火，2019年作為五尊之一獲准分靈。",
    "南斗注生・福寿延長": "南斗注生・延福添壽",
    "南斗星君": "南斗星君",
    "北斗星君と対をなし、道教の星辰信仰で生命を司るとされる重要な神です。": "與北斗星君成對，是道教星辰信仰中掌管生命的重要神明。",
    "南斗は六星からなり、道教儀礼では生命力、福禄、寿命と結びつきます。「南斗は生を記し、北斗は死を記す」という伝承は、両者が人の命籍を司ることを表します。天体観察にとどまらず、生命と善行を省みる宗教的象徴です。東京の南斗星君は玉皇大帝らとともに台南開基玉皇宮から分霊されました。": "南斗由六星組成，在道教儀禮中與生命力、福祿、壽命相連。「南斗注生、北斗注死」的傳說，象徵兩者掌管人的命籍。這不只是天文觀測，更是省思生命與善行的宗教象徵。東京的南斗星君與玉皇大帝等一同分靈自台南開基玉皇宮。",
    "災厄除け・命の守護": "消災解厄・守護生命",
    "北斗星君": "北斗星君",
    "北斗七星を神格の基礎とし、道教では命籍、災厄、延命祈願と深く結びつく神です。": "以北斗七星為神格基礎，在道教中與命籍、消災、延壽祈願密切相關。",
    "古代には北斗で方角と季節を知り、道教では七星を生命秩序を守る聖なる力と捉えました。「北斗は死を記し、南斗は生を記す」と対で語られますが、礼斗は単なる不死の祈願ではありません。星を礼拝し、経を誦し、善行を重ねて消災と延生を願います。東京の北斗星君も2019年に台南開基玉皇宮から分霊を認められた五尊の一柱です。": "古人以北斗辨方向、知季節；道教視七星為守護生命秩序的神聖力量。「北斗注死、南斗注生」雖成對而稱，但禮斗並非單純祈求不死，而是禮拜星辰、誦經行善，以求消災延生。東京的北斗星君也是2019年獲台南開基玉皇宮准許分靈的五尊之一。",
    "別館・済公道場": "別館・濟公道場",
    "別棟": "別棟",
    "濟公道場 · 東京濟佛慈悲道場主神": "濟公道場 · 東京濟佛慈悲道場主神",
    "濟公活佛": "濟公活佛",
    "東京慈府慈悲寺は本堂の隣に位置し、活仏・慈公を祀っています。本堂2階にある慈公神社とは別のガイドツアー会場となります。": "東京濟佛慈悲道場位於本館旁，供奉濟公活佛，與本館二樓的濟公是不同的參拜場所。",
    "済公の伝説は、南宋時代の僧侶道基に由来する。道基は、ぼろぼろの帽子、壊れた扇子、型破りな宗教的慣習といったイメージで知られているが、物語の中ではしばしば困窮者を助け、悪を罰し、善を広めることから、「生きた仏、済公」という称号を得ている。公記録によると、東京道場は2023年頃に設立され、新北市淡水市の興天武聖寺の分寺であり、済公の金色の像と日本式の祠が安置されている。歓迎、開眼、および奉納の正確な日付は、両寺院からの確認待ちである。": "濟公傳說源自南宋僧人道濟。祂以破帽、破扇與不拘禮法的形象聞名，故事中常濟貧救苦、懲惡揚善，因而被尊為「濟公活佛」。據公開資料，東京道場約於2023年設立，是新北市淡水興天武聖寺的分寺，安奉濟公金身與日式神龕。迎駕、開光與安座的確切日期，尚待雙方確認。",
    "濟公道場 · 濟公道場陪祀神": "濟公道場 · 陪祀神",
    "東京にある済公慈悲寺では、玉皇大帝の四皇子が生き仏である済公の傍らに祀られており、天帝信仰と済公寺を結びつけている。": "東京濟佛慈悲道場中，玉皇四殿下陪祀於濟公活佛身旁，連結天公信仰與濟公道場。",
    "台南の開地玉皇寺の伝統では、第四皇子は巡回、民の保護、善行の奨励と結びついており、東京の天宮にも彼の霊の分派が祀られています。済公道寺は第四皇子がここにも祀られていることを公に認めていますが、この像が開地玉皇寺から直接運ばれてきたのか、淡水星天武聖寺を経由してきたのか、あるいは他の手続きを経てきたのかは、既存の情報では明確に示されていないため、独断で判断するのは適切ではありません。": "在台南開基玉皇宮的傳統中，四殿下與巡察、護民、勸善相連，東京天公廟亦有其分靈。濟公道場公開確認四殿下亦安奉於此，但此像是由開基玉皇宮直接迎來、經淡水興天武聖寺，或經其他程序，現有資料未有明確記載，不宜臆斷。",
    "天上聖母・媽祖": "天上聖母・媽祖",
    "媽祖は慈公寺において副神として祀られており、同寺と東京媽祖寺の信仰の中核を結びつける役割を果たしていた。": "媽祖在濟公道場為陪祀神，連結道場與東京媽祖廟的信仰核心。",
    "媽祖の伝説は、福建省梅州市の林茂娘に由来する。媽祖は、海で遭難した人々を救い、航海を守り、あらゆる生き物の祈りを聞き届けることで知られている。彼女への信仰は、移民や海上貿易を通じて台湾、日本、そして世界の他の地域へと広まった。東京媽祖廟の建立も、住職が媽祖から夢のお告げを受け、日本に寺院を建立することを誓ったという伝承に基づいている。済公寺には確かに媽祖が祀られているが、この媽祖の霊の特定の系統の具体的な起源は公には明確に記録されていないため、寺院自身による公式な説明が必要である。": "媽祖傳說源自福建湄洲林默娘。祂救助海難、守護航海、聆聽眾生祈願，信仰隨移民與海上貿易傳至台灣、日本與世界各地。東京媽祖廟的建立，也源於住持夢中受媽祖託付、發願在日本建廟的傳承。濟公道場確有供奉媽祖，但其分靈系譜的具體來源未見公開明確記載，仍待廟方正式說明。"
  });
  Object.assign(ZH, {
    "媽祖（まそ）様は、台湾及び中国沿海部を中心": "媽祖娘娘是台灣及中國沿海地區",
    "に 信仰を集める女神です。世界中に2000箇所以上も ある媽祖廟（媽祖様をおまつりするお寺）では、 総信徒数2億人以上を擁しています。": "廣受信仰的女神。全球供奉媽祖的廟宇超過兩千座，信眾總數逾兩億人。",
    "だけでも大丈夫。": "也沒關係。"
  });
  var originals = new WeakMap();
  var KO = {
    "東京媽祖廟について": "도쿄 마조묘에 대하여",
    "神様たち": "신들",
    "よくある質問": "자주 묻는 질문",
    "アクセス": "오시는 길",
    "お参り": "참배",
    "境内案内": "경내 안내",
    "参拝手順": "참배 순서",
    "ご祈願": "기원",
    "縁結び": "인연 맺기",
    "光明灯": "광명등",
    "年間行事": "연중 행사",
    "線香の香りが": "향의 향기가",
    "神様と人の距離を": "신과 사람의 거리를",
    "そっと近づけてくれる": "살며시 좁혀 줍니다",
    "仏様も、道教の神様も": "부처님과 도교의 신들,",
    "海の守り神の媽祖様も": "그리고 바다를 지키는 마조낭랑 —",
    "さまざまな神様が集う": "많은 신들이 모이는 곳,",
    "台湾式の祈りの場所": "대만식 기도의 장소",
    "代表としての媽祖様は、": "그중에서도 중심인 마조는",
    "遠い昔、福建から来ました。": "오래전 복건에서 건너왔습니다.",
    "海を渡る人々が、": "바다를 건넌 사람들은",
    "故郷の神様をそっと胸に抱いて。": "고향의 신을 조용히 마음에 품고 왔습니다.",
    "台湾の人にとって、": "대만 사람들에게",
    "神様は遠い存在ではありません。": "신은 결코 멀리 있지 않습니다.",
    "家族の健康、仕事、恋、受験。": "가족의 건강, 일, 사랑, 시험 —",
    "願いごとの数だけ、": "어떤 소원에도",
    "寄り添ってくれる神様がいます。": "곁에 머물러 주는 신이 있습니다.",
    "線香の煙のなかで、": "향 연기 속에서",
    "人々は静かに手を合わせます。": "사람들은 조용히 두 손을 모읍니다.",
    "そこにあるのは、": "그곳에 깃든 것은",
    "むずかしい教えより、": "어떤 어려운 가르침보다도",
    "海の向こうから受けついだ、": "따뜻한 기도의 마음,",
    "あたたかい祈りの心です。": "바다 건너 전해져 온 것입니다.",
    "神様:": "신들:",
    "湄洲の女性から": "미주(湄洲)의 한 여인에서",
    "海の守護神へ": "바다를 지키는 여신으로",
    "媽祖（マソ）は、": "마조는",
    "海の安全を守ってくれる神様です。": "바다의 안전을 지켜 주는 여신입니다.",
    "むかし、中国で生まれた女の子が、": "오래전 중국에서 태어난 한 소녀가",
    "人々を助けたことから神様になったといわれています。": "남을 도우며 신이 되었다고 전해집니다.",
    "今では、台湾や中国などで多くの人に大切にされています。": "오늘날 대만과 중국, 그리고 그 너머 많은 이들의 사랑을 받고 있습니다.",
    "船に乗る人や旅行する人たちを見守ってくれる、やさしい神様です。": "선원들과 여행자들을 한결같이 지켜 주는 온화한 여신입니다.",
    "媽祖について": "마조에 대하여",
    "神様たちのこと": "신들에 대하여",
    "お祈り:": "기도:",
    "五感に残る": "오감에 남는",
    "参拝体験を": "묘(廟) 참배",
    "線香に火をつけて、": "향 한 자루를 피워",
    "海の女神・媽祖様に願いを伝える。": "바다의 여신 마조에게 소원을 전하세요.",
    "ここは台湾式のお参りができる場所です。": "여기서는 대만식으로 참배할 수 있습니다.",
    "作法に自信がなくても大丈夫。手ぶらで来て、気持ちひとつでOK。": "예법을 걱정하실 필요 없습니다. 빈손으로 오셔도 됩니다 — 정성스러운 마음이면 충분합니다.",
    "縁結び、仕事、受験、健康。あなたの願いを、立ちのぼる煙にのせてみませんか？": "사랑, 일, 시험, 건강. 향 연기에 소원을 실어 올려 보시겠어요?",
    "境内:": "경내:",
    "煙をたどって": "향 연기를 따라",
    "三つの祈りへ": "세 개의 전각으로",
    "東京媽祖廟には、": "도쿄 마조묘에는",
    "本館・天公廟・済公道場の3つのお堂があります。": "본관, 천공묘, 제전도장 세 개의 전각이 있습니다.",
    "それぞれに違う神様、違う表情。": "각 전각마다 모신 신이 다르고, 표정도 다릅니다.",
    "お堂ごとに、飾られているものも、流れる空気も少しずつ違います。": "전각마다 장식과 공기의 결이 조금씩 달라집니다.",
    "朱色の柱、龍の彫刻、ゆらめく灯り。細部まで作り込まれた空間で、台湾の廟の空気にふれてみてください。": "붉은 기둥, 조각된 용, 흔들리는 등불. 세세한 곳까지 정성껏 빚어낸 공간에서 대만 사묘의 공기를 느껴 보세요.",
    "について": "소개",
    "東京媽祖廟へようこそ": "도쿄 마조묘에 오신 것을 환영합니다",
    "台湾で長く愛されてきた": "오랫동안 대만에서 사랑받아 온",
    "海の女神": "바다의 여신",
    "「媽祖（マソ）さま」": "“마조”를",
    "をまつる、あたたかい祈りの場所です。": "모신, 따뜻한 기도의 장소입니다.",
    "日": "일",
    "本で暮らす台湾の方々にとって、ふるさとを思い出せる、心のよりどころ。そして日本の方や旅で訪れた方にとっては、台湾の文化にそっとふれられる、小さな入口です。": "본에 사는 대만인들에게 이곳은 고향을 떠올리게 하는 곳 — 마음의 닻입니다. 그리고 일본인 방문객과 여행자들에게는 대만 문화를 만나는 작은 문입니다.",
    "台湾と日本は、昔から心の近い隣人同士。震災のとき、台湾から届いたたくさんの思いやりを、私たちは忘れません。この廟が、二つの国をつなぐ、やさしい架け橋になれたらと願っています。": "대만과 일본은 오랫동안 마음이 가까운 이웃이었습니다. 지진 때 대만에서 보내 주신 따뜻한 마음도 잊지 않고 있습니다. 이 사묘가 두 나라를 잇는 온화한 다리가 되기를 바랍니다.",
    "はじめての方も、ふらりと立ち寄っただけの方も、どうぞ気軽にお入りください。": "처음 오셨든, 우연히 들르셨든, 편히 안으로 들어오세요.",
    "ここは、誰にとっても「ただいま」と言える場所でありたい。そんな思いで、今日も扉を開けています。": "누구나 “다녀왔습니다”라고 말할 수 있는 곳이 되기를 바라며, 오늘도 문을 엽니다.",
    "ご挨拶": "이사장의 말씀",
    "媽祖（まそ）様は、台湾及び中国沿海部を中心\nに 信仰を集める女神です。世界中に2000箇所以上も ある媽祖廟（媽祖様をおまつりするお寺）では、 総信徒数2億人以上を擁しています。": "마조는 대만과 중국 연안 지역을 중심으로 신앙되는 여신입니다. 전 세계 2,000곳이 넘는 마조묘에서 총 2억 명이 넘는 신도들이 모이고 있습니다.",
    "その媽祖信仰 が最も篤い台湾では、900余りの媽祖廟が存在し、 信徒数は1500万人以上います。このように媽祖信 仰が篤いのは、媽祖様の究極の慈悲の心と、優美 な伝統的文化が融合した結果と言えましょう。": "마조 신앙이 가장 깊은 대만에는 900곳이 넘는 마조묘와 1,500만 명이 넘는 신도가 있습니다. 이러한 뜨거운 신앙은 마조의 한없는 자비와 우아한 전통문화가 맺은 결실이라 할 수 있습니다.",
    "日本における台湾の華僑は、ここ30数年来ずっと 媽祖廟建設を願ってきましたが、このたび多くの ご縁をいただき、皆様のお陰で念願の東京媽祖廟 が誕生いたしました。": "30년이 넘는 세월 동안 일본에 사는 화교들은 이곳에 마조묘가 세워지기를 바랐습니다. 이제 많은 좋은 인연과 여러분의 도움으로, 오랫동안 기다려 온 도쿄 마조묘가 태어났습니다.",
    "私達の人生という長い航海には、仏様の教えに よって自分を見つめることがとても大切です。 そして真に幸せな人生を送るためには、正しい 信仰と修行が非常に重要です。言い換えれば、 宗教の支えがあってこそ、弱い心に負けない不 屈の闘志と、社会や家庭などにおける全ての苦 難に打ち勝つ力が養えるのです。": "인생이라는 긴 항해에서 부처님의 가르침을 통해 자신을 돌아보는 것은 중요합니다. 그리고 진정으로 행복한 삶을 살기 위해서는 바른 신앙과 수행이 필수적입니다. 다시 말해 종교의 뒷받침이 있어야 나약한 마음에 굴하지 않는 불굴의 정신과, 사회와 가정의 모든 어려움을 이겨 낼 힘을 기를 수 있습니다.",
    "まさに媽祖廟は、このような文化、宗教、人々 の情熱、心の交流と支えの場所となり、皆さま の心が癒やされる場となることと、私は確信し ています。また媽祖様のお導きによって、天災 の減少、皆様のご健康・ご発展を心よりお祈り申 し上げます。私達一同、この東京媽祖廟を永遠に 守り発展させていきたいと強く願っています。": "이 마조묘가 문화와 종교, 사람의 온기, 진심 어린 교류와 나눔의 장소가 되어 여러분의 마음이 치유받는 곳이 되리라 확신합니다. 마조의 인도 아래 자연재해가 줄어들고, 여러분의 건강과 번영을 진심으로 기원합니다. 함께 이 도쿄 마조묘를 영원히 지키고 가꾸어 나가기를 간절히 바랍니다.",
    "皆様のご支援、ご協力を心よりお願い申し上げます。": "여러분의 성원과 협조를 부탁드립니다.",
    "2013年10月": "2013년 10월",
    "東京媽祖廟　董事長": "도쿄 마조묘 이사장",
    "新宿・百人町、": "신주쿠 햐쿠닌초 —",
    "多様な文化が行き交う街へ。": "다양한 문화가 만나는 동네.",
    "東京媽祖廟までの道のりを、": "도쿄 마조묘까지",
    "ご案内します。": "오시는 길을 안내합니다.",
    "東京都新宿区百人町1丁目-24-12": "도쿄도 신주쿠구 햐쿠닌초 1-24-12",
    "Google Mapで確認": "Google 지도에서 보기",
    "開門時間": "개문 시간",
    "平日": "평일",
    "電車でお越しの方": "전철로 오시는 분",
    "中央・総武線": "주오·소부선",
    "大久保駅南口から徒歩約1分": "오쿠보역 남쪽 출구에서 도보 약 1분",
    "山手線": "야마노테선",
    "新大久保駅から徒歩約6分": "신오쿠보역에서 도보 약 6분",
    "車でお越しの方": "자동차로 오시는 분",
    "当施設には専用駐車場がございません。": "전용 주차장은 없습니다.",
    "お車でお越しの際は、近隣のコインパーキングをご利用ください。": "자동차로 오실 경우 인근 코인 주차장을 이용해 주세요.",
    "周辺の道路状況を考慮し、公共交通機関でのご来訪をおすすめしております。": "주변 도로 사정상 대중교통 이용을 권장합니다.",
    "赤い糸の神様に、": "붉은 실의 신에게",
    "ご縁をお願いする。": "운명의 인연을 맺어 달라고 빌어 보세요.",
    "運": "이",
    "命の赤い糸」の由来となった縁結びの神様・月下老人に、良いご縁を祈る祈願です。初めての方も、流れに沿って進めば大丈夫。東京で、本場の縁結びを体験できます。": "곳은 “붉은 실”의 인연을 맺어 주는 신, 월하노인에게 좋은 인연을 비는 기도입니다. 처음 오신 분도 순서를 따라가시면 됩니다. 도쿄에서 본고장의 인연 맺기를 체험할 수 있습니다.",
    "縁結び祈願": "인연 맺기 기도",
    "旧暦でめぐる信仰の一年": "음력으로 이어지는 신앙의 한 해",
    "神仏の聖誕と祭典日": "신들의 탄신일과 축제일",
    "一般的な旧暦日": "일반적인 음력 날짜",
    "玉皇上帝": "옥황상제",
    "福徳正神・済公（一部伝統）": "토지공과 제전(전통에 따라)",
    "観音誕": "관음보살 탄신일",
    "武財神趙公明": "재신 조공명(趙公明)",
    "準提仏母": "준제불모(準提佛母)",
    "天上聖母媽祖": "천상성모 마조(천후)",
    "東京媽祖廟の重要な年中祭典": "도쿄 마조묘의 중요한 연중 행사",
    "韋駄菩薩": "위타보살(韋駄)",
    "観音成道": "관음보살 성도일",
    "関聖帝君": "관성제군(관우)",
    "地蔵王菩薩": "지장보살",
    "月下老人": "월하노인",
    "中壇元帥哪吒": "중단원수 나타(哪吒)",
    "観音出家": "관음보살 출가일",
    "薬師如来": "약사여래",
    "一つの日に固定できない神々": "하루로 날짜를 정할 수 없는 신들",
    "五営将軍、地虎将軍、太歳星君、伽藍護法、": "오영장군, 지호장군, 태세성군, 가람수호신,",
    "孔雀明王、摩利支天などは、廟・法派・地域によって": "공작명왕, 마리지천 등은 사원·종파·지역에 따라 모시는 날이 달라",
    "聖誕、成道日、法会日が異なります。": "성탄일도, 깨달음을 얻은 날도, 법회일도 제각각입니다.",
    "祭典は誕生日会だけではない": "축제란 생일잔치만이 아닙니다",
    "祝寿、読経、供物、奉納演劇、進香、遶境などを伴います。": "수명 연장을 비는 축수, 독경, 공양, 신을 즐겁게 하는 연극, 향을 올리는 순례, 마을을 도는 행렬이 함께합니다.",
    "媽祖誕は東京媽祖廟の重要な年中祭典で、": "마조의 생일은 도쿄 마조묘의 큰 연례 축제 중 하나이며,",
    "天公生は天を敬い福を祈る日です。": "옥황상제의 생일은 하늘을 공경하고 복을 비는 날입니다.",
    "日付の見方": "날짜 읽는 법",
    "以上は台湾で一般的な旧暦日です。": "위 날짜는 대만에서 일반적으로 지키는 음력 날짜입니다.",
    "新暦の日付は毎年変わります。": "양력 날짜는 해마다 달라집니다.",
    "東京媽祖廟の実施日、申込、公開範囲は": "도쿄 마조묘의 날짜와 신청, 일반 참배에 대해서는",
    "その年の案内を確認してください。": "해마다의 안내를 확인해 주세요.",
    "よくある": "자주 묻는",
    "質問": "질문",
    "よく寄せられる質問を掲載しております。": "가장 자주 받는 질문을 모았습니다.",
    "誰でも自由に参拝できますか？": "누구나 자유롭게 참배할 수 있나요?",
    "・はじめてでも、ひとりでも、見学でも、気軽に回って見てください": "・처음 오신 분도, 혼자 오신 분도, 가볍게 둘러보러 오신 분도 편하게 천천히 둘러보세요.",
    "お参りするときに、お賽銭は必要ですか？": "기도할 때 공양이 필요한가요?",
    "・お参りは無料です。": "・참배는 무료입니다.",
    "どのような願い事をすることができますか？": "어떤 소원을 빌 수 있나요?",
    "・縁結びや家内安全、無病息災、商売繁盛など、さまざまな願い事を祈願できます。詳しくは受付でご相談ください。": "・인연 맺기, 가정의 평안, 건강, 사업 번창 등 여러 가지를 빌 수 있습니다. 자세한 내용은 접수처에 문의해 주세요.",
    "おみくじやお守りを購入できますか？": "점괘나 부적을 살 수 있나요?",
    "・はい、受付でお求めいただけます。お守りやおみくじの種類は、時期によって変わります。": "・네, 접수처에서 구입하실 수 있습니다. 부적과 점괘의 종류는 계절에 따라 달라집니다.",
    "どのような行事が行われますか？": "어떤 행사가 열리나요?",
    "・媽祖様のご生誕祭など、旧暦に合わせた行事を年間を通して行っています。": "・마조 성탄 축하 등 음력을 따르는 행사를 일 년 내내 열고 있습니다.",
    "写真や動画を撮影してもいいですか？": "사진이나 동영상을 찍어도 되나요?",
    "・境内での撮影は可能ですが、参拝中の方への配慮をお願いします。祈願中の撮影はご遠慮ください。": "・경내 촬영은 가능하지만, 참배 중인 분들을 배려해 주세요. 기도 중인 분의 촬영은 삼가 주시기 바랍니다.",
    "車椅子やベビーカーでも参拝できますか？": "휠체어나 유모차로 방문할 수 있나요?",
    "・はい、参拝できます。段差のある場所ではスタッフがお手伝いしますので、お声がけください。": "・네, 가능합니다. 단차가 있는 곳에서는 직원이 도와드리니 편하게 말씀해 주세요.",
    "開門の時間は何時ですか？": "몇 시에 문을 여나요?",
    "・開門は午前9時、閉門は午後5時30分です。": "・오전 9시에 열고 오후 5시 30분에 닫습니다.",
    "光明燈をお供えする際、生まれた年月日時と干支を書かなければなりませんか?": "광명등을 올릴 때 생년월일시와 띠를 써야 하나요?",
    "・光明燈に書くのは、姓名、生年月日、住所です。他には書く必要はありません。": "・광명등에 쓰는 것은 이름, 생년월일, 주소입니다. 그 외에는 필요하지 않습니다.",
    "廟に参拝できない人のために、代理で光明燈を寄進することは可能ですか?": "묘에 오지 못하는 사람을 대신해 광명등을 올릴 수 있나요?",
    "・希望があれば、代理でも手続きは可能です。光明燈は、もともとは航海中の安全のための光でしたので、人々の生きる道標になります。他の人のために光明燈をお供えすることは、あなたの功徳を積むことにもなります。": "・네, 원하시면 대리로 절차를 진행할 수 있습니다. 광명등은 원래 바다의 안전을 비는 등불로, 인생길의 길잡이 빛이 됩니다. 다른 사람을 위해 광명등을 올리는 것도 스스로 공덕을 쌓는 일입니다.",
    "光明燈を寄進したあと、他に何かすべきことはありますか?": "광명등을 올린 뒤에 해야 할 일이 있나요?",
    "・祈り、さらに多くの善行を積むことです。旧暦の毎月1日と15日は廟で読経されますが、各自都合のいい日時に廟に来てお線香、生花や果物をお供えして自分の心と向き合い、仏様のご恩に感謝することも大切です。": "・기도하고, 선행을 더욱 쌓아 주세요. 묘에서는 음력 매월 1일과 15일에 독경을 하지만, 편한 때에 와서 향이나 생화, 과일을 올리고, 마음을 돌아보며 부처님의 은혜에 감사하는 것도 좋습니다.",
    "光明燈の寄進には特別な儀式はありますか?有効期限はありますか?": "광명등을 올리는 특별한 의식이 있나요? 유효 기간은요?",
    "・廟では点灯の儀式がありますから、生花や果物などのお供え物を持って、ご本人が参拝することをお勧めします。廟の担当者は申込書にあなたの氏名、生年月日、住所を記入して読経します。1年に一度、光明燈を寄進しましょう。": "・묘에서 점등 의식을 거행하므로, 생화나 과일 등의 공양물을 가지고 직접 오시기를 권합니다. 묘 직원이 신청서에 이름, 생년월일, 주소를 쓰고 독경을 해 드립니다. 광명등은 일 년에 한 번 올려 주세요.",
    "多くの燈を寄進すればするほど、願い事は多く叶うのでしょうか?": "등을 많이 올리면 소원이 더 많이 이루어지나요?",
    "・希望があれば多くの燈を寄進することもできます。光明燈を寄進することは、実社会で慈善事業をするなどの功徳を積むことと等しい尊い行為です。": "・원하시면 등을 많이 올리셔도 됩니다. 광명등을 올리는 것은 사회에서 자선 활동을 하며 공덕을 쌓는 것과 같은 고귀한 일입니다.",
    "光��燈をお供えする人だけが、ご加護を受けることができるのですか?お金がない場合、どうすれば良いのですか?": "광명등을 올린 사람만 신의 가호를 받나요? 돈이 없으면 어떻게 하나요?",
    "・道教では、お金が有るか無いかで人々を区別しません。正しい行いをすることを「心行」と言います。「心燈を灯す」という言葉があるように、常に心行を続けていれば、同じくご加護が受けられます。金銭的なゆとりがある人は、寄付することによって「心行」の気持ちを表すことができるでしょう。": "・도교에서는 돈이 있고 없음으로 사람을 구별하지 않습니다. 바르게 행하는 것을 '마음을 닦는다(심행)'고 합니다. '마음의 등불을 밝힌다'는 말처럼, 꾸준히 마음을 닦으면 같은 가호를 받습니다. 여유가 있는 분은 이 마음 닦음을 기부를 통해 표현할 수 있습니다.",
    "本館・天公廟・済公道場": "본관, 천공묘, 제전도장 —",
    "の3つのお堂があります。": "세 개의 참배 공간입니다.",
    "本": "본",
    "館の2階には民間信仰の神々、3階には代表的な神様である媽祖を祀る「媽祖殿」、4階には仏教の仏様や菩薩、護法神が祀られています。": "관은 2층에 민간신앙의 신들, 3층에 주신인 마조를 모신 마조전, 4층에 불교의 부처와 보살, 수호신들을 모시고 있습니다.",
    "天公廟は本館の向かい側に、済公道場は本館の左側にあります。": "천공묘는 본관 맞은편에, 제전도장은 그 왼쪽에 있습니다.",
    "本館": "본관",
    "境内マップ": "경내 지도",
    "あなたの願いを、": "당신의 소원을,",
    "一年間灯し続ける。": "일 년 내내 밝혀 드립니다.",
    "お": "이",
    "名前の入った灯りを廟にお供えし、旧暦の毎月1日と15日の読経とともに、家内安全・無病息災などを祈願します。": "름을 새긴 등불을 묘에 올리고, 음력 매월 1일과 15일의 독경과 함께 가정의 평안과 건강 등을 기원합니다.",
    "仏教に伝わる、こんな物語があります。": "불교에는 이런 이야기가 전해집니다.",
    "貧しい女性が、": "가난한 여인이,",
    "仏様の姿に、胸を打たれました。": "부처님의 모습에 마음이 움직였습니다.",
    "大きなお布施はできません。": "큰 공양은 할 수 없었습니다.",
    "あるのは、わずかな小銭だけ。": "가진 것이라고는 작은 동전 몇 개뿐이었습니다.",
    "それで油を買い、": "그것으로 기름을 사서,",
    "小さな灯りをひとつ、供えました。": "작은 등불 하나를 올렸습니다.",
    "「どうか、この光が、": "\"이 빛이,",
    "永遠に消えませんように。」": "영원히 꺼지지 않기를.\"",
    "夜が明けると、": "아침이 되자,",
    "並んでいた灯りは、すべて消えていました。": "줄지어 있던 등불이 모두 꺼져 있었습니다.",
    "ただひとつ、": "단 하나 —",
    "彼女の灯りだけが、輝いていました。": "그녀의 등불만 홀로 빛나고 있었습니다.",
    "仏様は言いました。": "부처님께서 말씀하셨습니다.",
    "「この人は、いつか仏になるだろう」と。": "\"이 사람은 언젠가 부처가 될 것이다.\"",
    "お願いの流れ": "공양하는 방법",
    "お名前と生年月日をご登録いただくと、廟で灯りをともし、読経とともに幸せを祈ります。": "이름과 생년월일을 등록하시면, 묘에서 등불을 밝히고 독경과 함께 행복을 기원합니다.",
    "ご利用の前に": "이용 전에",
    "灯りの種類や受付方法は変更になる場合があります。最新の情報は、受付でご確認ください。": "등불의 종류와 신청 방법은 바뀔 수 있습니다. 최신 정보는 접수처에서 확인해 주세요.",
    "はじめてでも、": "처음 오신 분도,",
    "ふらりと立ち寄った": "문득 들르신 분도",
    "だけでも大丈���。": "전혀 괜찮습니다.",
    "けむりに想いをのせて、": "마음을 연기와 함께 띄워 보내며,",
    "四つの階段、三箇所": "네 층의 계단을 올라,",
    "をのぼってみましょう。": "세 곳의 기도처로 향해 보세요.",
    "線香を受け取る": "향을 받기",
    "1階の受付で線香を受け取るか、香油料を納めて求めます。一般に一人約7本で、各殿に1本ずつ供えます。": "1층 접수처에서 향을 받거나, 향유전(공양금)을 올려 향을 구하세요. 보통 한 사람당 일곱 개 정도를 받아 각 전마다 하나씩 올립니다.",
    "最初に天公炉を拝む": "먼저 천공 향로에서 참배하기",
    "建物を出て、屋外の天公炉で天の神々に焼香し、氏名と参拝の目的を伝えます。": "건물 밖으로 나가 야외 천공 향로에서 하늘의 신들에게 향을 올리며 이름과 방문 목적을 말씀하세요.",
    "階順に参拝する": "층마다 참배하기",
    "2階の関帝殿、3階の媽祖殿、4階の観音殿へ進み、各階で焼香します。": "2층 관제전, 3층 마조전, 4층 관음전으로 이동하며 각 층에서 향을 올리세요.",
    "心を込めて祈る": "마음을 다해 기도하기",
    "焼香の際、心の中で氏名、住所、願い事を述べ、神仏へ真心を伝えます。": "향을 올리며 이름, 주소, 소원을 마음속으로 말하고, 정성을 신들과 부처님께 전해 보세요.",
    "さまざまな神様が、": "다양한 신들이,",
    "ひとつの場所に": "한곳에 모여 있습니다.",
    "台": "대",
    "湾のお寺には、道教や仏教、民間信仰など、さまざまな背景を持つ神様が祀られています。生まれも役割も異なる神様たちが、同じお寺に集まり、人々の願いや暮らしを見守っています。": "만의 사원에는 도교, 불교, 민간신앙 등 여러 배경의 신들이 모셔져 있습니다. 출신도 역할도 다른 신들이 같은 묘에 모여 사람들의 소원과 일상을 지켜보고 있습니다.",
    "そんな台湾ならではの、懐の深い信仰文化に触れてみませんか？": "대만 특유의 너그럽고 열린 신앙 문화를 직접 체험해 보지 않으시겠어요?",
    "民間信仰の神々": "민간신앙의 신들",
    "本館２階": "본관 2층",
    "三国の武将から忠義の神へ": "삼국시대의 무장에서 충의의 신으로",
    "関聖帝君（グアンシェンディジュン）は、約束は絶対に守る、ひげがトレードマークの「最強の義理堅い武将」の神様。": "관성제군(신격화된 관우)은 약속을 반드시 지키는, 수염이 트레이드마크인 '가장 강한 의리의 무장' 신입니다.",
    "三国時代の蜀漢の武将・関羽（字は雲長）が原型。忠義と信義で知られ、武聖として正義と誠実な商いを守ります。": "삼국시대 촉한의 장군 관우(자 운장)를 모델로 합니다. 충의와 신의로 알려져 무성(武聖)으로 추앙받으며 정의와 성실한 장사를 지킵니다.",
    "形にとらわれない慈悲の僧": "형식에 얽매이지 않는 자비의 승려",
    "済公": "제전",
    "済公（ジーゴン）はボロボロの服で、お酒も肉もOK。でも困っている人は絶対に見捨てない、「ヤバいお坊さん」の神様。": "제전은 누더기 옷을 입고 술도 고기도 즐기지만, 곤경에 처한 사람을 결코 버리지 않는 '괴짜 스님' 신입니다.",
    "南宋の僧・道済(俗名・李修縁)が原型。杭州の霊隠寺や浄慈寺にゆかりがあり、善を勧め弱者を助けた慈悲の物語が伝わります。": "남송의 승려 도제(속명 이수연)를 모델로 합니다. 항저우의 영은사와 정자사와 인연이 있으며, 선을 권하고 약자를 도운 자비의 이야기가 전해집니다.",
    "土地と暮らしの守護": "땅과 일상의 수호자",
    "福徳正神": "복덕정신(토지공)",
    "福徳正神（フードゥージョンシェン）は、台湾の街角でおなじみ、あなたの町を見守る「ご近所の神様」。": "복덕정신은 대만 길모퉁이에서 친숙한, 당신의 마을을 지켜보는 '이웃집 신'입니다.",
    "台湾では「土地公（トゥーディーゴン）」の名で親しまれ、地域や家庭、毎日の暮らしを守ってくれます。東京の福徳正神は、台湾・南投県にある竹山紫南宮から分霊されました。": "대만에서는 토지공이라는 이름으로 사랑받으며 지역과 가정, 일상을 지킵니다. 도쿄의 복덕정신은 대만 난터우현 주산 쯔난궁에서 분령(分靈)되어 왔습니다.",
    "赤い糸の縁・": "인연의 붉은 실 —",
    "台北霞海城隍廟からの分霊": "타이베이 샤하이 성황묘에서 온 분령",
    "月下老人（ユエシアラオレン）、略して月老（ユエラオ）は、運命の人と赤い糸で結んでくれる、台湾・中国の「縁結びの神様」。": "월하노인(월하노인의 줄임말인 월로)은 운명의 상대와 붉은 실로 이어 주는 대만·중국의 '인연 맺기의 신'입니다.",
    "結婚や人との縁を司り、月老の赤い糸は人と人とのつながりを表します。東京の月下老人は、台湾・台北の霞海城隍廟から分霊されました。": "결혼과 사람 사이의 인연을 관장하며, 월하노인의 붉은 실은 사람과 사람을 잇는 연결을 나타냅니다. 도쿄의 월하노인은 대만 타이베이의 샤하이 성황묘에서 분령되어 왔습니다.",
    "東京媽祖廟・縁結び": "도쿄 마조묘 · 인연 맺기",
    "黒虎に乗る玄壇元帥": "검은 호랑이를 탄 현단원수",
    "武財神": "무재신(武財神)",
    "武財神（ウーツァイシェン）は、黒い顔にムチ、さらに黒い虎にまたがる、見た目が最強の「お金の神様」。": "무재신은 검은 얼굴에 채찍을 들고 검은 호랑이를 타, 가장 위압적인 모습의 '돈의 신'입니다.",
    "一般に趙公明（別名・玄壇元帥）を指します。財運を守り、仕事や取引では勇気・正直さ・信用を大切にする人を応援します。": "일반적으로 조공명(현단원수라고도 함)을 가리킵니다. 재물과 부를 지키며, 일과 거래에서 용기와 정직, 신뢰를 중시하는 이들을 돕습니다.",
    "蓮華から蘇った哪吒太子": "연꽃에서 다시 태어난 나타태자",
    "中壇大元帥": "중단대원수(나타)",
    "中壇大元帥（ジョンタン・ダーユエンシュアイ）こと哪吒太子（ナージャー・タイヅー）は、火の車輪で空を駆ける、大人気の「少年ヒーロー」の神様。": "중단대원수는 풍화륜을 타고 하늘을 달리는 나타태자로 더 잘 알려진, 사랑받는 '소년 영웅' 신입니다.",
    "仏教の守護神と民間伝承が重なって生まれた存在です。風火輪（ふうかりん）と火尖槍（かせんそう）を手にした少年の神将で、勇気、行動力、守る力の象徴とされています。": "불교 수호신과 민간 전설이 만나 태어났습니다. 풍화륜과 화첨창을 든 젊은 신장으로, 용기와 활력, 지키는 힘의 상징입니다.",
    "神卓の下を守る虎爺": "제단 아래를 지키는 호야(虎爺)",
    "地虎将軍": "지호장군, 땅의 호랑이",
    "地虎将軍（ディーフー・ジャンジュン）は、神様の足元で静かに見守る、台湾で大人気の「トラの神様」。": "지호장군(地虎將軍)은 대만에서 사랑받는 호랑이 신으로, 제단 아래에서 조용히 우리를 지켜보고 있습니다.",
    "台湾で広く信仰されている虎爺（フーイエ）の一つの姿で、神卓の下に祀られることから「下壇将軍」とも呼ばれます。トラの強さで邪気を追い払い、参拝者とお寺の敷地を守ってくれます。": "대만에서 널리 모셔지는 호야(虎爺)의 한 모습으로, 제단 탁자 아래에 모셔져 하단장군이라고도 불립니다. 호랑이의 힘으로 나쁜 기운을 물리치고 참배객과 경내를 지킵니다.",
    "六十年で巡る年の神": "육십 년 주기로 돌아오는 그해의 신",
    "太歳星君": "태세성군, 그해의 주인",
    "太歳星君（タイスイ・シンジュン）は、1年ごとに担当が入れ替わる、60人チームの「その年の守り神」。": "태세성군은 그해를 지키는 신으로, 예순 분이 해마다 번갈아 맡습니다.",
    "特定の1柱ではなく、60年で一巡する干支（六十干支）に合わせて、毎年別の神様が当番になります。年ごとの巡りを見守り、無事を祈るとともに、毎日を慎重に過ごす心も促してくれます。": "한 분의 신이 아니라, 육십 년 간지 주기에 맞춰 해마다 다른 신이 맡습니다. 한 해의 흐름을 지켜보며 우리를 안전하게 하고, 날마다 조심스럽게 살아가라고 일깨워 줍니다.",
    "五雷を統べ衆生を導く雷祖": "오뢰를 다스리고 중생을 이끄는 뇌조",
    "九天應元雷聲": "구천응원뇌성",
    "普化天尊": "보화천존",
    "民間で雷祖（レイズー）とも呼ばれ、雷をまとめて操る、道教の「雷のボス」の神様。": "민간 신앙에서 뇌조(雷祖)로 알려진 분으로, 도교의 위대한 천둥의 신으로서 천둥을 다스립니다.",
    "道教で雷の神様として仰がれ、神霄雷法という教えで雷霆（らいてい）を率いる重要な天尊です。雷は、威厳・邪気払い・天地の秩序の象徴とされています。": "도교에서 천둥의 신으로 받들어지는 이 천존은 신소 뇌법을 통해 뇌부를 이끕니다. 천둥은 위엄과 사악함을 물리치는 힘, 그리고 천지의 질서를 상징합니다.",
    "媽祖殿": "마조전",
    "本館３階": "본관 3층",
    "台湾・南方澳南天宮からの分霊": "대만 난팡아오 난톈궁에서 모셔 온 분령",
    "金面の媽祖": "금면 마조",
    "東京の金面媽祖（ジンミエマソ）は台湾の宜蘭・南方澳南天宮から分霊されました。金色は聖なる光、尊さ、不変性を表します。": "도쿄의 금면 마조(金面媽祖)는 대만 이란 난팡아오의 난톈궁에서 분령을 모셔 왔습니다. 금색은 신성한 빛과 고귀함, 한결같음을 뜻합니다.",
    "金面媽祖の金色の顔は神聖さと荘厳さを表します。ここで紹介する分霊の系譜は南方澳南天宮につながります": "금면 마조의 황금빛 얼굴은 거룩함과 엄숙한 위엄을 나타내며, 이곳에 전해진 법맥은 난팡아오 난톈궁으로 거슬러 올라갑니다.",
    "湄洲・泉州天后宮からの分霊": "메이저우와 취안저우 천후궁에서 모셔 온 분령",
    "粉面の媽祖": "분면 마조",
    "人の肌に近い色で林黙娘の穏やかさを表します。東京の粉面媽祖（フェンミエマソ）は中国の湄洲と泉州天后宮の香脈を受け継ぎます。": "사람의 살결에 가까운 얼굴빛은 임묵랑의 부드러움을 전합니다. 도쿄의 분면 마조(粉面媽祖)는 중국 메이저우와 취안저우 천후궁의 향화 법맥을 이었습니다.",
    "粉面媽祖の柔和な顔は人々に寄り添う姿を示し、ここで紹介する系譜は湄洲と泉州につながります。": "분면 마조의 부드럽고 온화한 얼굴은 사람들과의 가까움을 보여 주며, 이곳에 전해진 법맥은 메이저우와 취안저우로 이어집니다.",
    "台湾・北港朝天宮からの分霊": "대만 베이강 차오톈궁에서 모셔 온 분령",
    "黒面の媽祖": "흑면 마조",
    "東京の黒面媽祖（ヘイミエンマソ）は台湾の北港朝天宮から分霊されました。黒い顔は長年の香煙と荘厳な威徳を思わせます。": "도쿄의 흑면 마조(黑面媽祖)는 대만 베이강 차오톈궁에서 분령을 모셔 왔습니다. 검은 얼굴은 오랜 세월의 향연과 엄숙하고 경외로운 덕을 말해 줍니다.",
    "黒面媽祖は香煙や巡行の守護と結びつき、ここで紹介する系譜は北港朝天宮につながります。": "흑면 마조는 향연과 행렬 수호와 깊이 이어져 있으며, 이곳에 전해진 법맥은 베이강 차오톈궁으로 거슬러 올라갑니다.",
    "東西南北と中央を守る神軍": "동서남북과 중앙을 지키는 신군",
    "五営将軍": "오영장군",
    "五営将軍（ウーインジャンジュン）は五営神将、五営兵馬とも呼ばれ、廟と集落の五方を守る護衛体系です。": "오영장군(五營將軍)은 오영신장, 오영신병이라고도 하며, 사찰과 마을의 다섯 방향을 지키는 수호군입니다.",
    "五営の神将は東西南北と中央を分担し、廟と地域の平安を守ります。": "오영장군은 동서남북과 중앙을 나누어 맡아 사찰과 공동체의 평안을 지킵니다.",
    "媽祖を助け世を見聞きする神将": "마조를 돕고 세상을 보고 듣는 신장",
    "千里眼・順風耳": "천리안과 순풍이",
    "千里眼（チエンリーイエン）は千里の彼方を見る力、順風耳（シュンフォンアル）は風に乗る遠い声を聴く力を表す、媽祖を代表する二柱の護法神将です。": "천 리를 보는 눈의 천리안과 바람결에 먼 소리를 듣는 귀의 순풍이는 마조와 가장 가까이 이어진 두 수호신장입니다.",
    "千里眼は遠くを見、順風耳は遠くを聞き、媽祖とともに危難を察して人々を助ける護法です。": "천리안은 멀리 보고 순풍이는 멀리 들으며, 마조와 함께 위험을 알아차리고 사람들을 도우러 옵니다.",
    "仏教諸尊": "불교 제존",
    "本館４階": "본관 4층",
    "世の苦しみを聴く慈悲": "세상의 고통을 듣는 자비",
    "観世音菩薩": "관음보살, 자비의 보살",
    "観世音はサンスクリット Avalokiteśvara の漢訳名の一つで、大乗仏教の深い慈悲を表します。": "관음보살은 산스크리트어로 아발로키테슈바라라 하며, 대승불교의 깊은 자비를 몸소 보여 줍니다.",
    "観世音菩薩は人々の苦しみを聴き、必要に応じて救う慈悲の象徴です。": "관음보살은 인류의 고통을 듣고 필요할 때 구하러 오시니, 자비 그 자체의 상징입니다.",
    "清浄無垢の仏母": "청정하고 때 묻지 않은 불모",
    "準提仏母菩薩": "준제불모",
    "準提の梵名は Cundī。清浄無垢を意味するとされ、準提仏母、七倶胝仏母とも呼ばれます。": "산스크리트어 준제는 청정하여 때 묻지 않다는 뜻이라 하며, 칠천만 불의 어머니라고도 불립니다.",
    "準提仏母は密教の尊格で、多くの腕はさまざまな智慧と方法で人々を助けることを表します。": "준제불모는 밀교의 신으로, 많은 팔은 중생을 돕는 지혜와 방편의 여러 모습을 나타냅니다.",
    "毒を守護の力へ変える明王": "독을 수호의 힘으로 바꾸는 명왕",
    "孔雀明王菩薩": "마하마유리, 공작명왕",
    "孔雀明王、梵名 Mahāmāyūrī は、忿怒相ではなく慈悲相を示す珍しい明王です。": "공작명왕 마하마유리는 분노의 얼굴이 아닌 자비로운 얼굴을 보이는 드문 명왕입니다.",
    "伝説と由来": "전설과 유래",
    "孔雀明王は孔雀が毒を食べる姿にちなみ、毒や病、災いを鎮める願いを表します。": "독을 먹는 공작에서 이름을 딴 마하마유리는 독과 병, 재앙을 가라앉히려는 소원을 담고 있습니다.",
    "最も苦しい場所へ赴く大願": "가장 고통스러운 곳으로 가겠다는 큰 서원",
    "地蔵、梵名 Kṣitigarbha は、大地のように受け止め、宝蔵のように功徳を宿す意味を持ちます。": "산스크리트어 크시티가르바는 땅처럼 모든 것을 받아들이고 보물창고처럼 공덕을 품은 분이라는 뜻입니다.",
    "地蔵王菩薩は苦しむ人々を救う大願で知られ、親への思いと亡き人の供養にも結びつきます。": "지장보살은 고통받는 이들을 구하겠다는 큰 서원으로 알려져 있으며, 부모에 대한 사랑과 죽은 이를 돌보는 마음과 깊이 이어져 있습니다.",
    "寺院と仏法を守る将軍": "사찰과 불법을 지키는 장군",
    "韋駄菩薩、または韋駄天は、漢伝仏教寺院で甲冑を着け金剛杵を持つ護法として表されます。": "스칸다, 곧 위타천은 중국 불교 사찰에서 금강저를 든 갑옷 차림의 수호신으로 나타납니다.",
    "韋駄菩薩は甲冑をまとった仏教の護法で、寺院、僧団、仏法を守ります。": "위타천은 불교의 갑옷 수호신으로, 사찰과 승단, 불법을 지킵니다.",
    "僧団の園を守る護法": "승단의 정원을 지키는 수호신",
    "伽藍菩薩": "가람신, 사찰의 수호신",
    "「伽藍」は梵語 saṃghārāma に由来し、僧団が暮らし修行する園を意味します。伽藍菩薩は寺院を守る護法の総称です。": "“가람”은 승단이 살며 수행하는 정원을 뜻하는 산스크리트어 상가라마에서 유래했습니다. 가람신은 사찰을 지키는 수호신들의 총칭입니다.",
    "伽藍菩薩は寺院と僧団を守り、漢伝仏教では関羽もこの護法として祀られます。": "가람신은 사찰과 승단을 함께 지키며, 중국 불교에서는 관우도 이 수호신의 역할로 모셔집니다.",
    "十二大願で身心を癒やす仏": "열두 가지 큰 서원으로 몸과 마음을 치유하는 부처님",
    "薬師瑠璃光如来": "바이샤쟈구루, 약사여래",
    "薬師如来は東方浄瑠璃世界の教主で、大医王仏、十二願王とも呼ばれます。": "약사여래는 동방 유리광 정토의 주인이시며, 대의왕, 십이원왕이라고도 불립니다.",
    "薬師如来は十二の大願で人々の病苦に寄り添い、身心の癒やしと澄んだ智慧を表します。": "열두 가지 큰 서원을 통해 약사여래는 인간의 병과 고통에 가까이 다가가시며, 몸과 마음의 치유와 맑고 밝은 지혜를 보여 줍니다.",
    "陽光の前を進む護法": "햇빛 앞을 걸어가는 수호신",
    "摩利支天菩薩": "마리치천, 빛의 보살",
    "摩利支天、梵名 Mārīcī は、光線や陽炎を意味する密教の光明守護尊です。": "산스크리트어 마리치는 빛줄기, 아지랑이를 뜻하며, 빛나는 밀교의 수호신입니다.",
    "摩利支天は陽光に結びつく守護尊で、旅の安全、危難からの保護、障害の克服を願います。": "마리치천은 햇빛과 이어진 수호신으로, 사람들은 안전한 여행과 위험으로부터의 보호, 장애 극복을 기원합니다.",
    "道教諸神": "도교 제신",
    "天公廟": "천공묘",
    "天公廟の主神": "천공묘의 주신",
    "玉皇大帝": "옥황상제",
    "玉皇上帝とも呼ばれ、台湾では「天公」と尊称される、天界と天地の秩序を統べる最高神です。": "옥황대제라고도 하며 대만에서는 하늘의 주인인 천공으로 공경히 불리는 분으로, 천계와 천지의 질서를 다스리는 최고의 신입니다.",
    "2019年4月、東京媽祖廟代表が台南開基玉皇宮の玉帝前で五つの聖筊を得て、玉皇大帝、玉皇四殿下、玉皇三公主、南斗星君、北斗星君の五尊を東京へ分霊する許しを受けました。感染症流行で迎駕と建殿は遅れましたが、2022年に祖廟から台湾ヒノキの扁額「玉皇光澤」を受け、その後、凌霄宝殿への奉迎と安座が行われました。同宮初の五尊の海外分霊です。": "2019년 4월, 도쿄 마조묘의 대표가 타이난 카이지위황묘에서 옥황상제 앞에 성배(擲筊)를 다섯 번 던져 허락을 받아, 옥황상제, 사황자, 삼공주, 남두성군, 북두성군 다섯 신의 분령을 도쿄로 모셔 올 수 있게 되었습니다. 전염병으로 맞이와 전각 건립이 늦어졌으나, 2022년에 본묘로부터 “옥황상제의 빛나는 은혜”라 새긴 대만 편백 현판을 받아, 신들을 영소전에 맞이해 모셨습니다. 이 다섯 분은 그 사찰에서 해외로 보낸 최초의 분령입니다.",
    "善悪を巡察し、邪を退け民を守る": "선악을 순찰하고 사악함을 물리치며 백성을 지킵니다",
    "玉皇四殿下": "옥황상제의 사황자",
    "玉皇四太子とも呼ばれ、台南開基玉皇宮の地域伝承では巡察と護民を担う重要な神です。": "사태자라고도 하며, 타이난 카이지위황묘의 지역 전통에서는 세상을 순찰하고 백성을 지키는 일을 맡은 중요한 신입니다.",
    "同宮沿革では、1624年頃、福建泉州からの移民が玉皇上帝と玉皇三公主の香火、玉皇四太子の木像を台湾へ携えました。1670年に台南で正式に建廟した時は「玉皇太子宮」と称し、四太子が信仰の中心でした。1800年の修廟後に開基玉皇宮へ改称し、「玉皇四殿下」と尊称されます。2019年、他の四尊とともに東京への分霊が認められました。これは地域宮廟の伝承で、道教全体に共通する系譜ではありません。": "사찰의 역사에 따르면, 1624년 무렵 푸젠 취안저우에서 온 이주민들이 옥황상제와 삼공주의 향화, 그리고 사태자의 목상을 대만으로 가져왔습니다. 1670년 타이난에 사찰이 정식으로 세워졌을 때 옥황태자묘라 불렸고, 사황자가 신앙의 중심이었습니다. 1800년 중수 후 카이지위황묘로 이름을 바꾸었고, 그분은 옥황상제의 사황자로 받들어지게 되었습니다. 2019년에는 다른 네 신과 함께 분령이 도쿄로 오는 것이 허락되었습니다. 이는 한 지역 사찰의 전통이며, 도교 전체가 공유하는 법맥은 아닙니다.",
    "天女信仰・衆生の守護": "천녀 신앙, 중생의 수호자",
    "玉皇三公主": "옥황상제의 삼공주",
    "三公主娘、玉皇天女とも尊称され、開基玉皇宮で重要な陪祀神として祀られます。": "옥황상제의 삼공주이자 천녀로도 받들어지며, 카이지위황묘에 중요한 배사신으로 모셔져 있습니다.",
    "同宮の地域沿革では、三公主の香火は玉皇上帝の香火と玉皇四太子像とともに、17世紀初頭に泉州移民によって台南へ迎えられました。1800年の修廟後に像が造られ、同宮の系譜となりました。台湾各地では異なる霊験譚や神格が発展しており、混同はできません。東京の三公主は台南開基玉皇宮の香脈を受け、2019年に五尊の一柱として分霊を認められました。": "사찰의 지역 역사에서 삼공주의 향화는 17세기 초 취안저우 이주민들이 옥황상제의 향화, 사태자의 목상과 함께 타이난으로 가져왔습니다. 1800년 중수 후 그분의 상이 만들어져 사찰 법맥의 일부가 되었습니다. 대만 곳곳에서 그분의 기적에 관한 서로 다른 이야기와 신격이 발전해 왔으므로 혼동해서는 안 됩니다. 도쿄의 삼공주는 타이난 카이지위황묘의 향화 법맥을 이었으며, 2019년에 다섯 분령 중 하나로 오는 것이 허락되었습니다.",
    "南斗注生・福寿延長": "남두는 생을 기록하고, 복과 장수를 줍니다",
    "南斗星君": "남두성군",
    "北斗星君と対をなし、道教の星辰信仰で生命を司るとされる重要な神です。": "북두성군과 짝을 이루며, 도교의 별 신앙에서 중요한 신으로, 생명 그 자체를 다스린다고 합니다.",
    "南斗は六星からなり、道教儀礼では生命力、福禄、寿命と結びつきます。「南斗は生を記し、北斗は死を記す」という伝承は、両者が人の命籍を司ることを表します。天体観察にとどまらず、生命と善行を省みる宗教的象徴です。東京の南斗星君は玉皇大帝らとともに台南開基玉皇宮から分霊されました。": "남두는 여섯 개의 별로 이루어져 도교 의례에서 생명력, 행운, 장수와 이어집니다. “남두는 생을 기록하고 북두는 죽음을 기록한다”는 말은 두 분이 함께 인간 생명의 명부를 다스린다는 뜻으로, 단순한 천문 관측이 아니라 생명과 선행을 돌아보게 하는 종교적 상징입니다. 도쿄의 남두성군은 옥황상제 등과 함께 타이난 카이지위황묘에서 분령을 모셔 왔습니다.",
    "災厄除け・命の守護": "재앙을 물리치고 생명을 지킵니다",
    "北斗星君": "북두성군",
    "北斗七星を神格の基礎とし、道教では命籍、災厄、延命祈願と深く結びつく神です。": "북두칠성을 신격의 기초로 삼아, 도교에서 생명의 명부, 재앙, 장수 기원과 깊이 이어져 있습니다.",
    "古代には北斗で方角と季節を知り、道教では七星を生命秩序を守る聖なる力と捉えました。「北斗は死を記し、南斗は生を記す」と対で語られますが、礼斗は単なる不死の祈願ではありません。星を礼拝し、経を誦し、善行を重ねて消災と延生を願います。東京の北斗星君も2019年に台南開基玉皇宮から分霊を認められた五尊の一柱です。": "옛날 북두는 방향과 계절을 알려 주었고, 도교에서는 그 일곱 별이 생명의 질서를 지키는 신성한 힘이 되었습니다. “북두는 죽음을 기록하고 남두는 생을 기록한다”는 말과 짝을 이루지만, 북두를 모시는 것은 단순히 불멸을 비는 일이 아닙니다. 별을 공경하고 경전을 외우며 선행을 쌓아, 재앙이 사라지고 생명이 길어지기를 기원하는 것입니다. 도쿄의 북두성군 역시 2019년에 타이난 카이지위황묘에서 분령을 모시는 것이 허락된 다섯 신 중 한 분입니다.",
    "別館・済公道場": "별관 · 제전도장",
    "別棟": "별동",
    "濟公道場 · 東京濟佛慈悲道場主神": "제전도장 · 도쿄 제전 자비도장의 주신",
    "濟公活佛": "제전, 살아 있는 부처님",
    "東京慈府慈悲寺は本堂の隣に位置し、活仏・慈公を祀っています。本堂2階にある慈公神社とは別のガイドツアー会場となります。": "도쿄 제전 자비도장은 본관 옆에 서서 살아 있는 부처님 제전을 모시며, 본관 2층의 제전 신단과는 별개의 예배 장소입니다.",
    "済公の伝説は、南宋時代の僧侶道基に由来する。道基は、ぼろぼろの帽子、壊れた扇子、型破りな宗教的慣習といったイメージで知られているが、物語の中ではしばしば困窮者を助け、悪を罰し、善を広めることから、「生きた仏、済公」という称号を得ている。公記録によると、東京道場は2023年頃に設立され、新北市淡水市の興天武聖寺の分寺であり、済公の金色の像と日本式の祠が安置されている。歓迎、開眼、および奉納の正確な日付は、両寺院からの確認待ちである。": "제전의 전설은 남송의 승려 도제에서 유래합니다. 해진 모자와 부러진 부채, 파격적인 행실로 알려졌으며, 이야기 속에서 가난한 이를 돕고 악을 벌하며 선을 퍼뜨려 “제전, 살아 있는 부처님”이라는 칭호를 얻었습니다. 공개 기록에 따르면 도쿄 도장은 2023년 무렵 신베이 단수이 싱톈우성묘의 분묘로 세워져 제전의 금상과 일본식 신단을 모시고 있으며, 맞이와 점안, 봉안의 정확한 날짜는 두 사찰의 확인이 필요합니다.",
    "濟公道場 · 濟公道場陪祀神": "제전도장 · 제전도장의 배사신",
    "東京にある済公慈悲寺では、玉皇大帝の四皇子が生き仏である済公の傍らに祀られており、天帝信仰と済公寺を結びつけている。": "도쿄 제전 자비도장에서는 옥황상제의 사황자가 살아 있는 부처님 제전 곁에 모셔져, 하늘의 주인에 대한 신앙과 제전도장을 이어 줍니다.",
    "台南の開地玉皇寺の伝統では、第四皇子は巡回、民の保護、善行の奨励と結びついており、東京の天宮にも彼の霊の分派が祀られています。済公道寺は第四皇子がここにも祀られていることを公に認めていますが、この像が開地玉皇寺から直接運ばれてきたのか、淡水星天武聖寺を経由してきたのか、あるいは他の手続きを経てきたのかは、既存の情報では明確に示されていないため、独断で判断するのは適切ではありません。": "타이난 카이지위황묘의 전통에서 사황자는 세상 순찰, 백성 보호, 선행 장려와 이어져 있으며, 그 분령은 도쿄 천공묘에도 모셔져 있습니다. 제전도장은 사황자가 이곳에도 모셔져 있음을 공개적으로 인정하지만, 기존 자료로는 이 상이 카이지위황묘에서 직접 왔는지, 단수이 싱톈우성묘를 거쳤는지, 다른 과정을 거쳤는지 분명하지 않으므로 단정해서는 안 됩니다.",
    "天上聖母・媽祖": "천후, 하늘의 황후 — 마조",
    "媽祖は慈公寺において副神として祀られており、同寺と東京媽祖寺の信仰の中核を結びつける役割を果たしていた。": "마조는 제전도장에 배사신으로 모셔져, 도장을 도쿄 마조묘 신앙의 중심과 이어 줍니다.",
    "媽祖の伝説は、福建省梅州市の林茂娘に由来する。媽祖は、海で遭難した人々を救い、航海を守り、あらゆる生き物の祈りを聞き届けることで知られている。彼女への信仰は、移民や海上貿易を通じて台湾、日本、そして世界の他の地域へと広まった。東京媽祖廟の建立も、住職が媽祖から夢のお告げを受け、日本に寺院を建立することを誓ったという伝承に基づいている。済公寺には確かに媽祖が祀られているが、この媽祖の霊の特定の系統の具体的な起源は公には明確に記録されていないため、寺院自身による公式な説明が必要である。": "마조의 전설은 푸젠 메이저우의 임묵랑에서 유래합니다. 마조는 바다에서 위기에 처한 이를 구하고 항해를 지키며 모든 중생의 기도를 듣는 것으로 알려져 있습니다. 그 신앙은 이주와 해상 무역을 통해 대만, 일본, 더 넓은 세계로 퍼졌습니다. 도쿄 마조묘의 창건 역시 주지가 마조로부터 꿈의 계시를 받고 일본에 사찰을 세우겠다고 서원했다는 전통에 바탕을 둡니다. 마조가 제전도장에 모셔져 있는 것은 사실이지만, 이 특정 분령의 정확한 유래는 공개 자료에 분명히 기록되어 있지 않아 사찰 자체의 공식 설명이 필요합니다.",
    "媽祖（まそ）様は、台湾及び中国沿海部を中心": "마조는 주로 대만과 중국 해안에서 모셔지는 여신으로,",
    "に 信仰を集める女神です。世界中に2000箇所以上も ある媽祖廟（媽祖様をおまつりするお寺）では、 総信徒数2億人以上を擁しています。": "그곳에서는 마조 신앙이 깊습니다. 전 세계 2,000곳이 넘는 마조묘, 곧 마조를 모신 사찰에는 모두 2억 명이 넘는 신도가 있습니다.",
    "だけでも大丈夫。": "도 전혀 괜찮습니다.",
    "月下老人への結婚祈願の流れ": "월하노인께 혼인을 기원하는 의식의 흐름",
    "カウンターで受付をし、事務員から金紙・線香・鉛銭と紅線・喜糖を受け取って、二階関帝殿のお供え机の上に置きます。": "카운터에서 접수하고 직원에게서 금종이, 향, 납전, 붉은 실, 희탕을 받아 2층 관제전의 제단 탁자 위에 올려놓습니다.",
    "線香3本に火をつけ、一階の天公炉で玉皇大帝に参拝します。住所・氏名・生年月日を告げてください（線香は持ったまま、あげないでください）。": "향 세 개에 불을 붙이고 1층 천공 향로에서 옥황상제께 기원합니다. 주소, 이름, 생년월일을 말씀해 주세요(향은 손에 든 채로 두고, 내려놓지 마세요).",
    "二階関帝殿で月下老人に参拝します。住所・氏名・生年月日を告げ、婚姻を祈ったら、線香3本をあげます。": "2층 관제전에서 달 아래 노인 월하노인께 기원합니다. 주소, 이름, 생년월일을 말씀하고 혼인을 기원한 뒤, 향 세 개를 올립니다.",
    "事務員の指示に従い、擲筊（聖杯投げ）を行います。速やかに婚姻に至るための具体的な方法を、月下老人に尋ねます。": "직원의 안내에 따라 성배(擲筊)를 던져, 빠른 혼인으로 나아가는 구체적인 길을 월하노인께 여쭙습니다.",
    "鉛銭と紅線を炉の上で時計回りに3度回した後、お財布やポーチなど、普段身につけているものの中に入れます。": "납전과 붉은 실을 향로 위에서 시계 방향으로 세 번 돌린 뒤, 지갑이나 파우치 등 매일 몸에 지니는 물건 안에 넣습니다.",
    "金紙を月下老人に向けて3度礼拝した後、事務員の指示に従って燃やします。": "금종이를 들고 월하노인을 향해 세 번 절한 뒤, 직원의 안내에 따라 태웁니다.",
    "事務員からティーバッグを受け取り、お供え済みの喜糖をお茶請けにいただきます。健康と婚姻について、神仏の加護を祈ります。": "직원에게서 티백을 받아 올렸던 희탕을 차와 함께 드시며, 건강과 혼인에 대한 신들의 가호를 기원합니다.",
    "婚姻が成就したら、花束と5種類の果物、喜糖か喜餅を一箱持参して、月下老人にお礼参りをしましょう。": "혼인이 이루어지면 꽃다발과 다섯 가지 과일, 희탕이나 희병 한 상자를 가져와 월하노인께 감사의 참배를 드립니다."
  };
  var MY = {
    "東京媽祖廟について": "တိုကျို မာဇူကျောင်းအကြောင်း",
    "神様たち": "ကိုးကွယ်ထားသော နတ်မင်းများ",
    "よくある質問": "အမေးများသော မေးခွန်းများ",
    "アクセス": "လာရောက်ရန် လမ်းညွှန်",
    "お参り": "ဆုတောင်းပူဇော်ခြင်း",
    "境内案内": "ကျောင်းဝင်းအတွင်း လမ်းညွှန်",
    "参拝手順": "ဆုတောင်းနည်း",
    "ご祈願": "ဆုတောင်းခြင်းနှင့် ကောင်းချီးများ",
    "縁結び": "အချစ်ရေးနှင့် အိမ်ထောင်ရေး ဆုတောင်း",
    "光明灯": "တစ်နှစ်ပတ်လုံး ထွန်းထားသော အမည်ပါ မီးအိမ်",
    "年間行事": "နှစ်ပတ်လည် ပွဲတော်များ",
    "線香の香りが": "အမွှေးတိုင်ရနံ့သည်",
    "神様と人の距離を": "နတ်မင်းများနှင့်",
    "そっと近づけてくれる": "လူသားတို့အကြား အကွာအဝေးကို ဖြည်းဖြည်းချင်း နီးကပ်စေသည်",
    "仏様も、道教の神様も": "ဗုဒ္ဓဘုရားများ၊ တာအိုဘာသာ၏ နတ်မင်းများ၊",
    "海の守り神の媽祖様も": "ပင်လယ်ကို စောင့်ရှောက်သော နတ်သမီး မာဇူ —",
    "さまざまな神様が集う": "နတ်မင်းများစွာ စုဝေးရာ နေရာ၊",
    "台湾式の祈りの場所": "ထိုင်ဝမ်ရိုးရာအတိုင်း ဆုတောင်းရာ နေရာဖြစ်သည်",
    "代表としての媽祖様は、": "ထိုအထဲမှ အဓိကနတ်သမီး မာဇူသည်",
    "遠い昔、福建から来ました。": "ရှေးက ဖူကျန့်ပြည်နယ်မှ လာခဲ့သည်။",
    "海を渡る人々が、": "ပင်လယ်ကို ဖြတ်ကျော်လာသူတို့သည်",
    "故郷の神様をそっと胸に抱いて。": "မိမိတို့၏ မွေးရပ်မြေမှ နတ်မင်းကို ရင်ထဲတွင် တိတ်တဆိတ် ဆောင်ယူလာခဲ့ကြသည်။",
    "台湾の人にとって、": "ထိုင်ဝမ်လူမျိုးများအတွက်",
    "神様は遠い存在ではありません。": "နတ်မင်းများသည် ဘယ်သောအခါမျှ ဝေးကွာမနေပါ။",
    "家族の健康、仕事、恋、受験。": "မိသားစုကျန်းမာရေး၊ အလုပ်၊ အချစ်၊ စာမေးပွဲ —",
    "願いごとの数だけ、": "ဆန္ဒတိုင်းအတွက်",
    "寄り添ってくれる神様がいます。": "သင့်အနီးတွင် အမြဲရှိနေသော နတ်မင်းတစ်ပါး ရှိပါသည်။",
    "線香の煙のなかで、": "အမွှေးတိုင်မီးခိုးများကြားတွင်",
    "人々は静かに手を合わせます。": "လူတို့သည် လက်အုပ်ချီ၍ တိတ်တဆိတ် ဆုတောင်းကြသည်။",
    "そこにあるのは、": "ထိုနေရာတွင် ရှိနေသည်မှာ",
    "むずかしい教えより、": "ခက်ခဲသော တရားသဘောများထက်",
    "海の向こうから受けついだ、": "နွေးထွေးသော ဆုတောင်းစိတ်နှလုံးဖြစ်ပြီး",
    "あたたかい祈りの心です。": "ပင်လယ်တစ်ဖက်မှ လက်ဆင့်ကမ်း သယ်ဆောင်လာခဲ့ခြင်း ဖြစ်သည်။",
    "神様:": "နတ်မင်းများ —",
    "湄洲の女性から": "မေကျိုးမြို့မှ အမျိုးသမီးတစ်ဦးဘဝမှ",
    "海の守護神へ": "ပင်လယ်ကို စောင့်ရှောက်သော နတ်သမီးဖြစ်လာသူ",
    "媽祖（マソ）は、": "မာဇူသည်",
    "海の安全を守ってくれる神様です。": "ပင်လယ်ခရီးများကို ဘေးကင်းစေသော နတ်သမီးဖြစ်သည်။",
    "むかし、中国で生まれた女の子が、": "ရှေးအခါက တရုတ်ပြည်တွင် မွေးဖွားခဲ့သော မိန်းကလေးတစ်ဦးသည်",
    "人々を助けたことから神様になったといわれています。": "အခြားသူများကို ကူညီခဲ့ခြင်းကြောင့် နတ်သမီးဖြစ်လာသည်ဟု ဆိုကြသည်။",
    "今では、台湾や中国などで多くの人に大切にされています。": "ယနေ့တွင် ထိုင်ဝမ်၊ တရုတ်နှင့် အခြားဒေသများမှ လူများစွာက သူ့ကို ချစ်ခင်ကိုးကွယ်ကြသည်။",
    "船に乗る人や旅行する人たちを見守ってくれる、やさしい神様です。": "သင်္ဘောသားများနှင့် ခရီးသွားများကို စောင့်ရှောက်သော နူးညံ့သိမ်မွေ့သည့် နတ်သမီးဖြစ်သည်။",
    "媽祖について": "မာဇူနတ်သမီးအကြောင်း",
    "神様たちのこと": "နတ်မင်းများအကြောင်း",
    "お祈り:": "ဆုတောင်းခြင်း —",
    "五感に残る": "အာရုံငါးပါးလုံးတွင်",
    "参拝体験を": "အမှတ်တရ ကျန်ရစ်စေမည့် ကျောင်းလာရောက်ခြင်း",
    "線香に火をつけて、": "အမွှေးတိုင်တစ်ချောင်း ထွန်းညှိပြီး",
    "海の女神・媽祖様に願いを伝える。": "သင့်ဆန္ဒကို ပင်လယ်စောင့်နတ်သမီး မာဇူထံ ပို့ဆောင်ပါ။",
    "ここは台湾式のお参りができる場所です。": "ဤနေရာတွင် ထိုင်ဝမ်ရိုးရာအတိုင်း ဆုတောင်းပူဇော်နိုင်ပါသည်။",
    "作法に自信がなくても大丈夫。手ぶらで来て、気持ちひとつでOK。": "ထုံးတမ်းစဉ်လာများကို စိုးရိမ်စရာ မလိုပါ။ လက်ဗလာဖြင့်ပင် လာနိုင်ပါသည် — စစ်မှန်သော စိတ်နှလုံးတစ်ခုသာ လိုအပ်ပါသည်။",
    "縁結び、仕事、受験、健康。あなたの願いを、立ちのぼる煙にのせてみませんか？": "အချစ်၊ အလုပ်၊ စာမေးပွဲ၊ ကျန်းမာရေး။ သင့်ဆန္ဒကို အမွှေးတိုင်မီးခိုးနှင့်အတူ တက်သွားစေရန် ဆုမတောင်းချင်ပါလား။",
    "境内:": "ကျောင်းဝင်း —",
    "煙をたどって": "အမွှေးတိုင်မီးခိုးကို လိုက်သွားလျှင်",
    "三つの祈りへ": "ဆုတောင်းရာ အဆောင်သုံးဆောင်သို့ ရောက်ပါမည်",
    "東京媽祖廟には、": "တိုကျို မာဇူကျောင်းတွင်",
    "本館・天公廟・済公道場の3つのお堂があります。": "အဆောင်သုံးဆောင်ရှိပါသည် — ပင်မအဆောင်၊ ကောင်းကင်နတ်မင်းကျောင်းနှင့် ဂျီကုန်း (ဆင်းရဲသားများကို ကူညီခဲ့သော ရဟန်းတော်) အဆောင်တို့ ဖြစ်ပါသည်။",
    "それぞれに違う神様、違う表情。": "အဆောင်တစ်ခုစီတွင် မတူညီသော နတ်မင်းများနှင့် မတူညီသော အသွင်အပြင်များ ရှိပါသည်။",
    "お堂ごとに、飾られているものも、流れる空気も少しずつ違います。": "အဆောင်တစ်ခုမှ တစ်ခုသို့ သွားလျှင် အဆင်တန်ဆာများနှင့် လေထုအငွေ့အသက်ပင် အနည်းငယ် ပြောင်းလဲသွားပါသည်။",
    "朱色の柱、龍の彫刻、ゆらめく灯り。細部まで作り込まれた空間で、台湾の廟の空気にふれてみてください。": "အနီရောင်တိုင်များ၊ နဂါးရုပ်ထွင်းထုများ၊ တလက်လက် တောက်နေသော မီးအိမ်များ။ အသေးစိတ်တိုင်းကို ဂရုတစိုက် ဖန်တီးထားသော ဤနေရာတွင် ထိုင်ဝမ်ကျောင်းတစ်ကျောင်း၏ လေထုကို ရှူရှိုက်ခံစားကြည့်ပါ။",
    "について": "အကြောင်း",
    "東京媽祖廟へようこそ": "တိုကျို မာဇူကျောင်းမှ ကြိုဆိုပါသည်",
    "台湾で長く愛されてきた": "ထိုင်ဝမ်တွင် ကာလရှည်ကြာ ချစ်ခင်ကိုးကွယ်ခံရသော",
    "海の女神": "ပင်လယ်စောင့်နတ်သမီး",
    "「媽祖（マソ）さま」": "“မာဇူ” ကို",
    "をまつる、あたたかい祈りの場所です。": "ဤနွေးထွေးသော ဆုတောင်းရာနေရာတွင် ပူဇော်ထားပါသည်။",
    "日": "ဂျ",
    "本で暮らす台湾の方々にとって、ふるさとを思い出せる、心のよりどころ。そして日本の方や旅で訪れた方にとっては、台湾の文化にそっとふれられる、小さな入口です。": "ပန်နိုင်ငံတွင် နေထိုင်သော ထိုင်ဝမ်လူမျိုးများအတွက် ဤနေရာသည် မွေးရပ်မြေကို သတိရစေသော၊ စိတ်နှလုံး၏ ကျောက်ဆူးသဖွယ် နေရာဖြစ်သည်။ ဂျပန်လူမျိုး လာရောက်သူများနှင့် ခရီးသွားများအတွက်မူ ထိုင်ဝမ်ယဉ်ကျေးမှုသို့ ဝင်ရောက်ရာ တံခါးငယ်လေးတစ်ခု ဖြစ်ပါသည်။",
    "台湾と日本は、昔から心の近い隣人同士。震災のとき、台湾から届いたたくさんの思いやりを、私たちは忘れません。この廟が、二つの国をつなぐ、やさしい架け橋になれたらと願っています。": "ထိုင်ဝမ်နှင့် ဂျပန်သည် စိတ်နှလုံးချင်း နီးကပ်သော အိမ်နီးချင်းများ ဖြစ်ကြပါသည်။ ငလျင်ဖြစ်ပွားချိန်က ထိုင်ဝမ်မှ ရရှိခဲ့သော ကြင်နာမှုများကို ကျွန်ုပ်တို့ မမေ့ပါ။ ဤကျောင်းသည် နှစ်နိုင်ငံအကြား နူးညံ့သော တံတားတစ်ခု ဖြစ်လာစေရန် မျှော်လင့်ပါသည်။",
    "はじめての方も、ふらりと立ち寄っただけの方も、どうぞ気軽にお入りください。": "ပထမဆုံးအကြိမ် လာရောက်သည်ဖြစ်စေ၊ လမ်းကြုံဝင်လာသည်ဖြစ်စေ၊ စိတ်အေးလက်အေး ဝင်ရောက်ကြည့်ရှုပါ။",
    "ここは、誰にとっても「ただいま」と言える場所でありたい。そんな思いで、今日も扉を開けています。": "မည်သူမဆို “အိမ်ပြန်ရောက်ပြီ” ဟု ပြောနိုင်သော နေရာတစ်ခု ဖြစ်စေချင်ပါသည်။ ထိုဆန္ဒဖြင့် ယနေ့လည်း တံခါးများကို ဖွင့်လှစ်ထားပါသည်။",
    "ご挨拶": "ဥက္ကဋ္ဌ၏ နှုတ်ခွန်းဆက်စကား",
    "媽祖（まそ）様は、台湾及び中国沿海部を中心\nに 信仰を集める女神です。世界中に2000箇所以上も ある媽祖廟（媽祖様をおまつりするお寺）では、 総信徒数2億人以上を擁しています。": "မာဇူသည် ထိုင်ဝမ်နှင့် တရုတ်ကမ်းရိုးတန်းဒေသများကို ဗဟိုပြု၍ ကိုးကွယ်ကြသော နတ်သမီးဖြစ်သည်။ ကမ္ဘာတစ်ဝှမ်းတွင် မာဇူကျောင်းပေါင်း ၂,၀၀၀ ကျော်ရှိပြီး ကိုးကွယ်သူ စုစုပေါင်း သန်း ၂၀၀ ကျော် ရှိပါသည်။",
    "その媽祖信仰 が最も篤い台湾では、900余りの媽祖廟が存在し、 信徒数は1500万人以上います。このように媽祖信 仰が篤いのは、媽祖様の究極の慈悲の心と、優美 な伝統的文化が融合した結果と言えましょう。": "မာဇူအပေါ် ကိုးကွယ်မှု အနက်ရှိုင်းဆုံးဖြစ်သော ထိုင်ဝမ်တွင် မာဇူကျောင်းပေါင်း ၉၀၀ ကျော်နှင့် ကိုးကွယ်သူ ၁၅ သန်းကျော် ရှိပါသည်။ ထိုသို့ ပြင်းပြသော ကိုးကွယ်မှုသည် မာဇူ၏ အတိုင်းမသိ ကြင်နာမှုနှင့် ကျက်သရေရှိသော ရိုးရာယဉ်ကျေးမှု ပေါင်းစပ်မှု၏ အသီးအပွင့်ဟု ဆိုနိုင်ပါသည်။",
    "日本における台湾の華僑は、ここ30数年来ずっと 媽祖廟建設を願ってきましたが、このたび多くの ご縁をいただき、皆様のお陰で念願の東京媽祖廟 が誕生いたしました。": "ဂျပန်ရောက် ထိုင်ဝမ်လူမျိုးများသည် နှစ်ပေါင်း သုံးဆယ်ကျော်ကြာ ဤနေရာတွင် မာဇူကျောင်းတစ်ကျောင်း တည်ဆောက်နိုင်ရန် မျှော်လင့်ခဲ့ကြသည်။ ယခုအခါ ကောင်းသော အကြောင်းဆက်များစွာနှင့် လူတိုင်း၏ ထောက်ပံ့မှုကြောင့် ကာလရှည် စောင့်မျှော်ခဲ့ရသော တိုကျို မာဇူကျောင်း ပေါ်ပေါက်လာခဲ့ပါပြီ။",
    "私達の人生という長い航海には、仏様の教えに よって自分を見つめることがとても大切です。 そして真に幸せな人生を送るためには、正しい 信仰と修行が非常に重要です。言い換えれば、 宗教の支えがあってこそ、弱い心に負けない不 屈の闘志と、社会や家庭などにおける全ての苦 難に打ち勝つ力が養えるのです。": "ကျွန်ုပ်တို့၏ ဘဝဟူသော ရှည်လျားသည့် ခရီးတွင် ဗုဒ္ဓ၏ တရားတော်များမှတစ်ဆင့် မိမိကိုယ်ကို ပြန်လည်ဆန်းစစ်ရန် အရေးကြီးပါသည်။ အမှန်တကယ် ပျော်ရွှင်သော ဘဝကို နေထိုင်နိုင်ရန်လည်း မှန်ကန်သော ကိုးကွယ်မှုနှင့် ကျင့်ကြံမှု လိုအပ်ပါသည်။ ဆိုလိုသည်မှာ ဘာသာတရား၏ ထောက်ပံ့မှုဖြင့်သာ အားနည်းသော စိတ်နှလုံးကို မယိမ်းယိုင်စေသော ခိုင်မာသည့် စိတ်ဓာတ်နှင့် လူ့အဖွဲ့အစည်းနှင့် မိသားစုအတွင်းရှိ အခက်အခဲတိုင်းကို ကျော်လွှားနိုင်သော ခွန်အားကို မွေးမြူနိုင်မည် ဖြစ်ပါသည်။",
    "まさに媽祖廟は、このような文化、宗教、人々 の情熱、心の交流と支えの場所となり、皆さま の心が癒やされる場となることと、私は確信し ています。また媽祖様のお導きによって、天災 の減少、皆様のご健康・ご発展を心よりお祈り申 し上げます。私達一同、この東京媽祖廟を永遠に 守り発展させていきたいと強く願っています。": "ဤမာဇူကျောင်းသည် ယဉ်ကျေးမှု၊ ဘာသာတရား၊ လူသားချင်း နွေးထွေးမှု၊ စိတ်နှလုံးချင်း ဖလှယ်မှုနှင့် အပြန်အလှန် ထောက်ပံ့မှုတို့၏ နေရာ ဖြစ်လာမည်ဖြစ်ပြီး သင့်စိတ်နှလုံးများ ကုစားမှုရရှိရာ နေရာ ဖြစ်လာမည်ဟု ကျွန်ုပ် ယုံကြည်ပါသည်။ မာဇူ၏ လမ်းညွှန်မှုကြောင့် သဘာဝဘေးအန္တရာယ်များ လျော့နည်းပါစေကြောင်းနှင့် သင့်ကျန်းမာရေးနှင့် ကြီးပွားချမ်းသာမှုအတွက် စိတ်ရင်းမှန်ဖြင့် ဆုတောင်းပါသည်။ ဤတိုကျို မာဇူကျောင်းကို ထာဝရ ကာကွယ်စောင့်ရှောက် မွေးမြူသွားရန် ကျွန်ုပ်တို့အားလုံး ပြင်းပြစွာ ဆန္ဒပြုပါသည်။",
    "皆様のご支援、ご協力を心よりお願い申し上げます。": "သင့်ထောက်ပံ့မှုနှင့် ပူးပေါင်းဆောင်ရွက်မှုကို ရိုသေစွာ တောင်းခံအပ်ပါသည်။",
    "2013年10月": "၂၀၁၃ ခုနှစ် အောက်တိုဘာလ",
    "東京媽祖廟　董事長": "ဥက္ကဋ္ဌ၊ တိုကျို မာဇူကျောင်း",
    "新宿・百人町、": "ရှင်ဂျုကု၊ ဟျာကုနင်ချို —",
    "多様な文化が行き交う街へ。": "ယဉ်ကျေးမှုများစွာ ဆုံစည်းရာ ရပ်ကွက်။",
    "東京媽祖廟までの道のりを、": "ဤနေရာသည် တိုကျို မာဇူကျောင်းသို့",
    "ご案内します。": "လာရောက်ရန် လမ်းညွှန် ဖြစ်ပါသည်။",
    "東京都新宿区百人町1丁目-24-12": "တိုကျိုမြို့၊ ရှင်ဂျုကုရပ်ကွက်၊ ဟျာကုနင်ချို ၁-၂၄-၁၂",
    "Google Mapで確認": "Google မြေပုံတွင် ကြည့်ရန်",
    "開門時間": "ဖွင့်လှစ်ချိန်",
    "平日": "ကြားရက်များ",
    "電車でお越しの方": "ရထားဖြင့် လာလျှင်",
    "中央・総武線": "ချူးအို–ဆိုဘု ရထားလိုင်း",
    "大久保駅南口から徒歩約1分": "အိုကုဘိုဘူတာ (တောင်ဘက်ထွက်ပေါက်) မှ လမ်းလျှောက် ၁ မိနစ်ခန့်",
    "山手線": "ယာမာနိုတေ ရထားလိုင်း",
    "新大久保駅から徒歩約6分": "ရှင်အိုကုဘိုဘူတာမှ လမ်းလျှောက် ၆ မိနစ်ခန့်",
    "車でお越しの方": "ကားဖြင့် လာလျှင်",
    "当施設には専用駐車場がございません。": "ကျောင်းတွင် သီးသန့် ကားရပ်နားရန် နေရာ မရှိပါ။",
    "お車でお越しの際は、近隣のコインパーキングをご利用ください。": "ကားဖြင့် လာပါက အနီးရှိ အကြွေစေ့ထည့် ကားရပ်နားကွင်းကို အသုံးပြုပါ။",
    "周辺の道路状況を考慮し、公共交通機関でのご来訪をおすすめしております。": "အနီးဝန်းကျင် လမ်းအခြေအနေများကြောင့် အများပြည်သူ သယ်ယူပို့ဆောင်ရေးဖြင့် လာရောက်ရန် အကြံပြုပါသည်။",
    "赤い糸の神様に、": "အနီရောင်ကြိုးကို ကိုင်ဆောင်သော နတ်မင်းထံ",
    "ご縁をお願いする。": "သင့်ဖူးစာဖက်နှင့် ဆုံစည်းပေးရန် တောင်းဆိုပါ။",
    "運": "ဤ",
    "命の赤い糸」の由来となった縁結びの神様・月下老人に、良いご縁を祈る祈願です。初めての方も、流れに沿って進めば大丈夫。東京で、本場の縁結びを体験できます。": "သည်မှာ “ဖူးစာ၏ အနီရောင်ကြိုး” ကို ကိုင်ဆောင်သော အိမ်ထောင်ဖက်ရှာဖွေပေးသည့် နတ်မင်း — လအောက်က အဘိုးအိုဟု ခေါ်သော ယွဲ့လောင်ထံ ကောင်းသော အိမ်ထောင်ဖက် ရရှိစေရန် ဆုတောင်းခြင်း ဖြစ်ပါသည်။ ပထမဆုံးအကြိမ် လာရောက်သူများသည် အဆင့်များကို လိုက်လုပ်ရုံသာ လိုအပ်ပါသည်။ တိုကျိုမြို့တွင်ပင် စစ်မှန်သော အိမ်ထောင်ရေး ဆုတောင်းမှုကို တွေ့ကြုံခံစားနိုင်ပါသည်။",
    "縁結び祈願": "အိမ်ထောင်ရေး ဆုတောင်းခြင်း",
    "旧暦でめぐる信仰の一年": "လပြက္ခဒိန်အတိုင်း လည်ပတ်သော ကိုးကွယ်မှုတစ်နှစ်",
    "神仏の聖誕と祭典日": "နတ်မင်းများ၏ မွေးနေ့များနှင့် ပွဲတော်ရက်များ",
    "一般的な旧暦日": "အများအားဖြင့် ကျင့်သုံးသော လပြက္ခဒိန်ရက်များ",
    "玉皇上帝": "ကောင်းကင်နတ်မင်းကြီး (ယွီဟွမ် ရှန်တိ)",
    "福徳正神・済公（一部伝統）": "မြေစောင့်နတ်မင်း ထုတိကုန်းနှင့် ဂျီကုန်း (တစ်ချို့ရိုးရာများအရ)",
    "観音誕": "ကွမ်ရင် (ကြင်နာမှု၏ ဗောဓိသတ္တ) မွေးနေ့",
    "武財神趙公明": "ဥစ္စာစောင့်နတ်မင်း ကျောက်ကုန်းမင်",
    "準提仏母": "ဗုဒ္ဓများ၏ မိခင်ဟု ခေါ်သော ကျွင်ထိ",
    "天上聖母媽祖": "ကောင်းကင်နတ်သမီးကြီး မာဇူ (ထျန်ဟို)",
    "東京媽祖廟の重要な年中祭典": "တိုကျို မာဇူကျောင်း၏ အရေးကြီးသော နှစ်ပတ်လည် ပွဲတော်",
    "韋駄菩薩": "စောင့်ရှောက်သူ ဗောဓိသတ္တ ဝေထို",
    "観音成道": "ကွမ်ရင် ဉာဏ်အလင်းရရှိသောနေ့",
    "関聖帝君": "ကွမ်ရှန့် နတ်မင်းကြီး (ကွမ်ယွီ — သစ္စာရှိမှုအတွက် ကျော်ကြားသော စစ်သူကြီး)",
    "地蔵王菩薩": "ငရဲဘုံမှ သတ္တဝါများကို ကယ်တင်သော တိစန် ဗောဓိသတ္တ",
    "月下老人": "လအောက်က အဘိုးအို ယွဲ့လောင် (အိမ်ထောင်ဖက် ရှာဖွေပေးသော နတ်မင်း)",
    "中壇元帥哪吒": "အလယ်စင်မြင့်၏ စစ်သူကြီး နာကျာ",
    "観音出家": "ကွမ်ရင် လောကီဘဝကို စွန့်လွှတ်သောနေ့",
    "薬師如来": "ဆေးကုသသော ဗုဒ္ဓ — ဘယသဇ္ဇဂုရု (ယောက်ဆရာဘုရား)",
    "一つの日に固定できない神々": "နေ့ရက် အတိအကျ သတ်မှတ်မရသော နတ်များ",
    "五営将軍、地虎将軍、太歳星君、伽藍護法、": "စစ်စခန်းငါးခုကို စောင့်ရှောက်သော ဗိုလ်ချုပ်များ၊ မြေကျားနတ်၊ တစ်နှစ်တာကို စောင့်ရှောက်သော ကြယ်နတ်၊ ကျောင်းစောင့်နတ်များ၊",
    "孔雀明王、摩利支天などは、廟・法派・地域によって": "ဒေါင်းနတ်မ၊ အလင်းနတ်မတို့ကဲ့သို့သော နတ်များကို ပူဇော်သောနေ့သည် ကျောင်းအလိုက်၊ ဂိုဏ်းအလိုက်၊ ဒေသအလိုက် ကွာခြားပါသည် —",
    "聖誕、成道日、法会日が異なります。": "သူတို့၏ မွေးနေ့၊ တရားထူးရသောနေ့၊ အခမ်းအနားကျင်းပသောနေ့တို့လည်း အမျိုးမျိုး ရှိပါသည်။",
    "祭典は誕生日会だけではない": "ပွဲတော်ဆိုသည်မှာ မွေးနေ့ပွဲတစ်ခုမျှသာ မဟုတ်ပါ",
    "祝寿、読経、供物、奉納演劇、進香、遶境などを伴います。": "အသက်ရှည်ရန် ဆုတောင်းခြင်း၊ တရားရွတ်ဖတ်ခြင်း၊ လှူဒါန်းပူဇော်ခြင်း၊ နတ်များကို ဖျော်ဖြေရန် ပြဇာတ်ကပြခြင်း၊ အမွှေးတိုင်ကိုင်၍ ဘုရားဖူးခရီးထွက်ခြင်း၊ ရပ်ကွက်အတွင်း လှည့်လည်ခြင်းတို့ ပါဝင်ပါသည်။",
    "媽祖誕は東京媽祖廟の重要な年中祭典で、": "မာဇူနတ်မ၏ မွေးနေ့သည် တိုကျို မာဇူကျောင်း၏ တစ်နှစ်တာ အကြီးမားဆုံး ပွဲတော်များထဲမှ တစ်ခုဖြစ်ပြီး",
    "天公生は天を敬い福を祈る日です。": "ကောင်းကင်ဘုံ၏ အရှင်သခင် ယွိဟွမ်နတ်မင်း၏ မွေးနေ့သည် ကောင်းကင်ကို ရိုသေကာ ကောင်းချီးမင်္ဂလာ ဆုတောင်းသောနေ့ ဖြစ်ပါသည်။",
    "日付の見方": "နေ့ရက်များ ဖတ်ရှုနည်း",
    "以上は台湾で一般的な旧暦日です。": "အထက်ပါ နေ့ရက်များသည် ထိုင်ဝမ်တွင် အများအားဖြင့် ကျင့်သုံးသော တရုတ်လပြက္ခဒိန်နေ့ရက်များ ဖြစ်ပါသည်။",
    "新暦の日付は毎年変わります。": "နေပြက္ခဒိန်ဖြင့် ရက်စွဲများသည် နှစ်တိုင်း ပြောင်းလဲပါသည်။",
    "東京媽祖廟の実施日、申込、公開範囲は": "တိုကျို မာဇူကျောင်းတွင် ကျင်းပမည့် ရက်စွဲ၊ လျှောက်ထားနည်းနှင့် အများပြည်သူ ဝင်ရောက်နိုင်မှုတို့အတွက်",
    "その年の案内を確認してください。": "နှစ်စဉ် ကြေညာချက်များကို ကြည့်ရှုပေးပါ။",
    "よくある": "မကြာခဏ",
    "質問": "မေးလေ့ရှိသော မေးခွန်းများ",
    "よく寄せられる質問を掲載しております。": "အများဆုံး မေးလေ့ရှိသော မေးခွန်းများကို စုစည်းထားပါသည်။",
    "誰でも自由に参拝できますか？": "မည်သူမဆို လွတ်လပ်စွာ လာရောက် ကိုးကွယ်နိုင်ပါသလား။",
    "・はじめてでも、ひとりでも、見学でも、気軽に回って見てください": "・ပထမဆုံးအကြိမ် လာသည်ဖြစ်စေ၊ တစ်ဦးတည်း လာသည်ဖြစ်စေ၊ ကြည့်ရှုရုံသက်သက် ဖြစ်စေ၊ အေးအေးဆေးဆေး လှည့်လည်ကြည့်ရှုနိုင်ပါသည်။",
    "お参りするときに、お賽銭は必要ですか？": "ဆုတောင်းသည့်အခါ လှူဒါန်းပူဇော်ရန် လိုအပ်ပါသလား။",
    "・お参りは無料です。": "・ကိုးကွယ်ခြင်းမှာ အခမဲ့ ဖြစ်ပါသည်။",
    "どのような願い事をすることができますか？": "မည်သည့် ဆန္ဒမျိုးအတွက် ဆုတောင်းနိုင်ပါသလား။",
    "・縁結びや家内安全、無病息災、商売繁盛など、さまざまな願い事を祈願できます。詳しくは受付でご相談ください。": "・အိမ်ထောင်ဖက် ရှာဖွေခြင်း၊ မိသားစု ဘေးကင်းခြင်း၊ ကျန်းမာရေး ကောင်းမွန်ခြင်း၊ စီးပွားရေး ကြီးပွားခြင်းစသည်ဖြင့် အမျိုးမျိုး ဆုတောင်းနိုင်ပါသည်။ အသေးစိတ်ကို လက်ခံဌာနတွင် မေးမြန်းပေးပါ။",
    "おみくじやお守りを購入できますか？": "ဗေဒင်စာရွက် သို့မဟုတ် အဆောင်ပစ္စည်း ဝယ်ယူနိုင်ပါသလား။",
    "・はい、受付でお求めいただけます。お守りやおみくじの種類は、時期によって変わります。": "・ဟုတ်ကဲ့၊ လက်ခံဌာနတွင် ရရှိနိုင်ပါသည်။ အဆောင်နှင့် ဗေဒင်စာရွက် အမျိုးအစားများသည် ရာသီအလိုက် ကွာခြားပါသည်။",
    "どのような行事が行われますか？": "မည်သည့် ပွဲအခမ်းအနားများ ကျင်းပပါသလဲ။",
    "・媽祖様のご生誕祭など、旧暦に合わせた行事を年間を通して行っています。": "・မာဇူနတ်မ၏ မွေးနေ့ပွဲကဲ့သို့ တရုတ်လပြက္ခဒိန်အတိုင်း တစ်နှစ်ပတ်လုံး ပွဲအခမ်းအနားများ ကျင်းပပါသည်။",
    "写真や動画を撮影してもいいですか？": "ဓာတ်ပုံ သို့မဟုတ် ဗီဒီယို ရိုက်ကူးနိုင်ပါသလား။",
    "・境内での撮影は可能ですが、参拝中の方への配慮をお願いします。祈願中の撮影はご遠慮ください。": "・ကျောင်းဝင်းအတွင်း ဓာတ်ပုံရိုက်ခွင့် ရှိပါသည်။ သို့သော် ကိုးကွယ်နေသူများကို ငဲ့ညှာပေးပါ။ ဆုတောင်းနေသူများကို ဓာတ်ပုံရိုက်ခြင်းမှ ရှောင်ကြဉ်ပေးပါ။",
    "車椅子やベビーカーでも参拝できますか？": "ဘီးတပ်ကုလားထိုင် သို့မဟုတ် ကလေးတွန်းလှည်းဖြင့် လာရောက်နိုင်ပါသလား။",
    "・はい、参拝できます。段差のある場所ではスタッフがお手伝いしますので、お声がけください。": "・ဟုတ်ကဲ့၊ လာရောက်နိုင်ပါသည်။ လှေကားရှိသောနေရာများတွင် ဝန်ထမ်းများက ကူညီပေးပါမည် — ပြောရုံသာ ပြောပေးပါ။",
    "開門の時間は何時ですか？": "ကျောင်း မည်သည့်အချိန်တွင် ဖွင့်ပါသလဲ။",
    "・開門は午前9時、閉門は午後5時30分です。": "・ဂိတ်ကို မနက် ၉ နာရီတွင် ဖွင့်ပြီး ညနေ ၅ နာရီခွဲတွင် ပိတ်ပါသည်။",
    "光明燈をお供えする際、生まれた年月日時と干支を書かなければなりませんか?": "အမည်ရေးထိုး၍ တစ်နှစ်ပတ်လုံး ထွန်းထားပေးသော ဆုတောင်းမီးအိမ် လှူဒါန်းရာတွင် မွေးသက္ကရာဇ်၊ မွေးချိန်နှင့် ရာသီခွင်တို့ကို ရေးရန် လိုအပ်ပါသလား။",
    "・光明燈に書くのは、姓名、生年月日、住所です。他には書く必要はありません。": "・ဆုတောင်းမီးအိမ်ပေါ်တွင် ရေးသားရသည်မှာ အမည်၊ မွေးသက္ကရာဇ်နှင့် လိပ်စာသာ ဖြစ်ပါသည်။ အခြားအရာ မလိုအပ်ပါ။",
    "廟に参拝できない人のために、代理で光明燈を寄進することは可能ですか?": "ကျောင်းသို့ မလာနိုင်သောသူကိုယ်စား ဆုတောင်းမီးအိမ် လှူဒါန်းပေးနိုင်ပါသလား။",
    "・希望があれば、代理でも手続きは可能です。光明燈は、もともとは航海中の安全のための光でしたので、人々の生きる道標になります。他の人のために光明燈をお供えすることは、あなたの功徳を積むことにもなります。": "・ဟုတ်ကဲ့ — ဆန္ဒရှိပါက ကိုယ်စားလှယ် လုပ်ထုံးလုပ်နည်းဖြင့် ဆောင်ရွက်နိုင်ပါသည်။ ဤမီးအိမ်သည် မူလက ပင်လယ်ခရီး ဘေးကင်းစေရန် အလင်းဖြစ်ပြီး လူတို့၏ ဘဝခရီးလမ်းကို လမ်းပြသော အလင်း ဖြစ်လာပါသည်။ အခြားသူအတွက် မီးအိမ်လှူခြင်းသည်လည်း မိမိကိုယ်တိုင် ကုသိုလ်စုဆောင်းရာ ရောက်ပါသည်။",
    "光明燈を寄進したあと、他に何かすべきことはありますか?": "ဆုတောင်းမီးအိမ် လှူပြီးနောက် အခြား လုပ်ဆောင်သင့်သည်များ ရှိပါသလား။",
    "・祈り、さらに多くの善行を積むことです。旧暦の毎月1日と15日は廟で読経されますが、各自都合のいい日時に廟に来てお線香、生花や果物をお供えして自分の心と向き合い、仏様のご恩に感謝することも大切です。": "・ဆုတောင်းပြီး ကောင်းမှုကုသိုလ်များ ပိုမို စုဆောင်းပါ။ ကျောင်းတွင် တရုတ်လတိုင်း လဆန်း ၁ ရက်နှင့် ၁၅ ရက်တို့တွင် တရားရွတ်ဖတ်ပါသည်။ သို့သော် မိမိနှင့် အဆင်ပြေသောအချိန်တွင် လာရောက်၍ အမွှေးတိုင်၊ ပန်းအသစ် သို့မဟုတ် သစ်သီး လှူဒါန်းခြင်း၊ မိမိစိတ်နှလုံးကို ပြန်လည်သုံးသပ်ခြင်း၊ ဗုဒ္ဓနှင့် နတ်များ၏ ကျေးဇူးတော်ကို ကျေးဇူးတင်ခြင်းတို့လည်း ကောင်းပါသည်။",
    "光明燈の寄進には特別な儀式はありますか?有効期限はありますか?": "ဆုတောင်းမီးအိမ် လှူဒါန်းရန် အထူး အခမ်းအနား ရှိပါသလား။ သက်တမ်းကုန်ဆုံးရက် ရှိပါသလား။",
    "・廟では点灯の儀式がありますから、生花や果物などのお供え物を持って、ご本人が参拝することをお勧めします。廟の担当者は申込書にあなたの氏名、生年月日、住所を記入して読経します。1年に一度、光明燈を寄進しましょう。": "・ကျောင်းတွင် မီးအိမ်ထွန်းညှိပွဲ ကျင်းပသဖြင့် ပန်းအသစ် သို့မဟုတ် သစ်သီးကဲ့သို့သော လှူဖွယ်ပစ္စည်းများ ယူဆောင်၍ ကိုယ်တိုင် လာရောက်ရန် အကြံပြုပါသည်။ ဝန်ထမ်းများက လျှောက်လွှာတွင် အမည်၊ မွေးသက္ကရာဇ်နှင့် လိပ်စာတို့ကို ရေးသားပြီး သင့်အတွက် တရားရွတ်ဖတ်ပေးပါမည်။ ဆုတောင်းမီးအိမ်ကို တစ်နှစ်လျှင် တစ်ကြိမ် လှူဒါန်းပေးပါ။",
    "多くの燈を寄進すればするほど、願い事は多く叶うのでしょうか?": "မီးအိမ်များစွာ လှူပါက ဆန္ဒများ ပိုမို ပြည့်ဝပါမည်လား။",
    "・希望があれば多くの燈を寄進することもできます。光明燈を寄進することは、実社会で慈善事業をするなどの功徳を積むことと等しい尊い行為です。": "・ဆန္ဒရှိပါက မီးအိမ်များစွာ လှူဒါန်းနိုင်ပါသည်။ ဆုတောင်းမီးအိမ် လှူဒါန်းခြင်းသည် လူမှုအသိုင်းအဝိုင်းတွင် ပရဟိတလုပ်ငန်းဖြင့် ကုသိုလ်စုဆောင်းခြင်းနှင့် တူညီသော မြင့်မြတ်သော အမှုဖြစ်ပါသည်။",
    "光��燈をお供えする人だけが、ご加護を受けることができるのですか?お金がない場合、どうすれば良いのですか?": "ဆုတောင်းမီးအိမ် လှူသူများသာ နတ်များ၏ စောင့်ရှောက်မှုကို ရရှိနိုင်ပါသလား။ ငွေမရှိပါက မည်သို့ လုပ်ရမည်နည်း။",
    "・道教では、お金が有るか無いかで人々を区別しません。正しい行いをすることを「心行」と言います。「心燈を灯す」という言葉があるように、常に心行を続けていれば、同じくご加護が受けられます。金銭的なゆとりがある人は、寄付することによって「心行」の気持ちを表すことができるでしょう。": "・တာအိုအယူဝါဒတွင် ငွေရှိသူနှင့် မရှိသူကို ခွဲခြားခြင်း မရှိပါ။ မှန်ကန်စွာ ကျင့်ကြံခြင်းကို 'စိတ်နှလုံးကို ပျိုးထောင်ခြင်း' ဟု ခေါ်ပါသည်။ 'စိတ်နှလုံး၏ မီးအိမ်ကို ထွန်းညှိပါ' ဟူသော ဆိုရိုးအတိုင်း စိတ်နှလုံးကို အစဉ်မပြတ် ပျိုးထောင်နေပါက တူညီသော စောင့်ရှောက်မှုကို ရရှိပါမည်။ တတ်နိုင်သူများက ဤစိတ်နှလုံး ပျိုးထောင်မှုကို လှူဒါန်းမှုဖြင့် ဖော်ပြနိုင်ပါသည်။",
    "本館・天公廟・済公道場": "အဓိကအဆောက်အအုံ၊ ကောင်းကင်နတ်ကျောင်းနှင့် ဂျီကုန်း ဘုန်းတော်ကြီး၏ ခန်းမဆောင် —",
    "の3つのお堂があります。": "ကိုးကွယ်ရာနေရာ သုံးခု ဖြစ်ပါသည်။",
    "本": "အ",
    "館の2階には民間信仰の神々、3階には代表的な神様である媽祖を祀る「媽祖殿」、4階には仏教の仏様や菩薩、護法神が祀られています。": "ဓိကအဆောက်အအုံ၏ ဒုတိယထပ်တွင် ရိုးရာယုံကြည်မှုမှ နတ်များ၊ တတိယထပ်တွင် ကျောင်း၏ အဓိကနတ်မဖြစ်သော မာဇူနတ်မကို ပူဇော်ထားသော မာဇူခန်းမ၊ စတုတ္ထထပ်တွင် ဗုဒ္ဓဘာသာမှ ဗုဒ္ဓများ၊ ဗောဓိသတ္တများနှင့် စောင့်ရှောက်နတ်များ ရှိပါသည်။",
    "天公廟は本館の向かい側に、済公道場は本館の左側にあります。": "ကောင်းကင်နတ်ကျောင်းသည် အဓိကအဆောက်အအုံ၏ မျက်နှာချင်းဆိုင်တွင် တည်ရှိပြီး ဂျီကုန်း ဘုန်းတော်ကြီး၏ ခန်းမဆောင်သည် ၎င်း၏ ဘယ်ဘက်တွင် ရှိပါသည်။",
    "本館": "အဓိကအဆောက်အအုံ",
    "境内マップ": "ကျောင်းဝင်း မြေပုံ",
    "あなたの願いを、": "သင့်ဆန္ဒကို",
    "一年間灯し続ける。": "တစ်နှစ်ပတ်လုံး အလင်းဖြင့် စောင့်ရှောက်ထားပါသည်။",
    "お": "အ",
    "名前の入った灯りを廟にお供えし、旧暦の毎月1日と15日の読経とともに、家内安全・無病息災などを祈願します。": "မည်ရေးထိုးထားသော မီးအိမ်တစ်လုံးကို ကျောင်းတွင် လှူဒါန်းထားပြီး တရုတ်လတိုင်း လဆန်း ၁ ရက်နှင့် ၁၅ ရက်တို့တွင် တရားရွတ်ဖတ်ခြင်းနှင့်အတူ မိသားစု ဘေးကင်းခြင်း၊ ကျန်းမာရေးကောင်းမွန်ခြင်းတို့အတွက် ဆုတောင်းပေးပါသည်။",
    "仏教に伝わる、こんな物語があります。": "ဗုဒ္ဓဘာသာတွင် ဤကဲ့သို့သော ပုံပြင်တစ်ပုဒ် ရှိပါသည်။",
    "貧しい女性が、": "ဆင်းရဲသော အမျိုးသမီးတစ်ဦးသည်",
    "仏様の姿に、胸を打たれました。": "ဗုဒ္ဓ၏ ရုပ်သွင်ကို မြင်ပြီး စိတ်နှလုံး ထိခိုက်ခံစားခဲ့ရသည်။",
    "大きなお布施はできません。": "သူမသည် ကြီးမားသော လှူဒါန်းမှုကို မပြုနိုင်ခဲ့ပါ။",
    "あるのは、わずかな小銭だけ。": "သူမတွင် ရှိသည်မှာ ဒင်္ဂါးအနည်းငယ်သာ ဖြစ်ပါသည်။",
    "それで油を買い、": "ထိုဒင်္ဂါးများဖြင့် ဆီကို ဝယ်ယူပြီး",
    "小さな灯りをひとつ、供えました。": "မီးအိမ်ငယ်တစ်လုံးကို လှူဒါန်းခဲ့ပါသည်။",
    "「どうか、この光が、": "\"ဤအလင်းသည်",
    "永遠に消えませんように。」": "ထာဝရ မငြိမ်းပါစေနှင့်။\"",
    "夜が明けると、": "နံနက်ခင်း ရောက်သောအခါ",
    "並んでいた灯りは、すべて消えていました。": "အတန်းလိုက် မီးအိမ်အားလုံး ငြိမ်းသွားခဲ့ပါသည်။",
    "ただひとつ、": "တစ်ခုတည်းသာ —",
    "彼女の灯りだけが、輝いていました。": "သူမ၏ မီးအိမ်တစ်ခုတည်းသာ ဆက်လက် လင်းထိန်နေခဲ့ပါသည်။",
    "仏様は言いました。": "ဗုဒ္ဓက မိန့်တော်မူခဲ့ပါသည်။",
    "「この人は、いつか仏になるだろう」と。": "\"ဤသူသည် တစ်နေ့တွင် ဗုဒ္ဓဖြစ်လာလိမ့်မည်။\"",
    "お願いの流れ": "လှူဒါန်းနည်း",
    "お名前と生年月日をご登録いただくと、廟で灯りをともし、読経とともに幸せを祈ります。": "အမည်နှင့် မွေးသက္ကရာဇ်ကို မှတ်ပုံတင်ပါ။ ကျောင်းက သင့်အတွက် မီးအိမ်ထွန်းညှိပေးပြီး တရားရွတ်ဖတ်ခြင်းဖြင့် သင့်ပျော်ရွှင်မှုအတွက် ဆုတောင်းပေးပါမည်။",
    "ご利用の前に": "မစတင်မီ",
    "灯りの種類や受付方法は変更になる場合があります。最新の情報は、受付でご確認ください。": "မီးအိမ်အမျိုးအစားနှင့် လျှောက်ထားနည်းများ ပြောင်းလဲနိုင်ပါသည်။ နောက်ဆုံးရ အချက်အလက်များကို လက်ခံဌာနတွင် စစ်ဆေးပေးပါ။",
    "はじめてでも、": "ပထမဆုံးအကြိမ် ဖြစ်လျှင်ပင်၊",
    "ふらりと立ち寄った": "စိတ်ကူးပေါက်ပြီး ဝင်လာရုံသာ",
    "だけでも大丈���。": "ဖြစ်လျှင်ပင် လုံးဝ အဆင်ပြေပါသည်။",
    "けむりに想いをのせて、": "သင့်ခံစားချက်များကို အမွှေးတိုင်မီးခိုးနှင့်အတူ တက်စေပြီး",
    "四つの階段、三箇所": "လှေကားထစ် လေးဆင့်ကို တက်ကာ",
    "をのぼってみましょう。": "ကိုးကွယ်ရာနေရာ သုံးခုသို့ သွားပါ။",
    "線香を受け取る": "အမွှေးတိုင် လက်ခံယူပါ",
    "1階の受付で線香を受け取るか、香油料を納めて求めます。一般に一人約7本で、各殿に1本ずつ供えます。": "ပထမထပ်ရှိ လက်ခံဌာနတွင် အမွှေးတိုင် လက်ခံယူပါ သို့မဟုတ် အမွှေးတိုင်ဆီအတွက် လှူဒါန်းမှုပြုလုပ်ပြီး ရယူပါ။ အများအားဖြင့် တစ်ဦးလျှင် အမွှေးတိုင် ခုနစ်ချောင်းခန့် ယူပြီး ခန်းမတစ်ခုစီတွင် တစ်ချောင်းစီ လှူဒါန်းပါသည်။",
    "最初に天公炉を拝む": "ဦးစွာ ကောင်းကင်နတ် အမွှေးတိုင်အိုးတွင် ကိုးကွယ်ပါ",
    "建物を出て、屋外の天公炉で天の神々に焼香し、氏名と参拝の目的を伝えます。": "အဆောက်အအုံအပြင်သို့ ထွက်၍ အပြင်ဘက်ရှိ ကောင်းကင်နတ် အမွှေးတိုင်အိုးတွင် ကောင်းကင်နတ်များအတွက် အမွှေးတိုင်ထွန်းပြီး သင့်အမည်နှင့် လာရောက်ရသော ရည်ရွယ်ချက်ကို ပြောပြပါ။",
    "階順に参拝する": "အထပ်လိုက် ကိုးကွယ်ပါ",
    "2階の関帝殿、3階の媽祖殿、4階の観音殿へ進み、各階で焼香します。": "ဒုတိယထပ်ရှိ ကွမ်ယွီ ဗိုလ်ချုပ်၏ ခန်းမ၊ တတိယထပ်ရှိ မာဇူခန်းမနှင့် စတုတ္ထထပ်ရှိ ကွမ်ယင်ဗောဓိသတ္တ၏ ခန်းမတို့သို့ သွား၍ အထပ်တိုင်းတွင် အမွှေးတိုင် ထွန်းပါ။",
    "心を込めて祈る": "စိတ်နှလုံးအပြည့်ဖြင့် ဆုတောင်းပါ",
    "焼香の際、心の中で氏名、住所、願い事を述べ、神仏へ真心を伝えます。": "အမွှေးတိုင် ထွန်းစဉ် စိတ်ထဲတွင် သင့်အမည်၊ လိပ်စာနှင့် ဆန္ဒတို့ကို ပြောဆို၍ သင့်ရိုးသားမှုကို နတ်များနှင့် ဗုဒ္ဓများထံ ပို့ဆောင်ပါ။",
    "さまざまな神様が、": "ကွဲပြားသော နတ်များစွာ",
    "ひとつの場所に": "နေရာတစ်ခုတည်းတွင် စုစည်းနေပါသည်။",
    "台": "ထ",
    "湾のお寺には、道教や仏教、民間信仰など、さまざまな背景を持つ神様が祀られています。生まれも役割も異なる神様たちが、同じお寺に集まり、人々の願いや暮らしを見守っています。": "ိုင်ဝမ်ရှိ ကျောင်းများတွင် တာအို၊ ဗုဒ္ဓဘာသာနှင့် ရိုးရာယုံကြည်မှုတို့မှ နတ်များအပါအဝင် နောက်ခံအမျိုးမျိုးရှိသော နတ်များကို ပူဇော်ထားပါသည်။ မူလအစနှင့် အခန်းကဏ္ဍ ကွဲပြားသော နတ်များသည် ကျောင်းတစ်ခုတည်းတွင် စုစည်း၍ လူတို့၏ ဆန္ဒများနှင့် နေ့စဉ်ဘဝတို့ကို စောင့်ကြည့်နေပါသည်။",
    "そんな台湾ならではの、懐の深い信仰文化に触れてみませんか？": "ထိုင်ဝမ်၏ ထူးခြားချက်ဖြစ်သော ဤရက်ရောပြီး ပွင့်လင်းသော ယုံကြည်မှု ယဉ်ကျေးမှုကို လာရောက် ခံစားကြည့်ပါလား။",
    "民間信仰の神々": "ရိုးရာယုံကြည်မှုမှ နတ်များ",
    "本館２階": "အဓိကအဆောက်အအုံ၊ ဒုတိယထပ်",
    "三国の武将から忠義の神へ": "နိုင်ငံသုံးခုခေတ်မှ စစ်သည်တော်မှ သစ္စာနှင့် တရားမျှတမှု၏ နတ်သို့",
    "関聖帝君（グアンシェンディジュン）は、約束は絶対に守る、ひげがトレードマークの「最強の義理堅い武将」の神様。": "ကွမ်ရှန့်တိကျွင်း (နတ်အဖြစ် ပူဇော်ခံရသော ကွမ်ယွီ) သည် ကတိကို လုံးဝ တည်သော 'အစွမ်းထက်ဆုံး၊ ဂုဏ်သိက္ခာကို အလေးထားဆုံး စစ်သည်တော်' ၏ နတ်ဖြစ်ပြီး သူ၏ မုတ်ဆိတ်သည် သူ၏ အမှတ်အသား ဖြစ်ပါသည်။",
    "三国時代の蜀漢の武将・関羽（字は雲長）が原型。忠義と信義で知られ、武聖として正義と誠実な商いを守ります。": "သူသည် နိုင်ငံသုံးခုခေတ်တွင် ရှူဟန့်နိုင်ငံမှ ဗိုလ်ချုပ်ဖြစ်သော ကွမ်ယွီ (ယွင်ချန်ဟုလည်း ခေါ်သည်) ကို အခြေခံထားခြင်း ဖြစ်ပါသည်။ သစ္စာနှင့် ယုံကြည်မှုအတွက် လူသိများပြီး တရားမျှတမှုနှင့် ရိုးသားသော ကုန်သွယ်မှုကို စောင့်ရှောက်သော စစ်ပညာရှင် သူတော်စင်အဖြစ် လေးစားခံရပါသည်။",
    "形にとらわれない慈悲の僧": "ပုံသဏ္ဍာန်ကို မစွဲလမ်းသော ကရုဏာရှင် ဘုန်းတော်ကြီး",
    "済公": "ဂျီကုန်း ဘုန်းတော်ကြီး",
    "済公（ジーゴン）はボロボロの服で、お酒も肉もOK。でも困っている人は絶対に見捨てない、「ヤバいお坊さん」の神様。": "ဂျီကုန်းသည် စုတ်ပြတ်သော အဝတ်များ ဝတ်ဆင်၍ အရက်သောက်ခြင်း၊ အသားစားခြင်းတို့ကို ပျော်ရွှင်စွာ ပြုလုပ်တတ်သော်လည်း ဒုက္ခရောက်နေသူကို မည်သည့်အခါမျှ စွန့်ပစ်ခြင်း မရှိပါ။ သူသည် 'လွတ်လပ်ပြီး စည်းကမ်းမဲ့နေသော ဘုန်းတော်ကြီး' ၏ နတ်ဖြစ်ပါသည်။",
    "南宋の僧・道済(俗名・李修縁)が原型。杭州の霊隠寺や浄慈寺にゆかりがあり、善を勧め弱者を助けた慈悲の物語が伝わります。": "သူသည် တောင်ပိုင်း ဆုန့်ခေတ်မှ ဘုန်းတော်ကြီး တောက်ဂျီ (လူဝတ်အမည် လီရှူယွမ်) ကို အခြေခံထားခြင်း ဖြစ်ပါသည်။ ဟန်ကျိုးရှိ လင်ယင်ကျောင်းနှင့် ကျင်းစီကျောင်းတို့နှင့် ဆက်စပ်ပြီး ကောင်းမှုကို အားပေးကာ အားနည်းသူများကို ကူညီသော သူ၏ ပုံပြင်များကို ကရုဏာဖြင့် ပြောပြလေ့ရှိပါသည်။",
    "土地と暮らしの守護": "မြေနှင့် နေ့စဉ်ဘဝကို စောင့်ရှောက်သူ",
    "福徳正神": "ဖူတယ်ကျန့်ရှန် (မြေနတ်)",
    "福徳正神（フードゥージョンシェン）は、台湾の街角でおなじみ、あなたの町を見守る「ご近所の神様」。": "ဖူတယ်ကျန့်ရှန်သည် ထိုင်ဝမ် လမ်းထောင့်များတွင် ရင်းနှီးသော ပုံရိပ်ဖြစ်ပြီး သင့်မြို့ကို စောင့်ကြည့်နေသော 'ရပ်ကွက်နတ်' ဖြစ်ပါသည်။",
    "台湾では「土地公（トゥーディーゴン）」の名で親しまれ、地域や家庭、毎日の暮らしを守ってくれます。東京の福徳正神は、台湾・南投県にある竹山紫南宮から分霊されました。": "ထိုင်ဝမ်တွင် သူ့ကို မြေနတ်ဟု ချစ်ခင်စွာ ခေါ်ဆိုကြပြီး အသိုင်းအဝိုင်းများ၊ မိသားစုများနှင့် နေ့စဉ်ဘဝတို့ကို ကာကွယ်ပေးပါသည်။ တိုကျိုရှိ ဖူတယ်ကျန့်ရှန်ရုပ်တုကို ထိုင်ဝမ် နန်တိုခရိုင် ကျူရှန်းမြို့ရှိ စီနန်ကျောင်းမှ ပင့်ဆောင်လာပြီး ဤနေရာတွင် အသက်သွင်း ပူဇော်ထားခြင်း ဖြစ်ပါသည်။",
    "赤い糸の縁・": "ကံကြမ္မာ၏ အနီရောင်ကြိုး —",
    "台北霞海城隍廟からの分霊": "တိုင်ပေရှိ ရှဟိုင်မြို့စောင့်နတ်ကျောင်းမှ ပင့်ဆောင်လာသော ရုပ်တု",
    "月下老人（ユエシアラオレン）、略して月老（ユエラオ）は、運命の人と赤い糸で結んでくれる、台湾・中国の「縁結びの神様」。": "ယွဲ့လောင်၊ လအောက်မှ အဘိုးအို (ယွဲ့ရှာလောင်ရန်) သည် ထိုင်ဝမ်နှင့် တရုတ်တို့၏ 'အိမ်ထောင်ဖက် ရှာဖွေပေးသော နတ်' ဖြစ်ပြီး သင့်ကံကြမ္မာအရ တွေ့ဆုံရမည့်သူနှင့် အနီရောင်ကြိုးဖြင့် ချည်နှောင်ပေးပါသည်။",
    "結婚や人との縁を司り、月老の赤い糸は人と人とのつながりを表します。東京の月下老人は、台湾・台北の霞海城隍廟から分霊されました。": "သူသည် အိမ်ထောင်ရေးနှင့် လူအချင်းချင်း ဆက်နွယ်မှုများကို အုပ်ချုပ်ပြီး ယွဲ့လောင်၏ အနီရောင်ကြိုးသည် လူတစ်ဦးနှင့် တစ်ဦးကို ဆက်သွယ်ပေးသော ဆက်နွယ်မှုများကို ကိုယ်စားပြုပါသည်။ တိုကျိုရှိ ယွဲ့လောင်ရုပ်တုကို ထိုင်ဝမ် တိုင်ပေမြို့ရှိ ရှဟိုင်မြို့စောင့်နတ်ကျောင်းမှ ပင့်ဆောင်လာပြီး ဤနေရာတွင် အသက်သွင်း ပူဇော်ထားခြင်း ဖြစ်ပါသည်။",
    "東京媽祖廟・縁結び": "တိုကျို မာဇူကျောင်း · အိမ်ထောင်ဖက် ရှာဖွေခြင်း",
    "黒虎に乗る玄壇元帥": "ကျားနက်ကို စီးနင်းသော ရွှမ်းထန် ဗိုလ်ချုပ်",
    "武財神": "ဝူချိုင်ရှန်၊ စစ်သည်တော် စည်းစိမ်နတ်",
    "武財神（ウーツァイシェン）は、黒い顔にムチ、さらに黒い虎にまたがる、見た目が最強の「お金の神様」。": "မျက်နှာမည်း၊ ကြာပွတ်နှင့် စီးနင်းသော ကျားနက်တို့ဖြင့် ဝူချိုင်ရှန်သည် အားလုံးထဲတွင် အကြောက်မက်ဖွယ် အကောင်းဆုံး ပုံပေါက်သော 'ငွေကြေးနတ်' ဖြစ်ပါသည်။",
    "一般に趙公明（別名・玄壇元帥）を指します。財運を守り、仕事や取引では勇気・正直さ・信用を大切にする人を応援します。": "သူသည် အများအားဖြင့် ကျောက်ကုန်းမင် (ရွှမ်းထန် ဗိုလ်ချုပ်ဟုလည်း ခေါ်သည်) ကို ရည်ညွှန်းပါသည်။ သူသည် ကံကောင်းခြင်းနှင့် စည်းစိမ်ဥစ္စာကို စောင့်ရှောက်၍ အလုပ်နှင့် ဆက်ဆံမှုများတွင် သတ္တိ၊ ရိုးသားမှုနှင့် ယုံကြည်မှုကို တန်ဖိုးထားသူများကို ထောက်ပံ့ပေးပါသည်။",
    "蓮華から蘇った哪吒太子": "ကြာပန်းမှ ပြန်လည်မွေးဖွားသော နာကျာ တတိယမင်းသား",
    "中壇大元帥": "ကျုံးထန် တာယွမ်ရှိုင် (နာကျာ)",
    "中壇大元帥（ジョンタン・ダーユエンシュアイ）こと哪吒太子（ナージャー・タイヅー）は、火の車輪で空を駆ける、大人気の「少年ヒーロー」の神様。": "မီးဘီးများပေါ်တွင် ကောင်းကင်ကို ပြေးလွှားသော နာကျာ တတိယမင်းသားဟု လူသိများသော ကျုံးထန် တာယွမ်ရှိုင်သည် လူချစ်လူခင် များသော 'လူငယ် သူရဲကောင်း' နတ်ဖြစ်ပါသည်။",
    "仏教の守護神と民間伝承が重なって生まれた存在です。風火輪（ふうかりん）と火尖槍（かせんそう）を手にした少年の神将で、勇気、行動力、守る力の象徴とされています。": "သူသည် ဗုဒ္ဓဘာသာ စောင့်ရှောက်နတ်နှင့် ရိုးရာဒဏ္ဍာရီတို့ ပေါင်းစပ်ရာမှ မွေးဖွားလာခြင်း ဖြစ်ပါသည်။ လေ-မီးဘီးများနှင့် မီးထိပ်လှံကို ကိုင်ဆောင်ထားသော လူငယ် နတ်ဗိုလ်ချုပ်ဖြစ်ပြီး သတ္တိ၊ စွမ်းအင်နှင့် ကာကွယ်နိုင်စွမ်းတို့၏ သင်္ကေတ ဖြစ်ပါသည်။",
    "神卓の下を守る虎爺": "ယဇ်ပလ္လင်စားပွဲအောက်မှ စောင့်ရှောက်သူ ကျားနတ် (ဟူယယ်)",
    "地虎将軍": "မြေကျား ဗိုလ်ချုပ် (ဒီဟူ)",
    "地虎将軍（ディーフー・ジャンジュン）は、神様の足元で静かに見守る、台湾で大人気の「トラの神様」。": "ဒီဟူ ဗိုလ်ချုပ်သည် ထိုင်ဝမ်လူထု ချစ်ခင်ကိုးကွယ်သော ကျားနတ်ဖြစ်ပြီး ပလ္လင်အောက်မှ တိတ်တဆိတ် စောင့်ရှောက်ပေးနေသည်။",
    "台湾で広く信仰されている虎爺（フーイエ）の一つの姿で、神卓の下に祀られることから「下壇将軍」とも呼ばれます。トラの強さで邪気を追い払い、参拝者とお寺の敷地を守ってくれます。": "ထိုင်ဝမ်တွင် အများကိုးကွယ်သော ကျားနတ်မင်း၏ ပုံသဏ္ဌာန်တစ်မျိုးဖြစ်ပြီး ပူဇော်ပလ္လင်စားပွဲအောက်တွင် ကိန်းဝပ်နေသောကြောင့် အောက်ပလ္လင်ဗိုလ်ချုပ်ဟုလည်း ခေါ်သည်။ ကျား၏ ခွန်အားဖြင့် မကောင်းသော အနှောင့်အယှက်များကို မောင်းထုတ်ကာ ကိုးကွယ်သူများနှင့် ဘုရားကျောင်းဝင်းကို စောင့်ရှောက်သည်။",
    "六十年で巡る年の神": "နှစ်ခြောက်ဆယ် စက်ဝန်းအတိုင်း အလှည့်ကျသော နှစ်စောင့်နတ်",
    "太歳星君": "နှစ်စောင့်နတ်မင်း (ထိုက်စွေ)",
    "太歳星君（タイスイ・シンジュン）は、1年ごとに担当が入れ替わる、60人チームの「その年の守り神」。": "ထိုက်စွေ နတ်မင်းသည် ထိုနှစ်၏ စောင့်ရှောက်နတ်ဖြစ်ပြီး နတ်အပါး ခြောက်ဆယ်က နှစ်အလိုက် အလှည့်ကျ တာဝန်ယူကြသည်။",
    "特定の1柱ではなく、60年で一巡する干支（六十干支）に合わせて、毎年別の神様が当番になります。年ごとの巡りを見守り、無事を祈るとともに、毎日を慎重に過ごす心も促してくれます。": "နတ်တစ်ပါးတည်း မဟုတ်ဘဲ နှစ်ခြောက်ဆယ် စက်ဝန်းနှင့်အညီ နှစ်တိုင်း နတ်တစ်ပါးက အလှည့်ကျ စောင့်ရှောက်သည်။ နှစ်ပြောင်းလဲမှုကို ကြည့်ရှုကာ ကျွန်ုပ်တို့ကို ဘေးကင်းစေပြီး နေ့ရက်တိုင်းကို သတိဖြင့် ဖြတ်သန်းရန် သတိပေးသည်။",
    "五雷を統べ衆生を導く雷祖": "မိုးကြိုးငါးမျိုးကို အုပ်စိုးသူ၊ သတ္တဝါအားလုံး၏ လမ်းပြ",
    "九天應元雷聲": "ကျိုးထျန်း ယင်းယွမ် လေ့ရှန်",
    "普化天尊": "ဖူဟွာ ထျန်းဇွန်း (မိုးကြိုးနတ်မင်း)",
    "民間で雷祖（レイズー）とも呼ばれ、雷をまとめて操る、道教の「雷のボス」の神様。": "လူထုယုံကြည်မှုတွင် လေ့ဇူ (မိုးကြိုး၏ ဘိုးဘေး) ဟု သိကြပြီး တာအိုဘာသာ၏ မိုးကြိုးနတ်ကြီးအဖြစ် မိုးကြိုးကို အုပ်စိုးသည်။",
    "道教で雷の神様として仰がれ、神霄雷法という教えで雷霆（らいてい）を率いる重要な天尊です。雷は、威厳・邪気払い・天地の秩序の象徴とされています。": "တာအိုဘာသာတွင် မိုးကြိုးနတ်အဖြစ် ကိုးကွယ်ခံရပြီး မိုးကြိုးအဖွဲ့များကို ဦးဆောင်သည်။ မိုးကြိုးသည် တန်ခိုးအာဏာ၊ မကောင်းမှုကို ပယ်ဖျက်ခြင်းနှင့် ကောင်းကင်မြေကြီး၏ စည်းမျဉ်းကို ကိုယ်စားပြုသည်။",
    "媽祖殿": "မာဇူနတ်မင်း၏ ခန်းမ",
    "本館３階": "အဓိကခန်းမ၊ တတိယထပ်",
    "台湾・南方澳南天宮からの分霊": "ထိုင်ဝမ် နန်ဖန်အောင် နန်ထျန်းဘုရားကျောင်းမှ ခွင့်ပြုချက်ဖြင့် ပင့်ဆောင်လာသော ရုပ်ပွားတော်",
    "金面の媽祖": "ရွှေမျက်နှာ မာဇူနတ်မင်း",
    "東京の金面媽祖（ジンミエマソ）は台湾の宜蘭・南方澳南天宮から分霊されました。金色は聖なる光、尊さ、不変性を表します。": "တိုကျိုရှိ ရွှေမျက်နှာ မာဇူနတ်မင်း၏ ရုပ်ပွားတော်ကို ထိုင်ဝမ် အီလန် နန်ဖန်အောင်ရှိ နန်ထျန်းဘုရားကျောင်း၏ ခွင့်ပြုချက်ဖြင့် ပင့်ဆောင်လာခြင်း ဖြစ်သည်။ ရွှေရောင်သည် သန့်ရှင်းသော အလင်း၊ မြင့်မြတ်မှုနှင့် မပြောင်းလဲသော သစ္စာကို ဆိုလိုသည်။",
    "金面媽祖の金色の顔は神聖さと荘厳さを表します。ここで紹介する分霊の系譜は南方澳南天宮につながります": "ရွှေမျက်နှာသည် သန့်ရှင်းမှုနှင့် တည်ကြည်သော တန်ခိုးကို ဖော်ပြသည်။ ဤနေရာ၏ မူလအစက နန်ဖန်အောင် နန်ထျန်းဘုရားကျောင်းဆီသို့ ဆက်နွှယ်နေသည်။",
    "湄洲・泉州天后宮からの分霊": "မေကျိုးနှင့် ချွမ်ကျိုးရှိ ထျန်းဟို (ကောင်းကင်မိဖုရား) ဘုရားကျောင်းများမှ ခွင့်ပြုချက်ဖြင့် ပင့်ဆောင်လာသော ရုပ်ပွားတော်",
    "粉面の媽祖": "ပန်းရောင်မျက်နှာ မာဇူနတ်မင်း",
    "人の肌に近い色で林黙娘の穏やかさを表します。東京の粉面媽祖（フェンミエマソ）は中国の湄洲と泉州天后宮の香脈を受け継ぎます。": "လူသားအရေပြားနှင့် နီးစပ်သော မျက်နှာအရောင်က လင်မိုနျန်း၏ နူးညံ့မှုကို ဖော်ပြသည်။ တိုကျိုရှိ ပန်းရောင်မျက်နှာ မာဇူနတ်မင်းသည် တရုတ်နိုင်ငံ မေကျိုးနှင့် ချွမ်ကျိုးရှိ ထျန်းဟို ဘုရားကျောင်းများ၏ အစဉ်အလာကို ဆက်ခံထားသည်။",
    "粉面媽祖の柔和な顔は人々に寄り添う姿を示し、ここで紹介する系譜は湄洲と泉州につながります。": "နူးညံ့သော မျက်နှာက လူထုနှင့် နီးကပ်မှုကို ပြသည်။ ဤနေရာ၏ မူလအစက မေကျိုးနှင့် ချွမ်ကျိုးဆီသို့ ဆက်နွှယ်နေသည်။",
    "台湾・北港朝天宮からの分霊": "ထိုင်ဝမ် ပေကန် ကျောက်ထျန်းဘုရားကျောင်းမှ ခွင့်ပြုချက်ဖြင့် ပင့်ဆောင်လာသော ရုပ်ပွားတော်",
    "黒面の媽祖": "အနက်မျက်နှာ မာဇူနတ်မင်း",
    "東京の黒面媽祖（ヘイミエンマソ）は台湾の北港朝天宮から分霊されました。黒い顔は長年の香煙と荘厳な威徳を思わせます。": "တိုကျိုရှိ အနက်မျက်နှာ မာဇူနတ်မင်း၏ ရုပ်ပွားတော်ကို ထိုင်ဝမ် ပေကန်ရှိ ကျောက်ထျန်းဘုရားကျောင်း၏ ခွင့်ပြုချက်ဖြင့် ပင့်ဆောင်လာခြင်း ဖြစ်သည်။ အနက်ရောင်မျက်နှာသည် နှစ်ပေါင်းများစွာ အမွှေးတိုင်မီးခိုးနှင့် တည်ကြည်လေးစားဖွယ် ကုသိုလ်ကို ပြောပြနေသည်။",
    "黒面媽祖は香煙や巡行の守護と結びつき、ここで紹介する系譜は北港朝天宮につながります。": "အနက်မျက်နှာ မာဇူနတ်မင်းသည် အမွှေးတိုင်မီးခိုးနှင့် လှည့်လည်ပူဇော်ပွဲများကို စောင့်ရှောက်ခြင်းနှင့် ဆက်နွှယ်နေသည်။ ဤနေရာ၏ မူလအစက ပေကန် ကျောက်ထျန်းဘုရားကျောင်းဆီသို့ ဆက်နွှယ်နေသည်။",
    "東西南北と中央を守る神軍": "အရှေ့၊ အနောက်၊ တောင်၊ မြောက်နှင့် အလယ်ကို စောင့်ရှောက်သော နတ်စစ်တပ်",
    "五営将軍": "စခန်းငါးခု၏ ဗိုလ်ချုပ်များ",
    "五営将軍（ウーインジャンジュン）は五営神将、五営兵馬とも呼ばれ、廟と集落の五方を守る護衛体系です。": "စခန်းငါးခု၏ ဗိုလ်ချုပ်များသည် ဘုရားကျောင်းနှင့် ရွာ၏ အရပ်ငါးမျက်နှာကို စောင့်ရှောက်သော အစောင့်အဖွဲ့ ဖြစ်သည်။",
    "五営の神将は東西南北と中央を分担し、廟と地域の平安を守ります。": "ဗိုလ်ချုပ်ငါးပါးက အရှေ့၊ အနောက်၊ တောင်၊ မြောက်နှင့် အလယ်ကို ခွဲဝေစောင့်ရှောက်ကာ ဘုရားကျောင်းနှင့် ရပ်ရွာကို ငြိမ်းချမ်းစေသည်။",
    "媽祖を助け世を見聞きする神将": "လောကကို မြင်ကြားနိုင်ပြီး မာဇူနတ်မင်းကို ကူညီသော ဗိုလ်ချုပ်များ",
    "千里眼・順風耳": "ချန်းလီယင် (အဝေးမြင်) နှင့် ရွှန်ဖုန်းအော် (အဝေးကြား)",
    "千里眼（チエンリーイエン）は千里の彼方を見る力、順風耳（シュンフォンアル）は風に乗る遠い声を聴く力を表す、媽祖を代表する二柱の護法神将です。": "မျက်စိဖြင့် အဝေးကြီးကို မြင်နိုင်သော ချန်းလီယင်နှင့် လေထဲမှ အဝေးအသံကို ကြားနိုင်သော ရွှန်ဖုန်းအော်တို့သည် မာဇူနတ်မင်းနှင့် အနီးကပ်ဆုံး စောင့်ရှောက်ဗိုလ်ချုပ် နှစ်ပါး ဖြစ်သည်။",
    "千里眼は遠くを見、順風耳は遠くを聞き、媽祖とともに危難を察して人々を助ける護法です。": "ချန်းလီယင်က အဝေးကို မြင်ပြီး ရွှန်ဖုန်းအော်က အဝေးကို ကြားသည်။ မာဇူနတ်မင်းနှင့်အတူ အန္တရာယ်ကို သိရှိကာ လူတို့ကို ကူညီရန် လာကြသည်။",
    "仏教諸尊": "ဗုဒ္ဓဘာသာ နတ်များ",
    "本館４階": "အဓိကခန်းမ၊ စတုတ္ထထပ်",
    "世の苦しみを聴く慈悲": "လောက၏ ဆင်းရဲဒုက္ခကို ကြားသိသော ကရုဏာ",
    "観世音菩薩": "ကရုဏာရှင် ဘောဓိသတ္တု ကွမ်ယင် (အဝလောကိတေဿရ)",
    "観世音はサンスクリット Avalokiteśvara の漢訳名の一つで、大乗仏教の深い慈悲を表します。": "ကွမ်ယင်သည် သက္ကတဘာသာဖြင့် အဝလောကိတေဿရဟု ခေါ်ပြီး မဟာယာန ဗုဒ္ဓဘာသာ၏ နက်ရှိုင်းသော ကရုဏာကို ကိုယ်စားပြုသည်။",
    "観世音菩薩は人々の苦しみを聴き、必要に応じて救う慈悲の象徴です。": "ကွမ်ယင်သည် လူသားတို့၏ ဆင်းရဲဒုက္ခကို ကြားသိပြီး လိုအပ်သလို လာရောက်ကယ်တင်သည်။ ကရုဏာ၏ သင်္ကေတပင် ဖြစ်သည်။",
    "清浄無垢の仏母": "သန့်ရှင်းစင်ကြယ်သော ဗုဒ္ဓမိခင်",
    "準提仏母菩薩": "ဗုဒ္ဓမိခင် ကျွင်ထိ (စုန္ဒီ)",
    "準提の梵名は Cundī。清浄無垢を意味するとされ、準提仏母、七倶胝仏母とも呼ばれます。": "သက္ကတဘာသာဖြင့် စုန္ဒီဟု ခေါ်ပြီး အမည်က အညစ်အကြေးကင်းသော သန့်ရှင်းမှုဟု ဆိုလိုသည်ဟု ဆိုကြသည်။ ဗုဒ္ဓပေါင်း သန်းခုနစ်ဆယ်၏ မိခင်ဟုလည်း ခေါ်သည်။",
    "準提仏母は密教の尊格で、多くの腕はさまざまな智慧と方法で人々を助けることを表します。": "ကျွင်ထိသည် လျှို့ဝှက်ဗုဒ္ဓဘာသာ၏ နတ်တစ်ပါးဖြစ်ပြီး လက်များစွာက သတ္တဝါတို့ကို ကူညီသော ပညာနှင့် နည်းလမ်း အမျိုးမျိုးကို ဖော်ပြသည်။",
    "毒を守護の力へ変える明王": "အဆိပ်ကို အကာအကွယ်အဖြစ် ပြောင်းလဲသော ပညာမင်း",
    "孔雀明王菩薩": "ဒေါင်းပညာမင်း မဟာမာယူရီ",
    "孔雀明王、梵名 Mahāmāyūrī は、忿怒相ではなく慈悲相を示す珍しい明王です。": "ဒေါင်းပညာမင်း မဟာမာယူရီသည် ဒေါသမျက်နှာ မပြဘဲ ကရုဏာမျက်နှာကို ပြသော ရှားပါး ပညာမင်း ဖြစ်သည်။",
    "伝説と由来": "ဒဏ္ဍာရီနှင့် မူလအစ",
    "孔雀明王は孔雀が毒を食べる姿にちなみ、毒や病、災いを鎮める願いを表します。": "အဆိပ်ကို စားသော ဒေါင်းကို အစွဲပြု၍ အမည်ရပြီး အဆိပ်၊ ရောဂါနှင့် ဘေးအန္တရာယ်ကို ငြိမ်းစေလိုသော ဆန္ဒကို ကိုယ်စားပြုသည်။",
    "最も苦しい場所へ赴く大願": "ဆင်းရဲဒုက္ခ အနက်ရှိုင်းဆုံးနေရာသို့ သွားမည်ဟူသော ကြီးမြတ်သော သစ္စာပြုချက်",
    "地蔵、梵名 Kṣitigarbha は、大地のように受け止め、宝蔵のように功徳を宿す意味を持ちます。": "သက္ကတဘာသာဖြင့် ခိတိဂဗ္ဘဟု ခေါ်ပြီး မြေကြီးကဲ့သို့ အားလုံးကို လက်ခံပြီး ရတနာသိုလှောင်ရုံကဲ့သို့ ကုသိုလ်ကို ဆောင်ထားသူဟု ဆိုလိုသည်။",
    "地蔵王菩薩は苦しむ人々を救う大願で知られ、親への思いと亡き人の供養にも結びつきます。": "ခိတိဂဗ္ဘသည် ဆင်းရဲသူတို့ကို ကယ်တင်မည်ဟူသော ကြီးမြတ်သော သစ္စာပြုချက်ကြောင့် လူသိများပြီး မိဘမေတ္တာနှင့် ကွယ်လွန်သူတို့ကို စောင့်ရှောက်ခြင်းနှင့် ဆက်နွှယ်နေသည်။",
    "寺院と仏法を守る将軍": "ဘုရားကျောင်းနှင့် တရားကို စောင့်ရှောက်သော ဗိုလ်ချုပ်",
    "韋駄菩薩、または韋駄天は、漢伝仏教寺院で甲冑を着け金剛杵を持つ護法として表されます。": "ဝေထို (စကန္ဒ) သည် တရုတ် ဗုဒ္ဓဘုရားကျောင်းများတွင် ဝဇီရတံဆိပ်ကို ကိုင်ဆောင်ထားသော သံချပ်ကာဝတ် အစောင့်အဖြစ် ပေါ်ထွက်သည်။",
    "韋駄菩薩は甲冑をまとった仏教の護法で、寺院、僧団、仏法を守ります。": "ဝေထိုသည် ဗုဒ္ဓဘာသာ၏ သံချပ်ကာဝတ် အစောင့်ဖြစ်ပြီး ဘုရားကျောင်း၊ သံဃာအသိုင်းအဝိုင်းနှင့် တရားကို စောင့်ရှောက်သည်။",
    "僧団の園を守る護法": "သံဃာ့ဥယျာဉ်၏ အစောင့်",
    "伽藍菩薩": "ကျောင်းတော် အစောင့် ချေလန်",
    "「伽藍」は梵語 saṃghārāma に由来し、僧団が暮らし修行する園を意味します。伽藍菩薩は寺院を守る護法の総称です。": "“ချေလန်” သည် သံဃာများ နေထိုင်ကျင့်ကြံရာ ဥယျာဉ်ဟု ဆိုလိုသော သက္ကတစကား သံဃာရာမမှ ဆင်းသက်လာသည်။ ချေလန်သည် ဘုရားကျောင်းကို စောင့်ရှောက်သော အစောင့်များ၏ စုပေါင်းအမည် ဖြစ်သည်။",
    "伽藍菩薩は寺院と僧団を守り、漢伝仏教では関羽もこの護法として祀られます。": "ချေလန်သည် ဘုရားကျောင်းနှင့် သံဃာအသိုင်းအဝိုင်းကို စောင့်ရှောက်သည်။ တရုတ် ဗုဒ္ဓဘာသာတွင် ကွမ်ယူကိုလည်း ဤအစောင့်အခန်းကဏ္ဍဖြင့် ပူဇော်ထားသည်။",
    "十二大願で身心を癒やす仏": "ကြီးမြတ်သော သစ္စာပြုချက် ဆယ့်နှစ်ခုဖြင့် ကိုယ်စိတ်ကို ကုသသော ဗုဒ္ဓ",
    "薬師瑠璃光如来": "ဆေးဗုဒ္ဓ (ဘေသဇ္ဇဂုရု)",
    "薬師如来は東方浄瑠璃世界の教主で、大医王仏、十二願王とも呼ばれます。": "ဆေးဗုဒ္ဓသည် အရှေ့ဘက် ကျောက်စိမ်းအလင်း သန့်ရှင်းသောမြေ၏ အရှင်ဖြစ်ပြီး ဆေးဆရာတို့၏ မင်းကြီး၊ သစ္စာပြုချက် ဆယ့်နှစ်ခု၏ မင်းဟုလည်း ခေါ်သည်။",
    "薬師如来は十二の大願で人々の病苦に寄り添い、身心の癒やしと澄んだ智慧を表します。": "သစ္စာပြုချက် ဆယ့်နှစ်ခုဖြင့် ဆေးဗုဒ္ဓသည် လူ့ရောဂါနှင့် နာကျင်မှုအနီးသို့ ချဉ်းကပ်ကာ ကိုယ်စိတ် ကုသမှုနှင့် ကြည်လင်တောက်ပသော ပညာကို ကိုယ်စားပြုသည်။",
    "陽光の前を進む護法": "နေရောင်ရှေ့တွင် လျှောက်လှမ်းသော အစောင့်",
    "摩利支天菩薩": "အလင်းဘောဓိသတ္တု မာရီချီ",
    "摩利支天、梵名 Mārīcī は、光線や陽炎を意味する密教の光明守護尊です。": "သက္ကတဘာသာဖြင့် မာရီချီသည် အလင်းရောင်ခြည်၊ တောက်ပသော အပူဟု ဆိုလိုပြီး တောက်ပမှုကို စောင့်ရှောက်သော လျှို့ဝှက်နတ် ဖြစ်သည်။",
    "摩利支天は陽光に結びつく守護尊で、旅の安全、危難からの保護、障害の克服を願います。": "မာရီချီသည် နေရောင်နှင့် ဆက်နွှယ်သော အစောင့်ဖြစ်သည်။ လူတို့က ခရီးဘေးကင်းရန်၊ အန္တရာယ်မှ ကာကွယ်ရန်နှင့် အတားအဆီးများကို ကျော်လွှားရန် ဆုတောင်းကြသည်။",
    "道教諸神": "တာအိုဘာသာ နတ်များ",
    "天公廟": "ထျန်းကုန်း (ကောင်းကင်အရှင်) ဘုရားကျောင်း",
    "天公廟の主神": "ထျန်းကုန်း ဘုရားကျောင်း၏ အဓိကနတ်",
    "玉皇大帝": "ကျောက်စိမ်းဧကရာဇ် (ယွီဟွမ်)",
    "玉皇上帝とも呼ばれ、台湾では「天公」と尊称される、天界と天地の秩序を統べる最高神です。": "အထက်ကျောက်စိမ်း ဧကရာဇ်ဟုလည်း ခေါ်ပြီး ထိုင်ဝမ်တွင် ကောင်းကင်အရှင် ထျန်းကုန်းဟု လေးစားစွာ ခေါ်ကြသည်။ ကောင်းကင်လောကနှင့် ကောင်းကင်မြေကြီး၏ စည်းမျဉ်းကို အုပ်စိုးသော အမြင့်ဆုံးနတ် ဖြစ်သည်။",
    "2019年4月、東京媽祖廟代表が台南開基玉皇宮の玉帝前で五つの聖筊を得て、玉皇大帝、玉皇四殿下、玉皇三公主、南斗星君、北斗星君の五尊を東京へ分霊する許しを受けました。感染症流行で迎駕と建殿は遅れましたが、2022年に祖廟から台湾ヒノキの扁額「玉皇光澤」を受け、その後、凌霄宝殿への奉迎と安座が行われました。同宮初の五尊の海外分霊です。": "၂၀၁၉ ခုနှစ် ဧပြီလတွင် တိုကျို မာဇူဘုရားကျောင်း ကိုယ်စားလှယ်တစ်ဦးသည် ထိုင်နန် ကိုင်ကျီ ယွီဟွမ်ဘုရားကျောင်းရှိ ကျောက်စိမ်းဧကရာဇ်ရှေ့တွင် လခြမ်းပုံ သစ်သားတုံး နှစ်ခုကို ပစ်ချ၍ အဖြေတောင်းသော ရိုးရာနည်းဖြင့် ခွင့်ပြုချက် ရရှိခဲ့သည်။ ထို့နောက် နတ်ငါးပါး — ကျောက်စိမ်းဧကရာဇ်၊ စတုတ္ထမင်းသား၊ တတိယမင်းသမီး၊ တောင်ကြယ်စုအရှင်နှင့် မြောက်ကြယ်စုအရှင် — ၏ ရုပ်ပွားတော်အသစ်များကို တိုကျိုသို့ ပင့်ဆောင်ခွင့် ရခဲ့သည်။ ကပ်ရောဂါကြောင့် ကြိုဆိုမှုနှင့် ခန်းမဆောက်လုပ်မှု နောက်ကျခဲ့သော်လည်း ၂၀၂၂ ခုနှစ်တွင် မူရင်းဘုရားကျောင်းမှ “ကျောက်စိမ်းဧကရာဇ်၏ တောက်ပသော ကျေးဇူး” ဟု ရေးထိုးထားသော ထိုင်ဝမ် ဆိုက်ပရက်စ်သစ်သား ဆိုင်းဘုတ်ကို လက်ခံရရှိပြီး နတ်များကို လင်ရှောင် ခန်းမတွင် ပင့်ဆောင်ပူဇော်ခဲ့သည်။ ဤနတ်ငါးပါးသည် ထိုဘုရားကျောင်းမှ ပြည်ပသို့ ပထမဆုံး ပင့်ဆောင်ခွင့်ပြုသော ရုပ်ပွားတော်များ ဖြစ်သည်။",
    "善悪を巡察し、邪を退け民を守る": "ကောင်းဆိုးကို ကင်းလှည့်ကြည့်ရှု၊ မကောင်းသူကို မောင်းထုတ်၊ လူထုကို စောင့်ရှောက်",
    "玉皇四殿下": "ကျောက်စိမ်းဧကရာဇ်၏ စတုတ္ထမင်းသား",
    "玉皇四太子とも呼ばれ、台南開基玉皇宮の地域伝承では巡察と護民を担う重要な神です。": "စတုတ္ထ အိမ်ရှေ့မင်းသားဟုလည်း ခေါ်ပြီး ထိုင်နန် ကိုင်ကျီ ယွီဟွမ်ဘုရားကျောင်း၏ ဒေသအစဉ်အလာတွင် နယ်မြေကို ကင်းလှည့်ကာ လူထုကို ကာကွယ်ရန် တာဝန်ရှိသော အရေးကြီးနတ် ဖြစ်သည်။",
    "同宮沿革では、1624年頃、福建泉州からの移民が玉皇上帝と玉皇三公主の香火、玉皇四太子の木像を台湾へ携えました。1670年に台南で正式に建廟した時は「玉皇太子宮」と称し、四太子が信仰の中心でした。1800年の修廟後に開基玉皇宮へ改称し、「玉皇四殿下」と尊称されます。2019年、他の四尊とともに東京への分霊が認められました。これは地域宮廟の伝承で、道教全体に共通する系譜ではありません。": "ဘုရားကျောင်း သမိုင်းအရ ၁၆၂၄ ခုနှစ်ခန့်တွင် ဖူကျန့် ချွမ်ကျိုးမှ ရွှေ့ပြောင်းလာသူများက ကျောက်စိမ်းဧကရာဇ်နှင့် တတိယမင်းသမီး၏ အမွှေးတိုင်မီးအစဉ်အလာနှင့်အတူ စတုတ္ထ အိမ်ရှေ့မင်းသား၏ သစ်သားရုပ်ပွားတော်ကို ထိုင်ဝမ်သို့ ယူဆောင်လာခဲ့ကြသည်။ ၁၆၇၀ ခုနှစ်တွင် ထိုင်နန်၌ ဘုရားကျောင်းကို တရားဝင် တည်ထောင်သောအခါ ကျောက်စိမ်း အိမ်ရှေ့မင်းသား ဘုရားကျောင်းဟု ခေါ်ပြီး စတုတ္ထမင်းသားကို ကိုးကွယ်မှု၏ ဗဟိုတွင် ထားခဲ့သည်။ ၁၈၀၀ ခုနှစ် ပြင်ဆင်မှုများအပြီးတွင် ကိုင်ကျီ ယွီဟွမ်ဘုရားကျောင်းဟု အမည်ပြောင်းကာ သူ့ကို ကျောက်စိမ်းဧကရာဇ်၏ စတုတ္ထမင်းသားအဖြစ် ဂုဏ်ပြုခဲ့သည်။ ၂၀၁၉ ခုနှစ်တွင် အခြားနတ်လေးပါးနှင့်အတူ သူ၏ ရုပ်ပွားတော်အသစ်ကို တိုကျိုသို့ ပင့်ဆောင်ခွင့် ပြုခဲ့သည်။ ဤသည်မှာ ဒေသဘုရားကျောင်းတစ်ခု၏ အစဉ်အလာဖြစ်ပြီး တာအိုဘာသာတစ်ခုလုံး မျှဝေထားသော မူလအစ မဟုတ်ပါ။",
    "天女信仰・衆生の守護": "သတ္တဝါအားလုံးကို စောင့်ရှောက်သော ကောင်းကင်အမျိုးသမီးအပေါ် ယုံကြည်မှု",
    "玉皇三公主": "ကျောက်စိမ်းဧကရာဇ်၏ တတိယမင်းသမီး",
    "三公主娘、玉皇天女とも尊称され、開基玉皇宮で重要な陪祀神として祀られます。": "ကျောက်စိမ်းဧကရာဇ်၏ တတိယမင်းသမီးနှင့် ကောင်းကင်အမျိုးသမီးအဖြစ်လည်း ဂုဏ်ပြုခံရပြီး ကိုင်ကျီ ယွီဟွမ်ဘုရားကျောင်းတွင် အရေးကြီး အဖော်နတ်အဖြစ် ပူဇော်ထားသည်။",
    "同宮の地域沿革では、三公主の香火は玉皇上帝の香火と玉皇四太子像とともに、17世紀初頭に泉州移民によって台南へ迎えられました。1800年の修廟後に像が造られ、同宮の系譜となりました。台湾各地では異なる霊験譚や神格が発展しており、混同はできません。東京の三公主は台南開基玉皇宮の香脈を受け、2019年に五尊の一柱として分霊を認められました。": "ဘုရားကျောင်း၏ ဒေသသမိုင်းအရ တတိယမင်းသမီး၏ အမွှေးတိုင်မီးအစဉ်အလာကို ဆယ့်ခုနစ်ရာစု အစောပိုင်းတွင် ချွမ်ကျိုးမှ ရွှေ့ပြောင်းလာသူများက ကျောက်စိမ်းဧကရာဇ်၏ အစဉ်အလာနှင့် စတုတ္ထ အိမ်ရှေ့မင်းသား၏ ရုပ်ပွားတော်နှင့်အတူ ထိုင်နန်သို့ ယူဆောင်လာခဲ့ကြသည်။ ၁၈၀၀ ခုနှစ် ပြင်ဆင်မှုများအပြီးတွင် သူမ၏ ရုပ်ပွားတော်ကို ထုလုပ်ကာ ဘုရားကျောင်း၏ အစဉ်အလာတစ်စိတ်တစ်ပိုင်း ဖြစ်လာခဲ့သည်။ ထိုင်ဝမ်တစ်ဝှမ်းတွင် သူမ၏ တန်ခိုးပြမှုများနှင့် နတ်အထောက်အထား အမျိုးမျိုး ဖြစ်ပေါ်လာခဲ့ပြီး တစ်ခုနှင့်တစ်ခု မရောထွေးသင့်ပါ။ တိုကျိုရှိ တတိယမင်းသမီးသည် ထိုင်နန် ကိုင်ကျီ ယွီဟွမ်ဘုရားကျောင်း၏ အစဉ်အလာကို ဆောင်ထားပြီး ၂၀၁၉ ခုနှစ်တွင် နတ်ငါးပါးအနက် တစ်ပါးအဖြစ် ပင့်ဆောင်ခွင့် ရခဲ့သည်။",
    "南斗注生・福寿延長": "တောင်ကြယ်စုက မွေးဖွားမှုကို မှတ်တမ်းတင်သည်၊ ကောင်းချီးနှင့် အသက်ရှည်ခြင်း",
    "南斗星君": "တောင်ကြယ်စု၏ အရှင်",
    "北斗星君と対をなし、道教の星辰信仰で生命を司るとされる重要な神です。": "မြောက်ကြယ်စု၏ အရှင်နှင့် အတွဲဖြစ်ပြီး တာအို ကြယ်ကိုးကွယ်မှုတွင် အရေးကြီးနတ်ဖြစ်ကာ အသက်ကိုပင် အုပ်စိုးသည်ဟု ဆိုကြသည်။",
    "南斗は六星からなり、道教儀礼では生命力、福禄、寿命と結びつきます。「南斗は生を記し、北斗は死を記す」という伝承は、両者が人の命籍を司ることを表します。天体観察にとどまらず、生命と善行を省みる宗教的象徴です。東京の南斗星君は玉皇大帝らとともに台南開基玉皇宮から分霊されました。": "တောင်ကြယ်စုတွင် ကြယ်ခြောက်လုံး ပါဝင်ပြီး တာအို ရိုးရာပူဇော်မှုတွင် အသက်ခွန်အား၊ ကံကောင်းမှုနှင့် အသက်ရှည်ခြင်းနှင့် ဆက်နွှယ်နေသည်။ “တောင်ကြယ်စုက မွေးဖွားမှုကို မှတ်တမ်း၊ မြောက်ကြယ်စုက သေဆုံးမှုကို မှတ်တမ်း” ဟူသော ဆိုရိုးက နှစ်ပါးပေါင်း၍ လူ့အသက်စာရင်းကို အုပ်စိုးကြောင်း ဖော်ပြသည်။ ကောင်းကင်ကို ကြည့်ရှုခြင်းသာ မဟုတ်ဘဲ အသက်နှင့် ကောင်းမှုကို ပြန်လည်ဆင်ခြင်ရန် သတိပေးသော ဘာသာရေး သင်္ကေတလည်း ဖြစ်သည်။ တိုကျိုရှိ တောင်ကြယ်စုအရှင်၏ ရုပ်ပွားတော်အသစ်ကို ကျောက်စိမ်းဧကရာဇ်တို့နှင့်အတူ ထိုင်နန် ကိုင်ကျီ ယွီဟွမ်ဘုရားကျောင်းမှ ပင့်ဆောင်လာခြင်း ဖြစ်သည်။",
    "災厄除け・命の守護": "ဘေးကို ပယ်ဖျက်၊ အသက်ကို စောင့်ရှောက်",
    "北斗星君": "မြောက်ကြယ်စု၏ အရှင်",
    "北斗七星を神格の基礎とし、道教では命籍、災厄、延命祈願と深く結びつく神です。": "ကြယ်ခုနစ်လုံးပါသော မြောက်ကြယ်စုကို နတ်တန်ခိုး၏ အခြေခံအဖြစ် ထားပြီး တာအိုဘာသာတွင် အသက်စာရင်း၊ ဘေးအန္တရာယ်နှင့် အသက်ရှည်ရန် ဆုတောင်းခြင်းတို့နှင့် နက်ရှိုင်းစွာ ဆက်နွှယ်နေသည်။",
    "古代には北斗で方角と季節を知り、道教では七星を生命秩序を守る聖なる力と捉えました。「北斗は死を記し、南斗は生を記す」と対で語られますが、礼斗は単なる不死の祈願ではありません。星を礼拝し、経を誦し、善行を重ねて消災と延生を願います。東京の北斗星君も2019年に台南開基玉皇宮から分霊を認められた五尊の一柱です。": "ရှေးခေတ်တွင် မြောက်ကြယ်စုဖြင့် အရပ်နှင့် ရာသီကို သိရှိခဲ့ကြပြီး တာအိုဘာသာတွင် ကြယ်ခုနစ်လုံးသည် အသက်စည်းမျဉ်းကို စောင့်ရှောက်သော သန့်ရှင်းသည့် ခွန်အား ဖြစ်လာခဲ့သည်။ “မြောက်ကြယ်စုက သေဆုံးမှုကို မှတ်တမ်း၊ တောင်ကြယ်စုက မွေးဖွားမှုကို မှတ်တမ်း” ဟူသော ဆိုရိုးနှင့် အတွဲဖော်ပြကြသော်လည်း ကြယ်ကို ပူဇော်ခြင်းသည် မသေနိုင်ရန် ဆုတောင်းခြင်းသာ မဟုတ်ပါ။ ကြယ်များကို ပူဇော်၊ ကျမ်းစာရွတ်ဖတ်၊ ကောင်းမှုများ စုဆောင်းကာ ဘေးပျောက်ပြီး အသက်ရှည်ရန် ဆုတောင်းခြင်း ဖြစ်သည်။ တိုကျိုရှိ မြောက်ကြယ်စုအရှင်သည်လည်း ၂၀၁၉ ခုနှစ်တွင် ထိုင်နန် ကိုင်ကျီ ယွီဟွမ်ဘုရားကျောင်းမှ ရုပ်ပွားတော်အသစ် ပင့်ဆောင်ခွင့်ရသော နတ်ငါးပါးအနက် တစ်ပါး ဖြစ်သည်။",
    "別館・済公道場": "အဆောက်အအုံခွဲ · ကျီကုန်းကျောင်း",
    "別棟": "အဆောက်အအုံခွဲ",
    "濟公道場 · 東京濟佛慈悲道場主神": "ကျိကုန်း ခန်းမ · တိုကျို ကျိကုန်း ကရုဏာခန်းမ၏ အဓိကနတ်",
    "濟公活佛": "အသက်ရှင်သော ဗုဒ္ဓ ကျိကုန်း",
    "東京慈府慈悲寺は本堂の隣に位置し、活仏・慈公を祀っています。本堂2階にある慈公神社とは別のガイドツアー会場となります。": "တိုကျို ကျိကုန်း ကရုဏာခန်းမသည် အဓိကခန်းမဘေးတွင် တည်ရှိပြီး အသက်ရှင်သော ဗုဒ္ဓ ကျိကုန်းကို ပူဇော်ထားသည်။ အဓိကခန်းမ ဒုတိယထပ်ရှိ ကျိကုန်း နတ်စင်နှင့် သီးခြား ကိုးကွယ်ရာနေရာ ဖြစ်သည်။",
    "済公の伝説は、南宋時代の僧侶道基に由来する。道基は、ぼろぼろの帽子、壊れた扇子、型破りな宗教的慣習といったイメージで知られているが、物語の中ではしばしば困窮者を助け、悪を罰し、善を広めることから、「生きた仏、済公」という称号を得ている。公記録によると、東京道場は2023年頃に設立され、新北市淡水市の興天武聖寺の分寺であり、済公の金色の像と日本式の祠が安置されている。歓迎、開眼、および奉納の正確な日付は、両寺院からの確認待ちである。": "ကျိကုန်း ဒဏ္ဍာရီသည် တောင်ပိုင်း စုန်မင်းဆက်ခေတ် ရဟန်း တောက်ကျီမှ ဆင်းသက်လာသည်။ စုတ်ပြဲနေသော ဦးထုပ်၊ ကျိုးနေသော ယပ်တောင်နှင့် ပုံမှန်မဟုတ်သော အပြုအမူများကြောင့် လူသိများသော်လည်း ပုံပြင်များတွင် ဆင်းရဲသူတို့ကို ကူညီ၊ မကောင်းသူကို ဒဏ်ပေး၊ ကောင်းမှုကို ဖြန့်ဝေလေ့ရှိသောကြောင့် “အသက်ရှင်သော ဗုဒ္ဓ ကျိကုန်း” ဟူသော ဘွဲ့ကို ရရှိခဲ့သည်။ အများပြည်သူ မှတ်တမ်းများအရ တိုကျိုခန်းမကို ၂၀၂၃ ခုနှစ်ခန့်တွင် စင်ပေး တန်ရွှေရှိ ရှင်းထျန်း ဝူရှန့် ဘုရားကျောင်း၏ ခွဲအဖြစ် တည်ထောင်ခဲ့ပြီး ကျိကုန်း၏ ရွှေရုပ်ပွားတော်နှင့် ဂျပန်ပုံစံ နတ်စင်ကို ထားရှိသည်။ ကြိုဆိုမှု၊ မျက်စိဖွင့်ပွဲနှင့် ပူဇော်တင်မြှောက်မှု၏ အတိအကျ ရက်စွဲများမှာ ဘုရားကျောင်း နှစ်ကျောင်းလုံး၏ အတည်ပြုချက်ကို စောင့်ဆိုင်းနေဆဲ ဖြစ်သည်။",
    "濟公道場 · 濟公道場陪祀神": "ကျိကုန်း ခန်းမ · ကျိကုန်း ခန်းမ၏ အဖော်နတ်",
    "東京にある済公慈悲寺では、玉皇大帝の四皇子が生き仏である済公の傍らに祀られており、天帝信仰と済公寺を結びつけている。": "တိုကျို ကျိကုန်း ကရုဏာခန်းမတွင် ကျောက်စိမ်းဧကရာဇ်၏ စတုတ္ထမင်းသားကို အသက်ရှင်သော ဗုဒ္ဓ ကျိကုန်းဘေးတွင် ပူဇော်ထားပြီး ကောင်းကင်အရှင်အပေါ် ယုံကြည်မှုနှင့် ကျိကုန်း ခန်းမကို ဆက်သွယ်ပေးထားသည်။",
    "台南の開地玉皇寺の伝統では、第四皇子は巡回、民の保護、善行の奨励と結びついており、東京の天宮にも彼の霊の分派が祀られています。済公道寺は第四皇子がここにも祀られていることを公に認めていますが、この像が開地玉皇寺から直接運ばれてきたのか、淡水星天武聖寺を経由してきたのか、あるいは他の手続きを経てきたのかは、既存の情報では明確に示されていないため、独断で判断するのは適切ではありません。": "ထိုင်နန် ကိုင်ကျီ ယွီဟွမ်ဘုရားကျောင်း၏ အစဉ်အလာတွင် စတုတ္ထမင်းသားသည် နယ်မြေကင်းလှည့်ခြင်း၊ လူထုကို ကာကွယ်ခြင်းနှင့် ကောင်းမှုကို အားပေးခြင်းတို့နှင့် ဆက်နွှယ်နေပြီး သူ၏ ရုပ်ပွားတော်အသစ်ကိုလည်း တိုကျိုရှိ ထျန်းကုန်း ဘုရားကျောင်းတွင် ပူဇော်ထားသည်။ ကျိကုန်း ခန်းမက စတုတ္ထမင်းသားကို ဤနေရာတွင်လည်း ပူဇော်ထားကြောင်း အများသိအောင် အသိအမှတ်ပြုထားသော်လည်း ဤရုပ်ပွားတော်ကို ကိုင်ကျီ ယွီဟွမ်ဘုရားကျောင်းမှ တိုက်ရိုက် ယူဆောင်လာသလား၊ တန်ရွှေရှိ ရှင်းထျန်း ဝူရှန့် ဘုရားကျောင်းမှတစ်ဆင့် ယူဆောင်လာသလား၊ သို့မဟုတ် အခြားလုပ်ထုံးလုပ်နည်းဖြင့် ယူဆောင်လာသလား ဆိုသည်ကို ရှိပြီးသား အချက်အလက်များက ရှင်းလင်းစွာ မပြသောကြောင့် အတိအကျ ကောက်ချက်မချသင့်ပါ။",
    "天上聖母・媽祖": "ကောင်းကင်မိဖုရား ထျန်းဟို — မာဇူနတ်မင်း",
    "媽祖は慈公寺において副神として祀られており、同寺と東京媽祖寺の信仰の中核を結びつける役割を果たしていた。": "မာဇူနတ်မင်းကို ကျိကုန်း ခန်းမတွင် အဖော်နတ်အဖြစ် ပူဇော်ထားပြီး တိုကျို မာဇူဘုရားကျောင်း၏ ယုံကြည်မှု ဗဟိုချက်နှင့် ဆက်သွယ်ပေးထားသည်။",
    "媽祖の伝説は、福建省梅州市の林茂娘に由来する。媽祖は、海で遭難した人々を救い、航海を守り、あらゆる生き物の祈りを聞き届けることで知られている。彼女への信仰は、移民や海上貿易を通じて台湾、日本、そして世界の他の地域へと広まった。東京媽祖廟の建立も、住職が媽祖から夢のお告げを受け、日本に寺院を建立することを誓ったという伝承に基づいている。済公寺には確かに媽祖が祀られているが、この媽祖の霊の特定の系統の具体的な起源は公には明確に記録されていないため、寺院自身による公式な説明が必要である。": "မာဇူနတ်မင်း ဒဏ္ဍာရီသည် ဖူကျန့် မေကျိုးမှ လင်မိုနျန်းမှ ဆင်းသက်လာသည်။ မာဇူနတ်မင်းသည် ပင်လယ်တွင် ဘေးဒုက္ခရောက်သူတို့ကို ကယ်တင်၊ ခရီးသွားလာမှုကို စောင့်ရှောက်၊ သတ္တဝါအားလုံး၏ ဆုတောင်းကို နားထောင်ပေးခြင်းကြောင့် လူသိများသည်။ သူမအပေါ် ယုံကြည်မှုသည် ရွှေ့ပြောင်းနေထိုင်မှုနှင့် ပင်လယ်ကုန်သွယ်မှုမှတစ်ဆင့် ထိုင်ဝမ်၊ ဂျပန်နှင့် ကမ္ဘာ့အခြားဒေသများသို့ ပျံ့နှံ့သွားခဲ့သည်။ တိုကျို မာဇူဘုရားကျောင်း တည်ထောင်မှုသည်လည်း ဘုရားကျောင်းအကြီးအကဲက မာဇူနတ်မင်းထံမှ အိပ်မက်ဖြင့် အမိန့်တော်ရရှိပြီး ဂျပန်တွင် ဘုရားကျောင်း ဆောက်လုပ်မည်ဟု သစ္စာပြုခဲ့သည်ဟူသော အစဉ်အလာအပေါ် အခြေခံထားသည်။ ကျိကုန်း ခန်းမတွင် မာဇူနတ်မင်းကို အမှန်ပင် ပူဇော်ထားသော်လည်း ဤရုပ်ပွားတော်၏ သီးခြား မူလအစကို အများပြည်သူ မှတ်တမ်းများတွင် ရှင်းလင်းစွာ မဖော်ပြထားသောကြောင့် ဘုရားကျောင်းကိုယ်တိုင်၏ တရားဝင် ရှင်းလင်းချက် လိုအပ်သည်။",
    "媽祖（まそ）様は、台湾及び中国沿海部を中心": "မာဇူနတ်မင်းသည် အဓိကအားဖြင့် ထိုင်ဝမ်နှင့် တရုတ်ကမ်းရိုးတန်းဒေသများတွင် ကိုးကွယ်ခံရသော နတ်သမီး ဖြစ်ပြီး",
    "に 信仰を集める女神です。世界中に2000箇所以上も ある媽祖廟（媽祖様をおまつりするお寺）では、 総信徒数2億人以上を擁しています。": "ထိုဒေသများတွင် သူမအပေါ် ယုံကြည်မှု နက်ရှိုင်းသည်။ ကမ္ဘာတစ်ဝှမ်းရှိ မာဇူနတ်မင်းကို ပူဇော်ထားသော ဘုရားကျောင်း ၂,၀၀၀ ကျော်တွင် ကိုးကွယ်သူ သန်း ၂၀၀ ကျော် ရှိသည်။",
    "だけでも大丈夫。": "ဆိုလျှင်လည်း လုံးဝ အဆင်ပြေပါသည်။",
    "月下老人への結婚祈願の流れ": "အိမ်ထောင်ရေးအတွက် လအောက်က အဘိုးကြီး ယွဲ့လောင်ထံ ဆုတောင်းသော ရိုးရာပူဇော်နည်း",
    "カウンターで受付をし、事務員から金紙・線香・鉛銭と紅線・喜糖を受け取って、二階関帝殿のお供え机の上に置きます。": "ကောင်တာတွင် စာရင်းသွင်းပြီး ဝန်ထမ်းထံမှ ရွှေစက္ကူ (ပူဇော်၍ မီးရှို့သော စက္ကူ)၊ အမွှေးတိုင်၊ ခဲဒင်္ဂါး၊ အနီရောင်ကြိုးနှင့် မင်္ဂလာသကြားလုံးများကို လက်ခံကာ ဒုတိယထပ် ကွမ်တီ ခန်းမရှိ ပူဇော်စားပွဲပေါ်တွင် တင်ထားပါ။",
    "線香3本に火をつけ、一階の天公炉で玉皇大帝に参拝します。住所・氏名・生年月日を告げてください（線香は持ったまま、あげないでください）。": "အမွှေးတိုင် သုံးချောင်းကို မီးညှိပြီး ပထမထပ် ထျန်းကုန်း အမွှေးတိုင်အိုးတွင် ကျောက်စိမ်းဧကရာဇ်ထံ ဆုတောင်းပါ။ လိပ်စာ၊ အမည်နှင့် မွေးသက္ကရာဇ်ကို ပြောပြပါ (အမွှေးတိုင်ကို ကိုင်ထားပါ၊ မချပါနှင့်)။",
    "二階関帝殿で月下老人に参拝します。住所・氏名・生年月日を告げ、婚姻を祈ったら、線香3本をあげます。": "ဒုတိယထပ် ကွမ်တီ ခန်းမတွင် လအောက်က အဘိုးကြီး ယွဲ့လောင်ထံ ဆုတောင်းပါ။ လိပ်စာ၊ အမည်နှင့် မွေးသက္ကရာဇ်ကို ပြောပြ၊ အိမ်ထောင်ရေးအတွက် ဆုတောင်းပြီးနောက် အမွှေးတိုင် သုံးချောင်းကို ပူဇော်တင်ပါ။",
    "事務員の指示に従い、擲筊（聖杯投げ）を行います。速やかに婚姻に至るための具体的な方法を、月下老人に尋ねます。": "ဝန်ထမ်း၏ လမ်းညွှန်မှုအတိုင်း လခြမ်းပုံ သစ်သားတုံး နှစ်ခုကို ပစ်ချ၍ အဖြေတောင်းပြီး အမြန်ဆုံး အိမ်ထောင်ကျနိုင်မည့် လက်တွေ့ကျသော လမ်းကြောင်းကို ယွဲ့လောင်ထံ မေးမြန်းပါ။",
    "鉛銭と紅線を炉の上で時計回りに3度回した後、お財布やポーチなど、普段身につけているものの中に入れます。": "ခဲဒင်္ဂါးနှင့် အနီရောင်ကြိုးကို အမွှေးတိုင်အိုးအပေါ်တွင် နာရီလက်တံအတိုင်း သုံးကြိမ် လှည့်ပြီးနောက် ပိုက်ဆံအိတ်၊ အိတ်ငယ် သို့မဟုတ် နေ့တိုင်း သယ်ဆောင်သော ပစ္စည်းတစ်ခုခုထဲတွင် ထည့်ထားပါ။",
    "金紙を月下老人に向けて3度礼拝した後、事務員の指示に従って燃やします。": "ရွှေစက္ကူကို ကိုင်ဆောင်ပြီး ယွဲ့လောင်ဘက်သို့ သုံးကြိမ် ဦးညွတ်ပြီးနောက် ဝန်ထမ်း ညွှန်ကြားသည့်အတိုင်း မီးရှို့ပါ။",
    "事務員からティーバッグを受け取り、お供え済みの喜糖をお茶請けにいただきます。健康と婚姻について、神仏の加護を祈ります。": "ဝန်ထမ်းထံမှ လက်ဖက်ရည်အိတ်ကို လက်ခံပြီး ပူဇော်ပြီးသော မင်္ဂလာသကြားလုံးများကို လက်ဖက်ရည်နှင့် အတူ သုံးဆောင်ကာ ကျန်းမာရေးနှင့် အိမ်ထောင်ရေးအတွက် နတ်များ၏ စောင့်ရှောက်မှုကို ဆုတောင်းပါ။",
    "婚姻が成就したら、花束と5種類の果物、喜糖か喜餅を一箱持参して、月下老人にお礼参りをしましょう。": "အိမ်ထောင်ရေး ပြည့်စုံသွားသောအခါ ပန်းစည်း၊ သစ်သီး ငါးမျိုး၊ မင်္ဂလာသကြားလုံး သို့မဟုတ် မင်္ဂလာမုန့် တစ်သေတ္တာကို ယူဆောင်လာပြီး ယွဲ့လောင်ထံ ကျေးဇူးတင် ပြန်လည်လာရောက် ပူဇော်ပါ။"
  };
  document.querySelectorAll('.footer-year').forEach(function (el) { el.textContent = new Date().getFullYear(); });
  function apply(lang) {
    var cardBText = document.querySelector('.card-b .card-center-text');
    if (cardBText) {
      if (!cardBText.dataset.jaHtml) cardBText.dataset.jaHtml = cardBText.innerHTML;
      cardBText.innerHTML = lang === 'zh-TW' ? ZH_CARD_B_TEXT : cardBText.dataset.jaHtml;
    }
    /* The logo title stays in kanji in every language;
       only the opened menu's group heading translates. */
    document.querySelectorAll('.menu-group-name, .nav-temple-name, .footer-temple-name, .temple-name')
      .forEach(function (el) {
        el.textContent = lang === 'en' ? 'Tokyo Mazu Temple' : (lang === 'ko' ? '도쿄 마조묘' : (lang === 'my' ? 'တိုကျို မာဇူကျောင်း' : '東京媽祖廟'));
      });
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    var node;
    while ((node = walker.nextNode())) {
      if (!originals.has(node)) originals.set(node, node.nodeValue);
      var orig = originals.get(node);
      var key = orig.trim();
      var dict = lang === 'zh-TW' ? ZH : (lang === 'en' ? EN : (lang === 'ko' ? KO : (lang === 'my' ? MY : null)));
      if (dict && key in dict) {
        node.nodeValue = orig.replace(key, dict[key]);
      } else {
        node.nodeValue = orig;
      }
    }
  }

  Object.assign(ZH, {
    "月下老人への結婚祈願の流れ": "向月下老人求姻緣的流程",
    "カウンターで受付をし、事務員から金紙・線香・鉛銭と紅線・喜糖を受け取って、二階関帝殿のお供え机の上に置きます。": "先在櫃檯登記，向工作人員領取金紙、線香、鉛錢與紅線、喜糖，放在二樓關帝殿的供桌上。",
    "線香3本に火をつけ、一階の天公炉で玉皇大帝に参拝します。住所・氏名・生年月日を告げてください（線香は持ったまま、あげないでください）。": "點燃三炷香，在一樓天公爐前參拜玉皇大帝，稟報自己的住址、姓名與出生年月日（香先拿在手上，不要插）。",
    "二階関帝殿で月下老人に参拝します。住所・氏名・生年月日を告げ、婚姻を祈ったら、線香3本をあげます。": "到二樓關帝殿參拜月下老人，稟報住址、姓名與出生年月日，祈求姻緣後，將三炷香插上。",
    "事務員の指示に従い、擲筊（聖杯投げ）を行います。速やかに婚姻に至るための具体的な方法を、月下老人に尋ねます。": "依工作人員指示擲筊，向月下老人請示如何早日成就姻緣的具體方法。",
    "鉛銭と紅線を炉の上で時計回りに3度回した後、お財布やポーチなど、普段身につけているものの中に入れます。": "將鉛錢與紅線在香爐上方順時針繞三圈，之後放入錢包或隨身小包等平日帶在身邊的物品中。",
    "金紙を月下老人に向けて3度礼拝した後、事務員の指示に従って燃やします。": "手持金紙向月下老人禮拜三次，再依工作人員指示焚化。",
    "事務員からティーバッグを受け取り、お供え済みの喜糖をお茶請けにいただきます。健康と婚姻について、神仏の加護を祈ります。": "向工作人員領取茶包，配著供過的喜糖一起享用，祈求神佛保佑健康與姻緣。",
    "婚姻が成就したら、花束と5種類の果物、喜糖か喜餅を一箱持参して、月下老人にお礼参りをしましょう。": "姻緣成就後，記得帶花束、五種水果，以及一盒喜糖或喜餅，回來向月下老人答謝還願。"
  });
  /* English edition (2026-12-16): same design as the
     Japanese edition; established English terms for
     Mazu culture (Mazu, Guanyin, Yue Lao, Tudigong,
     Guangming Lamp, jiaobei...). */
  var EN = {
    "東京媽祖廟について": "About Tokyo Mazu Temple",
    "神様たち": "The Deities",
    "よくある質問": "Frequently Asked Questions",
    "アクセス": "Access",
    "お参り": "Worship",
    "境内案内": "Temple Grounds",
    "参拝手順": "How to Pray",
    "ご祈願": "Prayers & Blessings",
    "縁結び": "Love & Matchmaking",
    "光明灯": "Guangming Lamp",
    "年間行事": "Annual Festivals",
    "線香の香りが": "The fragrance of incense",
    "神様と人の距離を": "gently draws the gods",
    "そっと近づけてくれる": "and humankind closer together",
    "仏様も、道教の神様も": "Buddhas, the gods of Daoism,",
    "海の守り神の媽祖様も": "and Mazu, guardian of the sea",
    "さまざまな神様が集う": "a gathering place of many deities,",
    "台湾式の祈りの場所": "a place of prayer in the Taiwanese tradition",
    "代表としての媽祖様は、": "Mazu, chief among them,",
    "遠い昔、福建から来ました。": "came long ago from Fujian.",
    "海を渡る人々が、": "Those who crossed the sea",
    "故郷の神様をそっと胸に抱いて。": "carried their homeland god in their hearts.",
    "台湾の人にとって、": "For the people of Taiwan,",
    "神様は遠い存在ではありません。": "the gods are never far away.",
    "家族の健康、仕事、恋、受験。": "Family health, work, love, examinations",
    "願いごとの数だけ、": "for every wish there is",
    "寄り添ってくれる神様がいます。": "a deity who stays close beside you.",
    "線香の煙のなかで、": "Amid the smoke of incense,",
    "人々は静かに手を合わせます。": "people quietly press their palms together.",
    "そこにあるのは、": "What dwells there is,",
    "むずかしい教えより、": "more than any difficult teaching,",
    "海の向こうから受けついだ、": "a warm heart of prayer,",
    "あたたかい祈りの心です。": "handed down from across the sea.",
    "神様:": "Deities:",
    "湄洲の女性から": "From Meizhou maiden",
    "海の守護神へ": "to goddess of the sea",
    "媽祖（マソ）は、": "Mazu, goddess of the sea,",
    "海の安全を守ってくれる神様です。": "keeps sailors safe on the water.",
    "むかし、中国で生まれた女の子が、": "Long ago, a girl born in China",
    "人々を助けたことから神様になったといわれています。": "is said to have become a deity through helping others.",
    "今では、台湾や中国などで多くの人に大切にされています。": "Today she is cherished by many in Taiwan, China, and beyond.",
    "船に乗る人や旅行する人たちを見守ってくれる、やさしい神様です。": "A gentle goddess who watches over sailors and travellers alike.",
    "媽祖について": "About Mazu",
    "神様たちのこと": "About the Deities",
    "お祈り:": "Prayer:",
    "五感に残る": "A visit that lingers",
    "参拝体験を": "in all five senses",
    "線香に火をつけて、": "Light a stick of incense, and",
    "海の女神・媽祖様に願いを伝える。": "carry your wish to Mazu, goddess of the sea.",
    "ここは台湾式のお参りができる場所です。": "Here you can worship in the Taiwanese way.",
    "作法に自信がなくても大丈夫。手ぶらで来て、気持ちひとつでOK。": "No need to worry about etiquette. Come empty-handed — a sincere heart is all you need.",
    "縁結び、仕事、受験、健康。あなたの願いを、立ちのぼる煙にのせてみませんか？": "Love, work, examinations, health. Why not let your wish rise with the incense smoke?",
    "境内:": "Grounds:",
    "煙をたどって": "Follow the smoke",
    "三つの祈りへ": "to three halls",
    "東京媽祖廟には、": "Tokyo Mazu Temple has",
    "本館・天公廟・済公道場の3つのお堂があります。": "three halls: the Main Hall, the Tiangong Temple, and the Jigong Hall.",
    "それぞれに違う神様、違う表情。": "Each holds different deities, with a different countenance.",
    "お堂ごとに、飾られているものも、流れる空気も少しずつ違います。": "From hall to hall, the ornaments and the very air change a little.",
    "朱色の柱、龍の彫刻、ゆらめく灯り。細部まで作り込まれた空間で、台湾の廟の空気にふれてみてください。": "Vermilion pillars, carved dragons, flickering lamps. In a space crafted down to the finest detail, come and breathe the air of a Taiwanese temple.",
    "について": "About",
    "東京媽祖廟へようこそ": "Welcome to Tokyo Mazu Temple",
    "台湾で長く愛されてきた": "Long beloved in Taiwan,",
    "海の女神": "the goddess of the sea,",
    "「媽祖（マソ）さま」": "“Mazu,”",
    "をまつる、あたたかい祈りの場所です。": "is enshrined here in a warm place of prayer.",
    "日": "F",
    "本で暮らす台湾の方々にとって、ふるさとを思い出せる、心のよりどころ。そして日本の方や旅で訪れた方にとっては、台湾の文化にそっとふれられる、小さな入口です。": "or Taiwanese people living in Japan, this is a place that recalls home — an anchor for the heart. And for Japanese visitors and travellers, it is a small doorway into the culture of Taiwan.",
    "台湾と日本は、昔から心の近い隣人同士。震災のとき、台湾から届いたたくさんの思いやりを、私たちは忘れません。この廟が、二つの国をつなぐ、やさしい架け橋になれたらと願っています。": "Taiwan and Japan have long been neighbours close at heart. We have not forgotten the outpouring of kindness from Taiwan at the time of the earthquake. We hope this temple may become a gentle bridge between our two countries.",
    "はじめての方も、ふらりと立ち寄っただけの方も、どうぞ気軽にお入りください。": "Whether it is your first visit or you have simply wandered in, please feel free to step inside.",
    "ここは、誰にとっても「ただいま」と言える場所でありたい。そんな思いで、今日も扉を開けています。": "We want this to be a place where anyone can say “I'm home.” With that wish, we open our doors again today.",
    "ご挨拶": "A Message from the Chairman",
    "媽祖（まそ）様は、台湾及び中国沿海部を中心\nに 信仰を集める女神です。世界中に2000箇所以上も ある媽祖廟（媽祖様をおまつりするお寺）では、 総信徒数2億人以上を擁しています。": "Mazu is a goddess whose worship centres on Taiwan and the coastal regions of China. More than 2,000 Mazu temples around the world serve a total of over 200 million devotees.",
    "その媽祖信仰 が最も篤い台湾では、900余りの媽祖廟が存在し、 信徒数は1500万人以上います。このように媽祖信 仰が篤いのは、媽祖様の究極の慈悲の心と、優美 な伝統的文化が融合した結果と言えましょう。": "In Taiwan, where devotion to Mazu runs deepest, there are more than 900 Mazu temples and over 15 million devotees. Such fervent faith may be seen as the fruit of Mazu's boundless compassion joined with a graceful traditional culture.",
    "日本における台湾の華僑は、ここ30数年来ずっと 媽祖廟建設を願ってきましたが、このたび多くの ご縁をいただき、皆様のお陰で念願の東京媽祖廟 が誕生いたしました。": "For more than thirty years, overseas Taiwanese in Japan longed for a Mazu temple to be built here. Now, blessed with many fortunate connections and thanks to everyone's support, the long-awaited Tokyo Mazu Temple has been born.",
    "私達の人生という長い航海には、仏様の教えに よって自分を見つめることがとても大切です。 そして真に幸せな人生を送るためには、正しい 信仰と修行が非常に重要です。言い換えれば、 宗教の支えがあってこそ、弱い心に負けない不 屈の闘志と、社会や家庭などにおける全ての苦 難に打ち勝つ力が養えるのです。": "On the long voyage that is our life, it is vital to look within ourselves through the teachings of the Buddha. And to live a truly happy life, right faith and practice are essential. In other words, only with the support of religion can we nurture an indomitable spirit that does not yield to a weak heart, and the strength to overcome every hardship in society and family alike.",
    "まさに媽祖廟は、このような文化、宗教、人々 の情熱、心の交流と支えの場所となり、皆さま の心が癒やされる場となることと、私は確信し ています。また媽祖様のお導きによって、天災 の減少、皆様のご健康・ご発展を心よりお祈り申 し上げます。私達一同、この東京媽祖廟を永遠に 守り発展させていきたいと強く願っています。": "I am certain that this Mazu temple will become just such a place — of culture, religion, human warmth, heartfelt exchange and support — where your hearts may find healing. May Mazu's guidance lessen natural disasters, and I pray sincerely for your health and prosperity. Together, we strongly wish to protect and nurture this Tokyo Mazu Temple forever.",
    "皆様のご支援、ご協力を心よりお願い申し上げます。": "We humbly ask for your support and cooperation.",
    "2013年10月": "October 2013",
    "東京媽祖廟　董事長": "Chairman, Tokyo Mazu Temple",
    "新宿・百人町、": "Hyakunincho, Shinjuku —",
    "多様な文化が行き交う街へ。": "a neighbourhood where many cultures meet.",
    "東京媽祖廟までの道のりを、": "Here is how to find your way",
    "ご案内します。": "to Tokyo Mazu Temple.",
    "東京都新宿区百人町1丁目-24-12": "1-24-12 Hyakunincho, Shinjuku City, Tokyo",
    "Google Mapで確認": "View on Google Maps",
    "開門時間": "Opening Hours",
    "平日": "Weekdays",
    "電車でお越しの方": "By Train",
    "中央・総武線": "Chuo–Sobu Line",
    "大久保駅南口から徒歩約1分": "About a 1-minute walk from Okubo Station (South Exit)",
    "山手線": "Yamanote Line",
    "新大久保駅から徒歩約6分": "About a 6-minute walk from Shin-Okubo Station",
    "車でお越しの方": "By Car",
    "当施設には専用駐車場がございません。": "The temple has no dedicated parking.",
    "お車でお越しの際は、近隣のコインパーキングをご利用ください。": "If you come by car, please use a nearby coin-operated car park.",
    "周辺の道路状況を考慮し、公共交通機関でのご来訪をおすすめしております。": "Given the surrounding road conditions, we recommend visiting by public transport.",
    "赤い糸の神様に、": "Ask the god of the red thread",
    "ご縁をお願いする。": "to tie your fated match.",
    "運": "T",
    "命の赤い糸」の由来となった縁結びの神様・月下老人に、良いご縁を祈る祈願です。初めての方も、流れに沿って進めば大丈夫。東京で、本場の縁結びを体験できます。": "his is a prayer to Yue Lao, the Old Man Under the Moon — the matchmaking god of the “red thread of fate” — asking for a good match. First-time visitors need only follow the steps. Here in Tokyo, you can experience authentic matchmaking prayer.",
    "縁結び祈願": "Matchmaking Prayer",
    "旧暦でめぐる信仰の一年": "A year of faith by the lunar calendar",
    "神仏の聖誕と祭典日": "Birthdays of the gods and festival days",
    "一般的な旧暦日": "Common lunar-calendar dates",
    "玉皇上帝": "The Jade Emperor (Yuhuang Shangdi)",
    "福徳正神・済公（一部伝統）": "Tudigong, God of the Land, and Jigong (in some traditions)",
    "観音誕": "Birthday of Guanyin",
    "武財神趙公明": "Zhao Gongming, God of Wealth",
    "準提仏母": "Zhunti, Mother of Buddhas",
    "天上聖母媽祖": "Mazu, the Heavenly Holy Mother (Tianhou)",
    "東京媽祖廟の重要な年中祭典": "An important annual festival at Tokyo Mazu Temple",
    "韋駄菩薩": "Skanda Bodhisattva (Weituo)",
    "観音成道": "Guanyin's Enlightenment",
    "関聖帝君": "Guan Sheng Dijun (Guan Yu)",
    "地蔵王菩薩": "Ksitigarbha Bodhisattva (Dizang)",
    "月下老人": "Yue Lao, the Old Man Under the Moon",
    "中壇元帥哪吒": "Nezha, Marshal of the Central Altar",
    "観音出家": "Guanyin's Renunciation",
    "薬師如来": "Bhaisajyaguru, the Medicine Buddha",
    "一つの日に固定できない神々": "Deities Whose Days Cannot Be Fixed to One Date",
    "五営将軍、地虎将軍、太歳星君、伽藍護法、": "The Five Camp Generals, the Earth Tiger General, the Tai Sui Star Lord, the Sangharama Guardians,",
    "孔雀明王、摩利支天などは、廟・法派・地域によって": "Mahamayuri, Marici, and others are honoured on days that differ by temple, school, and region —",
    "聖誕、成道日、法会日が異なります。": "their sacred birthdays, days of enlightenment, and days of ritual assembly all vary.",
    "祭典は誕生日会だけではない": "A Festival Is More Than a Birthday",
    "祝寿、読経、供物、奉納演劇、進香、遶境などを伴います。": "It is accompanied by longevity blessings, sutra chanting, offerings, votive theatre, incense pilgrimages, and processions around the neighbourhood.",
    "媽祖誕は東京媽祖廟の重要な年中祭典で、": "Mazu's birthday is one of Tokyo Mazu Temple's great annual festivals,",
    "天公生は天を敬い福を祈る日です。": "and the Jade Emperor's birthday is a day to revere Heaven and pray for blessings.",
    "日付の見方": "How to Read the Dates",
    "以上は台湾で一般的な旧暦日です。": "The dates above are the lunar-calendar days commonly observed in Taiwan.",
    "新暦の日付は毎年変わります。": "Their dates in the solar calendar change every year.",
    "東京媽祖廟の実施日、申込、公開範囲は": "For the dates, applications, and public access at Tokyo Mazu Temple,",
    "その年の案内を確認してください。": "please check each year's announcements.",
    "よくある": "Frequently",
    "質問": "Asked Questions",
    "よく寄せられる質問を掲載しております。": "Here are the questions we are most often asked.",
    "誰でも自由に参拝できますか？": "Can anyone come and worship freely?",
    "・はじめてでも、ひとりでも、見学でも、気軽に回って見てください": "・Whether it is your first visit, you are on your own, or you are simply looking around, please feel free to wander and take your time.",
    "お参りするときに、お賽銭は必要ですか？": "Do I need to make an offering when I pray?",
    "・お参りは無料です。": "・Worship is free of charge.",
    "どのような願い事をすることができますか？": "What kinds of wishes can I pray for?",
    "・縁結びや家内安全、無病息災、商売繁盛など、さまざまな願い事を祈願できます。詳しくは受付でご相談ください。": "・You may pray for many things — finding a partner, safety for your household, good health, prosperity in business, and more. Please ask at the reception desk for details.",
    "おみくじやお守りを購入できますか？": "Can I buy a fortune slip or an amulet?",
    "・はい、受付でお求めいただけます。お守りやおみくじの種類は、時期によって変わります。": "・Yes, they are available at the reception desk. The kinds of amulets and fortune slips vary with the season.",
    "どのような行事が行われますか？": "What kinds of events are held?",
    "・媽祖様のご生誕祭など、旧暦に合わせた行事を年間を通して行っています。": "・Throughout the year we hold events following the lunar calendar, such as the celebration of Mazu's sacred birthday.",
    "写真や動画を撮影してもいいですか？": "May I take photographs or videos?",
    "・境内での撮影は可能ですが、参拝中の方への配慮をお願いします。祈願中の撮影はご遠慮ください。": "・Photography is permitted within the temple grounds, but please be considerate of those who are worshipping. Please refrain from photographing people while they are making their prayers.",
    "車椅子やベビーカーでも参拝できますか？": "Can I visit in a wheelchair or with a stroller?",
    "・はい、参拝できます。段差のある場所ではスタッフがお手伝いしますので、お声がけください。": "・Yes, you can. Where there are steps, our staff will be glad to help — please just ask.",
    "開門の時間は何時ですか？": "What time does the temple open?",
    "・開門は午前9時、閉門は午後5時30分です。": "・The gates open at 9:00 in the morning and close at 5:30 in the afternoon.",
    "光明燈をお供えする際、生まれた年月日時と干支を書かなければなりませんか?": "When offering a Guangming Lamp, must I write my date and time of birth and my zodiac sign?",
    "・光明燈に書くのは、姓名、生年月日、住所です。他には書く必要はありません。": "・What is written on a Guangming Lamp is your name, date of birth, and address. Nothing else is needed.",
    "廟に参拝できない人のために、代理で光明燈を寄進することは可能ですか?": "Can I offer a Guangming Lamp on behalf of someone who cannot come to the temple?",
    "・希望があれば、代理でも手続きは可能です。光明燈は、もともとは航海中の安全のための光でしたので、人々の生きる道標になります。他の人のために光明燈をお供えすることは、あなたの功徳を積むことにもなります。": "・Yes — if you wish, the procedure can be done by proxy. The Guangming Lamp was originally a light for safety at sea, and it becomes a guiding light along the path of people's lives. To offer a Guangming Lamp for another person is also a way of accumulating merit yourself.",
    "光明燈を寄進したあと、他に何かすべきことはありますか?": "After offering a Guangming Lamp, is there anything else I should do?",
    "・祈り、さらに多くの善行を積むことです。旧暦の毎月1日と15日は廟で読経されますが、各自都合のいい日時に廟に来てお線香、生花や果物をお供えして自分の心と向き合い、仏様のご恩に感謝することも大切です。": "・Pray, and accumulate still more good deeds. Sutras are chanted at the temple on the 1st and 15th of each lunar month, but it is also good to come at a time that suits you, offer incense, fresh flowers, or fruit, turn inward to face your own heart, and give thanks for the grace of the Buddhas.",
    "光明燈の寄進には特別な儀式はありますか?有効期限はありますか?": "Is there a special ritual for offering a Guangming Lamp? Does it have an expiry date?",
    "・廟では点灯の儀式がありますから、生花や果物などのお供え物を持って、ご本人が参拝することをお勧めします。廟の担当者は申込書にあなたの氏名、生年月日、住所を記入して読経します。1年に一度、光明燈を寄進しましょう。": "・The temple holds a lamp-lighting ritual, so we recommend that you come in person, bringing offerings such as fresh flowers or fruit. The temple staff will write your name, date of birth, and address on the application form and chant sutras for you. Please offer a Guangming Lamp once a year.",
    "多くの燈を寄進すればするほど、願い事は多く叶うのでしょうか?": "If I offer many lamps, will more of my wishes come true?",
    "・希望があれば多くの燈を寄進することもできます。光明燈を寄進することは、実社会で慈善事業をするなどの功徳を積むことと等しい尊い行為です。": "・If you wish, you may offer many lamps. To offer a Guangming Lamp is a noble act, equal to accumulating merit through charitable work in society.",
    "光��燈をお供えする人だけが、ご加護を受けることができるのですか?お金がない場合、どうすれば良いのですか?": "Can only those who offer a Guangming Lamp receive divine protection? What if I have no money?",
    "・道教では、お金が有るか無いかで人々を区別しません。正しい行いをすることを「心行」と言います。「心燈を灯す」という言葉があるように、常に心行を続けていれば、同じくご加護が受けられます。金銭的なゆとりがある人は、寄付することによって「心行」の気持ちを表すことができるでしょう。": "・In Daoism, people are not distinguished by whether they have money or not. To act rightly is called 'cultivating the heart' (xin xing). As the saying 'light the lamp of the heart' suggests, if you continually cultivate your heart, you will receive the same protection. Those who have the means can express this heartfelt cultivation through donations.",
    "本館・天公廟・済公道場": "The Main Hall, the Tiangong Temple, and the Jigong Hall —",
    "の3つのお堂があります。": "three halls of worship.",
    "本": "T",
    "館の2階には民間信仰の神々、3階には代表的な神様である媽祖を祀る「媽祖殿」、4階には仏教の仏様や菩薩、護法神が祀られています。": "he main hall houses the deities of folk religion on its second floor, the Mazu Hall enshrining Mazu, the temple's principal deity, on its third floor, and the Buddhas, bodhisattvas, and guardian deities of Buddhism on its fourth floor.",
    "天公廟は本館の向かい側に、済公道場は本館の左側にあります。": "The Tiangong Temple stands across from the main hall, and the Jigong Hall is on its left-hand side.",
    "本館": "Main Hall",
    "境内マップ": "Map of the Temple Grounds",
    "あなたの願いを、": "Your wish,",
    "一年間灯し続ける。": "kept alight for a whole year.",
    "お": "A",
    "名前の入った灯りを廟にお供えし、旧暦の毎月1日と15日の読経とともに、家内安全・無病息災などを祈願します。": " lamp inscribed with your name is offered in the temple, and together with the sutra chanting on the 1st and 15th of each lunar month, prayers are made for the safety of your household, good health, and more.",
    "仏教に伝わる、こんな物語があります。": "Buddhism tells a story like this.",
    "貧しい女性が、": "A poor woman,",
    "仏様の姿に、胸を打たれました。": "was moved to the heart by the figure of the Buddha.",
    "大きなお布施はできません。": "She could make no great offering.",
    "あるのは、わずかな小銭だけ。": "All she had was a few small coins.",
    "それで油を買い、": "With them she bought oil,",
    "小さな灯りをひとつ、供えました。": "and offered a single small lamp.",
    "「どうか、この光が、": "\"May this light,",
    "永遠に消えませんように。」": "never go out, for all eternity.\"",
    "夜が明けると、": "When morning came,",
    "並んでいた灯りは、すべて消えていました。": "every lamp in the row had gone out.",
    "ただひとつ、": "Only one —",
    "彼女の灯りだけが、輝いていました。": "her lamp alone was still shining.",
    "仏様は言いました。": "The Buddha said:",
    "「この人は、いつか仏になるだろう」と。": "\"This person will one day become a Buddha.\"",
    "お願いの流れ": "How to Make Your Offering",
    "お名前と生年月日をご登録いただくと、廟で灯りをともし、読経とともに幸せを祈ります。": "Register your name and date of birth, and the temple will light a lamp for you and pray for your happiness with the chanting of sutras.",
    "ご利用の前に": "Before You Begin",
    "灯りの種類や受付方法は変更になる場合があります。最新の情報は、受付でご確認ください。": "The kinds of lamps and how to apply may change. Please check the latest information at the reception desk.",
    "はじめてでも、": "Even if it is your first time,",
    "ふらりと立ち寄った": "even if you have only dropped by",
    "だけでも大丈���。": "on a whim, that is perfectly fine.",
    "けむりに想いをのせて、": "Let your feelings rise with the smoke,",
    "四つの階段、三箇所": "and climb the four flights of stairs,",
    "をのぼってみましょう。": "to the three places of prayer.",
    "線香を受け取る": "Receive Your Incense",
    "1階の受付で線香を受け取るか、香油料を納めて求めます。一般に一人約7本で、各殿に1本ずつ供えます。": "Receive incense at the reception desk on the first floor, or obtain it by making an incense-oil offering. Generally, each person takes about seven sticks, offering one at each hall.",
    "最初に天公炉を拝む": "First, Worship at the Tiangong Incense Burner",
    "建物を出て、屋外の天公炉で天の神々に焼香し、氏名と参拝の目的を伝えます。": "Step outside the building and burn incense for the deities of Heaven at the outdoor Tiangong burner, telling them your name and the purpose of your visit.",
    "階順に参拝する": "Worship Floor by Floor",
    "2階の関帝殿、3階の媽祖殿、4階の観音殿へ進み、各階で焼香します。": "Proceed to the Guandi Hall on the second floor, the Mazu Hall on the third, and the Guanyin Hall on the fourth, burning incense on each floor.",
    "心を込めて祈る": "Pray with All Your Heart",
    "焼香の際、心の中で氏名、住所、願い事を述べ、神仏へ真心を伝えます。": "As you burn incense, speak in your heart your name, address, and wish, and convey your sincerity to the deities and Buddhas.",
    "さまざまな神様が、": "Many different deities,",
    "ひとつの場所に": "gathered in a single place.",
    "台": "I",
    "湾のお寺には、道教や仏教、民間信仰など、さまざまな背景を持つ神様が祀られています。生まれも役割も異なる神様たちが、同じお寺に集まり、人々の願いや暮らしを見守っています。": "n the temples of Taiwan, deities of many backgrounds are enshrined — Daoist, Buddhist, and those of folk religion. Deities of different origins and different roles gather in the same temple, watching over people's wishes and their daily lives.",
    "そんな台湾ならではの、懐の深い信仰文化に触れてみませんか？": "Why not come and experience this generous, open-hearted culture of faith, so characteristic of Taiwan?",
    "民間信仰の神々": "Deities of Folk Religion",
    "本館２階": "Main Hall, 2nd Floor",
    "三国の武将から忠義の神へ": "From Warrior to God of Loyalty",
    "関聖帝君（グアンシェンディジュン）は、約束は絶対に守る、ひげがトレードマークの「最強の義理堅い武将」の神様。": "Guansheng Dijun (Guan Yu, deified) is the god of the 'mightiest, most honour-bound warrior' — one who absolutely keeps his promises, with his beard as his trademark.",
    "三国時代の蜀漢の武将・関羽（字は雲長）が原型。忠義と信義で知られ、武聖として正義と誠実な商いを守ります。": "He is modelled on Guan Yu (courtesy name Yunchang), a general of Shu Han in the Three Kingdoms period. Known for loyalty and good faith, he is revered as the Martial Saint, guarding justice and honest trade.",
    "形にとらわれない慈悲の僧": "The Compassionate Monk Unbound by Form",
    "済公": "Jigong",
    "済公（ジーゴン）はボロボロの服で、お酒も肉もOK。でも困っている人は絶対に見捨てない、「ヤバいお坊さん」の神様。": "Jigong wears ragged clothes and happily drinks wine and eats meat — yet he would never abandon a person in trouble. He is the god of the 'wild, unruly monk.'",
    "南宋の僧・道済(俗名・李修縁)が原型。杭州の霊隠寺や浄慈寺にゆかりがあり、善を勧め弱者を助けた慈悲の物語が伝わります。": "He is modelled on the Southern Song monk Daoji (secular name Li Xiuyuan). Associated with Lingyin Temple and Jingci Temple in Hangzhou, his stories of encouraging good and helping the weak are told with compassion.",
    "土地と暮らしの守護": "Guardian of the Land and of Daily Life",
    "福徳正神": "Tudigong",
    "福徳正神（フードゥージョンシェン）は、台湾の街角でおなじみ、あなたの町を見守る「ご近所の神様」。": "Fude Zhengshen is the familiar figure on Taiwan's street corners — the 'neighbourhood god' who watches over your town.",
    "台湾では「土地公（トゥーディーゴン）」の名で親しまれ、地域や家庭、毎日の暮らしを守ってくれます。東京の福徳正神は、台湾・南投県にある竹山紫南宮から分霊されました。": "In Taiwan he is affectionately known as Tudigong, the Earth God, protecting communities, families, and everyday life. The Fude Zhengshen in Tokyo was brought here as a divided spirit (fenling) from Zhushan Zinan Temple in Nantou County, Taiwan.",
    "赤い糸の縁・": "The Red Thread of Fate —",
    "台北霞海城隍廟からの分霊": "From Taipei's Xiahai City God Temple",
    "月下老人（ユエシアラオレン）、略して月老（ユエラオ）は、運命の人と赤い糸で結んでくれる、台湾・中国の「縁結びの神様」。": "Yue Lao, the Old Man Under the Moon (Yuexia Laoren), is the 'god of matchmaking' of Taiwan and China, who ties you to the person you are destined for with a red thread.",
    "結婚や人との縁を司り、月老の赤い糸は人と人とのつながりを表します。東京の月下老人は、台湾・台北の霞海城隍廟から分霊されました。": "He presides over marriage and the bonds between people, and Yue Lao's red thread represents the connections that join one person to another. The Yue Lao in Tokyo was brought here as a divided spirit from the Xiahai City God Temple in Taipei, Taiwan.",
    "東京媽祖廟・縁結び": "Tokyo Mazu Temple · Matchmaking",
    "黒虎に乗る玄壇元帥": "The Xuantan Marshal Who Rides a Black Tiger",
    "武財神": "Wu Caishen",
    "武財神（ウーツァイシェン）は、黒い顔にムチ、さらに黒い虎にまたがる、見た目が最強の「お金の神様」。": "Wu Caishen, with his black face, his whip, and the black tiger he rides, is the most formidable-looking of all — the 'god of money.'",
    "一般に趙公明（別名・玄壇元帥）を指します。財運を守り、仕事や取引では勇気・正直さ・信用を大切にする人を応援します。": "He generally refers to Zhao Gongming (also known as Marshal Xuantan). He guards fortune and wealth, and supports those who value courage, honesty, and trust in their work and dealings.",
    "蓮華から蘇った哪吒太子": "Nezha the Third Prince, Reborn from a Lotus",
    "中壇大元帥": "Nezha",
    "中壇大元帥（ジョンタン・ダーユエンシュアイ）こと哪吒太子（ナージャー・タイヅー）は、火の車輪で空を駆ける、大人気の「少年ヒーロー」の神様。": "Zhongtan Dayuanshuai, better known as Nezha the Third Prince, who races across the sky on wheels of fire, is the beloved 'young hero' god.",
    "仏教の守護神と民間伝承が重なって生まれた存在です。風火輪（ふうかりん）と火尖槍（かせんそう）を手にした少年の神将で、勇気、行動力、守る力の象徴とされています。": "He was born of the meeting of a Buddhist guardian deity and folk legend. A youthful divine general bearing the Wind-Fire Wheels and the Fire-Tipped Spear, he is a symbol of courage, energy, and the power to protect.",
    "神卓の下を守る虎爺": "Guardian Beneath the Altar",
    "地虎将軍": "General Dihu",
    "地虎将軍（ディーフー・ジャンジュン）は、神様の足元で静かに見守る、台湾で大人気の「トラの神様」。": "General Dihu (Dihu Jiangjun) is Taiwan's beloved Tiger God, quietly watching over us from beneath the altar.",
    "台湾で広く信仰されている虎爺（フーイエ）の一つの姿で、神卓の下に祀られることから「下壇将軍」とも呼ばれます。トラの強さで邪気を追い払い、参拝者とお寺の敷地を守ってくれます。": "One form of Lord Tiger (Huye), widely worshipped in Taiwan, he is enshrined beneath the altar table and so is also called the General of the Lower Altar. With the tiger's strength he drives away malign influences and guards both worshippers and the temple grounds.",
    "六十年で巡る年の神": "Deity of the Year, in Sixty-Year Turn",
    "太歳星君": "Taisui Xingjun",
    "太歳星君（タイスイ・シンジュン）は、1年ごとに担当が入れ替わる、60人チームの「その年の守り神」。": "Taisui Xingjun is the guardian deity of the year — one of sixty, taking turns year by year.",
    "特定の1柱ではなく、60年で一巡する干支（六十干支）に合わせて、毎年別の神様が当番になります。年ごとの巡りを見守り、無事を祈るとともに、毎日を慎重に過ごす心も促してくれます。": "Rather than a single deity, a different god takes charge each year in step with the sixty-year sexagenary cycle. He watches over the turning of the year, keeps us safe, and reminds us to move through our days with care.",
    "五雷を統べ衆生を導く雷祖": "Master of the Five Thunders",
    "九天應元雷聲": "Jiutian Yingyuan Leisheng",
    "普化天尊": "Puhua Tianzun",
    "民間で雷祖（レイズー）とも呼ばれ、雷をまとめて操る、道教の「雷のボス」の神様。": "Known in folk belief as Leizu, the Ancestor of Thunder, he commands the thunder as Daoism's great thunder deity.",
    "道教で雷の神様として仰がれ、神霄雷法という教えで雷霆（らいてい）を率いる重要な天尊です。雷は、威厳・邪気払い・天地の秩序の象徴とされています。": "Revered in Daoism as the god of thunder, this Celestial Worthy leads the thunder hosts through the Shenxiao thunder rites. Thunder stands for majesty, the dispelling of evil, and the order of heaven and earth.",
    "媽祖殿": "Mazu Hall",
    "本館３階": "Main Hall, 3rd Floor",
    "台湾・南方澳南天宮からの分霊": "From Nan Tian Temple, Nanfang'ao",
    "金面の媽祖": "Golden-Faced Mazu",
    "東京の金面媽祖（ジンミエマソ）は台湾の宜蘭・南方澳南天宮から分霊されました。金色は聖なる光、尊さ、不変性を表します。": "Tokyo's Golden-Faced Mazu (Jinmian Mazu) received her divided spirit from Nan Tian Temple at Nanfang'ao in Yilan, Taiwan. Gold signifies sacred light, nobility, and constancy.",
    "金面媽祖の金色の顔は神聖さと荘厳さを表します。ここで紹介する分霊の系譜は南方澳南天宮につながります": "The golden face of Golden-Faced Mazu expresses holiness and solemn majesty; the lineage introduced here traces back to Nan Tian Temple in Nanfang'ao.",
    "湄洲・泉州天后宮からの分霊": "From Meizhou and Quanzhou Tianhou Temples",
    "粉面の媽祖": "Pink-Faced Mazu",
    "人の肌に近い色で林黙娘の穏やかさを表します。東京の粉面媽祖（フェンミエマソ）は中国の湄洲と泉州天后宮の香脈を受け継ぎます。": "Her face, close to the colour of human skin, conveys the gentleness of Lin Moniang. Tokyo's Pink-Faced Mazu (Fenmian Mazu) inherits the incense lineage of the Tianhou Temples of Meizhou and Quanzhou in China.",
    "粉面媽祖の柔和な顔は人々に寄り添う姿を示し、ここで紹介する系譜は湄洲と泉州につながります。": "The soft, gentle face of Pink-Faced Mazu shows her closeness to the people; the lineage introduced here leads back to Meizhou and Quanzhou.",
    "台湾・北港朝天宮からの分霊": "From Chaotian Temple, Beigang",
    "黒面の媽祖": "Black-Faced Mazu",
    "東京の黒面媽祖（ヘイミエンマソ）は台湾の北港朝天宮から分霊されました。黒い顔は長年の香煙と荘厳な威徳を思わせます。": "Tokyo's Black-Faced Mazu (Heimian Mazu) received her divided spirit from Chaotian Temple in Beigang, Taiwan. Her dark face speaks of long years of incense smoke and solemn, awe-inspiring virtue.",
    "黒面媽祖は香煙や巡行の守護と結びつき、ここで紹介する系譜は北港朝天宮につながります。": "Black-Faced Mazu is bound up with incense smoke and the protection of processions; the lineage introduced here traces back to Chaotian Temple in Beigang.",
    "東西南北と中央を守る神軍": "Guardians of the Five Directions",
    "五営将軍": "Generals of the Five Camps",
    "五営将軍（ウーインジャンジュン）は五営神将、五営兵馬とも呼ばれ、廟と集落の五方を守る護衛体系です。": "The Generals of the Five Camps (Wuying Jiangjun), also called the Divine Generals or Spirit Troops of the Five Camps, form the guard that protects the five directions of temple and village.",
    "五営の神将は東西南北と中央を分担し、廟と地域の平安を守ります。": "The generals of the Five Camps divide east, west, south, north, and the centre among them, keeping temple and community in peace.",
    "媽祖を助け世を見聞きする神将": "Mazu's Generals, Eyes and Ears",
    "千里眼・順風耳": "Qianliyan and Shunfeng'er",
    "千里眼（チエンリーイエン）は千里の彼方を見る力、順風耳（シュンフォンアル）は風に乗る遠い声を聴く力を表す、媽祖を代表する二柱の護法神将です。": "Qianliyan, whose eyes see a thousand li, and Shunfeng'er, whose ears hear distant voices on the wind, are the two guardian generals most closely associated with Mazu.",
    "千里眼は遠くを見、順風耳は遠くを聞き、媽祖とともに危難を察して人々を助ける護法です。": "Qianliyan sees afar and Shunfeng'er hears afar; together with Mazu they sense danger and come to people's aid.",
    "仏教諸尊": "Buddhist Deities",
    "本館４階": "Main Hall, 4th Floor",
    "世の苦しみを聴く慈悲": "Compassion Hearing the World's Suffering",
    "観世音菩薩": "Guanyin",
    "観世音はサンスクリット Avalokiteśvara の漢訳名の一つで、大乗仏教の深い慈悲を表します。": "Guanyin — Avalokiteśvara in Sanskrit — embodies the deep compassion of Mahayana Buddhism.",
    "観世音菩薩は人々の苦しみを聴き、必要に応じて救う慈悲の象徴です。": "Guanyin hears the suffering of humankind and comes to the rescue as needed: the very symbol of compassion.",
    "清浄無垢の仏母": "The pure and stainless Buddha Mother",
    "準提仏母菩薩": "Cundi",
    "準提の梵名は Cundī。清浄無垢を意味するとされ、準提仏母、七倶胝仏母とも呼ばれます。": "Cundi in Sanskrit, her name is said to mean purity without stain; she is also called Mother of the Seventy Million Buddhas.",
    "準提仏母は密教の尊格で、多くの腕はさまざまな智慧と方法で人々を助けることを表します。": "Cundi is a deity of esoteric Buddhism, her many arms expressing the many forms of wisdom and means by which she helps living beings.",
    "毒を守護の力へ変える明王": "Turning Poison into Protection",
    "孔雀明王菩薩": "Mahamayuri",
    "孔雀明王、梵名 Mahāmāyūrī は、忿怒相ではなく慈悲相を示す珍しい明王です。": "Mahamayuri, the Peacock Wisdom King, is a rare Wisdom King who shows not a wrathful face but a compassionate one.",
    "伝説と由来": "Legend and origins",
    "孔雀明王は孔雀が毒を食べる姿にちなみ、毒や病、災いを鎮める願いを表します。": "Named for the peacock that feeds on poison, Mahamayuri embodies the wish to quell poison, illness, and calamity.",
    "最も苦しい場所へ赴く大願": "The Vow to Enter Deepest Suffering",
    "地蔵、梵名 Kṣitigarbha は、大地のように受け止め、宝蔵のように功徳を宿す意味を持ちます。": "Ksitigarbha in Sanskrit, his name means one who receives all like the earth and holds merit like a treasure-store.",
    "地蔵王菩薩は苦しむ人々を救う大願で知られ、親への思いと亡き人の供養にも結びつきます。": "Ksitigarbha is known for his great vow to save those who suffer, and is bound up with love for one's parents and care for the dead.",
    "寺院と仏法を守る将軍": "The general who guards temple and Dharma",
    "韋駄菩薩、または韋駄天は、漢伝仏教寺院で甲冑を着け金剛杵を持つ護法として表されます。": "Skanda, or Weituo, appears in Chinese Buddhist temples as an armoured guardian holding a vajra pestle.",
    "韋駄菩薩は甲冑をまとった仏教の護法で、寺院、僧団、仏法を守ります。": "Weituo is the armoured guardian of Buddhism, protecting the temple, the monastic community, and the Dharma.",
    "僧団の園を守る護法": "Guardian of the monastic garden",
    "伽藍菩薩": "Qielan",
    "「伽藍」は梵語 saṃghārāma に由来し、僧団が暮らし修行する園を意味します。伽藍菩薩は寺院を守る護法の総称です。": "“Qielan” derives from the Sanskrit saṃghārāma, the garden where the monastic community lives and practises. Qielan is the collective name for the guardians who protect the temple.",
    "伽藍菩薩は寺院と僧団を守り、漢伝仏教では関羽もこの護法として祀られます。": "Qielan guards temple and monastic community alike; in Chinese Buddhism, Guan Yu is also enshrined in this guardian role.",
    "十二大願で身心を癒やす仏": "Healing Through Twelve Great Vows",
    "薬師瑠璃光如来": "Bhaisajyaguru",
    "薬師如来は東方浄瑠璃世界の教主で、大医王仏、十二願王とも呼ばれます。": "The Medicine Buddha is lord of the Eastern Pure Land of Lapis Lazuli, also called the Great King of Physicians and King of the Twelve Vows.",
    "薬師如来は十二の大願で人々の病苦に寄り添い、身心の癒やしと澄んだ智慧を表します。": "Through his twelve great vows, the Medicine Buddha draws close to human illness and pain, embodying healing of body and mind and clear, bright wisdom.",
    "陽光の前を進む護法": "The guardian who walks before the sunlight",
    "摩利支天菩薩": "Marici",
    "摩利支天、梵名 Mārīcī は、光線や陽炎を意味する密教の光明守護尊です。": "Marici in Sanskrit — ray of light, shimmering heat — is an esoteric guardian deity of radiance.",
    "摩利支天は陽光に結びつく守護尊で、旅の安全、危難からの保護、障害の克服を願います。": "Marici is a guardian bound to sunlight; people pray to her for safe journeys, protection from danger, and the overcoming of obstacles.",
    "道教諸神": "Daoist Deities",
    "天公廟": "Tiangong Temple",
    "天公廟の主神": "Principal deity of Tiangong Temple",
    "玉皇大帝": "The Jade Emperor",
    "玉皇上帝とも呼ばれ、台湾では「天公」と尊称される、天界と天地の秩序を統べる最高神です。": "Also called the Jade Emperor on High and reverently addressed in Taiwan as Tiangong, the Lord of Heaven, he is the supreme god who governs the celestial realm and the order of heaven and earth.",
    "2019年4月、東京媽祖廟代表が台南開基玉皇宮の玉帝前で五つの聖筊を得て、玉皇大帝、玉皇四殿下、玉皇三公主、南斗星君、北斗星君の五尊を東京へ分霊する許しを受けました。感染症流行で迎駕と建殿は遅れましたが、2022年に祖廟から台湾ヒノキの扁額「玉皇光澤」を受け、その後、凌霄宝殿への奉迎と安座が行われました。同宮初の五尊の海外分霊です。": "In April 2019, a representative of Tokyo Mazu Temple received five sacred divination blocks (jiaobei) before the Jade Emperor at Kaiji Yu Huang Temple in Tainan, and was granted permission to bring divided spirits of five deities to Tokyo: the Jade Emperor, the Fourth Prince, the Third Princess, the Lord of the Southern Dipper, and the Lord of the Northern Dipper. The pandemic delayed their welcome and the building of the hall, but in 2022 the temple received from its ancestral temple a Taiwanese cypress plaque inscribed “The Jade Emperor's Radiant Grace,” and the deities were then welcomed and enshrined in the Lingxiao Hall. They are the first five divided spirits ever sent overseas by that temple.",
    "善悪を巡察し、邪を退け民を守る": "Patrolling Good and Evil, Guarding All",
    "玉皇四殿下": "The Jade Emperor's Fourth Prince",
    "玉皇四太子とも呼ばれ、台南開基玉皇宮の地域伝承では巡察と護民を担う重要な神です。": "Also called the Fourth Crown Prince, in the local tradition of Kaiji Yu Huang Temple in Tainan he is an important deity charged with patrolling the realm and protecting the people.",
    "同宮沿革では、1624年頃、福建泉州からの移民が玉皇上帝と玉皇三公主の香火、玉皇四太子の木像を台湾へ携えました。1670年に台南で正式に建廟した時は「玉皇太子宮」と称し、四太子が信仰の中心でした。1800年の修廟後に開基玉皇宮へ改称し、「玉皇四殿下」と尊称されます。2019年、他の四尊とともに東京への分霊が認められました。これは地域宮廟の伝承で、道教全体に共通する系譜ではありません。": "According to the temple's history, around 1624 immigrants from Quanzhou in Fujian brought to Taiwan the incense fire of the Jade Emperor and the Third Princess, together with a wooden statue of the Fourth Crown Prince. When the temple was formally founded in Tainan in 1670 it was called the Temple of the Jade Crown Prince, with the Fourth Prince at the heart of its worship. After renovations in 1800 it was renamed Kaiji Yu Huang Temple, and he came to be honoured as the Jade Emperor's Fourth Prince. In 2019, permission was granted for his divided spirit to come to Tokyo together with the other four deities. This is the tradition of a local temple, not a lineage shared by Daoism as a whole.",
    "天女信仰・衆生の守護": "Faith in the heavenly maiden, guardian of all beings",
    "玉皇三公主": "The Jade Emperor's Third Princess",
    "三公主娘、玉皇天女とも尊称され、開基玉皇宮で重要な陪祀神として祀られます。": "Honoured also as the Third Princess and Heavenly Maiden of the Jade Emperor, she is enshrined at Kaiji Yu Huang Temple as an important accompanying deity.",
    "同宮の地域沿革では、三公主の香火は玉皇上帝の香火と玉皇四太子像とともに、17世紀初頭に泉州移民によって台南へ迎えられました。1800年の修廟後に像が造られ、同宮の系譜となりました。台湾各地では異なる霊験譚や神格が発展しており、混同はできません。東京の三公主は台南開基玉皇宮の香脈を受け、2019年に五尊の一柱として分霊を認められました。": "In the temple's local history, the Third Princess's incense fire was brought to Tainan by Quanzhou immigrants in the early seventeenth century, together with the incense fire of the Jade Emperor and the statue of the Fourth Crown Prince. A statue of her was made after the renovations of 1800, becoming part of the temple's lineage. Different tales of her miracles and different divine identities have developed across Taiwan, and they should not be confused with one another. Tokyo's Third Princess carries the incense lineage of Kaiji Yu Huang Temple in Tainan, and in 2019 was permitted to come as one of the five divided spirits.",
    "南斗注生・福寿延長": "The Southern Dipper records birth; blessings and long life",
    "南斗星君": "Lord of the Southern Dipper",
    "北斗星君と対をなし、道教の星辰信仰で生命を司るとされる重要な神です。": "Paired with the Lord of the Northern Dipper, he is an important deity in Daoist star worship, said to govern life itself.",
    "南斗は六星からなり、道教儀礼では生命力、福禄、寿命と結びつきます。「南斗は生を記し、北斗は死を記す」という伝承は、両者が人の命籍を司ることを表します。天体観察にとどまらず、生命と善行を省みる宗教的象徴です。東京の南斗星君は玉皇大帝らとともに台南開基玉皇宮から分霊されました。": "The Southern Dipper consists of six stars, bound in Daoist ritual to vitality, good fortune, and longevity. The saying “the Southern Dipper records birth, the Northern Dipper records death” expresses how the two together govern the register of human lives — not merely an observation of the heavens, but a religious symbol inviting reflection on life and good deeds. Tokyo's Lord of the Southern Dipper received his divided spirit from Kaiji Yu Huang Temple in Tainan, together with the Jade Emperor and the others.",
    "災厄除け・命の守護": "Averting calamity, guarding life",
    "北斗星君": "Lord of the Northern Dipper",
    "北斗七星を神格の基礎とし、道教では命籍、災厄、延命祈願と深く結びつく神です。": "With the seven stars of the Big Dipper as the foundation of his divinity, he is deeply bound in Daoism to the register of lives, to calamity, and to prayers for longer life.",
    "古代には北斗で方角と季節を知り、道教では七星を生命秩序を守る聖なる力と捉えました。「北斗は死を記し、南斗は生を記す」と対で語られますが、礼斗は単なる不死の祈願ではありません。星を礼拝し、経を誦し、善行を重ねて消災と延生を願います。東京の北斗星君も2019年に台南開基玉皇宮から分霊を認められた五尊の一柱です。": "In ancient times the Northern Dipper told direction and season; in Daoism its seven stars became a sacred power guarding the order of life. It is paired in the saying “the Northern Dipper records death, the Southern Dipper records birth,” yet worshipping the Dipper is no mere prayer for immortality: one honours the stars, recites the scriptures, and accumulates good deeds, praying for calamity to be dispelled and life extended. Tokyo's Lord of the Northern Dipper is likewise one of the five deities permitted in 2019 to receive a divided spirit from Kaiji Yu Huang Temple in Tainan.",
    "別館・済公道場": "Annex · Jigong Hall",
    "別棟": "Annex Building",
    "濟公道場 · 東京濟佛慈悲道場主神": "Jigong Hall · Principal Deity",
    "濟公活佛": "Jigong, the Living Buddha",
    "東京慈府慈悲寺は本堂の隣に位置し、活仏・慈公を祀っています。本堂2階にある慈公神社とは別のガイドツアー会場となります。": "The Tokyo Jigong Compassion Hall stands beside the main hall and enshrines Jigong, the Living Buddha — a separate place of worship from the Jigong shrine on the second floor of the main hall.",
    "済公の伝説は、南宋時代の僧侶道基に由来する。道基は、ぼろぼろの帽子、壊れた扇子、型破りな宗教的慣習といったイメージで知られているが、物語の中ではしばしば困窮者を助け、悪を罰し、善を広めることから、「生きた仏、済公」という称号を得ている。公記録によると、東京道場は2023年頃に設立され、新北市淡水市の興天武聖寺の分寺であり、済公の金色の像と日本式の祠が安置されている。歓迎、開眼、および奉納の正確な日付は、両寺院からの確認待ちである。": "The legend of Jigong derives from Daoji, a monk of the Southern Song dynasty. Known for his tattered hat, broken fan, and unconventional ways, in the stories he so often aids the destitute, punishes evil, and spreads good that he earned the title “Jigong, the Living Buddha.” Public records indicate the Tokyo hall was established around 2023 as a branch of Xingtian Wusheng Temple in Tamsui, New Taipei, housing a golden statue of Jigong and a Japanese-style shrine; the exact dates of its welcome, consecration, and enshrinement await confirmation from the two temples.",
    "濟公道場 · 濟公道場陪祀神": "Jigong Hall · Accompanying Deity",
    "東京にある済公慈悲寺では、玉皇大帝の四皇子が生き仏である済公の傍らに祀られており、天帝信仰と済公寺を結びつけている。": "At the Tokyo Jigong Compassion Hall, the Jade Emperor's Fourth Prince is enshrined beside Jigong the Living Buddha, linking faith in the Lord of Heaven with the Jigong hall.",
    "台南の開地玉皇寺の伝統では、第四皇子は巡回、民の保護、善行の奨励と結びついており、東京の天宮にも彼の霊の分派が祀られています。済公道寺は第四皇子がここにも祀られていることを公に認めていますが、この像が開地玉皇寺から直接運ばれてきたのか、淡水星天武聖寺を経由してきたのか、あるいは他の手続きを経てきたのかは、既存の情報では明確に示されていないため、独断で判断するのは適切ではありません。": "In the tradition of Kaiji Yu Huang Temple in Tainan, the Fourth Prince is associated with patrolling the realm, protecting the people, and encouraging good deeds, and a divided spirit of his is also enshrined in Tokyo's Tiangong Temple. The Jigong hall publicly acknowledges that the Fourth Prince is enshrined here as well, but existing sources do not make clear whether this statue came directly from Kaiji Yu Huang Temple, by way of Xingtian Wusheng Temple in Tamsui, or through some other process, so no firm conclusion should be drawn.",
    "天上聖母・媽祖": "Tianhou, the Heavenly Empress — Mazu",
    "媽祖は慈公寺において副神として祀られており、同寺と東京媽祖寺の信仰の中核を結びつける役割を果たしていた。": "Mazu is enshrined at the Jigong hall as an accompanying deity, linking it to the heart of faith at Tokyo Mazu Temple.",
    "媽祖の伝説は、福建省梅州市の林茂娘に由来する。媽祖は、海で遭難した人々を救い、航海を守り、あらゆる生き物の祈りを聞き届けることで知られている。彼女への信仰は、移民や海上貿易を通じて台湾、日本、そして世界の他の地域へと広まった。東京媽祖廟の建立も、住職が媽祖から夢のお告げを受け、日本に寺院を建立することを誓ったという伝承に基づいている。済公寺には確かに媽祖が祀られているが、この媽祖の霊の特定の系統の具体的な起源は公には明確に記録されていないため、寺院自身による公式な説明が必要である。": "The legend of Mazu derives from Lin Moniang of Meizhou in Fujian. Mazu is known for rescuing those in peril at sea, guarding voyages, and hearing the prayers of all living beings. Faith in her spread through migration and maritime trade to Taiwan, Japan, and the wider world. The founding of Tokyo Mazu Temple likewise rests on the tradition that its head priest received a dream oracle from Mazu and vowed to build her a temple in Japan. Mazu is indeed enshrined at the Jigong hall, but the precise origin of this particular divided spirit is not clearly recorded in public sources, and an official explanation from the temple itself is needed.",
    "媽祖（まそ）様は、台湾及び中国沿海部を中心": "Mazu is a goddess worshipped chiefly in Taiwan and along China's coast,",
    "に 信仰を集める女神です。世界中に2000箇所以上も ある媽祖廟（媽祖様をおまつりするお寺）では、 総信徒数2億人以上を擁しています。": "where faith in her runs deep. More than 2,000 Mazu temples around the world — temples enshrining Mazu — count over 200 million devotees in all.",
    "だけでも大丈夫。": "is perfectly fine, too.",
    "月下老人への結婚祈願の流れ": "The rite of praying to Yue Lao for marriage",
    "カウンターで受付をし、事務員から金紙・線香・鉛銭と紅線・喜糖を受け取って、二階関帝殿のお供え机の上に置きます。": "Check in at the counter and receive from the staff joss paper, incense, lead coins, the red thread, and wedding candies; place them on the offering table in the Guandi Hall on the second floor.",
    "線香3本に火をつけ、一階の天公炉で玉皇大帝に参拝します。住所・氏名・生年月日を告げてください（線香は持ったまま、あげないでください）。": "Light three sticks of incense and pray to the Jade Emperor at the Tiangong incense burner on the first floor. State your address, name, and date of birth (keep hold of the incense; do not set it down).",
    "二階関帝殿で月下老人に参拝します。住所・氏名・生年月日を告げ、婚姻を祈ったら、線香3本をあげます。": "Pray to Yue Lao, the Old Man Under the Moon, in the Guandi Hall on the second floor. State your address, name, and date of birth, pray for marriage, and then offer the three sticks of incense.",
    "事務員の指示に従い、擲筊（聖杯投げ）を行います。速やかに婚姻に至るための具体的な方法を、月下老人に尋ねます。": "Following the staff's guidance, cast the divination blocks (jiaobei) and ask Yue Lao for concrete guidance on the path to a swift marriage.",
    "鉛銭と紅線を炉の上で時計回りに3度回した後、お財布やポーチなど、普段身につけているものの中に入れます。": "Circle the lead coins and red thread clockwise three times over the incense burner, then place them in your wallet, pouch, or something else you carry with you every day.",
    "金紙を月下老人に向けて3度礼拝した後、事務員の指示に従って燃やします。": "Bow three times toward Yue Lao holding the joss paper, then burn it as the staff direct.",
    "事務員からティーバッグを受け取り、お供え済みの喜糖をお茶請けにいただきます。健康と婚姻について、神仏の加護を祈ります。": "Receive a tea bag from the staff and enjoy the offered wedding candies with your tea, praying for the gods' protection over your health and marriage.",
    "婚姻が成就したら、花束と5種類の果物、喜糖か喜餅を一箱持参して、月下老人にお礼参りをしましょう。": "When your marriage is fulfilled, return to thank Yue Lao, bringing a bouquet, five kinds of fruit, and a box of wedding candies or wedding cakes."
  };
EN["翻訳は参考用です。内容に相違がある場合は、繁体字中国語版を正とします。"] = "Translations are provided for reference only. In case of any discrepancy, the Traditional Chinese version prevails.";
  ZH["翻訳は参考用です。内容に相違がある場合は、繁体字中国語版を正とします。"] = "";
  KO["翻訳は参考用です。内容に相違がある場合は、繁体字中国語版を正とします。"] = "번역은 참고용입니다. 내용이 다를 경우 번체 중국어 원문을 기준으로 합니다.";
  MY["翻訳は参考用です。内容に相違がある場合は、繁体字中国語版を正とします。"] = "ဘာသာပြန်ချက်များသည် အကိုးအကားအတွက်သာ ဖြစ်ပါသည်။ ကွဲလွဲမှုရှိပါက ရိုးရာတရုတ် (繁體中文) မူရင်းကိုသာ အတည်ပြုပါသည်။";
  EN["光明燈をお供えする人だけが、ご加護を受けることができるのですか?お金がない場合、どうすれば良いのですか?"] = "Can only those who offer a Guangming Lamp receive divine protection? What if I have no money?";
  ZH["光明燈をお供えする人だけが、ご加護を受けることができるのですか?お金がない場合、どうすれば良いのですか?"] = "只有供奉光明燈的人才能得到庇佑嗎？如果沒有錢，該怎麼辦？";
  KO["光明燈をお供えする人だけが、ご加護を受けることができるのですか?お金がない場合、どうすれば良いのですか?"] = "광명등을 올린 사람만 가호를 받을 수 있나요? 돈이 없을 때는 어떻게 해야 하나요?";
  MY["光明燈をお供えする人だけが、ご加護を受けることができるのですか?お金がない場合、どうすれば良いのですか?"] = "နာမည်ရေးထားသော မီးအိမ်ကို တစ်နှစ်လုံး ထွန်းထားသူများသာ ကာကွယ်စောင့်ရှောက်မှု ရနိုင်ပါသလား။ ပိုက်ဆံမရှိရင် ဘယ်လိုလုပ်ရမလဲ။";
  ZH["済公道場"]="濟公道場"; ZH["別棟"]="別棟"; ZH["濟公道場 · 東京濟佛慈悲道場主神"]="濟公道場 · 東京濟佛慈悲道場主神"; ZH["濟公道場 · 濟公道場陪祀神"]="濟公道場 · 濟公道場陪祀神";
  KO["済公道場"]="제전도장"; KO["別棟"]="별동"; KO["濟公道場 · 東京濟佛慈悲道場主神"]="제전도장 · 도쿄 제불자비도장 주신"; KO["濟公道場 · 濟公道場陪祀神"]="제전도장 · 배사신";
  MY["済公道場"]="ကျီကုန်းခန်းမ"; MY["別棟"]="အဆောက်အအုံခွဲ"; MY["濟公道場 · 東京濟佛慈悲道場主神"]="ကျီကုန်းခန်းမ · တိုကျိုရှိ အဓိကနတ်ဘုရား"; MY["濟公道場 · 濟公道場陪祀神"]="ကျီကုန်းခန်းမ · အတူတကွ ပူဇော်ထားသော နတ်ဘုရား";
  EN["済公道場"]="Jigong Hall"; EN["別棟"]="Annex"; EN["濟公道場 · 東京濟佛慈悲道場主神"]="Jigong Hall · Main Deity of the Tokyo Jifo Cíbei Hall"; EN["濟公道場 · 濟公道場陪祀神"]="Jigong Hall · Attendant Deity";
  ZH["媽祖は、福建・湄洲島に生まれた林黙娘が原型とされ、海の守護神として千年にわたり信仰されてきました。台湾では各地の廟で祀られ、顔の色によって金面・粉面・黒面と呼ばれます。金は神聖さ、粉は人の肌に近い穏やかさ、黒は長年の香煙に燻された威厳を表し、同じ媽祖でも廟ごとの歴史と祈りの形が込められています。"]="媽祖娘娘相傳是福建湄洲島的林默娘，千年來被尊為海上的守護神。台灣各地廟宇供奉的媽祖，依面容顏色分為金面、粉面與黑面：金面象徵神聖莊嚴，粉面如人的肌膚般親切溫和，黑面則是長年香火薰陶出的威嚴。同樣是媽祖，每一尊都承載著各廟的歷史與信眾的祈願。";
  KO["媽祖は、福建・湄洲島に生まれた林黙娘が原型とされ、海の守護神として千年にわたり信仰されてきました。台湾では各地の廟で祀られ、顔の色によって金面・粉面・黒面と呼ばれます。金は神聖さ、粉は人の肌に近い穏やかさ、黒は長年の香煙に燻された威厳を表し、同じ媽祖でも廟ごとの歴史と祈りの形が込められています。"]="마조는 푸젠 메이저우섬에서 태어난 린모냥이 원형으로, 천 년에 걸쳐 바다의 수호신으로 신앙되어 왔습니다. 대만 각지의 사묘에서는 얼굴빛에 따라 금면·분면·흑면이라 부릅니다. 금빛은 신성함을, 분홍빛은 사람의 살결에 가까운 온화함을, 검은빛은 오랜 향연에 그을린 위엄을 나타내며, 같은 마조라도 사묘마다의 역사와 기원의 모습이 담겨 있습니다.";
  MY["媽祖は、福建・湄洲島に生まれた林黙娘が原型とされ、海の守護神として千年にわたり信仰されてきました。台湾では各地の廟で祀られ、顔の色によって金面・粉面・黒面と呼ばれます。金は神聖さ、粉は人の肌に近い穏やかさ、黒は長年の香煙に燻された威厳を表し、同じ媽祖でも廟ごとの歴史と祈りの形が込められています。"]="မာဇူသည် ဖူကျန့်ပြည်နယ် မေကျိုးကျွန်းတွင် မွေးဖွားခဲ့သော လင်မိုညန်မှ ဆင်းသက်လာသည်ဟု ဆိုကြပြီး နှစ်ပေါင်းတစ်ထောင်ကျော် ပင်လယ်၏ အစောင့်အရှောက်နတ်အဖြစ် ကိုးကွယ်ခဲ့ကြသည်။ ထိုင်ဝမ်ရှိ ကျောင်းများတွင် မျက်နှာအရောင်အလိုက် ရွှေမျက်နှာ၊ ပန်းရောင်မျက်နှာနှင့် အနက်ရောင်မျက်နှာဟု ခေါ်ကြသည်။ ရွှေရောင်သည် သန့်ရှင်းမြင့်မြတ်မှုကို၊ ပန်းရောင်သည် လူ့အသားအရေနှင့် နီးစပ်သော နူးညံ့မှုကို၊ အနက်ရောင်သည် နှစ်ပေါင်းများစွာ အမွှေးတိုင်မီးခိုးကြောင့် ဖြစ်လာသော ခန့်ညားမှုကို ကိုယ်စားပြုပြီး မာဇူတစ်ပါးတည်းပင် ဖြစ်သော်လည်း ကျောင်းတစ်ခုချင်းစီ၏ သမိုင်းနှင့် ဆုတောင်းပုံများ ပါဝင်နေသည်။";
  EN["媽祖は、福建・湄洲島に生まれた林黙娘が原型とされ、海の守護神として千年にわたり信仰されてきました。台湾では各地の廟で祀られ、顔の色によって金面・粉面・黒面と呼ばれます。金は神聖さ、粉は人の肌に近い穏やかさ、黒は長年の香煙に燻された威厳を表し、同じ媽祖でも廟ごとの歴史と祈りの形が込められています。"]="Mazu is said to be modelled on Lin Moniang, born on Meizhou Island in Fujian, and has been worshipped for a thousand years as guardian of the sea. In temples across Taiwan she is known by the colour of her face — gold, pink, or black. Gold signifies sacredness, pink a gentle closeness to human skin, and black the majesty darkened by years of incense smoke; the same goddess, yet each temple's history and prayers are embodied in her image.";
  ZH["海の守護神、媽祖。"]="海上的守護神——媽祖娘娘。"; ZH["福建・湄洲島に生まれた林黙娘が原型とされ、千年にわたり信仰されてきました。台湾では各地の廟で祀られ、顔の色によって金面・粉面・黒面と呼ばれます。"]="相傳她是福建湄洲島的林默娘，千年來深受信眾敬仰。台灣各地廟宇供奉的媽祖，依面容顏色分為金面、粉面與黑面。"; ZH["金は神聖さ、粉は人の肌に近い穏やかさ、黒は長年の香煙に燻された威厳を表し、同じ媽祖でも廟ごとの歴史と祈りの形が込められています。"]="金面象徵神聖莊嚴，粉面如人的肌膚般親切溫和，黑面則是長年香火薰陶出的威嚴。同樣是媽祖，每一尊都承載著各廟的歷史與信眾的祈願。";
  KO["海の守護神、媽祖。"]="바다의 수호신, 마조."; KO["福建・湄洲島に生まれた林黙娘が原型とされ、千年にわたり信仰されてきました。台湾では各地の廟で祀られ、顔の色によって金面・粉面・黒面と呼ばれます。"]="푸젠 메이저우섬에서 태어난 린모냥이 원형으로, 천 년에 걸쳐 신앙되어 왔습니다. 대만 각지의 사묘에서는 얼굴빛에 따라 금면·분면·흑면이라 부릅니다."; KO["金は神聖さ、粉は人の肌に近い穏やかさ、黒は長年の香煙に燻された威厳を表し、同じ媽祖でも廟ごとの歴史と祈りの形が込められています。"]="금빛은 신성함을, 분홍빛은 사람의 살결에 가까운 온화함을, 검은빛은 오랜 향연에 그을린 위엄을 나타내며, 같은 마조라도 사묘마다의 역사와 기원의 모습이 담겨 있습니다.";
  MY["海の守護神、媽祖。"]="ပင်လယ်၏ အစောင့်အရှောက်နတ် မာဇူ။"; MY["福建・湄洲島に生まれた林黙娘が原型とされ、千年にわたり信仰されてきました。台湾では各地の廟で祀られ、顔の色によって金面・粉面・黒面と呼ばれます。"]="ဖူကျန့်ပြည်နယ် မေကျိုးကျွန်းတွင် မွေးဖွားခဲ့သော လင်မိုညန်မှ ဆင်းသက်လာသည်ဟု ဆိုကြပြီး နှစ်ပေါင်းတစ်ထောင်ကျော် ကိုးကွယ်ခဲ့ကြသည်။ ထိုင်ဝမ်ရှိ ကျောင်းများတွင် မျက်နှာအရောင်အလိုက် ရွှေမျက်နှာ၊ ပန်းရောင်မျက်နှာနှင့် အနက်ရောင်မျက်နှာဟု ခေါ်ကြသည်။"; MY["金は神聖さ、粉は人の肌に近い穏やかさ、黒は長年の香煙に燻された威厳を表し、同じ媽祖でも廟ごとの歴史と祈りの形が込められています。"]="ရွှေရောင်သည် သန့်ရှင်းမြင့်မြတ်မှုကို၊ ပန်းရောင်သည် လူ့အသားအရေနှင့် နီးစပ်သော နူးညံ့မှုကို၊ အနက်ရောင်သည် နှစ်ပေါင်းများစွာ အမွှေးတိုင်မီးခိုးကြောင့် ဖြစ်လာသော ခန့်ညားမှုကို ကိုယ်စားပြုပြီး မာဇူတစ်ပါးတည်းပင် ဖြစ်သော်လည်း ကျောင်းတစ်ခုချင်းစီ၏ သမိုင်းနှင့် ဆုတောင်းပုံများ ပါဝင်နေသည်။";
  EN["海の守護神、媽祖。"]="Mazu, Guardian of the Sea."; EN["福建・湄洲島に生まれた林黙娘が原型とされ、千年にわたり信仰されてきました。台湾では各地の廟で祀られ、顔の色によって金面・粉面・黒面と呼ばれます。"]="She is said to be modelled on Lin Moniang, born on Meizhou Island in Fujian, and has been worshipped for a thousand years. In temples across Taiwan she is known by the colour of her face — gold, pink, or black."; EN["金は神聖さ、粉は人の肌に近い穏やかさ、黒は長年の香煙に燻された威厳を表し、同じ媽祖でも廟ごとの歴史と祈りの形が込められています。"]="Gold signifies sacredness, pink a gentle closeness to human skin, and black the majesty darkened by years of incense smoke; the same goddess, yet each temple's history and prayers are embodied in her image.";
  ZH["原型は、北宋の時代に福建・湄洲島の漁村に生まれた林黙娘とされます。幼い頃から聡明で、成長してからは海の天候を読み、船の安全を祈り、遭難した人々を助けたと伝えられます。二十八歳で亡くなった後も、その霊は海を守り続けると信じられ、やがて「天上聖母」として祀られるようになりました。台湾では各地の廟で祀られ、顔の色によって金面・粉面・黒面と呼ばれます。"]="媽祖娘娘的原型，相傳是北宋時期出生於福建湄洲島漁村的林默娘。她自幼聰慧，長大後能觀天象、預知海上的風浪，為出海的船隻祈福，也曾救助遇難的人們。二十八歲辭世後，人們相信她的靈仍守護著海洋，逐漸被尊奉為「天上聖母」。台灣各地廟宇供奉的媽祖，依面容顏色分為金面、粉面與黑面。";
  KO["原型は、北宋の時代に福建・湄洲島の漁村に生まれた林黙娘とされます。幼い頃から聡明で、成長してからは海の天候を読み、船の安全を祈り、遭難した人々を助けたと伝えられます。二十八歳で亡くなった後も、その霊は海を守り続けると信じられ、やがて「天上聖母」として祀られるようになりました。台湾では各地の廟で祀られ、顔の色によって金面・粉面・黒面と呼ばれます。"]="원형은 북송 시대 푸젠 메이저우섬의 어촌에서 태어난 린모냥으로 여겨집니다. 어릴 때부터 총명했고, 자라서는 바다의 날씨를 읽어 배의 안전을 기원하고 조난당한 사람들을 도왔다고 전해집니다. 스물여덟 살에 세상을 떠난 뒤에도 그 영혼이 바다를 지킨다고 믿어져, 이윽고 '천상성모'로 모셔지게 되었습니다. 대만 각지의 사묘에서는 얼굴빛에 따라 금면·분면·흑면이라 부릅니다.";
  MY["原型は、北宋の時代に福建・湄洲島の漁村に生まれた林黙娘とされます。幼い頃から聡明で、成長してからは海の天候を読み、船の安全を祈り、遭難した人々を助けたと伝えられます。二十八歳で亡くなった後も、その霊は海を守り続けると信じられ、やがて「天上聖母」として祀られるようになりました。台湾では各地の廟で祀られ、顔の色によって金面・粉面・黒面と呼ばれます。"]="မာဇူ၏ မူလပုံစံမှာ မြောက်ပိုင်းဆုန်းခေတ်တွင် ဖူကျန့်ပြည်နယ် မေကျိုးကျွန်း တံငါရွာတွင် မွေးဖွားခဲ့သော လင်မိုညန်ဖြစ်သည်ဟု ဆိုကြသည်။ ငယ်စဉ်ကတည်းက ဉာဏ်ရည်ထက်မြက်ပြီး ကြီးပြင်းလာသောအခါ ပင်လယ်ရာသီဥတုကို ခန့်မှန်းနိုင်ကာ သင်္ဘောများ ဘေးကင်းရန် ဆုတောင်းပေးပြီး ဒုက္ခရောက်သူများကို ကူညီခဲ့သည်ဟု ဆိုကြသည်။ အသက် ၂၈ နှစ်တွင် ကွယ်လွန်ပြီးနောက်လည်း သူမ၏ ဝိညာဉ်သည် ပင်လယ်ကို ဆက်လက်စောင့်ရှောက်နေသည်ဟု ယုံကြည်ကြပြီး နောက်ပိုင်းတွင် 'ကောင်းကင်ဘုံ၏ သန့်ရှင်းသော မိခင်' အဖြစ် ပူဇော်လာကြသည်။ ထိုင်ဝမ်ရှိ ကျောင်းများတွင် မျက်နှာအရောင်အလိုက် ရွှေမျက်နှာ၊ ပန်းရောင်မျက်နှာနှင့် အနက်ရောင်မျက်နှာဟု ခေါ်ကြသည်။";
  EN["原型は、北宋の時代に福建・湄洲島の漁村に生まれた林黙娘とされます。幼い頃から聡明で、成長してからは海の天候を読み、船の安全を祈り、遭難した人々を助けたと伝えられます。二十八歳で亡くなった後も、その霊は海を守り続けると信じられ、やがて「天上聖母」として祀られるようになりました。台湾では各地の廟で祀られ、顔の色によって金面・粉面・黒面と呼ばれます。"]="She is modelled on Lin Moniang, born in a fishing village on Meizhou Island, Fujian, during the Northern Song dynasty. Clever from childhood, she grew up able to read the weather at sea, prayed for the safety of boats, and rescued people in distress. After her death at twenty-eight, people believed her spirit still watched over the sea, and she came to be worshipped as the Heavenly Holy Mother. In temples across Taiwan she is known by the colour of her face — gold, pink, or black.";
  ZH["体験をご希望の方は、廟のスタッフへ直接お声がけください。"]="若想親自體驗，歡迎直接向廟方工作人員詢問。";
  KO["体験をご希望の方は、廟のスタッフへ直接お声がけください。"]="체험을 원하시면 사묘 직원에게 직접 문의해 주세요.";
  MY["体験をご希望の方は、廟のスタッフへ直接お声がけください。"]="ကိုယ်တိုင် ပါဝင်လိုပါက ကျောင်းဝန်ထမ်းများထံ တိုက်ရိုက် မေးမြန်းနိုင်ပါသည်။";
  EN["体験をご希望の方は、廟のスタッフへ直接お声がけください。"]="If you would like to take part, please ask a member of the temple staff.";
  apply(document.documentElement.dataset.lang);
  var btns = document.querySelectorAll('.lang-switch');
  btns.forEach(function (btn) {
  btn.addEventListener('click', function (ev) {
    var span = ev.target.closest('[data-set-lang]');
    var next = span ? span.dataset.setLang
      : (document.documentElement.dataset.lang === 'zh-TW' ? 'ja' : 'zh-TW');
    if (next === document.documentElement.dataset.lang) return;
    document.documentElement.dataset.lang = next;
    document.documentElement.lang = next;
    try { sessionStorage.setItem('maso-lang-once', next); } catch (e) {}
    /* The menu switch reloads the page in the new
       language (the user, 2026-12-16); the footer
       switch swaps in place. */
    if (btn.classList.contains('lang-switch-menu')) {
      location.reload();
      return;
    }
    apply(next);
  });
  });
})();
document.querySelectorAll('.fp-switch').forEach(function(box){
  var slides=box.querySelectorAll('.fp-slide'),cap=box.querySelector('.fp-caption'),i=0;
  function show(n){i=(n+slides.length)%slides.length;box.querySelector('.fp-track').style.transform='translateX('+(-100*i)+'%)';if(cap)cap.textContent=slides[i].alt;}
  box.querySelector('.fp-prev').addEventListener('click',function(){show(i-1)});
  box.querySelector('.fp-next').addEventListener('click',function(){show(i+1)});
});

/* Audio play buttons (zh-TW gods page): one per deity,
   injected beside the name; audio files to be wired later
   via data-audio. */
document.querySelectorAll('.god-name').forEach(function(name,idx){
  var head=name.parentElement;
  if(!head||head.querySelector('.god-audio'))return;
  var btn=document.createElement('button');
  btn.type='button';btn.className='god-audio';
  btn.setAttribute('aria-label','聆聽神明故事');
  btn.innerHTML='<span class="god-audio-fill"></span><span class="god-audio-circle"><span class="god-audio-tri"></span></span><span class="god-audio-label">聆聽神明故事</span>';
  var timer=null,prog=0;
  btn.addEventListener('click',function(){
    if(idx===0)return;
    var playing=btn.classList.toggle('playing');
    if(playing){timer=setInterval(function(){prog=Math.min(100,prog+0.2);btn.style.setProperty('--p',prog+'%');if(prog>=100){clearInterval(timer);btn.classList.remove('playing');prog=0;btn.style.setProperty('--p','0%');}},100);}
    else clearInterval(timer);
  });
  head.appendChild(btn);
});
(function(){var t=document.querySelector('.god-tag'),d=document.querySelector('.gd5');if(t&&d){d.appendChild(t);t.style.position='static';t.style.display='inline-block';t.style.marginTop='18px';}})();
(function(){var b=document.querySelectorAll('.god-audio')[0];if(!b)return;var a=new Audio('assets/audio/god01-guansheng.mp3');a.preload='none';
b.addEventListener('click',function(){if(a.paused){a.play();b.classList.add('playing')}else{a.pause();b.classList.remove('playing')}});
a.addEventListener('timeupdate',function(){if(a.duration)b.style.setProperty('--p',(a.currentTime/a.duration*100)+'%')});
a.addEventListener('ended',function(){b.classList.remove('playing');b.style.setProperty('--p','0%')});})();
