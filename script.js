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
