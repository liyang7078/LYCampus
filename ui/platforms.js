'use strict'
let platformURL='',portalFrame=0,batch=null,selectedSheet=[],sessionSpace=null
const platformNames=visiblePlatforms // 0.4.43 只见用户可见平台；portals 仍保留全部配置
const portalKey=()=>platformNames.includes(db.portalChoice)?db.portalChoice:platformNames.includes(plan().portal)?plan().portal:platformNames[0]
const searchTabs=new Map()
let activeSlot='search',loadingPortal=false,portalEpoch=0,expandedPortal=false,observedAddress='',taskKey='',resumeReading=null
let webPaneOn=false,webPaneCur='',webPaneEpoch=0,webFitMark=''
function hostText(u){try{return new URL(u).hostname}catch{return ''}}
function ensureWebPane(){
 if($('#webPane'))return
 let d=document.createElement('div');d.id='webPane';d.hidden=true
 d.innerHTML='<div class="webBar"><div class="line webNav">'+
  '<button type="button" class="tiny" title="上一页" aria-label="上一页" onclick="webNav(\'back\')">←</button>'+
  '<button type="button" class="tiny" title="下一页" aria-label="下一页" onclick="webNav(\'forward\')">→</button>'+
  '<button type="button" class="tiny" title="刷新" aria-label="刷新" onclick="webNav(\'reload\')">↻</button>'+
  '<b>工作台内置网页</b><small id="webHost" title=""></small>'+
  '<button type="button" class="tiny" onclick="closeWeb()">关闭网页</button>'+
  '</div><div class="line webAddr"><input id="webUrl" type="text" spellcheck="false" autocomplete="off" aria-label="网页地址" placeholder="粘贴 https:// 网页链接后回车" onkeydown="if(event.key===\'Enter\'&&!event.isComposing)webGo()">'+
  '<button type="button" class="tiny primary" onclick="webGo()">打开</button></div></div>'+
  '<div id="webSite"><p class="mini">正在打开网页…</p></div>'
 document.body.appendChild(d)
}
function webAddressShow(u){
 let hn=hostText(u);let h=$('#webHost');if(h){h.textContent=hn||'未打开';h.title=u||''}
 let i=$('#webUrl');if(i&&document.activeElement!==i)i.value=u||''
}
function openWeb(url){
 let u=safe(url);if(!u)return toast('仅支持完整的 HTTPS 网页链接。')
 if(demo())return toast('示例不访问官网。')
 if(page==='delivery'&&batch)return toast('本轮投递进行中，结束后再打开官网。')
 ensureWebPane()
 let p=$('#webPane');p.hidden=false
 webPaneOn=true;webPaneCur=u;webPaneEpoch++;webFitMark=''
 webAddressShow(u)
 if(!$('#webSite'))return
 $('#webSite').innerHTML='<p class="mini">正在工作台内打开 '+E(u)+' …</p>'
 webFrameFit()
 return call('platform',JSON.stringify({op:'open',url:u,slot:'web'})).then(ok=>{
  if(!ok){hideWeb();return toast('网页没有打开，请检查链接后重试。')}
  let s=$('#webSite');if(s)s.innerHTML=''
  webFrameFit()
  return true
 },e=>{hideWeb();toast(e.message)})
}
function hideWeb(){
 let p=$('#webPane');if(p)p.hidden=true
 if(webPaneOn)call('platformRect','').catch(()=>{})
 webPaneOn=false;webPaneCur='';webFitMark='';webPaneEpoch++
}
function closeWeb(){
 let had=webPaneOn||!!$('#webPane')&&!$('#webPane').hidden
 hideWeb()
 if(had)call('platform',JSON.stringify({op:'drop',url:'',slot:'web'})).catch(()=>{})
}
function webNav(op){
 if(!webPaneOn)return
 call('platform',JSON.stringify({op,url:webPaneCur,slot:'web'})).catch(e=>toast(e.message))
}
function webGo(){
 if(!$('#webUrl'))return
 let u=safe($('#webUrl').value.trim());if(!u)return toast('请输入完整的 HTTPS 网页链接。')
 openWeb(u)
}
function webFrameFit(){
 let p=$('#webPane');if(!p||p.hidden)return
 let m=$('main').getBoundingClientRect()
 Object.assign(p.style,{left:m.left+'px',top:m.top+'px',width:m.width+'px',height:m.height+'px'})
 let box=$('#webSite'),r=box?box.getBoundingClientRect():null
 let ok=r&&!$('dialog').open&&r.width>120&&r.height>80
 let pos=ok?[r.x,r.y,r.width,r.height,devicePixelRatio]:[]
 let mark=pos.join()
 if(webFitMark!==mark){webFitMark=mark;call('platformRect',mark?JSON.stringify(pos):'').catch(()=>{})}
}
function hostnameKey(s){
 if(!safe(s))return ''
 let u=new URL(s)
 if(u.port)return ''
 return platformNames.find(k=>('.'+u.hostname).endsWith('.'+new URL(portals[k]).hostname.replace(/^www\./,'')))||''
}
function platformCall(op,url=platformURL,params={}){
 return call('platform',JSON.stringify({op,url,slot:activeSlot,...params}))
}
function addressUpdate(x){
 if(x.slot==='web'){if(webPaneOn&&safe(x.platformAddress)){webPaneCur=x.platformAddress;webAddressShow(webPaneCur)}return}
 if(x.slot!==activeSlot||!sessionSpace||!platformURL)return
 if(x.slot==='search'&&x.domain!==new URL(portals[portalKey()]).hostname.replace(/^www\./,''))return
 observedAddress=x.platformAddress
 if(safe(observedAddress)){
 let host=new URL(observedAddress).hostname
 if($('#webOrigin')){$('#webOrigin').textContent=host;$('#webOrigin').title=host}
 }
}
function frameFit(){
 cancelAnimationFrame(portalFrame)
 portalFrame=requestAnimationFrame(()=>{
 if(webPaneOn&&$('#webPane')&&!$('#webPane').hidden){webFrameFit();return}
 let f=$('#siteBox'),r=f?.getBoundingClientRect(),m=$('main').getBoundingClientRect()
 if(!sessionSpace||demo())return
 let chatClosed=!$('#transcript')||$('#transcript').hidden
 let shown=platformURL&&f&&page==='delivery'&&!loadingPortal&&!$('dialog').open&&chatClosed&&hostnameKey(platformURL)===portalKey()&&r.top>=m.top-1&&r.bottom<=m.bottom+1
 let pos=shown?[r.x,r.y,r.width,r.height,devicePixelRatio]:[]
 let mark=pos.join()
 if(frameFit.last!==mark){frameFit.last=mark;call('platformRect',mark?JSON.stringify(pos):'')}
 })
}
const platformResize=new ResizeObserver(frameFit)
window.addEventListener('resize',frameFit)
$('main').addEventListener('scroll',frameFit)
new MutationObserver(frameFit).observe($('dialog'),{attributes:true,attributeFilter:['open']})
new MutationObserver(frameFit).observe($('#dock'),{childList:true,attributes:true,subtree:true,attributeFilter:['hidden']})
new ResizeObserver(frameFit).observe($('main'))
function platformMount(){
 let visible=page==='delivery'
 document.body.classList.toggle('onPortal',visible)
 document.body.classList.toggle('portalWide',visible&&expandedPortal)
 platformResize.disconnect()
 if(visible&&$('#siteBox')){
 platformResize.observe($('#siteBox'))
 if(batch)for(let x of all('.platformLine button,.platformLine select'))if(!['暂停','继续','停止本轮','退出大屏','大屏'].includes(x.textContent))x.disabled=true
 if(demo())renderSample()
 }
 frameFit()
}
function closePlatform(){
 if(batch)batch.stop=true
 ++portalEpoch
 hideWeb()
 if(sessionSpace)platformCall('close')
 sessionSpace=null;platformURL='';observedAddress='';frameFit.last='';selectedSheet=[];searchTabs.clear();activeSlot='search';loadingPortal=false;taskKey='';expandedPortal=false;resumeReading=null
}
function fullscreenPortal(){
 expandedPortal=!expandedPortal
 if(expandedPortal)historyOpen(false)
 platformMount()
 $('#wideBtn').textContent=expandedPortal?'退出大屏':'大屏'
}
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&page==='delivery'&&expandedPortal&&!$('dialog').open)fullscreenPortal()})
function enterPlatform(){
 if(busy())return
 go('delivery')
 if(!batch&&!demo()&&!platformURL&&!loadingPortal)togglePortal(portalKey())
}
async function platformOpen(k=portalKey(),url=portalLists[k]||portals[k],slot='search',restore=false){
 if(!k||!portals[k]||hostnameKey(url)!==k)return toast('请输入当前招聘平台的职位链接。')
 if(batch||loadingPortal)return
 let seq=++portalEpoch
 db.portalChoice=k;selectedSheet=[]
 if(demo()){go('delivery');return}
 if(webPaneOn){hideWeb();await call('platform',JSON.stringify({op:'drop',url:'',slot:'web'})).catch(()=>{})}
 sessionSpace=db
 activeSlot=slot;loadingPortal=true;observedAddress='';platformURL=''
 go('delivery')
 try{
 let actual=restore?await platformCall('select',url,{slot}):null
 if(!actual&&!await platformCall('open',url,{slot}))return
 if(sessionSpace!==db||seq!==portalEpoch)return
 platformURL=url;observedAddress=safe(actual)||url
 if(slot==='search')searchTabs.set(k,url);else taskKey=k
 }catch(e){toast(e.message)}
 finally{if(seq===portalEpoch){loadingPortal=false;frameFit.last='';if(page==='delivery'&&!$('dialog').open)go()}}
}
function togglePortal(k){return platformOpen(k,searchTabs.get(k)||portalLists[k]||portals[k],'search',searchTabs.has(k))}
function returnSearch(){return togglePortal(portalKey())}
function restoreChoice(){
 const k=portalKey()
 if(hostnameKey(platformURL)===k)return
 platformURL='';observedAddress='';activeSlot='search'
 if(searchTabs.has(k)&&!demo()&&!loadingPortal&&!batch)togglePortal(k)
}
function autoPrefs(){
 let p=plan();p.platformPrefs??={}
 return p.platformPrefs[portalKey()]??={action:NO_GREET.includes(portalKey())?'':(['BOSS直聘','猎聘'].includes(portalKey())?'hello':'apply'),greeting:p.greeting,limit:p.limit}
}
function modeChange(k){autoPrefs().action=k;save()}
function platformMore(){
 let k=portalKey(),address=observedAddress||platformURL||portalLists[k]||portals[k]
 modal('平台与方案','<p class="mini">投递判断：'+(agentReady()?'已接入 '+E(agentBank())+'（脚本判不清或结果不明时由它看页面决定，成功必须有页面原文证据）':'未接入智能体（按内置规则，遇歧义会停下待核对）')+'</p><div class="two"><label>当前方案'+pickPlan()+'</label><label>每轮岗位数<input min="1" max="100" type="number" value="'+Number(autoPrefs().limit)+'" id="runCount"></label></div>'+
 (demo()?'<p>当前使用示例数据，不连接外部平台。</p>':field('当前页面','portalUrl',address)+'<div class="line gap">'+B('打开页面',"platformOpen(portalKey(),v('portalUrl'))")+B('返回上一页',"closeD();platformCall('back')")+B('刷新',"closeD();platformCall('reload')")+L('关闭这个网页','dropPortal()')+'</div>')+
 '<div class="divider"></div><div class="line">'+B('查回复·自动发简历','checkReplies()')+B('按档案填平台简历','fillPlatformProfile()')+B('招呼语','greetSettings()')+B('投递设置',"go('rules')")+B('投递分析',"go('stats')")+B('手动加岗','detail()')+transferButton()+'</div>',B('取消','closeD()')+P('保存配置','savePortalMode()'))
}
function savePortalMode(){
 let x=Number(v('runCount'))
 if(!Number.isInteger(x)||x<1||x>100)return toast('每轮可以选择 1 到 100 个岗位。')
 autoPrefs().limit=x;go()
}
async function dropPortal(){
 if(!platformURL||batch)return closeD()
 let k=portalKey()
 await platformCall('drop')
 if(activeSlot==='search')searchTabs.delete(k);else taskKey=''
 platformURL='';observedAddress='';activeSlot='search';go()
}
function portalNav(op){if(batch)return toast('本轮投递进行中，结束后再操作页面。');if(!platformURL)return toast('请先打开平台页面。');platformCall(op,platformURL).catch(e=>toast(e.message))}
function portalGo(){if(batch)return toast('本轮投递进行中，结束后再操作页面。');let u=v('portalUrl');if(!safe(u))return toast('请输入完整 HTTPS 链接。');let k=hostnameKey(u);if(!k)return toast('只支持 '+platformNames.join(' / ')+'。');db.portalChoice=k;platformOpen(k,u,'search')}
function platformToolbar(){
 let k=portalKey(),p=autoPrefs(),task=activeSlot==='task'&&k===taskKey,so=NO_GREET.includes(k)
 let pending=pendingRound(k)
 let host=safe(observedAddress)?new URL(observedAddress).hostname:''
 let used=demo()?0:dailyDone(k),cap=dailyCap()
 let prog=batch&&batch.total?'<div class="roundProg" role="status"><span>本轮 '+Math.min(batch.done||0,batch.total)+' / '+batch.total+'</span><div class="pbar"><i style="width:'+Math.round(100*(batch.done||0)/batch.total)+'%"></i></div></div>':''
 return '<div class="portalBar">'+
 '<div class="line platformLine">'+
 '<select id="portalPick" aria-label="招聘平台" onchange="togglePortal(this.value)">'+platformNames.map(x=>opt(x,x,k)).join('')+'</select>'+
 pickPlan()+
 (so?'<select id="runAction" aria-label="操作" disabled><option>仅扫岗（只读岗位）</option></select>':'<select id="runAction" aria-label="操作" onchange="modeChange(this.value)">'+opt('hello','自动打招呼',p.action)+opt('apply','自动投递',p.action)+'</select>')+
 '</div>'+
 '<div class="line">'+
 T((demo()?'演练 · 今日已做 ':'今日已做 ')+used+' / '+cap,demo()?'gold':'muted')+
 (batch?'<b id="batchHint">'+E((batch.paused?'已暂停 · ':'')+batch.hint)+'</b>'+B(batch.paused?'继续':'暂停','togglePause()','tiny')+B(batch.stop?'正在停止':'停止本轮','stopPlatform()','tiny'):
  (pending?B('继续上轮 · '+pending.items.length,'resumeRound()','tiny sel'):'')+
  B('查回复','checkReplies()','tiny','ai')+B('填平台简历','fillPlatformProfile()','tiny','edit')+
  B('上次列表','lastPortalList()','tiny')+B('记录','platformLog()','tiny')+B('投递指引','portalPrepHelp()','tiny soft')+B('更多','platformMore()','tiny')+
  P(demo()?'演练投递':so?'开始扫岗（仅读取岗位）':'开始自动投递','beginPortal()'))+
 '<button class="tiny" id="wideBtn" onclick="fullscreenPortal()">'+(expandedPortal?'退出大屏':'大屏')+'</button>'+
 '</div></div>'+
 '<div class="portalAddress">'+
 '<div class="line">'+
 '<button type="button" class="tiny" title="上一页" aria-label="上一页" onclick="portalNav(\'back\')"'+(platformURL?'':' disabled')+'>←</button>'+
 '<button type="button" class="tiny" title="下一页" aria-label="下一页" onclick="portalNav(\'forward\')"'+(platformURL?'':' disabled')+'>→</button>'+
 '<button type="button" class="tiny" title="刷新" aria-label="刷新" onclick="portalNav(\'reload\')"'+(platformURL?'':' disabled')+'>↻</button>'+
 (task?B('返回职位列表','returnSearch()','tiny'):'')+
 '</div>'+
 '<input id="portalUrl" type="text" spellcheck="false" autocomplete="off" aria-label="页面地址" placeholder="粘贴职位列表链接后回车打开" value="'+E(observedAddress||platformURL||'')+'" onkeydown="if(event.key===\'Enter\'&&!event.isComposing)portalGo()">'+
 '<div class="line"><small id="webOrigin" title="'+E(host)+'">'+E(host||'未打开')+'</small>'+P('打开','portalGo()')+'</div>'+
 '</div>'+prog
}
function beginPortal(){
 if(demo())return reviewBatch(sampleList())
 let k=portalKey()
 if(NO_GREET.includes(k)){
  if(platformURL&&activeSlot==='search')return readPortalJobs()
  if(!platformURL)return toast('先点「打开职位页」并筛出岗位，再点「开始扫岗」。')
  return returnSearch()
 }
 if(platformURL&&activeSlot==='search')return readPortalJobs()
 return lastPortalList()
}
function deliveryHome(){
 let active=!!platformURL&&hostnameKey(platformURL)===portalKey()
 let k=portalKey()
 return '<div class="portalHome">'+platformToolbar()+'<div id="siteBox">'+
 (demo()?sampleShell():loadingPortal?'<p>正在打开 '+E(k)+'…</p>':active?'<p>网页已打开，收起对话即可返回。</p>':'<div class="portalIdle" id="portalPrep"><h1>'+E(k)+' · 职位</h1>'+portalPrepHtml(false)+'</div>')+'</div></div>'
}
function portalPrepHtml(compact){
 let img=!!(db.imgCV&&db.imgCV.path)
 let cards=[
  ['1','在平台做好自己的简历','进平台「我的简历 / 在线简历」新建或编辑一份完整简历——平台自动投递用的就是这份在线简历。工具栏「填平台简历」只按网申档案补空白字段，不能替代制作。','自己核对'],
  ['2','在平台账号里编辑求职意向','在平台「求职意向」里设期望岗位、城市、薪资；它决定平台推荐与搜索默认条件。工作台不读取、不代改、不写回平台设置。','自己操作'],
  ['3','先自己在平台筛选岗位','在平台里搜索、筛选、翻页，<b>当前页面显示出来的岗位才是可投的</b>；再回工作台点「开始自动投递」。','未打开职位页']
 ]
 return '<div class="portalPrep">'+'<p class="prepIntro">投递前 3 件事（都在招聘平台里完成）</p>'+cards.map(([n,t,body,st])=>'<div class="prepCard"><span class="prepNum">'+n+'</span><div><h2><span class="prepTag">在招聘平台</span>'+E(t)+'</h2><p>'+body+'</p><p class="prepSt">'+E(st)+'</p></div></div>').join('')+
  '<p class="prepNote">若要在打招呼时先发简历图片附件，到「投递设置 → 简历图片附件」上传'+(img?'（已上传）':'（未上传）')+'；简历图片附件属工作台侧附件，不是「制作简历」。</p>'+
  (compact?'':'<div class="line" style="justify-content:center"><button type="button" class="cta" onclick="returnSearch()">打开职位页</button><button type="button" class="soft" onclick="onboardStart(\'portal\')">看平台投递指引</button></div>')+'</div>'
}
function portalPrepHelp(){modal('投递前 3 件事（都在招聘平台里完成）',portalPrepHtml(true),B('看平台投递指引',"closeD();onboardStart('portal')",'soft')+B('关闭','closeD()'))}
function lastPortalList(){
 if(demo())return reviewBatch(sampleList())
 let k=portalKey(),so=NO_GREET.includes(k),prev=db.recentLists?.[k],a=prev?prev.map(job).filter(j=>j&&hostnameKey(j.url)===k):usable().filter(j=>hostnameKey(j.url)===k)
 resumeReading=a
 modal(prev?'上次选择的岗位':'本平台待看岗位',a.slice(0,100).map(j=>deliveryRow(j)).join('')||'<p>'+(so?'本平台仅扫岗，不自动投递。请点「打开职位页」筛出岗位后，点「开始扫岗」。':'请在职位页搜索，然后点击「开始自动投递」。')+'</p>',B('查看全部待投','reviewBatch()')+(so?B('去扫岗',"closeD();beginPortal()",'primary'):a.length?P('核对本列表','reviewBatch(resumeReading)'):''))
}

function pendingRound(k){
 let r=db.roundsBySite?.[k]
 return r?.items?.length?r:null
}
function offerRound(rows,k,why=[],hello=false,scanned=false){
 reviewedBatch={rows,k,space:db}
 let gap=scanned?scanGapLines(plan()):[]
 modal((demo()?'本地演练 · ':'')+k+' · '+(hello?'发送招呼语':'投递平台在线简历'),'<div class="warn">'+(demo()?'模拟结果仅用于演练。':hello?'将逐个点击沟通入口并发送下列文字。打开沟通本身也可能通知对方。':'将逐个点击投递按钮，使用该平台当前账号的在线简历。不会自动上传工作台中的附件。请先核对平台账号与在线简历。')+'</div><p class="mini">平台账号里的求职意向决定候选岗位来源；投递方案只做二次过滤，不修改平台设置。</p>'+(gap.length?'<div class="warn gap">本轮岗位来自页面扫描：'+E(gap.join('；'))+'</div>':'')+(hello&&!demo()&&k==='BOSS直聘'?'<div class="warn gap">注意：BOSS直聘点击「立即沟通」会先自动发送平台默认招呼语，随后再补发上方自定义招呼语，对方将看到两条消息。</div>':'')+(hello&&!demo()&&k!=='前程无忧'?'<div class="warn gap">'+(db.imgCV&&plan().imgFirst!==false?'已开启简历图片附件：每个岗位会先发图片附件，再发招呼语；平台聊天窗没有图片入口时自动只发文字。':'未开启简历图片附件：只发文字招呼语。可在「投递设置 → 简历图片附件」上传。')+'</div>':'')+(hello&&!demo()?'<div class="line gap mini"><button type="button" class="tiny" id="aiGreetBtn" onclick="aiGreetings()">智能体按岗位写招呼语</button><small>只填入下方输入框，逐条核对后才会发送；改过的内容以输入框为准。</small></div>':'')+rows.map((r,i)=>'<article><label><input class="batchPick" type="checkbox" value="'+i+'" checked> '+E(r.company+' · '+r.role)+'</label>'+(hello?area('招呼语','msg'+i,r.message,2):'')+(!demo()?'<small>'+E(new URL(r.url).hostname)+'</small>':'')+'</article>').join('')+(why.length?'<details><summary>过滤 '+why.length+' 个岗位</summary>'+E(why.join('；'))+'</details>':'')+'<p>如遇登录、验证、额外确认或不明结果会停止。离开页面会停止后续操作，未处理的岗位可在首页继续。</p>',B('取消','closeD()')+P(demo()?'开始演练':hello?'确认并发送招呼':'确认并投递','executeBatch()'))
}
function greetBad(t){
 return !t||t.length<20||t.length>500||/仅凭|现有信息|建议你|你可以提供|请提供|需要你提供|我无法|无法确认|匹配点|简历匹配|分析|要求.*但|略带|待处理|不执行|未明确|希望我|作为数据|数据处理|补充你|抱歉|对不起|作为AI|语言模型|无法完成|不能完成|不能协助/.test(t)||/^[「"“]/.test(t)
}
// 0.4.32 智能体按岗位写一条招呼语：合格返回正文；不合格/失败返回 ''（调用方回落默认模板）
async function aiGreetOne(r){
 let g=db.goals||{},prof=db.profile||{}
 let facts={学历:g.edu||prof.学历||'',专业:g.major||prof.专业||'',毕业届别:g.grad||'',目标城市:g.city||prof.意向城市||'',招聘类型:g.kind||''}
 let data={company:r.company,role:r.role,jd:String(r.jd||'').slice(0,800),求职意向:typeof intentLine==='function'?intentLine():'',已确认基本事实:Object.fromEntries(Object.entries(facts).filter(([k,v])=>v))}
 let ask=async d=>{let o=await call('agent',JSON.stringify({token:'',body:JSON.stringify(d),mode:'greet',agent,model:modelID(),extra:'no',skill:''}));return String(o&&typeof o==='object'?o.text:o).replace(/\s+/g,' ').trim().replace(/^[\s"“”'「」]+|[\s"“”'「」]+$/g,'')}
 let t=await ask(data)
 if(greetBad(t))t=await ask({...data,上次输出不合格:String(t).slice(0,80)})
 return greetBad(t)?'':t
}
async function aiGreetings(){
 if(!reviewedBatch)return
 if(!agentReady())return toast('先在「连接与设置」接入一个智能体（CodeBuddy / Codex / Claude Code / Gemini / DeepSeek Harness），再让它按岗位写招呼语。')
 let rows=all('.batchPick:checked').map(e=>reviewedBatch.rows[+e.value]).filter(Boolean)
 if(!rows.length)return toast('请先勾选要生成招呼语的岗位。')
 let btn=$('#aiGreetBtn');if(btn){btn.disabled=true;btn.textContent='智能体正在按岗位写招呼语…'}
 let done=0,kept=0
 try{
  for(let r of rows){
   let i=reviewedBatch.rows.indexOf(r),ta=$('#msg'+i);if(!ta)continue
   let t=await aiGreetOne(r)
   if(!t){kept++;continue}
   ta.value=t;done++
  }
  toast(done?('已按岗位生成 '+done+' 条招呼语'+(kept?'，'+kept+' 条智能体返回不合格已保留原文':'')+'；请逐条核对，点确认后才会发送。'):('智能体返回的内容不能直接发送，已保留原招呼语'+(kept?'（'+kept+' 条）':'')))
 }catch(e){toast('生成招呼语失败：'+((e&&e.message)||e))}
 finally{if(btn){btn.disabled=false;btn.textContent='智能体按岗位写招呼语'}}
}
function resumeRound(){
 let k=portalKey(),pending=pendingRound(k)
 if(!pending)return
 let valid=pending.items.map(x=>({x,j:demo()?sampleJobs().find(j=>j.id===x.id):job(x.id)})).filter(({x,j})=>j&&j.rev===x.rev&&j.status<3&&j.url===x.url&&j.role===x.role&&j.company===x.company&&!['已投递','待核对'].includes(j.outreach?.status))
 if(!valid.length)return modal('剩余岗位需要重新选择','岗位、投递状态或链接有变化，请回职位页重新选择。',B('关闭','closeD()')+P('清除此轮','clearRound()'))
 if(pending.planId!==plan().id||pending.action!==autoPrefs().action)return modal('当前方案或操作已变更','原方案为「'+E(pending.planName)+'」，操作为'+(pending.action==='hello'?'打招呼':'在线投递')+'。可恢复原方案并重新核对，或清除此轮。',B('清除此轮','clearRound()')+(db.plans.some(x=>x.id===pending.planId)?P('恢复方案并核对','restoreRoundPlan()'):''))
 reviewBatch(valid.map(x=>x.j),pending)
}
function restoreRoundPlan(){
 let p=pendingRound(portalKey())
 db.activePlan=p.planId;autoPrefs().action=p.action;go();resumeRound()
}
function clearRound(){delete db.roundsBySite[portalKey()];go()}
function recordResult(j,status,info,action,site,runId){
 let e={id:id(),at:Date.now(),jobId:j.id,runId,site,action,status,title:jn(j),time:new Date().toLocaleString('zh-CN'),info:site+' · '+(action==='hello'?'打招呼':'在线投递')+(info?' · '+info:'')}
 db.platformLog??=[];db.platformLog.unshift(e)
 if(db.platformLog.length>1500)db.platformLog.length=1500
 if(demo()||status==='已停止')return
 if(status==='已跳过'){if(j.outreach?.status==='待核对')delete j.outreach;return}
 j.outreach={at:e.at,status,action}
 if(status==='已打招呼')j.greetedAt=e.at
 if(status==='已投递'&&j.status<3){
 j.events??=[];j.events.push({at:new Date().toISOString(),from:j.status,to:3,cv:'',source:'平台在线简历'})
 j.submittedAt=new Date().toISOString();j.status=3;j.rev++;j.receipt=info||'平台确认投递成功 · 使用平台在线简历';j.platformCV=true;j.cv='';db.queue=db.queue.filter(x=>x!==j.id)
 }
}
function resolveReceipt(k,yes){
 let j=job(k),a=j?.outreach?.action
 if(!j||batch||j.outreach?.status!=='待核对'||!a)return
 let action=a==='hello'?'已打招呼':'已投递'
 if(!confirm(yes?'已在平台确认'+action+'？将按本人核对结果更新记录。':'已在平台核实操作未发生？解除标记后，再次执行可能重复。'))return
 recordResult(j,yes?action:'未执行','本人在平台核对',a,platformOf(j),'manual')
 if(!yes){if(j.greetedAt)j.outreach={status:'已打招呼',action:'hello',at:j.greetedAt};else delete j.outreach}
 go();toast('核对结果已保存。')
}
function recentActivity(j){
 let entries=(db.platformLog||[]).filter(x=>x.jobId===j.id)
 let check=j.outreach?.status==='待核对'?'<div class="warn gap">请先到平台检查结果。工作台不会自动重试。</div><div class="line gap">'+B('确认未执行',"resolveReceipt('"+j.id+"',false)")+P(j.outreach.action==='hello'?'确认已发招呼':'确认已投递',"resolveReceipt('"+j.id+"',true)")+'</div>':''
 return check+(entries.length?'<h3 class="gap">操作记录</h3>'+entries.map(renderEntry).join(''):'')
}
function renderEntry(x){
 let j=job(x.jobId)
 return '<div class="eventItem">'+row('<strong>'+E(x.title)+'</strong>　'+T(x.status,x.status==='待核对'?'gold':'muted'),j&&$('#logBody')?L('查看岗位',"statDetail('"+j.id+"')"):'')+'<small>'+E(x.time)+'　'+E(x.info)+'</small></div>'
}
function platformLog(){
 let records=db.platformLog||[]
 modal('运行记录','<div class="line">'+B('全部','filterLog()','tiny')+B('当前平台','filterLog(1)','tiny')+B('待核对','filterLog(2)','tiny')+'</div><div id="logBody"></div>',L('投递分析',"go('stats')")+B('关闭','closeD()'))
 filterLog()
}
function filterLog(i){
 let a=(db.platformLog||[]).filter(e=>i===1?e.site===portalKey():i===2?e.status==='待核对'&&job(e.jobId)?.outreach?.status==='待核对':true)
 $('#logBody').innerHTML=a.slice(0,150).map(renderEntry).join('')||'<p>当前没有相关记录。</p>'
}
function singleJob(k){
 let j=job(k)
 if(!j||j.status>=3||batch)return
 db.portalChoice=hostnameKey(j.url);go('delivery')
 if(!demo())reviewBatch([j])
}
function statusDate(x){return x?new Date(x).toLocaleDateString('sv-SE'):''}
function platformMatch(j,k){
 if(k==='已打招呼')return !!j.greetedAt||j.outreach?.status===k
 if(k==='已投递')return j.outreach?.status===k||j.platformCV
 return !k||j.outreach?.status===k
}
function actionStats(){
 let f=statQuery,base=statData({...f,action:''})
 return '<div class="actionStats">'+['','已打招呼','已投递','需网申','待核对'].map(k=>B((k||'全部记录')+' '+base.filter(x=>platformMatch(x.j,k)).length,'filterAction('+JSON.stringify(k)+')',(f.action||'')===k?'sel':'')).join('')+'</div>'
}
function filterAction(k){statQuery.action=k;statChanges()}
function statDetail(k){
 let j=job(k)
 if(!j)return
 modal(jn(j),'<p>'+E([platformOf(j),j.city,j.outreach?.status,stage[j.status]].filter(Boolean).join(' · '))+'</p><div class="well">'+E(j.jd||'暂无岗位描述')+'</div>'+recentActivity(j),B('编辑记录',"detail('"+k+"')")+(hostnameKey(j.url)?P('回到平台岗位',"platformOpen(hostnameKey(job('"+k+"').url),job('"+k+"').url,'task')"):''))
}

const practiceJobs=[
 ['财务管培生','北原集团','上海','8–12K','校招','本科','财务共享中心','参与月度报销凭证核对、费用分析和台账维护，跟进各业务部门的预算执行。','财务管理、会计等相关专业。熟悉 Excel，能清楚说明核对过程和异常处理方法。',['费用分析','预算管理','财务核算']],
 ['成本会计实习生','海州制造','杭州','180 元/天','实习','本科','成本管理部','整理原材料入库与领用记录，协助核对成本差异。','每周可以到岗 3 天，持续 3 个月以上。',['成本分析','制造业','可转正']],
 ['数据运营助理','明溪科技','北京','9–14K','校招','本科','业务运营组','维护运营周报，核对渠道数据，结合反馈整理产品使用建议。','有表格整理或数据分析经历，能从业务问题出发核对指标。',['数据分析','用户运营','Excel']],
 ['资金管理实习生','云泽能源','上海','200 元/天','实习','本科','资金结算组','协助整理收付款资料、银行回单与月度对账记录。','了解常见凭证，擅长核对数据，有耐心。',['银行对账','资金管理']],
 ['财务分析岗','星禾科技','北京','12–16K','校招','硕士','经营分析部','跟踪经营指标，参与季度经营复盘和专项测算。','财务、金融或统计相关专业，熟悉基础数据分析。',['财务建模','经营分析']],
 ['审计助理','远林商贸','深圳','7–11K','校招','本科','内部审计组','协助核对业务单据与审批流程，整理抽查项目的底稿。','会计、审计、金融相关专业，具备清晰的书面表达能力。',['内部审计','风控']]]
function sampleJobs(){
 return practiceJobs.map(([role,company,city,pay,kind,edu,org,jd,req,tags],i)=>({role,company,city,pay,kind,edu,org,jd,req,tags,id:'practice'+i,rev:0,status:0,site:portalKey(),url:'',raw:[['薪资',pay],['学历',edu]]}))
}
function samplePrefs(){db.practiceFilters??={};return db.practiceFilters[portalKey()]??={city:'',kind:'',edu:'',keyword:'',pick:'practice0',saved:[]}}
function sampleList(){
 let p=samplePrefs()
 return sampleJobs().filter(j=>['kind','edu','city'].every(k=>!p[k]||j[k]===p[k])&&(!p.favorite||p.saved.includes(j.id))&&[j.role,j.company,...j.tags].join(' ').toLowerCase().includes(p.keyword.trim().toLowerCase()))
}
function sampleShell(){
 let p=samplePrefs()
 return '<div class="sampleView"><div class="sampleFilter"><div class="sampleHead"><div><b>职位推荐</b><small>虚构岗位 · 仅供演练</small></div><div class="sampleQuery"><input id="sampleText" aria-label="搜索职位或公司" placeholder="搜索职位、公司" onkeydown="if(event.key===\'Enter\'&&!event.isComposing)sampleSearch()" value="'+E(p.keyword)+'">'+P('搜索','sampleSearch()')+'</div></div>'+
 '<div class="line">'+[['city','城市'],['kind','求职类型'],['edu','学历要求']].map(([k,label])=>'<select id="sf_'+k+'" aria-label="'+label+'" onchange="sampleSearch()">'+opt('',label,p[k])+[...new Set(sampleJobs().map(j=>j[k]))].map(x=>opt(x,x,p[k])).join('')+'</select>').join('')+
 B(p.favorite?'全部职位':'我的收藏','showFavorites()','tiny')+L('清空','resetSample()')+'<small id="sampleCount"></small></div></div>'+
 '<div class="sampleCols"><div class="sampleList"></div><div class="sampleDetail"></div></div></div>'
}
function sampleSearch(){
 let p=samplePrefs()
 for(let k of ['city','kind','edu'])p[k]=v('sf_'+k)
 p.keyword=v('sampleText');$('.sampleList').scrollTop=0;renderSample();save()
}
function resetSample(){delete db.practiceFilters[portalKey()];go()}
function showFavorites(){let p=samplePrefs();p.favorite=!p.favorite;go()}
function favoriteJob(){
 let p=samplePrefs()
 if(p.saved.includes(p.pick))p.saved=p.saved.filter(x=>x!==p.pick);else p.saved.push(p.pick)
 renderSample();save()
}
function sampleOne(){reviewBatch(sampleList().filter(x=>x.id===samplePrefs().pick))}
function renderSample(i){
 if(!$('.sampleList'))return
 let a=sampleList(),p=samplePrefs()
 if(i!=null)p.pick=a[i].id
 let x=a.find(j=>j.id===p.pick)||a[0]
 $('#sampleCount').textContent=a.length+' 个职位'
 let tags=j=>[j.kind,j.edu,...j.tags.slice(0,2)].map(t=>'<span>'+E(t)+'</span>').join('')
 $('.sampleList').innerHTML=a.map((j,n)=>'<button onclick="renderSample('+n+')" class="sampleJob '+(j===x?'picked':'')+'"><div class="sampleHeading"><b>'+E(j.role)+'</b><strong>'+E(j.pay)+'</strong></div><div class="sampleTags">'+tags(j)+'</div><div class="sampleFirm"><span>'+E(j.company)+'</span><span>'+E(j.city)+'</span></div></button>').join('')||'<p class="well">当前没有匹配岗位。</p>'
 let detail=$('.sampleDetail');detail.scrollTop=0
 if(!x){detail.innerHTML=empty('换个条件试试','可以清空搜索与筛选条件。',B('清空','resetSample()'));return}
 p.pick=x.id
 detail.innerHTML='<div class="sampleSummary">'+row('<div class="sampleHeading"><h2>'+E(x.role)+'</h2><strong>'+E(x.pay)+'</strong></div><p>'+E([x.city,x.kind,x.edu].join('　·　'))+'</p>',B(p.saved.includes(x.id)?'取消收藏':'收藏','favoriteJob()','tiny')+P(autoPrefs().action==='hello'?'模拟沟通':'模拟投递','sampleOne()'))+'</div>'+
 '<section><h3>职位描述</h3><div class="sampleTags">'+tags(x)+'</div><h4>岗位职责</h4><p>'+E(x.jd)+'</p><h4>任职要求</h4><p>'+E(x.req)+'</p><h4>工作团队</h4><p>'+E(x.company+' · '+x.org)+'</p></section>'
 if(i!=null)save()
}

function greetSettings(){
 let a=autoPrefs();modal(portalKey()+' · 招呼语',area('支持 {公司} 和 {岗位}，发送前逐条预览','hello',a.greeting,5)+'<p>这是默认话术（兜底），该设置只用于当前方案与平台。手动一轮可在核对弹窗用「智能体按岗位写招呼语」重写；定时投递接入智能体后优先按岗位生成，失败回落这里的默认话术。平台上的沟通动作本身也可能通知招聘方。</p>'+(portalKey()==='BOSS直聘'?'<p class="warn">注意：BOSS直聘会先发送平台默认招呼语，再补发这里设置的招呼语（对方看到两条）。</p>':''),B('取消','closeD()')+P('保存配置','commitGreeting()'))
}
function commitGreeting(){if(!v('hello')||v('hello').length>500)return toast('请填写 500 字以内的招呼语。');autoPrefs().greeting=v('hello');save();closeD()}
 async function readPortalJobs(andRun=false){
 if(!platformURL)return toast('先打开平台并进入岗位列表。')
 let space=db,k=portalKey(),so=NO_GREET.includes(k),res=await platformCall('scan',portals[k])
 if(space!==db||k!==portalKey()||page!=='delivery')return
 if(!res?.list?.length)return modal(res?.stop?'当前页面不能自动扫岗':'没有读到可确认的岗位',E(res?.stop||'请先搜索职位并等页面加载。当前布局可能不支持自动识别，可粘贴岗位详情链接到看板。'),B('返回','closeD()')+P('手动加岗','detail()'))
 selectedSheet=res.list.filter(x=>hostnameKey(x.url)===k).map(x=>({...x,id:id(),rev:0,kind:'',status:0,cv:'',site:k,scan:1,raw:[['月薪',x.pay]]}))
 let p={...plan(),portal:k},prefs=autoPrefs(),hello=!so&&prefs.action==='hello'
 let resolved=selectedSheet.map(x=>db.board.find(j=>j.url===x.url||hostnameKey(j.url)===k&&j.company===x.company&&j.role===x.role)||x)
 let pre=roundScreen(resolved,k,hello,p,true),limit=Math.max(1,+prefs.limit||1),seenPass=0,gaps=scanGapLines(p)
 let rows=selectedSheet.map((j,i)=>{
  let b=pre.blocked.get(resolved[i]),over=false;if(!b){seenPass++;over=seenPass>limit}
  let tag=b?'<span class="warn">预计过滤：'+E(b)+'</span>':over?'<span class="mini">'+(so?'可加入':'可投')+' · 超出本轮 '+limit+' 个，留到下一轮</span>':'<span class="mini">'+(so?'预计可加入看板':'预计可投')+'</span>'
  return '<label><input type="checkbox" class="portalItem" value="'+i+'"'+(b?'':' checked')+'> '+E(jn(j))+'　'+E(j.city)+' '+E(j.pay)+' '+tag+'</label>'
 }).join('')
 let summary='<p>页面读到 <b>'+selectedSheet.length+'</b> 个 · 预计可投 <b>'+pre.pass+'</b> 个 · 预计过滤 <b>'+pre.why.length+'</b> 个 · 本轮最多执行 <b>'+Math.min(pre.pass,limit)+'</b> 个（每轮岗位数 '+limit+'）。</p><p class="mini">这是未按投递方案过滤的扫描结果；预计过滤的默认不勾。确认后仍会按方案过滤并按数量截取，以下一步核对名单为准。</p>'
 if(so)summary='<p>页面读到 <b>'+selectedSheet.length+'</b> 个 · 预计可加入看板 <b>'+pre.pass+'</b> 个 · 预计过滤 <b>'+pre.why.length+'</b> 个。</p><p class="mini">'+E(k)+' 仅扫岗：确认后只把勾选的岗位加入投递看板，不会自动打招呼或投递；请在平台页面本人完成投递。</p>'
 if(gaps.length)summary+='<div class="warn gap">页面扫描读不到所选筛选字段：'+E(gaps.join('；'))+'</div>'
 modal(so?'核对扫岗结果（仅扫岗）':'核对扫描结果（未过滤）',summary+rows,B('返回','closeD()')+P(so?'加入看板':'加入看板并核对本轮','collectSelected()'))
}
function collectSelected(){
 let a=[]
 for(let el of all('.portalItem:checked')){
 let x=selectedSheet[+el.value],old=db.board.find(j=>j.url===x.url||hostnameKey(j.url)===portalKey()&&j.company===x.company&&j.role===x.role)
 if(!old)db.board.push(x)
 a.push(old||x)
 }
 if(!a.length)return toast('请选择岗位。')
 db.recentLists??={};db.recentLists[portalKey()]=[...new Set(a.map(j=>j.id))];selectedSheet=[]
 if(NO_GREET.includes(portalKey())){closeD();go();toast('已加入投递看板（仅扫岗，不自动投递）。');return}
 go();reviewBatch(a,null,true)
}
function roundScreen(source,k,hello,p,full=false){
 let prefs=autoPrefs()
 let seen=new Set(db.board.filter(j=>j.status>=3&&j.status<7||j.outreach?.status==='已打招呼').map(j=>j.company))
 let why=[],blocked=new Map(),rows=[],urls=new Set(),pass=0
 for(let j of source){
 let block=demo()?'':hostnameKey(j.url)!==k?'非本平台':j.outreach?.status==='待核对'?'上次操作尚未确认':hello&&j.outreach?.status==='已打招呼'?'已打招呼':blockReason(j,p,seen)
 if(!demo()&&!hello&&j.outreach?.status==='已打招呼'&&!db.board.some(x=>x!==j&&x.company===j.company&&(x.status>=3||x.outreach?.status==='已打招呼'))&&!rows.some(x=>x.company===j.company))block=blockReason(j,p,new Set());if(!demo()&&db.board.some(x=>x.id!==j.id&&x.url===j.url&&(x.status>=3||x.outreach?.status)))block='相同链接已有操作记录';if(!demo()&&urls.has(j.url))block='重复链接';if(block){why.push(jn(j)+' · '+block);blocked.set(j,block);continue}
 seen.add(j.company);urls.add(j.url);pass++
 if(rows.length<+prefs.limit)rows.push({id:j.id,url:j.url,company:j.company,role:j.role,rev:j.rev,message:hello?prefs.greeting.replaceAll('{公司}',()=>j.company).replaceAll('{岗位}',()=>j.role):'',jd:String(j.jd||'').slice(0,700),action:prefs.action,imgFirst:hello&&plan().imgFirst!==false&&!!(db.imgCV&&db.imgCV.path)?1:0,imgPath:hello&&db.imgCV?String(db.imgCV.path||''):''})
 if(!full&&rows.length>=+prefs.limit)break
 }
 return {rows,why,blocked,pass,scanned:source.some(j=>j.scan)}
}
function reviewBatch(candidates,prior=null,fromScan=false){
 if(batch)return
 let k=portalKey(),prefs=autoPrefs(),p={...plan(),portal:k},hello=prefs.action==='hello'
 if(NO_GREET.includes(k))return modal(E(k)+' · 仅扫岗',E(k)+' 仅支持在工作台内打开页面、扫岗与加入看板，不提供自动打招呼或自动投递；请在平台页面本人完成投递。',B('关闭','closeD()'))
 let source=candidates||(demo()?sampleList():usable().filter(j=>hostnameKey(j.url)===k))
 if(!source.length&&platformURL)return readPortalJobs(true)
 let {rows,why,scanned}=roundScreen(source,k,hello,p)
 if(!rows.length)return modal('没有可执行的岗位',why.length?why.map(x=>'<p>'+E(x)+'</p>').join(''):'请先打开招聘平台，在搜索结果页读取列表。',B('返回','closeD()')+P('投递设置',"go('rules')"))
 if(prior)for(let r of rows){let old=prior.items.find(x=>x.id===r.id);if(old)r.message=old.message}
 offerRound(rows,k,why,hello,fromScan||scanned)
}
let reviewedBatch
function delayPortal(ms){return new Promise(r=>setTimeout(r,ms))}
// P1 引擎参数：平台节奏（毫秒区间）+ 每日额度
const paces={'BOSS直聘':[1300,2800],'猎聘':[1400,2800],'智联招聘':[1100,2400],'前程无忧':[1100,2400],'应届生':[900,1800]}
function paceOf(k){let p=paces[k]||[1000,2200],f=+plan().pace||1;return Math.round((p[0]+Math.random()*(p[1]-p[0]))*f)}
function dailyDone(k){let day=new Date().toLocaleDateString('sv-SE');return (db.platformLog||[]).filter(x=>x.site===k&&['已打招呼','已投递'].includes(x.status)&&new Date(x.at||Date.parse(x.time)).toLocaleDateString('sv-SE')===day).length}
function dailyCap(){return Math.max(1,Math.min(200,Math.floor(+plan().dailyCap||40)))}
// ───── 智能体进入投递流程（0.4.11）：脚本判不清或结果不明时，由已接入智能体看页面决定下一步，并回验成功证据 ─────
function agentReady(){return !!(agent&&host&&host.agents&&host.agents[agent])}
function agentBank(){return agentReady()?((typeof brands!=='undefined'&&brands[agent])||agent):''}
function normTxt(s){return String(s||'').replace(/\s+/g,'')}
function agentJSON(s){
 let t=String(s||'').trim().replace(/^```(?:json)?/i,'').replace(/```$/,'').trim(),m=t.match(/\{[\s\S]*\}/)
 if(!m)return null
 try{let o=JSON.parse(m[0]);return o&&typeof o==='object'&&typeof o.action==='string'?o:null}catch{return null}
}
async function agentAsk(ctx){
 if(!agentReady())throw Error('没有接入智能体')
 let out=await call('agent',JSON.stringify({token:'',body:JSON.stringify(ctx),mode:'platform',agent,model:modelID(),extra:'no',skill:''}))
 return agentJSON(out&&typeof out==='object'?out.text:out)
}
async function agentDrive(r,b,locked){
 let acts=0,seen={},last='',why=''
 for(let step=0;step<8;step++){
  await unpause(b);if(b.stop||batch!==b||db!==b.space||page!=='delivery')return {stop:'已停止'}
  let snap=null;try{snap=await platformCall('snapshot',r.url,{slot:'task'})}catch(e){return {stop:'读取页面快照失败：'+e.message}}
  if(!snap||!Array.isArray(snap.controls))return {stop:'智能体看不到当前平台页面'}
  let d=null
  try{
   d=await agentAsk({site:b.k,job:{company:r.company,role:r.role,url:r.url,action:r.action,message:r.action==='hello'?r.message:''},
    page:{title:snap.title||'',text:String(snap.text||'').slice(0,4200),controls:snap.controls.slice(0,60)},
    intent:typeof intentLine==='function'?intentLine():'',clicked:!!locked,last:last||why})
  }catch(e){return {stop:'智能体未能给出判断（'+((e&&e.message)||'调用失败')+'）'+(last?'；上次动作：'+last:'')}}
  if(!d)return {stop:'智能体没有返回有效的动作 JSON'+(last?'；上次动作：'+last:'')}
  let reason=String(d.reason||'').slice(0,80)
  if(d.action==='stop')return {stop:'智能体停止：'+(reason||'需要人工处理')+(last?'；上次动作：'+last:'')}
  if(d.action==='wait'){why=reason||'等待页面';await delayPortal(900);continue}
  if(d.action==='done'){
   let ev=normTxt(d.evidence)
   if(ev.length<2||!normTxt(snap.text).includes(ev)){why='智能体说已完成，但证据不在当前页面文字里';continue}
   return {ok:true,evidence:String(d.evidence).slice(0,80),reason}
  }
  if(d.action!=='click'&&d.action!=='type')return {stop:'智能体返回了不支持的动作：'+String(d.action).slice(0,20)}
  if(locked)return {stop:'脚本已经点过一次，不再重复操作'+(reason?'（'+reason+'）':'')+(last?'；上次动作：'+last:'')}
  if(acts>=5)return {stop:'智能体连续动作超过 5 次仍未完成'+(last?'；最后：'+last:'')}
  let text=''
  if(d.action==='type'){
   if(r.action!=='hello')return {stop:'投递动作中不需要输入文字，智能体却要求输入'}
   if(normTxt(d.text)!==normTxt(r.message))return {stop:'智能体想输入与已核对招呼语不一致的文字，已拦下'}
   text=r.message
  }
  let key=String(d.i==null?'':d.i)
  if(d.action==='click'&&seen[key])return {stop:'智能体想重复点击同一个按钮，已拦下'+(last?'；上次动作：'+last:'')}
  let e=null
  try{e=await platformCall('agentAct',r.url,{slot:'task',i:key,act:d.action,text})}catch(err){return {stop:'智能体动作执行失败：'+err.message}}
  if(!e||!e.ok)return {stop:'智能体动作未执行：'+((e&&e.stop)||reason||'页面已变化')+(last?'；上次动作：'+last:'')}
  acts++
  last=(d.action==='click'?'点击「'+(e.label||reason||'按钮')+'」':'输入已核对的招呼语')
  if(d.action==='click')seen[key]=1
  await delayPortal(1000)
 }
 return {stop:'智能体连续 8 步仍未完成'+(last?'（最后：'+last+'）':'')}
}
const SKIP_RE=/不重复发送|不重复投递|不重复申请|此前已沟通过|此前已投递|此前已申请|不可重复发送/
function skipStop(x){return !!(x&&x.stop&&(x.skip||SKIP_RE.test(x.stop)))}
async function runOne(r,b){
 let j=job(r.id)
 let prevOut=JSON.stringify(j&&j.outreach?j.outreach:null)
 let skipOut=d=>{b.detail=d||'已跳过';if(j){let p=prevOut?JSON.parse(prevOut):null;if(p)j.outreach=p;else delete j.outreach}return '已跳过'}
 let valid=()=>batch===b&&!b.stop&&page==='delivery'&&b.space===db&&j&&j.status<3&&j.rev===r.rev&&r.url===j.url&&hostnameKey(j.url)===b.k
 if(demo()){await delayPortal(550);await unpause(b);return b.stop?'已停止':'演练完成'}
 await unpause(b);if(!valid())return '已停止'
 sessionSpace=db;platformURL=r.url;activeSlot='task';taskKey=b.k;observedAddress=r.url
 await platformCall('open',r.url);frameFit.last='';go('delivery')
 let phase='',clicked=false,readyKey=''
 // 0.4.30 图片简历：先发图再发招呼语。能发则发；找不到入口/传图失败自动回落纯文字
 let imgState=(r.action==='hello'&&r.imgFirst&&r.imgPath)?'todo':'',resumePhase='',imgWait=0,imgInfo=''
 for(let i=0;i<48;i++){
 await delayPortal(350)
 await unpause(b);if(!valid())return clicked?'待核对':'已停止'
 let x=await platformCall('inspect',r.url,{...r,rev:String(r.rev),phase})
 if(imgState&&imgState!=='todo'&&imgState!=='done'&&imgState!=='skip'){
  if(imgState==='pick'){
   if(x&&x.ready==='imgPick'){
    let ar=null;try{ar=await platformCall('act',r.url,{...r,rev:String(r.rev),phase:'imgPick'})}catch(e){}
    if(ar&&ar.clicked){imgState='upload';phase='imgUpload';readyKey='';continue}
    imgState='skip';phase=resumePhase||'';b.detail='图片入口不可用（'+((ar&&ar.stop)||'未确认')+'），已改为只发文字';readyKey='';continue
   }
   if(x&&x.ready==='write'){imgState='skip';phase=resumePhase||'';b.detail='本平台聊天窗未找到图片入口，已改为只发文字';readyKey='';continue}
   if(x&&x.stop&&!x.wait){imgState='skip';phase=resumePhase||'';b.detail=x.stop;readyKey='';continue}
   readyKey='';continue
  }
  if(imgState==='upload'){
   if(x&&x.ready==='imgUpload'){
    let up=false;try{up=await platformCall('uploadImage',r.url,{path:r.imgPath})}catch(e){up=false}
    if(up){imgState='send';phase='imgSend';readyKey='';await delayPortal(400);continue}
    imgState='skip';phase=resumePhase||'';b.detail='图片上传失败，已改为只发文字';readyKey='';continue
   }
   if(x&&x.stop&&!x.wait){imgState='skip';phase=resumePhase||'';b.detail=x.stop;readyKey='';continue}
   imgWait++;if(imgWait>12){imgState='skip';phase=resumePhase||'';b.detail='等待图片选择框超时，已改为只发文字';readyKey='';continue}
   readyKey='';continue
  }
  if(imgState==='send'){
   if(x&&x.ready==='imgSend'){
    let ar=null;try{ar=await platformCall('act',r.url,{...r,rev:String(r.rev),phase:'imgSend'})}catch(e){}
    if(ar&&ar.clicked){imgState='verify';phase='imgVerify';imgWait=0;readyKey='';await delayPortal(500);continue}
    imgState='skip';phase=resumePhase||'';b.detail=((ar&&ar.stop)||'未确认图片发送按钮')+'，已改为只发文字';readyKey='';continue
   }
   if(x&&x.stop&&!x.wait){imgState='skip';phase=resumePhase||'';b.detail=x.stop;readyKey='';continue}
   imgWait++;if(imgWait>10){imgState='skip';phase=resumePhase||'';b.detail='图片预览超时，已改为只发文字';readyKey='';continue}
   readyKey='';continue
  }
  if(imgState==='verify'){
   if(x&&x.ready==='imgVerified'){imgInfo='已先发简历图片附件';imgState='done';phase=resumePhase||'';readyKey='';await delayPortal(350);continue}
   imgWait++;if(imgWait>8){imgState='done';phase=resumePhase||'';b.detail='图片已尝试发送但未读到回显，继续发招呼语';readyKey='';continue}
   readyKey='';continue
  }
  readyKey='';continue
 }
 if(x&&!x.wait&&imgState==='todo'&&(x.ready==='write'||x.ready==='chatWrite')){
  imgState='pick';resumePhase=x.ready;phase='imgPick';readyKey='';continue
 }
 if(!x||x.wait){readyKey='';continue}
 if(x.retry){readyKey='';continue}
 if(x.ready){if(readyKey!==x.ready){readyKey=x.ready;await delayPortal(650);continue}}else readyKey=''
 if(x.stop||!x.ready){
  if(x.cool){b.detail=(x.stop||'平台提示操作频繁')+'；这是风控提示，不是岗位失败，未记待核对';return '已停止'}
  if(x.stop&&/需网申/.test(x.stop)){b.detail=String(x.stop).replace(/^需网申\|/,'');return '需网申'}
  if(skipStop(x))return skipOut(x.stop)
  if((x.stop&&x.hard)||!agentReady()){b.detail=x.stop||'页面不匹配';return '待核对'}
  let ad=await agentDrive(r,b,false)
  if(ad&&ad.ok){b.detail='智能体：'+(ad.reason||'已回验页面成功证据');return r.action==='hello'?'已打招呼':'已投递'}
  if(skipStop({stop:ad&&ad.stop}))return skipOut(ad.stop)
  b.detail=(ad&&ad.stop)||x.stop||'页面不匹配';return '待核对'
 }
 await unpause(b);if(!valid())return clicked?'待核对':'已停止'
 j.outreach={at:Date.now(),status:'待核对',action:r.action}
 await save()
 await unpause(b);if(!valid())return '待核对'
 if(!demo())await delayPortal(Math.round(paceOf(b.k)*0.45))
 // 方案 A：BOSS 会话输入框是 Vue 组件，脚本赋值不触发发送按钮；用宿主 CDP 真实输入
 if(x.ready==='chatWrite'&&phase==='chatWriteInspect'){
  let typed=await platformCall('cdpInput',r.url,{params:JSON.stringify({text:r.message})})
  if(!typed){b.detail='招呼语输入失败，请核对';return '待核对'}
  await delayPortal(250)
 }
 let result=await platformCall('act',r.url,{...r,rev:String(r.rev),phase:x.ready})
 if(!result?.clicked){b.detail=result?.stop||'未确认页面动作';return '待核对'}
 clicked=true
 if(x.ready==='openChat'){
  // 方案 A：BOSS 点即时沟通后平台已发默认招呼语，转会话页补发自定义招呼语
  if(r.action==='hello'&&b.k==='BOSS直聘'){
   let chatUrl='https://www.zhipin.com/web/geek/chat'
   await platformCall('open',chatUrl);frameFit.last=''
   phase='chatPick';continue
  }
  phase='write';continue
 }
 if(x.ready==='chatPick'){phase='chatWriteInspect';continue}
 if(x.ready==='chatWrite')phase='chatSent'
 for(let u=0;u<16;u++){
 await delayPortal(400);await unpause(b);if(!valid())return '待核对'
 let state=await platformCall('result',r.url,{...r,rev:String(r.rev),phase})
 if(state?.ok){if(imgInfo)b.detail=imgInfo+(b.detail?'；'+b.detail:'');return r.action==='hello'?'已打招呼':'已投递'}
 if(state?.stop){
  if(state.cool){b.detail=state.stop||'平台提示操作频繁';return '已停止'}
  if(/需网申/.test(state.stop)){b.detail=String(state.stop).replace(/^需网申\|/,'');return '需网申'}
  if(skipStop(state))return skipOut(state.stop)
  if(state.hard||!agentReady()){b.detail=state.stop;return '待核对'}
  let ad=await agentDrive(r,b,true)
  if(ad&&ad.ok){b.detail='智能体：'+(ad.reason||'已回验页面成功证据');return r.action==='hello'?'已打招呼':'已投递'}
  if(skipStop({stop:ad&&ad.stop}))return skipOut(ad.stop)
  b.detail=(ad&&ad.stop)||state.stop;return '待核对'
 }
 }
 if(agentReady()){
  let ad=await agentDrive(r,b,true)
  if(ad&&ad.ok){b.detail='智能体：'+(ad.reason||'已回验页面成功证据');return r.action==='hello'?'已打招呼':'已投递'}
  if(ad&&ad.stop){if(skipStop({stop:ad.stop}))return skipOut(ad.stop);b.detail=ad.stop;return '待核对'}
 }
 b.detail='没有收到明确的页面成功提示，请人工核对';return '待核对'
 }
 b.detail='未识别出匹配的公司、岗位或沟通窗口';return '待核对'
}
async function executeBatch(){
 let a=reviewedBatch
 if(!a||a.space!==db||batch||page!=='delivery'||a.k!==portalKey())return
 let items=all('.batchPick:checked').map(e=>({...a.rows[+e.value],message:$('#msg'+e.value)?v('msg'+e.value):''}))
 if(!items.length||items.some(r=>r.action==='hello'&&(!r.message||r.message.length>500)))return toast('请选择岗位并核对招呼语长度。')
 reviewedBatch=null;closeD()
 return executeItems(a,items)
}
async function executeItems(a,items){
 let cap=dailyCap(),used=dailyDone(a.k),left=Math.max(0,cap-used)
 if(!demo()&&left<=0)return toast(a.k+' 今日已达上限 '+cap+' 条（已做 '+used+'），明天再继续。')
 if(!demo()&&items.length>left){items=items.slice(0,left);toast('今日还剩 '+left+' 条额度，本轮按 '+left+' 条执行。')}
 let b=batch={space:db,k:a.k,stop:false,hint:'正在准备',id:id(),state:'preflight',total:items.length,done:0}
 db.roundsBySite??={};let pending=db.roundsBySite[a.k]={id:b.id,planId:plan().id,planName:plan().name,action:items[0].action,items:[...items]}
 if(!demo()){historyOpen(false);platformURL=items[0].url}
 try{
 let hum=!demo()&&plan().humanize!==false,restAt=hum?6+Math.floor(Math.random()*7):0
 await save();for(let [i,r] of items.entries()){
 if(hum&&i===0){let w=3000+Math.floor(Math.random()*6000);b.hint='拟人等待 '+(w/1000|0)+' 秒后开始 · '+r.company;go();await delayPortal(w);await unpause(b);if(b.stop||db!==b.space||page!=='delivery'){b.state='stopped';break}}
 if(hum&&i>0&&i%restAt===0){let w=(60+Math.floor(Math.random()*121))*1000;b.hint='长休息 '+(w/60000).toFixed(1)+' 分钟（拟人节奏）· 已完成 '+i+' / '+items.length;go();let t0=Date.now();while(Date.now()-t0<w&&!b.stop&&db===b.space&&page==='delivery'){await delayPortal(500);await unpause(b)}if(b.stop||db!==b.space||page!=='delivery'){b.state='stopped';break}}
 if(i&&!demo())await delayPortal(paceOf(b.k))
 await unpause(b);if(b.stop||db!==b.space||page!=='delivery'){b.state='stopped';break}
 let j=demo()?sampleJobs().find(x=>x.id===r.id):job(r.id);if(!j)break
 b.state='running';b.done=i;b.hint=(i+1)+' / '+items.length+' · '+j.company;b.detail='';go()
 let status
 try{status=await runOne(r,b)}catch(e){status='待核对';b.detail=e.message}
 if(db!==b.space)break
 recordResult(j,status,(b.detail?b.detail+' · ':'')+(r.greetSrc?'招呼语：'+(r.greetSrc==='ai'?'智能体按岗位生成':'默认模板'):''),r.action,b.k,b.id)
 if(status==='需网申')toast('已登记「需网申」：'+j.company+' · '+j.role+'；可到网申队列补网申链接后自动填写')
 if(status!=='已停止')pending.items.shift()
 await save()
 if(status==='待核对'){b.state='fuse';b.detail=(b.detail?b.detail+'；':'')+'已熔断：请先到平台核实该岗位结果，再继续剩余岗位。';break}
 if(status==='已停止'){b.state='stopped';break}
 }

 }finally{batch=null;if(!pending.items.length)delete b.space.roundsBySite[b.k];await save();if(db===b.space&&page==='delivery'){if(!demo()&&searchTabs.has(b.k)&&!db.platformLog?.[0]?.status?.includes('待核对'))await returnSearch();else go();platformLog()}if(!demo()&&db===b.space&&items[0]?.action==='hello'&&plan().autoResume===true&&CHAT_URLS[b.k])setTimeout(()=>checkReplies(true),1500)}
}

function platformOptions(p){
 let k=portalKey(),so=NO_GREET.includes(k)
 return '<h3 class="gap">'+E(k)+' · 投递选项</h3>'+(so?'<div class="actionPick"><label class="pill"><input type="radio" checked disabled>仅扫岗（只读取岗位）</label></div><p class="mini">'+E(k)+' 仅支持在工作台内打开页面、扫岗与加入看板，不提供自动打招呼或自动投递；请在平台页面本人完成投递。</p>':
 '<div class="actionPick">'+[['hello-img','打招呼并发送简历图片'],['hello-text','仅发送文字招呼'],['apply','投递在线简历']].map(([key,name])=>'<label class="pill"><input type=radio name=runMode value="'+key+'" '+((p.action==='apply'?key==='apply':key===(plan().imgFirst!==false?'hello-img':'hello-text'))?'checked':'')+((k==='BOSS直聘'&&key==='apply')?' disabled':'')+'>'+name+'</label>').join('')+'</div>'+
 (k==='BOSS直聘'?'<p class="mini">BOSS 直聘以沟通为主，通常无在线投递入口，「投递在线简历」已置灰。</p>':'')+(!db.imgCV?.path?'<p class="mini">提示：发送简历图片附件需先在下方「简历图片附件」上传；未上传时自动只发文字招呼。</p>':''))
}
function platformSwitch(){
 return '<div class="platformSwitch">'+platformNames.map((k,i)=>B(k,'switchConfig('+i+')',portalKey()===k?'sel':'')).join('')+'</div>'
}
function switchConfig(i){
 let k=platformNames[i];if(k===portalKey())return
 let a=autoPrefs(),cur=document.querySelector('input[name=runMode]:checked')?.value
 let dirty=$('#pf_limit')&&((cur==='apply'?'apply':'hello')!==a.action||cur&&cur!=='apply'&&(cur==='hello-img')!==(plan().imgFirst!==false)||Number(v('pf_limit'))!==Number(a.limit)||v('pf_greeting')!==a.greeting)
 if(dirty&&!confirm('当前平台设置还没有保存，切换会丢弃这些修改。继续切换？'))return
 if(!commitConfig())return
 db.portalChoice=k;if(hostnameKey(platformURL)!==portalKey()){platformURL='';observedAddress='';activeSlot='search'}
 go()
}
function commitConfig(){
 if(!$('#z_name'))return true
 let active=$('#z_name')
 commitPlan();return !active.isConnected
}
function watchSettings(){
 let a=$('#pf_limit'),b=$('#pfSlider');if(a&&b)a.oninput=()=>b.value=a.value
}
function togglePause(){if(!batch)return;batch.paused=!batch.paused;go()}
function stopPlatform(){if(!batch)return;batch.stop=true;batch.paused=false;go()}
async function unpause(b){while(b.paused&&!b.stop)await delayPortal(180)}

// P3 定时投递：到点（5 分钟窗口）自动开一轮；遇弹窗 / 输入中 / 任务占用时顺延（30 分钟内），成功后记 fired
let scheduleBusy=false
function schedBlocked(){
 if(scheduleBusy||batch||running||screening)return true
 let dlg=$('dialog');if(dlg&&dlg.open)return true
 let ae=document.activeElement
 return !!(ae&&(ae.isContentEditable||['INPUT','TEXTAREA','SELECT'].includes(ae.tagName)))
}
function dueSchedule(now){
 if(demo()||host.lab||!db||!db.plans?.length)return null
 let day=now.toLocaleDateString('sv-SE'),hm=now.getHours()*60+now.getMinutes(),ms=now.getTime()
 for(let pl of db.plans){if(pl.scheduleOn===false)continue;for(let s of (pl.schedules||[])){
  if(!s||s.enabled===false||s.fired===day)continue
  let m=/^([01]\d|2[0-3]):([0-5]\d)$/.exec(s.time||'');if(!m)continue
  if(s.repeat==='once'&&s.date!==day)continue
  let d=hm-(+m[1]*60+ +m[2]);if(d<0||d>30)continue
  if(d>5&&!(s.holdDay===day&&s.holdAt&&ms-s.holdAt<=1800000))continue
  if(s.lastTry&&ms-s.lastTry<60000)continue
  let k=portals[pl.portal]?pl.portal:portalKey()
  if(NO_GREET.includes(k))continue
  return {pl,s,day}
 }}
 return null
}
function scheduleTick(){
 let now=new Date(),hit=dueSchedule(now)
 if(!hit)return
 if(schedBlocked()){
  if(hit.s.holdDay!==hit.day||!hit.s.holdAt){hit.s.holdDay=hit.day;hit.s.holdAt=now.getTime();save()}
  return
 }
 if(hit.s.holdDay!==hit.day||!hit.s.holdAt){hit.s.holdDay=hit.day;hit.s.holdAt=now.getTime()}
 hit.s.lastTry=now.getTime();save()
 runScheduledRound(hit.pl,hit.s).then(ok=>{
  if(ok){hit.s.fired=hit.day;delete hit.s.holdDay;delete hit.s.holdAt;delete hit.s.lastTry}
  else toast('定时投递未执行成功，稍后自动重试（30 分钟内）。')
  save()
 }).catch(e=>{toast('定时投递失败：'+(e?.message||e));save()})
}
async function runScheduledRound(pl,s){
 if(scheduleBusy||batch||running)return false
 scheduleBusy=true
 try{
  let k=portals[pl.portal]?pl.portal:portalKey()
  if(NO_GREET.includes(k)){toast('定时投递不支持仅扫岗平台。');return false}
  if(db.activePlan!==pl.id)db.activePlan=pl.id
  db.portalChoice=k
  if(!demo()&&dailyDone(k)>=dailyCap()){toast('定时投递：'+k+' 今日已达上限 '+dailyCap()+' 条，本轮不再执行。');return true}
  historyOpen(false);closeD()
  go('delivery')
  toast('定时投递 · '+pl.name+' · '+s.time)
  if(hostnameKey(platformURL)!==k||pl.listUrl&&hostnameKey(pl.listUrl)===k&&platformURL!==pl.listUrl){
   let url=pl.listUrl&&hostnameKey(pl.listUrl)===k?pl.listUrl:portalLists[k]||portals[k]
   await platformOpen(k,url,'search')
   await delayPortal(2500)
  }
  if(hostnameKey(platformURL)!==k){toast('定时投递未能打开 '+k+' 职位页，请检查登录与列表地址。');return false}
  let res=await platformCall('scan',portals[k])
  if(!res?.list?.length){toast('定时投递没有读到岗位列表，请检查登录与列表地址。');return false}
  let prefs=autoPrefs(),hello=prefs.action==='hello'
  let limit=Math.max(1,Math.min(100,+s.qty||+prefs.limit||10))
  let p={...plan(),portal:k},seen=new Set(db.board.filter(j=>j.status>=3&&j.status<7||j.outreach?.status==='已打招呼').map(j=>j.company))
  let items=[],urls=new Set()
  for(let x of res.list){
   if(hostnameKey(x.url)!==k)continue
   let j=db.board.find(o=>o.url===x.url||hostnameKey(o.url)===k&&o.company===x.company&&o.role===x.role)
   if(!j){j={...x,id:id(),rev:0,kind:'',status:0,cv:'',site:k,scan:1,raw:[['月薪',x.pay]]};db.board.push(j)}
   if(j.outreach?.status==='待核对'||urls.has(j.url)||j.status>=3)continue
   let why=hello&&j.outreach?.status==='已打招呼'?'已打招呼':blockReason(j,p,seen)
   if(why)continue
   seen.add(j.company);urls.add(j.url)
   items.push({id:j.id,url:j.url,company:j.company,role:j.role,rev:j.rev,action:prefs.action,message:hello?prefs.greeting.replaceAll('{公司}',()=>j.company).replaceAll('{岗位}',()=>j.role):'',imgFirst:hello&&plan().imgFirst!==false&&!!(db.imgCV&&db.imgCV.path)?1:0,imgPath:hello&&db.imgCV?String(db.imgCV.path||''):''})
   if(items.length>=limit)break
  }
  if(!items.length){toast('定时投递：没有符合条件的待投岗位。');return false}
  // 0.4.32 定时投递：接入智能体时优先按岗位写招呼语（同手动「智能体按岗位写招呼语」的质检）；不合格/失败/无智能体回落默认模板
  if(hello){
   let n=0
   if(agentReady())for(let it of items){
    let j=job(it.id),t=''
    try{t=await aiGreetOne({company:it.company,role:it.role,jd:j?j.jd:''})}catch(e){t=''}
    if(t){it.message=t;it.greetSrc='ai';n++}else it.greetSrc='template'
   }else items.forEach(it=>{it.greetSrc='template'})
   if(n)toast('定时投递：'+n+' / '+items.length+' 条招呼语由智能体按岗位生成，其余用默认模板。')
  }
  let before=db.platformLog?.length||0
  await executeItems({k,space:db},items)
  return (db.platformLog?.length||0)>before
 }finally{scheduleBusy=false}
}

// ───── 平台回复 → 自动发简历 + 按网申档案填平台在线简历（2026-12-22） ─────
const CHAT_URLS={'BOSS直聘':'https://www.zhipin.com/web/geek/chat'}
function replyCtxMatch(j,ctx){let c=String(j.company||'').replace(/\s+/g,''),r=String(j.role||'').replace(/\s+/g,'');return (c&&ctx.includes(c))||(r&&r.length>=2&&ctx.includes(r))||(c.length>=4&&ctx.includes(c.slice(0,4)))}
async function checkReplies(auto=false){
 if(demo()||host.lab){if(!auto)toast('示例或测试区不检查平台回复。');return}
 if(batch||running||screening){if(!auto)toast('当前有任务在运行，结束后再查回复。');return}
 let k=portalKey(),chat=CHAT_URLS[k]||'',moved=false
 if(chat){
  if(platformURL!==chat||activeSlot!=='task'){await platformOpen(k,chat,'task');moved=true;await delayPortal(1800)}
 }else if(!platformURL||hostnameKey(platformURL)!==k){if(!auto)toast('请先打开该平台的「消息 / 沟通」页，再点查回复。');return}
 let r=null;try{r=await platformCall('replies',platformURL)}catch(e){r={stop:e.message}}
 if(!r||r.stop){if(!auto)toast(r?.stop||'没读到回复页。请确认已在平台登录并打开消息列表。');if(moved)returnSearch();return}
 let reqs=r.requests||[]
 if(!reqs.length){if(!auto)toast('当前没有「索要简历」的待处理请求。');if(moved)returnSearch();return}
 let sent=0,held=0
 for(let q of reqs.slice(0,5)){
  let ctx=String(q.ctx||'')+' '+String(q.text||'')
  let j=db.board.find(x=>x.status<3&&x.outreach?.status==='已打招呼'&&replyCtxMatch(x,ctx))
  if(!j)j=db.board.find(x=>x.outreach?.status==='已打招呼'&&replyCtxMatch(x,ctx))
  let c=j?pickReplyResume(j):(db.cvs.length===1?db.cvs[0]:null)
  if(!c){held++;if(j){j.replyNotice={at:Date.now(),text:String(q.text||'').slice(0,120),why:'有多份简历，按岗位匹配不出唯一一份，未自动发送'};}continue}
  let ok=null;try{ok=await platformCall('replyAccept',platformURL,{idx:q.idx,cv:c.name})}catch(e){ok={ok:false,stop:e.message}}
  if(ok?.ok){
   sent++
   if(j){j.resumeSentAt=Date.now();j.resumeSent=c.name;j.replyNotice={at:Date.now(),text:String(q.text||'').slice(0,120),why:'已自动发送《'+c.name+'》',sent:true};j.events??=[];j.events.push({at:new Date().toISOString(),from:j.status,to:j.status,cv:c.id,note:'对方索要简历，已自动发送《'+c.name+'》'})}
   db.platformLog??=[];db.platformLog.unshift({id:id(),at:Date.now(),jobId:j?.id||'',runId:'reply',site:k,action:'reply',status:'已发简历',title:j?jn(j):'未匹配岗位',time:new Date().toLocaleString('zh-CN'),info:'回复索要简历 · 已发《'+c.name+'》'})
  }else{held++;if(j)j.replyNotice={at:Date.now(),text:String(q.text||'').slice(0,120),why:ok?.stop||'发送未确认，请本人核对'}}
 }
 await save()
 if(sent||held)toast('已自动发简历 '+sent+' 个'+(held?'；'+held+' 个需本人确认':'。'))
 else toast('有待处理请求，但没有可以发送的简历。')
 if(page==='delivery')go()
 if(moved&&!batch)setTimeout(()=>returnSearch(),1400)
}
async function fillPlatformProfile(){
 if(demo()||host.lab)return toast('示例或测试区不填表。')
 let k=portalKey()
 if(!safe(platformURL)||hostnameKey(platformURL)!==k)return toast('先在上方打开并登录 '+k+'，进入「在线简历 / 我的简历」页面再点填写。')
 let prof={};try{prof=JSON.parse(await call('profileGet')||'{}')}catch(e){}
 let fields=afFillList(prof)
 if(!fields.length)return toast('网申档案还是空的，请先到「网申档案」页填写或从简历更新。')
 let r=null;try{r=await platformCall('fillProfile',platformURL,{fields})}catch(e){r={error:e.message}}
 if(!r||r.error){toast(r?.error||'页面没有响应，请确认已进入简历填写页并加载完成。');return}
 if(!r.total){toast('当前页没有找到可填写的表单；请先在平台里进入「在线简历 / 我的简历 / 编辑简历」页。');return}
 modal('按网申档案填平台简历','<p>共识别 '+r.total+' 个输入框：<b>已填 '+r.filled+' 项</b>，保留已有值 '+r.skipped+' 项'+(r.empty?'，还有 '+r.empty+' 项空着需要本人核对补填':'')+'。</p>'+(r.filledFields?.length?'<p class="mini">本次填入：'+E(r.filledFields.slice(0,30).join('、'))+(r.filledFields.length>30?' 等':'')+'</p>':'')+'<div class="warn">只补空白字段，不覆盖平台里已经填好的内容，也不会点保存或提交。请在这个页面核对后由本人保存；下拉框/单选若有多个相近选项会跳过。字段依据：网申档案为主，当前简历里能本地识别的字段用来补档案空缺。</div>',B('知道了','closeD()'))
}
