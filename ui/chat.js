'use strict'
function fontMenu(){return '<select aria-label="界面字号" onchange="document.body.dataset.font=saved.font=this.value;save()">'+[['xs','特小字号'],['small','小字号'],['normal','标准字号'],['large','大字号'],['xl','特大字号']].map(([k,t])=>opt(k,t,saved.font||'normal')).join('')+'</select>'}
const modelID=()=>bot().model??saved.models?.[agent]??'',modelLabel=()=>demo()?'示例助手':agent?brands[agent]+' · '+(modelID()||'默认模型'):'选择智能体和模型'
const modelButton=()=>'<button class="link modelbtn" onclick="pickAI()">'+ico('ai')+'<span>'+E(modelLabel())+'</span>'+ico('down')+'</button>'
const buddyIDs='hy4std hy4flash-free hy4flash minimax-m4 qwen4-max minimax-m4-highspeed deepseek-v4.1-flash glm-5.4 glm-5.3 glm-5.3-flash glm-5.3-flashx glm-5.2 space-bunny minimax-m3.1-flash minimax-m3-pay kimi-k3.1-pro-highspeed kimi-k3.1-pro kimi-k3-2 kimi-k2.8-preview deepseek-v4-pro step-5 mimo-v2.6-pro'.split(' ')
let pickK='codebuddy'
function agentInfoOf(k){let inf=(host.agentInfo||{})[k]||{};return {name:brands[k]||k,path:(host.agents||{})[k]||inf.path||'',state:(host.agents||{})[k]?(inf.state||'ready'):'missing',version:inf.version||'',auth:inf.auth||'unknown',install:inf.install||'',login:inf.login||''}}
function agentState(k){let x=agentInfoOf(k);if(x.state==='missing')return 'missing';if(x.state==='broken')return 'broken';if(x.auth==='noauth')return 'noauth';return 'ready'}
function agentStateLabel(k){return {missing:'未安装',broken:'无法运行',noauth:'未登录',ready:'已接入'}[agentState(k)]}
function agentHint(k){let x=agentInfoOf(k),h='<div class="well gap mini" id="agentHint">',st=agentState(k)
if(st==='ready')h+='<b>已接入 '+E(x.name)+'</b>'+(x.version?' · '+E(x.version):'')+'<br><small>'+E(x.path)+'</small>'+(x.auth==='unknown'?'<p>该工具不提供登录状态查询，以实际发送结果为准；若发送提示未登录，点「打开登录窗口」。</p>':'')
else if(st==='noauth')h+='<b>已安装 '+E(x.name)+'，但还没有登录</b><p>'+(k==='dsh'?'点「打开登录窗口」运行 <code>dsh web</code>，在网页 Settings → Models 填入 DEEPSEEK_API_KEY；或直接在系统环境变量设置 DEEPSEEK_API_KEY。完成后回到这里点「重新检测」。':(k==='gemini'?'点「打开登录窗口」运行 gemini 后输入 <code>/auth</code> 用 Google 账号登录，或设置环境变量 GEMINI_API_KEY。完成后回到这里点「重新检测」。':'点「打开登录窗口」，在弹出窗口里用官方账号完成登录；完成后回到这里点「重新检测」。'))+'<br>登录命令：<code>'+E(x.login)+'</code></p>'
else if(st==='broken')h+='<b>已找到 '+E(x.name)+'，但无法运行</b><br><small>'+E(x.path)+'</small><p>重新安装：<code>'+E(x.install)+'</code></p>'
else h+='<b>未检测到 '+E(x.name)+'</b><p>① 在终端运行 <code>'+E(x.install)+'</code> 安装<br>② 运行 <code>'+E(x.login)+'</code> 完成官方登录<br>③ 回到这里点「重新检测」</p>'
return h+'</div>'}
function copyCmd(k,which){let t=agentInfoOf(k)[which];if(!t)return;let done=()=>toast('已复制：'+t);if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(done,()=>toast('复制失败，请手动输入：'+t));else toast('请手动输入：'+t)}
function loginAgent(k){call('agentLogin',k).then(()=>toast('已打开登录窗口：在里面完成登录，再回来点「重新检测」。')).catch(e=>toast(e.message))}
let probed=false,probing=false
function probeAgents(cb){if(probing){if(cb)cb();return}probing=true;call('agentProbe').then(r=>{if(r&&r.agents){host.agents=r.agents;host.agentInfo=r.info}probed=true;if(cb)cb()}).catch(()=>{probed=true}).then(()=>{probing=false})}
function recheckAgents(){toast('正在检测本机智能体与登录状态…');probeAgents(()=>{if($('#wizard'))agentWizard();else pickAI(pickK);toast('检测完成')})}
function agentGuide(){return ['我在 Windows 上使用 LY 求职工作台，本机需要准备好一个命令行智能体（任选其一）。请帮我检查、安装并确认登录状态：','1) Claude Code：安装 npm install -g @anthropic-ai/claude-code；登录 claude auth login；检查 claude auth status（出现 "loggedIn": true 即已登录）','2) Codex：安装 npm install -g @openai/codex；登录 codex login；检查 codex login status（显示 Logged in 即已登录）','3) CodeBuddy：安装 npm install -g @tencent-ai/codebuddy-code；登录 运行 codebuddy 按提示操作','4) Gemini：需 Node 20+；安装 npm install -g @google/gemini-cli；登录 运行 gemini 后输入 /auth 选 Google 账号（或设置 GEMINI_API_KEY）；检查 gemini --version','5) DeepSeek Harness：需 Node ^24.22.3 或 >=26.13.1；安装 npm install -g @deepseek-ai/dsh；配置 DEEPSEEK_API_KEY（或在 dsh web 的 Models 页填写）；检查 dsh --version','要求：先检查 PATH、%USERPROFILE%\\.local、%APPDATA%\\npm 里是否已有这些命令；缺少的给出安装命令；需要浏览器授权或扫码登录时告诉我在哪里操作（授权由我本人确认）；最后逐个运行检查命令并把结果告诉我。不要修改我的项目文件，不要保存我的账号密码。'].join('\n')}
function copyGuide(){let t=agentGuide();let done=()=>toast('已复制配置指令，粘贴给你的智能体（如 WorkBuddy、CodeBuddy）发送即可。');if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(done,()=>toast('复制失败，请手动复制'));else toast('复制失败，请手动复制');return t}
function agentWizard(){
if(host.lab)return
let rows=Object.keys(brands).map(k=>{let x=agentInfoOf(k),st=agentState(k);let acts=(st==='missing'||st==='broken'?B('复制安装命令',`copyCmd('${k}','install')`,'soft'):'')+(st==='noauth'?B('打开登录窗口',`loginAgent('${k}')`,'soft'):'')+(st==='ready'?B('设为当前',`chooseModel('${k}','')`,'soft'):'')
return '<div class="well mini">'+row('<b>'+E(x.name)+' · '+agentStateLabel(k)+'</b><p>'+E(st==='ready'?x.path:st==='missing'?x.install:x.path||x.install)+'</p>',acts)+'</div>'}).join('')
modal('首次使用 · 3 步接好智能体','<div id="wizard"><div class="wStep"><span class="wNum">1</span><div><b class="wT">选一个智能体</b><p>下面任选其一。已装好的显示「已接入」；没装的点「复制安装命令」在终端运行。</p></div></div>'+rows+'<div class="wStep"><span class="wNum">2</span><div><b class="wT">登录授权</b><p>状态为「未登录」时点「打开登录窗口」，在弹出的窗口里用官方账号登录。浏览器里点「同意」必须你本人操作，智能体不能代点。登录完回来点「重新检测」。</p></div></div><div class="wStep"><span class="wNum">3</span><div><b class="wT">试发一句</b><p>关掉本窗口，在底部输入框发「你好」，收到回复就完成了。</p></div></div><div class="guideCallout"><b>不想自己弄？</b>把下面这条配置指令发给你已有的智能体（WorkBuddy、CodeBuddy 等），让它帮你检查、安装和排错；只有浏览器授权那一下需要你本人点。<div class="line gap" style="margin-top:10px">'+B('复制给智能体的配置指令','copyGuide()','cta')+'</div></div></div>',B('重新检测','recheckAgents()','soft')+B('稍后再说','closeD()'))
if(!host.lab&&!probed&&!probing)probeAgents(()=>{if($('#wizard'))agentWizard()})
}
function agentCard(){let x=agent?agentInfoOf(agent):null,st=agent?agentState(agent):'',s='<div class="well gap">'+E(modelLabel())+'</div>'
if(x&&st==='ready')s+='<p class="mini">已检测到：'+E(x.path)+(x.version?'（'+E(x.version)+'）':'')+'</p>'
else if(x&&st==='noauth')s+='<div class="warn">'+E(x.name)+' 已安装但未登录。点「管理智能体」→「打开登录窗口」完成登录。</div>'
else if(x&&st==='broken')s+='<div class="warn">已找到 '+E(x.name)+'，但无法运行。请重新安装后点「重新检测」。</div>'
else if(x)s+='<div class="warn">未检测到 '+E(x.name)+'。按 3 步接入：安装 → 登录 → 选择。</div>'
else s+='<div class="warn">还没接入智能体。按 3 步完成：① 选择智能体 ② 按提示在终端安装或登录 ③ 点「重新检测」。</div>'
let badge=T(x?agentStateLabel(agent):'未接入',x&&st==='ready'?'green':x&&st==='noauth'?'gold':'muted')
let acts=st==='ready'?(B('接入向导','agentWizard()','cta')+B('管理智能体','pickAI()','soft')):(B('接入向导 · 3 步搞定','agentWizard()','cta')+(x?B('管理智能体','pickAI()','soft'):''))
return card(row('<h2>智能体 '+badge+'</h2>',acts)+s+'<p class="mini">先在本机完成官方登录。名称和路径仅用于识别程序，每次发送前都能查看材料。</p>')}
function pickAI(k=agent||'codebuddy'){
pickK=k
if(busy())return
if(demo())return modal('示例助手','示例只使用本机固定回复，不消耗额度。'+(host.lab?'测试区不连接智能体。':''),host.lab?'':P('切换到个人空间','changeMode()'))
let x=agentInfoOf(k),st=agentState(k),ok=st==='ready'
modal('选择智能体与模型','<input class="full" placeholder="搜索模型" id="lookup" oninput="filterModels()"><div class="line gap">'+Object.entries(brands).map(([s,n])=>{let q=agentState(s);return B(n+(q==='ready'?'':' · '+agentStateLabel(s)),`pickAI('${s}')`,s===k?'sel':'')}).join('')+'</div>'+agentHint(k)+'<div class="line gap">'+B('重新检测','recheckAgents()','soft')+(st==='noauth'||st==='ready'?B('打开登录窗口',`loginAgent('${k}')`,'soft'):'')+(st==='missing'||st==='broken'?B('复制安装命令',`copyCmd('${k}','install')`,'soft'):'')+(st==='missing'||st==='broken'?B('复制登录命令',`copyCmd('${k}','login')`,'soft'):'')+'</div><div id="models"></div>',B('接入向导','agentWizard()','cta')+B('断开选择',`chooseModel('','')`)+L('连接设置',`go('settings')`))
if(!host.lab&&!probed&&!probing)probeAgents(()=>{if($('#agentHint'))pickAI(pickK)})
let ids=k==='codex'?host.catalog:(k==='gemini'?((((host.agentInfo||{})[k]||{}).models)||[]):((k==='claude'||k==='dsh')?[]:buddyIDs))
for(let m of ['',...ids]){let btn=document.createElement('button');btn.textContent=(m||((k==='claude'||k==='gemini'||k==='dsh')?'使用 CLI 默认模型':'工具默认模型'))+(k===agent&&m===modelID()?'  ✓':'');btn.className='modeloption'+(k===agent&&m===modelID()?' sel':'');btn.disabled=!ok;btn.onclick=()=>chooseModel(k,m);$('#models').append(btn)}
}
function filterModels(){for(let b of all('.modeloption'))b.hidden=!b.textContent.toLowerCase().includes(v('lookup').toLowerCase())}
function chooseModel(k,m){bot().agent=agent=k;bot().model=m;saved.agent=k;saved.models??={};if(k)saved.models[k]=m;closeD();save();all('.modelbtn span').forEach(n=>n.textContent=modelLabel());if(page==='settings')go()}
function setRange(k,el){$('#range').value=k;all('.choices button').forEach(b=>b.classList.toggle('sel',b===el));rangeUI()}
function editTurn(){
let t=db.reviews[scopeKey()]
if(t&&!v('facts'))return toast('请先告诉我这一轮想怎么改。')
prepare('revise')}
function continuation(c,n,body){let t=db.reviews[scopeKey()];return t&&t.n===n&&t.range!=='hint'&&$('#after')?v('after'):body}
function cleanMsg(x){return x.replace(/\b1\d{10}\b|\d{17}[\dXx]|[\w.-]+@[\w.-]+\.\w+/g,'[已隐藏]')}

let dockSpace=null,draftTimer
function thread(){return bot().lines}
function mountDock(){
let room=bot()
if(dockSpace===room){drawChat();return}
clearTimeout(draftTimer);dockSpace=room
agent=room.agent??saved.agent??''
$('#dock').innerHTML='<div class="dockWrap"><div id="transcript" hidden><div class="row"><strong>'+E(bots[page][0])+'</strong><div class="line">'+L('重新带入','revokeChat()')+L('清空记录','wipeChat()')+B('收起','historyOpen(false)','tiny','down')+'</div></div><div id=msgs aria-live="polite"></div></div>'+
'<div id="composer"><div id="pendingSlot"></div><textarea id="facts" rows="2" aria-label="给求职助手发消息" placeholder="问我求职问题，或直接说说你的经历…"></textarea><div class="row actions"><div class="line">'+B(bots[page][0],'botSettings()','tiny assistantBtn')+modelButton()+'<span id="skillSlot">'+skillBadge()+'</span>'+'<select id="conversationMode" aria-label="对话模式">'+(page==='position'?[['auto','自动访谈'],['intake','定位访谈'],['chat','自由对话']]:[['auto','本模块']]).map(([k,t])=>opt(k,t,bot().mode||'auto')).join('')+'</select></div><div class="line">'+B('对话记录','historyOpen($("#transcript").hidden)','tiny')+B('带入材料','openPreview()','tiny')+P('发送','askChat()','right')+'</div></div></div></div>'
$('#facts').value=live&&live.room===room&&live.original===room.draft?'':bot().draft||''
$('#facts').oninput=()=>{bot().draft=$('#facts').value;clearTimeout(draftTimer);draftTimer=setTimeout(()=>save(),350)}
$('#facts').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&e.keyCode!==229){e.preventDefault();askChat()}}
$('#conversationMode').hidden=page!=='position';$('#transcript').hidden=!room.open;$('#conversationMode').onchange=()=>{bot().mode=v('conversationMode');save()}
drawChat()
}
function historyOpen(show=true){bot().open=show;let t=$('#transcript');if(t)t.hidden=!show;if(show&&t)bottomChat()}
function bottomChat(){let m=$('#msgs');if(m)m.scrollTop=m.scrollHeight}
function drawChat(){
$('#msgs').innerHTML=thread().map(([role,s,tag])=>'<div class="bubble '+(role==='user'?'user':'bot')+'">'+(tag?'<small>'+E(tag)+'</small>':'')+E(s)+(role==='bot'?optionButtons(s):'')+'</div>').join('')||'<p>在下方发送消息。各模块分别保留对话，按 Shift + Enter 换行。</p>'
$('#msgs').insertAdjacentHTML('beforeend',reviewNeeded());livePanel();bottomChat()
if($('#pendingSlot'))$('#pendingSlot').innerHTML=pendingBar()}
function wipeChat(){if(live)return;approvals.delete(bot());if(confirm('清空当前模块的对话？已保存的画像、素材、方向和简历不受影响。')){bot().lines=[];drawChat();save()}}
function clearInput(){$('#facts').value='';bot().draft='';clearTimeout(draftTimer)}
function recordTurn(q,reply,tag,show=true){
let a=thread();a.push(['user',q],['bot',reply,tag]);if(a.length>120)a.splice(0,a.length-120)
clearInput();drawChat();if(show)historyOpen();save()}
function logChange(q,out){recordTurn(q.extra||({hint:'先诊断',part:'修改选中段落',all:'修改整版'})[q.range],out,'简历修改 · '+modelLabel(),false)}
function editControls(c,j,review){
let r=review?.range||'part'
return '<p>先选处理方式，可在底部补充要求。点击下方按钮生成草稿。</p>'+'<div class="line choices"><input type=hidden id=range value="'+r+'">'+[['hint','先诊断'],['part','改一段'],['all','改整版']].map(([k,t])=>B(t,"setRange('"+k+"',this)",'tiny '+(k===r?'sel':''))).join('')+'</div><div id=pickline '+(r==='part'?'':'hidden')+'>'+lineSelect(c)+'</div>'+
'<div class="gap">'+B(review?'继续修改':'开始处理','editTurn()','primary big','ai')+'</div>'+(review?'<div class="gap">'+reviewUI(review,c,j).replace(agentTitle(),'')+'</div>':'')}
function revisionContext(){
let d=db.directions.map(x=>x[0]).join('、'),g=profileGoal()
return ['已选方向 '+d,'专业与偏好 '+[g.major,g.key,g.industry].filter(Boolean).join('、'),...(db.materials||[]).map(m=>'已确认素材 '+m.text).slice(-3),...thread().slice(-4).map(x=>x[1])].join('\n').slice(-3500)+'\n'}
function askChat(){
if(busy()||$('dialog').open)return
let q=v('facts');if(!q){$('#facts').focus();return toast('请写下回答或问题。')}
let mode=v('conversationMode')
if(mode==='auto')mode=page==='position'?'intake':'chat'
if(mode==='intake'&&db.pending){toast('有一条新提取的信息待你核对，核对后才能继续访谈。');return reviewAnswer()}
if(demo()){if(mode==='intake')return receiveAnswer(q,JSON.stringify({reply:'示例中你提到了整理票据。你亲自核对过哪些内容？',facts:{},directions:[{direction:'财务核算',tier:'中',job_titles:['财务','会计'],evidence:'示例简历有报销和发票整理经历。'}]}))
return recordTurn(q,'这是固定示例。试着补充你具体负责的动作和能够核实的结果。','示例助手')}
if(!agent||!host.agents[agent])return pickAI()
let prev=thread().slice(-8).map(x=>(x[0]==='user'?'考生：':'助手：')+x[1]).join('\n').slice(-4200)
let ctx=mode==='intake'?intakeContext():botContext()
if(bot().guide)ctx='本模块补充说明：'+bot().guide+'\n'+ctx
previewChat(mode,q,ctx,prev)}

function skillBadge(){
 if(demo()||host.lab)return ''
 let cur=typeof activeSkill==='function'?activeSkill():''
 let nameOf=k=>{let m=typeof skillInfoMap!=='undefined'&&skillInfoMap[k.toLowerCase()];return m?m[0]+' · '+k:k}
 if(page==='skills'){
  let list=typeof pageSkills==='function'?pageSkills():[]
  if(!list.length)return '<button class="link" onclick="packTip()" title="本功能需要导入 lySkill 或校招日更表">未安装 LYSKILL · 点此查看</button>'
  return '<select id="skillSel" aria-label="技能库对话技能" title="技能库本次对话使用的技能" onchange="pickSkillPage(this.value)">'+opt('@none','内置提示',cur||'@none')+list.map(k=>opt(k,nameOf(k),cur)).join('')+'</select>'
 }
 let prim=typeof primarySkill!=='undefined'?primarySkill[page]:''
 if(!prim||!hasSkill(prim))return '<button class="link" onclick="packTip()" title="本功能需要导入 lySkill 或校招日更表">未安装 LYSKILL · 点此查看</button>'
 return '<span class="skillNow" title="本板块固定使用该技能">本板块技能：'+E(nameOf(canonSkill(prim)))+'</span>'
}
function pickSkillPage(k){saved.skillPick??={};saved.skillPick.skills=k;save();toast(k==='@none'?'技能库改用内置提示':'技能库技能：'+k)}
function chosenOpts(){
 let f=typeof $==='function'?$('#facts'):null;
 return new Set(String(f&&f.value||'').trim().split(/\s+/).filter(Boolean))
}
function optBtn(code,label,chosen){
 return '<button class="tiny'+(chosen.has(code)?' sel':'')+'" data-opt="'+E(code)+'" onclick="fillOption(\''+code+'\')">'+E(code+'. '+label)+'</button>'
}
function optionButtons(s){
 let t=String(s||''),lines=t.split(/\r?\n/),groups=[],cur=null,flatA=[],chosen=chosenOpts();
 let qRe=/^\s*(?:([1-9])[.、)）]|[（(]([1-9])[)）]|([\u2460-\u2468]))\s*(.{1,120})$/;
 let aRe=/^\s*(?:([A-Z])[.、)）:：]|[（(]([A-Z])[)）])\s*(.{1,80})$/;
 for(let line of lines){
  let q=line.match(qRe),a=line.match(aRe);
  if(q){cur={n:+(q[1]||q[2]||(q[3].codePointAt(0)-0x245F)),title:q[4].replace(/\*\*/g,'').trim(),opts:[]};groups.push(cur);continue}
  if(a){let item=[a[1]||a[2],a[3].replace(/\*\*/g,'').trim()];if(cur)cur.opts.push(item);else flatA.push(item)}
 }
 let withOpts=groups.filter(g=>g.opts.length>=2);
 if(withOpts.length){
  return withOpts.map(g=>'<div class="optGroup"><div class="optGroupTitle">'+E(g.n+'. '+g.title)+'</div><div class="line gap optBtns">'+g.opts.map(([k,v])=>optBtn(g.n+k,v,chosen)).join('')+'</div></div>').join('')
 }
 if(flatA.length>=2&&flatA.length<=9){
  return '<div class="line gap optBtns">'+flatA.map(([k,v])=>optBtn(k,v,chosen)).join('')+'</div>'
 }
 let ms=[...t.matchAll(/^\s*(?:([1-9])[.、)）]|[（(]([1-9])[)）]|([\u2460-\u2468]))\s*(.{1,60})$/gm)].map(m=>[+(m[1]||m[2]||(m[3].codePointAt(0)-0x245F)),m[4].replace(/\*\*/g,'').trim()])
 if(ms.length<2||ms.length>9){
  ms=[...t.matchAll(/([\u2460-\u2468])\s*([^\u2460-\u2469\n]{1,60})/g)].map(m=>[m[1].codePointAt(0)-0x245F,m[2].replace(/\*\*/g,'').trim()])
  if(ms.length<2||ms.length>9)return ''
 }
 return '<div class="line gap optBtns">'+ms.map(([n,t])=>'<button class="tiny'+(chosen.has(String(n))?' sel':'')+'" data-opt="'+n+'" onclick="fillOption(\''+n+'\')">'+E(t)+'</button>').join('')+'</div>'
}
function fillOption(n){
 let f=$('#facts');if(!f)return;
 let code=String(n).trim(),tokens=String(f.value||'').trim().split(/\s+/).filter(Boolean),qm=code.match(/^([1-9])([A-Z])$/);
 if(qm){
  let q=+qm[1];
  tokens=tokens.filter(x=>!new RegExp('^'+q+'[A-Z]$').test(x));
  let idx=tokens.findIndex(x=>{let m=x.match(/^([1-9])[A-Z]$/);return m&&+m[1]>q});
  if(idx<0)idx=tokens.length;
  tokens.splice(idx,0,code);
 }else if(!tokens.includes(code))tokens.push(code);
 f.value=tokens.join(' ')+' ';
 f.focus();f.dispatchEvent(new Event('input'));
 document.querySelectorAll('.optBtns button[data-opt]').forEach(b=>b.classList.toggle('sel',b.getAttribute('data-opt')===code));
 toast('已选 '+code+'，当前作答：'+(tokens.join(' ')||'无')+'，可继续点选后发送。')
}

const noDockPages=['delivery','rules','stats']
function dockSet(k){
 let off=noDockPages.includes(k),el=$('#dock')
 if(off){el.style.display='none';el.innerHTML='';dockSpace=null}
 else{el.style.display='';mountDock()}
}

// 0.4.33 从登录窗口切回时自动重测智能体状态，不再要求手动点「重新检测」
let lastFocusProbe=0
window.addEventListener('focus',()=>{if(typeof host==='undefined'||!host||host.lab||typeof saved==='undefined'||demo()||probing)return;let t=Date.now();if(t-lastFocusProbe<4000)return;lastFocusProbe=t;let before=Object.keys(brands).map(agentState).join(',');probeAgents(()=>{let after=Object.keys(brands).map(agentState).join(',');if($('#wizard'))agentWizard();else if(before!==after&&page==='settings'&&!$('dialog').open&&!busy())go()})})
