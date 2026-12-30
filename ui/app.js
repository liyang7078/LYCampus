
'use strict';
const APP_VER='0.4.54';
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)],v=s=>$('#'+s).value.trim(),E=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'})[x]),id=()=>crypto.randomUUID().replaceAll('-','').slice(0,14)
const art={jobs:'M3 4h18v16H3z M3 10h18 M10 10v10',position:'M12 2a10 10 0 1 0 .1 0 M16 8l-3 5-5 3 3-5z',edit:'M14 4H4v16h16V10 M10 14l1-4 8-8 3 3-8 8z',board:'M3 4h18v16H3z M9 4v16 M15 4v16',queue:'M3 11L21 3l-8 18-2-8z M11 13L21 3',settings:'M3 7h7m5 0h6M3 17h11m4 0h3M10 5h5v4h-5zM14 15h4v4h-4z',me:'M12 3a4 4 0 1 0 .1 0 M4 21v-2a8 6 0 0 1 16 0v2',ai:'M10 3l2.5 6.5L19 12l-6.5 2.5L10 21l-2.5-6.5L1 12l6.5-2.5zM19 2v6M16 5h6',file:'M5 2h10l4 5v15H5z M14 2v6h5M9 12h6M9 16h5',plus:'M12 4v16M4 12h16',down:'M6 10l6 6 6-6',close:'M5 5l14 14M19 5L5 19',right:'M4 12h16m-6-6 6 6-6 6'}
const ico=k=>`<svg viewBox="0 0 24 24"><path d="${art[k]}"/></svg>`,B=(t,a,c='',i='')=>`<button class="${c}" onclick="${E(a)}">${i?ico(i):''}${E(t)}</button>`,P=(t,a,i)=>B(t,a,'primary',i),L=(t,a)=>B(t,a,'link'),T=(t,c='')=>`<span class="badge ${c}">${E(t)}</span>`,card=s=>`<div class="card">${s}</div>`,row=(a,b='')=>`<div class="row"><div>${a}</div><div class="line">${b}</div></div>`,field=(t,k,x='',ph='')=>`<label>${E(t)}<input id="${k}" placeholder="${E(ph)}" value="${E(x)}"></label>`,area=(t,k,x='',n=4)=>`<label>${E(t)}<textarea id="${k}" rows="${n}">${E(x)}</textarea></label>`,opt=(k,t,a)=>`<option value="${E(k)}" ${k===a?'selected':''}>${E(t)}</option>`,title=(t,s,b='')=>`<div class="title">${row(`<h1>${t}</h1><p>${s}</p>`,b)}</div>`,empty=(h,p,b,i='file')=>`<article class="empty"><span class="icon">${ico(i)}</span><h2>${E(h)}</h2><p>${E(p)}</p><div class="line">${b}</div></article>`,safe=s=>{try{let u=new URL(s);if(u.protocol==='https:'&&!u.username&&!u.password)return u.href}catch{}return ''}
let host,saved,db,page,seq=0,calls=new Map(),timer,agent='',running=false,progress='',dirty=false
art.interview=art.ai;art.daily=art.file;art.lab=art.settings;art.skills=art.ai
art.delivery=art.queue;art.stats='M3 3v18h18M8 16v-5M13 16V6M18 16V9';art.rules=art.settings
const names={delivery:'投递首页',rules:'投递设置',stats:'投递分析',interview:'面试教练',daily:'日常跟进',jobs:'岗位筛选',position:'简历定位',edit:'简历制作',board:'投递看板',queue:'网申队列',lab:'测试区',me:'我的资料',afprofile:'网申档案',settings:'连接与设置',skills:'技能库'},brands={codebuddy:'CodeBuddy',codex:'Codex',claude:'Claude Code',gemini:'Gemini',dsh:'DeepSeek Harness'},stage=['待准备','待网申','草稿待核','已投递','笔试','面试','录用','已结束']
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
function blank(){return {profile:{},goals:{},cvs:[],board:[],queue:[],reviews:{},src:null,page:'jobs',directions:[],target:'',base:'',qq:''}}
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
host=await call('init');saved=host.state?JSON.parse(host.state):{mode:'mine',demo:fresh(),mine:blank(),agent:'',pro:false};agent=saved.agent;if(host.restore&&!saved.restoreSeen&&!host.lab){try{let z=JSON.parse(host.restore),m=saved.mine,facts={};for(let [k,n] of [['grad','毕业时间'],['major','专业'],['edu','学历'],['city','意向城市']])if(!m.goals[k]&&!m.profile[n]&&typeof z[k]==='string')facts[k]=z[k];if(Object.keys(facts).length&&!m.pending){m.pending={facts,from:'recover',dirs:[],material:'',reply:'截图中有上次的回答。确认后写入求职画像，或点不采用后重新访谈。'};m.page='position'}saved.restoreSeen=true}catch{}}
if(host.lab){saved.demo.page='delivery';saved.mode='demo';saved.agent=agent=''}else{let dlg=$('dialog');if(dlg&&!dlg._updHook){dlg._updHook=1;dlg.addEventListener('close',()=>setTimeout(flushUpdate,0));dlg.addEventListener('cancel',e=>{e.preventDefault();closeD()})}}await enter();setTimeout(()=>checkDownload(false,true,true),2000);setInterval(()=>checkDownload(false,true,true),300000);addEventListener('focus',()=>checkDownload(false,true,true))}
async function enter(){db=saved[saved.mode];normBoard(db);for(let j of db.board)if(j.sourceState&&j.note)j.note=j.note.replace(/^[A-Za-z]{6} · /,"平台记录 · ");if(!host.lab&&host.linked&&db.auto==null&&db.directions.length)db.auto=true;resetList();if(demo())setTable(sample.map((r,i)=>[...r,...(i?['https://example.org/'+i,i===2?'实习':'校招','2027届','长期']:['投递链接','招聘类型','毕业届别','截止日期'])]),['虚构校招表'],0);go(db.page||'jobs');if(!host.lab&&!host.test&&!demo()&&page==='delivery'&&!platformURL&&!loadingPortal&&!batch)setTimeout(()=>{if(page==='delivery'&&!platformURL&&!loadingPortal&&!batch&&!$('dialog').open)togglePortal(portalKey())},120);if(!demo()&&db.srcs?.length){try{await loadMerged(db.srcs,'',true);if(page==='jobs')go()}catch(e){db.srcs=null;await save();toast('上次合并的岗位表读取失败，请重新检查下载目录或导入。');if(page==='jobs')go()}}else if(!demo()&&db.src){try{await loadSheet(db.src,db.src.i)}catch(e){db.src=null;await save();toast('上次的岗位表读取失败，请重新导入。');if(page==='jobs')go()}}if(!host.lab&&!host.test&&!saved.checkupSeen){saved.checkupSeen=true;saved.wizardSeen=true;save();setTimeout(()=>openCheckup(true),500)}}
function busy(){if(live){toast('正在回复，可在对应对话里停止。');return true}if(screening){toast('正在本机筛选，请稍候。');return true}if(!running)return false;toast('请等本次任务返回后再切换。');return true}
async function changeMode(reset=false){if(live||batch)return toast('请先停止当前任务。');closePlatform();if(busy()||host.lab&&!reset)return;if(reset){if(!confirm('只重置虚构示例，不动个人空间，继续吗？'))return;saved.demo=fresh()}else saved.mode=demo()?'mine':'demo';stopQueue();pendingTransfer=null;statOffset=0;statQuery={};call('closeSite');call("closePeek");closeD();await enter();await save()}
function showFlow(){modal('工作台与 LYSKILL 分工', '<p>任一环节都可单独进入。底部对话按模块保存。点击助手名称可选用任务说明。适配包提供定位访谈与改稿指令。</p>'+[
['我的资料','保存档案、简历版本和附件。手写或导入简历均可。','me'],
['简历定位','模型提供有依据的方向，勾选后沿用到筛岗，也能直接进入简历制作按方向起稿。','position'],
['岗位筛选',host.linked?'本机筛岗模块已连接。按画像检查资格，结合方向和偏好排序。':'可手动查看原表。本空间未启用筛岗模块。','jobs'],
['简历制作','对话、诊断、分段修改和整版调整。确认后另存版本。','edit'],
['投递首页','从看板组织投递批次，独立打开网站。','delivery'],['投递设置','保存投递方案与提醒时间。','rules'],['投递分析','按日期、平台、进度查询和导出看板记录。','stats'],['投递看板','跟踪选中岗位、使用的简历和本人登记的进度。','board'],
['网申队列','按平台整理，用「打开登录浏览器」登录官网，再用「自动填写」按档案补空；提交和进度确认由本人完成。','queue'],
['日常跟进','按报名条件初筛，按截止日期倒计时跟进。','daily'],
['面试教练','八种练习、AI 点评、整理 STAR 故事和复盘。','interview']
].map(([n,t,k])=>'<div class="well mini">'+row('<b>'+n+'</b><p>'+t+'</p>',L('打开',`go('${k}')`))+'</div>').join(''))}
function shell(){document.body.dataset.font=saved.font||'normal';
let btn=k=>B(names[k],k==='delivery'?"enterPlatform()":`go('${k}')`,page===k?'active':'',k).replace('</button>',(k==='settings'&&updateDot?'<b class="updDot" title="发现新版本，点击查看">新</b>':'')+'</button>')
$('#side').innerHTML=`<div class="brand"><img src="LY.png" width="38" height="38" alt=LY>求职工作台</div><div class="cap">求职</div>${['position','jobs','edit','board','queue','daily','interview','skills'].map(btn).join('')}<div class="cap">平台投递</div>${['delivery','rules','stats'].map(btn).join('')}<div class="spacer"></div>${btn('me')}${btn('afprofile')}${btn('settings')}<small>LY　${APP_VER} 本机版</small>`
$('header').innerHTML=`<div class="line">${demo()?T('虚构示例','gold')+L('重置示例','changeMode(true)'):T('个人空间','green')}<small>${demo()?'仅本地演示，不调用模型':'保存在本机'}</small></div><div class="line">${!demo()&&typeof onboardHeadBtn==='function'?onboardHeadBtn():''}${fontMenu()}${host.lab?T('隔离测试 · 禁止实调','gold'):B(demo()?'切换到个人空间':'体验示例','changeMode()','tiny')}</div>`
}
function go(k=page){if(running||screening)return busy();if(typeof webPaneOn!=='undefined'&&webPaneOn)closeWeb();if(k!=='delivery'&&batch)batch.stop=true;if(k!=='delivery')expandedPortal=false;if(k==='delivery'&&platformURL&&hostnameKey(platformURL)!==portalKey())platformURL='';if(k==='edit')normalizeStudio();if(page==='queue'&&k!=='queue')stopQueue();closeD();page=k;db.page=k;if(k==='settings')updateDot=false;shell();dockSet(k);$('main').innerHTML=({delivery:deliveryHome,rules:deliveryRules,stats:deliveryStats,edit:revise,position:position,jobs:jobsView,board:board,queue:queue,me:profile,afprofile:afProfile,daily:daily,interview:interview,lab:labView,settings:settings,skills:skillLibrary})[k]();$('main').classList.toggle('boardPage',k==='board');if(typeof staleBanner==='function'){let _sb=staleBanner(k);if(_sb)$('main').insertAdjacentHTML('afterbegin',_sb)}if(k==='afprofile')loadAfProfile();if(k==='me'&&typeof syncMeArchive==='function')syncMeArchive();platformMount();if(k==='edit')retainReview();if(k==='rules')watchSettings();if(k==='interview')keepCoach(coachLog()[0]);if(k==='jobs'&&rows.length){paint();calculate()}if(k==='edit'&&db.cvs.length){let x=db.reviews[scopeKey()];if(x&&x.n>=0&&$('#which'))$('#which').value=String(x.n)}save();$('main').scrollTop=0;if(k==='settings'&&!host.lab&&!probed&&!probing)probeAgents(()=>{if(page==='settings'&&!busy()&&!$('dialog').open)go()});if(k==='queue'&&!host.lab)setTimeout(()=>afKick(false),60);if(k==='jobs')setTimeout(()=>{if(page==='jobs'&&!rows.length&&!(db&&db.src)&&!busySheet&&!window.obActive)needPack('sheet')},0);else if(k==='skills')setTimeout(()=>{if(page==='skills')needPack('any')},0)}
function settings(){return title('连接与设置','只用本地功能时，可以跳过所有连接。',B('新手引导','onboardHub()','soft')+B('环境自检','openCheckup()',"soft")+B('功能用不了？','whyUnavailable()')+B('查看功能分工','showFlow()')+B('测试区',"go('lab')",'soft'))+`<div class="two"><div>`+agentCard()+'<div class="gap">'+card('<h2>发送方式</h2><label><input type="checkbox" id="askEverySend" '+(saved.askEverySend?'checked':'')+' onchange="saved.askEverySend=this.checked;save()"> 对话发送前弹窗确认（默认关闭）</label><p class="mini">已启用原生会话续聊：对话记录保存在智能体会话里，只在首次或资料、任务说明更新时带入画像和最近对话。简历改稿与面试训练每次发送前仍会显示核对框。</p>')+'</div>'+`<div class="gap">`+moduleCard()+'<details class="gap"><summary>兼容旧版 JSON 适配包</summary>'+card(row('<h2>LYSKILL 工作台适配包</h2>',T(host.pack?'已连接':'选用','muted'))+`<p>由作者单独提供定位和改稿指令。选定后仅在个人空间发起时使用。请选择可信来源，指令会随授权材料交给所选智能体。旧版 Skill 目录无需移入。</p><div class="well gap">${E(host.pack||'未加载，仍可使用通用 AI 指令')}</div><div class="line gap">${B('选择适配包','pack(false)')}${host.pack?L('断开','pack(true)'):''}</div>`)+`</details></div></div><div>`+card('<h2>岗位表更新</h2>'+sourceBody())+`<div class="gap">`+card(`<h2>版本与更新</h2><p>当前版本 <b>${APP_VER}</b>。启动后会自动检测 GitHub 仓库 <code>liyang7078/LYCampus</code>，发现新版会弹窗提醒；也可以手动检查。</p><div class="line gap">${B('检查更新','checkUpdateNow(this)')}${B('打开发布页',"call('go','https://github.com/liyang7078/LYCampus/releases')")}</div><p class="mini">更新检测只读取仓库里的版本号，不上传任何个人资料。</p>`)+`</div>`+`<div class="gap">`+card(`<h2>资料和备份</h2><p>与 0.2 隔离，未额外加密。备份内可能含隐私与文档链接，请勿转发。</p><div class="well gap">${E(host.folder)}</div><div class="line gap">${B('打开目录',`call('dir')`)}${B('备份资料',`call('backup').then(x=>x&&toast('已备份'))`)}</div>`)+`</div></div></div>`}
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
