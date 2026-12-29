/* 🛠️ admin.js — شاشات المدير فقط، تُحمَّل عند أول فتح (4.4.6) عبر needAdmin() في index.html.
   تعريفات فقط، بلا تنفيذ عند التحميل. نُقلت كما هي من index.html:
   بلاغات التقييمات، مقارنة صور القمر الصناعي، خدمات المدينة، قائمة الانتظار الموحدة، الدخل والمندوبون.
   تعتمد على متغيرات ودوال index.html العامة (SHOPS، DB، iqd، ledRows، INC_TAB…). */
/* ============ بلاغات التقييمات (للمدير) ============ */
async function openReports(){
  show('ovReports'); $('rpList').innerHTML='<div class="empty">جاري التحميل…</div>';
  let a=[]; try{ a=await DB.getReports(); }catch(e){ console.error(e); }
  $('rpList').innerHTML = a.length ? a.map(r=>`<div class="sm-row late"><div class="sm-top"><b>${esc(SHOPS.find(x=>x.id===r.shopId)?.name||'محل')}</b><span style="font-size:12px">${esc(r.name||'زبون')}</span></div>
      <div class="sm-st" style="font-weight:600">${esc(r.text||'(تقييم بالنجوم بدون نص)')}</div>
      <div class="sm-acts"><button class="unpay" data-x="del" data-id="${r.id}">🗑 حذف التقييم</button><button data-x="keep" data-id="${r.id}">✔ التقييم سليم</button></div></div>`).join('')
    : '<div class="empty">✅ لا توجد بلاغات</div>';
  $('rpList').querySelectorAll('[data-x]').forEach(b=>b.onclick=async()=>{
    const r=a.find(x=>x.id===b.dataset.id); if(!r) return;
    try{
      if(b.dataset.x==='del'){ const rv=await DB.getReview(r.reviewId); if(rv) await DB.removeReview({...rv,shopId:r.shopId}); }
      await DB.dismissReport(r.id); toast(b.dataset.x==='del'?'حُذف التقييم':'أُغلق البلاغ'); openReports();
    }catch(e){ console.error(e); toast('فشلت العملية'); }
  });
}

async function openSatCompare(){
  if(!isAdmin) return;
  if(!SatLayer){ toast('الخريطة غير محمّلة'); return; }
  cityModal('🛰️','مقارنة صور القمر الصناعي','نفس المنطقة من كل مصدر — اختر الأوضح');
  CITYCFG=null; const c=await loadCityCfg(); const cur=satNorm(c); applySatCfg(c);
  const ids=Object.keys(SAT_SRC), srcName=s=>SAT_SRC[s]?SAT_SRC[s].n:s;
  $('cityBody').innerHTML=`<div class="form" style="padding:0">
     <label>📅 إصدار Esri Wayback (تاريخ الصور)</label>
     <div class="two"><select id="wbSel"><option value="">جاري تحميل الإصدارات…</option></select><input id="wbNum" inputmode="numeric" dir="ltr" placeholder="رقم الإصدار" value="${cur.wb||''}"></div>
     <small style="display:block;font-weight:800;color:var(--muted);margin:4px 2px 8px">الافتراضي الآن: <b>${esc(srcName(cur.src))}</b>${cur.wb?` • Wayback ${cur.wb}`:''} — حرّك أي خريطة وتتحرك البقية معها</small></div>
    <div class="sat-cmp">${ids.map(id=>`<div class="sc"><div class="sch"><b>${esc(SAT_SRC[id].n)}</b>${id===cur.src?'<em>الافتراضي</em>':''}</div><div class="scm" id="scm_${id}"></div>
      <div class="sca"><button type="button" data-sd="${id}">✔ اجعله الافتراضي</button><button type="button" data-sz="${id}">▭ لهذه المنطقة فقط</button></div></div>`).join('')}</div>
    ${cur.zones.length?`<h3 style="margin:12px 0 6px">▭ مناطق مخصّصة (${cur.zones.length})</h3>${cur.zones.map((z,i)=>`<div class="svc"><i>▭</i><span>${esc(srcName(z.src))} <small dir="ltr">${z.s.toFixed(4)},${z.w.toFixed(4)} → ${z.n.toFixed(4)},${z.e.toFixed(4)}</small></span><button type="button" class="em-del" data-zv="${i}" title="عرض">👁</button><button type="button" class="em-del" data-zd="${i}">✕</button></div>`).join('')}
      <button class="ghost" type="button" id="zClr">🗑 مسح كل المناطق</button>`:''}`;
  /* الخرائط المصغّرة */
  const c0=map.getCenter(), z0=Math.max(17,Math.round(map.getZoom())); let sync=false;
  const layers={};
  ids.forEach(id=>{
    const m=L.map('scm_'+id,{zoomControl:false,attributionControl:false,maxZoom:20,zoomSnap:0.5,fadeAnimation:false}).setView(c0,z0);
    layers[id]=new SatLayer('',{...TILE_FAST,maxNativeZoom:18,className:'sat-img',satSrc:id,wb:cur.wb});
    layers[id].addTo(m);
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}',{...TILE_FAST,maxNativeZoom:19,opacity:.85}).addTo(m);
    m.on('move zoom',()=>{ if(sync) return; sync=true; CMP_MAPS.forEach(o=>{ if(o!==m) o.setView(m.getCenter(),m.getZoom(),{animate:false}); }); sync=false; });
    CMP_MAPS.push(m);
  });
  setTimeout(()=>CMP_MAPS.forEach(m=>m.invalidateSize()),250);
  const wbVal=()=>Math.max(0,parseInt($('wbNum').value,10)||0);
  const setWb=()=>{ layers.wayback.options.wb=wbVal(); layers.wayback.redraw(); };
  $('wbNum').onchange=setWb;
  $('wbSel').onchange=()=>{ if($('wbSel').value){ $('wbNum').value=$('wbSel').value; setWb(); } };
  /* قائمة إصدارات Wayback الرسمية (إن تعذّرت يبقى إدخال الرقم يدوياً) */
  fetch('https://s3-us-west-2.amazonaws.com/config.maptiles.arcgis.com/waybackconfig.json').then(r=>r.json()).then(j=>{
    const rel=Object.keys(j).map(k=>({k:+k,d:((j[k].itemTitle||'').match(/\d{4}-\d{2}-\d{2}/)||[''])[0]})).filter(x=>x.k&&x.d).sort((a,b)=>b.d.localeCompare(a.d)).slice(0,60);
    if($('wbSel')) $('wbSel').innerHTML='<option value="">اختر تاريخاً…</option>'+rel.map(x=>`<option value="${x.k}" ${x.k===cur.wb?'selected':''}>${x.d} (#${x.k})</option>`).join('');
  }).catch(()=>{ if($('wbSel')) $('wbSel').innerHTML='<option value="">تعذّر جلب القائمة — اكتب الرقم</option>'; });
  const save=async(p,msg)=>{
    try{ await DB.saveSatCfg(p); CITYCFG={...c,...p}; applySatCfg(CITYCFG); fx('pop'); toast(msg); openSatCompare(); }
    catch(e){ console.error(e); toast('تعذّر الحفظ — تحقق من الصلاحية والإنترنت'); } };
  const needWb=id=>{ if(id==='wayback'&&!wbVal()){ toast('اختر إصدار Wayback أولاً'); return true; } return false; };
  $('cityBody').querySelectorAll('[data-sd]').forEach(b=>b.onclick=()=>{ const id=b.dataset.sd; if(needWb(id)) return;
    save({satSource:id, waybackRelease:wbVal()||cur.wb||0}, '✔ أصبح '+srcName(id)+' المصدر الافتراضي للجميع'); });
  $('cityBody').querySelectorAll('[data-sz]').forEach(b=>b.onclick=()=>{ const id=b.dataset.sz; if(needWb(id)) return;
    const bb=CMP_MAPS[ids.indexOf(id)].getBounds(), r=v=>Math.round(v*1e6)/1e6;
    const zones=[{s:r(bb.getSouth()),w:r(bb.getWest()),n:r(bb.getNorth()),e:r(bb.getEast()),src:id}].concat(cur.zones).slice(0,40);   /* الأحدث أولاً = الأولوية */
    save({satZones:zones, waybackRelease:wbVal()||cur.wb||0}, '✔ هذه المنطقة تستخدم الآن '+srcName(id)); });
  $('cityBody').querySelectorAll('[data-zd]').forEach(b=>b.onclick=()=>save({satZones:cur.zones.filter((_,i)=>i!==+b.dataset.zd)},'حُذفت المنطقة'));
  $('cityBody').querySelectorAll('[data-zv]').forEach(b=>b.onclick=()=>{ const z=cur.zones[+b.dataset.zv]; CMP_MAPS[0].fitBounds([[z.s,z.w],[z.n,z.e]]); });
  if($('zClr')) $('zClr').onclick=()=>{ if(confirm('مسح كل المناطق المخصّصة؟')) save({satZones:[]},'مُسحت المناطق'); };
}

/* ---------- إعدادات المدينة (للإدارة) ---------- */
async function openCityAdmin(){
  const cv=cityView(); if(cv==='all'){ toast('اختر مدينة أولاً من اسم المدينة في الأعلى'); return; } if(!canCity(cv)) return;
  cityModal('🏙️','خدمات '+CITY.name,'أرقام الدوائر وصورة اليوم');
  CITYCFG=null; const c=await cityInfo(true);
  /* 4.4.5: إيموجي ظاهر لكل دائرة + 4 خانات فارغة (الحد 20) + ⬆️⬇️ للترتيب */
  const svs=c.services.slice(0,20), blank=Math.max(0,Math.min(4,20-svs.length));
  const rows=svs.concat(Array.from({length:blank},()=>({n:'',p:'',e:'📞'}))).map((x,i)=>`<div class="sv-row" data-sv="${i}"><input class="svE" maxlength="4" value="${esc(x.e||'📞')}" aria-label="إيموجي"><input class="svN" maxlength="40" placeholder="اسم الدائرة" value="${esc(x.n||'')}"><input class="svP" maxlength="20" dir="ltr" inputmode="tel" placeholder="الرقم" value="${esc(x.p||'')}"><button type="button" class="sv-mv" data-up aria-label="للأعلى">⬆️</button><button type="button" class="sv-mv" data-dn aria-label="للأسفل">⬇️</button></div>`).join('');
  $('cityBody').innerHTML=`<div class="form" style="padding:0"><h3 style="margin:2px 0 8px">☎️ أرقام الدوائر <small style="color:var(--muted);font-size:11.5px">(حتى 20 — رتّبها بـ⬆️⬇️)</small></h3><div id="svRows">${rows}</div>
     <h3 style="margin:14px 0 8px">📸 صورة اليوم</h3>${c.photo.img?`<img loading="lazy" decoding="async" src="${c.photo.img}" style="width:100%;border-radius:14px;margin-bottom:8px">`:''}
     <input id="phFile" type="file" accept="image/*"><input id="phCap" maxlength="80" placeholder="وصف الصورة" value="${esc(c.photo.caption||'')}"><input id="phBy" maxlength="40" placeholder="اسم المصوّر" value="${esc(c.photo.by||'')}">
     <button class="primary" id="cityS" type="button">حفظ</button>${c.photo.img?'<button class="ghost" id="phDel" type="button">🗑 حذف صورة اليوم</button>':''}</div>`;
  const save=async(clearPh)=>{
    const sv=[...$('cityBody').querySelectorAll('[data-sv]')].map(r=>({n:r.querySelector('.svN').value.trim().slice(0,40),p:r.querySelector('.svP').value.replace(/[^\d+]/g,'').slice(0,20),e:(r.querySelector('.svE').value.trim().split(' ')[0]||'📞').slice(0,8)})).filter(x=>x.n).slice(0,20);
    let img=clearPh?'':c.photo.img||''; try{ const f=$('phFile').files[0]; if(f) img=await resizeImage(f,1000,.72); }catch(e){}
    if(img.length>350000){ toast('الصورة كبيرة — اختر أصغر'); return; }
    const nc={services:sv,photo:{img,caption:clearPh?'':$('phCap').value.trim().slice(0,80),by:clearPh?'':$('phBy').value.trim().slice(0,40),date:today()}};
    try{ await setCityX(cv,{services:nc.services}); await DB.setCityPhoto(cv,nc.photo); fx('pop'); toast('حُفظت خدمات المدينة ✔'); openCityAdmin(); }catch(e){ console.error(e); toast('تعذّر الحفظ — انشر قواعد الحماية الجديدة'); }
  };
  $('cityS').onclick=()=>save(false); if($('phDel')) $('phDel').onclick=()=>save(true);
  $('svRows').querySelectorAll('.sv-mv').forEach(b=>b.onclick=()=>{ const r=b.closest('.sv-row'), P=r.parentNode;
    if(b.hasAttribute('data-up')){ if(r.previousElementSibling) P.insertBefore(r,r.previousElementSibling); } else if(r.nextElementSibling) P.insertBefore(r.nextElementSibling,r); fx('tap'); });
}

/* ---------- 📥 قائمة الانتظار الموحدة (للمدير) ---------- */
var QK={shop:'👑 الباقة الذهبية',boost:'⭐ تميّز في مدينته',boostg:'🌟 تميّز في كل المحافظة',push:'📣 إشعار مدفوع',ad:'🚗 إعلان مبوّب',event:'🎉 فعالية مميزة',cfee:'💰 مستحقات مندوب',sfee:'📅 رسوم حجوزات محل',plus:'⭐ اشتراك سوق بلس',tmon:'🔧 اشتراك فني',tfee:'🔧 رسوم طلبات فني',dmon:'🚐 اشتراك سائق',dfee:'🚐 عمولات سائق',courier:'🛵 اشتراك مندوب (أرشيف)',store:'💎 طلب كنوز'};
/* تأكيد الدفع = تفعيل الميزة المدفوعة */
async function claimApprove(c){
  const k=c.kind||'shop';
  if(k==='shop'){ await loadSubs(); if(!CLAIMS.find(x=>x.id===c.id)) CLAIMS.push(c); await claimAction('ok',c.id); return; }
  if(k==='plus'){ await DB.activatePlus(c); return; }   /* الاشتراك وحالة الدفعة في معاملة واحدة */
  if(k==='store'){ await needStore(); await storeClaim(c); await DB.setPayClaim(c.id,'ok'); return; }   /* 💎 دفع طلب من كنوز */
  await needSvc();
  if(svcKeyOf(k)) await svcClaim(c);   /* 🔧 الفنيون و🚐 السائقون */
  else if(k==='boost'||k==='boostg'){ const s=SHOPS.find(x=>x.id===c.ref), on=s&&+s.boostUntil>Date.now(); await DB.update(c.ref,{boostScope:k==='boostg'||(on&&s.boostScope==='gov')?'gov':'city', boostUntil:Math.max(Date.now(),+(s&&s.boostUntil)||0)+7*864e5}); }
  else if(k==='push') await DB.approvePaidPush(c.ref);
  else if(k==='ad') await DB.approveClassified(c.ref);
  else if(k==='event'){ await DB.setEvent(c.ref,{status:'approved',featured:true}); pushPing('featevent',c.ref); }
  else if(k==='cfee'){ const lid=c.ref+'_'+c.ym, l=await DB.getDoc('courierLedger',lid); if(l) await DB.setLedgerPaid(lid,Math.min(+l.amount||0,(+l.paid||0)+(+c.amount||0))); }
  else if(k==='sfee'){ const lid=c.ref+'_'+c.ym, l=await DB.getDoc('shopLedger',lid); if(l) await DB.setShopLedgerPaid(lid,Math.min(+l.amount||0,(+l.paid||0)+(+c.amount||0))); }
  await DB.setPayClaim(c.id,'ok');
}
async function openQueue(){
  if(!isAdmin) return;
  cityModal('📥','قائمة الانتظار الموحدة','الدفعات والموافقات في مكان واحد');
  await Promise.all([loadPay(),needSvc()]);
  const [pc,pp,cl,evAll]=await Promise.all([DB.getPayClaims().catch(()=>[]), DB.getPendingPaidPush().catch(()=>[]), DB.getPendingClassifieds().catch(()=>[]), DB.getEvents(true).catch(()=>[])]);
  let er=[]; try{ er=(await DB.getOpenErrands()).sort((a,b)=>(b.status==='new')-(a.status==='new')||a.createdAt-b.createdAt); }catch(e){ console.error(e); }
  const cnt=(c,s)=>DB.xList(c,[['status','==',s]]).then(a=>a.length).catch(e=>{ console.error(e); return 0; }), [tP,dP,rP]=await Promise.all([cnt('techs','pending'),cnt('drivers','pending'),cnt('driverReports','new')]);
  let ads=[], re=[]; try{ ads=(await DB.getAds()).filter(x=>x.status==='pending'); }catch(e){} try{ re=(await DB.getListings()).filter(x=>x.status==='pending'); }catch(e){}
  if(!COURIERS.length){ try{ COURIERS=await DB.getCouriers(); }catch(e){} }
  CLAIMS=pc;
  const ppM=Object.fromEntries(pp.map(x=>[x.id,x])), clM=Object.fromEntries(cl.map(x=>[x.id,x])), evM=Object.fromEntries(evAll.map(x=>[x.id,x]));
  const keys=new Set(pc.map(c=>c.key)), evP=evAll.filter(x=>x.status==='pending'), shP=SHOPS.filter(s=>s.status==='pending').length;
  const shopN=id=>(SHOPS.find(s=>s.id===id)||{}).name||'محل', crN=id=>(COURIERS.find(c=>c.id===id)||{}).name||'مندوب';
  const what=c=>{ const k=c.kind||'shop';
    if(k==='shop') return '🏪 '+esc(shopN(c.ref||c.key))+' — شهر '+ymLabel(c.ym);
    if(k==='boost'||k==='boostg') return '🏪 '+esc(shopN(c.ref))+' — أسبوع '+(k==='boostg'?'في كل المحافظة':'في '+esc(cityN(cOf(SHOPS.find(s=>s.id===c.ref)))));
    if(k==='push'){ const p=ppM[c.ref]; return (p?(p.scope==='gov'?'🌟 المحافظة كلها • ':'🏙️ '+esc(cityN(cOf(p)))+' • '):'')+'🏪 '+esc(p?p.shopName:c.name)+(p?`<br>«${esc(p.text)}»`:''); }
    if(k==='ad'){ const x=clM[c.ref]; return x?`${CL_KIND[x.kind]||''} ${esc(x.title)} • ${esc(x.price||'')} • 📍 ${esc(x.area||'')}${(x.imgs||[]).length?`<div class="cl-imgs">${x.imgs.map(i=>`<img loading="lazy" decoding="async" src="${i}" alt="">`).join('')}</div>`:''}`:esc(c.name)+' (تجديد)'; }
    if(k==='event'){ const e=evM[c.ref]; return e?esc(e.title)+(e.date?' • 🗓️ '+esc(e.date):''):esc(c.name); }
    if(k==='cfee') return '🛵 '+esc(crN(c.ref))+' — أسبوع '+esc(c.ym);
    if(k==='sfee') return '🏪 '+esc(shopN(c.ref))+' — أسبوع '+esc(c.ym);
    if(k==='plus') return '👤 '+esc(c.name)+' — تفعيل '+PLUS_DAYS+' يوماً';
    return esc(c.name||''); };
  const extra=[...pp.filter(p=>!keys.has('p_'+p.id)).map(p=>({t:'push',id:p.id,h:'📣 إشعار بدون دفع',b:'🏪 '+esc(p.shopName)+`<br>«${esc(p.text)}»`})),
               ...cl.filter(x=>!keys.has('a_'+x.id)).map(x=>({t:'ad',id:x.id,h:'🚗 إعلان بدون دفع',b:`${CL_KIND[x.kind]||''} ${esc(x.title)} • ${esc(x.price||'')}`}))];
  $('cityBody').innerHTML=`
    <div class="q-sum">${[['💳 دفعات',pc.length],['📦 مشاوير',er.length],['🏪 محلات',shP],['🎉 فعاليات',evP.length],['📢 إعلانات',ads.length+re.length+extra.length]].map(x=>`<div><b>${x[1]}</b>${x[0]}</div>`).join('')}</div>
    <h4 style="margin:10px 0 6px">💳 دفعات بانتظار التأكيد (${pc.length})</h4>
    ${pc.length?pc.sort((a,b)=>a.createdAt-b.createdAt).map(c=>`<div class="sm-claim"><b>${QK[c.kind||'shop']||c.kind}</b> • ${iqd(c.amount)}<br><small>${what(c)}</small>
      <br><small>${PAY_M[c.method]||c.method} • رقم العملية: <b dir="ltr">${esc(c.txn)}</b>${c.owner?' • 👤 '+esc(c.owner):''} • ${timeAgo(c.createdAt)}</small>
      <div class="sm-acts"><button class="pay" data-qa="ok" data-id="${c.id}">✔ وصل الدفع — فعّل</button><button data-qa="no" data-id="${c.id}">✕ لم يصل</button></div></div>`).join(''):'<div class="empty">✅ لا توجد دفعات معلّقة</div>'}
    ${extra.length?`<h4 style="margin:12px 0 6px">⏳ طلبات لم تُدفع بعد (${extra.length})</h4>`+extra.map(x=>`<div class="sm-claim"><b>${x.h}</b><br><small>${x.b}</small>
      <div class="sm-acts"><button class="pay" data-qx="ok" data-t="${x.t}" data-id="${x.id}">✔ موافقة مجانية</button><button data-qx="del" data-t="${x.t}" data-id="${x.id}">🗑 حذف</button></div></div>`).join(''):''}
    ${er.length?`<h4 style="margin:12px 0 6px">📦 مشاوير مفتوحة (${er.length})</h4>`+er.map(e=>`<div class="sm-claim"><b>#${oNum(e.id)} • ${e.status==='new'?(Date.now()-e.createdAt>=ERR_LIVE?'⌛ انتهى عرضه بلا مندوب':'🆕 بانتظار مندوب'):'🛵 '+esc(crN(e.courierId))+(e.status==='onway'?' — في الطريق':' — يجلب الغرض')}</b><br><small>${esc(e.desc)}<br>📍 ${esc(errPickT(e))} ← 🏠 ${esc(errDropT(e))}<br>👤 ${esc(e.name||'زبون')} • <a href="tel:${esc(e.phone)}" dir="ltr">${esc(e.phone)}</a> • أجرة ${iqd(e.ride)}${+e.serviceFee>0?' • رسوم '+iqd(e.serviceFee):''} • ${timeAgo(e.createdAt)}</small>
      <div class="sm-acts"><button class="pay" data-qe="open" data-id="${e.id}">🔁 اعرضه من جديد</button><button data-qe="cancel" data-id="${e.id}">✕ إلغاء</button></div></div>`).join(''):''}
    <h4 style="margin:12px 0 6px">📋 مراجعات أخرى</h4>
    <div class="q-links">
      <button data-ql="shops">🏪 محلات جديدة (${shP})</button><button data-ql="events">🎉 الفعاليات (${evP.length})</button>
      <button data-ql="ads">📢 الإعلانات المجانية (${ads.length})</button><button data-ql="re">🏠 العقارات (${re.length})</button>
      <button data-ql="tech">🔧 الفنيون (${tP} ⏳)</button><button data-ql="trans">🚐 السائقون (${dP} ⏳)${rP?` 🚩${rP}`:''}</button>
      <button data-ql="gold">👑 الباقة الذهبية</button><button data-ql="income">💰 الدخل والمندوبون</button></div>`;
  $('cityBody').querySelectorAll('[data-qa]').forEach(b=>b.onclick=async()=>{ const c=pc.find(x=>x.id===b.dataset.id); if(!c) return; b.disabled=true;
    try{ if(b.dataset.qa==='ok') await claimApprove(c); else await DB.setPayClaim(c.id,'rejected'); fx('pop'); toast(b.dataset.qa==='ok'?'✔ تأكّد الدفع وفُعّلت الميزة':'رُفض طلب الدفع'); openQueue(); }
    catch(e){ console.error(e); toast('تعذّر الحفظ — تحقق من الإنترنت'); b.disabled=false; } });
  $('cityBody').querySelectorAll('[data-qx]').forEach(b=>b.onclick=async()=>{ const id=b.dataset.id, t=b.dataset.t, ok=b.dataset.qx==='ok';
    if(!ok&&!confirm('حذف نهائياً؟')) return;
    try{ if(t==='push') await (ok?DB.approvePaidPush(id):DB.removePaidPush(id)); else await (ok?DB.approveClassified(id):DB.removeClassified(id)); fx('pop'); openQueue(); }
    catch(e){ console.error(e); toast('تعذّر الحفظ'); } });
  $('cityBody').querySelectorAll('[data-qe]').forEach(b=>b.onclick=async()=>{ const open=b.dataset.qe==='open';
    if(!confirm(open?'إعادة عرض المشوار على كل المندوبين المتاحين؟ (يُلغى تعيين المندوب الحالي إن وُجد)':'إلغاء هذا المشوار؟')) return; b.disabled=true;
    try{ await (open?DB.reopenErrand(b.dataset.id):DB.setErrand(b.dataset.id,'cancelled')); fx('pop'); openQueue(); }catch(e){ console.error(e); toast('تعذّر الحفظ'); b.disabled=false; } });
  $('cityBody').querySelectorAll('[data-ql]').forEach(b=>b.onclick=()=>{ const k=b.dataset.ql; hide('ovCity');
    if(k==='shops'){ activeCat='pending'; buildChips(); render(true); sheetSet('half'); }
    else if(k==='events') openEvents('all'); else if(k==='ads') openAds(); else if(k==='re') openRE(); else if(k==='gold') openSubs(); else if(k==='tech') openTechAdmin(); else if(k==='trans'){ if(rP) TRA_TAB='rep'; openTransAdmin(); } else openIncome(); });
}

const rwRow=r=>`<div class="rw-row"><input class="rwN" maxlength="60" placeholder="اسم القسيمة (مثال: خصم توصيل)" value="${esc(r.n||'')}"><input class="rwV" maxlength="80" placeholder="قيمة الخصم (مثال: 2,000 د.ع على طلب فوق 15 ألف)" value="${esc(r.v||'')}">
  <div class="two"><input class="rwP" type="number" min="1" dir="ltr" placeholder="النقاط" value="${+r.pts||''}"><input class="rwD" type="number" min="1" max="365" dir="ltr" placeholder="الصلاحية بالأيام" value="${+r.days||30}"></div><button type="button" class="em-del" data-rwx="1">✕ حذف</button></div>`;

/* ---------- 💰 الدخل والمندوبون (للمدير) — ledRows وledTable وINC_TAB باقية في index.html (يستعملها svc.js وtransport.js) ---------- */
async function openIncome(){
  if(!isAdmin) return;
  cityModal('💰','الدخل والمندوبون','رسوم الخدمة، دخل المحلات، والاشتراكات');
  await loadPay();
  const now=Date.now(), d=new Date(), mStart=new Date(d.getFullYear(),d.getMonth(),1).getTime(), wStart=weekEnd(now)-7*864e5;
  const [L,dec,pc,SL,PS]=await Promise.all([DB.getLedgers(now-120*864e5).catch(()=>[]), DB.getDecidedClaims(Math.min(mStart,wStart)).catch(()=>[]), DB.getPayClaims().catch(()=>[]), DB.getShopLedgers(now-120*864e5).catch(()=>[]), DB.getPlusSubs().catch(()=>[])]);
  if(!COURIERS.length){ try{ COURIERS=await DB.getCouriers(); }catch(e){} }
  await loadSubs();
  /* الدخل = الدفعات المؤكدة (عدا الذهبية) + دفعات الذهبية المسجّلة في جدولها (لتشمل التسجيل اليدوي دون تكرار) */
  const ok=dec.filter(c=>c.status==='ok'&&(c.kind||'shop')!=='shop'&&c.kind!=='courier'&&c.kind!=='store');   /* مبيعات كنوز في لوحتها الخاصة (مع التكلفة) */
  const gold=[]; Object.values(SUBS.items).forEach(it=>{ if(isGoldSub(it)) Object.values(it.payments||{}).forEach(p=>{ const t=Date.parse(p.at); if(t) gold.push({t,amount:+p.amount||0}); }); });
  const tot=from=>ok.filter(c=>c.decidedAt>=from).reduce((t,c)=>t+(+c.amount||0),0)+gold.filter(p=>p.t>=from).reduce((t,p)=>t+p.amount,0);
  const kinds={}; ok.filter(c=>c.decidedAt>=mStart).forEach(c=>kinds[c.kind]=(kinds[c.kind]||0)+(+c.amount||0)); kinds.shop=gold.filter(p=>p.t>=mStart).reduce((t,p)=>t+p.amount,0);
  const crName=id=>(COURIERS.find(c=>c.id===id)||{}).name||'مندوب محذوف', shName=id=>(SHOPS.find(s=>s.id===id)||{}).name||'محل محذوف';
  const rows=ledRows(L,pc,[...new Set([...COURIERS.map(c=>c.id),...L.map(l=>l.courierId)])],'courierId','cfee',crName);
  /* 🏪 دخل المحلات: رسوم الحجوزات + ميزاتها المدفوعة هذا الشهر */
  const sRows=ledRows(SL,pc,[...new Set([...SL.map(l=>l.shopId),...pc.filter(c=>c.kind==='sfee').map(c=>c.ref)])],'shopId','sfee',shName);
  const shopK=['sfee','shop','boost','boostg','push'], shopInc=shopK.filter(k=>kinds[k]), sLate=sRows.reduce((t,r)=>t+r.late,0);
  /* ⭐ الاشتراكات: سوق بلس + الباقة الذهبية */
  const plC=pc.filter(c=>c.kind==='plus'), plOn=PS.filter(p=>p.until>now).sort((a,b)=>a.until-b.until), plOff=PS.filter(p=>p.until<=now).sort((a,b)=>b.until-a.until), goldN=Object.values(SUBS.items).filter(it=>isGoldSub(it)&&it.active!==false).length;
  const P=Object.keys(PAYDEF);
  const PL={serviceFee:'🧾 رسوم الخدمة لكل طلب توصيل',courierGraceDays:'⏳ مهلة المندوب (أيام بعد الأسبوع)',vipPrice:'👑 الباقة الذهبية / شهر',pushPrice:'📣 إشعار مدفوع لمدينة واحدة',pushGovPrice:'📣 إشعار مدفوع للمحافظة كلها',boostPrice:'⭐ تميّز في مدينتي / أسبوع',boostGovPrice:'🌟 تميّز في كل المحافظة / أسبوع',adPrice:'🚗 الإعلان المبوّب',jobAdPrice:'💼 إعلان الوظيفة',eventPrice:'🎉 الفعالية المميزة',
    errandFee:'📦 رسوم خدمة المشوار',errandRide:'🛵 أجرة المشوار المقترحة (يعدّلها الزبون)',bookingFee:'📅 رسوم حجز الموعد'+(typeof bkOn==='function'&&!bkOn()?' (موقوفة حالياً — الحجز مجاني)':''),plusPrice:'⭐ اشتراك سوق بلس / 30 يوماً',
    techMonthly:'🔧 اشتراك الفني / 30 يوماً',techJobFee:'🔧 رسوم الطلب على الفني',techGraceDays:'⏳ مهلة الفني (أيام)',
    taxiBase:'🚕 أجرة فتح التكسي',taxiPerKm:'🚕 سعر الكيلومتر',taxiRadius:'📏 نطاق السائقين القريبين (كم)',taxiCommission:'🚕 عمولة الرحلة الداخلية',tripSeatFee:'💺 عمولة مقعد السفريات',parcelFee:'📮 عمولة الطرد',driverMonthly:'🚐 اشتراك السائق / 30 يوماً',driverGraceDays:'⏳ مهلة السائق (أيام)',
    storeShip:'💎 كنوز: أجرة التوصيل',plusStoreOff:'💎 كنوز: خصم سوق بلس (%)'};
  $('cityBody').innerHTML=`
    <div class="sm-stats" style="padding:0"><div class="ok"><b>${iqd(tot(wStart))}</b>دخل هذا الأسبوع</div><div class="ok"><b>${iqd(tot(mStart))}</b>دخل هذا الشهر</div><div class="bad"><b>${iqd(rows.reduce((t,r)=>t+r.late,0))}</b>متأخر على المندوبين</div></div>
    <div class="inc-k">${Object.entries(kinds).filter(x=>x[1]).map(([k,v])=>`<span>${QK[k]||k}: <b>${iqd(v)}</b></span>`).join('')||'<small>لا دخل مسجّل هذا الشهر بعد</small>'}</div>
    <div class="cl-f" id="incTabs" style="margin-top:12px">${[['cr','🛵 المندوبون'],['shops','🏪 دخل المحلات'],['subs','⭐ الاشتراكات'+(plC.length?` (${plC.length})`:'')],['cfg','⚙️ الأسعار']].map(([k,v])=>`<button type="button" data-it="${k}">${v}</button>`).join('')}</div>
    <div data-ip="cr"><h4 style="margin:12px 0 6px">🛵 المندوبون — رسوم الطلبات والمشاوير</h4>
      ${ledTable(rows,'المندوب','توصيلة','🔒 ','data-im','لا توجد مستحقات مندوبين بعد')}</div>
    <div data-ip="shops"><h4 style="margin:12px 0 6px">📅 رسوم الحجوزات${sLate?` — <span style="color:#B91C1C">متأخر ${iqd(sLate)}</span>`:''}</h4>
      ${ledTable(sRows,'المحل','موعد','🔴 ','data-is','لا توجد رسوم حجوزات بعد')}
      <h4 style="margin:14px 0 6px">💎 دخل المحلات هذا الشهر: ${iqd(shopK.reduce((t,k)=>t+(kinds[k]||0),0))}</h4>
      <div class="inc-k">${shopInc.map(k=>`<span>${QK[k]}: <b>${iqd(kinds[k])}</b></span>`).join('')||'<small>لا دخل من المحلات هذا الشهر بعد</small>'}</div></div>
    <div data-ip="subs"><h4 style="margin:12px 0 6px">⭐ سوق بلس — ${plOn.length} فعّال • دخل الشهر ${iqd(kinds.plus||0)}</h4>
      ${plC.map(c=>`<div class="sm-claim"><b>⏳ ${esc(c.name)}</b> • ${iqd(c.amount)}<br><small dir="auto">📞 ${esc(c.owner)} • ${PAY_M[c.method]||c.method} <b dir="ltr">${esc(c.txn)}</b></small><div class="sm-acts"><button class="pay" data-ic="${c.id}">✔ وصل الدفع — فعّل ${PLUS_DAYS} يوماً</button></div></div>`).join('')}
      ${plOn.map(p=>`<div class="ms-hist"><span>${esc(p.name||'مشترك')} <small dir="ltr">${esc(p.phone||'')}</small></span><span>${p.until-now<PLUS_WARN?'⏳':'✅'} حتى ${fmtDate(p.until)} <button class="em-del" type="button" data-px="${esc(p.uid)}" title="إيقاف">✕</button></span></div>`).join('')||(plC.length?'':'<div class="empty">لا يوجد مشتركون بعد</div>')}
      ${plOff.length?`<h4 style="margin:12px 0 4px">⌛ منتهية (${plOff.length})</h4>`+plOff.slice(0,15).map(p=>`<div class="ms-hist"><span>${esc(p.name||'مشترك')} <small dir="ltr">${esc(p.phone||'')}</small></span><span>${fmtDate(p.until)}</span></div>`).join(''):''}
      <button class="ghost" type="button" id="incGold">👑 الباقة الذهبية للمحلات (${goldN}) — دخل الشهر ${iqd(kinds.shop)}</button></div>
    <div data-ip="cfg"><h4 style="margin:14px 0 6px">⚙️ الأسعار (config/pay)</h4>
    <div class="form" style="padding:0">${Object.entries(PAYMODES).map(([k,[t,d,o]])=>`<label>${t}</label><select data-pm="${k}">${Object.entries(o).map(([v,n])=>`<option value="${v}" ${(PAY[k]||d)===v?'selected':''}>${n}</option>`).join('')}</select>`).join('')}
      ${P.map(k=>`<label>${PL[k]||k}</label><input data-pk="${k}" type="number" inputmode="numeric" min="0" step="${/Days|Radius|Off/.test(k)?1:250}" dir="ltr" value="${payN(k)}">`).join('')}
      <button class="primary" id="incSave" type="button">💾 حفظ الأسعار</button></div>
    <h4 style="margin:14px 0 4px">🎁 قسائم رصيد الهدايا (config/pay.rewards)</h4>
    <small style="display:block;color:var(--muted);font-weight:700;margin-bottom:6px">النقاط تُستبدل بهذه القسائم فقط — لا شحن ولا سحب نقدي. القسيمة تُذكر في الطلب ويطبّقها المحل.</small>
    <div id="rwRows">${rewardsList().map(r=>rwRow(r)).join('')}</div>
    <div class="two"><button class="ghost" id="rwAdd" type="button">➕ قسيمة</button><button class="primary" id="rwSave" type="button" style="margin:0">💾 حفظ القسائم</button></div></div>`;
  const setTab=k=>{ INC_TAB=k; $('cityBody').querySelectorAll('[data-it]').forEach(b=>b.classList.toggle('on',b.dataset.it===k)); $('cityBody').querySelectorAll('[data-ip]').forEach(p=>p.style.display=p.dataset.ip===k?'':'none'); };
  $('cityBody').querySelectorAll('[data-it]').forEach(b=>b.onclick=()=>setTab(b.dataset.it)); setTab(INC_TAB);
  $('incGold').onclick=()=>{ hide('ovCity'); openSubs(); };
  $('cityBody').querySelectorAll('[data-px]').forEach(b=>b.onclick=async()=>{ const p=PS.find(x=>x.uid===b.dataset.px); if(!p||!confirm('إيقاف اشتراك بلس لـ «'+(p.name||'مشترك')+'» الآن؟')) return;
    try{ await DB.stopPlus(p.uid); toast('أُوقف الاشتراك'); openIncome(); }catch(e){ console.error(e); toast('تعذّر الحفظ'); } });
  $('cityBody').querySelectorAll('[data-is]').forEach(b=>b.onclick=async()=>{ const l=SL.find(x=>x.id===b.dataset.is); if(!l) return;
    if(!confirm('تسجيل استلام '+iqd(lgDue(l))+' نقداً من «'+shName(l.shopId)+'»؟')) return; b.disabled=true;
    try{ const amt=lgDue(l); await DB.setShopLedgerPaid(l.id,+l.amount||0);
      await DB.addAdminClaim({key:'s_'+l.shopId+'_'+l.week, kind:'sfee', ref:l.shopId, ym:l.week, amount:amt, method:'cash', txn:'تسجيل يدوي', owner:'', name:shName(l.shopId)});
      fx('pop'); toast('✔ سُجّل التسديد'); openIncome(); }catch(e){ console.error(e); toast('تعذّر الحفظ'); b.disabled=false; } });
  $('rwAdd').onclick=()=>$('rwRows').insertAdjacentHTML('beforeend',rwRow({}));
  $('rwRows').onclick=e=>{ const x=e.target.closest('[data-rwx]'); if(x) x.closest('.rw-row').remove(); };
  $('rwSave').onclick=async()=>{ const rows=[...$('rwRows').querySelectorAll('.rw-row')].map((r,i)=>({id:'r'+(i+1), n:r.querySelector('.rwN').value.trim().slice(0,60), v:r.querySelector('.rwV').value.trim().slice(0,80),
      pts:Math.max(1,Math.round(+r.querySelector('.rwP').value||0)), days:Math.min(365,Math.max(1,Math.round(+r.querySelector('.rwD').value||30)))})).filter(r=>r.n).slice(0,20);
    try{ await DB.savePayCfg({rewards:rows}); PAY={...PAY,rewards:rows}; fx('pop'); toast('حُفظت القسائم ✔'); }catch(e){ console.error(e); toast('تعذّر الحفظ'); } };
  $('cityBody').querySelectorAll('[data-ic]').forEach(b=>b.onclick=async()=>{ const c=pc.find(x=>x.id===b.dataset.ic); if(!c) return; b.disabled=true;
    try{ await claimApprove(c); fx('pop'); toast(c.kind==='plus'?'⭐ تفعّل اشتراك بلس':'✔ تأكّد التسديد'); openIncome(); }catch(e){ console.error(e); toast('تعذّر الحفظ'); b.disabled=false; } });
  $('cityBody').querySelectorAll('[data-im]').forEach(b=>b.onclick=async()=>{ const l=L.find(x=>x.id===b.dataset.im); if(!l) return;
    if(!confirm('تسجيل استلام '+iqd(lgDue(l))+' نقداً؟')) return; b.disabled=true;
    try{ const amt=lgDue(l); await DB.setLedgerPaid(l.id,+l.amount||0);
      await DB.addAdminClaim({key:'f_'+l.courierId+'_'+l.week, kind:'cfee', ref:l.courierId, ym:l.week, amount:amt, method:'cash', txn:'تسجيل يدوي', owner:'', name:(COURIERS.find(c=>c.id===l.courierId)||{}).name||''});
      fx('pop'); toast('✔ سُجّل التسديد'); openIncome(); }catch(e){ console.error(e); toast('تعذّر الحفظ'); b.disabled=false; } });
  $('incSave').onclick=async()=>{ const p={}; $('cityBody').querySelectorAll('[data-pk]').forEach(i=>{ p[i.dataset.pk]=Math.max(0,Math.round(+i.value||0)); });
    Object.keys(p).filter(k=>/GraceDays/.test(k)).forEach(k=>p[k]=Math.min(30,p[k]));
    $('cityBody').querySelectorAll('[data-pm]').forEach(s=>{ const k=s.dataset.pm; p[k]=s.value; if((PAY[k]||PAYMODES[k][1])!==s.value) p[k+'At']=Date.now(); });
    try{ await DB.savePayCfg(p); PAY={...PAY,...p}; fx('pop'); toast('حُفظت الأسعار ✔'); }catch(e){ console.error(e); toast('تعذّر الحفظ'); } };
}

/* ---------- 🧭 4.4.6 محرك المسارات لـ«وصّلني» (config/app.routeUrl) ----------
   فارغ = خادم OSRM العام. بعد نشر worker-route446-patch.js: https://daghara-push.<حسابك>.workers.dev/route?from={from}&to={to} */
async function openRouteCfg(){
  if(!isAdmin) return;
  cityModal('🧭','محرك المسارات','رابط حساب الطريق لزر «وصّلني»');
  const cur=String((APPCFG&&APPCFG.routeUrl)||'');
  $('cityBody').innerHTML=`<div class="form" style="padding:0">
    <label>رابط المسارات (OSRM أو بروكسي الـ worker)</label>
    <input id="rtUrl" dir="ltr" maxlength="300" placeholder="https://…/route?from={from}&to={to}" value="${esc(cur)}">
    <small style="display:block;color:var(--muted);font-weight:700;margin:4px 2px 10px;line-height:1.7">اتركه فارغاً لخادم OSRM العام. {from} و{to} تُستبدل بـ lng,lat. بعد نشر worker-route446-patch.js ضع: <span dir="ltr">…workers.dev/route?from={from}&amp;to={to}</span></small>
    <button class="primary" id="rtSave" type="button">💾 حفظ</button><button class="ghost" id="rtTest" type="button">🧪 جرّب الحساب (من مركز المدينة)</button><button class="ghost" id="rtSim" type="button">🧪 جرّب الاحتياط (أفشّل المزوّد الأول)</button>
    <small style="display:block;color:var(--muted);font-weight:700;margin:6px 2px;line-height:1.7">الترتيب: الرابط المخصص (إن وُجد) ← OSRM العام ← FOSSGIS OSRM ← Valhalla. التفاصيل بالكونسول («🧭 مسار»).</small></div>`;
  $('rtSave').onclick=async()=>{ const v=$('rtUrl').value.trim().slice(0,300);
    if(v&&!/^https:\/\//.test(v)){ toast('الرابط لازم يبدأ بـ https://'); return; }
    try{ await DB.setAppConfig({routeUrl:v}); APPCFG.routeUrl=v; fx('pop'); toast('✔ حُفظ محرك المسارات'); }catch(e){ console.error(e); toast('تعذّر الحفظ'); } };
  $('rtTest').onclick=async()=>{ const was=APPCFG.routeUrl; APPCFG.routeUrl=$('rtUrl').value.trim(); try{ await needNav(); const c=CITY.center, to=[c[0]+.004,c[1]+.004];
      const r=await routeFetch(c,to,{only:APPCFG.routeUrl?'custom':'osrm'}); toast('✔ '+r.via+': '+Math.round(r.dist)+' م و'+r.steps.length+' خطوة'); }catch(e){ console.error(e); toast('✕ فشل: '+(e&&e.message||e)); } finally{ APPCFG.routeUrl=was; } };
  $('rtSim').onclick=async()=>{ const was=APPCFG.routeUrl; APPCFG.routeUrl=$('rtUrl').value.trim(); try{ await needNav(); const c=CITY.center, to=[c[0]+.004,c[1]+.004], first=routeList()[0];
      toast('🧪 نفشّل «'+first.name+'»…'); const r=await routeFetch(c,to,{fail:[first.id]}); toast('✔ انتقل للاحتياط: '+r.via+' ('+Math.round(r.dist)+' م)'); }catch(e){ console.error(e); toast('✕ فشل الكل: '+(e&&e.message||e)); } finally{ APPCFG.routeUrl=was; } };
}

/* ---------- 🎙️ 4.4.6.1 صوت الملاحة: المدير يسجّل العبارات الثابتة بصوته (حزمة «ahmed») ----------
   MediaRecorder: audio/mp4 (AAC) أولاً لأنه يشتغل بكل الأجهزة، وإلا webm/opus — أحادي ~32kbps، حد أقصى 6 ث تسجيل.
   بعد التسجيل: نحسب بداية ونهاية الكلام (قص الصمت) ومستوى التطبيع ونخزّنها مع المقطع (s/e/g) — التشغيل يطبّقها، بلا إعادة ترميز. */
const NVR={rec:null,stream:null,key:null,tm:null,chunks:[],mime:''};
function nvrMime(){ const L=['audio/mp4;codecs=mp4a.40.2','audio/mp4','audio/aac','audio/webm;codecs=opus','audio/webm','audio/ogg;codecs=opus'];
  for(const m of L){ try{ if(window.MediaRecorder&&MediaRecorder.isTypeSupported&&MediaRecorder.isTypeSupported(m)) return m; }catch(e){} } return ''; }
function nvrBlobUrl(b){ return new Promise((ok,no)=>{ const r=new FileReader(); r.onload=()=>ok(r.result); r.onerror=no; r.readAsDataURL(b); }); }
/* قص الصمت + التطبيع: إطارات 10 م.ث، العتبة = أعلى من (ضوضاء الخلفية ×3، 10% من أعلى مستوى، 0.01) */
function nvrAnalyze(buf){
  const n=buf.length, ch=buf.numberOfChannels, sr=buf.sampleRate, x=new Float32Array(n);
  for(let c=0;c<ch;c++){ const d=buf.getChannelData(c); for(let i=0;i<n;i++) x[i]+=d[i]/ch; }
  const fr=Math.max(1,Math.round(sr*0.01)), rms=[]; for(let i=0;i<n;i+=fr){ let s=0, m=Math.min(n,i+fr); for(let j=i;j<m;j++) s+=x[j]*x[j]; rms.push(Math.sqrt(s/(m-i))); }
  const srt=rms.slice().sort((a,b)=>a-b), noise=srt[Math.floor(srt.length*0.2)]||0, top=srt[srt.length-1]||0, th=Math.max(noise*3,top*0.1,0.01);
  let a=rms.findIndex(v=>v>th), b=rms.length-1-rms.slice().reverse().findIndex(v=>v>th);
  if(a<0){ return {s:0,e:buf.duration,g:1,dur:buf.duration,silent:true}; }
  let s=Math.max(0,a*0.01-0.06), e=Math.min(buf.duration,(b+1)*0.01+0.12), cut=false; if(e-s>4){ e=s+4; cut=true; }
  let pk=0; for(let i=Math.floor(s*sr), m=Math.min(n,Math.ceil(e*sr)); i<m; i++){ const v=Math.abs(x[i]); if(v>pk) pk=v; }
  return {s:+s.toFixed(3), e:+e.toFixed(3), g:+Math.min(4,Math.max(0.3,0.89/(pk||1))).toFixed(3), dur:+buf.duration.toFixed(3), cut};
}
function nvrStop(){ try{ if(NVR.rec&&NVR.rec.state!=='inactive') NVR.rec.stop(); }catch(e){} clearTimeout(NVR.tm); }
async function nvrStart(key){
  if(NVR.rec&&NVR.rec.state==='recording'){ nvrStop(); return; }
  if(!window.MediaRecorder||!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){ toast('😕 جهازك ما يدعم التسجيل من التطبيق'); return; }
  let st; try{ st=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:false}}); }
  catch(e){ console.error(e); toast('🎙️ الميكروفون غير مسموح — اسمح به من إعدادات التطبيق'); return; }
  const mime=nvrMime(); let rec; try{ rec=new MediaRecorder(st, mime?{mimeType:mime,audioBitsPerSecond:32000}:{audioBitsPerSecond:32000}); }catch(e){ rec=new MediaRecorder(st); }
  NVR.rec=rec; NVR.stream=st; NVR.key=key; NVR.chunks=[]; NVR.mime=rec.mimeType||mime||'audio/webm';
  rec.ondataavailable=ev=>{ if(ev.data&&ev.data.size) NVR.chunks.push(ev.data); };
  rec.onstop=()=>{ st.getTracks().forEach(t=>t.stop()); nvrDone(key).catch(e=>{ console.error(e); toast('تعذّر حفظ التسجيل'); }).finally(()=>{ NVR.rec=null; nvrDraw(); }); };
  rec.start(); fx('tap'); nvrDraw(); NVR.tm=setTimeout(nvrStop,6000);
}
async function nvrDone(key){
  const blob=new Blob(NVR.chunks,{type:NVR.mime}); if(blob.size<800){ toast('التسجيل قصير جداً — اضغط 🎙️ وتكلّم'); return; }
  const ctx=vpCtx(), ab=await blob.arrayBuffer(); let buf; try{ buf=await vpDecode(ctx,ab.slice(0)); }catch(e){ console.error(e); toast('تعذّر قراءة التسجيل بهذا الجهاز'); return; }
  const an=nvrAnalyze(buf); if(an.silent){ toast('🔇 ما سمعنا صوت — قرّب التلفون وعيد'); return; }
  const d=await nvrBlobUrl(blob); if(d.length>390000){ toast('التسجيل كبير — سجّل أقصر'); return; }
  const c={d, mime:NVR.mime.split(';')[0], s:an.s, e:an.e, g:an.g, dur:an.dur, at:Date.now()};
  await DB.setVoiceClip(VOICE_PACK,key,c); await vpPut(key,c); VP.idx=VP.idx||{keys:{}}; VP.idx.keys[key]=c.at; vpIdxSet(VP.idx);
  toast('✅ حُفظ «'+vpTxt(key)+'»'+(an.cut?' — قُصّ لـ4 ثواني':'')); vpPlay([key]);
}
function nvrDraw(){
  const box=$('nvrList'); if(!box) return; const ks=(VP.idx&&VP.idx.keys)||{}; let g='', h='';
  VP_PHR.forEach(([k,txt,grp])=>{ if(grp!==g){ g=grp; h+=`<div style="font-weight:900;margin:12px 2px 4px;color:var(--muted)">${esc(grp)}</div>`; }
    const has=!!ks[k], on=NVR.rec&&NVR.key===k;
    h+=`<div class="ln" style="display:flex;align-items:center;gap:6px;padding:6px 4px;border-bottom:1px solid var(--line,#eee)"><span style="width:22px">${has?'✅':'▫️'}</span>
      <div style="flex:1;min-width:0;font-weight:800">${esc(txt)}<small style="display:block;color:var(--muted);font-weight:700" dir="ltr">${k}</small></div>
      <button type="button" class="ghost" data-vr="${k}" style="width:auto;margin:0;padding:6px 10px;${on?'background:#DC2626;color:#fff':''}">${on?'⏹️':'🎙️'}</button>
      <button type="button" class="ghost" data-vp="${k}" style="width:auto;margin:0;padding:6px 10px" ${has?'':'disabled'}>▶️</button>
      <button type="button" class="ghost" data-vd="${k}" style="width:auto;margin:0;padding:6px 10px" ${has?'':'disabled'}>🗑️</button></div>`; });
  box.innerHTML=h;
  const n=Object.keys(ks).length; $('nvrSum').textContent=`مسجّلة ${n} من ${VP_PHR.length}`+(vpBasicOk()?' — ✔ العبارات الأساسية كاملة (صوت أحمد صار الافتراضي)':' — الأساسية: لف يمين/يسار، استمر مستقيم، بعد 100 و200 متر، وصلت');
  box.querySelectorAll('[data-vr]').forEach(b=>b.onclick=()=>nvrStart(b.dataset.vr));
  box.querySelectorAll('[data-vp]').forEach(b=>b.onclick=()=>{ vpPlay([b.dataset.vp]).then(ok=>{ if(!ok) toast('تعذّر تشغيل المقطع بهذا الجهاز'); }); });
  box.querySelectorAll('[data-vd]').forEach(b=>b.onclick=async()=>{ const k=b.dataset.vd; if(!confirm('حذف تسجيل «'+vpTxt(k)+'»؟')) return;
    try{ await DB.delVoiceClip(VOICE_PACK,k); delete VP.idx.keys[k]; delete VP.clip[k]; vpIdxSet(VP.idx); nvrDraw(); toast('🗑️ حُذف'); }catch(e){ console.error(e); toast('تعذّر الحذف'); } });
}
async function openNavVoice(){
  if(!isAdmin) return; await needNav();
  cityModal('🎙️','صوت الملاحة','سجّل العبارات بصوتك — الملاحة تركّب منها الجمل');
  $('cityBody').innerHTML=`<div class="multi-hint" style="line-height:1.8">اضغط 🎙️ وكول العبارة بوضوح، والتسجيل يوقف وحده بعد 6 ثواني أو اضغط ⏹️. الصمت ينقص تلقائياً، والصوت يتعدّل مستواه، والحد 4 ثواني.<br>إذا نقص أي مقطع لجملة، الجملة كلها تنقال بالصوت الآلي.</div>
    <b id="nvrSum" style="display:block;margin:8px 2px"></b><div id="nvrList">⏳ جاري التحميل…</div>
    <button class="ghost" id="nvrTest" type="button" style="margin-top:10px">▶️ جرّب جملة كاملة («بعد كيلو لف يمين بعدها بنهاية الشارع لف يسار»)</button>`;
  try{ await vpLoad(true); }catch(e){}
  nvrDraw();
  $('nvrTest').onclick=()=>{ const k=['d1k','right','then','end_left']; if(vpHas(k)) vpPlay(k); else toast('ناقص: '+k.filter(x=>!(VP.idx.keys[x]&&VP.clip[x])).map(vpTxt).join('، ')); };
}

/* ---------- 💨 4.4.6.1 مفتاح قسم «أراكيل ودخان ومستلزماتها» (config/app.hookahEnabled، الافتراضي شغّال) ----------
   الإيقاف يخفي القسم وفلتره ومحلاته من الخريطة والبحث للكل عدا المدير — بدون حذف أي بيانات (مفيد أثناء مراجعة المتاجر) */
async function openHookahCfg(){
  if(!isAdmin) return;
  const on=APPCFG.hookahEnabled!==false, n=shops().filter(s=>s.cat===HK).length;
  cityModal('💨','قسم الأراكيل والدخان','بوابة 18+ وتنبيه صحي وبلا ترويج عام');
  $('cityBody').innerHTML=`<div class="multi-hint" style="line-height:1.9">الحالة: <b>${on?'✅ شغّال':'⛔ موقوف'}</b> • محلات القسم: <b>${n}</b><br>
    عند الإيقاف: يختفي القسم وفلتره ومحلاته من الخريطة والبحث و«أضف محلك» للجميع (أنت كمدير تشوفها)، والبيانات تبقى كما هي.<br>
    دائماً: بوابة عمر 18+، تعهّد بالطلب، تنبيه للمحل والمندوب بالتحقق من الهوية، وما يطلع بالعروض الرئيسية ولا الإشعارات العامة ولا القصص بالواجهة.</div>
    <button class="primary" id="hkTg" type="button" style="margin-top:10px">${on?'⛔ أوقف القسم':'✅ شغّل القسم'}</button>`;
  $('hkTg').onclick=async()=>{ const v=!on; if(!confirm(v?'تشغيل قسم الأراكيل والدخان للجميع؟':'إيقاف قسم الأراكيل والدخان وإخفاؤه عن الجميع؟')) return;
    try{ await DB.setAppConfig({hookahEnabled:v}); APPCFG.hookahEnabled=v; try{ cacheUpdate(APPCFG); }catch(e){} hkApply(); buildChips(); render(); fx('pop');
      toast(v?'✅ القسم شغّال':'⛔ القسم موقوف ومخفي'); openHookahCfg(); }catch(e){ console.error(e); toast('تعذّر الحفظ'); } };
}

/* ---------- 🔥 4.4.6.1 «عرض اليوم» (settings/dailyDeal): المحل + النص + صورة اختيارية + وقت الانتهاء + تشغيل/إيقاف ---------- */
async function openDailyDealCfg(){
  if(!isAdmin) return;
  cityModal('🔥','عرض اليوم','شريط نحيف تحت البحث بالرئيسية');
  $('cityBody').innerHTML='⏳ جاري التحميل…';
  let d=null; try{ d=await DB.getDailyDeal(); }catch(e){} d=d||{};
  const pad=n=>String(n).padStart(2,'0'), loc=t=>{ const x=new Date(t); return `${x.getFullYear()}-${pad(x.getMonth()+1)}-${pad(x.getDate())}T${pad(x.getHours())}:${pad(x.getMinutes())}`; };
  const eod=()=>{ const x=new Date(); x.setHours(23,59,0,0); return x.getTime(); };
  const list=shops().filter(s=>s.status==='approved'&&cityOk(s)&&!noPromo(s)).sort((a,b)=>String(a.name).localeCompare(String(b.name),'ar'));
  let img=d.img||'';
  const live=d.on&&+d.until>Date.now();
  $('cityBody').innerHTML=`<div class="multi-hint" style="line-height:1.8">الحالة: <b>${live?'✅ ظاهر هسه':d.on?'⌛ منتهي':'⛔ موقوف'}</b>${d.shopId&&!list.some(s=>s.id===d.shopId)?'<br>⚠️ المحل الحالي مو ظاهر بهاي المدينة أو مو مقبول':''}<br>
    محلات الأراكيل ما تطلع بالعرض. إذا ما اخترت صورة، تنعرض صورة المحل.</div>
    <div class="form">
      <label>المحل</label><input id="ddQ" placeholder="🔎 ابحث بالاسم…" autocomplete="off">
      <select id="ddShop">${list.map(s=>`<option value="${esc(s.id)}"${s.id===d.shopId?' selected':''}>${esc(s.name)}</option>`).join('')}</select>
      <label>نص العرض</label><input id="ddTxt" maxlength="80" placeholder="مثلاً: خصم 20% على كل البيتزا" value="${esc(d.text||'')}">
      <label>وقت الانتهاء</label><input id="ddUntil" type="datetime-local" value="${loc(+d.until>Date.now()?+d.until:eod())}">
      <label>الصورة (اختياري)</label><div style="display:flex;gap:8px;align-items:center"><img id="ddImgP" alt="" style="width:44px;height:44px;border-radius:12px;object-fit:cover;background:var(--sf3)${img?'':';display:none'}">
        <input id="ddImg" type="file" accept="image/*" style="flex:1"><button class="ghost" id="ddImgX" type="button" style="flex:none;width:auto;padding:6px 10px">✕</button></div>
      <button class="primary" id="ddSave" type="button" style="margin-top:12px">✅ احفظ وشغّل العرض</button>
      ${d.on?'<button class="ghost" id="ddOff" type="button" style="margin-top:8px">⛔ أوقف العرض</button>':''}
    </div>`;
  if(img) $('ddImgP').src=img;
  $('ddQ').oninput=()=>{ const q=$('ddQ').value.trim(); const sel=$('ddShop'); [...sel.options].forEach(o=>o.hidden=!!q&&!o.text.includes(q)); const f=[...sel.options].find(o=>!o.hidden); if(f&&sel.selectedOptions[0]&&sel.selectedOptions[0].hidden) sel.value=f.value; };
  $('ddImg').onchange=async e=>{ const f=e.target.files[0]; if(!f) return; try{ img=await resizeImage(f,160,.72); $('ddImgP').src=img; $('ddImgP').style.display=''; }catch(er){ toast('تعذّرت قراءة الصورة'); } };
  $('ddImgX').onclick=()=>{ img=''; $('ddImg').value=''; $('ddImgP').style.display='none'; };
  const save=async on=>{ const shopId=$('ddShop').value, text=$('ddTxt').value.trim(), until=new Date($('ddUntil').value).getTime();
    if(on){ if(!shopId) return toast('اختر المحل'); if(!text) return toast('اكتب نص العرض'); if(!(until>Date.now())) return toast('وقت الانتهاء لازم يكون بعد هسه'); }
    const v={on:!!on, shopId:shopId||d.shopId||'', text:text||d.text||'', img:img||'', until:until>0?until:(+d.until||0), by:'admin', at:Date.now()};
    try{ await DB.setDailyDeal(v); DD=v; ddRender(); fx('pop'); toast(on?'🔥 عرض اليوم شغّال بالرئيسية':'⛔ أُوقف عرض اليوم'); hide('ovCity'); }
    catch(e){ console.error(e); toast(String(e&&e.code||'').includes('permission')?'⛔ مرفوض من القواعد — انشر قاعدة settings/dailyDeal':'تعذّر الحفظ — تحقق من الإنترنت'); } };
  $('ddSave').onclick=()=>save(true);
  if($('ddOff')) $('ddOff').onclick=()=>{ if(confirm('إيقاف عرض اليوم؟')) save(false); };
}