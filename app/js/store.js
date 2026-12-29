/* ============ 💎 كنوز — متجر التطبيق الرسمي (المدير وحده يضيف المنتجات) ============
   يُحمَّل عند أول استخدام عبر needStore() في index.html، ويعتمد على svc.js. تعريفات فقط بلا تنفيذ عند التحميل.
   store/{id}: المنتج (للجميع) • storeImg/{id}: الصور حتى 5 • storeCost/{id}: سعر التكلفة — للمدير فقط (و o_{رقم الطلب}: تكلفة الطلب وقت قبوله)
   storeOrders/{id}: الطلب — يُنشأ مع خصم الكمية في نفس الدفعة، والقواعد تتحقق من السعر والمخزون وخصم بلس وأجرة التوصيل.
   storeReviews/{رقم الطلب}_{المنتج}: تقييم بعد التسليم • config/store: الضمان وبانر الرئيسية • config/pay: storeShip و plusStoreOff.
   دفعة الزبون عند الاستلام (cod): يجمعها المندوب، وpaid=true عندما يستلمها المدير منه. */
var ST_CATS={elec:'🎧 إلكترونيات',acc:'⌚ إكسسوارات',gift:'🎁 هدايا',home:'🏠 منزلية',beauty:'💄 عناية',kids:'🧸 أطفال',other:'✨ متنوع'};
var ST_BADGE={'new':'🆕 جديد',best:'🔥 الأكثر مبيعًا'}, ST_MAXN=6, ST_MAXQ=20;   /* حدود الطلب — نفسها في firestore.rules */
var ST_GUAR='استبدال مجاني خلال {X} أيام إذا وصلك المنتج بعيب أو مخالفاً للوصف. كل منتجات كنوز مفحوصة قبل الإرسال.';
var ST_P=[], ST_CFG={}, ST_CAT='all', ST_Q='', ST_LL=null, ST_PAY='cod', ST_O={id:null,un:null}, ST_UN=[], ST_TK=0, STA_TAB='orders', STA_M=0, STF=null;

/* ---------- أدوات ---------- */
const stLive=p=>+p.offerUntil>Date.now();   /* العرض المحدود ما زال سارياً */
const stPrice=p=>(+p.offerUntil>0&&!stLive(p)&&+p.old>0)?+p.old:+p.price;   /* بعد انتهاء العرض يعود السعر الأصلي */
const stOld=p=>+p.old>stPrice(p)?+p.old:0;
const stPct=()=>Math.min(90,payN('plusStoreOff'));
const stNum=v=>Math.round(+toLatinDigits(v).replace(/[^\d]/g,''))||0;
const stStars=p=>p.ratingCount?`★ ${(p.ratingSum/p.ratingCount).toFixed(1)} (${p.ratingCount})`:'';
const stCash=o=>o.pay==='cod'&&!o.paid;
const stOpen=o=>!!o&&['new','preparing','onway'].includes(o.status);
function stCart(){ try{ const a=JSON.parse(localStorage.getItem('daghara_kz_cart')||'[]'); return Array.isArray(a)?a.filter(x=>x&&x.id&&+x.qty>0):[]; }catch(e){ return []; } }
function stCartSave(a){ try{ localStorage.setItem('daghara_kz_cart',JSON.stringify(a)); }catch(e){} }
function stLines(){ return stCart().map(x=>({p:ST_P.find(p=>p.id===x.id),qty:+x.qty})).filter(x=>x.p&&x.p.on!==false&&+x.p.qty>0).map(x=>({...x,qty:Math.min(x.qty,+x.p.qty,ST_MAXQ)})); }
function stSum(L){ const sub=L.reduce((t,x)=>t+stPrice(x.p)*x.qty,0), off=isPlus()?Math.floor(sub*stPct()/100):0, ship=payN('storeShip'); return {sub,off,ship,total:sub-off+ship}; }
function stAdd(p,n){ const a=stCart(), x=a.find(y=>y.id===p.id), max=Math.min(+p.qty,ST_MAXQ);
  if(!x&&a.length>=ST_MAXN){ toast(`السلة تتسع لـ ${ST_MAXN} منتجات مختلفة — أرسل هذا الطلب ثم ابدأ آخر`); return false; }
  if((x?x.qty:0)+n>max){ toast('المتوفر: '+arN(max,'قطعة واحدة','قطعتان','قطع')); return false; }
  if(x) x.qty+=n; else a.push({id:p.id,qty:n}); stCartSave(a); fx('pop'); return true; }
function stGuar(){ const t=String(ST_CFG.guar||ST_GUAR).replace(/\{X\}/g,String(ST_CFG.days||7)); return `<div class="kz-g"><b>🛡️ ضمان كنوز</b>${esc(t)}</div>`; }
function stPage(t,sub,draw){ stCss(); if(ST_O.un){ ST_O.un(); ST_O={id:null,un:null}; } svcPage('💎',t,sub,draw||(()=>{})); $('cityIco').innerHTML='<img loading="lazy" decoding="async" class="kz-logo" src="img/kunooz.png" alt="كنوز">'; }
async function stLoad(){ if(!LIVE) stSeed(); const [a,c]=await Promise.all([DB.xList('store',isAdmin?[]:[['on','==',true]]), DB.getStoreCfg().catch(()=>null), loadPay(), PLUS===null?loadPlus():0]);
  ST_P=a.sort((x,y)=>(+y.qty>0)-(+x.qty>0)||y.createdAt-x.createdAt); ST_CFG=c||{}; }
function stSeed(){ const S=LocalDB._xs(); if(S.store) return; const n=Date.now(), m=(id,name,cat,price,old,qty,badge,h)=>({name,desc:'منتج تجريبي لعرض شكل المتجر.',cat,price,old,qty,badge,offerUntil:h?n+h*36e5:0,on:true,thumb:'',sold:0,ratingSum:0,ratingCount:0,lastOrder:'',lastRev:'',createdAt:n,updatedAt:n});
  S.store={kz1:m('kz1','سماعة بلوتوث','elec',25000,35000,8,'best',30),kz2:m('kz2','ساعة ذكية','elec',45000,0,3,'new',0),kz3:m('kz3','علبة هدايا','gift',15000,0,0,'',0)}; LocalDB._ss('daghara_x',S); }
function stCss(){ if($('kzCss')) return; const s=document.createElement('style'); s.id='kzCss'; s.textContent=`
.hero .big .kz-logo{width:100%;height:100%;border-radius:20px;display:block}
.kz-g{border:1.5px solid #E5B93C;background:linear-gradient(135deg,rgba(229,185,60,.16),rgba(229,185,60,.05));border-radius:14px;padding:10px 12px;margin:10px 0;font-size:13px;font-weight:700;line-height:1.7;color:var(--ink)}.kz-g b{display:block;font-size:14px}
.kz-q{width:100%;border:2px solid var(--ln);border-radius:14px;padding:11px 13px;font:700 14px Cairo,sans-serif;background:var(--sf);color:var(--ink);outline:none;margin-bottom:8px}
.kz-cats{display:flex;gap:6px;overflow-x:auto;padding-bottom:8px;scrollbar-width:none}.kz-cats button{flex:none;border:1px solid var(--ln);background:var(--sf);color:var(--ink);border-radius:999px;padding:7px 12px;font:800 12.5px Cairo,sans-serif}.kz-cats button.on{background:linear-gradient(180deg,#FFF3B0,#F2CD5C 35%,#E5B93C 60%,#B8892A);color:#14020F;border-color:#B8892A}
.kz-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.kz-p{position:relative;border:1px solid rgba(229,185,60,.5);background:var(--sf);border-radius:18px;overflow:hidden;cursor:pointer;display:flex;flex-direction:column;box-shadow:0 6px 16px rgba(var(--sh),.1)}
.kz-im{aspect-ratio:1;display:grid;place-items:center;font-size:52px;background:var(--sf3);overflow:hidden}.kz-im img{width:100%;height:100%;object-fit:cover;display:block}
.kz-p .t{padding:8px 10px 10px;display:flex;flex-direction:column;gap:3px;flex:1}.kz-p .t b{font-size:13.5px;line-height:1.5;color:var(--ink)}.kz-p .t small{color:var(--muted);font-weight:700;font-size:11.5px}
.kz-b{position:absolute;top:8px;right:8px;display:flex;flex-direction:column;gap:4px;align-items:flex-start}.kz-b span{background:var(--b1);color:#FFE38A;border:1px solid #E5B93C;border-radius:999px;padding:2px 8px;font-size:10.5px;font-weight:900}.kz-b .lim{background:#B91C1C;color:#fff;border-color:#FCA5A5}
.kz-pr{font-weight:900;font-size:15px;color:var(--tx1)}.kz-pr s{color:var(--muted);font-size:12px;font-weight:700;margin-inline-start:6px}
.kz-p.off .kz-im{filter:grayscale(1);opacity:.55}.kz-add{margin-top:auto;border:1px solid #B8892A;border-radius:12px;padding:8px;font:900 12.5px Cairo,sans-serif;background:linear-gradient(180deg,#FFF3B0,#F2CD5C 35%,#E5B93C 60%,#B8892A);color:#14020F}.kz-add:disabled{background:var(--sf3);color:var(--muted);border-color:var(--ln)}
.kz-bar{position:sticky;bottom:0;margin:12px 0 0;border:1px solid #B8892A;border-radius:16px;padding:13px 16px;width:100%;display:flex;justify-content:space-between;font:900 14px Cairo,sans-serif;background:linear-gradient(180deg,#FFF3B0,#F2CD5C 35%,#E5B93C 60%,#B8892A);color:#14020F;box-shadow:0 8px 20px rgba(var(--sh),.3);z-index:3}
.kz-gal{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;border-radius:18px;border:1px solid rgba(229,185,60,.5);background:var(--sf3);scrollbar-width:none}.kz-gal>*{flex:0 0 100%;aspect-ratio:1;scroll-snap-align:center;object-fit:contain;display:grid;place-items:center;font-size:90px;min-width:0}
.kz-lim{background:#FEF2F2;color:#B91C1C;border:1px solid #FCA5A5;border-radius:12px;padding:8px 12px;font-weight:900;font-size:13px;display:flex;justify-content:space-between;margin:8px 0}
.kz-n{display:flex;align-items:center;gap:8px}.kz-n button{border:0;width:36px;height:36px;border-radius:11px;background:var(--sf4);color:var(--tx1);font-size:18px;font-weight:900}.kz-n b{min-width:22px;text-align:center}
.kz-l{display:flex;align-items:center;gap:10px;border:1px solid var(--ln);background:var(--sf);border-radius:14px;padding:8px;margin-bottom:7px}.kz-l>.kz-im{width:54px;flex:none;border-radius:11px;font-size:26px}.kz-l .x{flex:1;min-width:0}.kz-l .x b{display:block;font-size:13.5px}.kz-l small{color:var(--muted);font-weight:700;font-size:12px}
.kz-ph{display:flex;gap:8px;flex-wrap:wrap;margin:6px 0}.kz-ph>div{position:relative;width:74px;height:74px}.kz-ph img{width:100%;height:100%;object-fit:cover;border-radius:12px;border:1px solid var(--ln)}.kz-ph button{position:absolute;top:-6px;left:-6px;border:0;border-radius:50%;width:24px;height:24px;background:#B91C1C;color:#fff;font-size:12px}
.kz-cam{display:grid;grid-template-columns:1fr 1fr;gap:8px}.kz-cam label{margin:0!important;text-align:center;border:2px dashed #E5B93C;border-radius:14px;padding:13px;font-weight:900;font-size:14px!important;cursor:pointer}.kz-cam input{display:none!important}
#stBody .od-steps{display:flex;gap:4px;margin-bottom:8px}#stBody .od-steps>div{flex:1;text-align:center;font-size:11px;font-weight:800;color:var(--muted);background:var(--sf2);border-radius:10px;padding:5px 2px}#stBody .od-steps i{display:block;font-style:normal;font-size:18px}#stBody .od-steps .on{background:#DCFCE7;color:#166534}#stBody .od-steps .cur{outline:2px solid #22C55E}
#stBody .kz-row,.kz-adm .kz-row{display:flex;gap:6px;flex-wrap:wrap}.kz-low{color:#B91C1C!important}`; document.head.appendChild(s); }
const stPic=(src,e)=>src&&/^data:image\//.test(src)?`<img src="${esc(src)}" alt="" loading="lazy" decoding="async">`:(e||'💎');
const stIco=p=>(ST_CATS[p.cat]||'💎').split(' ')[0];
const stPriceHtml=p=>`<span class="kz-pr">${iqd(stPrice(p))}${stOld(p)?`<s>${iqd(stOld(p))}</s>`:''}</span>`;
function stBadges(p){ const o=stOld(p), B=[ST_BADGE[p.badge]?`<span>${ST_BADGE[p.badge]}</span>`:'', stLive(p)?'<span class="lim">⏳ عرض محدود</span>':'', o?`<span>-${Math.round((1-stPrice(p)/o)*100)}%</span>`:''].join(''); return B?`<div class="kz-b">${B}</div>`:''; }

/* ---------- المتجر ---------- */
async function openStore(){
  stPage('كنوز','المتجر الرسمي — أصلي ومضمون لباب بيتك');
  try{ await stLoad(); }catch(e){ console.error(e); if(svcOn('كنوز')) $('cityBody').innerHTML='<div class="empty">تعذّر التحميل — تحقق من الإنترنت</div>'; return; }
  if(svcOn('كنوز')) drawStore();
}
function drawStore(){
  const used=Object.keys(ST_CATS).filter(k=>ST_P.some(p=>p.cat===k)), mine=ST_MINE.filter(stOpen).length;
  $('cityBody').innerHTML=`${isAdmin?`<button class="primary" type="button" id="kzAdm" style="margin:0 0 10px">⚙️ إدارة كنوز${ST_NEW.length?` — ${arN(ST_NEW.length,'طلب جديد','طلبان جديدان','طلبات جديدة')} 🔔`:''}</button>`:''}
    <input class="kz-q" id="kzQ" placeholder="🔎 ابحث في كنوز…" value="${esc(ST_Q)}">
    <div class="kz-cats">${[['all','💎 الكل'],...used.map(k=>[k,ST_CATS[k]])].map(([k,v])=>`<button type="button" data-kc="${k}" class="${k===ST_CAT?'on':''}">${v}</button>`).join('')}</div>
    ${isPlus()&&stPct()?`<div class="plus-box">⭐ خصم سوق بلس ${stPct()}% على كل منتجات كنوز — يُحسب في السلة</div>`:''}
    <div id="kzList"></div>${stGuar()}
    ${ST_MINE.length?`<button class="ghost" type="button" id="kzMine" style="margin:0">📦 طلباتي من كنوز${mine?` (${mine})`:''}</button>`:''}<div id="kzBar"></div>`;
  const list=()=>{ const q=norm(ST_Q), a=ST_P.filter(p=>p.on!==false&&(ST_CAT==='all'||p.cat===ST_CAT)&&(!q||norm(p.name+' '+p.desc).includes(q)));
    $('kzList').innerHTML=a.length?`<div class="kz-grid">${a.map(p=>`<div class="kz-p ${+p.qty>0?'':'off'}" data-kp="${esc(p.id)}"><div class="kz-im">${stPic(p.thumb,stIco(p))}</div>${stBadges(p)}<div class="t"><b>${esc(p.name)}</b>${stStars(p)?`<small style="color:#B45309">${stStars(p)}</small>`:''}${stPriceHtml(p)}
      ${stLive(p)?`<small>⏳ <span data-cd="${+p.offerUntil}">--:--:--</span></small>`:''}${+p.qty>0&&+p.qty<=3?`<small class="kz-low">بقي ${arN(+p.qty,'قطعة واحدة','قطعتان','قطع')} فقط</small>`:''}
      <button class="kz-add" type="button" data-ka="${esc(p.id)}" ${+p.qty>0?'':'disabled'}>${+p.qty>0?'＋ أضف للسلة':'نفدت الكمية'}</button></div></div>`).join('')}</div>`:`<div class="empty">${ST_P.length?'لا نتائج — جرّب تصنيفاً آخر':'💎 قريباً… أول كنوزنا في الطريق'}</div>`; };
  const bar=()=>{ const L=stLines(), n=L.reduce((t,x)=>t+x.qty,0); $('kzBar').innerHTML=n?`<button class="kz-bar" type="button" id="kzGo"><span>🛒 سلة كنوز (${n})</span><span>${iqd(stSum(L).sub)} ←</span></button>`:''; if(n) $('kzGo').onclick=openStoreCart; };
  list(); bar();
  $('kzQ').oninput=()=>{ ST_Q=$('kzQ').value; list(); };
  $('cityBody').querySelectorAll('[data-kc]').forEach(b=>b.onclick=()=>{ ST_CAT=b.dataset.kc; $('cityBody').querySelectorAll('[data-kc]').forEach(x=>x.classList.toggle('on',x===b)); list(); });
  $('kzList').onclick=e=>{ const a=e.target.closest('[data-ka]'), c=e.target.closest('[data-kp]'); if(a){ const p=ST_P.find(x=>x.id===a.dataset.ka); if(p&&stAdd(p,1)){ toast('أُضيف للسلة ✔'); bar(); } } else if(c) openStoreProduct(c.dataset.kp); };
  if($('kzAdm')) $('kzAdm').onclick=()=>openStoreAdmin(); if($('kzMine')) $('kzMine').onclick=()=>openOrders('cust');
}
async function openStoreProduct(id){
  stPage('كنوز — المنتج','تفاصيل وضمان وتقييمات'); const T='كنوز — المنتج';
  try{ if(!ST_P.length) await stLoad(); }catch(e){ console.error(e); } if(!svcOn(T)) return;
  const p=ST_P.find(x=>x.id===id); if(!p){ $('cityBody').innerHTML='<div class="empty">المنتج غير متوفر الآن</div><button class="ghost" type="button" id="kzBack">‹ رجوع للمتجر</button>'; $('kzBack').onclick=openStore; return; }
  let n=1; const max=Math.min(+p.qty,ST_MAXQ), pl=isPlus()&&stPct()?Math.floor(stPrice(p)*stPct()/100):0;
  $('cityBody').innerHTML=`<div class="kz-gal" id="kzGal"><div>${stPic(p.thumb,stIco(p))}</div></div><small id="kzGn" style="display:block;text-align:center;color:var(--muted);font-weight:800"></small>
    <h3 style="margin:8px 0 2px;color:var(--ink)">${esc(p.name)}</h3><small style="font-weight:800;color:var(--muted)">${ST_CATS[p.cat]||''}${ST_BADGE[p.badge]?' • '+ST_BADGE[p.badge]:''}${+p.sold>0?' • بيع منه '+(+p.sold):''}${stStars(p)?' • '+stStars(p):''}</small>
    <div style="margin:6px 0;font-size:20px">${stPriceHtml(p).replace('class="kz-pr"','class="kz-pr" style="font-size:20px"')}</div>
    ${pl?`<div class="plus-box">⭐ سعرك مع سوق بلس: ${iqd(stPrice(p)-pl)}</div>`:!isPlus()&&plusSale()&&stPct()?`<small style="font-weight:800;color:var(--muted)">⭐ مشتركو سوق بلس يوفّرون ${stPct()}%</small>`:''}
    ${stLive(p)?`<div class="kz-lim"><span>⏳ ينتهي العرض بعد</span><span data-cd="${+p.offerUntil}" dir="ltr">--:--:--</span></div>`:''}
    <p style="white-space:pre-line;font-size:14px;line-height:1.9;margin:6px 0">${esc(p.desc||'')}</p>
    ${max>0?`<div class="kz-l"><div class="x"><b>الكمية</b><small class="${max<=3?'kz-low':''}">المتوفر: ${+p.qty}</small></div><div class="kz-n"><button type="button" data-n="-1">−</button><b id="kzN">1</b><button type="button" data-n="1">＋</button></div></div><button class="primary" type="button" id="kzAdd">🛒 أضف للسلة</button>`:'<div class="cr-lock">نفدت الكمية — تابعنا، سنوفّره قريباً</div>'}
    ${stGuar()}<div class="two"><button class="ghost" type="button" id="kzShare" style="margin:0">🔗 مشاركة</button><button class="ghost" type="button" id="kzBack" style="margin:0">‹ رجوع للمتجر</button></div>
    <h4 style="margin:14px 0 6px">⭐ تقييمات المشترين</h4><div id="kzRev"><div class="empty">…</div></div>`;
  $('cityBody').querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>{ n=Math.max(1,Math.min(max,n+ +b.dataset.n)); $('kzN').textContent=n; });
  if($('kzAdd')) $('kzAdd').onclick=()=>{ if(stAdd(p,n)){ toast('أُضيف للسلة ✔'); openStoreCart(); } };
  $('kzBack').onclick=openStore; $('kzShare').onclick=()=>shareTxt(`💎 ${p.name} — ${iqd(stPrice(p))}\nمن متجر «كنوز» داخل تطبيق ${APP.name}${APP.downloadUrl?'\n'+APP.downloadUrl:''}`);
  DB.xGet('storeImg',id).then(d=>{ const a=((d&&d.imgs)||[]).filter(x=>/^data:image\//.test(x)); if(!a.length||!svcOn(T)||!$('kzGal')) return; $('kzGal').innerHTML=a.map(x=>`<img loading="lazy" decoding="async" src="${esc(x)}" alt="">`).join('');
    if(a.length>1){ const g=$('kzGal'), t=()=>{ $('kzGn').textContent=`${Math.min(a.length,Math.round(Math.abs(g.scrollLeft)/g.clientWidth)+1)} / ${a.length}`; }; g.onscroll=t; t(); } });
  let R=[]; try{ R=await DB.xList('storeReviews',[['pid','==',id]]); }catch(e){ console.error(e); } if(!svcOn(T)||!$('kzRev')) return;
  $('kzRev').innerHTML=R.sort((a,b)=>b.createdAt-a.createdAt).slice(0,40).map(r=>`<div class="rv"><div class="h">${esc(r.name||'مشترٍ')}<span>${starsTxt(r.stars)}</span></div>${esc(r.text||'')}${isAdmin?`<div><button type="button" data-rx="${esc(r.id)}">حذف</button></div>`:''}</div>`).join('')||'<div class="empty">لا توجد تقييمات بعد — يُقيَّم المنتج بعد استلامه فقط</div>';
  $('kzRev').querySelectorAll('[data-rx]').forEach(b=>b.onclick=()=>{ if(!svcArm(b)) return; const r=R.find(x=>x.id===b.dataset.rx); svcDo(b,async()=>{ await DB.xBatch([{c:'storeReviews',id:r.id,t:'del'},{c:'store',id,t:'upd',d:{ratingSum:{$inc:-r.stars},ratingCount:{$inc:-1}}}]); ST_P=[]; openStoreProduct(id); }); });
}

/* ---------- السلة والطلب ---------- */
async function openStoreCart(){
  stPage('سلة كنوز','راجع طلبك ثم أكّده'); const T='سلة كنوز';
  try{ await stLoad(); }catch(e){ console.error(e); } if(!svcOn(T)) return;
  if(!ST_LL&&DEL_LL) ST_LL=[...DEL_LL]; stCartSave(stLines().map(x=>({id:x.p.id,qty:x.qty})));   /* ما نفد أو حُذف يخرج من السلة */
  $('cityBody').innerHTML=`<div id="kcL"></div><div class="form" style="padding:0" id="kcF"><div class="two"><div><label>اسمك *</label><input id="kcName" maxlength="40" value="${esc(PROFILE.name||'')}"></div><div><label>رقم هاتفك *</label><input id="kcPhone" maxlength="20" dir="ltr" inputmode="tel" placeholder="07..." value="${esc(PROFILE.phone||'')}"></div></div>
     <label>🏠 العنوان *</label><input id="kcAddr" maxlength="120" placeholder="الحي وأقرب نقطة دالة" value="${esc(PROFILE.addr||'')}"><button type="button" class="pick" id="kcPick"></button>
     <label>📝 ملاحظات</label><input id="kcNote" maxlength="200" placeholder="اختياري">
     <label>💳 طريقة الدفع</label><div class="cl-f" id="kcPay"><button type="button" data-pm="cod">💵 عند الاستلام</button><button type="button" data-pm="epay">📲 زين كاش / كي</button></div><small id="kcPayT" style="display:block;color:var(--muted);font-weight:700;margin:4px 2px"></small>
     <div id="kcT"></div><div class="err" id="kcE"></div><button class="primary" type="button" id="kcS">✔ تأكيد الطلب</button></div>${stGuar()}<button class="ghost" type="button" id="kzBack" style="margin:0">‹ متابعة التسوّق</button>`;
  const draw=()=>{ const L=stLines(), s=stSum(L); $('kcF').style.display=L.length?'':'none';
    $('kcL').innerHTML=L.length?L.map(x=>`<div class="kz-l"><div class="kz-im">${stPic(x.p.thumb,stIco(x.p))}</div><div class="x"><b>${esc(x.p.name)}</b><small>${iqd(stPrice(x.p))} × ${x.qty} = ${iqd(stPrice(x.p)*x.qty)}</small></div><div class="kz-n"><button type="button" data-q="-1" data-id="${esc(x.p.id)}">${x.qty>1?'−':'🗑'}</button><b>${x.qty}</b><button type="button" data-q="1" data-id="${esc(x.p.id)}">＋</button></div></div>`).join(''):'<div class="empty">🛒 سلة كنوز فارغة</div>';
    $('kcT').innerHTML=`<div class="fee-box"><div><span>🛍️ المنتجات</span><span>${iqd(s.sub)}</span></div>${s.off?`<div><span>⭐ خصم سوق بلس ${stPct()}%</span><span>− ${iqd(s.off)}</span></div>`:''}<div><span>🛵 التوصيل</span><span>${s.ship?iqd(s.ship):'مجاني'}</span></div><div class="tt"><span>الإجمالي</span><span>${iqd(s.total)}</span></div></div>`;
    $('kcPick').className='pick'+(ST_LL?' ok':''); $('kcPick').textContent=ST_LL?'✔ موقع البيت محدد (اضغط للتعديل)':'📍 حدّد موقع البيت على الخريطة (يسهّل التوصيل)';
    $('kcPay').querySelectorAll('[data-pm]').forEach(b=>b.classList.toggle('on',b.dataset.pm===ST_PAY)); $('kcPayT').textContent=ST_PAY==='cod'?'تدفع للمندوب نقداً عند استلام المنتج.':'بعد تأكيد الطلب تظهر لك أرقام التحويل، ثم تكتب رقم العملية وتؤكدها الإدارة.';
    $('kcL').querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>{ const d=+b.dataset.q, p=ST_P.find(x=>x.id===b.dataset.id); if(d>0) stAdd(p,1); else { const a=stCart(), x=a.find(y=>y.id===p.id); x.qty--; stCartSave(a.filter(y=>y.qty>0)); } draw(); }); };
  draw(); $('kzBack').onclick=openStore;
  $('kcPay').querySelectorAll('[data-pm]').forEach(b=>b.onclick=()=>{ ST_PAY=b.dataset.pm; draw(); });
  $('kcPick').onclick=()=>svcPick(ST_LL,'بيتك',ll=>{ ST_LL=ll; if($('kcPick')) draw(); });
  $('kcS').onclick=async()=>{ const E=t=>{ $('kcE').textContent=t; fx('error'); }, v=(i,n)=>$(i).value.trim().slice(0,n), L=stLines(), s=stSum(L), name=v('kcName',40), phone=toLatinDigits($('kcPhone').value).replace(/[^\d+]/g,'').slice(0,20), addr=v('kcAddr',120);
    if(!L.length) return E('السلة فارغة'); if(name.length<2) return E('اكتب اسمك'); if(!/\d{8,}/.test(phone)) return E('اكتب رقم هاتف صحيح'); if(addr.length<3) return E('اكتب العنوان');
    const b=$('kcS'), id=xId(20); b.disabled=true; $('kcE').textContent='جاري إرسال الطلب…';
    try{ const uid=await DB.myDonorId();
      await DB.xBatch([{c:'storeOrders',id,t:'set',d:{custUid:uid,name,phone,addr,note:v('kcNote',200),lat:ST_LL?ST_LL[0]:0,lng:ST_LL?ST_LL[1]:0,items:L.map(x=>({id:x.p.id,name:x.p.name,qty:x.qty,price:stPrice(x.p)})),q:Object.fromEntries(L.map(x=>[x.p.id,x.qty])),
          subtotal:s.sub,off:s.off,ship:s.ship,total:s.total,pay:ST_PAY,paid:false,...(isPlus()?{plus:true}:{}),status:'new',courierId:'',cLat:0,cLng:0,createdAt:'$ts',updatedAt:'$ts'}},
        ...L.map(x=>({c:'store',id:x.p.id,t:'upd',d:{qty:{$inc:-x.qty},sold:{$inc:x.qty},lastOrder:id}}))]);
      if(!PROFILE.phone||!PROFILE.name||!PROFILE.addr){ PROFILE.name=PROFILE.name||name; PROFILE.phone=PROFILE.phone||phone; PROFILE.addr=PROFILE.addr||addr; try{ localStorage.setItem('daghara_profile',JSON.stringify(PROFILE)); }catch(e){} drawProfile(); }
      stCartSave([]); svcFlag('store',true); pushPing('storder',id); startOrderWatch(); celebrate('order'); toast(ST_PAY==='cod'?'💎 وصل طلبك لكنوز — سنؤكده قريباً':'💎 وصل طلبك — أكمل الدفع من الصفحة التالية'); openStoreOrder(id,'cust'); }
    catch(e){ console.error(e); if(!$('kcE')) return; b.disabled=false; if(xDenied(e)){ try{ await Promise.all([stLoad(),loadPlus()]); }catch(x){} if($('kcE')){ draw(); E('تغيّر السعر أو الكمية المتوفرة — راجع السلة ثم أكّد من جديد'); } } else E('تعذّر الإرسال — تحقق من الإنترنت'); } };
}

/* ---------- متابعة الطلب: الزبون (cust) والمندوب (cr) ---------- */
function openStoreOrder(id,role){
  hide('ovOrders'); const T='طلب كنوز #'+oNum(id); stPage(T,role==='cr'?'سلّم الطلب واستلم المبلغ إن وُجد':'تابع طلبك خطوة بخطوة',()=>drawStoreOrder());
  ST_O={id,role,t:T,o:undefined,cl:null,un:null}; $('cityBody').innerHTML='<div id="stMap" class="mmap" style="display:none"></div><div id="stBody"><div class="empty">جاري التحميل…</div></div>';
  ST_O.un=DB.xListen('storeOrders',id,o=>{ if(ST_O.id!==id) return; if(!svcOn(T)&&ST_O.o!==undefined&&!$('pickctl').classList.contains('show')){ if(ST_O.un) ST_O.un(); ST_O.un=null; return; } ST_O.o=o; drawStoreOrder(); });
  if(!COURIERS.length) DB.getCouriers().then(a=>{ COURIERS=a; drawStoreOrder(); }).catch(()=>{});
  if(role==='cust') DB.getAllMyClaims().then(a=>{ if(ST_O.id===id){ ST_O.cl=a; drawStoreOrder(); } }).catch(()=>{ if(ST_O.id===id) ST_O.cl=[]; });
}
function drawStoreOrder(){
  const S=ST_O, o=S.o; if(!S.id||!svcOn(S.t)||!$('stBody')||o===undefined) return; if(!o){ $('stBody').innerHTML='<div class="empty">الطلب غير متوفر</div>'; return; }
  const ae=document.activeElement; if(ae&&$('stBody').contains(ae)&&/INPUT|TEXTAREA|SELECT/.test(ae.tagName)) return;   /* لا نمسح ما يكتبه المستخدم */
  const flow=['new','preparing','onway','delivered'], ci=flow.indexOf(o.status), ic=['🆕','📦','🛵','✅'], lb=['استلمنا طلبك','التجهيز','في الطريق','وصل'], cr=COURIERS.find(c=>c.id===o.courierId), home=o.lat?[o.lat,o.lng]:null, live=o.status==='onway'?crLL(o):null, B=[];
  const pend=claimPend(S.cl,'st_'+o.id), needPay=S.role==='cust'&&o.pay==='epay'&&!o.paid&&stOpen(o);
  if(S.role==='cust'){ if(cr&&cr.phone&&stOpen(o)) B.push(svcContact(cr.phone,'بخصوص طلبي من كنوز #'+oNum(o.id))); if(o.status==='new'&&!o.paid) B.push('<button class="bad" type="button" data-so="cancel" style="grid-column:1/-1">✕ إلغاء الطلب</button>'); }
  else { if(home&&stOpen(o)) B.push(`<a class="nav" target="_blank" rel="noopener" href="${navToLL(home)}">🧭 الطريق إلى الزبون</a>`,wdBtn(home,o.name||'الزبون','🧭 وصّلني للزبون')); if(o.status==='preparing') B.push('<button class="pri" type="button" data-so="onway">🛵 استلمت الطلب وانطلقت</button>');
    if(o.status==='onway') B.push(`<button class="pri" type="button" data-so="delivered">✅ تم التسليم</button><button type="button" data-so="share">${CR_WATCH&&CR_OID===o.id?'📡 موقعك يُشارَك مع الزبون':'📡 شارك موقعي'}</button>`); if(stOpen(o)) B.push(svcContact(o.phone,'مرحباً، معك مندوب كنوز بخصوص طلبك #'+oNum(o.id))); }
  $('stBody').innerHTML=`<div class="od-steps">${o.status==='cancelled'?'<div class="on" style="flex:1"><i>✕</i>الطلب ملغى</div>':flow.map((k,i)=>`<div class="${i<=ci?'on':''} ${i===ci&&ci<3?'cur':''}"><i>${ic[i]}</i>${lb[i]}</div>`).join('')}</div>
    ${live&&home?`<div class="od-eta">🛵 المندوب على بُعد ${(km(live,home)*1.3).toFixed(1)} كم</div>`:''}
    ${S.role==='cr'?`<div class="${stCash(o)?'multi-hint':'plus-box'}" style="font-size:15px">${stCash(o)?`💵 استلم من الزبون: <b>${iqd(o.total)}</b><br><small>أجرتك ${iqd(o.ship)} • للإدارة ${iqd(o.total-o.ship)}</small>`:o.paid?'✅ مدفوع إلكترونياً — لا تستلم مبلغاً':'⏳ الدفع الإلكتروني بانتظار تأكيد الإدارة — اتصل بها قبل التسليم'}</div>`:''}
    ${needPay?(pend?'<div class="multi-hint">⏳ أرسلت رقم العملية — بانتظار تأكيد الإدارة.</div>':S.cl?payBox({id:'stPay',amount:o.total,label:'💳 ادفع طلب كنوز'}):''):S.role==='cust'&&o.pay==='epay'&&o.paid?`<div class="plus-box">✅ ${o.status==='cancelled'?'دفعتك مؤكدة — تواصل معك الإدارة لإرجاعها':'وصل دفعك وتأكّد'}</div>`:''}
    ${o.items.map(x=>`<div class="mp-row"><i>${+x.qty}</i><div style="flex:1"><b>${esc(x.name)}</b><small>${iqd(x.price)} × ${+x.qty}</small></div></div>`).join('')}
    <div class="mp-row home"><i>🏠</i><div style="flex:1"><b>${S.role==='cr'?esc(o.name):'التسليم'}</b><small>${esc(o.addr)}${o.note?'<br>📝 '+esc(o.note):''}</small></div></div>
    <div class="fee-box"><div><span>🛍️ المنتجات</span><span>${iqd(o.subtotal)}</span></div>${o.off?`<div><span>⭐ خصم بلس</span><span>− ${iqd(o.off)}</span></div>`:''}<div><span>🛵 التوصيل</span><span>${o.ship?iqd(o.ship):'مجاني'}</span></div><div class="tt"><span>الإجمالي (${o.pay==='cod'?'عند الاستلام':'إلكتروني'})</span><span>${iqd(o.total)}</span></div></div>
    <div class="o-acts">${B.join('')}</div>
    ${S.role==='cust'&&o.status==='delivered'?'<h4 style="margin:12px 0 4px">⭐ قيّم مشترياتك</h4>'+o.items.map(x=>stRateBox(o,x)).join(''):''}${S.role==='cust'?stGuar():''}`;
  svcMap('stMap',stOpen(o)?[{ll:home,e:'🏠'},{ll:live,e:'🛵'}]:[]);
  const pb=$('stPay'); if(pb){ const c=pb.querySelector('.pbM option[value=cash]'); if(c) c.remove(); bindCopy(pb); pb.querySelector('.pbS').onclick=async()=>{ if(await sendClaim({key:'st_'+o.id,kind:'store',ref:o.id,amount:o.total,owner:o.phone,name:'كنوز #'+oNum(o.id)+' — '+o.name},pb)){ S.cl=[...(S.cl||[]),{key:'st_'+o.id,status:'pending'}]; if(document.activeElement) document.activeElement.blur(); drawStoreOrder(); } }; }
  bindStoreRate(o);
  $('stBody').querySelectorAll('[data-so]').forEach(b=>b.onclick=()=>{ const a=b.dataset.so; if(a==='share'){ startSharing({...o,_col:'storeOrders'}); return; } if(a==='cancel'&&!svcArm(b,'تأكيد الإلغاء؟')) return;
    svcDo(b,async()=>{ if(a==='cancel'){ await stCancel(o); toast('أُلغي الطلب'); } else { await DB.xBatch([{c:'storeOrders',id:o.id,t:'upd',d:{status:a,updatedAt:'$ts'}}]); if(a==='onway'){ startSharing({...o,status:'onway',_col:'storeOrders'}); toast('🛵 في الطريق إلى الزبون'); } else { if(CR_OID===o.id) stopSharing(); celebrate('order'); toast('✅ تم التسليم'); } }
      pushPing('storder',o.id); },a==='cancel'?'بدأ تجهيز طلبك — تواصل مع الإدارة للإلغاء':''); });
}
/* الإلغاء يعيد الكمية للمخزون في نفس الدفعة (للمنتجات الموجودة) */
async function stCancel(o){ const ok=(await Promise.all(o.items.map(x=>DB.xGet('store',x.id).then(p=>p?x:null)))).filter(Boolean);
  await DB.xBatch([{c:'storeOrders',id:o.id,t:'upd',d:{status:'cancelled',updatedAt:'$ts'}},...ok.map(x=>({c:'store',id:x.id,t:'upd',d:{qty:{$inc:+x.qty},sold:{$inc:-x.qty},lastOrder:o.id}}))]); }
function stRateBox(o,x){ const id=o.id+'_'+x.id; return ratedSet().includes(id)?`<div class="empty" style="padding:4px">✔ قيّمت «${esc(x.name)}» — شكراً لك</div>`
  :`<div class="rv-form" data-sr="${esc(x.id)}"><div style="font-weight:800;text-align:center">${esc(x.name)}</div><div class="star-pick">${[1,2,3,4,5].map(n=>`<span data-n="${n}">⭐</span>`).join('')}</div><textarea rows="2" maxlength="200" placeholder="رأيك بالمنتج (اختياري)"></textarea><button type="button">إرسال التقييم</button></div>`; }
function bindStoreRate(o){ $('stBody').querySelectorAll('[data-sr]').forEach(x=>{ let st=0; const pid=x.dataset.sr, id=o.id+'_'+pid, sp=[...x.querySelectorAll('.star-pick span')]; sp.forEach(s=>s.onclick=()=>{ st=+s.dataset.n; sp.forEach(y=>y.classList.toggle('on',+y.dataset.n<=st)); });
  const b=x.querySelector('button'); b.onclick=()=>{ if(!st){ toast('اختر عدد النجوم'); return; } svcDo(b,async()=>{ const uid=await DB.myDonorId();
    try{ await DB.xBatch([{c:'storeReviews',id,t:'set',d:{pid,oid:o.id,uid,stars:st,text:x.querySelector('textarea').value.trim().slice(0,200),name:(PROFILE.show!==false?PROFILE.name||'':'').slice(0,40),createdAt:'$ts'}},{c:'store',id:pid,t:'upd',d:{ratingSum:{$inc:st},ratingCount:{$inc:1},lastRev:id}}]); celebrate(); toast('شكراً لتقييمك ⭐'); }
    catch(e){ if(!xDenied(e)) throw e; toast('سبق أن قيّمت هذا المنتج'); }
    markRated(id); x.outerHTML=`<div class="empty" style="padding:4px">✔ شكراً لتقييمك</div>`; }); }; }); }

/* ---------- المتابعة الحيّة (تُستدعى من startOrderWatch): الزبون، المندوب، المدير ---------- */
function storeWatch(){ const tk=++ST_TK; ST_UN.forEach(f=>{ try{ f(); }catch(e){} }); ST_UN=[]; ST_MINE=[]; ST_CR={}; ST_NEW=[];
  const on=(w,cb)=>ST_UN.push(DB.xListen('storeOrders',w,a=>{ if(tk!==ST_TK||!a) return; cb(a); try{ crAutoShare(); }catch(e){} ordersChanged(); if(svcOn('كنوز')&&isAdmin&&$('kzAdm')) $('kzAdm').textContent='⚙️ إدارة كنوز'+(ST_NEW.length?` (${ST_NEW.length}) 🔔`:''); }));
  if(isAdmin) on([['status','==','new']],a=>{ ST_NEW=a; a.forEach(o=>svcBell('sn',o.id,'💎 طلب كنوز جديد — '+iqd(o.total),o.createdAt)); });
  MYCOURIER.forEach(cid=>on([['courierId','==',cid]],a=>{ ST_CR[cid]=a; a.filter(o=>o.status==='preparing').forEach(o=>svcBell('sc',o.id,'💎 توصيلة من كنوز — '+o.name,o.updatedAt)); }));
  if(svcFlag('store')) DB.myDonorId().then(uid=>{ if(tk===ST_TK) on([['custUid','==',uid]],a=>{ a.forEach(o=>{ const w=ST_MINE.find(x=>x.id===o.id); if(w&&w.status!==o.status){ fx(o.status==='delivered'?'cheer':'notify'); toast('💎 طلبك من كنوز: '+SST[o.status]); } else if(w&&!w.paid&&o.paid&&o.pay==='epay'){ fx('notify'); toast('✅ تأكّد دفع طلبك من كنوز'); } if(o.status==='delivered') addPts('k'+o.id,PTS_ORDER,'طلب من كنوز'); }); ST_MINE=a; }); }).catch(e=>console.error('storeWatch',e));
}
/* المدير: تأكيد دفعة إلكترونية (من قائمة الانتظار) */
async function storeClaim(c){ const o=await DB.xGet('storeOrders',c.ref); if(!o) throw new Error('no store order'); if(!o.paid) await DB.xBatch([{c:'storeOrders',id:o.id,t:'upd',d:{paid:true,updatedAt:'$ts'}}]); pushPing('storder',o.id); }

/* ===================== ⚙️ لوحة المدير ===================== */
async function openStoreAdmin(tab){
  if(!isAdmin) return; const T='إدارة كنوز'; STA_TAB=tab||STA_TAB; stPage(T,'المنتجات والمخزون والطلبات والأرباح'); let O=[], C=[];
  const m0=k=>{ const d=new Date(); return new Date(d.getFullYear(),d.getMonth()+k,1).getTime(); };
  try{ [,O,C]=await Promise.all([stLoad(), DB.xList('storeOrders',[['createdAt','>=',{$at:Math.min(Date.now()-60*864e5,m0(-1))}]]), DB.xList('storeCost'), DB.getCouriers().then(a=>{ COURIERS=a; }).catch(()=>{})]); }
  catch(e){ console.error(e); if(svcOn(T)) $('cityBody').innerHTML='<div class="empty">تعذّر التحميل — تحقق من الإنترنت ومن نشر firestore.rules</div>'; return; }
  if(!svcOn(T)) return;
  const cost=Object.fromEntries(C.map(x=>[x.id,+x.c||0])), orderCost=o=>cost['o_'+o.id]!==undefined?cost['o_'+o.id]:o.items.reduce((t,x)=>t+(cost[x.id]||0)*x.qty,0), crN=id=>(COURIERS.find(c=>c.id===id)||{}).name||'مندوب';
  const open=O.filter(stOpen).sort((a,b)=>(a.status!=='new')-(b.status!=='new')||a.createdAt-b.createdAt), owe=O.filter(o=>o.status==='delivered'&&stCash(o)), low=ST_P.filter(p=>p.on!==false&&+p.qty<=3).length;
  const again=()=>{ if(svcOn(T)) openStoreAdmin(); };
  const card=o=>`<div class="sm-claim kz-adm"><b>${SST[o.status]} #${oNum(o.id)}</b> • ${iqd(o.total)} ${o.pay==='cod'?'💵 عند الاستلام':o.paid?'✅ مدفوع':'⏳ لم يُدفع بعد'}${o.plus?' ⭐':''}<br><small>${o.items.map(x=>`${+x.qty} × ${esc(x.name)}`).join('، ')}<br>👤 ${esc(o.name)} <a href="tel:${svcTel(o.phone)}" dir="ltr">${esc(o.phone)}</a><br>🏠 ${esc(o.addr)}${o.lat?` <a target="_blank" rel="noopener" href="${navToLL([o.lat,o.lng])}">📍 الخريطة</a>`:''}${o.note?'<br>📝 '+esc(o.note):''} • ${timeAgo(o.createdAt)}${o.courierId?'<br>🛵 '+esc(crN(o.courierId)):''}</small>
    ${o.status==='new'||o.status==='preparing'?`<select class="kz-q" data-oc="${o.id}" style="margin:8px 0 0"><option value="">🙋 أوصله بنفسي</option>${COURIERS.map(c=>`<option value="${esc(c.id)}" ${c.id===o.courierId?'selected':''}>🛵 ${esc(c.name)}${c.on===false?' (غير متاح)':''}</option>`).join('')}</select>`:''}
    <div class="sm-acts">${o.status==='new'?`<button class="pay" type="button" data-oa="ok" data-id="${o.id}">✔ قبول وتجهيز</button>`:o.status==='preparing'?`<button type="button" data-oa="cr" data-id="${o.id}">🔁 حفظ المندوب</button><button class="pay" type="button" data-oa="onway" data-id="${o.id}">🛵 خرج للتوصيل</button>`:`<button class="pay" type="button" data-oa="delivered" data-id="${o.id}">✅ تم التسليم</button>`}<button type="button" data-oa="no" data-id="${o.id}">✕ إلغاء</button></div></div>`;
  const P={
    orders:()=>(open.map(card).join('')||'<div class="empty">✅ لا توجد طلبات مفتوحة</div>')+(owe.length?`<h4 style="margin:12px 0 6px">💵 مبالغ عند المندوبين (${iqd(owe.reduce((t,o)=>t+o.total-o.ship,0))})</h4>`+owe.map(o=>`<div class="ms-hist"><span>#${oNum(o.id)} • ${o.courierId?esc(crN(o.courierId)):'أنا'}<br><small>${iqd(o.total-o.ship)} بعد أجرة التوصيل</small></span><button class="em-del" style="background:#DCFCE7;color:#166534" type="button" data-ow="${o.id}">✔ استلمت</button></div>`).join(''):''),
    items:()=>`<button class="primary" type="button" id="kaNew" style="margin:0 0 10px">📷 أضف منتجاً جديداً</button>`+(ST_P.map(p=>`<div class="kz-l" style="${p.on===false?'opacity:.55':''}"><div class="kz-im" data-ie="${esc(p.id)}">${stPic(p.thumb,stIco(p))}</div><div class="x" data-ie="${esc(p.id)}"><b>${esc(p.name)}${p.on===false?' (مخفي)':''}</b><small>${iqd(stPrice(p))}${cost[p.id]?` • الربح ${iqd(stPrice(p)-cost[p.id])}`:''} • بيع ${+p.sold||0}<br><span style="color:var(--tx1)">✏️ تعديل</span></small></div>
       <div class="kz-n"><button type="button" data-is="-1" data-id="${esc(p.id)}">−</button><b class="${+p.qty<=3?'kz-low':''}">${+p.qty}</b><button type="button" data-is="1" data-id="${esc(p.id)}">＋</button></div></div>`).join('')||'<div class="empty">أضف أول منتج 💎</div>'),
    money:()=>{ const a=m0(STA_M), z=m0(STA_M+1), M=O.filter(o=>o.createdAt>=a&&o.createdAt<z), D=M.filter(o=>o.status==='delivered'), rev=D.reduce((t,o)=>t+o.subtotal-o.off,0), cst=D.reduce((t,o)=>t+orderCost(o),0), no=D.some(o=>o.items.some(x=>!cost[x.id])), best={}; D.forEach(o=>o.items.forEach(x=>best[x.name]=(best[x.name]||0)+x.qty));
      return `<div class="cl-f"><button type="button" data-mm="0" class="${STA_M?'':'on'}">هذا الشهر</button><button type="button" data-mm="-1" class="${STA_M?'on':''}">الشهر الماضي</button></div>
       <div class="sm-stats" style="padding:0;margin-top:10px"><div class="ok"><b>${iqd(rev-cst)}</b>صافي الربح</div><div><b>${iqd(rev)}</b>المبيعات</div><div class="bad"><b>${iqd(cst)}</b>تكلفة البضاعة</div></div>
       <div class="q-sum" style="grid-template-columns:repeat(4,1fr);margin-top:8px">${[['طلبات',M.length],['مسلّمة',D.length],['ملغاة',M.filter(o=>o.status==='cancelled').length],['خصم بلس',Math.round(D.reduce((t,o)=>t+o.off,0)/1000)+' ألف']].map(x=>`<div><b>${x[1]}</b>${x[0]}</div>`).join('')}</div>
       ${no?'<div class="multi-hint" style="margin-top:8px">⚠️ بعض المنتجات بلا سعر تكلفة، فالربح أعلى من الحقيقي — أضفه من ✏️ تعديل المنتج.</div>':''}
       <h4 style="margin:12px 0 4px">🏆 الأكثر مبيعاً</h4>${Object.entries(best).sort((x,y)=>y[1]-x[1]).slice(0,8).map(([n,q])=>`<div class="ms-hist"><span>${esc(n)}</span><span>${q} قطعة</span></div>`).join('')||'<div class="empty">لا مبيعات بعد</div>'}<small style="display:block;color:var(--muted);font-weight:700;margin-top:8px">الحساب للطلبات المسلّمة حسب تاريخ الطلب، وأجرة التوصيل للمندوب غير محسوبة.</small>`; },
    cfg:()=>`<div class="form" style="padding:0"><label>🛡️ مدة الاستبدال (أيام)</label><input id="kgD" type="number" inputmode="numeric" min="1" max="365" dir="ltr" value="${+ST_CFG.days||7}"><label>نص «ضمان كنوز» — اكتب {X} مكان عدد الأيام</label><textarea id="kgT" rows="4" maxlength="400">${esc(ST_CFG.guar||ST_GUAR)}</textarea>
       <div class="two"><div><label>🛵 أجرة التوصيل</label><input id="kgS" inputmode="numeric" dir="ltr" value="${payN('storeShip')}"></div><div><label>⭐ خصم سوق بلس %</label><input id="kgP" inputmode="numeric" dir="ltr" value="${stPct()}"></div></div><button class="primary" type="button" id="kgOk">💾 حفظ</button><small style="color:var(--muted);font-weight:700">أرقام زين كاش وكي: 👑 الباقة الذهبية ← أرقام الدفع.</small></div>`};
  const draw=()=>{ $('cityBody').innerHTML=svcTabs([['orders','📦 الطلبات'+(open.length?` (${open.length})`:'')],['items','💎 المنتجات'+(low?` ⚠️${low}`:'')],['money','💰 الأرباح'],['cfg','⚙️ الإعدادات']],STA_TAB)+P[STA_TAB]()+'<button class="ghost" type="button" id="kzBack" style="margin-top:12px">‹ فتح المتجر</button>';
    bindTabs(k=>{ STA_TAB=k; draw(); }); $('kzBack').onclick=openStore; const all=(s,f)=>$('cityBody').querySelectorAll(s).forEach(f);
    all('[data-oa]',b=>b.onclick=()=>{ const o=O.find(x=>x.id===b.dataset.id), a=b.dataset.oa, sel=$('cityBody').querySelector(`[data-oc="${o.id}"]`), cid=sel?sel.value:o.courierId; if(a==='no'&&!svcArm(b,o.paid?'مدفوع! تأكيد؟':'تأكيد؟')) return;
      svcDo(b,async()=>{ if(a==='no') await stCancel(o); else { const st=a==='ok'?'preparing':a==='cr'?'preparing':a;
          await DB.xBatch([{c:'storeOrders',id:o.id,t:'upd',d:{status:st,courierId:cid,updatedAt:'$ts',...(st==='delivered'&&!cid&&o.pay==='cod'?{paid:true}:{})}},...(a==='ok'?[{c:'storeCost',id:'o_'+o.id,t:'set',d:{c:o.items.reduce((t,x)=>t+(cost[x.id]||0)*x.qty,0)}}]:[])]); }
        pushPing('storder',o.id); fx('pop'); again(); }); });
    all('[data-ow]',b=>b.onclick=()=>{ if(svcArm(b)) svcDo(b,async()=>{ await DB.xBatch([{c:'storeOrders',id:b.dataset.ow,t:'upd',d:{paid:true,updatedAt:'$ts'}}]); fx('pop'); again(); }); });
    all('[data-is]',b=>b.onclick=()=>{ const p=ST_P.find(x=>x.id===b.dataset.id), d=+b.dataset.is; if(+p.qty+d<0) return; svcDo(b,async()=>{ await DB.xBatch([{c:'store',id:p.id,t:'upd',d:{qty:{$inc:d}}}]); p.qty=+p.qty+d; fx('tap'); draw(); if(p.qty===0||(p.qty===1&&d>0)) stTop(); }); });
    all('[data-ie]',b=>b.onclick=()=>openStoreForm(ST_P.find(x=>x.id===b.dataset.ie),cost[b.dataset.ie]||0)); if($('kaNew')) $('kaNew').onclick=()=>openStoreForm(null,0);
    all('[data-mm]',b=>b.onclick=()=>{ STA_M=+b.dataset.mm; draw(); });
    if($('kgOk')) $('kgOk').onclick=()=>svcDo($('kgOk'),async()=>{ const c={days:Math.max(1,Math.min(365,stNum($('kgD').value)||7)),guar:$('kgT').value.trim().slice(0,400)||ST_GUAR}, p={storeShip:stNum($('kgS').value),plusStoreOff:Math.min(90,stNum($('kgP').value))};
      await DB.xBatch([{c:'config',id:'store',t:'merge',d:c}]); await DB.savePayCfg(p); ST_CFG={...ST_CFG,...c}; PAY={...PAY,...p}; fx('pop'); toast('حُفظت إعدادات كنوز ✔'); draw(); }); };
  draw();
}
/* بانر الرئيسية: أحدث 5 منتجات متوفرة في مستند واحد (قراءة واحدة لكل مستخدم) */
async function stTop(){ try{ const top=ST_P.filter(p=>p.on!==false&&+p.qty>0).sort((a,b)=>b.createdAt-a.createdAt).slice(0,5).map(p=>({id:p.id,name:p.name,price:+p.price,old:+p.old||0,offerUntil:+p.offerUntil||0,thumb:p.thumb||''}));
  await DB.xBatch([{c:'config',id:'store',t:'merge',d:{top}}]); setStoreTop(top); }catch(e){ console.error('storeTop',e); } }

/* ---------- إضافة / تعديل منتج (سريع من الموبايل) ---------- */
async function stShrink(f,list,limit){ let d=''; for(const [m,q] of list){ d=await resizeImage(f,m,q); if(d.length<=limit) return d; } throw new Error('img'); }
async function openStoreForm(p,cost){
  const T=p?'تعديل منتج':'منتج جديد'; stPage(T,p?p.name:'صوّر المنتج واكتب السعر — وانتهى'); const F=STF={imgs:[],thumb:p?p.thumb||'':'',dirty:false,busy:false}, live=p&&stLive(p);
  if(p){ const d=await DB.xGet('storeImg',p.id); F.imgs=((d&&d.imgs)||[]).slice(0,5); if(!svcOn(T)||STF!==F) return; }
  $('cityBody').innerHTML=`<div class="form" style="padding:0"><label>📷 الصور (حتى 5 — الأولى هي الغلاف)</label><div class="kz-ph" id="kfP"></div><div class="kz-cam"><label>📷 صوّر الآن<input type="file" id="kfC" accept="image/*" capture="environment"></label><label>🖼️ من المعرض<input type="file" id="kfG" accept="image/*" multiple></label></div>
    <label>اسم المنتج *</label><input id="kfN" maxlength="60" value="${esc(p?p.name:'')}"><div class="two"><div><label>السعر *</label><input id="kfPr" inputmode="numeric" dir="ltr" maxlength="9" value="${p?+p.price:''}"></div><div><label>قبل الخصم</label><input id="kfO" inputmode="numeric" dir="ltr" maxlength="9" placeholder="اختياري" value="${p&&+p.old?+p.old:''}"></div></div>
    <div class="two"><div><label>الكمية *</label><input id="kfQ" inputmode="numeric" dir="ltr" maxlength="5" value="${p?+p.qty:1}"></div><div><label>🔒 سعر التكلفة</label><input id="kfCo" inputmode="numeric" dir="ltr" maxlength="9" placeholder="لا يراه غيرك" value="${cost||''}"></div></div>
    <div class="two"><div><label>التصنيف</label><select id="kfCat">${Object.entries(ST_CATS).map(([k,v])=>`<option value="${k}" ${p&&p.cat===k?'selected':''}>${v}</option>`).join('')}</select></div><div><label>الشارة</label><select id="kfB"><option value="">بدون</option>${Object.entries(ST_BADGE).map(([k,v])=>`<option value="${k}" ${(p?p.badge:'new')===k?'selected':''}>${v}</option>`).join('')}</select></div></div>
    <label>⏳ عرض محدود بعدّاد تنازلي</label><select id="kfU">${live?`<option value="keep">يبقى حتى ${new Date(+p.offerUntil).toLocaleString('en-GB',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}</option>`:''}<option value="0">بدون عدّاد</option><option value="6">6 ساعات</option><option value="24">يوم</option><option value="72">3 أيام</option><option value="168">أسبوع</option></select><small style="color:var(--muted);font-weight:700">عند انتهاء العدّاد يعود السعر تلقائياً إلى «قبل الخصم».</small>
    <label>الوصف</label><textarea id="kfD" rows="4" maxlength="600" placeholder="المواصفات، اللون، محتويات العلبة…">${esc(p?p.desc||'':'')}</textarea>
    <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="kfOn" style="width:auto" ${!p||p.on!==false?'checked':''}> ظاهر في المتجر</label><label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="kfPush" style="width:auto"> 📣 أرسل إشعار «منتج جديد» لكل المستخدمين</label>
    <div class="err" id="kfE"></div><button class="primary" type="button" id="kfS">💾 ${p?'حفظ التعديل':'نشر المنتج'}</button>${p?'<button class="ghost" type="button" id="kfX" style="color:#B91C1C">🗑 حذف المنتج</button>':''}<button class="ghost" type="button" id="kzBack">‹ رجوع</button></div>`;
  const ph=()=>{ $('kfP').innerHTML=F.imgs.map((x,i)=>`<div><img loading="lazy" decoding="async" src="${esc(x)}" alt=""><button type="button" data-x="${i}">✕</button></div>`).join(''); $('kfP').querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>{ F.imgs.splice(+b.dataset.x,1); F.dirty=true; ph(); }); }; ph();
  const add=async e=>{ const fs=[...(e.target.files||[])], el=e.target; if(!fs.length||F.busy) return; F.busy=true; $('kfE').textContent='جاري تجهيز الصور…';
    for(const f of fs){ if(F.imgs.length>=5){ toast('الحد 5 صور'); break; } try{ F.imgs.push(await stShrink(f,[[900,.72],[800,.62],[640,.55],[480,.5]],180000)); F.dirty=true; }catch(x){ console.error(x); toast('تعذّرت قراءة صورة'); } }
    F.busy=false; el.value=''; if($('kfE')&&STF===F){ $('kfE').textContent=''; ph(); } };
  $('kfC').onchange=$('kfG').onchange=add; $('kzBack').onclick=()=>openStoreAdmin('items');
  $('kfS').onclick=async()=>{ const E=t=>{ $('kfE').textContent=t; fx('error'); }, name=$('kfN').value.trim().slice(0,60), price=stNum($('kfPr').value), old=stNum($('kfO').value), qty=stNum($('kfQ').value), c=stNum($('kfCo').value), u=$('kfU').value, push=$('kfPush').checked, on=$('kfOn').checked;
    if(F.busy) return; if(name.length<2) return E('اكتب اسم المنتج'); if(price<250) return E('اكتب السعر'); if(price>10000000) return E('السعر كبير جداً'); if(old&&old<=price) return E('السعر قبل الخصم يجب أن يكون أعلى من السعر'); if(u!=='0'&&!old) return E('العرض المحدود يحتاج «السعر قبل الخصم» ليعود إليه عند الانتهاء');
    const b=$('kfS'), id=p?p.id:xId(12), now=Date.now(); b.disabled=true; $('kfE').textContent='جاري الحفظ…';
    try{ if(F.dirty) F.thumb=F.imgs.length?await stThumb(F.imgs[0]):'';
      const d={name,desc:$('kfD').value.trim().slice(0,600),cat:$('kfCat').value,price,old,badge:$('kfB').value,offerUntil:u==='keep'?+p.offerUntil:+u?now+ +u*36e5:0,on,thumb:F.thumb,updatedAt:'$ts',...(push&&on?{pushAt:now}:{})};
      await DB.xBatch([p?{c:'store',id,t:'upd',d:{...d,qty:{$inc:qty-(+p.qty)}}}:{c:'store',id,t:'set',d:{...d,qty,sold:0,ratingSum:0,ratingCount:0,lastOrder:'',lastRev:'',createdAt:'$ts'}},   /* الكمية كفرق: لا نمسح بيعاً حصل أثناء التعديل */
        ...(F.dirty?[{c:'storeImg',id,t:'set',d:{imgs:F.imgs}}]:[]),{c:'storeCost',id,t:'set',d:{c}}]);
      if(push&&on) pushPing('stnew',id); fx('success'); toast(p?'حُفظ المنتج ✔':'💎 نُشر المنتج في كنوز'); await stLoad(); await stTop(); openStoreAdmin('items'); }
    catch(e){ console.error(e); b.disabled=false; if($('kfE')) E(xDenied(e)?'رُفض الحفظ — انشر firestore.rules الجديدة أولاً':'تعذّر الحفظ — تحقق من الإنترنت'); } };
  if($('kfX')) $('kfX').onclick=()=>{ if(svcArm($('kfX'),'تأكيد الحذف النهائي؟')) svcDo($('kfX'),async()=>{ await DB.xBatch(['store','storeImg','storeCost'].map(c=>({c,id:p.id,t:'del'}))); toast('حُذف المنتج'); await stLoad(); await stTop(); openStoreAdmin('items'); }); };
}
async function stThumb(src){ const f=await (await fetch(src)).blob(); return stShrink(f,[[280,.68],[240,.58],[180,.5]],38000); }
