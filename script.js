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
    '線香の香りが': '線香的香氣，',
    '神様と人の距離を': '悄悄拉近了人與神明',
    'そっと近づけてくれる': '之間的距離',
    '仏様も、道教の神様も': '佛祖、道教諸神，',
    '海の守り神の媽祖様も': '還有守護海洋的媽祖娘娘——',
    'さまざまな神様が集う': '眾神齊聚一堂，',
    '台湾式の祈りの場所': '一處台式拜拜的所在',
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
    '在東京，也有一座媽祖廟。<br><br>' +
    '媽祖信仰對台灣人並不陌生——<br>' +
    '全台九百多座媽祖廟，<br>' +
    '一千五百萬信眾的心之所向。<br>' +
    '陌生的是這一座：<br>' +
    '旅日華僑盼了三十多年，<br>' +
    '終於在東京落成的媽祖廟。<br>' +
    '在異鄉的日常裡，<br>' +
    '這裡是文化、信仰與人情交會之處，<br>' +
    '也是讓心安頓下來的所在。';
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
    "湾の廟（ビョウ）には、道教や仏教、民間信仰など、さまざまな背景を持つ神様が祀られています。生まれも役割も異なる神様たちが、同じお寺に集まり、人々の願いや暮らしを見守っています。": "灣的廟宇裡，供奉著道教、佛教與民間信仰等不同背景的神明。出身與職掌各異的祂們齊聚同一座廟，守護人們的心願與生活。",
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
    "済公道場": "濟公道場",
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
  function apply(lang) {
    var cardBText = document.querySelector('.card-b .card-center-text');
    if (cardBText) {
      if (!cardBText.dataset.jaHtml) cardBText.dataset.jaHtml = cardBText.innerHTML;
      cardBText.innerHTML = lang === 'zh-TW' ? ZH_CARD_B_TEXT : cardBText.dataset.jaHtml;
    }
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    var node;
    while ((node = walker.nextNode())) {
      if (!originals.has(node)) originals.set(node, node.nodeValue);
      var orig = originals.get(node);
      var key = orig.trim();
      if (lang === 'zh-TW' && ZH[key]) {
        node.nodeValue = orig.replace(key, ZH[key]);
      } else {
        node.nodeValue = orig;
      }
    }
  }
  apply(document.documentElement.dataset.lang);
  var btn = document.querySelector('.lang-switch');
  if (!btn) return;
  btn.addEventListener('click', function () {
    var next = document.documentElement.dataset.lang === 'zh-TW' ? 'ja' : 'zh-TW';
    document.documentElement.dataset.lang = next;
    document.documentElement.lang = next;
    try { localStorage.setItem('maso-lang', next); } catch (e) {}
    apply(next);
  });
})();
