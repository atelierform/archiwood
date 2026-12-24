/* =========================================================
   ARCHIWOOD — WebGL rooms
   three.js r160, vendored locally. No external requests.
   Two rooms: the hero wall (camera flight on scroll) and the
   wall lab (live size / wall tone / light).
   If anything here fails, the CSS layer stays and nothing breaks.
   ========================================================= */
(function () {
  'use strict';

  var THREE = window.THREE;
  if (!THREE) { document.documentElement.classList.add('no-3d'); return; }

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var lowPower = (navigator.hardwareConcurrency || 4) <= 3 || (navigator.deviceMemory || 8) <= 2;

  function lerp(a, b, t) { return a + (b - a) * t; }
  function ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* ---------- procedural plaster (bump) ---------- */
  var plasterTex = null;
  function plaster() {
    if (plasterTex) return plasterTex;
    var S = 512, c = document.createElement('canvas');
    c.width = c.height = S;
    var g = c.getContext('2d');
    var img = g.createImageData(S, S), d = img.data, i;
    for (i = 0; i < d.length; i += 4) {
      var v = 128 + (Math.random() * 30 - 15);
      d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    for (i = 0; i < 110; i++) {
      var r = S * (0.03 + Math.random() * 0.22),
        cx = Math.random() * S, cy = Math.random() * S,
        a = 0.05 + Math.random() * 0.11,
        up = Math.random() > 0.5;
      var grd = g.createRadialGradient(cx, cy, 0, cx, cy, r);
      grd.addColorStop(0, up ? 'rgba(255,255,255,' + a + ')' : 'rgba(0,0,0,' + a + ')');
      grd.addColorStop(1, 'rgba(128,128,128,0)');
      g.fillStyle = grd;
      g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    }
    var t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2.6, 2.6);
    plasterTex = t;
    return t;
  }

  /* ---------- wall light gradient ---------- */
  var wallTex = null;
  function wallGradient() {
    if (wallTex) return wallTex;
    var S = 512, c = document.createElement('canvas');
    c.width = c.height = S;
    var g = c.getContext('2d');
    var grd = g.createRadialGradient(S * 0.34, S * 0.16, S * 0.04, S * 0.42, S * 0.34, S * 1.05);
    grd.addColorStop(0, '#ffffff');
    grd.addColorStop(0.34, '#f4eee2');
    grd.addColorStop(0.68, '#ddd4c2');
    grd.addColorStop(1, '#b9ae99');
    g.fillStyle = grd;
    g.fillRect(0, 0, S, S);
    var t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    wallTex = t;
    return t;
  }

  /* ---------- soft contact shadow ---------- */
  var shadowTex = null;
  function contactShadow() {
    if (shadowTex) return shadowTex;
    var S = 256, c = document.createElement('canvas');
    c.width = c.height = S;
    var g = c.getContext('2d');
    g.clearRect(0, 0, S, S);
    var grd = g.createRadialGradient(S / 2, S / 2, S * 0.02, S / 2, S / 2, S * 0.5);
    grd.addColorStop(0, 'rgba(255,255,255,0.95)');
    grd.addColorStop(0.45, 'rgba(255,255,255,0.72)');
    grd.addColorStop(0.72, 'rgba(255,255,255,0.30)');
    grd.addColorStop(0.9, 'rgba(255,255,255,0.07)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.beginPath();
    g.ellipse(S / 2, S / 2, S / 2, S / 2, 0, 0, Math.PI * 2);
    g.fill();
    var t = new THREE.CanvasTexture(c);
    shadowTex = t;
    return t;
  }

  /* ---------- one room ---------- */
  function createRoom(canvas, cfg) {
    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: canvas, antialias: !lowPower, alpha: true,
        powerPreference: 'high-performance'
      });
    } catch (e) { return null; }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowPower ? 1.4 : 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = cfg.exposure || 1.0;

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(30, 1, 5, 9000);

    /* wall */
    var wallMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(cfg.wall || 0xE9DFCE),
      roughness: 0.97, metalness: 0.0,
      bumpMap: plaster(), bumpScale: 0.6
    });
    var wall = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1200), wallMat);
    scene.add(wall);

    /* floor */
    var floorMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(cfg.floor || 0x33291f), roughness: 0.9, metalness: 0.03
    });
    var floor = new THREE.Mesh(new THREE.PlaneGeometry(2600, 2600), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, cfg.floorY != null ? cfg.floorY : -180, 900);
    if (cfg.floorOn) scene.add(floor);

    /* lights */
    var hemi = new THREE.HemisphereLight(0xfff2dd, 0x2b241c, cfg.hemi != null ? cfg.hemi : 0.6);
    scene.add(hemi);
    var amb = new THREE.AmbientLight(0xffffff, 0.10);
    scene.add(amb);

    var key = new THREE.DirectionalLight(0xfff0d6, cfg.keyI != null ? cfg.keyI : 1.45);
    key.position.set(-420, 320, 480);
    scene.add(key);

    var fill = new THREE.DirectionalLight(0xc9d7e8, 0.3);
    fill.position.set(420, -80, 320);
    scene.add(fill);

    /* the moving pool of light */
    var sweep = new THREE.SpotLight(0xffe7bf, cfg.sweepI != null ? cfg.sweepI : 2.4, 0, 0.62, 0.92, 0);
    sweep.position.set(0, 240, 620);
    scene.add(sweep);
    scene.add(sweep.target);
    sweep.target.position.set(0, 0, 0);

    /* ---------- the piece ---------- */
    var pieceGroup = new THREE.Group();
    pieceGroup.position.set(0, 0, 2);
    scene.add(pieceGroup);

    var shadowMat = new THREE.MeshBasicMaterial({
      color: 0x000000, transparent: true, opacity: cfg.shadowO != null ? cfg.shadowO : 0.40,
      map: contactShadow(), depthWrite: false
    });
    var shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shadowMat);
    shadowPlane.position.set(5, -4, -9.4);
    pieceGroup.add(shadowPlane);

    var woodMat = new THREE.MeshStandardMaterial({ color: 0x1e170f, roughness: 0.58, metalness: 0.14 });
    var brassMat = new THREE.MeshStandardMaterial({ color: 0x8f6f36, roughness: 0.32, metalness: 0.88 });
    var BOX = new THREE.BoxGeometry(1, 1, 1);

    var bars = [];
    for (var i = 0; i < 4; i++) {
      var m = new THREE.Mesh(BOX, woodMat);
      pieceGroup.add(m); bars.push(m);
    }
    var lips = [];
    for (i = 0; i < 4; i++) {
      var l = new THREE.Mesh(BOX, brassMat);
      pieceGroup.add(l); lips.push(l);
    }

    var painting = null, hasPiece = false;
    var baseW = cfg.baseW || 200;
    var T = 4.2, D = 5.0, LIP = 1.0;

    function layout(w, h) {
      function put(mesh, sx, sy, sz, x, y, z) {
        mesh.scale.set(sx, sy, sz);
        mesh.position.set(x, y, z);
      }
      put(bars[0], w + 2 * T, T, D, 0, h / 2 + T / 2, D / 2 - 1.2);          // top
      put(bars[1], w + 2 * T, T, D, 0, -h / 2 - T / 2, D / 2 - 1.2);         // bottom
      put(bars[2], T, h + 2 * T, D, -(w / 2 + T / 2), 0, D / 2 - 1.2);       // left
      put(bars[3], T, h + 2 * T, D, (w / 2 + T / 2), 0, D / 2 - 1.2);        // right
      put(lips[0], w + 0.1, LIP, 0.7, 0, h / 2 - LIP / 2 + 0.1, 0.7);
      put(lips[1], w + 0.1, LIP, 0.7, 0, -h / 2 + LIP / 2 - 0.1, 0.7);
      put(lips[2], LIP, h, 0.7, -(w / 2 - LIP / 2 + 0.1), 0, 0.7);
      put(lips[3], LIP, h, 0.7, (w / 2 - LIP / 2 + 0.1), 0, 0.7);
      shadowPlane.scale.set(w + 34, h + 34, 1);
      if (cfg.onLayout) cfg.onLayout(w, h);
    }

    function setTexture(tex) {
      if (!tex || !tex.image) return;
      var aspect = tex.image.width / tex.image.height;
      var w = baseW, h = w / aspect;
      if (painting) {
        pieceGroup.remove(painting);
        painting.geometry.dispose();
        painting.material.dispose();
      }
      var segX = lowPower ? 56 : 104;
      var segY = Math.max(10, Math.round(segX / aspect));
      var geo = new THREE.PlaneGeometry(w, h, segX, segY);
      var mat = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.74,
        metalness: 0.05,
        displacementMap: tex,
        displacementScale: 3.0,
        displacementBias: -1.3
      });
      painting = new THREE.Mesh(geo, mat);
      painting.position.z = 0;
      pieceGroup.add(painting);
      hasPiece = true;
      layout(w, h);
      if (cfg.onAspect) cfg.onAspect(aspect);
      if (reduce) renderOnce();
    }

    function setWidth(cm) {
      if (!painting) return;
      var k = cm / baseW;
      painting.scale.setScalar(k);
      var g = painting.geometry.parameters;
      layout(g.width * k, g.height * k);
    }

    /* ---------- framing ---------- */
    var view = { w: 0, h: 0, aspect: 1 };
    var camBase = { z: 620, x: 0, y: 26 };
    var look = { x: 0, y: 0 };

    var frameCfg = { k: 0.27, portrait: false };

    function layoutView() {
      var a = view.aspect;
      if (cfg.mode === 'hero') {
        var fovK = 2 * Math.tan((camera.fov * Math.PI / 180) / 2);
        pieceGroup.position.set(0, 0, 10);
        if (a < 1.0) {
          /* portrait: piece centred, text underneath */
          frameCfg.portrait = true;
          camera.clearViewOffset();
          camera.aspect = a;
          camera.updateProjectionMatrix();
          camBase.z = baseW / (fovK * a * 0.90);
          camBase.y = 20;
        } else {
          /* landscape: camera faces the piece, then the frame is shifted
             so the piece lands at 40% of the width (text starts at 44%) */
          frameCfg.portrait = false;
          var full = 1.6;
          camera.aspect = (view.w * full) / view.h;
          camera.setViewOffset(view.w * full, view.h, view.w * 0.40, 0, view.w, view.h);
          camBase.z = baseW / (fovK * a * 0.40);
          camBase.y = 24;
        }
      } else {
        /* lab: three-quarter view, piece fills the stage */
        pieceGroup.position.set(0, 6, 10);
        pieceGroup.rotation.y = -0.05;
        var zl = (baseW * 1.18) / (2 * Math.tan((camera.fov * Math.PI / 180) / 2) * a);
        camBase.z = zl;
        camBase.x = zl * (a < 1.0 ? 0.10 : 0.135);
        camBase.y = 6 + zl * (a < 1.0 ? 0.02 : 0.03);
        look.x = 0; look.y = 6;
      }
      camera.position.set(camBase.x, camBase.y, camBase.z);
      camera.lookAt(look.x, look.y, 0);
    }

    var sizeTries = 0;
    function resize() {
      var r = canvas.getBoundingClientRect();
      var w = Math.round(r.width), h = Math.round(r.height);
      if (w < 2 || h < 2) {
        /* laid out at zero: retry instead of locking the room to a 1px view */
        if (sizeTries++ < 240) requestAnimationFrame(resize);
        return;
      }
      sizeTries = 0;
      if (w === view.w && h === view.h) return;
      view.w = w; view.h = h; view.aspect = w / h;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      layoutView();
      renderOnce();
    }

    /* ---------- loop ---------- */
    var state = { progress: 0, px: 0, py: 0, pxT: 0, pyT: 0, light: 0.5 };
    var running = false, raf = 0, t0 = performance.now(), painted = false;

    function renderOnce() { renderer.render(scene, camera); painted = true; }

    function applyLight(t) {
      var stops = [
        { p: -480, y: 140, kc: 0xffc98a, ki: 1.75, sc: 0xffd79c, si: 1.7, hi: 0.5, ex: 1.0 },
        { p: -140, y: 420, kc: 0xfff7ec, ki: 1.55, sc: 0xffeccd, si: 1.0, hi: 0.78, ex: 1.02 },
        { p: 460, y: 220, kc: 0x93a9d6, ki: 0.85, sc: 0x9fb2dc, si: 0.6, hi: 0.3, ex: 0.92 }
      ];
      var a, b, f;
      if (t < 0.5) { a = stops[0]; b = stops[1]; f = t / 0.5; }
      else { a = stops[1]; b = stops[2]; f = (t - 0.5) / 0.5; }
      key.position.set(lerp(a.p, b.p, f), lerp(a.y, b.y, f), 520);
      key.color.lerpColors(new THREE.Color(a.kc), new THREE.Color(b.kc), f);
      key.intensity = lerp(a.ki, b.ki, f);
      sweep.color.lerpColors(new THREE.Color(a.sc), new THREE.Color(b.sc), f);
      sweep.intensity = lerp(a.si, b.si, f);
      hemi.intensity = lerp(a.hi, b.hi, f);
      renderer.toneMappingExposure = lerp(a.ex, b.ex, f);
    }

    function frame(now) {
      raf = requestAnimationFrame(frame);
      var t = (now - t0) / 1000;
      state.px = lerp(state.px, state.pxT, 0.06);
      state.py = lerp(state.py, state.pyT, 0.06);

      if (cfg.mode === 'hero') {
        var p = state.progress;
        var z = camBase.z * lerp(1.22, 1.0, ease(p));
        var y = camBase.y + Math.sin(t * 0.4) * 2.5 + p * 8;
        var x = Math.sin(t * 0.23) * 4 + state.px * 14 * (1 - p);
        var fovK = 2 * Math.tan((camera.fov * Math.PI / 180) / 2);
        var vh = z * fovK;
        camera.position.set(x, y, z);
        camera.lookAt(x * 0.4, frameCfg.portrait ? -0.17 * vh : p * 3, 0);
        if (!frameCfg.portrait) pieceGroup.rotation.y = 0.06 * (1 - ease(p));
        pieceGroup.rotation.x = -0.015 * (1 - ease(p));

        /* the pool of light stays the size of the piece, at any distance */
        var pool = baseW * 1.6;
        sweep.position.set(Math.sin(t * 0.22) * baseW * 1.1, baseW * 1.2, z * 0.92);
        sweep.angle = Math.atan(pool / (z * 0.92)) * 1.15;
      } else {
        camera.position.set(
          camBase.x + state.px * 70,
          camBase.y + state.py * 42 + Math.sin(t * 0.5) * 2,
          camBase.z
        );
        camera.lookAt(look.x, look.y, 0);
        sweep.position.set(-260 + Math.sin(t * 0.3) * 380, 260, 600);
      }
      renderer.render(scene, camera);
      painted = true;
    }

    function start() {
      if (running || reduce) return;
      running = true;
      t0 = performance.now() - 2000;
      raf = requestAnimationFrame(frame);
    }
    function stop() {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    }

    /* visibility gate */
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) start(); else stop(); });
      }, { rootMargin: '120px' });
      io.observe(canvas);
    } else { start(); }

    /* resize */
    if ('ResizeObserver' in window) {
      new ResizeObserver(resize).observe(canvas);
    } else {
      window.addEventListener('resize', resize);
    }
    resize();

    /* pointer parallax (both rooms) */
    if (cfg.pointer !== false) {
      var host = canvas.parentElement || canvas;
      host.addEventListener('pointermove', function (e) {
        var r = host.getBoundingClientRect();
        state.pxT = clamp(((e.clientX - r.left) / r.width - 0.5) * 2, -1, 1);
        state.pyT = clamp(((e.clientY - r.top) / r.height - 0.5) * 2, -1, 1);
      }, { passive: true });
      host.addEventListener('pointerleave', function () { state.pxT = 0; state.pyT = 0; });
    }

    var loader = new THREE.TextureLoader();
    function load(url, cb, onErr) {
      loader.load(url, function (tex) {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = lowPower ? 2 : 8;
        tex.generateMipmaps = true;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        var ins = 0.028;
        tex.repeat.set(1 - ins * 2, 1 - ins * 2);
        tex.offset.set(ins, ins);
        cb(tex);
      }, undefined, function () {
        /* a missing or broken image must not leave an empty frame on screen */
        if (typeof onErr === 'function') onErr(url);
      });
    }

    return {
      scene: scene, camera: camera, renderer: renderer,
      load: load, setTexture: setTexture, setWidth: setWidth, applyLight: applyLight,
      stop: stop, painted: function () { return painted; },
      hasPiece: function () { return hasPiece; },
      setProgress: function (p) { state.progress = clamp(p, 0, 1); if (reduce) { renderOnce(); } },
      setWall: function (hex) { wallMat.color.set(hex); if (reduce) renderOnce(); },
      renderOnce: renderOnce,
      resize: resize
    };
  }

  /* ---------- public API ---------- */
  var api = { ok: false, rooms: {} };

  api.hero = function (canvas, opts) {
    var room = createRoom(canvas, Object.assign({
      mode: 'hero', baseW: 220, wall: 0xD9CCB5, floorOn: false,
      exposure: 1.0, sweepI: 2.8, keyI: 1.3, hemi: 0.46, shadowO: 0.3
    }, opts || {}));
    if (!room) return null;
    var dropped = false;
    function fallback() {
      if (dropped) return;
      dropped = true;
      room.stop();
      document.documentElement.classList.remove('has-3d');
      document.documentElement.classList.add('no-3d');
    }
    room.load(
      opts && opts.src ? opts.src : canvas.getAttribute('data-src') || 'assets/img/hero.jpg',
      room.setTexture,
      fallback
    );
    /* safety net: if nothing has been painted in 8s, show the composed still */
    setTimeout(function () { if (!room.painted()) fallback(); }, 8000);
    api.rooms.hero = room;
    return room;
  };

  api.lab = function (canvas, opts) {
    var room = createRoom(canvas, Object.assign({
      mode: 'lab', baseW: 260, wall: 0xE7DDCB, floorOn: true, floorY: -152,
      exposure: 1.02, sweepI: 2.2, keyI: 1.55, hemi: 0.7, shadowO: 0.4
    }, opts || {}));
    if (!room) return null;
    api.rooms.lab = room;
    return room;
  };

  api.ok = true;
  window.Archiwood3D = api;
  document.documentElement.classList.add('has-3d');
})();
