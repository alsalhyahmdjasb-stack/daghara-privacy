/* 🧭 nav.js — 4.4.6 / 4.4.6.1: وضع «اتجاهي»، الملاحة خطوة بخطوة («وصّلني»)، الصوت العربي، و🎙️ صوت أحمد.
   يُحمَّل عند أول استخدام فقط (needNav في index.html): تعريفات فقط، بلا تنفيذ عند التحميل.
   يعتمد على index.html: map، meMarker/meLL، ROT_OK، bearTo، cmpSync، toast، fx، esc، APPCFG، BR، goOut، shops()، needNav. */

/* ============ ١) وضع «اتجاهي»: الخريطة تلف ويا اتجاه التلفون ============
   الاتجاه من GPS (coords.heading) إذا السرعة > 2 م/ث، وإلا من البوصلة (deviceorientationabsolute / webkitCompassHeading للآيفون).
   الزاوية منعّمة حتى ما ترجف، والرسم مرة لكل إطار على الأكثر. */
var HD = { on: false, watch: null, oriEv: null, sm: null, gpsAt: 0, raf: 0, follow: true, cbs: [], zoom: null, last: null };
window.HEADING_ON = false;

function hdNorm(a) { return ((a % 360) + 360) % 360; }
function hdScreenAngle() { try { if (screen.orientation && typeof screen.orientation.angle === 'number') return screen.orientation.angle; } catch (e) {} return +window.orientation || 0; }
function hdFeed(h, src) {   /* h: اتجاه بالدرجات مع عقارب الساعة من الشمال */
  if (h == null || !isFinite(h)) return;
  if (src === 'compass' && Date.now() - HD.gpsAt < 3000) return;   /* GPS أدق أثناء الحركة */
  h = hdNorm(h);
  if (HD.sm == null) HD.sm = h;
  else { var d = ((h - HD.sm) % 360 + 540) % 360 - 180; if (Math.abs(d) < 1.2) return; HD.sm = hdNorm(HD.sm + d * (src === 'gps' ? 0.5 : 0.18)); }
  if (!HD.raf) HD.raf = requestAnimationFrame(hdDraw);
}
function hdDraw() {
  HD.raf = 0; if (!HD.on || HD.sm == null) return;
  try { if (map.setBearing) map.setBearing(-HD.sm); } catch (e) {}
  hdMeArrow();
}
function hdMeArrow() {
  try { var el = meMarker && meMarker.getElement && meMarker.getElement(), d = el && el.querySelector('.me'); if (!d) return;
    d.classList.toggle('hd', HD.on && HD.sm != null);
    d.style.setProperty('--hd', hdNorm((HD.sm || 0) + mapBearing()) + 'deg'); } catch (e) {}
}
function hdOrient(e) {
  var h = null;
  if (typeof e.webkitCompassHeading === 'number') h = e.webkitCompassHeading;   /* iOS: جاهز مع عقارب الساعة */
  else if (e.alpha != null && (e.absolute || e.type === 'deviceorientationabsolute')) h = 360 - e.alpha;
  if (h == null) return;
  hdFeed(h + hdScreenAngle(), 'compass');
}
function hdPos(p) {
  var c = p.coords, ll = [c.latitude, c.longitude];
  HD.last = { ll: ll, acc: c.accuracy, speed: c.speed, heading: c.heading, t: Date.now() };
  /* النقطة الزرقاء بخفة (بدون render كامل لكل قراءة) */
  try { meLL = ll; if (meMarker) meMarker.setLatLng(ll); else meMarker = L.marker(ll, { icon: L.divIcon({ className: '', html: '<div class="me"></div>', iconSize: [20, 20], iconAnchor: [10, 10] }), zIndexOffset: 900 }).addTo(map); } catch (e) {}
  if (c.speed != null && c.speed > 2 && c.heading != null && isFinite(c.heading)) { HD.gpsAt = Date.now(); hdFeed(c.heading, 'gps'); }
  if (HD.follow && !map._animatingZoom) try { map.panTo(ll, { animate: true, duration: 0.5, noMoveStart: true }); } catch (e) {}   /* لا تحريك أثناء حركة تقريب */
  hdMeArrow();
  HD.cbs.forEach(function (f) { try { f(HD.last); } catch (e) { console.error(e); } });
}
function hdDrag() { if (NAV.ovT) { clearTimeout(NAV.ovT); NAV.ovT = 0; }   /* سحب أثناء العرض العام: نخلي الخريطة حرة */
  if (HD.on && HD.follow) { HD.follow = false; toast(NAV.on ? '🧭 الخريطة حرة — اضغط على البطاقة فوق للرجوع' : '🧭 الخريطة حرة — اضغط 📍 للرجوع لموقعك'); } }
function hdVis() { if (!HD.on) return; if (document.hidden && !NAV.on) hdWatch(false); else if (!document.hidden) hdWatch(true); }   /* بطارية: لا GPS والتطبيق بالخلفية (إلا أثناء الملاحة) */
function hdWatch(on) {
  if (on && HD.watch == null && navigator.geolocation)
    HD.watch = navigator.geolocation.watchPosition(hdPos, function (e) { if (e && e.code === 1) { toast(locFailMsg('denied')); headingMode(false); } }, { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 });
  else if (!on && HD.watch != null) { navigator.geolocation.clearWatch(HD.watch); HD.watch = null; }
}

/* on=true/false — perm: وعد إذن البوصلة (طُلب داخل الضغطة في index.html) */
window.headingMode = async function (on, perm) {
  if (!ROT_OK) { if (on) toast('التدوير غير متوفر بهذا الجهاز'); return; }
  if (on && HD.on) { HD.follow = true; if (HD.last) map.panTo(HD.last.ll); return; }
  if (!on) {
    if (!HD.on) return; HD.on = false; window.HEADING_ON = false; hdWatch(false);
    if (HD.oriEv) { window.removeEventListener(HD.oriEv, hdOrient); HD.oriEv = null; }
    map.off('dragstart', hdDrag); document.removeEventListener('visibilitychange', hdVis);
    $('locBtn').classList.remove('hd'); HD.sm = null; hdMeArrow(); return;
  }
  HD.on = true; window.HEADING_ON = true; HD.follow = true; HD.sm = null;
  $('locBtn').classList.add('hd');
  var ok = true; try { ok = await (perm || compassPerm()); } catch (e) { ok = false; }
  if (!HD.on) return;
  if (ok) { HD.oriEv = ('ondeviceorientationabsolute' in window) ? 'deviceorientationabsolute' : 'deviceorientation'; window.addEventListener(HD.oriEv, hdOrient); }
  else toast('🧭 البوصلة غير مسموحة — الاتجاه من GPS أثناء الحركة');
  hdWatch(true); map.on('dragstart', hdDrag); document.addEventListener('visibilitychange', hdVis);
  if (meLL) try { map.setView(meLL, Math.max(map.getZoom(), HD.zoom || 17), { animate: true }); } catch (e) {}
  if (!NAV.on) toast('🧭 «اتجاهي» — الخريطة تلف وياك. اضغط 🧭 أو 📍 للإيقاف');
};

/* ============ ٢) الملاحة خطوة بخطوة («🧭 وصّلني») ============ */
var NAV = { on: false, R: null, k: 1, dest: null, offAt: 0, rrAt: 0, busy: false, mute: false, wl: null, lay: null, ui: null, lastPos: null };

/* --- محرك المسارات (4.4.6.1: موثوقية) ---
   قائمة مزوّدين بالترتيب: APPCFG.routeUrl (بروكسي الـ worker أو أي OSRM) إن وُجد ← OSRM العام ← FOSSGIS OSRM ← Valhalla FOSSGIS.
   كل طلب مهلته 8 ثواني. فشل الشبكة/المهلة/ازدحام الخادم ← المزوّد التالي فوراً، وبعد ما يفشل الكل: جولتين ثانية بعد 0.8 ثم 2 ثانية.
   «ما لكينا طريق» فقط إذا كل المزوّدين ردّوا فعلاً «لا طريق» (بعد محاولة التقريب الأوسع للشارع).
   القالب المخصص يقبل {from} و{to} بصيغة lng,lat — أو {lat1},{lng1},{lat2},{lng2}. كل parse يرجّع {coords, steps, dist, dur}. */
function rtErr(kind, msg) { var e = new Error(msg || kind); e.kind = kind; return e; }   /* kind: noroute | net */
function osrmParse(j) {
  if (!j || j.code !== 'Ok' || !j.routes || !j.routes.length) throw rtErr(/NoRoute|NoSegment|NoMatch/.test(j && j.code) ? 'noroute' : 'net', (j && j.code) || 'bad');
  var r = j.routes[0], st = [];
  (r.legs || []).forEach(function (lg) { (lg.steps || []).forEach(function (s) { var m = s.maneuver || {};
    st.push({ type: m.type || 'turn', mod: m.modifier || '', exit: m.exit || 0, name: s.name || '', ref: s.ref || '', loc: [m.location[1], m.location[0]], dist: +s.distance || 0 }); }); });
  if (!r.geometry || !r.geometry.coordinates || r.geometry.coordinates.length < 2) throw rtErr('net', 'nogeom');
  return { coords: r.geometry.coordinates.map(function (c) { return [c[1], c[0]]; }), steps: st, dist: +r.distance || 0, dur: +r.duration || 0 };
}
/* OSRM: الافتراضي يقرّب لأقرب شارع بلا حد، وإذا ردّ «لا طريق» نعيد مرة بـ snapping=any (يسمح بشوارع جانبية/خدمية قريبة) */
function osrmUrl(base) { return function (f, t, wide) { return base + f + ';' + t + '?steps=true&overview=full&geometries=geojson&alternatives=false' + (wide ? '&snapping=any' : ''); }; }
function polyDec(s, prec) {   /* Encoded polyline (Valhalla = دقة 6) */
  var f = Math.pow(10, prec || 6), out = [], i = 0, lat = 0, lng = 0;
  while (i < s.length) { var b, sh = 0, r = 0; do { b = s.charCodeAt(i++) - 63; r |= (b & 31) << sh; sh += 5; } while (b >= 32); lat += (r & 1) ? ~(r >> 1) : (r >> 1);
    sh = 0; r = 0; do { b = s.charCodeAt(i++) - 63; r |= (b & 31) << sh; sh += 5; } while (b >= 32); lng += (r & 1) ? ~(r >> 1) : (r >> 1); out.push([lat / f, lng / f]); }
  return out;
}
/* أنواع Valhalla ← نفس صيغة الخطوات الداخلية (type/mod مثل OSRM) */
var VH_MAN = { 1: ['depart', 'straight'], 2: ['depart', 'right'], 3: ['depart', 'left'], 4: ['arrive', ''], 5: ['arrive', 'right'], 6: ['arrive', 'left'], 7: ['new name', 'straight'], 8: ['continue', 'straight'],
  9: ['turn', 'slight right'], 10: ['turn', 'right'], 11: ['turn', 'sharp right'], 12: ['turn', 'uturn'], 13: ['turn', 'uturn'], 14: ['turn', 'sharp left'], 15: ['turn', 'left'], 16: ['turn', 'slight left'],
  17: ['on ramp', 'straight'], 18: ['on ramp', 'right'], 19: ['on ramp', 'left'], 20: ['off ramp', 'slight right'], 21: ['off ramp', 'slight left'], 22: ['continue', 'straight'], 23: ['fork', 'slight right'], 24: ['fork', 'slight left'],
  25: ['merge', 'straight'], 26: ['roundabout', ''], 37: ['merge', 'slight right'], 38: ['merge', 'slight left'] };
function vhParse(j) {
  if (!j || !j.trip) throw rtErr(j && /^(442|443|170|171|172)$/.test(String(j.error_code)) ? 'noroute' : 'net', (j && (j.error || j.error_code)) || 'bad');
  var coords = [], st = [], dist = 0, dur = 0;
  (j.trip.legs || []).forEach(function (lg) {
    var sh = polyDec(lg.shape || '', 6), base = coords.length; coords = coords.concat(sh);
    (lg.maneuvers || []).forEach(function (m) { var t = VH_MAN[m.type]; if (!t) return;   /* 27 = الخروج من الفلكة: مدموج بـ26 */
      var p = sh[Math.min(m.begin_shape_index || 0, sh.length - 1)] || sh[0];
      st.push({ type: t[0], mod: t[1], exit: m.roundabout_exit_count || 0, name: (m.street_names && m.street_names[0]) || '', ref: '', loc: [p[0], p[1]], dist: (+m.length || 0) * 1000 }); });
  });
  if (j.trip.summary) { dist = (+j.trip.summary.length || 0) * 1000; dur = +j.trip.summary.time || 0; }
  if (coords.length < 2) throw rtErr('net', 'nogeom');
  return { coords: coords, steps: st, dist: dist, dur: dur };
}
function vhUrl(f, t, wide, from, to) {   /* radius: نقرّب النقطة لأي شارع ضمن 150 م (300 م بالمحاولة الأوسع) */
  var r = wide ? 300 : 150, q = { locations: [{ lat: +from[0], lon: +from[1], radius: r }, { lat: +to[0], lon: +to[1], radius: r }], costing: 'auto', units: 'kilometers', directions_options: { units: 'kilometers' } };
  return 'https://valhalla1.openstreetmap.de/route?json=' + encodeURIComponent(JSON.stringify(q));
}
var ROUTERS = {
  osrm: { name: 'OSRM العام', url: osrmUrl('https://router.project-osrm.org/route/v1/driving/'), parse: osrmParse },
  fossgis: { name: 'FOSSGIS OSRM', url: osrmUrl('https://routing.openstreetmap.de/routed-car/route/v1/driving/'), parse: osrmParse },
  valhalla: { name: 'Valhalla FOSSGIS', url: vhUrl, parse: vhParse }
};
function routeList() {
  var c = window.APPCFG || {}, u = String(c.routeUrl || '').trim(), L0 = [];
  if (u) L0.push({ id: 'custom', name: 'الرابط المخصص', parse: osrmParse, url: function (f, t, wide, from, to) {
    var s = u.indexOf('{') < 0 ? u.replace(/\/?$/, '/') + f + ';' + t + '?steps=true&overview=full&geometries=geojson' :
      u.replace('{from}', f).replace('{to}', t).replace('{lat1}', from[0]).replace('{lng1}', from[1]).replace('{lat2}', to[0]).replace('{lng2}', to[1]);
    return wide && /project-osrm|routed-car|route\/v1/.test(s) ? s + (s.indexOf('?') < 0 ? '?' : '&') + 'snapping=any' : s; } });
  ['osrm', 'fossgis', 'valhalla'].forEach(function (k) { L0.push({ id: k, name: ROUTERS[k].name, url: ROUTERS[k].url, parse: ROUTERS[k].parse }); });
  return L0;
}
function rtSleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function rtOne(P, from, to, wide, fail) {
  var f = (+from[1]).toFixed(6) + ',' + (+from[0]).toFixed(6), t = (+to[1]).toFixed(6) + ',' + (+to[0]).toFixed(6), t0 = Date.now();
  if (fail && fail.indexOf(P.id) >= 0) return Promise.reject(rtErr('net', 'محاكاة فشل'));
  var ac = window.AbortController ? new AbortController() : null, tm = setTimeout(function () { if (ac) ac.abort(); }, 8000);
  return fetch(P.url(f, t, wide, from, to), ac ? { signal: ac.signal, cache: 'no-store' } : { cache: 'no-store' })
    .then(function (r) { if (r.status === 429 || r.status >= 500) throw rtErr('net', 'http ' + r.status); return r.json().catch(function () { throw rtErr('net', 'json ' + r.status); }); })
    .then(function (j) { clearTimeout(tm); var R = P.parse(j); R.via = P.name; console.info('🧭 مسار: ' + P.name + ' ✓ ' + (Date.now() - t0) + ' ms' + (wide ? ' (تقريب أوسع)' : '')); return R; },
      function (e) { clearTimeout(tm); throw e && e.kind ? e : rtErr('net', (e && e.name === 'AbortError') ? 'مهلة 8 ث' : String(e && e.message || e)); });
}
/* opts: {only:'custom'|id, fail:[ids] لمحاكاة الفشل, onTry(round, name)} */
async function routeFetch(from, to, opts) {
  opts = opts || {}; var list = routeList().filter(function (p) { return !opts.only || p.id === opts.only; }), no = {}, last = null;
  if (!list.length) throw rtErr('net', 'noprovider');
  var waits = [0, 800, 2000];
  for (var round = 0; round < waits.length; round++) {
    if (waits[round]) await rtSleep(waits[round]);
    for (var i = 0; i < list.length; i++) {
      var P = list[i]; if (no[P.id]) continue;
      if (opts.onTry) try { opts.onTry(round, P.name); } catch (e) {}
      try { return await rtOne(P, from, to, false, opts.fail); }
      catch (e) {
        last = e; console.warn('🧭 مسار: ' + P.name + ' ✕ ' + (e.kind || '') + ' ' + e.message);
        if (e.kind === 'noroute') {   /* قبل ما نصدّق «لا طريق»: نقرّب النقاط للشارع بنطاق أوسع */
          try { return await rtOne(P, from, to, true, opts.fail); } catch (e2) { last = e2; console.warn('🧭 مسار: ' + P.name + ' (أوسع) ✕ ' + (e2.kind || '') + ' ' + e2.message); if (e2.kind === 'noroute') no[P.id] = 1; }
        }
      }
    }
    if (list.every(function (p) { return no[p.id]; })) throw rtErr('noroute', 'كل المزوّدين: لا طريق');
  }
  throw rtErr('net', last ? last.message : 'net');
}

/* --- هندسة بسيطة بالمتر (إسقاط محلي — كافٍ لمسافات المدينة) --- */
function nvXY(ll, o) { return [(ll[1] - o[1]) * 111320 * Math.cos(o[0] * Math.PI / 180), (ll[0] - o[0]) * 110540]; }
function nvPrep(R) {
  var o = R.coords[0]; R.o = o; R.xy = R.coords.map(function (c) { return nvXY(c, o); }); R.cum = [0];
  for (var i = 1; i < R.xy.length; i++) R.cum.push(R.cum[i - 1] + Math.hypot(R.xy[i][0] - R.xy[i - 1][0], R.xy[i][1] - R.xy[i - 1][1]));
  R.len = R.cum[R.cum.length - 1] || R.dist || 1;
  var j = 0; R.steps.forEach(function (s) { var p = nvXY(s.loc, o), best = 1e12, bi = j;
    for (var i = j; i < R.xy.length; i++) { var d = Math.hypot(R.xy[i][0] - p[0], R.xy[i][1] - p[1]); if (d < best) { best = d; bi = i; } if (best < 1 && i > bi + 3) break; }
    j = bi; s.at = R.cum[bi]; s.said = {}; });
  return R;
}
function nvSnap(ll) {   /* أقرب نقطة على المسار: نبحث قرب آخر موقع أولاً، ثم المسار كله إن ابتعد */
  var R = NAV.R, p = nvXY(ll, R.o), from = Math.max(0, (NAV.si || 0) - 5), to = Math.min(R.xy.length - 1, (NAV.si || 0) + 120);
  function scan(a, b) { var best = { d: 1e12 };
    for (var i = a; i < b; i++) { var A = R.xy[i], B = R.xy[i + 1], dx = B[0] - A[0], dy = B[1] - A[1], L2 = dx * dx + dy * dy, t = L2 ? Math.max(0, Math.min(1, ((p[0] - A[0]) * dx + (p[1] - A[1]) * dy) / L2)) : 0;
      var d = Math.hypot(A[0] + t * dx - p[0], A[1] + t * dy - p[1]); if (d < best.d) best = { d: d, i: i, t: t, along: R.cum[i] + t * Math.sqrt(L2) }; }
    return best; }
  var s = scan(from, to); if (s.d > 40) { var s2 = scan(0, R.xy.length - 1); if (s2.d < s.d) s = s2; }
  if (s.i != null) NAV.si = s.i; return s;
}

/* --- التعليمات بالعربي (من maneuver type و modifier) ---
   opts: {dist, now, landmark, area, dest} — landmark/area اختياريان (جاهزان لدليل الطريق والأحياء في 4.4.7) */
var NV_ORD = ['', 'الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن'];
function arDist(m) {
  if (m >= 1000) { var k = Math.round(m / 100) / 10; return (k % 1 ? k.toFixed(1) : String(k)) + ' كيلو'; }
  if (m >= 100) return Math.round(m / 50) * 50 + ' متر';
  return Math.max(10, Math.round(m / 10) * 10) + ' متر';
}
function nvTurn(mod) {
  return ({ right: 'لف يمين', left: 'لف يسار', 'slight right': 'ميّل يمين', 'slight left': 'ميّل يسار', 'sharp right': 'لف يمين حاد', 'sharp left': 'لف يسار حاد', uturn: 'ارجع بالعكس (يوتيرن)' })[mod] || 'استمر مستقيم';
}
function nvAct(st) {
  var t = st.type, m = st.mod || '';
  if (t === 'arrive') return 'وصلت';
  if (/roundabout|rotary/.test(t)) return st.exit ? 'بالفلكة، اطلع من المخرج ' + (NV_ORD[st.exit] || ('رقم ' + st.exit)) : 'بالفلكة، ' + nvTurn(m);
  if (t === 'depart') return m && m !== 'straight' ? nvTurn(m) : 'استمر مستقيم';
  if (t === 'fork') return /right/.test(m) ? 'خذ اليمين بالتفرع' : /left/.test(m) ? 'خذ اليسار بالتفرع' : 'استمر مستقيم بالتفرع';
  if (t === 'end of road') return 'بنهاية الشارع، ' + nvTurn(m);
  if (t === 'merge') return 'ادخل بالشارع ' + (/right/.test(m) ? 'من اليمين' : /left/.test(m) ? 'من اليسار' : '');
  if (t === 'new name' || t === 'continue' || t === 'notification') return (!m || m === 'straight') ? 'استمر مستقيم' : nvTurn(m);
  return nvTurn(m);   /* turn، on ramp، off ramp… */
}
function navInstr(st, opts) {
  opts = opts || {}; var act = nvAct(st), d = opts.dist, nm = String(st.name || '').trim();
  if (st.type === 'arrive') return d != null && d > 30 ? 'بعد ' + arDist(d) + '، توصل' + (opts.dest ? ' لـ' + opts.dest : '') : 'وصلت 🎉';
  var now = opts.now || (d != null && d <= 25);
  if (now && !/^استمر/.test(act)) act += ' هسه';
  if (/[؀-ۿ]/.test(nm)) act += ' على ' + nm;   /* اسم الشارع إذا موجود بالعربي */
  if (opts.landmark) act += ' عند ' + opts.landmark;
  if (opts.area) act += ' ب' + opts.area;
  return now || d == null ? act : 'بعد ' + arDist(d) + '، ' + act;
}
window.navInstr = navInstr;
function nvArrow(st) {
  var t = st.type, m = st.mod || '';
  if (t === 'arrive') return '🏁';
  if (/roundabout|rotary/.test(t)) return '🔄';
  return ({ right: '➡️', left: '⬅️', 'slight right': '↗️', 'slight left': '↖️', 'sharp right': '↘️', 'sharp left': '↙️', uturn: '↩️' })[m] || '⬆️';
}
function navSay(text, opts) { if (NAV.mute) return; try { if (typeof window.speak === 'function') window.speak(String(text).replace(/🎉/g, ''), opts || { nav: true }); } catch (e) {} try { if (navigator.vibrate) navigator.vibrate(60); } catch (e) {} }

/* --- الشاشة --- */
function nvCss() {
  if (document.getElementById('navCss')) return;
  var s = document.createElement('style'); s.id = 'navCss';
  s.textContent = 'body.nav-on #fabs,body.nav-on #sheet,body.nav-on #bnav,body.nav-on header,body.nav-on .qadd-fab,body.nav-on #cmpBtn{display:none!important}' +
    '.nav-ui{position:fixed;inset:0;z-index:1500;pointer-events:none;font-family:Cairo,sans-serif}.nav-ui>*{pointer-events:auto}' +
    '.nv-top{position:absolute;top:calc(10px + env(safe-area-inset-top));left:10px;right:10px;display:flex;gap:12px;align-items:center;padding:12px 14px;border-radius:20px;background:linear-gradient(135deg,var(--b1,#14020F),var(--b2,#6B1153));color:#fff;border:1.5px solid #E5B93C;box-shadow:0 8px 24px rgba(0,0,0,.35)}' +
    '.nv-ar{font-size:42px;line-height:1;min-width:52px;text-align:center}.nv-tx{flex:1;min-width:0}.nv-tx b{display:block;font:900 26px/1.15 Cairo,sans-serif;color:#F3DE8A}.nv-tx span{display:block;font:800 16px/1.5 Cairo,sans-serif}.nv-tx small{display:block;opacity:.8;font:700 12px/1.4 Cairo,sans-serif}' +
    '.nv-bot{position:absolute;bottom:calc(12px + env(safe-area-inset-bottom));left:10px;right:10px;display:flex;gap:8px;align-items:center;padding:10px 12px;border-radius:18px;background:var(--sf,#fff);color:var(--tx1,#111);box-shadow:0 8px 24px rgba(0,0,0,.3)}' +
    '.nv-sum{flex:1;min-width:0}.nv-sum b{font:900 20px Cairo,sans-serif;color:#16A34A}.nv-sum small{display:block;font:800 12.5px/1.4 Cairo,sans-serif;color:var(--muted,#666)}' +
    '.nv-bot button{border:0;border-radius:14px;width:48px;height:48px;font-size:20px;background:var(--sf2,#eee);color:inherit;cursor:pointer;flex:none}.nv-bot #nvX{background:#DC2626;color:#fff}' +
    '.nv-msg{position:absolute;left:14px;right:14px;top:38%;padding:16px;border-radius:18px;background:var(--sf,#fff);color:var(--tx1,#111);text-align:center;font:800 15px/1.7 Cairo,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.35)}.nv-msg[hidden]{display:none}' +
    '.nv-msg button{display:block;width:100%;margin-top:8px;border:0;border-radius:12px;padding:11px;font:900 14px Cairo,sans-serif;background:var(--goldg,linear-gradient(135deg,#FBF0C0,#E6C35C 45%,#C9A13A));color:#2A1A02;cursor:pointer}.nv-msg button.g2{background:var(--sf2,#eee);color:inherit}';
  document.head.appendChild(s);
}
function nvUi() {
  if (NAV.ui) return NAV.ui; nvCss();
  var d = document.createElement('div'); d.className = 'nav-ui'; d.id = 'navUi';
  d.innerHTML = '<div class="nv-top"><div class="nv-ar" id="nvAr">🧭</div><div class="nv-tx"><b id="nvDist">دا أحسب الطريق…</b><span id="nvTxt"></span><small id="nvSt"></small></div></div>' +
    '<div class="nv-msg" id="nvMsg" hidden></div>' +
    '<div class="nv-bot"><div class="nv-sum"><b id="nvEta">--</b><small id="nvRem"></small></div>' +
    '<button type="button" id="nvMute" aria-label="كتم أو تشغيل الصوت">🔊</button><button type="button" id="nvG" aria-label="افتح بخرائط گوگل">🗺️</button><button type="button" id="nvX" aria-label="إنهاء الملاحة">✖</button></div>';
  document.body.appendChild(d); NAV.ui = d;
  d.querySelector('.nv-top').onclick = function () { HD.follow = true; if (NAV.lastPos) try { map.panTo(NAV.lastPos); } catch (e) {} };   /* بعد سحب الخريطة: ضغطة على البطاقة ترجعك */
  $('nvX').onclick = function () { navStop(); };
  $('nvMute').onclick = function () { NAV.mute = !NAV.mute; this.textContent = NAV.mute ? '🔇' : '🔊'; if (NAV.mute) try { vpStop(); window.speechSynthesis && speechSynthesis.cancel(); if (window.Android && Android.stopSpeak) Android.stopSpeak(); } catch (e) {} toast(NAV.mute ? '🔇 الصوت مكتوم' : '🔊 الصوت شغّال'); };
  $('nvG').onclick = function () { nvGoogle(); };
  return d;
}
function nvGoogle() { var t = NAV.dest && NAV.dest.ll; if (!t) return; goOut('https://www.google.com/maps/dir/?api=1&destination=' + t[0] + ',' + t[1] + '&travelmode=driving'); }
function nvMsg(html, btns) {
  var m = $('nvMsg'); if (!html) { m.hidden = true; return; }
  m.innerHTML = html + (btns || []).map(function (b, i) { return '<button type="button" data-nb="' + i + '" class="' + (b.cls || '') + '">' + b.t + '</button>'; }).join('');
  m.hidden = false; m.querySelectorAll('[data-nb]').forEach(function (x) { x.onclick = function () { btns[+x.dataset.nb].f(); }; });
}
function nvFail(why) {
  $('nvAr').textContent = '😕'; $('nvDist').textContent = 'تعذّر حساب الطريق'; $('nvTxt').textContent = ''; $('nvSt').textContent = '';
  nvMsg((why === 'noroute' ? '😕 ما لكينا طريق بالسيارة لهذا المكان.' : why === 'pos' ? '📍 ما كدرنا نعرف موقعك.' :
      navigator.onLine === false ? '📶 ماكو إنترنت — ما كدرنا نحسب الطريق.' : '📶 خوادم الطرق مشغولة هسه — حاول مرة ثانية بعد شوية.') + '<br><small>تقدر تكمل بخرائط گوگل:</small>',
    [{ t: '🗺️ افتح بخرائط گوگل', f: nvGoogle }, { t: '🔁 حاول مرة ثانية', cls: 'g2', f: function () { nvMsg(''); nvRoute(true); } }]);
}
function nvFmtTime(s) { var m = Math.max(1, Math.round(s / 60)); return m < 60 ? m + ' دقيقة' : Math.floor(m / 60) + ' ساعة' + (m % 60 ? ' و' + (m % 60) + ' د' : ''); }
/* خط الطريق (4.4.6.1): pane خاص داخل rotatePane (ينلف ويا الخريطة) فوق البلاطات (200) وتحت دبابيس المحلات (overlayPane 400)،
   بـ SVG خاص بيه (مو canvas المشترك) + إعادة ضبط بعد كل تقريب/تحريك حتى ما يزحف أو يختفي بالزووم القريب */
function nvRend() {
  if (NAV.rend) return NAV.rend;
  if (!map.getPane('navRoute')) { var p = map.createPane('navRoute', map.getPane('rotatePane') || map.getPane('mapPane')); p.style.zIndex = 390; p.style.pointerEvents = 'none'; }
  NAV.rend = L.svg({ pane: 'navRoute', padding: 0.8 });
  return NAV.rend;
}
function nvRendFix() { var r = NAV.rend; if (!NAV.on || !r || !r._map) return; try { if (r._reset) r._reset(); else r._update(); } catch (e) {} }
function nvDraw() {
  var R = NAV.R, r = nvRend(); if (NAV.lay) map.removeLayer(NAV.lay);
  var col = (window.BR && BR.b2) || '#6B1153', o = { renderer: r, interactive: false, lineJoin: 'round', lineCap: 'round' };
  NAV.lDone = L.polyline([], L.extend({ color: '#9CA3AF', weight: 7, opacity: .75 }, o));   /* الجزء المقطوع: رمادي باهت */
  NAV.lCase = L.polyline(R.coords, L.extend({ color: '#FFFFFF', weight: 11, opacity: .95 }, o));   /* حدّ أبيض يبين فوق القمر الصناعي */
  NAV.lMain = L.polyline(R.coords, L.extend({ color: col, weight: 7, opacity: 1 }, o));
  NAV.lay = L.layerGroup([NAV.lDone, NAV.lCase, NAV.lMain,
    L.marker(NAV.dest.ll, { interactive: false, zIndexOffset: 800, icon: L.divIcon({ className: '', iconSize: [40, 48], iconAnchor: [20, 46],
      html: '<div style="width:40px;height:40px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:' + col + ';border:3px solid #E5B93C;box-shadow:0 3px 8px rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center"><span style="transform:rotate(45deg);font-size:20px;line-height:1">🏁</span></div>' }) })]).addTo(map);
  NAV.doneI = -1;
}
function nvLineUpd(s) {   /* يقسم الخط عند موقعك: الماضي رمادي والباقي بلون الثيم */
  var R = NAV.R; if (!R || !NAV.lMain || s.i == null || s.d > 40) return;
  var A = R.coords[s.i], B = R.coords[s.i + 1] || A, t = s.t || 0, P = [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t];
  if (NAV.doneI === s.i && NAV.doneT != null && Math.abs(NAV.doneT - t) < 0.15) return; NAV.doneI = s.i; NAV.doneT = t;
  var rest = [P].concat(R.coords.slice(s.i + 1));
  NAV.lDone.setLatLngs(R.coords.slice(0, s.i + 1).concat([P])); NAV.lCase.setLatLngs(rest); NAV.lMain.setLatLngs(rest);
}
/* ببداية الملاحة: عرض عام للطريق كامل لثانيتين، وبعدين يرجع للمتابعة (إلا إذا المستخدم سحب الخريطة) */
function nvOverview() {
  var R = NAV.R; if (!R) return;
  HD.follow = false; clearTimeout(NAV.ovT);
  try { map.fitBounds(L.latLngBounds(R.coords.concat([NAV.dest.ll])), { paddingTopLeft: [30, 150], paddingBottomRight: [30, 110], maxZoom: 17, animate: true }); } catch (e) {}
  NAV.ovT = setTimeout(function () { NAV.ovT = 0; if (!NAV.on) return; HD.follow = true; var p = NAV.lastPos || meLL; if (p) try { map.setView(p, 17.5, { animate: true }); } catch (e) {} }, 2600);
}
async function nvRoute(first) {
  if (NAV.busy) return; NAV.busy = true;
  var from = NAV.lastPos || meLL;
  try {
    if (!from) throw new Error('nopos');
    var R = nvPrep(await routeFetch(from, NAV.dest.ll, { onTry: function (round) {
      if (!NAV.on || NAV.R) return; $('nvAr').textContent = '🧭'; $('nvDist').textContent = 'دا أحسب الطريق…';
      $('nvTxt').textContent = round ? 'الخادم مشغول، دا أحاول مرة ثانية…' : ''; } })); if (!NAV.on) return;
    NAV.R = R; NAV.k = 1; NAV.si = 0; NAV.offAt = 0; nvMsg(''); nvDraw(); if (first) nvOverview();
    var nx = R.steps[1] || R.steps[0];
    if (first && nx) { var sp = nvSpeech(nx, { dist: nx.at, dest: NAV.dest.name, next: R.steps[2] }); navSay('هلا بيك، يلا نوصلك. ' + sp.text, { keys: ['start'].concat(sp.keys) }); }
    if (nx && first) { if (nx.at <= 260) nx.said['1'] = 1; if (nx.at <= 70) nx.said['2'] = 1; }   /* لا نكرر ما قلناه بجملة البداية */
    nvTick(NAV.lastPos || from);
  } catch (e) { console.warn('🧭 route', e); if (NAV.on) { if (first || !NAV.R) nvFail(e && e.message === 'nopos' ? 'pos' : (e && e.kind) || 'net'); else toast('📶 ما كدرنا نعيد حساب الطريق — نكمل بالقديم'); } }
  finally { NAV.busy = false; }
}
function nvTick(ll) {
  var R = NAV.R; if (!R || !ll) return;
  var s = nvSnap(ll), now = Date.now();
  /* إعادة الحساب: أبعد من 40 م عن المسار لمدة ثانيتين */
  if (s.d > 40) { if (!NAV.offAt) NAV.offAt = now; else if (now - NAV.offAt > 2000 && now - NAV.rrAt > 8000 && !NAV.busy) { NAV.rrAt = now; NAV.offAt = 0; navSay('دا أعيد حساب الطريق', { keys: ['reroute'] }); toast('🔁 دا أعيد حساب الطريق'); nvRoute(false); return; } }
  else NAV.offAt = 0;
  nvLineUpd(s);
  var along = s.along, st;
  while (NAV.k < R.steps.length - 1 && R.steps[NAV.k].at <= along + 8) NAV.k++;
  st = R.steps[NAV.k]; if (!st) return;
  var d = Math.max(0, st.at - along), rem = Math.max(0, R.len - along), remT = R.dur * (rem / R.len);
  $('nvAr').textContent = nvArrow(st); $('nvDist').textContent = d > 25 || st.type === 'arrive' ? arDist(d) : 'هسه';
  $('nvTxt').textContent = navInstr(st, { now: true, dest: NAV.dest.name }).replace(' هسه', '');
  var after = R.steps[NAV.k + 1]; $('nvSt').textContent = after && st.type !== 'arrive' ? 'بعدها: ' + nvAct(after) : (NAV.dest.name ? '📍 ' + NAV.dest.name : '');
  var eta = new Date(now + remT * 1000);
  $('nvEta').textContent = nvFmtTime(remT); $('nvRem').textContent = arDist(rem) + ' • الوصول ' + eta.toLocaleTimeString('ar-IQ', { hour: 'numeric', minute: '2-digit' });
  /* الإعلانات الصوتية: ~250 م ثم ~60 م ثم عند المنعطف — كل واحد مرة وحدة */
  function say(o) { var sp = nvSpeech(st, L.extend({ next: after, dest: NAV.dest.name }, o)); navSay(sp.text, { keys: sp.keys }); }
  if (st.type === 'arrive') { if (d <= 25 && !st.said.a) { st.said.a = 1; nvArrive(); } else if (d <= 120 && d > 25 && !st.said['2']) { st.said['2'] = 1; say({ dist: d }); } return; }
  if (d <= 20 && !st.said['3']) { st.said['3'] = st.said['2'] = st.said['1'] = 1; say({ now: true }); }
  else if (d <= 70 && d > 20 && !st.said['2']) { st.said['2'] = st.said['1'] = 1; say({ dist: d }); }
  else if (d <= 260 && d > 90 && !st.said['1']) { st.said['1'] = 1; say({ dist: d }); }
}
function nvArrive() {
  navSay('وصلت، الله وياك', { keys: ['arrive'] }); try { fx && fx('cheer'); } catch (e) {}
  $('nvAr').textContent = '🎉'; $('nvDist').textContent = 'وصلت'; $('nvTxt').textContent = NAV.dest.name || ''; $('nvSt').textContent = '';
  setTimeout(function () { if (NAV.on) navStop(); }, 6000);
}
function nvPos(p) {
  if (!NAV.on) return; NAV.lastPos = p.ll;
  /* إشارة الموقع ضعيفة (دقة أسوأ من 60 م لعشر ثواني) — تنبيه مرة كل دقيقتين على الأكثر */
  var now = Date.now();
  if (p.acc > 60) { if (!NAV.weakAt) NAV.weakAt = now; else if (now - NAV.weakAt > 10000 && now - (NAV.weakSaid || 0) > 120000) { NAV.weakSaid = now; navSay('إشارة الموقع ضعيفة', { keys: ['gps_weak'] }); } }
  else NAV.weakAt = 0;
  if (p.acc > 120) return;   /* قراءة سيئة جداً: لا نعيد الحساب عليها */
  nvTick(p.ll);
}
/* الشاشة تبقى شغالة: Wake Lock للويب و FLAG_KEEP_SCREEN_ON للأندرويد */
async function nvWake(on) {
  try { if (window.Android && Android.keepScreenOn) Android.keepScreenOn(!!on); } catch (e) {}
  try { if (on && navigator.wakeLock && !NAV.wl && !document.hidden) { NAV.wl = await navigator.wakeLock.request('screen'); NAV.wl.addEventListener('release', function () { NAV.wl = null; }); }
    else if (!on && NAV.wl) { NAV.wl.release(); NAV.wl = null; } } catch (e) {}
}
function nvVis() { if (NAV.on && !document.hidden) nvWake(true); }

/* dest = {ll:[lat,lng], name} — perm: وعد إذن البوصلة من الضغطة نفسها */
window.navStart = function (dest, perm) {
  if (!dest || !Array.isArray(dest.ll) || !isFinite(+dest.ll[0]) || !isFinite(+dest.ll[1])) { toast('😕 موقع المكان غير معروف'); return; }
  withLocPermission(function () {
    if (NAV.on) navStop(true);
    NAV.on = true; NAV.dest = { ll: [+dest.ll[0], +dest.ll[1]], name: String(dest.name || '').slice(0, 60) }; NAV.R = null; NAV.mute = false; NAV.lastPos = null;
    document.querySelectorAll('.overlay.show').forEach(function (o) { try { hide(o.id); } catch (e) {} });
    try { if (typeof sheetSet === 'function') sheetSet('min'); } catch (e) {}
    nvUi(); NAV.ui.hidden = false; $('nvMute').textContent = '🔊'; $('nvAr').textContent = '🧭'; $('nvDist').textContent = 'دا أحسب الطريق…'; $('nvTxt').textContent = ''; $('nvSt').textContent = NAV.dest.name ? '📍 ' + NAV.dest.name : ''; $('nvEta').textContent = '--'; $('nvRem').textContent = ''; nvMsg('');
    try { if (window.Android && Android.ttsState) Android.ttsState(); else if (window.speechSynthesis) speechSynthesis.getVoices(); } catch (e) {}   /* تجهيز الصوت مبكراً */
    vpCtx(); vpLoad();   /* 🎙️ صوت أحمد: الفهرس والمقاطع الناقصة (الباقي من الكاش) */
    NAV.weakAt = 0;
    document.body.classList.add('nav-on'); HD.zoom = 17.5; HD.cbs = [nvPos]; nvWake(true); document.addEventListener('visibilitychange', nvVis);
    map.on('zoomend moveend', nvRendFix);
    headingMode(true, perm);   /* التقريب لـ17.5 يصير داخل headingMode (HD.zoom) — بدون setZoom ثاني بنفس اللحظة: تقريبين متزامنين يزحّفون خط الطريق */
    var fresh = meLL && HD.last && Date.now() - HD.last.t < 30000;
    if (fresh) { NAV.lastPos = meLL; nvRoute(true); return; }
    getLoc(true, function (p) { if (!NAV.on || NAV.R || NAV.busy) return; NAV.lastPos = [p.coords.latitude, p.coords.longitude]; nvRoute(true); },
      function (code) { if (NAV.on && !NAV.R) { toast(locFailMsg(code)); nvFail('pos'); } });
  });
};
window.navStop = function (quiet) {
  if (!NAV.on) return; NAV.on = false; NAV.R = null; HD.cbs = []; HD.zoom = null;
  if (NAV.lay) { map.removeLayer(NAV.lay); NAV.lay = null; } NAV.lMain = NAV.lCase = NAV.lDone = null;
  clearTimeout(NAV.ovT); NAV.ovT = 0; map.off('zoomend moveend', nvRendFix);
  if (NAV.ui) NAV.ui.hidden = true; document.body.classList.remove('nav-on');
  document.removeEventListener('visibilitychange', nvVis); nvWake(false);
  try { vpStop(); window.speechSynthesis && speechSynthesis.cancel(); if (window.Android && Android.stopSpeak) Android.stopSpeak(); } catch (e) {}
  if (!quiet) { headingMode(false); bearTo(0); }
};

/* ============ ٣) الصوت العربي: speak(text, opts) ============
   - أندرويد: جسر Android.speak (TextToSpeech بالعربي، الموسيقى تنخفض مؤقتاً ولا تنقطع).
   - الويب والآيفون: speechSynthesis بصوت عربي إن وُجد.
   - لا صوت عربي بالجهاز: تنبيه مرة وحدة يشرح التنزيل، والملاحة تكمل بالنص والاهتزاز.
   - opts.clip: رابط مقطع صوت مسجّل (جاهز لصوت أحمد في 4.4.7) — يُشغَّل بدل TTS، وإن فشل نرجع للـ TTS.
   - opts.test: للتجربة من الإعدادات حتى لو الصوت مطفأ. الإعداد: daghara_navv (تشغيل/إيقاف) وdaghara_navr (السرعة). */
var SPK = { st: null, voice: null, warned: false, audio: null };
function spkOn() { return vpMode() !== 'off'; }
function spkRate() { try { return Math.min(1.6, Math.max(0.6, +localStorage.getItem('daghara_navr') || 0.9)); } catch (e) { return 0.9; } }   /* 4.4.6.1: الافتراضي 0.9 أوضح */
function spkVoice() {   /* أفضل صوت عربي: Premium/Enhanced/Neural أولاً، ثم المحلي (بلا إنترنت)، ثم العراقي/السعودي/المصري */
  if (!window.speechSynthesis) return null; if (SPK.voice) return SPK.voice;
  var V = (speechSynthesis.getVoices() || []).filter(function (v) { return /^ar\b|^ar[-_]/i.test(v.lang || ''); });
  function score(v) { var n = (v.name || '') + ' ' + (v.voiceURI || ''), s = 0;
    if (/premium/i.test(n)) s += 40; else if (/enhanced|neural|natural|wavenet/i.test(n)) s += 30;
    if (v.localService) s += 10; var l = v.lang || ''; s += /IQ/i.test(l) ? 5 : /SA/i.test(l) ? 4 : /EG/i.test(l) ? 3 : 0; if (/compact/i.test(n)) s -= 15; return s; }
  V.sort(function (a, b) { return score(b) - score(a); });
  SPK.voice = V[0] || null;
  return SPK.voice;
}
function spkMissing() {
  if (SPK.warned) return; SPK.warned = true;
  try { if (localStorage.getItem('daghara_ttsw') === '1') return; localStorage.setItem('daghara_ttsw', '1'); } catch (e) {}
  var andr = !!(window.Android && Android.openTtsSettings);
  var txt = andr ? 'جهازك ما بيه صوت عربي للملاحة. لتفعيله: نزّل «خدمات الكلام من Google» من Play، ثم الإعدادات ← النظام ← اللغات ← تحويل النص إلى كلام ← نزّل «العربية».'
    : 'جهازك ما بيه صوت عربي. بالآيفون: الإعدادات ← تسهيلات الاستخدام ← المحتوى المنطوق ← الأصوات ← العربية.';
  var d = document.createElement('div'); d.className = 'nv-msg'; d.style.cssText = 'position:fixed;z-index:1600;left:14px;right:14px;top:30%'; nvCss();
  d.innerHTML = '🔇 ' + txt + '<br><small>الملاحة تكمل بالنص والاهتزاز.</small>' + (andr ? '<button type="button" data-k="s">⚙️ افتح إعدادات الكلام</button>' : '') + '<button type="button" class="g2" data-k="x">فهمت</button>';
  document.body.appendChild(d);
  d.onclick = function (e) { var b = e.target.closest('[data-k]'); if (!b) return; if (b.dataset.k === 's') try { Android.openTtsSettings(); } catch (x) {} d.remove(); };
}
window.__tts = function (st) { SPK.st = st; if (st === 'missing') spkMissing(); };
function spkTts(text, rate) {
  if (window.Android && typeof Android.speak === 'function') { try { Android.speak(text, rate); return true; } catch (e) {} }
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) { spkMissing(); return false; }
  var v = spkVoice();
  if (!v && (speechSynthesis.getVoices() || []).length) { spkMissing(); return false; }   /* الأصوات وصلت وما بيها عربي */
  try {
    speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(text); u.lang = v ? v.lang : 'ar-SA'; if (v) u.voice = v; u.rate = rate; u.pitch = 1;
    speechSynthesis.speak(u); return true;
  } catch (e) { spkMissing(); return false; }
}
window.speak = function (text, opts) {
  opts = opts || {}; text = String(text || '').trim(); if (!text) return false;
  if (!opts.test && !spkOn()) return false;
  if (opts.test && !spkOn()) toast('🔊 صوت الملاحة مطفأ — هذي تجربة فقط');
  var rate = spkRate();
  if (opts.clip) {   /* مقطع مسجّل برابط (جاهز لـ4.4.7) */
    try { if (SPK.audio) SPK.audio.pause(); var a = SPK.audio = new Audio(opts.clip); a.playbackRate = rate; a.onerror = function () { spkTts(text, rate); }; a.play().catch(function () { spkTts(text, rate); }); return true; } catch (e) {}
  }
  /* 🎙️ صوت أحمد: كل مقاطع الجملة موجودة ← تشغيل متتالي، وإلا الجملة كلها بالصوت الآلي */
  var voice = opts.voice || vpMode();
  if (voice === 'ahmed' && opts.keys && vpHas(opts.keys)) {
    try { window.speechSynthesis && speechSynthesis.cancel(); if (window.Android && Android.stopSpeak) Android.stopSpeak(); } catch (e) {}
    vpPlay(opts.keys).then(function (ok) { if (!ok) spkTts(text, rate); }); return true;
  }
  vpStop();
  return spkTts(text, rate);
};
/* الآيفون/كروم: قائمة الأصوات تصل متأخرة */
try { if (window.speechSynthesis && 'onvoiceschanged' in speechSynthesis) speechSynthesis.addEventListener('voiceschanged', function () { SPK.voice = null; }); } catch (e) {}

/* ============ ٤) 🎙️ صوت أحمد (4.4.6.1): عبارات ثابتة مسجّلة يركّب منها الجمل ============
   الحزمة الافتراضية «ahmed» (حزم الأصوات بـ4.4.7 تبني عليها بلا نقل بيانات): navvoice/{pack} فهرس keys، و navvoice/{pack}/clips/{key} المقطع
   {d: dataURL مضغوط ~32kbps أحادي, mime, s/e: بداية ونهاية الكلام بعد قص الصمت (ثانية), g: تطبيع الصوت, dur, at}.
   كاش محلي (Cache API) حتى يشتغل أوفلاين. التشغيل بـ Web Audio متتالي بلا فراغات مزعجة.
   قاعدة الاحتياط: إذا نقص أي مقطع للجملة ← الجملة كلها بالصوت الآلي (مو خليط). */
var VOICE_PACK = 'ahmed';
var VP_PHR = [
  ['start', 'هلا بيك، يلا نوصلك', 'ترحيب'],
  ['d50', 'بعد خمسين متر', 'المسافات'], ['d100', 'بعد مية متر', 'المسافات'], ['d150', 'بعد مية وخمسين متر', 'المسافات'], ['d200', 'بعد ميتين متر', 'المسافات'],
  ['d300', 'بعد ثلاثمية متر', 'المسافات'], ['d400', 'بعد أربعمية متر', 'المسافات'], ['d500', 'بعد خمسمية متر', 'المسافات'], ['d700', 'بعد سبعمية متر', 'المسافات'],
  ['d1k', 'بعد كيلو', 'المسافات'], ['d1_5k', 'بعد كيلو ونص', 'المسافات'], ['d2k', 'بعد كيلوين', 'المسافات'], ['d3k', 'بعد ثلاث كيلوات', 'المسافات'], ['dfar', 'استمر لمسافة طويلة', 'المسافات'],
  ['right', 'لف يمين', 'الحركات'], ['left', 'لف يسار', 'الحركات'], ['slight_right', 'ميّل يمين', 'الحركات'], ['slight_left', 'ميّل يسار', 'الحركات'],
  ['sharp_right', 'لف يمين حاد', 'الحركات'], ['sharp_left', 'لف يسار حاد', 'الحركات'], ['straight', 'استمر مستقيم', 'الحركات'], ['uturn', 'ارجع', 'الحركات'],
  ['rb_exit1', 'بالفلكة، اطلع من المخرج الأول', 'الفلكات'], ['rb_exit2', 'بالفلكة، اطلع من المخرج الثاني', 'الفلكات'], ['rb_exit3', 'بالفلكة، اطلع من المخرج الثالث', 'الفلكات'], ['rb_exit4', 'بالفلكة، اطلع من المخرج الرابع', 'الفلكات'],
  ['end_right', 'بنهاية الشارع لف يمين', 'نهاية الشارع'], ['end_left', 'بنهاية الشارع لف يسار', 'نهاية الشارع'],
  ['then', 'بعدها', 'الوصل'],
  ['reroute', 'دا أعيد حساب الطريق', 'الحالات'], ['arrive_soon', 'قربت توصل', 'الحالات'], ['arrive', 'وصلت، الله وياك', 'الحالات'], ['gps_weak', 'إشارة الموقع ضعيفة', 'الحالات']
];
var VP_DIST = { d50: 50, d100: 100, d150: 150, d200: 200, d300: 300, d400: 400, d500: 500, d700: 700, d1k: 1000, d1_5k: 1500, d2k: 2000, d3k: 3000 };
var VP_BASIC = ['right', 'left', 'straight', 'd100', 'd200', 'arrive'];   /* بدونها الافتراضي يبقى الصوت الآلي */
var VP = { idx: null, loading: null, clip: {}, buf: {}, srcs: [], endT: 0 };
var VP_CACHE = 'soqna-navvoice-v1';
function vpTxt(k) { for (var i = 0; i < VP_PHR.length; i++) if (VP_PHR[i][0] === k) return VP_PHR[i][1]; return ''; }
function vpUrl(k, at) { return 'https://navvoice.local/' + VOICE_PACK + '/' + k + '?v=' + (at || 0); }
function vpIdxLocal() { try { return JSON.parse(localStorage.getItem('daghara_nvidx_' + VOICE_PACK) || 'null'); } catch (e) { return null; } }
function vpCacheOpen() { try { return window.caches ? caches.open(VP_CACHE).catch(function () { return null; }) : Promise.resolve(null); } catch (e) { return Promise.resolve(null); } }
function vpPut(k, c) {   /* بعد التسجيل أو التنزيل: ذاكرة + كاش دائم */
  VP.clip[k] = c; Object.keys(VP.buf).forEach(function (x) { if (x.indexOf(k + '@') === 0) delete VP.buf[x]; });
  return vpCacheOpen().then(function (ca) { if (ca) return ca.put(vpUrl(k, c.at), new Response(JSON.stringify(c), { headers: { 'Content-Type': 'application/json' } })); }).catch(function () {});
}
function vpIdxSet(idx) { VP.idx = { keys: (idx && idx.keys) || {} }; try { localStorage.setItem('daghara_nvidx_' + VOICE_PACK, JSON.stringify(VP.idx)); } catch (e) {} }
/* يحمّل الفهرس (قراءة واحدة) والمقاطع الناقصة فقط — الباقي من الكاش */
function vpLoad(force) {
  if (VP.loading && !force) return VP.loading;
  if (!VP.idx) VP.idx = vpIdxLocal();
  VP.loading = (async function () {
    try {
      var srv = await Promise.race([DB.getVoicePack(VOICE_PACK), rtSleep(7000).then(function () { throw new Error('timeout'); })]);
      vpIdxSet(srv);
    } catch (e) { console.warn('🎙️ فهرس الصوت من الكاش', e && e.message); if (!VP.idx) VP.idx = { keys: {} }; }
    var ca = await vpCacheOpen(), keys = VP.idx.keys, want = {};
    Object.keys(keys).forEach(function (k) { want[vpUrl(k, keys[k])] = 1; });
    await Promise.all(Object.keys(keys).map(async function (k) {
      if (VP.clip[k] && VP.clip[k].at === keys[k]) return;
      try { var r = ca && await ca.match(vpUrl(k, keys[k])); if (r) { VP.clip[k] = await r.json(); return; } } catch (e) {}
      try { var c = await DB.getVoiceClip(VOICE_PACK, k); if (c && c.d) { c.at = c.at || keys[k]; await vpPut(k, c); } } catch (e) { console.warn('🎙️ مقطع ' + k, e && e.message); }
    }));
    if (ca) try { (await ca.keys()).forEach(function (q) { if (!want[q.url]) ca.delete(q); }); } catch (e) {}   /* مقاطع قديمة أو محذوفة */
    return VP.idx;
  })();
  VP.loading.catch(function () { VP.loading = null; });
  return VP.loading;
}
function vpHas(keys) { return !!(VP.idx && keys && keys.length && keys.every(function (k) { return k && VP.idx.keys[k] && VP.clip[k]; })); }
function vpBasicOk() { return vpHas(VP_BASIC); }
/* الوضع: ahmed | tts | off — بلا اختيار: أحمد إذا العبارات الأساسية مسجّلة، وإلا الآلي */
function vpMode() {
  var m = null; try { m = localStorage.getItem('daghara_navvm'); if (!m && localStorage.getItem('daghara_navv') === '0') m = 'off'; } catch (e) {}
  if (m === 'ahmed' || m === 'tts' || m === 'off') return m;
  return vpBasicOk() ? 'ahmed' : 'tts';
}
window.vpMode = vpMode;
function vpCtx() {
  var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
  if (!window.NAV_AC) try { window.NAV_AC = new AC(); } catch (e) { return null; }
  try { if (NAV_AC.state === 'suspended') NAV_AC.resume(); } catch (e) {}
  return NAV_AC;
}
function vpAB(dataUrl) { var b = atob(String(dataUrl).split(',')[1] || ''), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; }
function vpDecode(ctx, ab) { return new Promise(function (ok, no) { try { var p = ctx.decodeAudioData(ab, ok, no); if (p && p.then) p.then(ok, no); } catch (e) { no(e); } }); }
function vpBuf(ctx, k) {
  var c = VP.clip[k], id = k + '@' + (c && c.at); if (!c) return Promise.reject(new Error('missing ' + k));
  if (!VP.buf[id]) VP.buf[id] = vpDecode(ctx, vpAB(c.d)).catch(function (e) { delete VP.buf[id]; throw e; });
  return VP.buf[id];
}
function vpStop() { VP.srcs.forEach(function (s) { try { s.stop(); } catch (e) {} }); VP.srcs = []; try { if (window.Android && Android.audioFocus) Android.audioFocus(false); } catch (e) {} }
/* يشغّل المقاطع متتالية — يرجع false إذا تعذّر أي مقطع (والمتصل يرجع للصوت الآلي) */
async function vpPlay(keys) {
  var ctx = vpCtx(); if (!ctx || !vpHas(keys)) return false;
  var bufs; try { bufs = await Promise.all(keys.map(function (k) { return vpBuf(ctx, k); })); } catch (e) { console.warn('🎙️ تعذّر فك مقطع', e && e.message); return false; }
  vpStop();
  try { if (window.Android && Android.audioFocus) Android.audioFocus(true); } catch (e) {}   /* الموسيقى تنخفض مؤقتاً */
  var t = ctx.currentTime + 0.04;
  keys.forEach(function (k, i) {
    var c = VP.clip[k], b = bufs[i], s = Math.max(0, +c.s || 0), e = Math.min(b.duration, +c.e || b.duration); if (e - s < 0.05) { s = 0; e = b.duration; }
    var src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = b; g.gain.value = Math.min(4, Math.max(0.2, +c.g || 1));
    src.connect(g); g.connect(ctx.destination); src.start(t, s, e - s); VP.srcs.push(src); t += (e - s) + (i < keys.length - 1 ? 0.06 : 0);
  });
  var ms = (t - ctx.currentTime) * 1000 + 250; clearTimeout(VP.relT);
  VP.relT = setTimeout(function () { VP.srcs = []; try { if (window.Android && Android.audioFocus) Android.audioFocus(false); } catch (e) {} }, ms);
  return true;
}
/* --- تركيب الجملة من الخطوة: {text للصوت الآلي, keys لصوت أحمد} --- */
function vpAct(st) {
  var t = st.type, m = st.mod || '';
  if (t === 'arrive') return 'arrive';
  if (/roundabout|rotary/.test(t)) return st.exit >= 1 && st.exit <= 4 ? 'rb_exit' + st.exit : null;
  if (t === 'end of road') return /right/.test(m) ? 'end_right' : /left/.test(m) ? 'end_left' : null;
  if (t === 'fork') return /right/.test(m) ? 'slight_right' : /left/.test(m) ? 'slight_left' : 'straight';
  if (t === 'merge') return null;
  return ({ right: 'right', left: 'left', 'slight right': 'slight_right', 'slight left': 'slight_left', 'sharp right': 'sharp_right', 'sharp left': 'sharp_left', uturn: 'uturn' })[m] || 'straight';
}
function vpDist(d) {   /* أقرب مسافة مسجّلة (بفرق معقول ≤35%) — وإلا null فتصير الجملة بالصوت الآلي */
  var best = null, bd = 1e12, ks = (VP.idx && VP.idx.keys) || {};
  Object.keys(VP_DIST).forEach(function (k) { if (!ks[k]) return; var x = Math.abs(VP_DIST[k] - d); if (x < bd) { bd = x; best = k; } });
  return best && bd <= Math.max(30, d * 0.35) ? best : null;
}
function nvSpeech(st, o) {
  o = o || {}; var d = o.dist, now = o.now || (d != null && d <= 25), next = o.next, keys = [], text;
  if (st.type === 'arrive') {
    if (now) return { text: 'وصلت، الله وياك', keys: ['arrive'] };
    return { text: navInstr(st, { dist: d, dest: o.dest }), keys: ['arrive_soon'] };
  }
  if (!now && d > 3500) return { text: 'استمر لمسافة طويلة', keys: ['dfar'] };
  text = navInstr(st, { dist: now ? null : d, now: now });
  if (!now) keys.push(vpDist(d));
  keys.push(vpAct(st));
  if (next && next.type !== 'arrive' && next.at - st.at < 150) { text += '، بعدها ' + nvAct(next); keys.push('then', vpAct(next)); }
  return { text: text, keys: keys };
}
window.nvSpeech = nvSpeech;