/* daniel.fyi · version 3 · Neural theme */
(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hasGsap = typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined';
  var hasThree = typeof THREE !== 'undefined';
  var geoData = window.GLOBE_DATA;

  /* ---------- Particle field ---------- */
  var setHudShape = function () {};
  if (hasThree && geoData) {
    var small = window.innerWidth < 800;
    var N = small ? 5000 : 9000;
    document.getElementById('hudNodes').textContent = N.toLocaleString('en-US');

    var renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('gl'), antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(55, 1, 0.1, 100);
    camera.position.z = 7;

    var shape = function (fn) { var a = new Float32Array(N * 3); for (var i = 0; i < N; i++) a.set(fn(i), i * 3); return a; };
    var side = Math.ceil(Math.sqrt(N));

    /* Globe geometry: longitude 0 faces +z, east is to the right */
    var R = 2.6, RAD = Math.PI / 180;
    var onSphere = function (lon, lat, r) {
      var c = Math.cos(lat * RAD);
      return [c * Math.sin(lon * RAD) * r, Math.sin(lat * RAD) * r, c * Math.cos(lon * RAD) * r];
    };
    var mask = new Uint8Array(360 * 180), at = 0;
    geoData.land.split(' ').forEach(function (run, i) { var len = parseInt(run, 36); mask.fill(i % 2, at, at + len); at += len; });
    var isLand = function (lon, lat) { return mask[Math.min(179, Math.floor(90 - lat)) * 360 + Math.min(359, Math.floor(lon + 180))] === 1; };
    var be = geoData.belgium;
    var inBelgium = function (lon, lat) {
      var inside = false;
      for (var i = 0, j = be.length - 1; i < be.length; j = i++) {
        if ((be[i][1] > lat) !== (be[j][1] > lat) && lon < (be[j][0] - be[i][0]) * (lat - be[i][1]) / (be[j][1] - be[i][1]) + be[i][0]) inside = !inside;
      }
      return inside;
    };

    /* Evenly spread (fibonacci) candidates: dense on land, sparse on water. Sorted north to south for the morphs. */
    var globePoints = (function () {
      var scan = function (count, wantLand) {
        var out = [];
        for (var i = 0; i < count; i++) {
          var lat = Math.asin(1 - 2 * (i + 0.5) / count) / RAD;
          var lon = ((i * 137.50776) % 360) - 180;
          if (isLand(lon, lat) === wantLand && !inBelgium(lon, lat)) out.push({ lon: lon, lat: lat, land: wantLand });
        }
        return out;
      };
      var pick = function (list, n) { var out = []; for (var i = 0; i < n; i++) out.push(list[Math.floor(i * list.length / n)]); return out; };
      var nLand = Math.round(N * 0.8);
      return pick(scan(nLand * 4, true), nLand).concat(pick(scan((N - nLand) * 2, false), N - nLand))
        .sort(function (a, b) { return b.lat - a.lat; });
    })();
    var shapes = [
      // globe
      shape(function (i) { return onSphere(globePoints[i].lon, globePoints[i].lat, R); }),
      // cortex
      shape(function () { var u = Math.random() * Math.PI * 2, v = Math.random() * Math.PI, k = 1 + 0.18 * Math.sin(u * 6) * Math.sin(v * 5); return [Math.cos(u) * Math.sin(v) * 2.9 * k, Math.cos(v) * 1.9 * k, Math.sin(u) * Math.sin(v) * 2.2 * k]; }),
      // double helix
      shape(function (i) { var s = i % 2, t = (i / N) * Math.PI * 10, j = (Math.random() - 0.5) * 0.25; return [Math.cos(t + s * Math.PI) * 1.3 + j, (i / N - 0.5) * 9, Math.sin(t + s * Math.PI) * 1.3 + j]; }),
      // lattice wave
      shape(function (i) { var x = (i % side) / side - 0.5, z = Math.floor(i / side) / side - 0.5; return [x * 11, Math.sin(x * 9) * 0.5 + Math.cos(z * 8) * 0.5 - 1, z * 11]; }),
      // burst
      shape(function () { var u = Math.random() * Math.PI * 2, v = Math.acos(2 * Math.random() - 1), r = 1.2 + Math.pow(Math.random(), 3) * 5; return [Math.cos(u) * Math.sin(v) * r, Math.cos(v) * r, Math.sin(u) * Math.sin(v) * r]; })
    ];
    var names = ['GLOBE', 'CORTEX', 'HELIX', 'LATTICE', 'SIGNAL'];

    var geo = new THREE.BufferGeometry();
    var pos = new Float32Array(N * 3); pos.set(shapes[0]);
    var col = new Float32Array(N * 3);
    var cA = new THREE.Color('#4da3ff'), cB = new THREE.Color('#2f6fd0'), cGold = new THREE.Color('#ffd54a'); // --gold-anim: the resting gold looks brown when faded
    for (var i = 0; i < N; i++) {
      var t = Math.random();
      var c = t < 0.12 ? cGold : cA.clone().lerp(cB, Math.random()); // mostly blue, a few gold nodes
      col.set([c.r, c.g, c.b], i * 3);
    }
    var baseCol = col.slice();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));

    var dot = document.createElement('canvas'); dot.width = dot.height = 64;
    var g = dot.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);

    var mat = new THREE.PointsMaterial({ size: 0.06, map: new THREE.CanvasTexture(dot), vertexColors: true, transparent: true, opacity: small ? 0.5 : 0.85, depthWrite: false, blending: THREE.AdditiveBlending });
    var group = new THREE.Group(); group.add(new THREE.Points(geo, mat)); scene.add(group);

    /* Solid globe: a map painted onto a sphere, crossfading with the particles */
    var BE_LON = 4.6, BE_LAT = 50.6, BE_SCALE = 1; // 1 = true size, like the other countries
    var paintMap = function () {
      var W = Math.min(small ? 2048 : 4096, renderer.capabilities.maxTextureSize), H = W / 2, px = W / 2048;
      var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      var c = cv.getContext('2d');
      var X = function (lon) { return (lon + 180) / 360 * W; }, Y = function (lat) { return (90 - lat) / 180 * H; };
      var trace = function (ring) {
        ring.forEach(function (p, i) {
          // a ring that crosses the date line must not draw a line across the whole map
          c[i && Math.abs(p[0] - ring[i - 1][0]) < 180 ? 'lineTo' : 'moveTo'](X(p[0]), Y(p[1]));
        });
      };
      c.fillStyle = '#0a1830'; c.fillRect(0, 0, W, H);
      c.strokeStyle = 'rgba(77,163,255,.16)'; c.lineWidth = px;
      c.beginPath();
      for (var lon = -180; lon <= 180; lon += 20) { c.moveTo(X(lon), 0); c.lineTo(X(lon), H); }
      for (var lat = -80; lat <= 80; lat += 20) { c.moveTo(0, Y(lat)); c.lineTo(W, Y(lat)); }
      c.stroke();
      c.fillStyle = '#24497a'; c.strokeStyle = '#5fa8e8'; c.lineWidth = 1.2 * px; c.lineJoin = 'round';
      geoData.countries.forEach(function (poly) {
        c.beginPath(); poly.forEach(trace); c.fill('evenodd'); c.stroke();
      });
      c.beginPath();
      trace(be.map(function (p) { return [BE_LON + (p[0] - BE_LON) * BE_SCALE, BE_LAT + (p[1] - BE_LAT) * BE_SCALE]; }));
      c.closePath();
      c.shadowColor = '#f5d07a'; c.shadowBlur = 30 * px; c.fillStyle = '#ecc471'; c.fill(); // --gold in css/style.scss
      c.shadowBlur = 0; c.strokeStyle = '#ffeab8'; c.lineWidth = px; c.stroke();
      var tex = new THREE.CanvasTexture(cv);
      tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      return tex;
    };
    var vert = 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main() { vUv = uv; vN = normalize(normalMatrix * normal);' +
      ' vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }';
    var fade = { value: 1 }, shift = { value: 0 }; // shift: 0 = resting globe, 1 = fully faded
    var earth = new THREE.Mesh(new THREE.SphereGeometry(R * 0.995, 96, 64), new THREE.ShaderMaterial({
      uniforms: { map: { value: paintMap() }, fade: fade, shift: shift }, vertexShader: vert, transparent: true,
      fragmentShader: 'uniform sampler2D map; uniform float fade; uniform float shift; varying vec2 vUv; varying vec3 vN; varying vec3 vV;' +
        ' void main() { vec3 n = normalize(vN); float facing = max(dot(n, normalize(vV)), 0.0);' +
        ' float light = 0.55 + 0.45 * max(dot(n, normalize(vec3(-0.4, 0.5, 0.75))), 0.0);' +
        ' vec3 c = texture2D(map, vUv).rgb * light + vec3(0.30, 0.64, 1.0) * pow(1.0 - facing, 3.0) * 0.65;' +
        ' float gold = smoothstep(0.1, 0.35, texture2D(map, vUv).r - texture2D(map, vUv).b);' +
        ' c = mix(c, vec3(1.0, 0.835, 0.29), gold * shift);' + // --gold-anim, unshaded while fading
        ' gl_FragColor = vec4(c, fade); }'
    }));
    earth.rotation.y = -Math.PI / 2; // texture longitude 0 faces +z, like the particles
    var air = new THREE.Mesh(new THREE.SphereGeometry(R * 1.12, 64, 48), new THREE.ShaderMaterial({
      uniforms: { fade: fade }, vertexShader: vert, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      fragmentShader: 'uniform float fade; varying vec3 vN; varying vec3 vV; void main() {' +
        ' float d = max(-dot(normalize(vN), normalize(vV)), 0.0);' +
        ' gl_FragColor = vec4(0.30, 0.64, 1.0, pow(min(d / 0.45, 1.0), 2.5) * 0.45 * fade); }'
    }));
    group.add(earth, air);

    var haloMat = new THREE.SpriteMaterial({ map: mat.map, color: '#f5d07a', transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending });
    var halo = new THREE.Sprite(haloMat);
    halo.position.fromArray(onSphere(BE_LON, BE_LAT, R * 1.01)); halo.scale.set(0.5, 0.5, 1);
    group.add(halo);

    var resize = function () {
      var w = window.innerWidth, h = window.innerHeight;
      renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
      group.position.x = w > 800 ? 1.6 : 0; group.scale.setScalar(w > 800 ? 1 : 0.62);
    };
    window.addEventListener('resize', resize); resize();

    var mx = 0, my = 0, tx = 0, ty = 0, prog = 0, smooth = 0;
    window.addEventListener('pointermove', function (e) { tx = e.clientX / window.innerWidth - 0.5; ty = e.clientY / window.innerHeight - 0.5; });
    var onScroll = function () { var m = document.documentElement.scrollHeight - window.innerHeight; prog = m > 0 ? window.scrollY / m : 0; };
    window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

    var ease = function (x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
    var hudShape = document.getElementById('hudShape'), hudSig = document.getElementById('hudSig');
    var clock = new THREE.Clock(), lastName = '';
    var spin = 0, lastT = 0, view = new THREE.Vector3(), inv = new THREE.Quaternion();

    var frame = function () {
      var t = clock.getElapsedTime();
      smooth += (prog - smooth) * (reduce ? 1 : 0.06);
      var s = smooth * (shapes.length - 1), k = Math.min(Math.floor(s), shapes.length - 2), f = ease(Math.min(Math.max(s - k, 0), 1));
      var A = shapes[k], B = shapes[k + 1], wob = reduce ? 0 : 0.035;
      for (var n = 0; n < N; n++) {
        var o = n * 3, w = Math.sin(t * 1.2 + n * 0.013) * wob;
        pos[o] = A[o] + (B[o] - A[o]) * f + w;
        pos[o + 1] = A[o + 1] + (B[o + 1] - A[o + 1]) * f + w;
        pos[o + 2] = A[o + 2] + (B[o + 2] - A[o + 2]) * f;
      }
      geo.attributes.position.needsUpdate = true;
      var globe = k === 0 ? 1 - f : 0; // 1 = fully a globe
      mx += (tx - mx) * 0.05; my += (ty - my) * 0.05;
      // The globe holds Belgium towards the viewer; the other shapes keep spinning.
      var dt = t - lastT; lastT = t;
      if (!reduce) spin += dt * 0.08 * (1 - globe);
      var turn = Math.PI * 2;
      spin += (Math.round(spin / turn) * turn - spin) * 0.04 * globe;
      var facing = -4.6 * RAD - Math.atan(group.position.x / camera.position.z);
      group.rotation.y = spin + facing * globe + (reduce ? 0 : Math.sin(t * 0.15) * 0.3 * globe) + mx * 0.8;
      group.rotation.x = 0.62 * globe + my * 0.5 + (reduce ? 0 : Math.sin(t * 0.2) * 0.1 * (1 - globe));

      // Dim water and the far side of the globe so the continents read clearly.
      view.copy(camera.position).sub(group.position).normalize().applyQuaternion(inv.copy(group.quaternion).invert());
      for (var m = 0; m < N; m++) {
        var j = m * 3;
        var front = (pos[j] * view.x + pos[j + 1] * view.y + pos[j + 2] * view.z) / R;
        var lit = (globePoints[m].land ? 1 : 0.28) * (front > 0 ? 1 : 0.12);
        var shade = 1 + (lit - 1) * globe;
        // dimmed gold turns brown, so gold nodes shift to blue as they dim
        var cool = baseCol[j] > baseCol[j + 2] ? Math.min(1, (1 - shade) * 1.5) : 0;
        col[j] = (baseCol[j] + (cB.r - baseCol[j]) * cool) * shade;
        col[j + 1] = (baseCol[j + 1] + (cB.g - baseCol[j + 1]) * cool) * shade;
        col[j + 2] = (baseCol[j + 2] + (cB.b - baseCol[j + 2]) * cool) * shade;
      }
      geo.attributes.color.needsUpdate = true;
      // crossfade: solid globe at the top, particles once it starts to morph
      var solid = globe * globe;
      fade.value = solid * (small ? 0.6 : 0.8);
      shift.value = 1 - solid;
      earth.visible = air.visible = halo.visible = solid > 0.001;
      mat.opacity = (small ? 0.5 : 0.85) * (1 - solid * globe);
      haloMat.opacity = (reduce ? 0.22 : 0.2 + 0.08 * Math.sin(t * 1.8)) * solid;
      renderer.render(scene, camera);
      var nm = names[Math.round(s)]; if (nm !== lastName) { hudShape.textContent = nm; lastName = nm; }
      hudSig.textContent = (Math.abs(Math.sin(t)) * 0.99).toFixed(2);
      requestAnimationFrame(frame);
    };
    frame();
  }

  /* ---------- Hero letters ---------- */
  var rows = document.querySelectorAll('h1 .row');
  Array.prototype.forEach.call(rows, function (r) {
    r.innerHTML = r.textContent.split('').map(function (ch) { return '<span class="ch">' + (ch === ' ' ? '&nbsp;' : ch) + '</span>'; }).join('');
  });
  /* ---------- Typed role ---------- */
  var typed = document.getElementById('typed');
  var words = ['software that removes repetitive work.', 'AI tools people can rely on.', 'automation for everyday processes.', 'teams that solve hard problems on their own.'];
  if (typed && !reduce) {
    var wi = 0, ci = words[0].length, del = false;
    var type = function () {
      var w = words[wi]; typed.textContent = w.slice(0, ci);
      if (!del && ci < w.length) { ci++; setTimeout(type, 45); }
      else if (!del) { del = true; setTimeout(type, 1800); }
      else if (ci > 0) { ci--; setTimeout(type, 22); }
      else { del = false; wi = (wi + 1) % words.length; setTimeout(type, 300); }
    };
    setTimeout(type, 2400);
  }

  /* ---------- Capability spotlight ---------- */
  Array.prototype.forEach.call(document.querySelectorAll('.cap'), function (cap) {
    cap.addEventListener('pointermove', function (e) {
      var r = cap.getBoundingClientRect();
      cap.style.setProperty('--x', e.clientX - r.left + 'px');
      cap.style.setProperty('--y', e.clientY - r.top + 'px');
    });
  });

  /* ---------- Animations ---------- */
  var showAll = function () {
    document.documentElement.classList.remove('js');
    Array.prototype.forEach.call(document.querySelectorAll('.node'), function (n) { n.classList.add('on'); });
  };
  if (!hasGsap || reduce) { showAll(); return; }

  gsap.registerPlugin(ScrollTrigger);
  gsap.to('h1 .ch', { y: 0, duration: 1.2, ease: 'expo.out', stagger: 0.035, delay: 0.2 });
  gsap.from('.hero .eyebrow, .role, .meta, .scroll-cue', { opacity: 0, y: 20, duration: 1, delay: 0.9, stagger: 0.15 });

  gsap.utils.toArray('.reveal').forEach(function (el) {
    gsap.to(el, {
      opacity: 1, y: 0, duration: 1.1, ease: 'power3.out',
      scrollTrigger: { trigger: el, start: 'top 85%', onEnter: function () { el.classList.add('on'); } }
    });
  });

  gsap.utils.toArray('[data-count]').forEach(function (el) {
    var to = +el.getAttribute('data-count'), suffix = el.getAttribute('data-suffix') || '';
    ScrollTrigger.create({
      trigger: el, start: 'top 90%', once: true,
      onEnter: function () {
        var o = { v: 0 };
        gsap.to(o, { v: to, duration: 2, ease: 'power2.out', onUpdate: function () { el.textContent = Math.round(o.v) + suffix; } });
      }
    });
  });
})();
