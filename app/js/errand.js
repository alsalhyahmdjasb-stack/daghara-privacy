/* ============ 📦 واجهة المشوار — تُحمَّل عند أول استخدام عبر needSvc() في index.html ============
   تعريفات فقط بلا تنفيذ عند التحميل. الحالة (ERD، EV، ERR_*) والدوال الصغيرة المشتركة (errFee، numIn، feeLine…) تبقى في index.html. */
var ERR_GRAD='linear-gradient(135deg,var(--b1),var(--b2) 60%,#C9A13A)';
async function openErrandForm(){
  cityModal('📦','مشوار','اكتب شنو تريد ومن وين — ومندوب يجيبه لباب بيتك');
  await loadPay(); if(!$('ovCity').classList.contains('show')||$('cityTitle').textContent!=='مشوار') return;
  ERD={p:null, d:DEL_LL?[...DEL_LL]:null};
  $('cityBody').innerHTML=`<div class="form" style="padding:0">
    <label>📝 شنو الغرض؟ *</label><textarea id="erDesc" rows="3" maxlength="300" placeholder="مثال: كيلو تمر وعلبة دواء بنادول من الصيدلية / استلام ملف من بيت أهلي"></textarea>
    <label>📍 من أين يستلمه المندوب؟ *</label><input id="erPick" maxlength="120" placeholder="وصف المكان (مثال: صيدلية الشفاء قرب المستشفى)">
    <button type="button" class="pick" id="erPickP"></button>
    <label>🏠 إلى أين يوصله؟ *</label><input id="erDrop" maxlength="120" placeholder="وصف العنوان (مثال: حي العسكري قرب الجامع)" value="${esc(PROFILE.addr||'')}">
    <button type="button" class="pick" id="erPickD"></button>
    <div class="two"><div><label>💰 ثمن الغرض تقريباً</label><input id="erBudget" inputmode="numeric" dir="ltr" maxlength="10" placeholder="إن وُجد"></div>
      <div><label>🛵 أجرة المندوب *</label><input id="erRide" inputmode="numeric" dir="ltr" maxlength="7" value="${payN('errandRide')}"></div></div>
    <div class="two"><div><label>اسمك</label><input id="erName" maxlength="40" value="${esc(PROFILE.name||'')}"></div>
      <div><label>رقم هاتفك *</label><input id="erPhone" maxlength="20" dir="ltr" inputmode="tel" placeholder="07..." value="${esc(PROFILE.phone||'')}"></div></div>
    <div id="erFees" style="margin-top:10px"></div><div class="err" id="erErr"></div>
    <button type="button" class="primary" id="erSend" style="background:${ERR_GRAD}">✔ تأكيد المشوار</button></div>`;
  $('erPickP').onclick=()=>startErPick('p'); $('erPickD').onclick=()=>startErPick('d');
  $('erBudget').oninput=$('erRide').oninput=drawErFees; $('erSend').onclick=sendErrand;
  drawErPicks(); drawErFees();
}
function drawErPicks(){ [['erPickP','p','نقطة الاستلام'],['erPickD','d','نقطة التسليم']].forEach(([id,k,t])=>{ const b=$(id); if(!b) return; b.className='pick'+(ERD[k]?' ok':''); b.textContent=ERD[k]?`✔ ${t} محددة (اضغط للتعديل)`:`📌 حدّد ${t} على الخريطة`; }); }
function drawErFees(){ const b=numIn('erBudget'), r=numIn('erRide'), f=errFee();
  $('erFees').innerHTML=`<div class="fee-box">${b?`<div><span>💰 ثمن الغرض (تقريبي)</span><span>${fmtPrice(b)}</span></div>`:''}
    <div><span>🛵 أجرة التوصيل للمندوب</span><span>${fmtPrice(r)}</span></div>${feeLine(f,isPlus())}
    <div class="tt"><span>الإجمالي ${b?'التقريبي ':''}عند الاستلام</span><span>${fmtPrice(b+r+f)}</span></div>
    <small>تدفع للمندوب نقداً عند الاستلام${b?' حسب الوصل الفعلي للغرض':''}.${f?' لا تُحتسب أي رسوم إذا أُلغي المشوار.':''}</small></div>`; }
function startErPick(k){ erPickMode=k; hide('ovCity'); renderCartBar();
  ['pickbar','pickctl'].forEach(i=>$(i).classList.add('show')); $('sheet').style.display='none'; $('fabs').style.display='none';
  const go=ll=>{ try{ map.setView(ll,18); }catch(e){} }; if(ERD[k]||meLL) go(ERD[k]||meLL);
  toast('حرّك الخريطة حتى يكون الدبوس فوق '+(k==='p'?'مكان الاستلام':'مكان التسليم')); }
function endErPick(ok){ if(ok){ const c=map.getCenter(), ll=[+c.lat.toFixed(6),+c.lng.toFixed(6)]; if(SVC_PICK) SVC_PICK(ll); else ERD[erPickMode]=ll; fx('pop'); }
  SVC_PICK=null; erPickMode=null; ['pickbar','pickctl'].forEach(i=>$(i).classList.remove('show')); $('sheet').style.display=''; $('fabs').style.display='';
  show('ovCity'); renderCartBar(); drawErPicks(); }
async function sendErrand(){
  const E=t=>{ $('erErr').textContent=t; fx('error'); }, v=(id,n)=>$(id).value.trim().slice(0,n);
  const d={desc:v('erDesc',300), pickText:v('erPick',120), pLat:ERD.p?ERD.p[0]:0, pLng:ERD.p?ERD.p[1]:0, dropText:v('erDrop',120), lat:ERD.d?ERD.d[0]:0, lng:ERD.d?ERD.d[1]:0,
    budget:numIn('erBudget'), ride:numIn('erRide'), name:v('erName',40), phone:toLatinDigits($('erPhone').value).replace(/[^\d+]/g,'').slice(0,20), serviceFee:errFee(), ...(isPlus()?{plus:true}:{})};
  if(d.desc.length<3) return E('اكتب وصف الغرض');
  if(!d.pLat&&d.pickText.length<3) return E('حدّد نقطة الاستلام على الخريطة أو اكتب وصفها');
  if(!d.lat&&d.dropText.length<3) return E('حدّد نقطة التسليم على الخريطة أو اكتب وصفها');
  if(d.budget>10000000) return E('ثمن الغرض كبير جداً');
  if(d.ride<500||d.ride>200000) return E('أجرة المندوب بين 500 و 200,000 د.ع');
  if(!/\d{8,}/.test(d.phone)) return E('اكتب رقم هاتف صحيح حتى يتصل بك المندوب');
  $('erSend').disabled=true; $('erErr').textContent='جاري الإرسال…';
  if(!PROFILE.phone||!PROFILE.name){ PROFILE.phone=PROFILE.phone||d.phone; PROFILE.name=PROFILE.name||d.name; try{ localStorage.setItem('daghara_profile',JSON.stringify(PROFILE)); }catch(e){} drawProfile(); }
  try{ const id=await DB.addErrand(d); rememberErr(id); celebrate('order'); toast('📦 وصل مشوارك للمندوبين المتاحين — أول من يقبل يُسند له'); openErrand(id,'cust'); }
  catch(e){ console.error(e); if($('erSend')) $('erSend').disabled=false;
    if(e&&e.code==='permission-denied'){ const was=d.serviceFee; await Promise.all([loadPay(),loadPlus()]); if($('erFees')) drawErFees(); if(errFee()!==was){ E('تغيّرت رسوم الخدمة — راجع الإجمالي الجديد ثم أكّد'); return; } }
    if($('erErr')) E('تعذّر الإرسال — تحقق من الإنترنت'); }
}
/* المندوب: المشاوير المتاحة */
function errOffersHtml(){
  if(CR_LOCK.locked) return '';
  const c=COURIERS.find(x=>x.id===ERR_CID);
  if(!ERR_OK) return c&&c.on===false?'<div class="multi-hint">📦 حالتك «غير متاح» — اطلب من الإدارة تفعيلها حتى تصلك المشاوير.</div>':'';
  if(!ERR_NEW.length) return '';
  return `<h4 style="margin:4px 0 8px">📦 مشاوير متاحة (${ERR_NEW.length}) — أول من يقبل</h4>`+ERR_NEW.map(e=>`<div class="er-of"><b>${esc(e.desc)}</b><br>📍 من: ${esc(errPickT(e))}<br>🏠 إلى: ${esc(errDropT(e))}
      ${e.pLat&&e.lat?`<br>📏 المسافة ~${(km([e.pLat,e.pLng],[e.lat,e.lng])*1.3).toFixed(1)} كم`:''}${+e.budget?`<br>💰 ثمن الغرض ~${fmtPrice(e.budget)} (يدفعه لك الزبون عند التسليم)`:''}
      <br>🛵 أجرتك: <b>${fmtPrice(e.ride)}</b> • 🧾 رسوم للتطبيق: ${+e.serviceFee>0?fmtPrice(e.serviceFee):e.plus?'⭐ معفى':'مجاناً 🎉'} • 🕘 ${timeAgo(e.createdAt)}
      <button class="primary" type="button" data-ea="${e.id}" style="background:${ERR_GRAD}">✋ أقبل المشوار</button></div>`).join('');
}
function bindErrOffers(root){ root.querySelectorAll('[data-ea]').forEach(b=>b.onclick=async()=>{ b.disabled=true; b.textContent='جاري القبول…';
  try{ await DB.acceptErrand(b.dataset.ea,ERR_CID); fx('success'); toast('✔ المشوار لك — اتصل بالزبون إذا احتجت توضيحاً'); openErrand(b.dataset.ea,'cr'); }
  catch(e){ console.error(e); if(e&&e.code==='taken'){ toast('سبقك مندوب آخر أو أُلغي المشوار'); ERR_NEW=ERR_NEW.filter(x=>x.id!==b.dataset.ea); ordersChanged(); } else { toast('تعذّر — تحقق من الإنترنت'); b.disabled=false; b.textContent='✋ أقبل المشوار'; } } }); }
/* متابعة المشوار (الزبون والمندوب) */
function openErrand(id,role){
  hide('ovOrders'); if(EV.unsub) EV.unsub();
  cityModal('📦','مشوار #'+oNum(id), role==='cr'?'استلم الغرض ثم وصّله للزبون':'تابع مشوارك مباشرة');
  EV={id,role,unsub:null,e:undefined,map:null,lay:null,fit:''};
  $('cityBody').innerHTML='<div id="emap" class="mmap"></div><div id="eBody"><div class="empty">جاري التحميل…</div></div>';
  EV.unsub=DB.listenErrand(id,e=>{ if(EV.id!==id) return; EV.e=e; drawErrand(); });
  if(!COURIERS.length) DB.getCouriers().then(a=>{ COURIERS=a; drawErrand(); }).catch(()=>{});
}
function drawErrand(){
  if(!EV.id||!$('eBody')||EV.e===undefined) return; const e=EV.e, role=EV.role;
  if(!e){ $('eBody').innerHTML='<div class="empty">المشوار غير متوفر (ربما انتهت صلاحيته)</div>'; $('emap').style.display='none'; return; }
  const pk=e.pLat?[e.pLat,e.pLng]:null, home=e.lat?[e.lat,e.lng]:null, live=e.status==='onway'?crLL(e):null, cr=COURIERS.find(c=>c.id===e.courierId), tel=p=>String(p||'').replace(/[^\d+]/g,'');
  const flow=['new','preparing','onway','delivered'], ci=flow.indexOf(e.status), ic={new:'🆕',preparing:'🛍️',onway:'🛵',delivered:'✅'}, lb={new:'بانتظار مندوب',preparing:'جلب الغرض',onway:'في الطريق',delivered:'وصل'};
  const stale=e.status==='new'&&Date.now()-e.createdAt>=ERR_LIVE, B=[];
  if(role==='cust'){
    if(cr&&cr.phone) B.push(`<a href="tel:${tel(cr.phone)}">📞 المندوب ${esc(cr.name)}</a><a class="wa" target="_blank" rel="noopener" href="https://wa.me/${waNum({phone:cr.phone})}?text=${encodeURIComponent('بخصوص مشواري #'+oNum(e.id)+' من تطبيق '+APP.name)}">💬 واتساب</a>`);
    if(e.status==='new') B.push('<button class="bad" data-ev="cancel" style="grid-column:1/-1">✕ إلغاء المشوار</button>');
  } else {
    if(e.status==='preparing'&&pk) B.push(`<a class="nav" target="_blank" rel="noopener" href="${navToLL(pk)}">🧭 الطريق إلى الاستلام</a>`); if(e.status==='preparing'&&pk) B.push(wdBtn(pk,'الاستلام','🧭 وصّلني للاستلام'));
    if(['preparing','onway'].includes(e.status)&&home) B.push(`<a class="nav" target="_blank" rel="noopener" href="${navToLL(home)}">🧭 الطريق إلى الزبون</a>`); if(['preparing','onway'].includes(e.status)&&home) B.push(wdBtn(home,e.name||'الزبون','🧭 وصّلني للزبون'));
    if(e.status==='preparing') B.push('<button class="pri" data-ev="go">🛵 استلمت الغرض وانطلقت</button>');
    if(e.status==='onway') B.push(`<button class="pri" data-ev="done">✅ تم التسليم</button><button class="${CR_WATCH&&CR_OID===e.id?'':'bad'}" data-ev="share">${CR_WATCH&&CR_OID===e.id?'📡 موقعك يُشارَك مع الزبون':'📡 شارك موقعي'}</button>`);
    if(e.phone) B.push(`<a href="tel:${tel(e.phone)}">📞 الزبون</a>`);
  }
  $('eBody').innerHTML=`<div class="od-steps">${e.status==='cancelled'?'<div class="on" style="flex:1"><i>✕</i>المشوار ملغى</div>':flow.map((k,i)=>`<div class="${i<=ci?'on':''} ${i===ci&&e.status!=='delivered'?'cur':''}"><i>${ic[k]}</i>${lb[k]}</div>`).join('')}</div>
    ${live?`<div class="od-eta">🛵 المندوب ${home?`على بُعد ${(km(live,home)*1.3).toFixed(1)} كم`:'في الطريق'}${crAgo(e)}</div>`:''}
    ${stale?'<div class="cr-lock">⌛ لم يقبله أي مندوب خلال 24 ساعة — ألغِه وأرسله من جديد، وربما بأجرة أعلى.</div>':''}
    <div class="mp-row"><i>📝</i><div style="flex:1"><b>${esc(e.desc)}</b></div></div>
    <div class="mp-row"><i>📍</i><div style="flex:1"><b>الاستلام</b><small>${esc(errPickT(e))}</small></div></div>
    <div class="mp-row home"><i>🏠</i><div style="flex:1"><b>${role==='cr'?esc(e.name||'الزبون'):'التسليم'}${e.plus&&role==='cr'?' <span class="badge plus">⭐ بلس</span>':''}</b><small>${esc(errDropT(e))}</small></div></div>
    <div class="fee-box">${+e.budget?`<div><span>💰 ثمن الغرض (تقريبي)</span><span>${fmtPrice(e.budget)}</span></div>`:''}<div><span>🛵 أجرة التوصيل</span><span>${fmtPrice(e.ride)}</span></div>${feeLine(e.serviceFee,e.plus)}
      <div class="tt"><span>الإجمالي ${+e.budget?'التقريبي':''}</span><span>${fmtPrice((+e.budget||0)+(+e.ride||0)+(+e.serviceFee||0))}</span></div></div>
    ${cr?`<small style="display:block;font-weight:800;margin:4px 2px">🛵 المندوب: ${esc(cr.name)}</small>`:e.status==='new'&&!stale?'<small style="display:block;font-weight:800;margin:4px 2px;color:var(--muted)">⏳ معروض الآن على المندوبين المتاحين</small>':''}
    <div class="o-acts">${B.join('')}</div>`;
  /* خريطة: الاستلام + التسليم + المندوب المباشر */
  try{ const pts=[pk,home,live].filter(Boolean); if(!pts.length||!window.L||!L.map) throw 0; $('emap').style.display='';
    if(!EV.map){ EV.map=L.map('emap',{zoomControl:false,attributionControl:false}); L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19}).addTo(EV.map); CMP_MAPS.push(EV.map); const m=EV.map; setTimeout(()=>{ try{ m.invalidateSize(); }catch(x){} },150); }
    if(EV.lay) EV.map.removeLayer(EV.lay); EV.lay=L.layerGroup().addTo(EV.map);
    if(pk) L.marker(pk,{icon:dIcon('📍')}).addTo(EV.lay); if(home) L.marker(home,{icon:dIcon('🏠')}).addTo(EV.lay); if(live) L.marker(live,{icon:dIcon('🛵'),zIndexOffset:1000}).addTo(EV.lay);
    const k=String(pts.length); if(EV.fit!==k){ pts.length>1?EV.map.fitBounds(L.latLngBounds(pts).pad(0.25)):EV.map.setView(pts[0],16); EV.fit=k; }
  }catch(x){ $('emap').style.display='none'; }
  $('eBody').querySelectorAll('[data-ev]').forEach(b=>b.onclick=async()=>{ const a=b.dataset.ev;
    if(a==='share'){ startSharing({...e,_col:'errands'}); return; }
    if(a==='cancel'&&b.dataset.armed!=='1'){ b.dataset.armed='1'; b.textContent='تأكيد الإلغاء؟'; return; }
    b.disabled=true;
    try{
      if(a==='cancel'){ await DB.setErrand(e.id,'cancelled'); toast('أُلغي المشوار'); }
      else if(a==='go'){ await DB.setErrand(e.id,'onway'); startSharing({...e,status:'onway',_col:'errands'}); fx('pop'); toast('🛵 في الطريق إلى الزبون'); }
      else if(a==='done'){ await DB.deliverErrand(e); if(CR_OID===e.id) stopSharing(); celebrate('order'); toast('✅ تم تسليم المشوار'); setTimeout(()=>refreshCrLock(),800); }
    }catch(x){ console.error(x); toast(a==='cancel'&&x&&x.code==='permission-denied'?'قبله مندوب للتو — اتصل به للإلغاء':'تعذّر — تحقق من الإنترنت'); b.disabled=false; } });
}
