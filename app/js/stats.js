/* ============ 📊 إحصائيات المستخدمين (للمدير فقط) ============ يُحمَّل عند أول استخدام عبر needStats()
   المصدر: devices/{id} (جهاز مجهول لكل تثبيت) وstats_daily/{يوم} — يكتبهما devicePing() في index.html.
   الأعداد باستعلامات عدّ (قراءة واحدة لكل ألف جهاز) ولا تُقرأ مستندات الأجهزة أبداً، والرسم من 14 مستنداً يومياً. */
const US_DAYS=14, US_PLAT=[['apk','🤖 أندرويد APK',['apk']],['web','🌐 ويب',['web','pwa-android']],['ios','🍏 آيفون',['pwa-ios']]];
/* بداية اليوم بتوقيت العراق (UTC+3) قبل n يوماً */
const usStart=n=>{ const d=864e5, o=108e5; return Math.floor((Date.now()+o)/d)*d-o-n*d; };
const usDayList=()=>Array.from({length:US_DAYS},(_,i)=>iqDay(Date.now()-(US_DAYS-1-i)*864e5));
/* نفس الأعداد للنسختين: count(null) الكل، count({since}) النشطون منذ، count({plat}) حسب المنصة */
async function usCollect(count,daily){
  const [total,d1,d7,d30,days,...pl]=await Promise.all([count({}),count({since:usStart(0)}),count({since:usStart(6)}),count({since:usStart(29)}),daily(usDayList()),...US_PLAT.map(p=>count({plat:p[2]}))]);
  return {total,d1,d7,d30,days,plat:pl}; }

Object.assign(FireDB,{
  /* مكتبة compat بلا count() ← استعلام العدّ الرسمي runAggregationQuery عبر REST برمز دخول المدير */
  async _count(q){
    const val=v=>({stringValue:v}), sq={from:[{collectionId:'devices'}]};
    if(q.since) sq.where={fieldFilter:{field:{fieldPath:'lastSeen'},op:'GREATER_THAN_OR_EQUAL',value:{timestampValue:new Date(q.since).toISOString()}}};
    if(q.plat) sq.where={fieldFilter:{field:{fieldPath:'platform'},op:'IN',value:{arrayValue:{values:q.plat.map(val)}}}};
    const r=await fetch(`https://firestore.googleapis.com/v1/projects/${FIREBASE_CONFIG.projectId}/databases/(default)/documents:runAggregationQuery`,{method:'POST',
      headers:{'Content-Type':'application/json',Authorization:'Bearer '+await this.auth.currentUser.getIdToken()},
      body:JSON.stringify({structuredAggregationQuery:{structuredQuery:sq,aggregations:[{alias:'n',count:{}}]}})});
    if(!r.ok) throw Object.assign(new Error('count '+r.status),{code:r.status===403?'permission-denied':'http-'+r.status});
    const x=(await r.json()).find(y=>y.result); return x?+x.result.aggregateFields.n.integerValue||0:0; },
  getUserStats(){ return usCollect(q=>this._count(q), async L=>{
    const sn=await this.db.collection('stats_daily').where(firebase.firestore.FieldPath.documentId(),'>=',L[0]).get(), M=Object.fromEntries(sn.docs.map(d=>[d.id,d.data()]));
    return L.map(k=>({day:k,n:+(M[k]||{}).newDevices||0,a:+(M[k]||{}).activeDevices||0})); }); }
});
Object.assign(LocalDB,{
  getUserStats(){ const S=this._ls('daghara_ustats',{dev:{},day:{}}), D=Object.values(S.dev);
    return usCollect(async q=>D.filter(x=>(!q.since||x.lastSeen>=q.since)&&(!q.plat||q.plat.includes(x.platform))).length,
      async L=>L.map(k=>({day:k,n:(S.day[k]||{}).newDevices||0,a:(S.day[k]||{}).activeDevices||0}))); }
});

async function openUserStats(){
  if(!isAdmin) return; const T='إحصائيات المستخدمين'; cityModal('📊',T,'أجهزة مجهولة — بلا أسماء ولا أرقام');
  const here=()=>isAdmin&&$('ovCity').classList.contains('show')&&$('cityTitle').textContent===T;
  let s; try{ s=await DB.getUserStats(); }catch(e){ console.error('stats',e); if(here()){ $('cityBody').innerHTML=`<div class="empty">${e&&e.code==='permission-denied'?'🔒 لم تُنشر قواعد Firestore الجديدة بعد<br><small>Firebase Console ← Firestore ← Rules ← Publish</small>':'تعذّر التحميل — تحقق من الإنترنت'}</div><button class="ghost" type="button" id="usRe">🔄 إعادة المحاولة</button>`; $('usRe').onclick=openUserStats; } return; }
  if(!here()) return;
  const N=n=>(+n||0).toLocaleString('en-US'), box=(n,t)=>`<div><b>${N(n)}</b>${t}</div>`, today14=s.days[s.days.length-1], max=Math.max(1,...s.days.map(d=>d.n)), pk=s.days.findIndex(d=>d.n===max);
  const dm=k=>(+k.slice(8))+'/'+(+k.slice(5,7)), all=s.plat.reduce((a,b)=>a+b,0)||1;
  $('cityBody').innerHTML=`<div class="stats" style="padding:0">${box(s.total,'📱 كل الأجهزة')}${box(today14.n,'⬇️ جديدة اليوم')}${box(s.d1,'🟢 النشطون اليوم')}</div>
    <div class="stats" style="padding:8px 0 0;grid-template-columns:1fr 1fr">${box(s.d7,'نشطون آخر 7 أيام')}${box(s.d30,'نشطون آخر 30 يوماً')}</div>
    <h4 style="margin:18px 0 2px">⬇️ الأجهزة الجديدة — آخر 14 يوماً</h4><div class="us-tip" id="usTip"></div>
    <div class="us-ch" id="usCh" dir="ltr">${s.days.map((d,i)=>`<button type="button" data-i="${i}" aria-label="${d.day}: ${d.n}"><em>${d.n&&(i===pk||i===s.days.length-1)?N(d.n):''}</em><i style="height:${d.n?Math.max(3,Math.round(d.n/max*110)):0}px"></i><small>${i%2?dm(d.day):''}</small></button>`).join('')}</div>
    <h4 style="margin:18px 0 8px">📦 حسب المنصة</h4>${US_PLAT.map((p,i)=>`<div class="us-p"><span>${p[1]}</span><div><i style="width:${s.plat[i]/all*100}%"></i></div><b>${N(s.plat[i])} <small>(${Math.round(s.plat[i]/all*100)}%)</small></b></div>`).join('')}
    <small style="display:block;color:var(--muted);font-weight:700;margin:10px 0">«آيفون» = المثبّت على الشاشة الرئيسية، و«ويب» = المتصفح والمثبّت على أندرويد أو الكمبيوتر. العدد يبدأ من الإصدار 4.4.4، وحذف التطبيق أو مسح بياناته ثم فتحه يُحسب جهازاً جديداً.</small>
    <button class="ghost" type="button" id="usRe" style="margin:0">🔄 تحديث</button>`;
  const pick=i=>{ const d=s.days[i]; $('usTip').innerHTML=`${dm(d.day)} — <b>${N(d.n)}</b> جديد • <b>${N(d.a)}</b> نشط`; $('usCh').querySelectorAll('button').forEach((b,j)=>b.classList.toggle('on',j===i)); };
  $('usCh').querySelectorAll('button').forEach((b,i)=>{ b.onclick=b.onpointerenter=()=>pick(i); }); pick(s.days.length-1); $('usRe').onclick=openUserStats;
}
