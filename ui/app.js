
'use strict';
const APP_VER='0.4.76';
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)],v=s=>$('#'+s).value.trim(),E=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'})[x]),id=()=>crypto.randomUUID().replaceAll('-','').slice(0,14)
const art={jobs:'M3 4h18v16H3z M3 10h18 M10 10v10',position:'M12 2a10 10 0 1 0 .1 0 M16 8l-3 5-5 3 3-5z',edit:'M14 4H4v16h16V10 M10 14l1-4 8-8 3 3-8 8z',board:'M3 4h18v16H3z M9 4v16 M15 4v16',queue:'M3 11L21 3l-8 18-2-8z M11 13L21 3',settings:'M3 7h7m5 0h6M3 17h11m4 0h3M10 5h5v4h-5zM14 15h4v4h-4z',me:'M12 3a4 4 0 1 0 .1 0 M4 21v-2a8 6 0 0 1 16 0v2',ai:'M10 3l2.5 6.5L19 12l-6.5 2.5L10 21l-2.5-6.5L1 12l6.5-2.5zM19 2v6M16 5h6',file:'M5 2h10l4 5v15H5z M14 2v6h5M9 12h6M9 16h5',plus:'M12 4v16M4 12h16',down:'M6 10l6 6 6-6',close:'M5 5l14 14M19 5L5 19',right:'M4 12h16m-6-6 6 6-6 6'}
const ico=k=>`<svg viewBox="0 0 24 24"><path d="${art[k]}"/></svg>`,B=(t,a,c='',i='')=>`<button class="${c}" onclick="${E(a)}">${i?ico(i):''}${E(t)}</button>`,P=(t,a,i)=>B(t,a,'primary',i),L=(t,a)=>B(t,a,'link'),T=(t,c='')=>`<span class="badge ${c}">${E(t)}</span>`,card=s=>`<div class="card">${s}</div>`,row=(a,b='')=>`<div class="row"><div>${a}</div><div class="line">${b}</div></div>`,field=(t,k,x='',ph='')=>`<label>${E(t)}<input id="${k}" placeholder="${E(ph)}" value="${E(x)}"></label>`,area=(t,k,x='',n=4)=>`<label>${E(t)}<textarea id="${k}" rows="${n}">${E(x)}</textarea></label>`,opt=(k,t,a)=>`<option value="${E(k)}" ${k===a?'selected':''}>${E(t)}</option>`,title=(t,s,b='')=>`<div class="title">${row(`<h1>${t}</h1><p>${s}</p>`,b)}</div>`,empty=(h,p,b,i='file')=>`<article class="empty"><span class="icon">${ico(i)}</span><h2>${E(h)}</h2><p>${E(p)}</p><div class="line">${b}</div></article>`,safe=s=>{try{let u=new URL(s);if(u.protocol==='https:'&&!u.username&&!u.password)return u.href}catch{}return ''}
function syncBtn(){return B('同步最新数据','syncNow()','soft','down')}
function syncNow(){if(demo()||host?.lab){toast('演练模式不读取考生工作目录。');return}syncPull(true)}
let host,saved,db,page,seq=0,calls=new Map(),timer,agent='',running=false,progress='',dirty=false
art.daily=art.file;art.lab=art.settings;art.skills=art.ai;art.interview='M21 12a8 8 0 0 1-8 8H4l3-4a8 8 0 1 1 14-4z'
art.delivery=art.queue;art.stats='M3 3v18h18M8 16v-5M13 16V6M18 16V9';art.rules=art.settings
const names={delivery:'投递首页',rules:'投递设置',stats:'投递分析',daily:'校招日报',interview:'面试教练',jobs:'岗位筛选',position:'简历定位',edit:'简历管理',board:'投递看板',queue:'网申队列',lab:'测试区',me:'我的资料',afprofile:'网申档案',settings:'连接与设置',skills:'技能库'},brands={codebuddy:'CodeBuddy',codex:'Codex',claude:'Claude Code',gemini:'Gemini',dsh:'DeepSeek Harness'},stage=['待准备','待网申','草稿待核','已投递','笔试','面试','录用','已结束']
// 0.4.73 · 面试教练板块重新上线（展示 LYSKILL-interview 的训练结果 / 建议 / 下次训练计划）
const PAGES=['position','edit','board','queue','daily','interview','delivery','rules','stats','me','afprofile','skills','settings','lab']
function normPage(k){return k==='jobs'?'board':(PAGES.includes(k)?k:'board')}
function call(op,arg=''){return new Promise((resolve,reject)=>{let id=++seq;calls.set(id,{resolve,reject});chrome.webview.postMessage({id,op,arg})})}
function toast(s){if($('dialog').open&&$('#err')){$('#err').textContent=s;return}clearTimeout(timer);$('#toast').hidden=false;$('#toast').textContent=s;timer=setTimeout(()=>$('#toast').hidden=true,3900)}
window.onunhandledrejection=e=>toast(e.reason?.message||String(e.reason));window.onerror=m=>toast(m)
function closeD(){incomingModules=null;$('dialog').close();$('dialog').innerHTML='';setTimeout(flushUpdate,0)}
function modal(t,s,actions=''){$('dialog').innerHTML=row('<h2>'+E(t)+'</h2>',B('关闭','closeD()','tiny','close'))+`<div class="gap">${s}</div><div id="err" class="mini" role="alert" aria-live="assertive"></div>`+(actions?`<div class="foot">${actions}</div>`:'');if(!$('dialog').open)$('dialog').showModal();$('dialog').scrollTop=0}
const demo=()=>saved.mode==='demo',cv=k=>db.cvs.find(x=>x.id===k),job=k=>db.board.find(x=>x.id===k),jn=x=>x.company+' · '+x.role
function rawPairs(j){return Array.isArray(j?.raw)?j.raw.filter(x=>Array.isArray(x)&&x.length>=2):[]}
function normBoard(space){
 if(!space||typeof space!=='object')return
 if(!Array.isArray(space.board))space.board=[]
 for(let j of space.board){
  if(!j||typeof j!=='object')continue
  if(!Array.isArray(j.raw))j.raw=[]
  if(typeof j.match!=='string')j.match=j.match==null?'':(j.match?String(j.match):'')
  if(j.events!=null&&!Array.isArray(j.events))j.events=[]
  let n=Number(j.status);j.status=Number.isFinite(n)?Math.max(0,Math.min(7,n)):0
  for(let k of ['company','role','city','url','jd','note','kind','site','due','follow','id'])if(j[k]==null)j[k]=''
 }
 if(!Array.isArray(space.queue))space.queue=[]
 space.queue=space.queue.filter(x=>typeof x==='string')
}
function blank(){return {profile:{},goals:{},cvs:[],board:[],queue:[],src:null,page:'board',directions:[],target:'',base:'',qq:''}}
const sample=[['单位','岗位','工作地点','学历','专业','招聘要求','平台'],['北原集团','财务管培生','上海','本科','财务管理、会计','核对票据和台账，协助月度报销资料整理。','示例校招平台'],['海州制造','成本会计','杭州','本科','财务、会计','整理成本数据，核对原始凭证。','示例校招平台'],['明溪科技','数据运营','深圳','本科','统计、管理类','使用 Excel 维护数据，协助制作周报。','企业自建站'],['云泽能源','资金助理','上海','本科','会计、金融','协助整理收付款资料，跟进差异。','企业自建站'],['远林商贸','审计助理','杭州','本科','审计、财务','复核票据及流程。','示例校招平台'],['晴川数字','活动运营','南京','不限','不限','维护报名清单，协助组织活动。','企业自建站']]
const sentence='参加学院活动，帮忙整理发票和报销材料。',newText='整理学院活动报销材料，逐张对照发票金额与登记表，并将差异交给负责人核实。'
function fresh(){
let d=blank();d.page='edit';d.base='original';d.profile={姓名:'林禾',专业:'财务管理',学历:'本科',邮箱:'lin@example.com',毕业院校:'北原大学'}
d.cvs=[{id:d.base,name:'财务通用版 V1',text:`林禾  ·  财务管理\n教育背景\n北原大学　财务管理本科　2023.09 – 2027.06\n校园经历\n学院学生会  /  活动组成员\n${sentence}\n用 Excel 汇总各组的物资申领清单。\n项目经历\n财务分析课程项目  /  数据整理\n整理样本公司的年报数据，按年度汇总收入与成本。\n技能与证书\nExcel 数据透视表、基础函数，大学英语四级。`}]
d.board=sample.slice(1,3).map((r,i)=>({id:'demo'+i,company:r[0],role:r[1],city:r[2],jd:r[5],site:r[6],cv:d.base,status:1,rev:0,url:''}));d.target=d.board[0].id;return d}
let saveTimer=null,saveRunning=null,saveWaiters=[]
function save(){dirty=true;return new Promise((res,rej)=>{saveWaiters.push({res,rej});if(saveRunning)return;if(saveTimer)clearTimeout(saveTimer);saveTimer=setTimeout(()=>{saveTimer=null;runSave()},800)})}
async function runSave(){if(saveRunning)return
 while(saveWaiters.length){let batch=saveWaiters;saveWaiters=[]
  try{saveRunning=call('save',JSON.stringify(saved));await saveRunning;dirty=false;batch.forEach(w=>w.res())}
  catch(e){batch.forEach(w=>w.rej(e));saveWaiters.forEach(w=>w.rej(e));saveWaiters=[];return}
  finally{saveRunning=null}}}
async function boot(){
if(!window.chrome?.webview){$('main').textContent='请从解压目录运行 LYCampus.exe。';return}
chrome.webview.addEventListener('message',e=>{if(e.data.update){onUpdate(e.data.update);return}if(e.data.platformAddress){addressUpdate(e.data);return}if(e.data.token){agentProgress(e.data);return}let {id,value,error}=e.data,p=calls.get(id);if(p){calls.delete(id);error?p.reject(Error(error)):p.resolve(value)}})
host=await call('init');saved=host.state?JSON.parse(host.state):{mode:'mine',demo:fresh(),mine:blank(),agent:'',pro:false};agent=saved.agent;
if(host.lab){saved.demo.page='delivery';saved.mode='demo';saved.agent=agent=''}else{let dlg=$('dialog');if(dlg&&!dlg._updHook){dlg._updHook=1;dlg.addEventListener('close',()=>setTimeout(flushUpdate,0));dlg.addEventListener('cancel',e=>{e.preventDefault();closeD()})}}await enter();addEventListener('focus',()=>{syncPull(false);if(page==='edit'&&typeof cvInboxLoad==='function')cvInboxLoad()});setTimeout(()=>syncPull(false,true),800)}
let lastSyncSha='',syncState=null;
async function syncPull(manual,force){
 if(demo()||host?.lab)return;
 try{let r=await call('syncPull');if(!r?.ok){if(manual)toast(r?.reason||'未找到考生工作目录');return}
 syncState=r;let sha=(r.eventsSha||'')+'|'+strFp(r.ledger)+'|'+strFp(r.profile)+'|'+strFp(r.cards)+'|'+strFp(r.materials)+'|'+strFp(r.daily)+'|'+strFp(JSON.stringify(r.coach||[]));
 if(!manual&&!force&&sha===lastSyncSha)return;lastSyncSha=sha;
 let n=0;
 if(r.ledger&&typeof importTrackText==='function')n=await importTrackText(r.ledger,true);
 lyNoteOf(r);
 if(manual)toast('已同步最新数据：'+r.workdir+(n?'（台账刷新 '+n+' 条）':''));
 if(!$('dialog').open&&['position','edit','board','queue','daily','interview','settings'].includes(page))go();
 }catch(e){if(manual)toast('同步失败：'+e.message)}
}
// 0.4.71 · 技能写文件兜底：除事件 sha 外，再比受管文件正文指纹（技能漏发事件也能刷新）
let lyNote=null;
function strFp(s){s=String(s||'');let h=2166136261>>>0;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)>>>0}return s.length.toString(36)+'.'+(h>>>0).toString(36)}
// 0.4.71 · 读 origin=lyskill 的同步事件，出「LYSKILL 刚写入」横幅（点知道了才记已读）
function lyNoteOf(r){
 let ev=((r&&r.events)||[]).filter(x=>x&&x.origin==='lyskill'),items=[],seen={},ts='';
 if(ev.length){let t=String(ev[ev.length-1].ts||'');if(t&&t>((db&&db.lySeen)||'')){ts=t;ev.slice(-12).reverse().forEach(x=>{let a=String(x.artifact||'');if(a&&!seen[a]){seen[a]=1;items.push({artifact:a,skill:String(x.skill||''),ts:String(x.ts||'')})}})}}
 let cur={profile:strFp(r.profile),cards:strFp(r.cards),materials:strFp(r.materials),daily:strFp(r.daily)};
 let old=db&&db.lyFp;
 if(db&&!old){db.lyFp=cur;save()}
 else if(old){let nm={profile:'我的画像.md',cards:'岗位方向卡.json',materials:'素材池.md',daily:'我的日报.md'};['profile','cards','materials','daily'].forEach(k=>{if(cur[k]!==old[k]&&!seen[nm[k]])items.push({artifact:nm[k],skill:'',ts:'',det:1})})}
 if(!items.length){lyNote=null;return}
 let key=(ts||'det')+'|'+JSON.stringify(cur);
 if(lyNote&&lyNote.key===key)return
 lyNote={ts:ts,key:key,cur:cur,items:items.slice(0,5)}
}
function lyBanner(pg){
 if(demo()||host.lab||!lyNote)return ''
 if(!['position','edit','board','queue','daily','interview','me','stats','afprofile'].includes(pg))return ''
 let det=lyNote.items.some(x=>x.det)
 let its=lyNote.items.map(x=>E(x.artifact)).join('、'),sk=lyNote.items.map(x=>x.skill).filter((v,i,a)=>v&&a.indexOf(v)===i).join(' / ')
 return '<div class="staleBar lyBar"><div class="staleRow"><b>'+(det?'检测到文件更新':'LYSKILL 刚写入')+'</b>：'+its+(sk?'（'+E(sk)+'）':'')+' '+B('查看','lyNoteGo()')+B('知道了','lyNoteOk()')+'</div></div>'
}
function lyNoteGo(){
 let a=String((lyNote&&lyNote.items[0]||{}).artifact||'')
 if(/投递|台账/.test(a))go('board')
 else if(/简历|\.docx|\.pdf|\.txt|求职材料/.test(a))go('edit')
 else if(/日报/.test(a))go('daily')
 else if(/画像|方向卡|素材|定位/.test(a))go('position')
 else{toast('已同步。');lyNoteOk()}
}
function lyNoteOk(){if(lyNote&&db){if(lyNote.ts)db.lySeen=lyNote.ts;if(lyNote.cur)db.lyFp=lyNote.cur;lyNote=null;save();go()}}

async function syncBind(){
 try{let r=await call('syncBind');if(r?.ok){lastSyncSha='';syncState=r;await syncPull(true);toast('已绑定考生工作目录：'+r.workdir)}}
 catch(e){toast(e.message)}
}
async function enter(){db=saved[saved.mode];normBoard(db);for(let j of db.board)if(j.sourceState&&j.note)j.note=j.note.replace(/^[A-Za-z]{6} · /,"平台记录 · ");resetList();go(normPage(db.page));if(!host.lab&&!host.test&&!demo()&&page==='delivery'&&!platformURL&&!loadingPortal&&!batch)setTimeout(()=>{if(page==='delivery'&&!platformURL&&!loadingPortal&&!batch&&!$('dialog').open)togglePortal(portalKey())},120);if(!host.lab&&!host.test&&!saved.checkupSeen){saved.checkupSeen=true;saved.wizardSeen=true;save()}}
function busy(){if(live){toast('正在回复，可在对应对话里停止。');return true}if(screening){toast('正在本机筛选，请稍候。');return true}if(!running)return false;toast('请等本次任务返回后再切换。');return true}
async function changeMode(reset=false){if(live||batch)return toast('请先停止当前任务。');closePlatform();if(busy()||host.lab&&!reset)return;if(reset){if(!confirm('只重置虚构示例，不动个人空间，继续吗？'))return;saved.demo=fresh()}else saved.mode=demo()?'mine':'demo';stopQueue();pendingTransfer=null;statOffset=0;statQuery={};call('closeSite');call("closePeek");closeD();await enter();await save()}
function showFlow(){modal('工作台与 LYSKILL 分工', '<p>工作台收敛为 LYSKILL 数据看板：定位、改稿、筛岗由 LYSKILL 在外部智能体完成，结果自动同步到对应板块展示；「连接与设置」支持大模型 API 直连（网申难站点字段识别，只送字段标签）与可选 CLI 接入。</p>'+[
 ['我的资料','保存档案、简历版本和附件。手写或导入简历均可。','me'],['简历定位','展示 LYSKILL 定位完成后写入的画像、方向卡与素材池；改目标或画像会写回本地文件。','position'],
['简历管理','选目标岗位与底稿，预览、手动修改正文、排版导出；版本库统一管理，供网申填写复用。','edit'],
['投递首页','从看板组织投递批次，独立打开网站。','delivery'],['投递设置','保存投递方案与提醒时间。','rules'],['投递分析','按日期、平台、进度查询和导出看板记录。','stats'],['投递看板','与 LYSKILL 投递台账 17 列同构；只筛选已入库岗位，不读取校招母库。','board'],
['网申队列','按平台整理，先过 G0 硬闸，再用「打开登录浏览器」登录官网、「自动填写」按档案补空；提交和进度确认由本人完成。','queue'],
['校招日报','展示 LYSKILL 写入考生工作目录的《我的日报.md》，并按报名条件初筛与截止倒计时。','daily']
].map(([n,t,k])=>'<div class="well mini">'+row('<b>'+n+'</b><p>'+t+'</p>',L('打开',`go('${k}')`))+'</div>').join(''))}
function shell(){document.body.dataset.font=saved.font||'normal';
let btn=k=>B(names[k],k==='delivery'?"enterPlatform()":`go('${k}')`,page===k?'active':'',k).replace('</button>',(k==='settings'&&updateDot?'<b class="updDot" title="发现新版本，点击查看">新</b>':'')+'</button>')
$('#side').innerHTML=`<div class="brand"><img src="LY.png" width="38" height="38" alt=LY>求职工作台</div><div class="cap">网申求职</div>${['position','edit','board','queue','daily','interview'].map(btn).join('')}<div class="cap">平台投递</div>${['delivery','rules','stats'].map(btn).join('')}<div class="cap">技能</div>${btn('skills')}<div class="spacer"></div>${btn('me')}${btn('afprofile')}${btn('settings')}<small>LY　${APP_VER} 本机版</small>`
$('header').innerHTML=`<div class="line">${demo()?T('虚构示例','gold')+L('重置示例','changeMode(true)'):T('个人空间','green')}<small>${demo()?'仅本地演示，不调用模型':'保存在本机'}</small></div><div class="line">${!demo()&&typeof onboardHeadBtn==='function'?onboardHeadBtn():''}${fontMenu()}${host.lab?T('隔离测试 · 禁止实调','gold'):B(demo()?'切换到个人空间':'体验示例','changeMode()','tiny')}</div>`
}
function go(k=page){k=normPage(k);if(running||screening)return busy();if(typeof webPaneOn!=='undefined'&&webPaneOn)closeWeb();if(k!=='delivery'&&batch)batch.stop=true;if(k!=='delivery')expandedPortal=false;if(k==='delivery'&&platformURL&&hostnameKey(platformURL)!==portalKey())platformURL='';if(k==='edit')normalizeStudio();if(page==='queue'&&k!=='queue')stopQueue();closeD();page=k;db.page=k;if(k==='settings')updateDot=false;shell();dockSet(k);$('main').innerHTML=({delivery:deliveryHome,rules:deliveryRules,stats:deliveryStats,edit:revise,position:position,board:board,queue:queue,interview:interview,me:profile,afprofile:afProfile,daily:daily,lab:labView,settings:settings,skills:skillLibrary})[k]();$('main').classList.toggle('boardPage',k==='board');$('main').classList.toggle('setPage',k==='settings');if(typeof staleBanner==='function'){let _sb=staleBanner(k);if(_sb)$('main').insertAdjacentHTML('afterbegin',_sb)}if(typeof gapBanner==='function'){let _gb=gapBanner(k);if(_gb)$('main').insertAdjacentHTML('afterbegin',_gb)}if(typeof lyBanner==='function'){let _lb=lyBanner(k);if(_lb)$('main').insertAdjacentHTML('afterbegin',_lb)}if(typeof gapIntro==='function')setTimeout(()=>{if(page===k)gapIntro(k)},80);if(k==='afprofile')loadAfProfile();if(k==='settings'&&!apiLoaded&&typeof apiLoad==='function')apiLoad().then(()=>{if(page==='settings'&&!busy()&&!$('dialog').open)go()});if(k==='daily'&&typeof loadDailyDoc==='function')loadDailyDoc();if(k==='me'&&typeof syncMeArchive==='function')syncMeArchive();platformMount();if(k==='rules')watchSettings();save();$('main').scrollTop=0;if(k==='settings'&&!host.lab&&!probed&&!probing)probeAgents(()=>{if(page==='settings'&&!busy()&&!$('dialog').open&&apiEdit===null)go()});if(k==='queue'&&!host.lab)setTimeout(()=>afKick(false),60);if(k==='edit')setTimeout(()=>{if(page==='edit'&&typeof cvInboxLoad==='function')cvInboxLoad()},0);if(k==='skills')setTimeout(()=>{if(page==='skills')needPack('any')},0)}
// 0.4.66 · 大模型 API 直连：默认只列已保存配置，点「添加」才展开表单（支持多组切换）
let apiCfg=null,apiLoaded=false,apiEdit=null; // apiEdit: null=不显示表单 / ''=新增 / id=编辑
async function apiLoad(){try{apiCfg=await call('apiConfigGet')}catch(e){apiCfg={}}apiEdit=null;apiLoaded=true}
function apiStart(id){apiEdit=id||'';go()}
function apiCancel(){apiEdit=null;go()}
function apiCard(){
 let c=apiCfg||{},list=Array.isArray(c.profiles)?c.profiles:[],cur=c.activeId||'';
 let body='';
 if(apiEdit!==null){
  let isNew=apiEdit==='',p=isNew?{}:(list.find(x=>x.id===apiEdit)||{});
  body='<div class="apiForm"><div class="apiFormHead"><b>'+(!isNew?'编辑配置：'+E(p.name||p.model||p.id||''):'添加一组 API 配置')+'</b><small>配置只保存在本机，API Key 不明文显示，也不会上传。</small></div>'+
   '<div class="apiFields">'+
   '<label>名称<span class="apiHint">自己认得出就行</span><input id="apiName" placeholder="例如 DeepSeek / 混元 / 通义千问" value="'+E(p.name||'')+'"></label>'+
   '<label>模型名<span class="apiHint">模型 ID</span><input id="apiModel" placeholder="例如 deepseek-flash" value="'+E(p.model||'')+'"></label>'+
   '<label class="apiWide">Base URL<input id="apiBase" placeholder="例如 https://api.deepseek.com" value="'+E(p.baseUrl||'')+'"></label>'+
   '<label class="apiWide">API Key<input type="password" id="apiKey" placeholder="'+(!isNew&&p.hasKey?'已保存（尾号 '+E(p.keyTail||'')+'，留空不改）':'粘贴 API Key')+'"></label>'+
   '</div><div class="line gap apiFormActs">'+B('保存这组配置','apiSave()','cta')+B('取消','apiCancel()','soft')+'</div></div>';
 }else if(list.length){
  body='<div class="apiList">'+list.map(x=>{
   let on=x.id===cur;
   let acts=on?B('测试连接','apiTest()','soft'):B('设为当前',"apiPick('"+E(x.id)+"')",'soft');
   acts+=B('编辑',"apiStart('"+E(x.id)+"')",'soft')+L('删除',"apiDel('"+E(x.id)+"')");
   return '<div class="apiRow'+(on?' on':'')+'"><div class="apiMeta"><b>'+E(x.name||x.model||x.id)+'</b>'+(on?T('当前使用','green'):'')+'<small>'+E((x.baseUrl||'未填 Base URL')+(x.model?' · '+x.model:''))+' · '+(x.hasKey?'密钥尾号 '+E(x.keyTail||''):'未保存密钥')+'</small></div><div class="line apiActs">'+acts+'</div></div>';
  }).join('')+'</div>'+
  '<div class="line gap">'+B('＋ 添加一组配置','apiStart(\'\')','soft')+'</div>';
 }else{
  body='<div class="well apiEmpty"><span>还没有添加 API 配置。用于网申难站点的字段识别，只发送字段标签与选项文本，不发送档案真值。</span>'+B('＋ 添加 API 配置','apiStart(\'\')','cta')+'</div>';
 }
 return card(row('<h2>大模型 API 直连（可选 · 无需装 CLI）</h2>',list.length?T('已配置 '+list.length+' 组',cur?'green':'muted'):T('未配置','muted'))+
  '<p class="mini">支持 OpenAI 兼容接口（DeepSeek / 混元 / DashScope / OpenAI 等），可保存多组配置随时切换。仅用于网申难站点字段识别；密钥只保存在本机。</p>'+
  body+
  (apiEdit===null?'<details class="gap"><summary>怎么获取 Base URL / API Key / 模型名</summary><div class="well mini">'+
   '<div><b>① 创建 API Key</b>：到对应平台的 API 控制台创建并复制（一般以 sk- 开头）。例：DeepSeek 开放平台 <code>platform.deepseek.com/api_keys</code>。</div>'+
   '<div class="gap"><b>② Base URL</b>：填该平台接入文档给出的「OpenAI 兼容」地址。例（DeepSeek 官方文档）：<code>https://api.deepseek.com</code>；通义千问 / 混元 / OpenAI 等以各自控制台接入文档为准。</div>'+
   '<div class="gap"><b>③ 模型名</b>：填文档里的模型 ID。例（DeepSeek）：<code>deepseek-flash</code> 或 <code>deepseek-v4-pro</code>。</div>'+
   '<div class="gap">保存后点「测试连接」，返回 OK 即通。</div>'+
  '</div></details>':''))
}
async function apiSave(){
 let id=apiEdit?apiEdit:'';
 let d={id:id,name:($('apiName')||{}).value||'',baseUrl:($('apiBase')||{}).value||'',apiKey:($('apiKey')||{}).value||'',model:($('apiModel')||{}).value||''};
 try{apiCfg=await call('apiConfigSet',JSON.stringify(d));apiEdit=null;go();toast('API 配置已保存到本机。')}catch(e){toast(e.message)}
}
async function apiPick(id){
 try{apiCfg=await call('apiConfigSet',JSON.stringify({action:'select',id:id}));apiEdit=null;go();toast('已切换当前 API 配置。')}catch(e){toast(e.message)}
}
async function apiTest(){
 try{let r=await call('apiProbe');toast(r&&r.ok?'API 连接正常（回复：'+r.reply+'）':'API 连接失败：'+(r&&r.reason||'未知原因'))}catch(e){toast(e.message)}
}
async function apiDel(id){
 let pid=id||(apiCfg&&apiCfg.activeId)||'';
 if(!pid)return;
 try{apiCfg=await call('apiConfigSet',JSON.stringify({action:'delete',id:pid}));if(apiEdit===pid)apiEdit=null;go();toast('已删除这组配置。')}catch(e){toast(e.message)}
}
function packCard(){
 let inst=(typeof skillList==='function')?skillList():[],total=(typeof SKILL_ALL!=='undefined')?SKILL_ALL.length:13;
 let miss=(typeof SKILL_ALL!=='undefined')?SKILL_ALL.filter(k=>!inst.some(x=>x.toLowerCase()===k.toLowerCase())):[];
 let body;
 if(demo())body='<p class="mini">当前是示例空间；切换到个人空间后可导入考生版 ZIP。</p>';
 else if(inst.length)body='<p class="mini">已找到 <b>'+inst.length+' / '+total+'</b> 项：'+E(inst.map(k=>typeof skillLabel==='function'?skillLabel(k):k).join('、'))+'</p>'+
  (miss.length?'<p class="mini">未安装：'+E(miss.map(k=>typeof skillLabel==='function'?skillLabel(k):k).join('、'))+'</p>':'');
 else body='<div class="warn">还没有找到 LYSKILL 考生版技能，各板块目前使用内置提示词。</div>';
 let acts=demo()?B('切换到个人空间','changeMode()','cta'):(P('导入考生版 ZIP','readModules()')+B('去技能库',"go('skills')",'soft'));
 return card(row('<h2>技能包导入 '+T(inst.length?inst.length+' / '+total+' 已装':'未安装',inst.length?(miss.length?'gold':'green'):'muted')+'</h2>',acts)+
  body+'<p class="mini">只扫描 LYSKILL 考生版（12 个 LYSKILL 技能 + 辅助填表，共 13 项）；本机导入优先，外部智能体已装目录只读不复制，产物自动同步到对应板块。</p>'+
  (demo()?'':'<div class="line gap">'+B('重新扫描','rescanSkills()','soft')+B('添加扫描目录','addSkillSource()','soft')+'</div>'))
}
function settings(){
 let mid=card('<h2>看板数据来源</h2><p class="mini">工作台只读考生工作目录里的 LYSKILL 定稿产物，不读取校招母库全量表。</p><div class="well gap"><div>真源根：<b>'+E(syncState?.workdir||'未绑定（自动查找桌面「我的工作目录」）')+'</b></div><div>投递台账：我的投递.csv（17 列）　·　校招日报：我的日报.md</div><div>定位成果：我的画像.md / 岗位方向卡.json / 素材池.md</div></div><div class="line gap">'+syncBtn()+B('绑定考生工作目录','syncBind()','soft')+'</div>')+
  card('<h2>发送方式</h2><label><input type="checkbox" id="askEverySend" '+(saved.askEverySend?'checked':'')+' onchange="saved.askEverySend=this.checked;save()"> 对话发送前弹窗确认（默认关闭）</label><p class="mini">已启用原生会话续聊：对话记录保存在智能体会话里，只在首次或资料、任务说明更新时带入资料与最近对话。</p>')+
  card('<h2>版本与更新</h2><p>当前版本 <b>'+APP_VER+'</b>。启动后会自动检测 GitHub 仓库 <code>liyang7078/LYCampus</code>，发现新版会弹窗提醒；也可以手动检查。</p><div class="line gap">'+B('检查更新','checkUpdateNow(this)')+B('打开发布页',"call('go','https://github.com/liyang7078/LYCampus/releases')")+'</div><p class="mini">更新检测只读取仓库里的版本号，不上传任何个人资料。</p>')+
  card('<h2>资料和备份</h2><p>与 0.2 隔离，未额外加密。备份内可能含隐私与文档链接，请勿转发。</p><div class="well gap">'+E(host.folder)+'</div><div class="line gap">'+B('打开目录',"call('dir')")+B('备份资料',"call('backup').then(x=>x&&toast('已备份'))")+B('绑定考生工作目录','syncBind()','soft')+'</div>');
 let map=(typeof skillMapCard==='function'?skillMapCard():'')+moduleCard();
 let legacy='<details class="gap"><summary>兼容旧版 JSON 适配包</summary>'+card(row('<h2>LYSKILL 工作台适配包</h2>',T(host.pack?'已连接':'选用','muted'))+'<p>由作者单独提供定位和改稿指令。选定后仅在个人空间发起时使用。请选择可信来源，指令会随授权材料交给所选智能体。旧版 Skill 目录无需移入。</p><div class="well gap">'+E(host.pack||'未加载，仍可使用通用 AI 指令')+'</div><div class="line gap">'+B('选择适配包','pack(false)')+(host.pack?L('断开','pack(true)'):'')+'</div>')+'</details>';
 return title('连接与设置','接好智能体、技能包和 API；只用本地功能时可以跳过连接。',B('新手引导','onboardHub()','soft')+B('环境自检','openCheckup()','soft')+B('功能用不了？','whyUnavailable()','soft')+B('查看功能分工','showFlow()','soft')+B('测试区',"go('lab')",'soft'))+
  '<div class="setTop">'+agentCard()+packCard()+'</div>'+
  '<div class="gap">'+apiCard()+'</div>'+
  '<div class="setGrid gap">'+mid+'</div>'+
  '<div class="setGrid2 gap">'+map+'</div>'+
  legacy+
  '<div class="gap">'+(typeof serviceCard==='function'?serviceCard():'')+'</div>';
}
async function pack(off){host.pack=off?(await call('eject'),''):await call('pack');host.terms=await call('terms');dropRank();go()}
async function localFile(key){
let total=0,parts=[],size;do{let d=await call('chunk',key+':'+total),x=atob(d.bytes),b=new Uint8Array(x.length);for(let i=0;i<x.length;i++)b[i]=x.charCodeAt(i);parts.push(b);total+=b.length;size=d.size;if(!b.length&&total<size)throw Error('读取中断')}while(total<size);return new Response(new Blob(parts))}

// 0.4.26 · 更新检测：自动检测 GitHub 仓库（liyang7078/LYCampus），发现新版弹窗提醒
// 0.4.48 · 发现新版时「连接与设置」常驻红点，进入设置或手动确认已是最新后清除
let updateShown='',pendingUpdate=null,updateDot=false;
function flushUpdate(){if(!pendingUpdate||$('dialog').open)return;let u=pendingUpdate;pendingUpdate=null;updateModal(u)}
function cmpVer(a,b){let x=String(a||'').replace(/^v/i,'').split('.').map(n=>parseInt(n,10)||0),y=String(b||'').replace(/^v/i,'').split('.').map(n=>parseInt(n,10)||0);for(let i=0;i<4;i++){let d=(x[i]||0)-(y[i]||0);if(d)return d}return 0}
function onUpdate(u){if(!u||!u.newer)return;if(cmpVer(u.latestClean||u.latest,APP_VER)<=0)return;updateDot=true;if(updateShown===String(u.latestClean||u.latest)){shell();return}updateShown=String(u.latestClean||u.latest);if($('dialog').open){shell();pendingUpdate=u;return}updateModal(u);shell()}
function updateNoteHtml(note){let lines=String(note||'').split(/\r?\n/).map(s=>s.trim()).filter(Boolean);if(!lines.length)return '';return '<ul class="updNote">'+lines.map(s=>'<li>'+E(s.replace(/^[-*·]\s*/,''))+'</li>').join('')+'</ul>'}
function updateModal(u){
 if($('dialog').open){pendingUpdate=u;return}
 let dl=u.setup||u.page||'https://github.com/liyang7078/LYCampus/releases';
 modal('发现新版本 '+(u.latestClean||u.latest),'<p>当前版本 <b>'+E(u.current||APP_VER)+'</b>，GitHub 仓库已发布 <b>'+E(u.latestClean||u.latest)+'</b>。</p>'+updateNoteHtml(u.note)+'<p class="mini">仓库：github.com/liyang7078/LYCampus　·　检测时间 '+E(u.checkedAt||'')+'</p><p class="mini">下载新版安装包后直接安装即可，原有资料与旧版本都会保留。</p>',
  B('稍后提醒','closeD()')+'<button type="button" class="primary" data-dl="'+E(dl)+'" onclick="openUpdate(this.dataset.dl)">前往下载新版</button>'+L('打开发布页',"call('go','"+E(u.page||'https://github.com/liyang7078/LYCampus/releases')+"')"))
}
function openUpdate(url){if(!url)return toast('还没有下载地址。');call('go',url).catch(e=>toast('打不开下载页：'+e.message))}
async function checkUpdateNow(btn){
 if(btn){btn.disabled=true;btn.textContent='正在检查更新…'}
 try{
  let r=await call('updateCheck');
  if(r&&r.newer){updateShown='';onUpdate(r)}
  else if(r&&r.ok){updateDot=false;shell();toast(r.offline?'当前版本 '+APP_VER+'（测试环境不联网检查）。':'已是最新版本 '+(r.current||APP_VER)+'。')}
  else toast('检查更新失败：'+((r&&r.error)||'网络不可用'));
  if(page==='settings'&&!$('dialog').open&&!r?.newer)go();
 }catch(e){toast('检查更新失败：'+e.message)}
 finally{if(btn){btn.disabled=false;btn.textContent='检查更新'}}
}
