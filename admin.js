/* اللوحة بتاخد GitHub token، فمش مسموح إنها تشتغل من الموقع المنشور.
   المسموح: ملف محلي (file://) أو localhost. أي أصل تاني بيوقف الملف هنا. */
(function(){
  var h=location.hostname, p=location.protocol;
  var ok = (p==='file:') || h==='localhost' || h==='127.0.0.1' || h==='';
  if(!ok){
    document.documentElement.innerHTML='<!doctype html><html lang="ar" dir="rtl"><body style="font-family:Tahoma,Arial,sans-serif;padding:24px;line-height:1.8"><h1 style="font-size:20px">الصفحة مش متاحة من هنا</h1><p>لوحة الإدارة بتفتح من ملف محلي على جهاز المسؤول، مش من الموقع المنشور.</p></body></html>';
    throw new Error('admin panel disabled on a public origin');
  }
})();

/* لوحة إدارة التجمع — الغربية. الملف ده خارج admin.html عشان CSP يقدر يمنع أي سكربت inline. */

/* اللوحة مالهاش أي لازمة تتحمّل جوه إطار. الهيدرز الحقيقية (X-Frame-Options /
   frame-ancestors) مش ممكن تتحدد من GitHub Pages، فالده حاجز في المتصفح نفسه:
   لو الصفحة متحمّلة جوه frame، بنفضّيها ونطرد الإطار. */
if (window.top !== window.self) {
  try { window.top.location.replace('about:blank'); } catch (e) {}
  document.documentElement.textContent = '';
}
const OWNER='elsayedabosama1-cmyk',REPO='tagammu-gharbia',BRANCH='main',FILE='data/public-data.json';
let TOK=null,DB=null,SHA=null,dirty=false,cur='general';const PREV={};
const $=s=>document.querySelector(s);

function h(t,a,...k){const e=document.createElement(t);for(const[n,v]of Object.entries(a||{})){if(n==='on'){for(const[ev,f]of Object.entries(v))e.addEventListener(ev,f)}else if(n==='value')e.value=v;else if(n==='checked')e.checked=!!v;else if(n==='class')e.className=v;else if(v!==false&&v!=null)e.setAttribute(n,v)}for(const c of k.flat()){if(c==null)continue;e.append(c.nodeType?c:document.createTextNode(c))}return e}
const btn=(t,f,c)=>h('button',{type:'button',class:c||'sm',on:{click:f}},t);
function toast(t){const e=$('#toast');e.textContent=t;e.style.display='block';clearTimeout(toast.t);toast.t=setTimeout(()=>e.style.display='none',3500)}
function busy(b){$('#busy').style.display=b?'flex':'none'}
function fail(e){const m=e.status===401?'المفتاح غير صالح أو منتهي':e.status===403?(/rate limit|secondary|abuse/i.test(e.msg||'')?'GitHub حدّ سرعة الرفع، استنى دقيقة وجرّب تاني (ارفع صور أقل في المرة)':'المفتاح لا يملك صلاحية كافية'+(e.msg?' ('+e.msg+')':'')):e.status===404?'لم يتم العثور على الملف أو المستودع':(e.msg||e.message||'حدث خطأ');alert('تعذّر التنفيذ: '+m)}
function offerRetry(msg,again){
  const bar=$('#retry');if(!bar)return;
  $('#retrymsg').textContent=msg;
  const b=$('#retrygo');
  b.onclick=()=>{bar.hidden=true;b.disabled=true;Promise.resolve(again()).finally(()=>{b.disabled=false})};
  bar.hidden=false;
}
function mark(on=true){dirty=on;const s=$('#st');s.textContent=on?'تغييرات غير محفوظة':'محفوظ';s.className=on?'dirty':''}
addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
/* ---------- عمر الجلسة ---------- */
const IDLE_MS=15*60*1000;let idleTimer=null;
function lockPanel(msg){
  try{sessionStorage.removeItem('adminTok')}catch(e){}
  TOK=null;DB=null;SHA=null;dirty=false;clearTimeout(idleTimer);
  const app=$('#app'),login=$('#login'),out=$('#out');
  if(app)app.hidden=true;if(out)out.hidden=true;if(login)login.hidden=false;
  const err=$('#lerr');if(err&&msg)err.textContent=msg;
  const tok=$('#tok');if(tok)tok.value='';
  busy(false);
}
function armIdle(){
  clearTimeout(idleTimer);
  if(!TOK)return;
  idleTimer=setTimeout(()=>{lockPanel('انتهت الجلسة: ١٥ دقيقة من غير استخدام. ادخل تاني بالمفتاح.');toast('انتهت الجلسة — ادخل تاني')},IDLE_MS);
}
['pointerdown','keydown','input','focus'].forEach(ev=>addEventListener(ev,armIdle,{passive:true}));
document.addEventListener('visibilitychange',()=>{if(!document.hidden)armIdle()});


async function gh(method,path,body,_try){
  _try=_try||0;
  let r;
  try{
    r=await fetch('https://api.github.com/repos/'+OWNER+'/'+REPO+(path?'/'+path:''),{method,headers:{Authorization:'Bearer '+TOK,Accept:'application/vnd.github+json','Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
  }catch(net){
    // انقطاع الشبكة: القراءة بس هي اللي بتتعاد لوحدها. أي كتابة (حفظ/رفع/حذف)
    // عمرها ما بتتعاد تلقائيًا، لأن الطلب ممكن يكون نجح والسيرفر مردّش.
    if(method==='GET'&&_try<2){await new Promise(z=>setTimeout(z,[400,1200][_try]));return gh(method,path,body,_try+1)}
    const e=new Error('تعذّر الوصول للسيرفر');e.network=true;e.method=method;throw e;
  }
  if(!r.ok){const e=new Error('HTTP '+r.status);e.status=r.status;try{e.msg=(await r.json()).message}catch(_){}
    if((r.status===403||r.status===429)&&/rate limit|secondary|abuse|retry/i.test(e.msg||'')&&_try<3){const w=(parseInt(r.headers.get('retry-after'))||20)*1000;await new Promise(z=>setTimeout(z,Math.min(w,60000)));return gh(method,path,body,_try+1)}
    if((r.status===401||r.status===403)&&TOK&&!/rate limit|secondary|abuse/i.test(e.msg||'')){lockPanel('المفتاح مرفوض أو انتهت صلاحيته ('+r.status+'). ادخل تاني بمفتاح جديد.');e.locked=true}
    throw e}
  return r.json();
}
const b64d=s=>new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\n/g,'')),c=>c.charCodeAt(0)));
const b64e=t=>{const b=new TextEncoder().encode(t);let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s)};

function norm(d){d.social=d.social||{};d.socialEmbed=d.socialEmbed||{};d.links=d.links||{};['party','deputy','official'].forEach(k=>d.links[k]=d.links[k]||{});d.advisoryCouncil=d.advisoryCouncil||{};['departments','centers','areas','secretariats','deputies','mediaTeam','unions','events','news','services','deputyActivity'].forEach(k=>d[k]=d[k]||[]);return d}
let BASEK={};
function snap(d){BASEK={};Object.keys(d).forEach(k=>BASEK[k]=JSON.stringify(d[k]))}
async function load(){
  const r=await gh('GET','contents/'+FILE+'?ref='+BRANCH);
  SHA=r.sha;DB=norm(JSON.parse(b64d(r.content)));snap(DB);
}
async function mergeLatest(){
  const r=await gh('GET','contents/'+FILE+'?ref='+BRANCH);const th=norm(JSON.parse(b64d(r.content)));
  const clash=[];
  new Set([...Object.keys(DB),...Object.keys(th)]).forEach(k=>{
    if(k==='version'||k==='updated')return;
    const mine=JSON.stringify(DB[k]),base=BASEK[k],theirs=JSON.stringify(th[k]);
    const mc=mine!==base,tc=theirs!==base;
    if(!mc&&tc){if(th[k]===undefined)delete DB[k];else DB[k]=th[k]}
    else if(mc&&tc&&mine!==theirs)clash.push(k);
  });
  DB.version=Math.max(DB.version||0,th.version||0);SHA=r.sha;snap(th);THEIRS=th;
  return clash;
}

/* التعارض مبيتحلش بالكتابة فوق الطرف التاني: كل قسم متعارض بيتعرض لوحده
   وصاحب الصفحة بيختار نسخته ولا نسخة السيرفر، والحفظ واقف لحد ما يختار. */
let THEIRS=null,CONFLICT=null;
function keyLabel(k){const t=TABS.find(x=>x.list===k||x.pageFolders===k);return t?t.t:k}
function showConflict(keys){
  CONFLICT=keys.slice();
  const old=document.getElementById('cfbox');if(old)old.remove();
  const box=h('div',{class:'sec',id:'cfbox'},h('h3',{},'تعارض: اتعدّل من مكان تاني'),
    h('p',{class:'hint'},'الأقسام دي اتغيّرت على السيرفر بعد ما فتحت الصفحة. اختار نسخة كل قسم — مفيش حفظ قبل ما تختار.'));
  const settle=(k,useTheirs)=>{
    if(useTheirs&&THEIRS)DB[k]=THEIRS[k];
    CONFLICT=CONFLICT.filter(x=>x!==k);
    box.remove();
    mark(true);
    if(CONFLICT.length){showConflict(CONFLICT);toast('فاضل '+CONFLICT.length+' قسم')}
    else{drawPane();save()}
  };
  keys.forEach(k=>{
    box.append(h('div',{class:'cfrow'},h('b',{},keyLabel(k)),
      btn('نسخة السيرفر',()=>settle(k,true)),
      btn('نسختي أنا',()=>settle(k,false))));
  });
  const pane=$('#pane');pane.prepend(box);scrollTo(0,0);
}
async function login(t){
  TOK=t;busy(true);$('#go').disabled=true;$('#lerr').textContent='';
  try{
    const rp=await gh('GET','');
    if(!rp.permissions||!rp.permissions.push)throw{msg:'المفتاح لا يملك صلاحية الكتابة (Contents: Read and write)'};
    await load();
    try{sessionStorage.setItem('adminTok',t)}catch(e){}
    $('#login').hidden=true;$('#app').hidden=false;$('#out').hidden=false;drawTabs();drawPane();mark(false);armIdle();
  }catch(e){TOK=null;$('#lerr').textContent='تعذّر الدخول: '+(e.status===401?'المفتاح غير صحيح أو منتهي':(e.msg||e.message||''))}
  busy(false);$('#go').disabled=false;
}


/* ---------- حدود الرفع والتحقق من المحتوى ---------- */
const MAX_IMG=10*1024*1024,MAX_DOC=20*1024*1024,MAX_FILES=50,MAX_BATCH=100*1024*1024;
function randName(){try{if(crypto.randomUUID)return crypto.randomUUID().replace(/-/g,'')}catch(e){}const b=new Uint8Array(16);crypto.getRandomValues(b);return Array.from(b,x=>x.toString(16).padStart(2,'0')).join('')}
async function headHex(file,n){const b=new Uint8Array(await file.slice(0,n).arrayBuffer());return Array.from(b,x=>x.toString(16).padStart(2,'0')).join('')}
const IMG_SIG=['ffd8ff','89504e47','47494638','52494646'];
function checkImage(file){if(file.size>MAX_IMG)throw new Error('الصورة أكبر من 10 ميجا. صغّرها وجرّب تاني.');return headHex(file,4).then(h=>{if(!IMG_SIG.some(x=>h.startsWith(x)))throw new Error('الملف ده مش صورة معروفة (JPG أو PNG أو GIF أو WebP).')})}
const DOC_EXT=['pdf','doc','docx','xls','xlsx','ppt','pptx'];
const DOC_SIG={pdf:['25504446'],docx:['504b0304'],xlsx:['504b0304'],pptx:['504b0304'],doc:['d0cf11e0a1b11ae1'],xls:['d0cf11e0a1b11ae1'],ppt:['d0cf11e0a1b11ae1']};
async function checkDoc(file,ext){
  /* أي امتداد غير القايمة دي مرفوض: ملف .html أو .svg في المستودع بيتقدم من نفس
     الأصل، يعني يقدر يشغّل كود في سياق الموقع نفسه. */
  if(!DOC_EXT.includes(ext))throw new Error('نوع الملف غير مسموح. المسموح: '+DOC_EXT.join('، '));
  const want=DOC_SIG[ext];const h=await headHex(file,8);if(!want.some(x=>h.startsWith(x)))throw new Error('محتوى الملف مش مطابق لامتداده ('+ext+'). ارفع الملف الصح.')}

/* ---------- photos ---------- */
function resize(file,max=800){return new Promise((res,rej)=>{const u=URL.createObjectURL(file),im=new Image();im.onload=()=>{let w=im.naturalWidth,hh=im.naturalHeight;const s=Math.min(1,max/Math.max(w,hh));w=Math.round(w*s);hh=Math.round(hh*s);const c=document.createElement('canvas');c.width=w;c.height=hh;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,w,hh);x.drawImage(im,0,0,w,hh);URL.revokeObjectURL(u);res(c.toDataURL('image/jpeg',.86))};im.onerror=()=>rej(new Error('تعذّر قراءة الصورة'));im.src=u})}
async function uploadPhoto(file){await checkImage(file);const d=await resize(file);const path='photos/'+randName()+'.jpg';await gh('PUT','contents/'+path,{message:'Add photo',content:d.split(',')[1],branch:BRANCH});return{path,url:d}}
async function uploadBatch(files,onOne){
  if(files.length>MAX_FILES)throw new Error('أقصى عدد صور في المرة '+MAX_FILES+' صورة.');
  const total=files.reduce((a,f)=>a+(f.size||0),0);
  if(total>MAX_BATCH)throw new Error('حجم الصور كلها أكبر من 100 ميجا. ارفعهم على دفعات.');
  for(const f of files)await checkImage(f);
  const done=[];const ents=[];
  for(let i=0;i<files.length;i++){if(i)await new Promise(z=>setTimeout(z,600));const d=await resize(files[i]);const path='photos/'+randName()+'.jpg';
    const bl=await gh('POST','git/blobs',{content:d.split(',')[1],encoding:'base64'});ents.push({path,mode:'100644',type:'blob',sha:bl.sha});done.push({path,url:d});if(onOne)onOne(i+1)}
  const ref=await gh('GET','git/ref/heads/'+BRANCH),cm=await gh('GET','git/commits/'+ref.object.sha);
  const tr=await gh('POST','git/trees',{base_tree:cm.tree.sha,tree:ents});
  const nc=await gh('POST','git/commits',{message:'Add '+ents.length+' photos',tree:tr.sha,parents:[ref.object.sha]});
  try{await gh('PATCH','git/ref/heads/'+BRANCH,{sha:nc.sha,force:false})}
  catch(e){
    if(e.status!==422)throw e;
    throw new Error('الفرع اتغيّر أثناء الرفع، فمش هنكتب فوقه. الصور نفسها اترفعت كـcommit جانبى من غير ما تتسجل — ارفعهم تاني.');
  }
  return done}
function photoField(label,obj,k){
  const img=h('img',{class:'th',alt:''});
  const upd=()=>{const p=obj[k];if(p){img.src=PREV[p]||('https://raw.githubusercontent.com/'+OWNER+'/'+REPO+'/'+BRANCH+'/'+p);img.hidden=false}else img.hidden=true};
  const inp=h('input',{type:'file',accept:'image/*'});
  inp.addEventListener('change',async()=>{const f=inp.files[0];if(!f)return;busy(true);try{const r=await uploadPhoto(f);obj[k]=r.path;PREV[r.path]=r.url;upd();mark()}catch(e){fail(e)}busy(false)});
  upd();
  return h('div',{class:'f'},h('span',{},label),img,inp,' ',btn('إزالة الصورة',()=>{delete obj[k];upd();mark()}),h('small',{class:'pubnote'},'الصورة دي هتبقى عامة ومتاحة لأي حد.'));
}

function photosField(label,obj,k){
  if(!Array.isArray(obj.photos))obj.photos=obj.photo?[obj.photo]:[];
  const box=h('div',{class:'f'},h('span',{},label)),row=h('div',{style:'display:flex;flex-wrap:wrap;gap:8px;margin:6px 0'}),cnt=h('div',{class:'hint'});
  const sync=()=>{obj.photo=obj.photos[0]||'';if(!obj.photo)delete obj.photo;if(!obj.photos.length)delete obj.photos};
  const draw=()=>{row.innerHTML='';(obj.photos||[]).forEach((p,i)=>{const im=h('img',{class:'th',alt:'',src:PREV[p]||('https://raw.githubusercontent.com/'+OWNER+'/'+REPO+'/'+BRANCH+'/'+p)});
    const x=h('button',{type:'button',on:{click:()=>{obj.photos.splice(i,1);sync();if(!obj.photos)obj.photos=[];draw();mark()}},style:'display:block;margin:2px auto;font-size:.75rem'},'حذف'),
    up=i>0?h('button',{type:'button',on:{click:()=>{const t=obj.photos[i-1];obj.photos[i-1]=obj.photos[i];obj.photos[i]=t;sync();draw();mark()}},style:'display:block;margin:2px auto;font-size:.75rem'},'قدّم'):'';
    row.append(h('div',{style:'text-align:center'},im,x,up))});cnt.textContent=(obj.photos||[]).length?('عدد الصور: '+obj.photos.length+' (الأولى هي الغلاف)'):'لا توجد صور'};
  const inp=h('input',{type:'file',accept:'image/*',multiple:'multiple'});
  inp.addEventListener('change',async()=>{const fs=[...inp.files];if(!fs.length)return;busy(true);let tot=0;
    try{for(let i=0;i<fs.length;i+=25){const part=fs.slice(i,i+25),base=i;
      const rs=await uploadBatch(part,c=>{cnt.textContent='جاري رفع الصور: '+(base+c)+' من '+fs.length+' ... متقفلش الصفحة'});
      rs.forEach(r=>{PREV[r.path]=r.url;(obj.photos=obj.photos||[]).push(r.path);tot++});sync();if(!obj.photos)obj.photos=[];draw();mark()}}
    catch(e){if(e.network)offerRetry('رفع الصور ما وصلش للسيرفر. اللي اترفع قبل الانقطاع ظاهر تحت — كمّل الباقي بإيدك.',()=>inp.dispatchEvent(new Event('change')));fail(e);if(tot)alert('اترفع '+tot+' صورة قبل الخطأ. شوف اللي اتضاف وكمّل الباقي.');draw()}
    inp.value='';busy(false)});
  draw();box.append(cnt,row,inp);return box;
}

function pdfField(label,obj,k){
  const st=h('div',{class:'hint'});
  const upd=()=>{st.textContent=obj[k]?('الملف الحالي: '+(obj.pdfName||obj[k])):'لا يوجد ملف مرفق'};
  const inp=h('input',{type:'file',accept:'.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,application/pdf'});
  inp.addEventListener('change',async()=>{
    const f=inp.files[0];if(!f)return;
    if(f.size>MAX_DOC){alert('حجم الملف أكبر من 20 ميجا. صغّره وجرّب تاني.');inp.value='';return}
    busy(true);
    try{
      const ext=(f.name.split('.').pop()||'bin').toLowerCase().replace(/[^a-z0-9]/g,'').slice(0,5)||'bin';
      await checkDoc(f,ext);
      const d=await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(new Error('تعذّر قراءة الملف'));r.readAsDataURL(f)});
      const path='files/'+randName()+'.'+ext;
      await gh('PUT','contents/'+path,{message:'Add pdf',content:d.split(',')[1],branch:BRANCH});
      obj[k]=path;obj.pdfName=f.name;upd();mark();toast('تم رفع الملف');
    }catch(e){if(e.network)offerRetry('رفع الملف ما وصلش للسيرفر. جرّب ترفعه تاني بإيدك.',()=>inp.dispatchEvent(new Event('change')));fail(e)}
    busy(false);
  });
  upd();
  return h('div',{class:'f'},h('span',{},label),st,inp,' ',btn('إزالة الملف',()=>{delete obj[k];delete obj.pdfName;upd();mark()}),h('small',{class:'pubnote'},'الملف ده هيبقى عام ومتاح لأي حد. متترفعش مستندات فيها بيانات أعضاء.'));
}
/* ---------- generic form ---------- */
const ICONS=[['landmark','مبنى بأعمدة'],['grid','مربعات'],['building','مبنى'],['pin','موقع'],['folder','ملف'],['users','أشخاص'],['megaphone','ميكروفون صوت'],['scale','ميزان'],['mic','ميكروفون'],['flag','علم'],['venus','رمز نسائي'],['calendar','تقويم'],['newspaper','جريدة'],['clip','قائمة مهام'],['star','نجمة'],['layers','طبقات']];
function field(f,obj){
  const [k,label,type,extra]=f;
  if(type==='list')return listEditor(label,obj,k,extra,{top:f[4]});
  if(type==='photo')return photoField(label,obj,k);
  if(type==='photos')return photosField(label,obj,k);
  if(type==='pdf')return pdfField(label,obj,k);
  const w=h('label',{class:'f'},h('span',{},label));
  let el;
  if(type==='area'||type==='body'){
    el=h('textarea',{rows:type==='body'?9:3});
    el.value=type==='body'?(Array.isArray(obj[k])?obj[k]:(obj[k]?[obj[k]]:[])).join('\n'):(obj[k]||'');
    el.addEventListener('input',()=>{obj[k]=type==='body'?el.value.split('\n').map(x=>x.trim()).filter(Boolean):el.value;mark()});
  }else if(type==='tags'){
    el=h('input',{type:'text',value:(obj[k]||[]).join('، ')});
    el.addEventListener('input',()=>{obj[k]=el.value.split(/[,،]/).map(x=>x.trim()).filter(Boolean);mark()});
  }else if(type==='g'){
    el=h('select',{},h('option',{value:''},'تلقائي (من الاسم)'),h('option',{value:'m'},'مذكر — أستاذ'),h('option',{value:'f'},'مؤنث — أستاذة'));
    el.value=obj[k]||'';el.addEventListener('change',()=>{if(el.value)obj[k]=el.value;else delete obj[k];mark()});
  }else if(type==='icon'){
    el=h('select',{},ICONS.map(([v,t])=>h('option',{value:v},t)));
    el.value=obj[k]||'layers';el.addEventListener('change',()=>{obj[k]=el.value;mark()});
  }else if(type==='bool'){
    el=h('input',{type:'checkbox',checked:!!obj[k]});
    el.addEventListener('change',()=>{obj[k]=el.checked;mark()});
    return h('label',{class:'f'},el,' ',label);
  }else{
    el=h('input',{type:'text',value:obj[k]||'',placeholder:extra||''});
    el.addEventListener('input',()=>{if(el.value)obj[k]=el.value;else delete obj[k];mark()});
  }
  w.append(el);return w;
}
function listEditor(title,obj,k,schema,opts={}){
  obj[k]=obj[k]||[];
  const box=h('div',{class:'list'});
  const sum=(it,i)=>it[schema[0][0]]||('(بدون '+schema[0][1]+') #'+(i+1));
  const draw=(open)=>{
    box.replaceChildren();
    obj[k].forEach((it,i)=>{
      const mv=d=>{const a=obj[k],j=i+d;if(j<0||j>=a.length)return;[a[i],a[j]]=[a[j],a[i]];mark();draw(j)};
      const det=h('details',{class:'it'},h('summary',{},sum(it,i)),schema.map(f=>field(f,it)),
        h('div',{class:'ops'},btn('↑ فوق',()=>mv(-1)),btn('↓ تحت',()=>mv(1)),btn('حذف',()=>{if(confirm('تأكيد الحذف؟')){obj[k].splice(i,1);mark();draw()}},'sm danger')));
      det.addEventListener('input',()=>{det.firstChild.textContent=sum(it,i)});
      if(i===open)det.open=true;box.append(det);
    });
  };
  const add=h('button',{type:'button',class:'add',on:{click:()=>{const n={ts:Date.now()};let idx;if(opts.top){obj[k].unshift(n);idx=0}else{obj[k].push(n);idx=obj[k].length-1}mark();draw(idx)}}},'+ إضافة');
  draw();
  const w=h('div',{class:'f'},title?h('span',{},title+':'):null,box,add);
  return w;
}

/* ---------- tabs ---------- */
const PERSON=[['name','الاسم'],['role','المنصب / الوصف'],['g','النوع (للقب أستاذ / أستاذة)','g'],['photo','صورة شخصية','photo']];
const NEWS=[['title','العنوان'],['date','التاريخ (مثال: 12 نوفمبر 2026)'],['body','النص (كل سطر = فقرة)','body'],['photos','الصور (اختار أكتر من صورة مرة واحدة، من غير حد أقصى)','photos'],['pdf','ملف مرفق (PDF أو Word أو Excel)','pdf'],['url','رابط خارجي (اختياري)']];
const FOLDER=[['name','اسم المجلد'],['icon','الأيقونة','icon'],['items','المحتوى (منشورات وملفات)','list',NEWS,true]];
FOLDER.push(['folders','مجلدات فرعية داخل هذا المجلد','list',FOLDER]);
const ENT=[['name','الاسم'],['leader','الأمين / المسؤول'],['g','النوع','g'],['photo','صورة المسؤول','photo'],['notes','ملاحظات','area'],['folders','المجلدات','list',FOLDER]];
const TABS=[
 {id:'general',t:'عام'},
 {id:'homefolders',t:'مجلدات الرئيسية'},
 {id:'departments',t:'الأقسام',list:'departments',schema:[...ENT,['news','أخبار القسم (تظهر تحت المجلدات)','list',NEWS,true]]},
 {id:'centers',t:'المراكز',list:'centers',schema:ENT},
 {id:'areas',t:'المناطق',list:'areas',schema:[...ENT,['subareas','مناطق فرعية (افصل بفاصلة)','tags']]},
 {id:'secretariats',t:'الأمانات',list:'secretariats',schema:ENT},
 {id:'deputies',t:'النواب',pageFolders:'deputiesFolders',list:'deputies',schema:[['name','الاسم'],['description','الوصف'],['g','النوع','g'],['photo','صورة','photo'],['big','عرض الصورة كبيرة','bool']]},
 {id:'mediaTeam',t:'أمانة الإعلام',list:'mediaTeam',schema:PERSON,logo:'mediaLogo',pageFolders:'mediaFolders'},
 {id:'youth',t:'اتحاد الشباب',union:'الشباب'},
 {id:'women',t:'الاتحاد النسائي',union:'النسائي'},
 {id:'news',t:'الأخبار',list:'news',schema:NEWS,top:true},
 {id:'events',t:'الفعاليات',list:'events',schema:[...NEWS,['place','المكان']],top:true},
 {id:'services',t:'خدمة المواطنين',list:'services',schema:NEWS},
 {id:'deputyActivity',t:'نشاط النائب',list:'deputyActivity',schema:NEWS,top:true}
];
function drawTabs(){const n=$('#tabs');n.replaceChildren();TABS.forEach(t=>n.append(h('button',{type:'button',class:t.id===cur?'on':'',on:{click:()=>{cur=t.id;drawTabs();drawPane();scrollTo(0,0)}}},t.t)))}
function drawPane(){
  const p=$('#pane');p.replaceChildren();const t=TABS.find(x=>x.id===cur);
  if(t.id==='homefolders'){
    p.append(h('div',{class:'sec'},h('h3',{},'مجلدات الصفحة الرئيسية'),h('p',{class:'hint'},'المجلدات دي بتظهر كمربعات في الصفحة الرئيسية بعد المربعات الأساسية. تقدر تعمل بأي عدد، ومجلدات داخل مجلدات.'),listEditor('',DB,'homeFolders',FOLDER)));
    return;
  }
  if(t.id==='general'){
    DB.texts=DB.texts||{};DB.texts.tiles=DB.texts.tiles||{};
    const T=DB.texts,TL=DB.texts.tiles;
    p.append(h('div',{class:'sec'},h('h3',{},'نصوص التطبيق'),h('p',{class:'hint'},'اكتب النص الجديد، وسيب الخانة فاضية لو عايز النص الأصلي (الظاهر باهت جواها).'),
      field(['title','العنوان الرئيسي في الهيدر','text','حزب التجمع الوطني التقدمي الوحدوي'],T),
      field(['subtitle','السطر تحت العنوان','text','بمحافظة الغربية'],T),
      field(['footer','نص أسفل الصفحة','text','حزب التجمع الوطني التقدمي الوحدوي — محافظة الغربية'],T)));
    p.append(h('div',{class:'sec'},h('h3',{},'أسماء المربعات في الصفحة الرئيسية'),
      [['governor','قيادة المحافظة'],['departments','الأقسام'],['centers','المراكز'],['areas','المناطق'],['secretariats','الأمانات'],['deputies','نواب الحزب'],['activity','نشاط النائب'],['council','المجلس الاستشاري'],['media','أمانة الإعلام'],['youth','اتحاد الشباب التقدمي'],['women','الاتحاد النسائي'],['events','الفعاليات'],['news','الأخبار والبيانات'],['services','خدمة المواطنين']].map(([k,d])=>field([k,d,'text',d],TL))));
    p.append(h('div',{class:'sec'},h('h3',{},'القيادة'),
      field(['governorateSecretary','اسم أمين الحزب بمحافظة الغربية'],DB),field(['governorPhoto','صورة أمين المحافظة','photo'],DB),
      field(['chairman','رئيس المجلس الاستشاري'],DB.advisoryCouncil),field(['photo','صورة رئيس المجلس','photo'],DB.advisoryCouncil)));
    p.append(h('div',{class:'sec'},h('h3',{},'مجلدات صفحة قيادة المحافظة'),listEditor('',DB,'governorFolders',FOLDER)));
    p.append(h('div',{class:'sec'},h('h3',{},'مجلدات المجلس الاستشاري'),listEditor('',DB,'councilFolders',FOLDER)));
    p.append(h('div',{class:'sec'},h('h3',{},'الروابط الرسمية'),
      h('p',{class:'hint'},'الأساسي لازم يبقى https. لو سيبته فاضي، التطبيق بيرجع لرابط المشاركة.'),
      field(['canonical','رابط صفحة الحزب بالاسم'],DB.links.party),
      field(['fallback','رابط احتياطي لصفحة الحزب'],DB.links.party),
      field(['canonical','رابط صفحة النائب بالاسم'],DB.links.deputy),
      field(['fallback','رابط احتياطي لصفحة النائب'],DB.links.deputy),
      field(['url','الموقع الرسمي للحزب'],DB.links.official),
      h('p',{class:'hint'},'حالة التحقق: '+((DB.links.party.status==='verified')?'متحقق '+DB.links.party.verified:'غير متحقق'))));
    p.append(h('div',{class:'sec'},h('h3',{},'روابط فيسبوك'),h('p',{class:'hint'},'الصق رابط الصفحة كاملًا، يبدأ بـ https://'),
      field(['party','رابط صفحة الحزب بالغربية'],DB.social),field(['deputy','رابط صفحة النائب'],DB.social),h('p',{class:'hint'},'عشان آخر المنشورات تظهر جوه التطبيق: افتح الصفحة في المتصفح والصق هنا الرابط اللي في شريط العنوان (مش رابط المشاركة)، زي https://www.facebook.com/اسم-الصفحة. الصفحة لازم تكون عامة.'),field(['party','رابط الصفحة الأصلي للإطار (الحزب)'],DB.socialEmbed),field(['deputy','رابط الصفحة الأصلي للإطار (النائب)'],DB.socialEmbed)));
    return;
  }
  if(t.union){
    const u=DB.unions.find(x=>x.name.includes(t.union));
    if(!u){p.append(h('p',{},'لم يتم العثور على الاتحاد في البيانات'));return}
    p.append(h('div',{class:'sec'},h('h3',{},u.name),field(['logo','شعار الاتحاد','photo'],u)));
    p.append(h('div',{class:'sec'},h('h3',{},'القيادات'),listEditor('',u,'leaders',PERSON)));
    p.append(h('div',{class:'sec'},h('h3',{},'المجلدات'),h('p',{class:'hint'},'مجلدات بأي عدد، وتقدر تعمل مجلدات داخل مجلدات.'),listEditor('',u,'folders',FOLDER)));
    p.append(h('div',{class:'sec'},h('h3',{},'اللجان'),listEditor('',u,'committees',[['name','اسم اللجنة'],['icon','الأيقونة','icon'],['leader','مسؤول اللجنة'],['g','النوع','g']])));
    return;
  }
  if(t.pageFolders){
    const fs=h('div',{class:'sec'},h('h3',{},'المجلدات'),h('p',{class:'hint'},'أنشئ مجلدات بأي عدد (مثلًا: خطة الإعلام، الاجتماعات، البيانات)، وجوه كل مجلد منشورات وملفات، وتقدر تعمل مجلدات داخل مجلدات.'),listEditor('',DB,t.pageFolders,FOLDER));
    if(t.logo)p.append(h('div',{class:'sec'},field([t.logo,'شعار الأمانة','photo'],DB)));
    p.append(fs);
  }
  const sec=h('div',{class:'sec'},h('h3',{},t.t));
  if(t.logo&&!t.pageFolders)sec.append(field([t.logo,'شعار الأمانة','photo'],DB));
  sec.append(listEditor('',DB,t.list,t.schema,{top:t.top}));
  p.append(sec);
}

/* ---------- save ---------- */
async function save(){
  if(!dirty){toast('لا توجد تغييرات للحفظ');return}
  if(CONFLICT&&CONFLICT.length){toast('لازم تحدد نسخة كل قسم متعارض الأول');return}
  const bad=[];Object.entries(DB.links||{}).forEach(([k,v])=>Object.entries(v||{}).forEach(([f,val])=>{if(['canonical','fallback','url'].includes(f)&&typeof val==='string'&&val&&!/^https:\/\//.test(val))bad.push(k+'.'+f)}));
  if(bad.length){alert('الروابط لازم تبدأ بـhttps:// — دي مش سليمة: '+bad.join('، '));return}
  busy(true);
  const put=()=>{DB.version=(DB.version||0)+1;DB.updated=new Date().toISOString().slice(0,10);return gh('PUT','contents/'+FILE,{message:'Update data (admin panel)',content:b64e(JSON.stringify(DB,null,2)),sha:SHA,branch:BRANCH})};
  try{
    let r;
    try{r=await put()}
    catch(e){
      if(e.status!==409&&e.status!==422)throw e;
      DB.version--;
      const clash=await mergeLatest();
      if(clash.length){busy(false);showConflict(clash);return}
      r=await put();
      drawPane();
    }
    SHA=r.content.sha;snap(DB);mark(false);toast('تم الحفظ. التغييرات بتظهر في التطبيق خلال دقائق.');
  }catch(e){
    DB.version=Math.max(0,(DB.version||1)-1);
    if(e.network)offerRetry('الحفظ ما وصلش للسيرفر. التغييرات لسه في الصفحة — جرّب تاني بإيدك.',save);
    fail(e);
  }
  busy(false);
}
$('#go').addEventListener('click',()=>{const t=$('#tok').value.trim();if(!t){$('#lerr').textContent='اكتب المفتاح الأول';return}$('#lerr').textContent='';login(t)});
$('#tok').addEventListener('keydown',e=>{if(e.key==='Enter')$('#go').click()});
$('#save').addEventListener('click',save);
$('#out').addEventListener('click',()=>{if(dirty&&!confirm('فيه تغييرات غير محفوظة. تخرج؟'))return;lockPanel('');dirty=false;location.reload()});
try{localStorage.removeItem('adminTok')}catch(e){}
try{const t=sessionStorage.getItem('adminTok');if(t)login(t)}catch(e){}
