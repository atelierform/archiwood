/* =========================================================
   ARCHIWOOD — interactions
   one scroll engine drives: hero camera, horizontal reel,
   reveals, tilt, magnetic buttons, cursor, configurator
   ========================================================= */
(function () {
  'use strict';

  var doc = document, root = doc.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia('(hover:hover) and (pointer:fine)').matches;
  var WA = 'https://wa.me/201043016016';

  var toAr = function (n) { return String(n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; }); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var $ = function (s, c) { return (c || doc).querySelector(s); };
  var $$ = function (s, c) { return [].slice.call((c || doc).querySelectorAll(s)); };

  function webglOK() {
    try {
      var c = doc.createElement('canvas');
      return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
    } catch (e) { return false; }
  }

  /* =========================================================
     1. intro curtain
     ========================================================= */
  var intro = $('#intro');
  function endIntro() {
    if (!intro || intro.classList.contains('is-done')) return;
    intro.classList.add('is-done');
    doc.body.classList.add('is-ready');
    setTimeout(function () { if (intro && intro.parentNode) intro.parentNode.removeChild(intro); }, 1400);
  }
  if (intro) {
    var t0 = setTimeout(endIntro, 1100);
    if (doc.fonts && doc.fonts.ready) {
      doc.fonts.ready.then(function () { clearTimeout(t0); setTimeout(endIntro, 220); });
    }
    window.addEventListener('load', function () { setTimeout(endIntro, 400); });
  } else {
    doc.body.classList.add('is-ready');
  }

  /* =========================================================
     2. cursor
     ========================================================= */
  var cur = $('#cursor');
  var curRing = cur && $('.cursor__ring', cur);
  var curLabel = cur && $('.cursor__label', cur);
  var ptr = { x: window.innerWidth / 2, y: window.innerHeight / 2, rx: 0, ry: 0, seen: false };
  if (cur && fine) {
    ptr.rx = ptr.x; ptr.ry = ptr.y;
    window.addEventListener('pointermove', function (e) {
      ptr.x = e.clientX; ptr.y = e.clientY;
      if (!ptr.seen) { ptr.seen = true; ptr.rx = ptr.x; ptr.ry = ptr.y; cur.classList.add('is-on'); }
      var el = e.target.closest ? e.target.closest('[data-cursor]') : null;
      if (el) {
        cur.classList.add('is-big');
        var txt = el.getAttribute('data-cursor');
        if (curLabel) curLabel.textContent = txt === 'drag' ? 'اسحب' : txt;
      } else {
        cur.classList.remove('is-big');
        if (curLabel) curLabel.textContent = '';
      }
    }, { passive: true });
    doc.addEventListener('pointerleave', function () { cur.classList.remove('is-on'); });
    doc.addEventListener('pointerenter', function () { if (ptr.seen) cur.classList.add('is-on'); });
  }

  /* =========================================================
     3. magnetic elements
     ========================================================= */
  var magnets = $$('[data-magnet]');
  if (fine && magnets.length) {
    magnets.forEach(function (el) {
      var st = { x: 0, y: 0, tx: 0, ty: 0 };
      el.__mag = st;
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        var dx = e.clientX - (r.left + r.width / 2);
        var dy = e.clientY - (r.top + r.height / 2);
        st.tx = clamp(dx * 0.22, -14, 14);
        st.ty = clamp(dy * 0.22, -10, 10);
      });
      el.addEventListener('pointerleave', function () { st.tx = 0; st.ty = 0; });
    });
  }

  /* =========================================================
     4. reveals
     ========================================================= */
  var revealEls = $$('[data-reveal]');
  revealEls.forEach(function (el) {
    var d = el.getAttribute('data-reveal-delay');
    if (d) el.style.setProperty('--d', d + 'ms');
  });
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add('in'); });
  }

  /* =========================================================
     5. 3D rooms
     ========================================================= */
  /* the rooms are built later, after the poster and the type have painted.
     Until then the composed poster is the first screen and three.js is only
     a preload, so nothing on the page waits for it. */
  var has3D = webglOK();
  var heroRoom = null, labRoom = null, primeLab = null;

  if (!has3D) root.classList.add('no-3d');

  /* =========================================================
     6. scroll engine
     ========================================================= */
  var nav = $('#nav');
  var bar = $('#progressBar');
  var floatwa = $('#floatwa');
  var heroPin = $('#heroPin');
  var worksPin = $('#works');
  var rail = $('#rail');
  var track = $('#railTrack');
  var railCount = $('#railCount');
  var cards = $$('.work');
  var heroDim = $('#heroDim');

  var S = { y: 0, hero: 0, heroS: 0, rail: 0, railS: 0, vel: 0, last: 0, active: false };

  function measure() {
    S.y = window.pageYOffset || root.scrollTop;
    if (nav) nav.classList.toggle('is-stuck', S.y > 40);
    if (floatwa) floatwa.classList.toggle('is-on', S.y > window.innerHeight * 0.8);
    if (bar) {
      var h = doc.documentElement.scrollHeight - window.innerHeight;
      bar.style.transform = 'scaleX(' + (h > 0 ? clamp(S.y / h, 0, 1) : 0) + ')';
    }
    if (heroPin) {
      var r = heroPin.getBoundingClientRect();
      var total = r.height - window.innerHeight;
      S.hero = total > 0 ? clamp(-r.top / total, 0, 1) : 0;
    }
    if (worksPin && rail) {
      var wr = worksPin.getBoundingClientRect();
      var wt = wr.height - window.innerHeight;
      S.rail = wt > 0 ? clamp(-wr.top / wt, 0, 1) : 0;
    }
  }

  var pinnedRail = window.matchMedia('(min-width:900px)');

  function paint() {
    /* hero camera */
    S.heroS = lerp(S.heroS, S.hero, reduce ? 1 : 0.12);
    if (heroRoom) heroRoom.setProgress(S.heroS);
    if (heroDim) heroDim.style.opacity = String(clamp((S.heroS - 0.25) * 2.4, 0, 1));

    /* horizontal reel */
    if (rail && track && pinnedRail.matches) {
      var max = track.scrollWidth - rail.clientWidth;
      S.railS = lerp(S.railS, S.rail, reduce ? 1 : 0.14);
      track.style.transform = 'translate3d(' + (S.railS * max).toFixed(1) + 'px,0,0)';
      if (railCount && cards.length) {
        var i = Math.round(S.railS * (cards.length - 1));
        railCount.textContent = toAr(Math.min(cards.length, i + 1)) + ' / ' + toAr(cards.length);
      }
      /* cards ease up as they cross the middle */
      var mid = window.innerWidth / 2;
      var rects = cards.map(function (c) { return c.getBoundingClientRect(); });
      cards.forEach(function (c, k) {
        var r = rects[k];
        var d = clamp(Math.abs((r.left + r.width / 2) - mid) / window.innerWidth, 0, 1);
        c.style.setProperty('--dim', (0.42 + (1 - d) * 0.58).toFixed(3));
      });
    }

    /* magnetics */
    for (var m = 0; m < magnets.length; m++) {
      var el = magnets[m], st = el.__mag;
      if (!st) continue;
      st.x = lerp(st.x, st.tx, 0.16);
      st.y = lerp(st.y, st.ty, 0.16);
      if (Math.abs(st.x) > 0.05 || Math.abs(st.y) > 0.05) {
        el.style.transform = 'translate3d(' + st.x.toFixed(2) + 'px,' + st.y.toFixed(2) + 'px,0)';
      } else if (el.style.transform) {
        el.style.transform = '';
      }
    }

    /* cursor */
    if (cur && ptr.seen) {
      ptr.rx = lerp(ptr.rx, ptr.x, 0.2);
      ptr.ry = lerp(ptr.ry, ptr.y, 0.2);
      cur.style.transform = 'translate3d(' + ptr.rx.toFixed(1) + 'px,' + ptr.ry.toFixed(1) + 'px,0)';
    }

    if (labRoom) labRoom.renderOnce && 0;
  }

  var running = false;
  function loop() {
    if (!running) return;
    requestAnimationFrame(loop);
    measure();
    paint();
    var moving = Math.abs(S.hero - S.heroS) > 0.0008 ||
      Math.abs(S.rail - S.railS) > 0.0008 ||
      (ptr.seen && (Math.abs(ptr.x - ptr.rx) > 0.4 || Math.abs(ptr.y - ptr.ry) > 0.4)) ||
      magnets.some(function (e) { return e.__mag && (Math.abs(e.__mag.x - e.__mag.tx) > 0.05 || Math.abs(e.__mag.y - e.__mag.ty) > 0.05); });
    if (!moving) {
      S.idle = (S.idle || 0) + 1;
      if (S.idle > 90) { running = false; }
    } else { S.idle = 0; }
  }
  function kick() {
    if (!running) { running = true; S.idle = 0; requestAnimationFrame(loop); }
  }
  window.addEventListener('scroll', kick, { passive: true });
  window.addEventListener('resize', function () { kick(); }, { passive: true });
  window.addEventListener('pointermove', function () { if (fine) kick(); }, { passive: true });
  measure(); paint(); kick();

  /* =========================================================
     7. hero 3D lazy start + pointer parallax already in scene
     ========================================================= */

  /* =========================================================
     8. tilt on frames + lens
     ========================================================= */
  if (fine) {
    $$('.work__frame').forEach(function (frame) {
      var img = $('img', frame);
      var lens = $('.work__lens', frame);
      var card = frame.closest('.work');
      frame.addEventListener('pointermove', function (e) {
        var r = frame.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width;
        var y = (e.clientY - r.top) / r.height;
        frame.style.setProperty('--ry', ((x - 0.5) * 9).toFixed(2) + 'deg');
        frame.style.setProperty('--rx', ((0.5 - y) * 7).toFixed(2) + 'deg');
        frame.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
        frame.style.setProperty('--my', (y * 100).toFixed(1) + '%');
        if (lens && img) {
          lens.style.backgroundImage = 'url("' + img.getAttribute('src') + '")';
          lens.style.left = (x * 100) + '%';
          lens.style.top = (y * 100) + '%';
          frame.classList.add('is-lens');
        }
      });
      frame.addEventListener('pointerleave', function () {
        frame.style.setProperty('--ry', '0deg');
        frame.style.setProperty('--rx', '0deg');
        frame.classList.remove('is-lens');
      });
      if (card) card.setAttribute('data-cursor', 'view');
    });
  }

  /* =========================================================
     9. works data + modal
     ========================================================= */
  var WORKS = {
    w1: { title: 'فرحين بما آتاهم الله من فضله', size: '١٦٠ × ٨٠ سم', mat: 'معجون وقماش وألوان أكريليك وخط عربي على خشب', type: 'خط عربي · آل عمران ١٧٠', img: 'assets/img/work-01.jpg' },
    w2: { title: 'سورة الفلق كاملة', size: '١٣٠ × ٩٠ سم', mat: 'معجون وألوان أكريليك وأجزاء خط عربي فضي على خشب', type: 'خط عربي', img: 'assets/img/work-02.jpg' },
    w3: { title: 'ملمس مموّج ونقشة استنسل', size: '١٢٠ × ٨٠ سم', mat: 'معجون وقماش وألوان أكريليك وأجزاء خط عربي', type: 'ملمس وخط عربي', img: 'assets/img/work-03.jpg' },
    w4: { title: 'تجريد جاف', size: '١٦٠ × ١٢٠ سم', mat: 'معجون وألوان أكريليك على خشب بإطار خشب صنوبر', type: 'تجريد ملموس', img: 'assets/img/work-04.jpg' },
    w5: { title: 'فالله خير حافظًا', size: '١٢٠ × ٨٠ سم', mat: 'معجون وقماش وألوان أكريليك وخط ذهبي على MDF', type: 'خط عربي · يوسف ٦٤', img: 'assets/img/work-05.jpg' },
    w6: { title: 'فالله خير حافظًا بالطول', size: '١٢٠ × ٨٠ سم', mat: 'معجون وقماش وألوان أكريليك وخط ذهبي', type: 'خط عربي · يوسف ٦٤', img: 'assets/img/work-06.jpg' },
    w7: { title: 'خط عربي على ملمس فضي', size: '٢ × ١٫٢ م', mat: 'معجون وقماش وألوان أكريليك وأجزاء خط عربي على خشب', type: 'خط عربي', img: 'assets/img/work-07.jpg' }
  };
  var ORDER = ['w7', 'w6', 'w1', 'w2', 'w4', 'w3', 'w5'];

  var modal = $('#modal');
  var mImg = $('#modalImg'), mTitle = $('#modalTitle'), mSize = $('#modalSize'),
    mMat = $('#modalMat'), mType = $('#modalType'), mCount = $('#modalCount'),
    mWa = $('#modalWa'), mPrev = $('#modalPrev'), mNext = $('#modalNext');
  var current = 0, lastFocus = null;

  function waLink(w) {
    var msg = 'أهلاً أركيوود، عندي طلب لوحة:\n• القطعة: ' + w.title +
      '\n• المقاس: ' + w.size + '\nممكن التفاصيل؟';
    return WA + '?text=' + encodeURIComponent(msg);
  }

  function paintModal(i) {
    var w = WORKS[ORDER[i]];
    if (!w) return;
    current = i;
    mImg.src = w.img;
    mImg.alt = w.title + '، لوحة يدوية من أركيوود';
    mTitle.textContent = w.title;
    mSize.textContent = w.size;
    mMat.textContent = w.mat;
    mType.textContent = w.type;
    mCount.textContent = toAr(i + 1) + ' / ' + toAr(ORDER.length);
    mWa.href = waLink(w);
  }

  function openModal(id) {
    var i = ORDER.indexOf(id);
    if (i < 0 || !modal) return;
    lastFocus = doc.activeElement;
    paintModal(i);
    modal.hidden = false;
    requestAnimationFrame(function () { modal.classList.add('is-open'); });
    doc.body.classList.add('is-locked');
    var c = $('.modal__close', modal);
    if (c) c.focus();
  }
  function closeModal() {
    if (!modal || modal.hidden) return;
    modal.classList.remove('is-open');
    setTimeout(function () {
      modal.hidden = true;
      doc.body.classList.remove('is-locked');
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }, 320);
  }

  cards.forEach(function (btn) {
    btn.addEventListener('click', function (e) {
      if (btn.__dragged) { btn.__dragged = false; return; }
      openModal(btn.getAttribute('data-work'));
    });
  });
  if (modal) {
    $$('[data-close]', modal).forEach(function (el) { el.addEventListener('click', closeModal); });
    if (mPrev) mPrev.addEventListener('click', function () { paintModal((current - 1 + ORDER.length) % ORDER.length); });
    if (mNext) mNext.addEventListener('click', function () { paintModal((current + 1) % ORDER.length); });
    doc.addEventListener('keydown', function (e) {
      if (modal.hidden) return;
      if (e.key === 'Escape') closeModal();
      if (e.key === 'ArrowLeft') paintModal((current + 1) % ORDER.length);
      if (e.key === 'ArrowRight') paintModal((current - 1 + ORDER.length) % ORDER.length);
    });
  }

  /* drag-vs-tap guard on the native (mobile) reel */
  if (rail) {
    var downX = 0, downY = 0, downT = 0;
    rail.addEventListener('pointerdown', function (e) { downX = e.clientX; downY = e.clientY; downT = Date.now(); }, { passive: true });
    rail.addEventListener('pointerup', function (e) {
      var moved = Math.abs(e.clientX - downX) > 10 || Math.abs(e.clientY - downY) > 10;
      if (moved && Date.now() - downT < 900) {
        var card = e.target.closest ? e.target.closest('.work') : null;
        if (card) { card.__dragged = true; setTimeout(function () { card.__dragged = false; }, 60); }
      }
    }, { passive: true });
  }

  /* =========================================================
     10. mobile menu
     ========================================================= */
  var burger = $('#burger'), menu = $('#menu');
  function closeMenu() {
    if (!menu || !burger) return;
    menu.hidden = true;
    burger.setAttribute('aria-expanded', 'false');
    doc.body.classList.remove('is-locked');
  }
  if (burger && menu) {
    burger.addEventListener('click', function () {
      var open = burger.getAttribute('aria-expanded') === 'true';
      if (open) { closeMenu(); return; }
      menu.hidden = false;
      burger.setAttribute('aria-expanded', 'true');
      doc.body.classList.add('is-locked');
    });
    $$('[data-menu-close]', menu).forEach(function (a) { a.addEventListener('click', closeMenu); });
  }

  /* =========================================================
     11. wall lab
     ========================================================= */
  var labCanvas = $('#labCanvas');
  var stage = $('#labStage');

  if (stage) {
    var imgEl = $('#labImg');
    var sizeOut = $('#labSize');
    var toneOut = $('#labTone');
    var waOut = $('#labWa');
    var range = $('#sizeRange');
    var lightRange = $('#lightRange');

    var PIECES = [
      { name: 'خط عربي على ملمس فضي', img: 'assets/img/lab-01.jpg', w: 160, h: 80, ar: 160 / 80 },
      { name: 'سورة الفلق', img: 'assets/img/lab-02.jpg', w: 130, h: 90, ar: 130 / 90 },
      { name: 'تجريد جاف', img: 'assets/img/lab-03.jpg', w: 160, h: 120, ar: 160 / 120 },
      { name: 'فالله خير حافظًا', img: 'assets/img/lab-04.jpg', w: 120, h: 80, ar: 120 / 80 },
      { name: 'خط عربي ٢ × ١٫٢ م', img: 'assets/img/lab-05.jpg', w: 200, h: 120, ar: 200 / 120 }
    ];
    var TONES = [
      { name: 'بيج', c: '#E7DDCB', hex: 0xE7DDCB },
      { name: 'أبيض', c: '#F6F1E7', hex: 0xF6F1E7 },
      { name: 'رمادي', c: '#C4C1B8', hex: 0xC4C1B8 },
      { name: 'طيني', c: '#BE8A6C', hex: 0xBE8A6C }
    ];
    var LIGHTS = ['صبح', 'ضهر', 'ليل'];
    var st = { p: 0, t: 0, w: PIECES[0].w, light: 0.5 };

    function hOf(p, w) { return Math.round(w / p.ar); }

    function render() {
      var p = PIECES[st.p];
      var h = hOf(p, st.w);
      sizeOut.textContent = toAr(st.w) + ' × ' + toAr(h) + ' سم';
      toneOut.textContent = 'حيطة ' + TONES[st.t].name;
      stage.style.setProperty('--wall', TONES[st.t].c);
      if (labRoom) {
        labRoom.setWidth(st.w);
        labRoom.setWall(TONES[st.t].hex);
        labRoom.applyLight(st.light);
      } else if (imgEl) {
        imgEl.src = p.img;
        imgEl.style.setProperty('--ar', p.ar);
        stage.style.setProperty('--w', st.w);
      }
      if (lightRange) {
        var li = st.light < 0.34 ? 0 : st.light < 0.67 ? 1 : 2;
        var lOut = $('#lightOut');
        if (lOut) lOut.textContent = LIGHTS[li];
      }
      var msg = 'أهلاً أركيوود، عندي طلب لوحة:\n• القطعة: ' + p.name +
        '\n• المقاس: ' + st.w + ' × ' + h + ' سم\n• لون الحيطة: ' + TONES[st.t].name +
        '\nممكن التفاصيل؟';
      waOut.href = WA + '?text=' + encodeURIComponent(msg);
    }

    $$('#pieceThumbs .thumb').forEach(function (b) {
      b.addEventListener('click', function () {
        $$('#pieceThumbs .thumb').forEach(function (x) { x.classList.remove('is-active'); });
        b.classList.add('is-active');
        st.p = +b.getAttribute('data-piece');
        st.w = PIECES[st.p].w;
        range.value = String(st.w);
        if (labRoom) {
          labRoom.load(PIECES[st.p].img, function (tex) {
            labRoom.setTexture(tex);
            labRoom.setWidth(st.w);
            render();
          });
        }
        render();
      });
    });
    $$('#toneSwatches .tone').forEach(function (b) {
      b.addEventListener('click', function () {
        $$('#toneSwatches .tone').forEach(function (x) { x.classList.remove('is-active'); });
        b.classList.add('is-active');
        st.t = +b.getAttribute('data-tone');
        render();
      });
    });
    range.addEventListener('input', function () { st.w = +range.value; render(); });
    if (lightRange) lightRange.addEventListener('input', function () { st.light = +lightRange.value / 100; render(); });

    primeLab = function () {
      if (!labRoom) return;
      labRoom.load(PIECES[0].img, function (tex) {
        labRoom.setTexture(tex);
        labRoom.setWidth(st.w);
        render();
        /* crossfade from the still to the live room once the piece is on the wall */
        if (stage) requestAnimationFrame(function () { stage.classList.add('is-live'); });
      }, function () {
        /* first piece unavailable: fall back to the composed still, keep the controls live */
        if (stage) { stage.classList.remove('has-3d'); stage.classList.add('no-3d'); }
        labRoom.stop();
        render();
      });
    };
    render();

    /* start the lab room only when it is on screen */
    if (labRoom && 'IntersectionObserver' in window) {
      var lio = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { labRoom.renderOnce(); } });
      }, { rootMargin: '100px' });
      lio.observe(stage);
    }
  }

  /* =========================================================
     12. marquee velocity + footer year
     ========================================================= */
  var mq = $('#marqueeTrack');
  if (mq) {
    var lastY = window.pageYOffset, vel = 0;
    window.addEventListener('scroll', function () {
      var y = window.pageYOffset;
      vel = clamp((y - lastY) * 0.6, -60, 60);
      lastY = y;
      mq.style.setProperty('--vel', vel.toFixed(1));
    }, { passive: true });
  }

  /* =========================================================
     13. smooth anchors (native, offset for the nav)
     ========================================================= */
  $$('a[href^="#"]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var id = a.getAttribute('href');
      if (!id || id === '#') return;
      var t = doc.querySelector(id);
      if (!t) return;
      e.preventDefault();
      var top = t.getBoundingClientRect().top + window.pageYOffset - 20;
      window.scrollTo({ top: top, behavior: reduce ? 'auto' : 'smooth' });
      if (menu && !menu.hidden) closeMenu();
    });
  });

  /* =========================================================
     14. deferred WebGL boot
     three.js is 670 KB. It must never sit between the visitor and
     the first screen, so it is preloaded in the head, injected
     only after the poster has painted, and the rooms crossfade in
     when they are actually ready. If any of it fails, the poster
     stays and the page is still the page.
     ========================================================= */
  function boot3D() {
    if (!has3D || !window.Archiwood3D) { root.classList.add('no-3d'); return; }

    var hero = $('#hero');
    var hc = $('#heroCanvas');
    if (hc) {
      heroRoom = window.Archiwood3D.hero(hc, { src: hc.getAttribute('data-src') || 'assets/img/hero.jpg' });
      if (heroRoom) {
        var waited = 0;
        (function watch() {
          if (heroRoom.painted() && heroRoom.hasPiece()) {
            requestAnimationFrame(function () { if (hero) hero.classList.add('is-live'); });
            return;
          }
          if (waited++ < 900) requestAnimationFrame(watch);
        })();
      } else {
        has3D = false;
        root.classList.add('no-3d');
      }
    }

    if (labCanvas && stage) {
      labRoom = window.Archiwood3D.lab(labCanvas);
      if (labRoom) { if (primeLab) primeLab(); }
      else { stage.classList.add('no-3d'); }
    }
  }

  function inject(src, ok, fail) {
    var el = doc.createElement('script');
    el.src = src;
    el.async = false;
    el.onload = ok;
    el.onerror = fail;
    doc.body.appendChild(el);
  }

  function afterPaint(fn) {
    /* two frames, so the poster and the headline are on screen first */
    if (window.requestAnimationFrame) {
      requestAnimationFrame(function () {
        requestAnimationFrame(function () { setTimeout(fn, 40); });
      });
    } else { setTimeout(fn, 400); }
  }

  if (has3D) {
    afterPaint(function () {
      inject('assets/js/vendor/three.min.js', function () {
        inject('assets/js/scene.js', function () {
          if (window.Archiwood3D) { boot3D(); } else { root.classList.add('no-3d'); }
        }, function () { root.classList.add('no-3d'); });
      }, function () { root.classList.add('no-3d'); });
    });
  }
})();
