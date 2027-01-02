
let DB=JSON.parse(document.getElementById("embedded-data").textContent);const ICONS={"landmark": "<path d=\"M2 10l10-6 10 6H2zM5 10v10M9.5 10v10M14.5 10v10M19 10v10M3 21h18\"/>", "grid": "<rect x=\"3\" y=\"3\" width=\"7\" height=\"7\" rx=\"1.5\"/><rect x=\"14\" y=\"3\" width=\"7\" height=\"7\" rx=\"1.5\"/><rect x=\"3\" y=\"14\" width=\"7\" height=\"7\" rx=\"1.5\"/><rect x=\"14\" y=\"14\" width=\"7\" height=\"7\" rx=\"1.5\"/>", "building": "<path d=\"M4 21V5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v16M14 9h5a1 1 0 0 1 1 1v11M2 21h20M8 8h2M8 12h2M8 16h2\"/>", "pin": "<path d=\"M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z\"/><circle cx=\"12\" cy=\"9.5\" r=\"2.5\"/>", "folder": "<path d=\"M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z\"/>", "users": "<circle cx=\"9\" cy=\"8\" r=\"3.5\"/><path d=\"M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6\"/><circle cx=\"17.5\" cy=\"9\" r=\"2.8\"/><path d=\"M17 14.2c3 .2 4.8 2.2 4.8 5\"/>", "megaphone": "<path d=\"M3 10v4a1 1 0 0 0 1 1h3l8 4V5L7 9H4a1 1 0 0 0-1 1z\"/><path d=\"M19 9.5a4 4 0 0 1 0 5\"/>", "scale": "<path d=\"M12 3v18M7 21h10M5 7h14\"/><path d=\"M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z\"/>", "mic": "<rect x=\"9\" y=\"3\" width=\"6\" height=\"11\" rx=\"3\"/><path d=\"M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8\"/>", "flag": "<path d=\"M5 21V4M5 4h11l-2 4 2 4H5\"/>", "venus": "<circle cx=\"12\" cy=\"9\" r=\"5.5\"/><path d=\"M12 14.5V22M8.5 18.5h7\"/>", "calendar": "<rect x=\"3\" y=\"5\" width=\"18\" height=\"16\" rx=\"2\"/><path d=\"M3 10h18M8 3v4M16 3v4\"/>", "newspaper": "<path d=\"M5 4h12a1 1 0 0 1 1 1v14H6a3 3 0 0 1-3-3V6a2 2 0 0 1 2-2zM18 9h3v8a2 2 0 0 1-2 2M7 8h7M7 12h7M7 16h4\"/>", "clip": "<rect x=\"5\" y=\"4\" width=\"14\" height=\"17\" rx=\"2\"/><path d=\"M9 4V3h6v1M9 13l2 2 4-4\"/>", "star": "<path d=\"M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.2l-5.6 3 1.1-6.2L3 9.6l6.2-.9z\"/>", "layers": "<path d=\"M12 3l9 5-9 5-9-5zM3 12.5l9 5 9-5\"/>","user": "<path d=\"M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2\"/><circle cx=\"12\" cy=\"7\" r=\"4\"/>","globe": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M3 12h18M12 3c2.5 3 2.5 15 0 18c-2.5-3-2.5-15 0-18\"/>"};function icon(n){return `<span class="ico ibadge"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]||ICONS.folder}</svg></span>`}const cards=[['landmark','قيادة المحافظة','governor'],['grid','الأقسام','departments'],['building','المراكز','centers'],['pin','المناطق','areas'],['folder','الأمانات','secretariats'],['users','نواب الحزب','deputies'],['megaphone','نشاط النائب','activity'],['scale','المجلس الاستشاري','council'],['mic','أمانة الإعلام','media'],['flag','اتحاد الشباب التقدمي','youth'],['venus','الاتحاد النسائي','women'],['calendar','الفعاليات','events'],['newspaper','الأخبار والبيانات','news'],['clip','خدمة المواطنين','services']];const DEF={title:document.getElementById('hTitle').textContent,sub:document.getElementById('hSub').textContent,foot:document.getElementById('hFoot').textContent};
function lbl(k){return (DB.texts&&DB.texts.tiles&&DB.texts.tiles[k])||''}
function applyTexts(){const t=DB.texts||{};document.getElementById('hTitle').textContent=t.title||DEF.title;document.getElementById('hSub').textContent=t.subtitle||DEF.sub;document.getElementById('hFoot').textContent=t.footer||DEF.foot}
function applyVersion(){const n=document.getElementById('verNum'),d=document.getElementById('verDate');if(n)n.textContent=DB.version==null?'—':String(DB.version);if(d)d.textContent=DB.updated||'—'}
const FIRST=(()=>{try{let f=+localStorage.getItem('firstRun');if(!f){f=Date.now();localStorage.setItem('firstRun',f)}return f}catch(e){return Date.now()}})();
let NEWSINCE=FIRST,REFRESH=false;
function seenMap(){try{return JSON.parse(localStorage.getItem('seenV1')||'{}')}catch(e){return {}}}
function sinceOf(k){return Math.max(seenMap()[k]||0,FIRST)}
function seen(k){if(REFRESH)return;NEWSINCE=sinceOf(k);const m=seenMap();m[k]=Date.now();try{localStorage.setItem('seenV1',JSON.stringify(m))}catch(e){}}
function isPost(n){return n&&typeof n.ts==='number'&&!!(n.title||n.pdf||n.photo||(Array.isArray(n.body)&&n.body.length))}
function cnt(n,since){if(!n||typeof n!=='object')return 0;if(Array.isArray(n))return n.reduce((a,x)=>a+cnt(x,since),0);let c=(isPost(n)&&n.ts>since)?1:0;for(const k in n)if(n[k]&&typeof n[k]==='object')c+=cnt(n[k],since);return c}
function badge(k,node){const c=cnt(node,sinceOf(k));return c?`<i class="nbadge">${c>9?'9+':c}</i>`:''}
function homeNode(k){switch(k){case 'governor':return DB.governorFolders;case 'departments':return DB.departments;case 'centers':return DB.centers;case 'areas':return DB.areas;case 'secretariats':return DB.secretariats;case 'deputies':return [DB.deputies,DB.deputiesFolders];case 'activity':return DB.deputyActivity;case 'council':return DB.councilFolders;case 'media':return [DB.mediaFolders,DB.mediaTeam];case 'youth':case 'women':return unionOf(k);case 'events':return evItems();case 'news':return fbItems().concat(DB.news||[]);case 'services':return DB.services}return null}
function init(){applyTexts();const introSecretary=document.getElementById('introSecretary');if(introSecretary)introSecretary.textContent=DB.governorateSecretary?'أمين المحافظة: '+DB.governorateSecretary:'أمانة محافظة الغربية';applyVersion();document.getElementById('home').innerHTML=cards.map(c=>`<button class="tile" data-act="view" data-view="${c[2]}">${badge('s:'+c[2],homeNode(c[2]))}${icon(c[0])}<strong>${esc(lbl(c[2])||c[1])}</strong><small>عرض التفاصيل</small></button>`).join('')+(DB.homeFolders||[]).map((f,j)=>tile(ICONS[f.icon]?f.icon:'folder',f.name||'مجلد',`data-act="folder" data-ctx="home" data-path="${j}"`,badge('f:home:'+j,f))).join('')}const FEM=['سالي','ميرفت','هبة','سها','عفاف','دعاء','رشا','سما','ريهام'];
const AVSVG='<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="24" r="11" fill="#b3ada7"/><path d="M10 62c1-15 10-23 22-23s21 8 22 23z" fill="#b3ada7"/></svg>';
function titled(n,g){n=(n||'').trim();if(!n)return n;if(/^(أستاذ|الأستاذ|أستاذة|د\.|دكتور|الدكتور|النائب|المهندس|م\.)/.test(n))return n;const f=g?g==='f':FEM.includes(n.split(/\s+/)[0]);return (f?'أستاذة ':'أستاذ ')+n}
function asset(p){return p&&REMOTE&&!/^https?:/.test(p)?BASE+p:p}function picErr(e){if(!e.dataset.f&&e.dataset.l){e.dataset.f=1;e.src=e.dataset.l}else e.remove()}function apics(x){const l=Array.isArray(x.photos)&&x.photos.length?x.photos:(x.photo?[x.photo]:[]);if(!l.length)return'';if(l.length===1)return`<div class="apic">${pic(l[0])}</div>`;return`<div class="apic gal">${l.map(p=>pic(p)).join('')}</div><small class="gcnt">${l.length} صور · اسحب لليمين واليسار</small>`}function pic(p,c){return p?`<img class="${c||''}" src="${attr(asset(p))}" data-l="${attr(p)}" alt="" data-fallback>`:''}function avatar(p,big){return `<span class="av${big?' big':''}">${AVSVG}${pic(p)}</span>`}
function pcard(label,person,sub,photo,g,big){return `<div class="pc">${avatar(photo,big)}<b>${esc(person?titled(person,g):(label||'—'))}</b>${person&&label?`<div class="sub">${esc(label)}</div>`:''}${sub?`<div class="sub">${esc(sub)}</div>`:''}</div>`}
function item(a,b,w){return `<div class="item${w?' wide':''}"><b>${esc(a||'—')}</b>${b?`<div class="sub">${esc(b)}</div>`:''}</div>`}
function empty(){return '<div class="item wide">لا توجد بيانات منشورة حاليًا.</div>'}
function list(arr,mode){arr=arr||[];if(!arr.length)return `<div class="items">${empty()}</div>`;
 return `<div class="items">${arr.map((x,i)=>{
  if(mode==='person'){const isT=/^(النائب|د\.)/.test(x.name||'');return pcard(x.role||x.description||'',x.name,'',x.photo,x.g,x.big)}
  if(mode==='plain')return item(x.name||x.title,[x.date,x.place,x.description,x.role].filter(Boolean).join(' — '));
  if(mode==='note')return item(x.name,'',1);
  if(mode&&mode.startsWith('ent:')&&((x.news&&x.news.length)||(x.folders&&x.folders.length))){const parts=[];if((x.folders||[]).length)parts.push(`المجلدات (${x.folders.length})`);if((x.news||[]).length)parts.push(`الأخبار (${x.news.length})`);return pcard(x.name,x.leader,parts.join(' • ')+' ‹',x.photo,x.g).replace('<div class="pc">',`<div class="pc click" data-act="entity" data-key="${attr(mode.slice(4))}" data-index="${i}">${badge('e:'+mode.slice(4)+':'+i,x)}`)}
  return pcard(x.name,x.leader,[x.notes,(x.subareas||[]).join('، ')].filter(Boolean).join(' — '),x.photo,x.g)}).join('')}</div>`}
function unionOf(k){return DB.unions.find(x=>x.name.includes(k==='youth'?'الشباب':'النسائي'))||{}}
function tile(ic,t,act,bd){return `<button class="tile" ${act}>${bd||''}${icon(ic)}<strong>${esc(t)}</strong></button>`}
function render(title,html,back,view){const detail=document.getElementById('detail');const key=view||'general';const meta=({governor:['الهيكل التنظيمي','قيادات وأمانات الحزب بمحافظة الغربية'],departments:['الأقسام الحزبية','تعرّف على الأقسام ومسؤوليها وأنشطتها'],centers:['المراكز','بيانات المراكز والوحدات التابعة'],areas:['المناطق والوحدات','التقسيمات المحلية والوحدات الحزبية'],secretariats:['الأمانات النوعية','مسؤوليات الأمانات والملفات المتخصصة'],deputies:['التمثيل النيابي','نواب الحزب ومتابعة العمل البرلماني'],activity:['متابعة برلمانية','أخبار وتحركات وأنشطة النائب'],council:['المجلس الاستشاري','التشكيل والملفات والأنشطة'],media:['أمانة الإعلام','فريق العمل والتغطيات والمواد الإعلامية'],youth:['اتحاد الشباب التقدمي','القيادات واللجان والأنشطة'],women:['الاتحاد النسائي','القيادات واللجان والأنشطة'],events:['الفعاليات والأنشطة','مواعيد وفعاليات منشورة من أمانة الحزب'],news:['الأخبار والبيانات','آخر الأخبار والبيانات المنشورة'],services:['التواصل وخدمة المواطنين','قنوات التواصل والجهات المعنية']})[key]||['تفاصيل القسم','المعلومات والمواد المنشورة'];if(detail.dataset)detail.dataset.view=key;document.getElementById('detailBody').innerHTML=`${back||''}<div class="screen-hero"><span>${esc(meta[0])}</span><p>${esc(meta[1])}</p></div><h3>${esc(title)}</h3>${html}`;document.getElementById('home').classList.add('hidden');detail.classList.remove('hidden');window.scrollTo(0,0)}
function sub(k,w){LAST=()=>sub(k,w);const u=unionOf(k),arr=u[w]||[];const back=`<button class="back" data-act="view" data-view="${k}">← ${u.name||'الاتحاد'}</button>`;
 if(w==='leaders')return render('القيادات',list(arr,'person'),back,k);
 render('اللجان',arr.length?`<div class="items">${arr.map(c=>`<div class="pc">${icon(ICONS[c.icon]?c.icon:'layers')}<b>${esc(c.name)}</b>${c.leader?`<div class="sub">${esc(titled(c.leader,c.g))}</div>`:''}</div>`).join('')}</div>`:`<div class="items">${empty()}</div>`,back,k)}
function contactPanel(){
 const svg=n=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]||ICONS.pin}</svg>`;
 const btn=(ic,txt,sub,act)=>`<button class="cbtn" ${act}><span class="cic">${svg(ic)}</span><span class="ctx"><b>${txt}</b>${sub?`<small>${sub}</small>`:''}</span><span class="car">›</span></button>`;
 return `<div class="section"><h3>تواصل معانا</h3><div class="cwrap">`+
  btn('flag','صفحة الحزب على فيسبوك','أخبار وأحداث أمانة المحافظة','data-act="fb" data-w="party"')+
  btn('user','صفحة النائب أحمد بلال البرلسي','أنشطة النائب ومتابعاته','data-act="fb" data-w="deputy"')+
  btn('globe','الموقع الرسمي لحزب التجمع','altagamoa.org — الموقع المركزي','data-act="site"')+
  btn('doc','سياسة الخصوصية','إشعار الخصوصية التكميلي — الإصدار ١٫٧','data-act="open" data-u="https://elsayed-app-support.github.io/policies/tagammu-gharbia.html"')+
  `</div></div>`;
}
function evItems(){return (DB.events||[]).filter(function(x){return x&&(x.title||x.name||x.pdf||(Array.isArray(x.body)&&x.body.length))})}
function evList(){var a=evItems();return a.length?actList(a):emptyState('مفيش فعاليات منشورة حاليًا')}
function emptyState(msg){return `<div class="items"><div class="item wide">${esc(msg)}</div></div>`}
function fbDate(ts){if(!ts)return '';try{return new Date(ts).toLocaleDateString('ar-EG-u-nu-latn',{day:'numeric',month:'long',year:'numeric'})}catch(e){return ''}}
function fbItems(){
 const f=DB.fbFeed;if(!f||!Array.isArray(f.posts))return [];
 return f.posts.map(function(p){
  if(!p||typeof p!=='object')return null;
  if(typeof p.ts==='number'&&(p.title||p.photo||(Array.isArray(p.body)&&p.body.length)))return p;
  const msg=String(p.message||p.text||'').replace(/\r/g,'');
  const lines=msg.split('\n').map(function(l){return l.trim()}).filter(Boolean);
  let title=lines[0]||'منشور من صفحة الحزب';
  if(title.length<20){for(let i=1;i<Math.min(3,lines.length);i++){if(lines[i].length>=20){title=lines[i];break}}}
  const ts=p.created_time?Date.parse(p.created_time):(Number(p.ts)||0);
  const body=lines.filter(function(l){return l!==title});
  return {ts:ts||0,title:title.slice(0,160),date:fbDate(ts),body:body,photo:p.photo||p.full_picture||p.picture||'',url:p.permalink_url||''};
 }).filter(Boolean).sort(function(a,b){return (b.ts||0)-(a.ts||0)});
}
function show(k){LAST=()=>show(k);seen('s:'+k);let title='',html='';
 if(k==='governor'){title='قيادة المحافظة';html=list([{name:'أمين الحزب بمحافظة الغربية',leader:DB.governorateSecretary,photo:DB.governorPhoto}])+ftiles('governor',DB.governorFolders,'')}
 else if(k==='departments'){title='الأقسام';html=list(DB.departments,'ent:departments')}
 else if(k==='centers'){title='المراكز';html=list(DB.centers,'ent:centers')}
 else if(k==='areas'){title='المناطق';html=list(DB.areas,'ent:areas')}
 else if(k==='secretariats'){title='الأمانات';html=list(DB.secretariats,'ent:secretariats')}
 else if(k==='deputies'){title='نواب الحزب';html=list(DB.deputies,'person')+ftiles('deputies',DB.deputiesFolders,'')}
 else if(k==='activity'){title='نشاط النائب';html=actList(DB.deputyActivity)}else if(k==='council'){title='المجلس الاستشاري بالغربية';html=list([{name:'رئيس المجلس الاستشاري',leader:DB.advisoryCouncil.chairman,photo:DB.advisoryCouncil.photo}])+ftiles('council',DB.councilFolders,'')}
 else if(k==='media'){title='أمانة الإعلام';html=(DB.mediaLogo?`<div class="ulogo">${pic(DB.mediaLogo)}</div>`:'')+ftiles('media',DB.mediaFolders,'')+'<h3 style="margin-top:var(--s5)">فريق الأمانة</h3>'+list(DB.mediaTeam,'person')+'<div class="section"><h3>ضوابط العمل</h3>'+list((DB.mediaNotes||[]).map(x=>({name:x})),'note')+'</div>'}
 else if(k==='youth'||k==='women'){const u=unionOf(k);title=u.name||'الاتحاد';html=`${u.logo?`<div class="ulogo">${pic(u.logo)}</div>`:''}<div class="grid">${tile('star','القيادات',`data-act="sub" data-k="${k}" data-w="leaders"`)}${tile('layers','اللجان',`data-act="sub" data-k="${k}" data-w="committees"`)}</div>${ftiles(k,u.folders,'')}`}
 else{const key=k==='events'?'events':k==='news'?'news':'services';title=k==='events'?'الفعاليات والأنشطة':k==='news'?'الأخبار والبيانات':'خدمة المواطنين';html=(k==='services')?(contactPanel()+((DB.services&&DB.services.length)?actList(DB.services):'')):((k==='news')?actList(fbItems().concat(DB.news||[])):((k==='events')?evList():actList(DB[key])))}
 render(lbl(k)||title,html,undefined,k)}
const ENT_TITLE={departments:'الأقسام',centers:'المراكز',areas:'المناطق',secretariats:'الأمانات'};
function fcont(ctx){if(ctx==='home')return DB.homeFolders;if(ctx==='media')return DB.mediaFolders;if(ctx==='youth'||ctx==='women')return unionOf(ctx).folders;if(ctx==='deputies')return DB.deputiesFolders;if(ctx==='council')return DB.councilFolders;if(ctx==='governor')return DB.governorFolders;const m=ctx.split(':');const x=(DB[m[1]]||[])[+m[2]];return x&&x.folders}
function fnode(ctx,path){let arr=fcont(ctx)||[],n=null;for(const ix of String(path).split('.').filter(v=>v!=='')){n=arr[+ix];if(!n)return null;arr=n.folders||[]}return n}
function ftiles(ctx,arr,pre){arr=arr||[];return arr.length?`<h3 style="margin-top:var(--s5)">المجلدات</h3><div class="grid">${arr.map((f,j)=>tile(ICONS[f.icon]?f.icon:'folder',f.name||'مجلد',`data-act="folder" data-ctx="${attr(ctx)}" data-path="${pre?pre+'.':''}${j}"`,badge('f:'+ctx+':'+(pre?pre+'.':'')+j,f))).join('')}</div>`:''}
function ctxBack(ctx){if(ctx==='home')goHome();else if(ctx.startsWith('ent:')){const m=ctx.split(':');entity(m[1],+m[2])}else show(ctx)}
function fol(ctx,path){LAST=()=>fol(ctx,path);seen('f:'+ctx+':'+path);const n=fnode(ctx,path);if(!n)return goHome();const up=String(path).split('.').slice(0,-1).join('.');
 const back=up?`<button class="back" data-act="folder" data-ctx="${attr(ctx)}" data-path="${attr(up)}">← رجوع</button>`:`<button class="back" data-act="back" data-ctx="${attr(ctx)}">← رجوع</button>`;
 const sub=n.folders||[],its=n.items||[];
 render(n.name||'مجلد',ftiles(ctx,sub,path)+(its.length?actList(its):(sub.length?'':`<div class="items">${empty()}</div>`)),back,ctx)}
function entity(key,i){LAST=()=>entity(key,i);seen('e:'+key+':'+i);const x=DB[key][i];if(!x)return goHome();
 let html=list([x])+ftiles('ent:'+key+':'+i,x.folders,'');
 if((x.news||[]).length)html+=`<h3 style="margin-top:var(--s5)">الأخبار والأنشطة</h3>`+actList(x.news);
 render((key==='departments'?'قسم ':'')+x.name,html,`<button class="back" data-act="view" data-view="${key}">← ${ENT_TITLE[key]}</button>`,key)}
function dept(i){entity('departments',i)}
function goHome(){LAST=null;document.getElementById('detail').classList.add('hidden');document.getElementById('home').classList.remove('hidden');init()}
function toast(t){const e=document.getElementById('toast');e.textContent=t;e.style.display='block';setTimeout(()=>e.style.display='none',2500)}
const ADMIN_URL='https://elsayedabosama1-cmyk.github.io/tagammu-gharbia/admin.html';function openAdmin(){if(location.protocol.startsWith('http'))location.href='admin.html';else openUrl(ADMIN_URL)}function safeUrl(u){u=String(u==null?'':u).trim();if(!u)return '';try{const x=new URL(u,document.baseURI);return x.protocol==='https:'?x.href:''}catch(e){return ''}}function openUrl(u){const s=safeUrl(u);if(!s){toast('الرابط غير صالح أو غير آمن');return}if(/; wv\)/.test(navigator.userAgent))location.href=s;else window.open(s,'_blank','noopener')}function socialUrl(w){const l=(DB.links||{})[w]||{};if(l.status==='verified'&&/^https:\/\//.test(l.canonical||''))return l.canonical;return (DB.social||{})[w]||''}function openSite(){const l=(DB.links||{}).official||{};openUrl(l.url||'https://altagamoa.org/')}function openFb(w){const u=socialUrl(w);if(!u){toast('سيتم إضافة رابط الصفحة قريبًا');return}
 const e=(DB.socialEmbed||{})[w];if(!e||/facebook\.com\/share\//.test(e)){openUrl(u);return}LAST=()=>openFb(w);const W=Math.min(500,Math.max(280,document.documentElement.clientWidth-40));
 const src='https://www.facebook.com/plugins/page.php?href='+encodeURIComponent(e)+'&tabs=timeline&width='+W+'&height=720&small_header=true&adapt_container_width=true&hide_cover=false&show_facepile=false';
 render(w==='party'?'صفحة الحزب على فيسبوك':'صفحة النائب على فيسبوك',`<div style="display:flex;justify-content:center"><iframe src="${src}" width="${W}" height="720" style="border:0;overflow:hidden;background:var(--surface);border-radius:var(--r-md);max-width:100%" scrolling="no" frameborder="0" allowfullscreen="true" allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share" loading="lazy" title="فيسبوك"></iframe></div><p style="text-align:center;color:var(--text-muted);font-size:var(--fs-xs)">لو آخر المنشورات مش ظاهرة، افتح الصفحة مباشرة.</p><button class="back" style="display:block;margin:var(--s2) auto" data-u="${attr(u)}" data-act="open">افتح على فيسبوك ↗</button>`)}function esc(t){return String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}function attr(t){return esc(t==null?'':t).replace(/"/g,'&quot;').replace(/'/g,'&#39;')}function openPdf(b){const p=b.dataset.p;openUrl(/^https?:/.test(p)?p:BASE+p)}function togAct(b){const c=b.closest('.actc');const o=c.classList.toggle('open');b.textContent=o?'عرض أقل':'اقرأ المزيد'}function actList(arr){arr=arr||[];if(!arr.length)return `<div class="items">${empty()}</div>`;return `<div class="items">${arr.map(x=>`<article class="actc${(x.body||[]).length>5?'':' open'}">${isPost(x)&&x.ts>NEWSINCE?'<span class="newchip">جديد</span>':''}${apics(x)}<h4>${esc(x.title||x.name||'نشاط')}</h4>${[x.date,x.place].filter(Boolean).length?`<div class="sub">${esc([x.date,x.place].filter(Boolean).join(' — '))}</div>`:''}${x.description?`<p>${esc(x.description)}</p>`:''}${(x.body&&x.body.length)?`<div class="body">${x.body.map(p=>`<p>${esc(p)}</p>`).join('')}</div>${x.body.length>5?`<button class="more" data-act="toggle">اقرأ المزيد</button>`:''}`:''}${x.pdf?`<button class="pdfb" data-p="${attr(x.pdf)}" data-act="pdf"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></svg><span>${esc(x.pdfName?x.pdfName.replace(/\.pdf$/i,''):'فتح الملف (PDF)')}</span></button>`:''}${x.url?`<button class="fb" style="width:100%;margin-top:var(--s3)" data-u="${attr(x.url)}" data-act="open">المنشور الأصلي على فيسبوك</button>`:''}</article>`).join('')}</div>`}
let LAST=null,REMOTE=false;
const BASE='https://raw.githubusercontent.com/elsayedabosama1-cmyk/tagammu-gharbia/main/';
const DATA_URL=BASE+'data/public-data.json';
function okData(x){return x&&Array.isArray(x.departments)&&Array.isArray(x.secretariats)&&typeof x.version==='number'}
function applyData(x){DB=x;REMOTE=true;applyVersion();if(!document.getElementById('detail').classList.contains('hidden')&&LAST){const y=window.scrollY;REFRESH=true;try{LAST()}finally{REFRESH=false}window.scrollTo(0,y)}else init()}
(function(){try{const c=JSON.parse(localStorage.getItem('dbCache')||'null');if(okData(c)&&c.version>=DB.version){DB=c;REMOTE=true}}catch(e){}
if(!navigator.onLine&&!REMOTE)return;
fetch(DATA_URL+'?t='+Date.now(),{cache:'no-store'}).then(r=>r.ok?r.json():Promise.reject()).then(x=>{if(!okData(x)||x.version<DB.version)return;try{localStorage.setItem('dbCache',JSON.stringify(x))}catch(e){}if(JSON.stringify(x)!==JSON.stringify(DB)||!REMOTE)applyData(x)}).catch(()=>{})})();
init();


if('serviceWorker' in navigator&&location.protocol.startsWith('http')){addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}))}
(function(){var bar=document.getElementById('installBar'),go=document.getElementById('installGo'),x=document.getElementById('installX'),msg=document.getElementById('installMsg'),dp=null;
function dismissed(){try{return localStorage.getItem('pwaDismissed')==='1'}catch(e){return false}}
function standalone(){return matchMedia('(display-mode: standalone)').matches||navigator.standalone}
x.onclick=function(){bar.style.display='none';try{localStorage.setItem('pwaDismissed','1')}catch(e){}};
addEventListener('beforeinstallprompt',function(e){e.preventDefault();dp=e;if(!dismissed()&&!standalone())bar.style.display='flex'});
go.onclick=function(){if(!dp){msg.textContent='التثبيت مش متاح من المتصفح ده دلوقتي. من قائمة المتصفح اختار «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».';return}var ev=dp,res;try{res=ev.prompt()}catch(e){msg.textContent='مقدرناش نفتح نافذة التثبيت. جرّب من قائمة المتصفح ← تثبيت التطبيق.';return}dp=null;Promise.resolve(res).then(function(){return ev.userChoice}).then(function(c){bar.style.display='none';if(c&&c.outcome==='dismissed'){msg.textContent='التثبيت اتلغى. تقدر تجربه تاني من قائمة المتصفح.'}}).catch(function(){msg.textContent='مقدرناش نفتح نافذة التثبيت. جرّب من قائمة المتصفح ← تثبيت التطبيق.'})};
addEventListener('appinstalled',function(){bar.style.display='none'});
if(/iphone|ipad|ipod/i.test(navigator.userAgent)&&!standalone()&&!dismissed()){msg.textContent='للتثبيت: اضغط زر المشاركة ثم «إضافة إلى الشاشة الرئيسية»';go.style.display='none';bar.style.display='flex'}
})();

/* ---------- تفويض الأحداث ----------
   الصفحة مابتستخدمش أي onclick inline، فالسكربت بقى ملف خارجي وCSP بيمنع أي كود مدسوس. */
(function(){
  function run(el){
    const d = el.dataset, act = d.act;
    switch (act) {
      case 'view': return show(d.view);
      case 'home': return goHome();
      case 'folder': return fol(d.ctx, d.path);
      case 'back': return ctxBack(d.ctx);
      case 'entity': return entity(d.key, +d.index);
      case 'sub': return sub(d.k, d.w);
      case 'open': return openUrl(d.u);
      case 'pdf': return openPdf(el);
      case 'toggle': return togAct(el);
      case 'fb': return openFb(d.w);
      case 'admin': return openAdmin();
      case 'site': return openSite();
      case 'contact': return contactPanel();
    }
  }
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    if (el.tagName === 'A' && el.getAttribute('href')) return;
    e.preventDefault();
    run(el);
  });
  // صورة مش لاقية ملفها: بدّلها بالنسخة الاحتياطية (حدث error مابيتصعّدش، فبنسمعه في الالتقاط)
  document.addEventListener('error', (e) => {
    const el = e.target;
    if (el && el.tagName === 'IMG' && el.dataset.l && !el.dataset.f) picErr(el);
  }, true);
})();
