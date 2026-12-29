/* ============ أساس مشترك لأقسام الخدمات: 🔧 الفنيون (techs.js) و🚐 النقل (transport.js) ============
   يُحمَّل قبل السكربت الرئيسي في index.html: تعريفات فقط — لا يلمس الصفحة ولا DB عند التحميل.
   هوية مقدّم الخدمة = حسابه المجهول على الجهاز (techs/{uid} و drivers/{uid})، والمدير يوافق. */

/* ---------- قراءة/كتابة عامة: نفس الواجهة لـ Firebase وللوضع التجريبي ----------
   عمليات xBatch: {c:المجموعة, id, t:'set'|'upd'|'merge'|'del', d}  — كلها تنجح معاً أو تفشل معاً، ولا تُؤجَّل بدون إنترنت.
   قيم خاصة: '$ts' وقت الخادم، {$inc:n} زيادة، {$at:ms} تاريخ. القراءة تُرجع التواريخ بالملّي ثانية. */
var XFire={
  _xn(v){ if(!v||typeof v!=='object') return v; if(typeof v.toMillis==='function') return v.toMillis(); if(Array.isArray(v)) return v.map(x=>this._xn(x)); const o={}; for(const k in v) o[k]=this._xn(v[k]); return o; },
  _xd(d){ return {...this._xn(d.data({serverTimestamps:'estimate'})), id:d.id}; },
  _xe(v){ const F=firebase.firestore; if(v==='$ts') return F.FieldValue.serverTimestamp(); if(!v||typeof v!=='object'||Array.isArray(v)) return v;
    if('$inc' in v) return F.FieldValue.increment(v.$inc); if('$at' in v) return F.Timestamp.fromMillis(v.$at); const o={}; for(const k in v) o[k]=this._xe(v[k]); return o; },
  _xq(col,w){ let q=this.db.collection(col); (w||[]).forEach(x=>q=q.where(x[0],x[1],this._xe(x[2]))); return q; },
  async xGet(col,id){ try{ const d=await this.db.collection(col).doc(id).get(); return d.exists?this._xd(d):null; }catch(e){ return null; } },
  async xList(col,w){ await this._ensureAuth(); const sn=await this._xq(col,w).get(); return sn.docs.map(d=>this._xd(d)); },
  xListen(col,w,cb){ let un=()=>{}, dead=false; const err=e=>{ console.error('x:'+col,e); if(!dead) cb(null); };
    this._whenAuth().then(()=>{ if(dead) return; un=typeof w==='string' ? this.db.collection(col).doc(w).onSnapshot(d=>cb(d.exists?this._xd(d):null),err) : this._xq(col,w).onSnapshot(sn=>cb(sn.docs.map(d=>this._xd(d))),err); }).catch(err);
    return ()=>{ dead=true; un(); }; },
  async xBatch(ops){ await this._ensureAuth(); await this.db.runTransaction(async t=>{ ops.forEach(o=>{ const r=this.db.collection(o.c).doc(o.id);
      if(o.t==='del') t.delete(r); else if(o.t==='upd') t.update(r,this._xe(o.d)); else t.set(r,this._xe(o.d),o.t==='merge'?{merge:true}:{}); }); }); }
};
var XLocal={
  _xs(){ return this._ls('daghara_x',{}); },
  _xok(d,w){ return (w||[]).every(([f,op,v])=>{ v=v&&v.$at!==undefined?v.$at:v; const x=d[f]; return op==='=='?x===v:op==='in'?v.includes(x):op==='>='?x>=v:op==='>'?x>v:op==='array-contains'?(x||[]).includes(v):true; }); },
  _xv(v,old){ if(v==='$ts') return Date.now(); if(!v||typeof v!=='object'||Array.isArray(v)) return v; if('$inc' in v) return (+old||0)+v.$inc; if('$at' in v) return v.$at;
    const o={...(old&&typeof old==='object'?old:{})}; for(const k in v) o[k]=this._xv(v[k],o[k]); return o; },
  async xGet(col,id){ const c=this._xs()[col]||{}; return c[id]?{...c[id],id}:null; },
  async xList(col,w){ return Object.entries(this._xs()[col]||{}).map(([id,d])=>({...d,id})).filter(d=>this._xok(d,w)); },
  xListen(col,w,cb){ const f=()=>{ (typeof w==='string'?this.xGet(col,w):this.xList(col,w)).then(r=>{ if(this._xcb.includes(f)) cb(r); }); }; this._xcb=this._xcb||[]; this._xcb.push(f); f(); return ()=>{ this._xcb=this._xcb.filter(x=>x!==f); }; },
  async xBatch(ops){ const S=this._xs(); ops.forEach(o=>{ const c=S[o.c]=S[o.c]||{}; if(o.t==='del') delete c[o.id]; else if(o.t==='set') c[o.id]=this._xv(o.d,null); else { c[o.id]=c[o.id]||{}; for(const k in o.d) c[o.id][k]=o.t==='upd'&&o.d[k]&&typeof o.d[k]==='object'&&!('$inc' in o.d[k])&&!('$at' in o.d[k])?this._xv(o.d[k],null):this._xv(o.d[k],c[o.id][k]); } });
    this._ss('daghara_x',S); (this._xcb||[]).forEach(f=>f()); }
};
function xId(n,abc){ const A=abc||'abcdefghijkmnpqrstuvwxyz23456789', r=new Uint32Array(n); crypto.getRandomValues(r); return [...r].map(x=>A[x%A.length]).join(''); }
const xDenied=e=>!!(e&&e.code==='permission-denied');

/* ---------- إعدادات نوعَي مقدّمي الخدمة ---------- */
var SVC={
  tech:{col:'techs',  led:'techLedger',  mode:'techMode',  def:'monthly', price:'techMonthly',  grace:'techGraceDays',  fee:'tfee', pre:'t_', mon:'tmon', mpre:'tm_', n:'الفني',  e:'🔧'},
  drv: {col:'drivers',led:'driverLedger',mode:'driverMode',def:'fee',     price:'driverMonthly',grace:'driverGraceDays',fee:'dfee', pre:'d_', mon:'dmon', mpre:'dm_', n:'السائق', e:'🚐'}
};
var ME={tech:null,drv:null}, WLOCK={tech:{locked:false,due:0},drv:{locked:false,due:0}}, SVC_PAGE=null, SVC_PICK=null, SVC_UN=[], SVC_TK=0;
const svcKeyOf=kind=>Object.keys(SVC).find(k=>SVC[k].fee===kind||SVC[k].mon===kind);
const svcMonthly=k=>((PAY&&PAY[SVC[k].mode])||SVC[k].def)==='monthly';
function svcFlag(k,on){ try{ if(on===undefined) return localStorage.getItem('daghara_is_'+k)==='1'; on?localStorage.setItem('daghara_is_'+k,'1'):localStorage.removeItem('daghara_is_'+k); }catch(e){} return !!on; }
const svcTs=()=>({$at:Date.now()});

/* ---------- الصفحة المفتوحة: يُعاد رسمها عند تغيّر البيانات (ولا نمسح ما يكتبه المستخدم) ---------- */
function svcPage(ico,title,sub,draw){ SVC_PAGE={t:title,d:draw}; cityModal(ico,title,sub); }
function svcOn(t){ return $('ovCity').classList.contains('show')&&$('cityTitle').textContent===t; }
function svcChanged(){ try{ buildChips(); }catch(e){} const a=document.activeElement;
  if(SVC_PAGE&&svcOn(SVC_PAGE.t)&&!(a&&$('cityBody').contains(a)&&/INPUT|TEXTAREA|SELECT/.test(a.tagName))) SVC_PAGE.d(); }
/* المتابعة الحيّة: تُستدعى من startOrderWatch — كل قسم يضيف ما يخصه */
function svcWatch(){ const tk=++SVC_TK; SVC_UN.forEach(f=>{ try{ f(); }catch(e){} }); SVC_UN=[];
  const any=svcFlag('tech')||svcFlag('drv')||svcFlag('custT')||svcFlag('custR'); if(!any) return;
  DB.myDonorId().then(uid=>{ if(tk!==SVC_TK) return; const L=(c,w,cb)=>SVC_UN.push(DB.xListen(c,w,r=>{ if(tk===SVC_TK){ cb(r); svcChanged(); } }));
    if(typeof techWatch==='function') techWatch(uid,L); if(typeof transWatch==='function') transWatch(uid,L); }).catch(e=>console.error('svcWatch',e)); }
function svcBell(seen,id,msg,at){ if(SEEN_NEW.has(seen+id)) return; SEEN_NEW.add(seen+id); if(Date.now()-at<15*6e4){ fx('notify',[80,60,80,60,200]); toast(msg); } }

/* ---------- أدوات عرض ---------- */
const svcTel=p=>String(p||'').replace(/[^\d+]/g,'');
function svcContact(p,msg){ const t=svcTel(p); return t?`<a href="tel:${t}">📞 اتصال</a><a class="wa" target="_blank" rel="noopener" href="https://wa.me/${waNum({phone:t})}?text=${encodeURIComponent(msg)}">💬 واتساب</a>`:''; }
const svcStars=m=>m&&m.ratingCount?`★ ${(m.ratingSum/m.ratingCount).toFixed(1)} (${m.ratingCount})`:'جديد — بلا تقييم بعد';
const svcTabs=(T,cur)=>`<div class="cl-f">${T.map(([k,v])=>`<button type="button" data-tab="${k}" class="${k===cur?'on':''}">${v}</button>`).join('')}</div>`;
function bindTabs(go){ $('cityBody').querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>go(b.dataset.tab)); }
const svcImg=(src,st)=>src&&/^data:image\//.test(src)?`<img loading="lazy" decoding="async" src="${esc(src)}" alt="" style="${st||'width:100%;max-height:220px;object-fit:cover;border-radius:12px;margin:6px 0'}">`:'';
async function svcPhoto(inp,max,limit){ const f=inp&&inp.files&&inp.files[0]; if(!f) return ''; let d=await resizeImage(f,max,.62); if(d.length>limit) d=await resizeImage(f,Math.round(max*.7),.5); if(d.length>limit) d=await resizeImage(f,Math.round(max*.45),.45); if(d.length>limit) throw new Error('img'); return d; }
/* زر ينفّذ عملية: يتعطل أثناءها ويعرض رسالة عند الفشل */
async function svcDo(b,fn,denied){ if(b){ if(b.disabled) return false; b.disabled=true; } try{ await fn(); return true; }catch(e){ console.error(e); fx('error'); toast(xDenied(e)&&denied?denied:'تعذّر — تحقق من الإنترنت'); if(b) b.disabled=false; return false; } }
function svcArm(b,t){ if(b.dataset.armed==='1') return true; b.dataset.armed='1'; b.textContent=t||'تأكيد؟'; return false; }
/* اختيار نقطة على الخريطة الرئيسية (نفس أداة المشوار) */
function svcPick(ll,what,cb){ SVC_PICK=cb; ERD.p=ll||null; startErPick('p'); toast('حرّك الخريطة حتى يكون الدبوس فوق '+what); }
/* خريطة صغيرة: تُنشأ مرة لكل حاوية */
function svcMap(id,pts,line){ const el=$(id); if(!el) return; pts=pts.filter(p=>p.ll&&p.ll[0]); if(!pts.length||!window.L||!L.map){ el.style.display='none'; return; } el.style.display='';
  try{ if(!el._m){ el._m=L.map(el,{zoomControl:false,attributionControl:false}); L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19}).addTo(el._m); CMP_MAPS.push(el._m); const m=el._m; setTimeout(()=>{ try{ m.invalidateSize(); }catch(e){} },150); }
    if(el._l) el._m.removeLayer(el._l); el._l=L.layerGroup().addTo(el._m); if(line) L.polyline(line,{color:'#C9A13A',weight:5}).addTo(el._l); pts.forEach(p=>L.marker(p.ll,{icon:dIcon(p.e)}).addTo(el._l));
    if(el._n!==pts.length){ el._n=pts.length; pts.length>1?el._m.fitBounds(L.latLngBounds(pts.map(p=>p.ll)).pad(.25)):el._m.setView(pts[0].ll,15); } }catch(e){ console.error(e); } }

/* ---------- ⭐ التقييم بعد انتهاء الخدمة: svcReviews/{رقم الخدمة} — مرة واحدة لكل خدمة ---------- */
function ratedSet(){ try{ return JSON.parse(localStorage.getItem('daghara_svcrated')||'[]'); }catch(e){ return []; } }
function markRated(id){ try{ localStorage.setItem('daghara_svcrated',JSON.stringify([id,...ratedSet()].slice(0,200))); }catch(e){} }
function rateBox(k,kind,id,target){ if(!target) return ''; return ratedSet().includes(id)?'<div class="empty" style="padding:4px">✔ شكراً لتقييمك</div>'
  :`<div class="rv-form" data-rate="${esc(id)}" data-k="${k}" data-kind="${kind}" data-tg="${esc(target)}"><div style="font-weight:800;text-align:center">قيّم ${SVC[k].n}</div><div class="star-pick">${[1,2,3,4,5].map(n=>`<span data-n="${n}">⭐</span>`).join('')}</div><textarea rows="2" maxlength="200" placeholder="تعليقك (اختياري)"></textarea><button type="button">إرسال التقييم</button></div>`; }
function bindRates(){ $('cityBody').querySelectorAll('[data-rate]').forEach(x=>{ let st=0; const sp=[...x.querySelectorAll('.star-pick span')]; sp.forEach(s=>s.onclick=()=>{ st=+s.dataset.n; sp.forEach(y=>y.classList.toggle('on',+y.dataset.n<=st)); });
  const b=x.querySelector('button'); b.onclick=()=>{ if(!st){ toast('اختر عدد النجوم'); return; } const id=x.dataset.rate, c=SVC[x.dataset.k];
    svcDo(b,async()=>{ const uid=await DB.myDonorId();
      try{ await DB.xBatch([{c:'svcReviews',id,t:'set',d:{kind:x.dataset.kind,target:x.dataset.tg,uid,stars:st,text:x.querySelector('textarea').value.trim().slice(0,200),name:(PROFILE.show!==false?PROFILE.name||'':'').slice(0,40),createdAt:'$ts'}},
        {c:c.col,id:x.dataset.tg,t:'upd',d:{ratingSum:{$inc:st},ratingCount:{$inc:1},lastRev:id}}]); celebrate(); toast('شكراً لتقييمك ⭐'); }
      catch(e){ if(!xDenied(e)) throw e; toast('سبق أن قيّمت هذه الخدمة'); }
      markRated(id); x.outerHTML='<div class="empty" style="padding:4px">✔ شكراً لتقييمك</div>'; }); }; }); }
async function openRevs(k,uid,name){ cityModal('⭐','تقييمات '+name,'من زبائن أكملوا الخدمة فعلاً'); let a=[]; try{ a=await DB.xList('svcReviews',[['target','==',uid]]); }catch(e){ console.error(e); }
  $('cityBody').innerHTML=a.sort((x,y)=>y.createdAt-x.createdAt).slice(0,50).map(r=>`<div class="rv"><div class="h">${esc(r.name||'زبون')}<span>${starsTxt(r.stars)}</span></div>${esc(r.text||'')}${isAdmin?`<div><button data-rx="${esc(r.id)}">حذف التعليق</button></div>`:''}</div>`).join('')||'<div class="empty">لا توجد تقييمات بعد</div>';
  $('cityBody').querySelectorAll('[data-rx]').forEach(b=>b.onclick=()=>{ if(!svcArm(b)) return; const r=a.find(x=>x.id===b.dataset.rx); svcDo(b,async()=>{ await DB.xBatch([{c:'svcReviews',id:r.id,t:'del'},{c:SVC[k].col,id:uid,t:'upd',d:{ratingSum:{$inc:-r.stars},ratingCount:{$inc:-1}}}]); openRevs(k,uid,name); }); }); }

/* ---------- 💰 الدخل: اشتراك شهري أو رسوم لكل خدمة (المدير يختار) + الإيقاف عند التأخر ---------- */
/* عملية إضافة رسوم خدمة واحدة للدفتر الأسبوعي — تُرسل مع «تم» في نفس الدفعة، والقواعد تتحقق من المبلغ */
function svcLedOp(k,uid,item,fee){ const now=Date.now(), wk=weekKey(now); return {c:SVC[k].led,id:uid+'_'+wk,t:'merge',d:{uid,week:wk,weekEnd:{$at:weekEnd(now)},count:{$inc:1},amount:{$inc:fee},paid:{$inc:0},items:{[item]:fee},lastItem:item,updatedAt:'$ts'}}; }
const svcLeds=(k,w)=>DB.xList(SVC[k].led,w).then(a=>a.map(l=>({...l,gk:SVC[k].grace})));
const svcUntil=(k,m)=>Math.max(+(m&&m.payUntil)||0,+(PAY&&PAY[SVC[k].mode+'At'])||0);
async function svcLock(k){ const m=ME[k], c=SVC[k]; let due=0, locked=false; if(!m||m.status!=='approved') return WLOCK[k]={locked,due};
  await loadPay(); if(svcMonthly(k)){ const u=svcUntil(k,m); if(u<Date.now()) due=payN(c.price); locked=Date.now()>u+payN(c.grace)*864e5; }
  else { try{ (await svcLeds(k,[['uid','==',m.id]])).forEach(l=>{ if(lgOver(l)) due+=lgDue(l); }); locked=due>0; }catch(e){ console.error(e); } }
  const was=WLOCK[k].locked; WLOCK[k]={locked,due}; if(was!==locked) svcChanged(); return WLOCK[k]; }
function svcHead(k){ const m=ME[k], c=SVC[k], L=WLOCK[k]; if(!m) return '';
  return `${m.status==='pending'?'<div class="multi-hint">⏳ طلبك بانتظار موافقة الإدارة.</div>':m.status==='blocked'?'<div class="cr-lock">⛔ حسابك موقوف من الإدارة — تواصل معها.</div>':''}
   ${m.status==='approved'&&L.locked?`<div class="cr-lock">🔒 لا تصلك طلبات جديدة حتى تسدد ${iqd(L.due)} وتؤكدها الإدارة.</div>`:m.status==='approved'&&svcMonthly(k)&&L.due?`<div class="multi-hint">⏳ حان موعد الاشتراك الشهري ${iqd(L.due)} — سدّد قبل ${fmtDate(svcUntil(k,m)+payN(c.grace)*864e5)} حتى لا تتوقف الطلبات.</div>`:''}
   <div class="svc-me">${svcImg(m.img,'width:54px;height:54px;border-radius:50%;object-fit:cover')||`<i>${c.e}</i>`}<div style="flex:1"><b>${esc(m.name)}</b><small>${svcStars(m)}</small></div>${m.status==='approved'?`<button type="button" data-won class="${m.on?'on':''}">${m.on?'● متاح':'○ غير متاح'}</button>`:''}</div>
   <div class="two" style="margin-bottom:10px"><button class="ghost" type="button" data-wdue style="margin:0">💰 مستحقات التطبيق</button><button class="ghost" type="button" data-wedit style="margin:0">✏️ بياناتي</button></div>`; }
function bindHead(k,edit){ const q=s=>$('cityBody').querySelector(s), m=ME[k]; if(q('[data-won]')) q('[data-won]').onclick=e=>svcDo(e.currentTarget,async()=>{ await DB.xBatch([{c:SVC[k].col,id:m.id,t:'upd',d:{on:!m.on,updatedAt:'$ts'}}]); fx('pop'); svcWatch(); });
  if(q('[data-wdue]')) q('[data-wdue]').onclick=()=>openWorkerDues(k); if(q('[data-wedit]')) q('[data-wedit]').onclick=edit; }
async function openWorkerDues(k){ const c=SVC[k], m=ME[k]; if(!m) return; await loadPay();
  if(!svcMonthly(k)) return openDues({who:m.id,name:m.name,kind:c.fee,pre:c.pre,lock:true,gk:c.grace,sub:'رسوم الخدمات المكتملة — '+m.name,get:()=>svcLeds(k,[['uid','==',m.id]]),big:['خدمة مكتملة','خدمتان مكتملتان','خدمات مكتملة'],unit:['خدمة','خدمتان','خدمات'],feeT:feeList(k==='tech'?[['رسوم كل طلب',payN('techJobFee')]]:[['الرحلة',payN('taxiCommission')],...(TRIPS_ON?[['المقعد',payN('tripSeatFee')]]:[]),['الطرد',payN('parcelFee')]]),back:()=>openWorkerDues(k)});
  cityModal('💰','الاشتراك الشهري',m.name); let mine=[]; try{ mine=await DB.getAllMyClaims(); }catch(e){} await svcLock(k);
  const u=svcUntil(k,m), ok=u>Date.now(), p=claimPend(mine,c.mpre+m.id), price=payN(c.price);
  $('cityBody').innerHTML=`${WLOCK[k].locked?'<div class="cr-lock">🔒 لا تصلك طلبات جديدة حتى تسدد وتؤكد الإدارة.</div>':''}<div class="ms-card ${ok?'paid':'due'}"><small>${ok?'✅ مدفوع حتى':'⏳ مستحق الآن'}</small><div class="ms-big">${ok?fmtDate(u):iqd(price)}</div><small>${iqd(price)} كل 30 يوماً • مهلة ${arN(payN(c.grace),'يوم','يومين','أيام')}</small></div>
    ${p?'<div class="multi-hint">⏳ أرسلت الدفع — بانتظار تأكيد الإدارة.</div>':payBox({id:'wmBox',amount:price,label:c.e+' اشتراك 30 يوماً'})}`;
  if($('wmBox')){ bindCopy($('wmBox')); $('wmBox').querySelector('.pbS').onclick=async()=>{ if(await sendClaim({key:c.mpre+m.id,kind:c.mon,ref:m.id,amount:price,owner:m.phone,name:m.name},$('wmBox'))) openWorkerDues(k); }; } }
/* المدير: تأكيد دفعة (يُستدعى من claimApprove) */
async function svcClaim(c){ const k=svcKeyOf(c.kind), S=SVC[k];
  if(c.kind===S.mon){ const m=await DB.xGet(S.col,c.ref); if(m&&m.lastClaim!==c.id) await DB.xBatch([{c:S.col,id:c.ref,t:'upd',d:{payUntil:{$at:Math.max(Date.now(),+m.payUntil||0)+30*864e5},lastClaim:c.id}}]); }
  else { const id=c.ref+'_'+c.ym, l=await DB.xGet(S.led,id); if(l) await DB.xBatch([{c:S.led,id,t:'upd',d:{paid:Math.min(+l.amount||0,(+l.paid||0)+(+c.amount||0)),paidAt:'$ts'}}]); } }

/* ---------- لوحة المدير المشتركة: الموافقات + المستحقات ---------- */
function svcAdmCard(k,m,extra){ return `<div class="sm-claim" style="${m.status==='pending'?'':'border-color:var(--ln);background:var(--sf2);color:var(--ink)'}"><div class="svc-me" style="background:none;padding:0;margin:0">${svcImg(m.img,'width:50px;height:50px;border-radius:50%;object-fit:cover')||`<i>${SVC[k].e}</i>`}<div style="flex:1"><b>${esc(m.name)}</b> ${m.status==='pending'?'⏳':m.status==='blocked'?'⛔ موقوف':m.on?'🟢 متاح':'⚪ غير متاح'}<small>${extra}<br><a href="tel:${svcTel(m.phone)}" dir="ltr">${esc(m.phone)}</a> • ${svcStars(m)}</small></div></div>
   <div class="sm-acts">${m.status!=='approved'?`<button class="pay" data-sa="ok" data-id="${esc(m.id)}">✔ ${m.status==='blocked'?'إعادة التفعيل':'موافقة'}</button>`:`<button data-sa="rev" data-id="${esc(m.id)}">⭐ التقييمات</button><button data-sa="no" data-id="${esc(m.id)}">⛔ إيقاف</button>`}<button data-sa="del" data-id="${esc(m.id)}">🗑 حذف</button></div></div>`; }
function bindAdm(k,all,back){ $('cityBody').querySelectorAll('[data-sa]').forEach(b=>b.onclick=()=>{ const m=all.find(x=>x.id===b.dataset.id), a=b.dataset.sa; if(!m) return; if(a==='rev') return openRevs(k,m.id,m.name); if((a==='del'||a==='no')&&!svcArm(b)) return;
  svcDo(b,async()=>{ await DB.xBatch([a==='del'?{c:SVC[k].col,id:m.id,t:'del'}:{c:SVC[k].col,id:m.id,t:'upd',d:{status:a==='ok'?'approved':'blocked',...(a==='ok'&&!m.payUntil?{payUntil:svcTs()}:{}),updatedAt:'$ts'}}]); fx('pop'); back(); }); }); }
async function svcDuesHtml(k,all,pc){ const S=SVC[k], nm=id=>(all.find(m=>m.id===id)||{}).name||S.n+' محذوف'; let L=[]; try{ L=await svcLeds(k,[['weekEnd','>=',{$at:Date.now()-120*864e5}]]); }catch(e){ console.error(e); }
  const rows=ledRows(L,pc,[...new Set([...L.map(l=>l.uid),...pc.filter(c=>c.kind===S.fee).map(c=>c.ref)])],'uid',S.fee,nm), mc=pc.filter(c=>c.kind===S.mon), mon=svcMonthly(k), act=all.filter(m=>m.status==='approved').sort((a,b)=>(+a.payUntil||0)-(+b.payUntil||0));
  const html=`<div class="multi-hint">النظام الحالي: ${mon?'📅 اشتراك شهري '+iqd(payN(S.price)):'🧾 رسوم لكل خدمة (دفتر أسبوعي)'} — يتغيّر من 💰 الدخل ← ⚙️ الأسعار</div>
    ${mc.map(c=>`<div class="sm-claim"><b>⏳ ${esc(c.name)}</b> • ${iqd(c.amount)}<br><small>${PAY_M[c.method]||c.method} <b dir="ltr">${esc(c.txn)}</b></small><div class="sm-acts"><button class="pay" data-wc="${c.id}">✔ وصل الدفع — 30 يوماً</button></div></div>`).join('')}
    ${mon?act.map(m=>{ const u=svcUntil(k,m), over=Date.now()>u+payN(S.grace)*864e5; return `<div class="ms-hist"><span>${over?'🔒':u<Date.now()?'⏳':'✅'} ${esc(m.name)}<small> حتى ${fmtDate(u)}</small></span><button class="em-del" style="background:#DCFCE7;color:#166534" data-wm="${esc(m.id)}">✔ استلمت نقداً</button></div>`; }).join('')||'<div class="empty">لا أحد بعد</div>':''}
    ${rows.length||!mon?'<h4 style="margin:12px 0 6px">🧾 الدفتر الأسبوعي</h4>'+ledTable(rows,S.n,'خدمة','🔒 ','data-wl','لا توجد مستحقات بعد').replace(/data-ic=/g,'data-wc='):''}`;
  const bind=back=>{ const q=(s,f)=>$('cityBody').querySelectorAll(s).forEach(b=>b.onclick=()=>f(b)), cash=(kind,key,ref,ym,amount)=>DB.addAdminClaim({key,kind,ref,ym,amount,method:'cash',txn:'تسجيل يدوي',owner:'',name:nm(ref)});
    q('[data-wc]',b=>svcDo(b,async()=>{ await claimApprove(pc.find(c=>c.id===b.dataset.wc)); toast('✔ تأكّد التسديد'); back(); }));
    q('[data-wl]',b=>{ if(!svcArm(b)) return; const l=L.find(x=>x.id===b.dataset.wl), amt=lgDue(l); svcDo(b,async()=>{ await DB.xBatch([{c:S.led,id:l.id,t:'upd',d:{paid:+l.amount||0,paidAt:'$ts'}}]); await cash(S.fee,S.pre+l.uid+'_'+l.week,l.uid,l.week,amt); back(); }); });
    q('[data-wm]',b=>{ if(!svcArm(b)) return; const m=all.find(x=>x.id===b.dataset.wm); svcDo(b,async()=>{ await DB.xBatch([{c:S.col,id:m.id,t:'upd',d:{payUntil:{$at:Math.max(Date.now(),+m.payUntil||0)+30*864e5}}}]); await cash(S.mon,S.mpre+m.id,m.id,ymOf(new Date()),payN(S.price)); back(); }); }); };
  return {html,bind}; }
