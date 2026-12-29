/* ============ 🔧 فنّي بإيدك ============
   techs/{uid}: الفني يسجّل نفسه (pending) والمدير يوافق. techJobs/{id}: الزبون يطلب ← يُعرض على فنيي المهنة المتاحين ← أول من يقبل يُسند له.
   الدخل: config/pay.techMode = monthly (اشتراك techMonthly) أو perjob (رسوم techJobFee لكل طلب ← techLedger). يعتمد على svc.js */
/* المهن الأصلية (المفاتيح ثابتة — القواعد تعرفها). TJOBS = الأصلية + APPCFG.extraJobs (يضيفها المدير) بعد تطبيق APPCFG.jobEdits (إيموجي/اسم). نفس الكائن يُحدَّث في مكانه حتى يرى الجميع النتيجة */
var TJOBS0={elec:'⚡ كهربائي',plumb:'🚿 سبّاك',ac:'❄️ تبريد وتكييف',paint:'🎨 صبّاغ',wood:'🪚 نجّار',iron:'🔩 حدّاد',sat:'📡 ستلايت وإنترنت',clean:'🧹 تنظيف',
  build:'🧱 خلفة بناء',roof:'🛢️ تزفيت وعزل سطوح',tile:'🔲 كاشي وسيراميك',plaster:'🧰 لبخ وجص',gypsum:'✨ جبس بورد وديكور',alum:'🪟 ألمنيوم وشبابيك',solar:'☀️ طاقة شمسية',gen:'🔌 مولدات',pump:'💧 مضخات وخزانات',cctv:'📹 كاميرات مراقبة',mobile:'📱 تصليح موبايلات',mech:'🔧 فيتر سيارات',dig:'🚜 شفل وحفريات',move:'🚚 نقل أثاث'};
var TJOBS={};
const tjExtra=()=>{ const x=(typeof APPCFG!=='undefined'&&APPCFG&&APPCFG.extraJobs)||[]; return Array.isArray(x)?x.filter(o=>o&&/^x[a-z0-9]{3,12}$/.test(o.k)&&typeof o.v==='string'):Object.keys(x).filter(k=>/^x[a-z0-9]{3,12}$/.test(k)&&typeof x[k]==='string').map(k=>({k,v:x[k]})); };
const tjEdits=()=>{ const e=typeof APPCFG!=='undefined'&&APPCFG&&APPCFG.jobEdits; return e&&typeof e==='object'&&!Array.isArray(e)?e:{}; };
function techJobsMerge(){ const o={}, e=tjEdits(); Object.keys(TJOBS0).forEach(k=>o[k]=TJOBS0[k]); tjExtra().forEach(x=>{ if(!o[x.k]) o[x.k]=x.v; });
  Object.keys(e).forEach(k=>{ if(o[k]&&TJOBS0[k]&&typeof e[k]==='string'&&e[k].trim().length>1) o[k]=e[k].trim().slice(0,40); });
  Object.keys(TJOBS).forEach(k=>delete TJOBS[k]); Object.assign(TJOBS,o); }
techJobsMerge();
const tjIco=v=>String(v||'').split(' ')[0], tjName=v=>{ v=String(v||''); const i=v.indexOf(' '); return i<0?v:v.slice(i+1); };
var TST={new:'🆕 بانتظار فني',accepted:'🔧 قبله فني',done:'✅ انتهى العمل',cancelled:'✕ ملغى'}, TCSS={new:'new',accepted:'onway',done:'delivered',cancelled:'cancelled'};
var TJ_MINE=[], TJ_NEW=[], TJ_WORK=[], TECHS={}, T_TAB='ask', TF={ll:null};
const TJ_LIVE=3*864e5;

function techWatch(uid,L){ let cur=null;   /* المهنة التي نستمع لطلباتها الآن */
  if(svcFlag('custT')) L('techJobs',[['custUid','==',uid]],a=>{ (a||[]).forEach(j=>{ const o=TJ_MINE.find(x=>x.id===j.id); if(o&&o.status!==j.status&&j.status!=='cancelled'){ fx('notify'); toast('🔧 طلب الفني: '+TST[j.status]); } if(j.techId) techGet(j.techId); }); if(a) TJ_MINE=a; });
  if(svcFlag('tech')) L('techs',uid,m=>{ const was=ME.tech; ME.tech=m; if(!m) return; if(was&&was.status!==m.status) toast(m.status==='approved'?'✅ وافقت الإدارة على حسابك كفني':m.status==='blocked'?'⛔ أُوقف حسابك كفني':'⏳ بانتظار موافقة الإدارة'); svcLock('tech');
    const key=m.status==='approved'&&m.on?m.job:''; if(key!==cur){ cur=key; TJ_NEW=[];
      if(key) L('techJobs',[['status','==','new'],['job','==',key]],a=>{ if(cur!==key) return; TJ_NEW=(a||[]).filter(j=>cOf(j)===cOf(ME.tech)&&Date.now()-j.createdAt<TJ_LIVE).sort((x,y)=>y.createdAt-x.createdAt); if(!WLOCK.tech.locked) TJ_NEW.forEach(j=>svcBell('tj',j.id,'🔧 طلب فني جديد — أول من يقبل يُسند له',j.createdAt)); }); } });
  if(svcFlag('tech')) L('techJobs',[['techId','==',uid]],a=>{ TJ_WORK=a||[]; });
}
async function techGet(id){ if(TECHS[id]) return TECHS[id]; const t=await DB.xGet('techs',id); if(t){ TECHS[id]=t; svcChanged(); } return t; }
const techActive=()=>TJ_MINE.filter(j=>['new','accepted'].includes(j.status)).length;
const techTodo=()=>(WLOCK.tech.locked?0:TJ_NEW.length)+TJ_WORK.filter(j=>j.status==='accepted').length;

/* ---------- الزبون ---------- */
function openTechs(tab){ T_TAB=tab||T_TAB; svcPage('🔧','فنّي بإيدك','فنيون موثوقون لبيتك — أول من يقبل يتصل بك',drawTechs); drawTechs(); }
function techHead(){ return svcTabs([['ask','🔧 اطلب فنياً'],['mine','📋 طلباتي'+(techActive()?` (${techActive()})`:'')],['list','👷 الفنيون']],T_TAB); }
async function drawTechs(){
  const work=`<button class="ghost" type="button" id="tcWork">${ME.tech||svcFlag('tech')?'👷 لوحة الفني'+(techTodo()?` (${techTodo()})`:''):'👷 أنت فني؟ سجّل معنا'}</button>`;
  let h='';
  if(T_TAB==='ask') h=`<button type="button" class="tc-join" data-treg="1">👷 صاحب صنعة؟ سجّل نفسك هنا وخلّي الشغل يجيك</button><div class="cat-grid" style="padding:0">${Object.entries(TJOBS).map(([k,v])=>`<button type="button" data-tj="${k}"><i>${esc(tjIco(v))}</i>${esc(tjName(v))}</button>`).join('')}</div>`;
  else if(T_TAB==='mine') h=TJ_MINE.length?TJ_MINE.slice().sort((a,b)=>b.createdAt-a.createdAt).map(j=>{ const t=TECHS[j.techId];
      return `<div class="o-card"><div class="oh"><b>${TJOBS[j.job]||''}</b><span class="ost ${TCSS[j.status]}">${TST[j.status]}</span></div><small>${esc(j.desc)}<br>🕘 ${timeAgo(j.createdAt)}${j.when?' • ⏰ '+esc(j.when):''}</small>
        ${j.status==='new'&&Date.now()-j.createdAt>TJ_LIVE?'<div class="cr-lock">⌛ لم يقبله أي فني خلال 3 أيام — ألغِه وأرسله من جديد.</div>':''}
        ${t&&j.techId?`<div class="svc-me" style="margin-top:8px">${svcImg(t.img,'width:54px;height:54px;border-radius:50%;object-fit:cover')||'<i>👷</i>'}<div style="flex:1"><b>${esc(t.name)}</b><small>${svcStars(t)}</small></div></div>${j.status==='accepted'?`<div class="o-acts" style="margin:8px 0 0">${svcContact(t.phone,'مرحباً، بخصوص طلبي من «فنّي بإيدك»: '+j.desc)}</div>`:''}`:''}
        ${['new','accepted'].includes(j.status)?`<button class="ghost" type="button" data-tx="${j.id}" style="color:#B91C1C">✕ إلغاء الطلب</button>`:''}${j.status==='done'?rateBox('tech','tech',j.id,j.techId):''}</div>`; }).join(''):'<div class="empty">لا توجد طلبات بعد</div>';
  else h='<div id="tcList"><div class="empty">جاري التحميل…</div></div>';
  $('cityBody').innerHTML=techHead()+h+work;
  bindTabs(k=>{ T_TAB=k; drawTechs(); }); bindRates(); $('tcWork').onclick=techJoin; $('cityBody').querySelectorAll('[data-treg]').forEach(b=>b.onclick=techJoin);
  $('cityBody').querySelectorAll('[data-tj]').forEach(b=>b.onclick=()=>openTechForm(b.dataset.tj));
  $('cityBody').querySelectorAll('[data-tx]').forEach(b=>b.onclick=()=>{ if(svcArm(b,'تأكيد الإلغاء؟')) svcDo(b,async()=>{ await DB.xBatch([{c:'techJobs',id:b.dataset.tx,t:'upd',d:{status:'cancelled',updatedAt:'$ts'}}]); toast('أُلغي الطلب'); }); });
  if(T_TAB==='list'){ let a=[]; try{ a=(await DB.xList('techs',[['status','==','approved']])).filter(inView); }catch(e){ console.error(e); } if(!$('tcList')) return; a.forEach(t=>TECHS[t.id]=t);
    $('tcList').innerHTML=Object.entries(TJOBS).map(([k,v])=>{ const L=a.filter(t=>t.job===k).sort((x,y)=>(y.on-x.on)||((y.ratingSum/y.ratingCount||0)-(x.ratingSum/x.ratingCount||0))); return L.length?`<h4 style="margin:10px 0 6px">${v}</h4>`+L.map(t=>`<div class="svc-me" data-tr="${esc(t.id)}">${svcImg(t.img,'width:54px;height:54px;border-radius:50%;object-fit:cover')||'<i>👷</i>'}<div style="flex:1"><b>${esc(t.name)}</b><small>📍 ${esc(t.area||'')} • ${svcStars(t)}</small></div><span>${t.on?'🟢':'⚪'}</span></div>`).join(''):''; }).join('')||'<div class="empty">لا يوجد فنيون مسجّلون بعد</div>';
    $('tcList').querySelectorAll('[data-tr]').forEach(x=>x.onclick=()=>openRevs('tech',x.dataset.tr,(TECHS[x.dataset.tr]||{}).name||'')); }
}
async function openTechForm(job){
  svcPage('🔧','طلب فني',TJOBS[job],()=>{}); TF={ll:DEL_LL?[...DEL_LL]:null}; await loadPay(); if(!svcOn('طلب فني')) return;
  $('cityBody').innerHTML=`<div class="form" style="padding:0"><small class="tc-note">هذا الفورم للزبائن اللي يحتاجون فني. إذا إنت صاحب صنعة <a href="#" data-treg="1">اضغط هنا</a> للتسجيل</small><label>📝 صف المشكلة *</label><textarea id="tfDesc" rows="3" maxlength="300" placeholder="مثال: السبلت ينزل ماي وما يبرّد"></textarea>
    <label>📷 صورة (اختياري)</label><input id="tfImg" type="file" accept="image/*">
    <label>📍 العنوان *</label><input id="tfAddr" maxlength="120" placeholder="وصف العنوان" value="${esc(PROFILE.addr||'')}"><button type="button" class="pick" id="tfPick"></button>
    <label>⏰ الوقت المفضّل</label><input id="tfWhen" maxlength="60" placeholder="مثال: اليوم بعد العصر">
    <div class="two"><div><label>اسمك</label><input id="tfName" maxlength="40" value="${esc(PROFILE.name||'')}"></div><div><label>هاتفك *</label><input id="tfPhone" maxlength="20" dir="ltr" inputmode="tel" value="${esc(PROFILE.phone||'')}"></div></div>
    <div class="fee-box"><small>💵 أجرة العمل تتفق عليها مع الفني مباشرة قبل البدء. لا توجد رسوم عليك للتطبيق.</small></div><div class="err" id="tfErr"></div><button class="primary" type="button" id="tfSend">📤 أرسل للفنيين المتاحين</button></div>`;
  $('cityBody').querySelectorAll('[data-treg]').forEach(b=>b.onclick=e=>{ e.preventDefault(); techJoin(); });
  const pk=()=>{ if($('tfPick')){ $('tfPick').className='pick'+(TF.ll?' ok':''); $('tfPick').textContent=TF.ll?'✔ الموقع محدد (اضغط للتعديل)':'📌 حدّد الموقع على الخريطة'; } }; pk();
  $('tfPick').onclick=()=>svcPick(TF.ll,'البيت',ll=>{ TF.ll=ll; pk(); });
  $('tfSend').onclick=async()=>{ const v=(id,n)=>$(id).value.trim().slice(0,n), E=t=>{ $('tfErr').textContent=t; fx('error'); }, phone=toLatinDigits($('tfPhone').value).replace(/[^\d+]/g,'').slice(0,20);
    if(v('tfDesc',300).length<3) return E('اكتب وصف المشكلة'); if(!TF.ll&&v('tfAddr',120).length<3) return E('حدّد الموقع أو اكتب العنوان'); if(!/\d{8,}/.test(phone)) return E('اكتب رقم هاتف صحيح');
    let img=''; try{ img=await svcPhoto($('tfImg'),800,150000); }catch(e){ return E('تعذّر تجهيز الصورة — جرّب صورة أخرى'); }
    await svcDo($('tfSend'),async()=>{ const cityId=TF.ll?cityAt(TF.ll).id:await askCity(), uid=await DB.myDonorId(), id=xId(20), fee=svcMonthly('tech')?0:payN('techJobFee');
      await DB.xBatch([{c:'techJobs',id,t:'set',d:{custUid:uid,cityId,name:v('tfName',40),phone,job,desc:v('tfDesc',300),img,addr:v('tfAddr',120),lat:TF.ll?TF.ll[0]:0,lng:TF.ll?TF.ll[1]:0,when:v('tfWhen',60),fee,techId:'',status:'new',createdAt:'$ts',updatedAt:'$ts',expiresAt:{$at:Date.now()+60*864e5}}}]);
      pushPing('techjob',id); svcFlag('custT',true); svcWatch(); celebrate(); toast('📤 وصل طلبك للفنيين — أول من يقبل يتصل بك'); openTechs('mine'); },'تغيّرت إعدادات التطبيق — أغلق الصفحة وافتحها ثم أعد الإرسال'); };
}
/* ---------- الفني ---------- */
function techJoin(){ return ME.tech||svcFlag('tech')?openTechWork():openTechReg(); }   /* نفس زر tcWork: المسجّل يذهب للوحته */
function openTechReg(){ const m=ME.tech;
  svcPage('👷','تسجيل فني','تُراجع الإدارة بياناتك ثم تصلك الطلبات',()=>{});
  $('cityBody').innerHTML=`<div class="form" style="padding:0"><label>الاسم *</label><input id="trName" maxlength="40" value="${esc(m?m.name:PROFILE.name||'')}"><label>المهنة *</label><select id="trJob">${Object.entries(TJOBS).map(([k,v])=>`<option value="${k}" ${m&&m.job===k?'selected':''}>${v}</option>`).join('')}</select>
    <div class="two"><div><label>الهاتف *</label><input id="trPhone" maxlength="20" dir="ltr" inputmode="tel" value="${esc(m?m.phone:PROFILE.phone||'')}"></div><div><label>المنطقة</label><input id="trArea" maxlength="60" placeholder="كل المدينة" value="${esc(m?m.area:'')}"></div></div>
    <label>🏙️ مدينتك</label><select id="trCity">${CITIES.filter(c=>c.on||(m&&cOf(m)===c.id)).map(c=>`<option value="${c.id}" ${(m?cOf(m):cityView())===c.id?'selected':''}>${esc(c.n)}</option>`).join('')}</select><label>📷 صورتك الشخصية ${m&&m.img?'(موجودة — اختر لتغييرها)':'*'}</label><input id="trImg" type="file" accept="image/*">
    <small style="display:block;color:var(--muted);font-weight:700;margin-top:8px">حسابك مرتبط بهذا الموبايل. ${m?'تعديل البيانات يحتاج موافقة الإدارة من جديد.':''}</small><div class="err" id="trErr"></div><button class="primary" type="button" id="trSend">📨 إرسال للإدارة</button></div>`;
  $('trSend').onclick=async()=>{ const E=t=>$('trErr').textContent=t, name=$('trName').value.trim().slice(0,40), phone=toLatinDigits($('trPhone').value).replace(/[^\d+]/g,'').slice(0,20); let img='';
    if(name.length<2) return E('اكتب اسمك'); if(!/\d{8,}/.test(phone)) return E('اكتب رقم هاتف صحيح'); try{ img=await svcPhoto($('trImg'),240,40000)||(m&&m.img)||''; }catch(e){ return E('تعذّر تجهيز الصورة'); } if(!img) return E('أضف صورتك الشخصية');
    await svcDo($('trSend'),async()=>{ const uid=await DB.myDonorId(), p={name,cityId:$('trCity').value,job:$('trJob').value,phone,area:$('trArea').value.trim().slice(0,60),img,status:'pending',updatedAt:'$ts'}, ex=m||await DB.xGet('techs',uid);
      await DB.xBatch([ex?{c:'techs',id:uid,t:'upd',d:p}:{c:'techs',id:uid,t:'set',d:{...p,on:true,ratingSum:0,ratingCount:0,createdAt:'$ts'}}]); svcFlag('tech',true); svcWatch(); celebrate(); toast('📨 وصل طلبك — تصلك الموافقة قريباً'); openTechWork(); },'حسابك موقوف — تواصل مع الإدارة'); };
}
function openTechWork(){ svcPage('👷','لوحة الفني','الطلبات المتاحة وأعمالك',drawTechWork); if(!ME.tech&&svcFlag('tech')) svcWatch(); drawTechWork(); svcLock('tech'); }
function drawTechWork(){ const m=ME.tech; if(!m){ $('cityBody').innerHTML='<div class="empty">جاري التحميل…</div><button class="ghost" type="button" id="twReg">📨 تسجيل كفني</button>'; $('twReg').onclick=openTechReg; return; }
  const lk=WLOCK.tech.locked, act=TJ_WORK.filter(j=>j.status==='accepted'), done=TJ_WORK.filter(j=>j.status==='done').sort((a,b)=>b.updatedAt-a.updatedAt);
  const info=j=>`<b>${esc(j.desc)}</b><br>📍 ${esc(j.addr||'على الخريطة')}${j.when?'<br>⏰ '+esc(j.when):''}${meLL&&j.lat?'<br>📏 '+km(meLL,[j.lat,j.lng]).toFixed(1)+' كم عنك':''}${+j.fee?'<br>🧾 رسوم التطبيق عند الإكمال: '+iqd(j.fee):''} • 🕘 ${timeAgo(j.createdAt)}${svcImg(j.img)}`;
  $('cityBody').innerHTML=svcHead('tech')+(m.status!=='approved'?'':`
    ${act.length?`<h4 style="margin:6px 0">🔧 أعمالي الحالية (${act.length})</h4>`+act.map(j=>`<div class="er-of">${info(j)}<br>👤 ${esc(j.name||'زبون')}<div class="o-acts" style="margin:8px 0 0">${svcContact(j.phone,'مرحباً، أنا الفني '+m.name+' بخصوص طلبك: '+j.desc)}${j.lat?`<a class="nav" style="grid-column:1/-1" target="_blank" rel="noopener" href="${navToLL([j.lat,j.lng])}">🧭 الطريق إلى العنوان</a>${wdBtn([j.lat,j.lng],'العنوان','🧭 وصّلني للعنوان','nav wd" style="grid-column:1/-1')}`:''}<button class="pri" type="button" data-td="${j.id}">✅ انتهى العمل</button></div></div>`).join(''):''}
    <h4 style="margin:10px 0 6px">🆕 طلبات ${TJOBS[m.job]||''}</h4>${lk?'<div class="empty">🔒 سدّد المستحقات لتظهر الطلبات</div>':!m.on?'<div class="empty">حالتك «غير متاح» — فعّلها لتصلك الطلبات</div>':TJ_NEW.length?TJ_NEW.map(j=>`<div class="er-of">${info(j)}<button class="primary" type="button" data-ta="${j.id}">✋ أقبل الطلب</button></div>`).join(''):'<div class="empty">لا توجد طلبات الآن 🌿</div>'}
    ${done.length?`<h4 style="margin:10px 0 4px">✅ مكتملة (${done.length})</h4>`+done.slice(0,10).map(j=>`<div class="ms-hist"><span>${esc(j.desc.slice(0,40))}</span><span>${fmtDate(j.updatedAt)}</span></div>`).join(''):''}`);
  bindHead('tech',openTechReg);
  $('cityBody').querySelectorAll('[data-ta]').forEach(b=>b.onclick=()=>svcDo(b,async()=>{ await DB.xBatch([{c:'techJobs',id:b.dataset.ta,t:'upd',d:{techId:m.id,status:'accepted',updatedAt:'$ts'}}]); pushPing('techjob',b.dataset.ta); fx('success'); toast('✔ الطلب لك — اتصل بالزبون الآن'); },'سبقك فني آخر أو أُلغي الطلب'));
  $('cityBody').querySelectorAll('[data-td]').forEach(b=>b.onclick=()=>{ if(!svcArm(b,'تأكيد انتهاء العمل؟')) return; const j=TJ_WORK.find(x=>x.id===b.dataset.td);
    svcDo(b,async()=>{ await DB.xBatch([{c:'techJobs',id:j.id,t:'upd',d:{status:'done',updatedAt:'$ts'}},...(+j.fee>0?[svcLedOp('tech',m.id,j.id,+j.fee)]:[])]); celebrate('order'); toast('✅ أحسنت! سيقيّمك الزبون'); svcLock('tech'); }); });
}
/* ---------- المدير ---------- */
var TA_TAB='staff';
/* ✍️ 4.4.5 فني يضيفه المدير يدوياً (لا يملك موبايلاً ذكياً): موافَق عليه مباشرة ويظهر في قائمة الفنيين، ويُعدَّل أو يُحذف لاحقاً */
function openTechManual(m){ if(!isAdmin) return; svcPage('✍️',m?'تعديل فني':'إضافة فني يدوياً','يُنشر مباشرة في قائمة الفنيين',()=>{});
  $('cityBody').innerHTML=`<div class="form" style="padding:0"><label>الاسم *</label><input id="tmName" maxlength="40" value="${esc(m?m.name:'')}"><label>المهنة *</label><select id="tmJob">${Object.entries(TJOBS).map(([k,v])=>`<option value="${k}" ${m&&m.job===k?'selected':''}>${esc(v)}</option>`).join('')}</select>
    <div class="two"><div><label>الهاتف *</label><input id="tmPhone" maxlength="20" dir="ltr" inputmode="tel" value="${esc(m?m.phone:'')}"></div><div><label>المنطقة</label><input id="tmArea" maxlength="60" placeholder="كل المدينة" value="${esc(m?m.area||'':'')}"></div></div>
    <label>🏙️ المدينة</label><select id="tmCity">${CITIES.filter(c=>c.on||(m&&cOf(m)===c.id)).map(c=>`<option value="${c.id}" ${(m?cOf(m):cityView())===c.id?'selected':''}>${esc(c.n)}</option>`).join('')}</select>
    <label>📷 صورة (اختياري)${m&&m.img?' — موجودة، اختر لتغييرها':''}</label><input id="tmImg" type="file" accept="image/*">
    <div class="err" id="tmErr"></div><button class="primary" type="button" id="tmSave">${m?'💾 حفظ التعديل':'✅ إضافة ونشر'}</button><button class="ghost" type="button" id="tmBack">رجوع</button></div>`;
  $('tmBack').onclick=openTechAdmin;
  $('tmSave').onclick=async()=>{ const E=t=>{ $('tmErr').textContent=t; fx('error'); }, name=$('tmName').value.trim().slice(0,40), phone=toLatinDigits($('tmPhone').value).replace(/[^\d+]/g,'').slice(0,20); let img=m&&m.img||'';
    if(name.length<2) return E('اكتب اسم الفني'); if(!/\d{8,}/.test(phone)) return E('اكتب رقم هاتف صحيح'); try{ img=await svcPhoto($('tmImg'),240,40000)||img; }catch(e){ return E('تعذّر تجهيز الصورة'); }
    await svcDo($('tmSave'),async()=>{ const p={name,cityId:$('tmCity').value,job:$('tmJob').value,phone,area:$('tmArea').value.trim().slice(0,60),img,updatedAt:'$ts'};
      await DB.xBatch([m?{c:'techs',id:m.id,t:'upd',d:p}:{c:'techs',id:'m'+xId(19),t:'set',d:{...p,status:'approved',on:true,manual:true,ratingSum:0,ratingCount:0,createdAt:'$ts'}}]);
      fx('pop'); toast(m?'✔ حُفظ التعديل':'✅ أُضيف الفني — يظهر الآن في قائمة الفنيين'); TA_TAB='staff'; openTechAdmin(); },'تحقق من نشر قواعد الحماية الجديدة (4.4.5)'); }; }
/* 🔧 المهن: الأصلية ← config/app.jobEdits {key:'🔧 اسم'} — المضافة ← config/app.extraJobs [{k,v}] (مصفوفة تُستبدل كاملة عند الحفظ فيعمل الحذف) */
async function tjSave(d,done){ try{ await DB.setAppConfig(d); Object.assign(APPCFG,d); try{ cacheUpdate(APPCFG); }catch(e){} techJobsMerge(); fx('pop'); toast('حُفظت المهن ✔'); done(); }catch(e){ console.error(e); toast('تعذّر الحفظ — تحقق من الإنترنت'); } }
function bindJobsAdm(draw){ const B=$('cityBody'), val=r=>{ const e=r.querySelector('.tj-e').value.trim()||'🔧', n=r.querySelector('.tj-n').value.trim(); return n.length<2?'':(e.split(' ')[0]+' '+n).slice(0,40); };
  B.querySelectorAll('[data-js]').forEach(b=>b.onclick=()=>{ const k=b.dataset.js, v=val(b.closest('.tj-row')); if(!v) return toast('اكتب اسم المهنة');
    if(TJOBS0[k]) tjSave({jobEdits:{...tjEdits(),[k]:v}},draw); else tjSave({extraJobs:tjExtra().map(x=>x.k===k?{k,v}:x)},draw); });
  B.querySelectorAll('[data-jd]').forEach(b=>b.onclick=()=>{ if(svcArm(b,'حذف المهنة؟')) tjSave({extraJobs:tjExtra().filter(x=>x.k!==b.dataset.jd)},draw); });
  $('tjAdd').onclick=()=>{ const v=val($('tjAdd').previousElementSibling); if(!v) return toast('اكتب اسم المهنة الجديدة'); if(Object.values(TJOBS).some(x=>tjName(x)===tjName(v))) return toast('المهنة موجودة');
    tjSave({extraJobs:[...tjExtra(),{k:'x'+Date.now().toString(36),v}]},draw); }; }
async function openTechAdmin(){ if(!isAdmin) return; svcPage('🔧','إدارة الفنيين','الموافقات والمستحقات والإحصائيات',()=>{}); await loadPay();
  const [all,jobs,pc]=await Promise.all([DB.xList('techs').catch(()=>[]),DB.xList('techJobs',[['createdAt','>=',{$at:Date.now()-60*864e5}]]).catch(()=>[]),DB.getPayClaims().catch(()=>[])]); if(!svcOn('إدارة الفنيين')) return;
  const pend=all.filter(m=>m.status==='pending'), open=jobs.filter(j=>['new','accepted'].includes(j.status)).sort((a,b)=>a.createdAt-b.createdAt), mS=new Date(new Date().getFullYear(),new Date().getMonth(),1).getTime(), mj=jobs.filter(j=>j.createdAt>=mS), nm=id=>(all.find(m=>m.id===id)||{}).name||'';
  const due=await svcDuesHtml('tech',all,pc), P={
    staff:()=>`<button class="primary" type="button" id="tmAdd" style="margin:0 0 10px">➕ إضافة فني يدوياً</button>`+([...pend,...all.filter(m=>m.status!=='pending').sort((a,b)=>String(a.status).localeCompare(b.status))].map(m=>{ const h=svcAdmCard('tech',m,`${TJOBS[m.job]||''} • 📍 ${esc(m.area||'')}${m.manual?' • ✍️ أضافه المدير':''}`);
      return m.manual?h.replace('<button data-sa="del"',`<button data-tm="${esc(m.id)}">✏️ تعديل</button><button data-sa="del"`):h; }).join('')||'<div class="empty">لا يوجد فنيون بعد</div>'),
    jobs:()=>open.map(j=>`<div class="sm-claim"><b>${TJOBS[j.job]} — ${TST[j.status]}</b>${j.techId?' • '+esc(nm(j.techId)):''}<br><small>${esc(j.desc)}<br>👤 ${esc(j.name||'')} <a href="tel:${svcTel(j.phone)}" dir="ltr">${esc(j.phone)}</a> • ${timeAgo(j.createdAt)}</small><div class="sm-acts"><button class="pay" data-jo="${j.id}">🔁 اعرضه من جديد</button><button data-jx="${j.id}">✕ إلغاء</button></div></div>`).join('')||'<div class="empty">لا توجد طلبات مفتوحة</div>',
    due:()=>due.html,
    prof:()=>`<small class="tc-note">عدّل الإيموجي أو الاسم ثم «حفظ». المهن الأصلية تُعدَّل فقط، والمضافة تُحذف بـ🗑️. المفتاح لا يتغيّر فتبقى الطلبات والفنيون مرتبطين.</small>`+Object.entries(TJOBS).map(([k,v])=>`<div class="tj-row" data-jk="${k}"><input class="tj-e" maxlength="4" value="${esc(tjIco(v))}"><input class="tj-n" maxlength="30" value="${esc(tjName(v))}"><button type="button" class="pay" data-js="${k}">💾</button>${TJOBS0[k]?'':`<button type="button" data-jd="${k}">🗑️</button>`}</div>`).join('')+`<div class="tj-row tj-new"><input class="tj-e" id="tjE" maxlength="4" placeholder="🔧"><input class="tj-n" id="tjN" maxlength="30" placeholder="اسم المهنة الجديدة"></div><button type="button" class="primary" id="tjAdd">➕ إضافة مهنة</button>`,
    stat:()=>`<div class="q-sum" style="grid-template-columns:repeat(4,1fr)">${[['طلبات الشهر',mj.length],['مكتملة',mj.filter(j=>j.status==='done').length],['بلا فني',mj.filter(j=>j.status==='new').length],['ملغاة',mj.filter(j=>j.status==='cancelled').length]].map(x=>`<div><b>${x[1]}</b>${x[0]}</div>`).join('')}</div>
      <h4 style="margin:12px 0 4px">حسب المهنة (الشهر)</h4>${Object.entries(TJOBS).map(([k,v])=>`<div class="ms-hist"><span>${v}</span><span>${mj.filter(j=>j.job===k).length} طلب • ${all.filter(m=>m.job===k&&m.status==='approved').length} فني</span></div>`).join('')}
      <h4 style="margin:12px 0 4px">🏆 الأكثر إنجازاً</h4>${all.map(m=>({m,n:mj.filter(j=>j.techId===m.id&&j.status==='done').length})).filter(x=>x.n).sort((a,b)=>b.n-a.n).slice(0,8).map(x=>`<div class="ms-hist"><span>${esc(x.m.name)}</span><span>${x.n} • ${svcStars(x.m)}</span></div>`).join('')||'<div class="empty">لا شيء بعد</div>'}`};
  const draw=()=>{ $('cityBody').innerHTML=svcTabs([['staff','👷 الفنيون'+(pend.length?` (${pend.length} ⏳)`:'')],['jobs',`📋 الطلبات (${open.length})`],['due','💰 المستحقات'],['stat','📊 إحصائيات'],['prof','🔧 المهن']],TA_TAB)+P[TA_TAB](); bindTabs(k=>{ TA_TAB=k; draw(); }); bindAdm('tech',all,openTechAdmin); due.bind(openTechAdmin); if(TA_TAB==='prof') bindJobsAdm(draw);
    if($('tmAdd')) $('tmAdd').onclick=()=>openTechManual(null); $('cityBody').querySelectorAll('[data-tm]').forEach(b=>b.onclick=()=>openTechManual(all.find(m=>m.id===b.dataset.tm)));
    const upd=(s,d)=>$('cityBody').querySelectorAll(s).forEach(b=>b.onclick=()=>{ if(!svcArm(b)) return; const id=b.dataset.jo||b.dataset.jx; svcDo(b,async()=>{ await DB.xBatch([{c:'techJobs',id,t:'upd',d:{...d,updatedAt:'$ts'}}]); if(b.dataset.jo) pushPing('techjob',id); openTechAdmin(); }); });
    upd('[data-jo]',{status:'new',techId:'',createdAt:'$ts'}); upd('[data-jx]',{status:'cancelled'}); }; draw();
}
