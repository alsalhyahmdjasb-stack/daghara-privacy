/*
 * fastpins.js — دبابيس سريعة لـ«سوقنا بإيدك» (محلية داخل التطبيق، بدون CDN)
 * - كل المحلات تُرسم على canvas واحد (L.canvas) بدل مئات عناصر DOM
 * - تجميع (clustering) للدبابيس المتراكبة: واسع عند الابتعاد، ويضيق مع التقريب حتى يختفي — والمميز (d.top) يبقى ظاهراً فوق الجميع
 * - أسماء المحلات تُرسم فقط للمحلات الظاهرة داخل الشاشة، بدون تراكب، بعد moveend/zoomend مع debounce
 * يعتمد على Leaflet 1.9 فقط.
 */
(function () {
  'use strict';
  if (!window.L || window.MAP_FAILED || !L.CircleMarker || !L.canvas) return;

  var PI2 = Math.PI * 2;
  var measureCtx = document.createElement('canvas').getContext('2d');
  var widthCache = new Map();
  function textW(font, t) {
    var k = font + '|' + t, w = widthCache.get(k);
    if (w === undefined) {
      measureCtx.font = font; w = Math.ceil(measureCtx.measureText(t).width);
      if (widthCache.size > 3000) widthCache.clear();
      widthCache.set(k, w);
    }
    return w;
  }
  var LABEL_FONT = '800 12.5px Cairo, sans-serif';
  var TAG_FONT = '900 11px Cairo, sans-serif';
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  /* ===== ⚡ صور جاهزة (sprites) =====
     الدبوس (حلقة + ظل + دائرة + أيقونة + شارة) واسم المحل يُرسمان مرة واحدة على canvas صغير ثم يُنسخان كصورة.
     الظلال والنصوص أبطأ ما في الرسم، وكانت تُعاد لكل دبوس مع كل سحب وتقريب. الشكل مطابق تماماً (نفس الكود ونفس دقة الشاشة). */
  var SC = L.Browser.retina ? 2 : 1, pinSpr = new Map(), lblSpr = new Map();
  function sprite(store, max, key, w, h, draw) {
    var c = store.get(key);
    if (!c) {
      if (store.size >= max) store.clear();
      c = document.createElement('canvas'); c.width = w * SC; c.height = h * SC; c._w = w; c._h = h;
      var x = c.getContext('2d', { willReadFrequently: true }); x.scale(SC, SC); draw(x);
      store.set(key, c);
    }
    return c;
  }
  var noTf = { _drawing: true, _fillStroke: L.Canvas.prototype._fillStroke }, notEmpty = function () { return false; };
  /* 🧭 4.4.6 تدوير الخريطة (leaflet-rotate): الـ canvas يلف مع الخريطة، فنرسم كل دبوس واسمه ورقمه ملفوفاً بالعكس
     حول مركزه — تبقى الكتابة عدلة ومقروءة بأي اتجاه، واللمس يُحسب بنفس الزاوية */
  function bearingOf(layer) { var m = layer && layer._map; return (m && m._rotate && m._bearing) || 0; }
  function toScreen(v, b) { var c = Math.cos(b), s = Math.sin(b); return { x: v.x * c - v.y * s, y: v.x * s + v.y * c }; }
  function pinSprite(d, r, opt) {
    var H = d.glow ? 38 : 30;
    return sprite(pinSpr, 160, [r, opt.fillColor, opt.color, d.emoji, d.badge, d.ring, d.glow, d.pend].join('|'), H * 2, H * 2, function (ctx) {
      /* حلقة خارجية: قصة/بث، أو حلقة ذهبية أعرض مع لمعة للمحل المميز (d.glow) */
      if (d.ring && !d.pend) {
        ctx.beginPath(); ctx.arc(H, H, r + (d.glow ? 4.5 : 3.5), 0, PI2);
        ctx.lineWidth = d.glow ? 4.5 : 3; ctx.strokeStyle = d.ring;
        if (d.glow) { ctx.shadowColor = 'rgba(243,222,138,.95)'; ctx.shadowBlur = 10; }
        ctx.stroke(); ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
      }
      /* ظل خفيف ثم الدائرة الملوّنة */
      ctx.beginPath(); ctx.arc(H, H + 1.5, r + 1, 0, PI2); ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fill();
      noTf._ctx = ctx;
      L.Canvas.prototype._updateCircle.call(noTf, { _point: { x: H, y: H }, _radius: r, options: opt, _empty: notEmpty });
      ctx.setLineDash([]);
      /* أيقونة القسم */
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.globalAlpha = d.pend ? 0.75 : 1;
      ctx.font = Math.round(r * 1.12) + 'px sans-serif';
      ctx.fillText(d.emoji || '📍', H, H + 1);
      ctx.globalAlpha = 1;
      if (d.badge) { ctx.font = '12px sans-serif'; ctx.fillText(d.badge, H + r * 0.85, H - r * 0.85); }
    });
  }
  /* اسم المحل بجانب الدبوس مع إطار (halo) ليُقرأ فوق القمر الصناعي */
  function labelSprite(d) {
    var dark = FastPins.lightBase;
    return sprite(lblSpr, 240, (dark ? 1 : 0) + (d.pend ? 'p' : '') + '|' + d.label, textW(LABEL_FONT, d.label) + 20, 36, function (ctx) {
      ctx.font = LABEL_FONT; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.direction = 'rtl'; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      if (!dark) { ctx.shadowColor = 'rgba(0,0,0,.9)'; ctx.shadowBlur = 4; ctx.shadowOffsetY = 1; }   /* ظل داكن واضح فوق القمر الصناعي */
      ctx.lineWidth = dark ? 3.5 : 4.5; ctx.strokeStyle = dark ? 'rgba(255,255,255,.95)' : 'rgba(5,20,18,.92)';
      ctx.strokeText(d.label, 10, 18);
      ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; ctx.shadowColor = 'transparent';
      ctx.fillStyle = dark ? '#111827' : (d.pend ? '#E5E7EB' : '#fff');
      ctx.fillText(d.label, 10, 18);
    });
  }

  /* ===== دبوس محل واحد على canvas =====
     d = {fill, emoji, label, badge, tag, tagBg, ring, pend, sel}
     showLabel / showTag يقررها المتحكم حسب الشاشة والتراكب */
  L.ShopDot = L.CircleMarker.extend({
    options: { radius: 13, weight: 2.5, color: '#fff', opacity: 1, fillOpacity: 1, bubblingMouseEvents: false },
    setData: function (d) {
      this._d = d;
      var r = d.sel ? 18 : 13;
      L.Util.setOptions(this, { fillColor: d.fill, color: d.pend ? '#F3F4F6' : (d.stroke || '#fff'), radius: r });
      this._radius = r;
      return this._map ? this.redraw() : this;
    },
    setFlags: function (lbl, tag) {
      if (this._lbl === lbl && this._tag === tag) return this;
      this._lbl = lbl; this._tag = tag;
      return this._map ? this.redraw() : this;
    },
    labelW: function () { var d = this._d; return d && d.label ? textW(LABEL_FONT, d.label) : 0; },
    tagW: function () { var d = this._d; return d && d.tag ? textW(TAG_FONT, d.tag) + 14 : 0; },
    _updateBounds: function () {
      var r = this._radius, w = this._clickTolerance(), p = this._point;
      var left = r + w + 5, right = r + w + 5, top = r + w + 5, bottom = r + w + 5;
      if (this._lbl) right += this.labelW() + 10;
      if (this._tag) { top += 26; var tw = this.tagW() / 2; left = Math.max(left, tw + 2); right = Math.max(right, tw + 2); }
      if (bearingOf(this)) { var mx = Math.max(left, right, top, bottom); left = right = top = bottom = mx; }   /* ملفوف: الاسم قد يكون بأي اتجاه */
      this._pxBounds = new L.Bounds(p.subtract([left, top]), p.add([right, bottom]));
    },
    _containsPoint: function (p) {
      var c = this._point, r = this._radius + this._clickTolerance();
      if (p.distanceTo(c) <= r) return true;
      if (this._lbl) { /* الضغط على الاسم يفتح المحل أيضاً (بإحداثيات الشاشة إن كانت الخريطة ملفوفة) */
        var v = toScreen({ x: p.x - c.x, y: p.y - c.y }, bearingOf(this));
        var x0 = this._radius + 4, w = this.labelW() + 4;
        if (v.x >= x0 && v.x <= x0 + w && Math.abs(v.y) <= 11) return true;
      }
      return false;
    },
    _updatePath: function () {
      var rd = this._renderer, ctx = rd._ctx, d = this._d || {}, p = this._point, r = this._radius, b = bearingOf(this);
      if (!rd._drawing || this._empty()) return;
      ctx.save();
      if (b) { ctx.translate(p.x, p.y); ctx.rotate(-b); p = { x: 0, y: 0 }; }
      var sp = pinSprite(d, r, this.options); ctx.drawImage(sp, p.x - sp._w / 2, p.y - sp._h / 2, sp._w, sp._h);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      /* شارة فوق الدبوس: عرض / مباشر / خفارة */
      if (this._tag && d.tag) {
        var tw = this.tagW(), th = 18, tx = p.x - tw / 2, ty = p.y - r - 8 - th;
        rr(ctx, tx, ty, tw, th, 9); ctx.fillStyle = d.tagBg || '#DC2626'; ctx.fill();
        ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff'; ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = TAG_FONT; ctx.fillText(d.tag, p.x, ty + th / 2 + 1);
      }
      if (this._lbl && d.label) { var ls = labelSprite(d); ctx.drawImage(ls, p.x + r - 5, p.y - 18, ls._w, ls._h); }
      ctx.restore();
    }
  });

  /* ===== دائرة العدد: بلون الهوية (FastPins.color) بحلقة ذهبية ورقم ذهبي ===== */
  L.CluDot = L.CircleMarker.extend({
    options: { weight: 3, color: '#E5B93C', opacity: 1, fillOpacity: 1, bubblingMouseEvents: false },
    _updatePath: function () {
      var rd = this._renderer, ctx = rd._ctx, p = this._point, r = this._radius;
      if (!rd._drawing || this._empty()) return;
      ctx.save();
      ctx.beginPath(); ctx.arc(p.x, p.y, r + 5, 0, PI2); ctx.fillStyle = this._pend ? 'rgba(156,163,175,.55)' : 'rgba(201,161,58,.35)'; ctx.fill();
      rd._updateCircle(this);
      ctx.fillStyle = '#F3DE8A'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '900 ' + (r > 20 ? 15 : 13) + 'px Cairo, sans-serif';
      var b = bearingOf(this); if (b) { ctx.translate(p.x, p.y); ctx.rotate(-b); p = { x: 0, y: 0 }; }   /* الرقم عدل والخريطة ملفوفة */
      ctx.fillText(String(this._n), p.x, p.y + 1);
      ctx.restore();
    }
  });

  /* ===== المتحكم =====
     opts: {styleOf(item, selected) -> d (d.top = لا يدخل في التجميع), prio(item) -> رقم, onClick(id), labelZ, tagZ, shouldIgnoreClick()} */
  function FastPins(map, opts) {
    opts = opts || {};
    var LZ = opts.labelZ || 15, TZ = opts.tagZ || 14, MAXZ = map.getMaxZoom();
    /* مسافة التجميع بالبكسل لكل تقريب: 62 من بعيد، ثم فقط ما يتراكب فعلاً (الدبوس 26px)، و0 = بلا تجميع */
    function cell(z) { return z >= Math.min(19.5, MAXZ) ? 0 : z >= 19 ? 24 : z >= 18 ? 28 : z >= 17 ? 32 : z >= 16 ? 36 : z >= 15 ? 44 : 62; }
    var renderer = L.canvas({ padding: 0.25, tolerance: 7 });
    var dotLayer = L.layerGroup().addTo(map), cluLayer = L.layerGroup().addTo(map);
    var dots = {}, items = [], byId = {}, sel = null, timer = null;
    var ver = 0, lastSig = '', cluKey = '', cluSingle = [], cluBox = [], cluGroups = [];   /* cluGroups: {ll, r, m} لكل دائرة تجميع (لحلقة القصص الذهبية) */   /* ver: يزيد فقط عند تغيّر المحلات أو مواقعها أو أشكالها */

    function mkDot(it) {
      var m = new L.ShopDot(it.ll, { renderer: renderer });
      m._id = it.id;
      m.on('click', function () { if (opts.shouldIgnoreClick && opts.shouldIgnoreClick()) return; opts.onClick && opts.onClick(m._id); });
      return m;
    }
    function sync(list) {
      var ch = !list || list.length !== items.length;
      items = list || []; byId = {};
      var keep = {};
      items.forEach(function (it) {
        byId[it.id] = it; keep[it.id] = 1;
        var m = dots[it.id] || (ch = true, dots[it.id] = mkDot(it));
        /* ⚡ لا نعيد رسم دبوس لم يتغيّر موقعه ولا شكله (كل render كان يعيد رسم كل الدبابيس) */
        var ll = m.getLatLng();
        if (!ll || ll.lat !== +it.ll[0] || ll.lng !== +it.ll[1]) { ch = true; m.setLatLng(it.ll); }
        var d = opts.styleOf(it, it.id === sel), k = [d.fill, d.emoji, d.sel, d.pend, d.stroke, d.label, d.ring, d.glow, d.badge, d.tag, d.tagBg, d.top, d.st].join('|');
        if (m._dk !== k) { ch = true; m._dk = k; m.setData(d); }
      });
      for (var id in dots) if (!keep[id]) { ch = true; dotLayer.removeLayer(dots[id]); delete dots[id]; }
      if (ch) ver++;
      if (ch || sig() !== lastSig) place();   /* لم يتغيّر شيء ← لا إعادة توزيع ولا رسم */
    }
    function select(id) {
      var prev = sel; sel = id || null;
      [prev, sel].forEach(function (k) { if (k && dots[k] && byId[k]) { dots[k]._dk = null; dots[k].setData(opts.styleOf(byId[k], k === sel)); } });
      schedule();
    }
    function schedule(ms) { clearTimeout(timer); timer = setTimeout(place, ms == null ? 60 : ms); }

    function sig() { var c = map.getCenter(), s = map.getSize(); return [ver, sel, map.getZoom(), c.lat, c.lng, s.x, s.y].join('|'); }
    /* التقريب الذي تنفصل عنده دبابيس المجموعة: كلها داخل الشاشة، وعلى الأقل درجة واحدة أقرب */
    function spreadZoom(m, bb, z) {
      var fit = map.getBoundsZoom(bb.pad(0.25)), to = Math.ceil(z + 0.5);
      for (; to < MAXZ; to++) {
        var C = cell(to), pts = C ? m.map(function (it) { return map.project(it.ll, to); }) : [], hit = false;
        for (var a = 0; a < pts.length && !hit; a++) for (var b = a + 1; b < pts.length; b++) if (Math.abs(pts[a].x - pts[b].x) < C && Math.abs(pts[a].y - pts[b].y) < C) { hit = true; break; }
        if (!hit) break;
      }
      return Math.min(MAXZ, Math.max(z + 1, Math.min(fit, to)));
    }
    function openCluster(m) {
      var bb = L.latLngBounds(m.map(function (it) { return it.ll; }));
      map.flyTo(bb.getCenter(), spreadZoom(m, bb, map.getZoom()), { duration: 0.4 });
    }
    function buildClusters(z, CELL) {
      var G = [], top = [], single = [];
      var rest = [];
      items.forEach(function (it) {
        if (it.id === sel) { single.push(it); return; }
        (dots[it.id]._d.top ? top : rest).push(it);
      });
      /* ١) المميز يبقى دبوساً مستقلاً، إلا إذا تراكب مع مميز أعلى منه أولوية */
      top.sort(function (a, b) { return opts.prio(b) - opts.prio(a); });
      var T = [];
      top.forEach(function (it) {
        var p = map.project(it.ll, z);
        for (var i = 0; i < T.length; i++) if (Math.abs(T[i].x - p.x) < 34 && Math.abs(T[i].y - p.y) < 34) { rest.push(it); return; }
        T.push(p); single.push(it);
      });
      /* ٢) الباقي يُجمع بالمسافة */
      rest.forEach(function (it) {
        var pt = map.project(it.ll, z), g = null;
        for (var i = 0; i < G.length; i++) if (Math.abs(G[i].x - pt.x) < CELL && Math.abs(G[i].y - pt.y) < CELL) { g = G[i]; break; }
        if (!g) G.push(g = { x: pt.x, y: pt.y, m: [] });
        g.m.push(it); g.x += (pt.x - g.x) / g.m.length; g.y += (pt.y - g.y) / g.m.length;
      });
      /* دمج المجموعات المتقاربة حتى لا تتراكب الدوائر */
      for (var a = 0; a < G.length; a++) for (var b = G.length - 1; b > a; b--) {
        var A = G[a], B = G[b];
        if (Math.hypot(A.x - B.x, A.y - B.y) < CELL * 0.8) {
          var n = A.m.length + B.m.length;
          A.x = (A.x * A.m.length + B.x * B.m.length) / n; A.y = (A.y * A.m.length + B.y * B.m.length) / n;
          A.m.push.apply(A.m, B.m); G.splice(b, 1);
        }
      }
      cluBox = [];
      var placed = [];
      function hits(L0, x, y, d) { return L0.some(function (p) { return Math.hypot(x - p.x, y - p.y) < d; }); }
      G.forEach(function (g) {
        var n = g.m.length;
        if (n === 1) { single.push(g.m[0]); return; }
        var r = n < 10 ? 17 : n < 50 ? 21 : 25;
        /* الدائرة لا تختفي تحت دبوس مميز: ننقلها إلى أقرب مكان خالٍ حوله */
        if (hits(T, g.x, g.y, r + 20)) {
          var ox = g.x, oy = g.y;
          find: for (var R = 8; R <= 96; R += 8) for (var k = 0; k < 12; k++) {
            var nx = ox + R * Math.cos(k * PI2 / 12), ny = oy + R * Math.sin(k * PI2 / 12);
            if (!hits(T, nx, ny, r + 20) && !hits(placed, nx, ny, r + 20)) { g.x = nx; g.y = ny; break find; }
          }
        }
        placed.push(g);
        var c = map.unproject([g.x, g.y], z);
        var cd = new L.CluDot(c, { renderer: renderer, radius: r, fillColor: FastPins.color || '#3B0730' });
        cd._n = n; cd._pend = g.m.some(function (it) { return it.pend; });
        cd.on('click', function () { if (!(opts.shouldIgnoreClick && opts.shouldIgnoreClick())) openCluster(g.m); });
        cd.addTo(cluLayer); cluBox.push([c, r + 5]); cluGroups.push({ ll: c, r: r + 5, m: g.m });
      });
      return single;
    }
    function place() {
      clearTimeout(timer);
      lastSig = sig();
      var z = map.getZoom(), view = map.getBounds(), wide = view.pad(0.35), CELL = cell(z);
      var single = [], ck = CELL ? [ver, sel, z, FastPins.color].join('|') : '', added = false;
      /* ⚡ التجميع يُحسب مرة لكل درجة تقريب لكل المحلات، فالسحب لا يعيد حسابه ولا رسمه */
      if (!ck || ck !== cluKey) {
        cluKey = ck; cluLayer.clearLayers(); cluBox = []; cluGroups = []; added = true;
        cluSingle = CELL ? buildClusters(z, CELL) : items;
      }
      cluSingle.forEach(function (it) { if (wide.contains(it.ll) || it.id === sel) single.push(it); });      /* إظهار/إخفاء الدبابيس المنفردة */
      var want = {};
      single.forEach(function (it) { want[it.id] = 1; });
      for (var id in dots) {
        var m = dots[id], on = dotLayer.hasLayer(m);
        if (want[id]) { if (!on) { added = true; dotLayer.addLayer(m); } } else if (on) { m.setFlags(false, false); dotLayer.removeLayer(m); }
      }
      /* المميز ثم المختار فوق الجميع (رسماً ولمساً) — فقط عند إضافة عناصر جديدة */
      if (added) single.filter(function (it) { return it.id === sel || dots[it.id]._d.top; })
        .sort(function (a, b) { return (a.id === sel) - (b.id === sel) || opts.prio(a) - opts.prio(b); })
        .forEach(function (it) { dots[it.id].bringToFront(); });
      labels(single, z, view);
      /* 4.4.5: الدبابيس المنفردة الظاهرة ودوائر التجميع — للحلقة الذهبية (قصص/بث) فوق الخريطة */
      if (opts.onPlace) try { opts.onPlace(single, cluGroups); } catch (e) { }
    }

    /* الأسماء والشارات: فقط داخل الشاشة الحالية، بالأولوية، وبدون تراكب */
    function labels(single, z, view) {
      var showL = z >= LZ, showT = z >= TZ, boxes = [], visible = [];
      single.forEach(function (it) { if (view.contains(it.ll)) visible.push(it); else if (dots[it.id]) dots[it.id].setFlags(false, false); });
      visible.forEach(function (it) { it._pt = map.latLngToContainerPoint(it.ll); var r = it.id === sel ? 18 : 13; boxes.push([it._pt.x - r, it._pt.y - r, it._pt.x + r, it._pt.y + r]); });
      /* الأسماء والشارات لا تُكتب فوق دوائر التجميع */
      cluBox.forEach(function (c) { if (!view.contains(c[0])) return; var p = map.latLngToContainerPoint(c[0]), r = c[1]; boxes.push([p.x - r, p.y - r, p.x + r, p.y + r]); });
      visible.sort(function (a, b) { return (b.id === sel) - (a.id === sel) || opts.prio(b) - opts.prio(a); });
      function free(bx) {
        for (var i = 0; i < boxes.length; i++) { var o = boxes[i]; if (bx[0] < o[2] && bx[2] > o[0] && bx[1] < o[3] && bx[3] > o[1]) return false; }
        return true;
      }
      var flags = {};
      /* ١) الشارات (عرض/مباشر/خفارة) أولاً */
      visible.forEach(function (it) {
        var m = dots[it.id], d = m && m._d, t = false;
        if (showT && d && d.tag) { var w = m.tagW(), r = m._radius, p = it._pt, bx = [p.x - w / 2, p.y - r - 26, p.x + w / 2, p.y - r - 8]; if (free(bx)) { boxes.push(bx); t = true; } }
        flags[it.id] = [false, t];
      });
      /* ٢) الأسماء */
      var maxL = 140;
      visible.forEach(function (it) {
        var m = dots[it.id], d = m && m._d;
        if (showL && maxL > 0 && d && d.label) {
          var r = m._radius, p = it._pt, w = m.labelW(), bx = [p.x + r + 3, p.y - 10, p.x + r + 8 + w, p.y + 10];
          if (it.id === sel || free(bx)) { boxes.push(bx); flags[it.id][0] = true; maxL--; }
        }
      });
      visible.forEach(function (it) { var f = flags[it.id]; if (dots[it.id]) dots[it.id].setFlags(f[0], f[1]); });
    }

    /* خط Cairo يصل بعد أول رسم: نعيد قياس الأسماء ورسمها به مرة واحدة */
    try {
      if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', function () {
        widthCache.clear(); lblSpr.clear(); for (var id in dots) if (dots[id]._map) dots[id].redraw(); schedule(0);
      });
    } catch (e) {}
    map.on('moveend zoomend', function () { schedule(70); });
    map.on('zoomstart', function () { clearTimeout(timer); });
    map.on('resize', function () { schedule(120); });
    map.on('rotate', function () { schedule(150); });   /* 🧭 4.4.6 بعد التدوير: إعادة توزيع الأسماء بلا تراكب حسب الاتجاه الجديد */
    return { sync: sync, select: select, refresh: function () { place(); }, dots: dots, renderer: renderer,
      redraw: function () { for (var id in dots) if (dots[id]._map) dots[id].redraw(); },
      isDot: function (layer) { return layer instanceof L.ShopDot || layer instanceof L.CluDot; } };
  }
  FastPins.lightBase = false; /* true عند خريطة الشوارع: أسماء داكنة بإطار أبيض */
  FastPins.color = null;
  window.FastPins = FastPins;
})();
