'use strict'
const bindings={
 'lyskill-start':[],'lyskill-resume':['position','edit','me'],'lyskill-positions':['jobs'],'lyskill-soe-daily':['jobs'],
 'lyskill-apply':['queue','delivery'],'resume-autofill-agent':['queue'],'lyskill-apply-track':['board','daily','stats'],'lyskill-interview':[],
 'lyskill-zc':[],'lyskill-schedule':[],'lyskill-papertoexam':[],'lyskill-bookshelf':[],'lyskill-cangjie':[]
}
const primarySkill={position:'lyskill-resume',edit:'lyskill-resume',me:'lyskill-resume',jobs:'lyskill-soe-daily',queue:'lyskill-apply',delivery:'lyskill-apply',board:'lyskill-apply-track',daily:'lyskill-apply-track',stats:'lyskill-apply-track',interview:'lyskill-interview',skills:'lyskill-start'}
const skillInfoMap={
 'lyskill-start':['总入口','不知道从哪开始、考公还是求职、先做哪一步时先问它。','全局 / 技能库'],
 'lyskill-resume':['简历优化','素材挖掘访谈、价值翻译、逐岗定制与收尾检查。','简历定位 / 简历制作 / 我的资料'],
 'lyskill-positions':['岗位入口','各赛道权威官网与岗位表下载入口。','技能库（单独对话）'],
 'lyskill-soe-daily':['校招日报','央国企与全类型校招每日汇总、定制日报。','岗位筛选'],
 'lyskill-apply':['网申执行','四关制网申：登录、定岗、填表、审核提交。','网申队列 / 投递首页'],
 'resume-autofill-agent':['辅助填表','网申表单识别与辅助填写。','技能库（单独对话）'],
 'lyskill-apply-track':['投递跟踪','登记投递、更新进度、看下一步该做什么。','投递看板 / 日常跟进 / 投递分析'],
 'lyskill-interview':['面试教练','按轮次与岗位做面试练习、点评与复盘。','技能库（单独对话）'],
 'lyskill-zc':['政策问答','国考 / 省考公告与报考政策原文问答。','技能库'],
 'lyskill-schedule':['备考计划','按考试日期生成分阶段每日学习计划。','技能库'],
 'lyskill-papertoexam':['真题转考试','把带答案的真题转成离线交互考试页。','技能库'],
 'lyskill-bookshelf':['练习册书架','把练习册考试页聚合为索引书架。','技能库'],
 'lyskill-cangjie':['拆老师','把老师 / 讲义 / 视频蒸馏为私人学习技能。','技能库']
}
const SKILL_ALL=['lyskill-resume','lyskill-soe-daily','lyskill-positions','lyskill-apply','lyskill-apply-track','lyskill-interview','lyskill-start','lyskill-zc','lyskill-schedule','lyskill-papertoexam','lyskill-bookshelf','lyskill-cangjie','resume-autofill-agent']
// 0.4.65 · 技能显示中文名（英文 ID 放括号里），下拉与提示都能看懂
function skillLabel(k){k=String(k||'');let m=skillInfoMap[k.toLowerCase()];return m&&m[0]?m[0]+'（'+k+'）':k}
const SKILL_JOB=['lyskill-start','lyskill-resume','lyskill-positions','lyskill-soe-daily','lyskill-apply','resume-autofill-agent','lyskill-apply-track','lyskill-interview']
const SKILL_EXAM=['lyskill-zc','lyskill-schedule','lyskill-papertoexam','lyskill-bookshelf','lyskill-cangjie']
function skillList(){return (host&&host.skills||[]).map(x=>typeof x==='string'?x:(x&&x.name)||'').filter(Boolean)}
function hasSkill(k){k=String(k||'').toLowerCase();return !!k&&skillList().some(x=>x.toLowerCase()===k)}
function canonSkill(k){k=String(k||'').toLowerCase();return skillList().find(x=>x.toLowerCase()===k)||''}
const AUTHOR_WX='liyang7078',REPO_URL='https://github.com/liyang7078/LYCampus'
function copyAuthor(){try{call('clip',AUTHOR_WX).then(()=>toast('已复制作者微信：'+AUTHOR_WX)).catch(()=>toast('作者微信：'+AUTHOR_WX))}catch(e){toast('作者微信：'+AUTHOR_WX)}}
// 0.4.61 · 缺口弹窗分层：A 无技能 / B 缺本模块技能 / C 只页内横幅不弹；D 常驻服务卡
function gapDay(){let d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function gapShown(k){let g=saved.gapTip;return !!(g&&g.d===gapDay()&&(g.k||[]).includes(k))}
function gapMark(k){let d=gapDay();if(!saved.gapTip||saved.gapTip.d!==d)saved.gapTip={d:d,k:[]};if(!saved.gapTip.k.includes(k))saved.gapTip.k.push(k);try{save()}catch(e){}}
function gapSkillName(k){let m=(typeof skillInfoMap!=='undefined'&&skillInfoMap[String(k||'').toLowerCase()])||[];return m[0]||k||'LYSKILL 技能'}
function packTip(kind){
 if(demo()||host.lab||!host)return
 let sk=(typeof skillList==='function'?skillList():[]),ex=typeof kind==='string'?kind:''
 let key=(ex==='all'||ex==='any'||ex==='sheet')?'':String(ex||(typeof primarySkill!=='undefined'?primarySkill[page]:'')||'').toLowerCase()
 let layer=sk.length?'B':'A'
 if(layer==='B'&&(!key||hasSkill(key)))return
 let k=layer+'|'+(key||'all')
 if(gapShown(k)){toast(layer==='A'?'本机还没扫到 LYSKILL 技能：到「技能库」重新扫描或添加扫描目录。':'还差技能 '+gapSkillName(key)+'：到「技能库」重新扫描或添加扫描目录。');return}
 gapMark(k)
 if(layer==='A'){
  modal('这一步要用 LYSKILL 技能','<div class="guideBox"><p class="guideLead">工作台负责看板和本地调用，真正干活的是 LYSKILL 技能包。本机还没扫到它。</p><div class="well"><b>已买过：</b>到「技能库」点「重新扫描」或「添加扫描目录」，不用再装一遍。<br><b>还没装：</b>加作者微信 <b>'+AUTHOR_WX+'</b>，领考生版 ZIP。</div><div class="guideContact"><span>作者微信：<b>'+AUTHOR_WX+'</b></span><span>GitHub：github.com/liyang7078/LYCampus</span></div></div>',
   B('我知道了','closeD()')+'<button type="button" class="primary" onclick="copyAuthor()">复制作者微信 '+AUTHOR_WX+'</button>'+L('去技能库扫描',"closeD();go('skills')")+L('打开 GitHub 仓库',"call('go',\'"+REPO_URL+"\')"))
  return
 }
 let nm=gapSkillName(key)
 modal('还差一个技能：'+nm,'<div class="guideBox"><p class="guideLead">别的模块能用，这个按钮单独要 <b>'+E(nm)+'</b>（<code>'+E(key)+'</code>）。</p><div class="well">补上后点「重新扫描」就行，不用整包重装。<br>没有这个技能：加作者微信 <b>'+AUTHOR_WX+'</b>。</div><div class="guideContact"><span>作者微信：<b>'+AUTHOR_WX+'</b></span><span>GitHub：github.com/liyang7078/LYCampus</span></div></div>',
  B('关闭','closeD()')+'<button type="button" class="primary" onclick="copyAuthor()">复制作者微信 '+AUTHOR_WX+'</button>'+B('重新扫描',"closeD();typeof rescanSkills==='function'&&rescanSkills()")+L('打开 GitHub 仓库',"call('go',\'"+REPO_URL+"\')"))
}
function gapBanner(pg){
 if(demo()||host.lab||!host)return ''
 if(!['position','board','edit','queue','daily','skills'].includes(pg))return ''
 let s=(typeof syncState==='object'&&syncState)?syncState:null,line=''
 if(s&&s.ok===false)line='<b>还没连上考生工作目录</b>：工作台只读 LYSKILL 定稿产物，绑好目录后这里才会出数据。'+B('绑定工作目录','syncBind()')+B('同步 LYSKILL','syncPull(true)')
 else if(s&&s.ok&&!s.profile&&!s.cards)line='<b>技能已就绪，还没有简历定位成果</b>：在 LYSKILL 里跑完「简历定位」，定稿会自动出现在这里。'+B('同步 LYSKILL','syncPull(true)')+B('绑定工作目录','syncBind()')
 if(!line)return ''
 return '<div class="staleBar"><div class="staleRow">'+line+'</div></div>'
}
// 0.4.63 · 进入数据类板块时：缺技能 → 引流弹窗（本板块内容 = LYSKILL 使用后的可视化数据资料）
const gapDataPages=['position','board','stats','daily','edit','me','queue','delivery']
function gapIntro(pg){
 if(demo()||host.lab||!host)return
 if(!gapDataPages.includes(pg))return
 let sk=(typeof skillList==='function'?skillList():[])
 let key=String((typeof primarySkill!=='undefined'&&primarySkill[pg])||'').toLowerCase()
 if(sk.length){if(key&&!hasSkill(key))packTip(key);return}
 let k='D|'+pg
 if(gapShown(k))return
 gapMark(k)
 modal('这是 LYSKILL 的可视化数据','<div class="guideBox"><p class="guideLead">本板块内容为 LYSKILL 功能使用后的可视化数据资料。请联系作者获取 LYSKILL 考生版。</p><div class="well"><b>已买过：</b>到「技能库」点「重新扫描」或「添加扫描目录」，不用再装一遍。<br><b>还没装：</b>加作者微信 <b>'+AUTHOR_WX+'</b>，领考生版 ZIP。</div><div class="guideContact"><span>作者微信：<b>'+AUTHOR_WX+'</b></span><span>GitHub：github.com/liyang7078/LYCampus</span></div></div>',
  B('我知道了','closeD()')+'<button type="button" class="primary" onclick="copyAuthor()">复制作者微信 '+AUTHOR_WX+'</button>'+L('去技能库扫描',"closeD();go('skills')")+L('打开 GitHub 仓库',"call('go',\'"+REPO_URL+"\')"))
}
function serviceCard(){
 return card('<h2>想找人帮你看一眼？</h2><p class="mini">技能跑完，方向和简历要有人拍板、或想要考生版技能包，都可以加作者微信 <b>'+AUTHOR_WX+'</b>。</p><div class="line gap">'+B('复制作者微信','copyAuthor()','soft')+L('打开 GitHub 仓库',"call('go',\'"+REPO_URL+"\')")+'</div>')
}
function whyUnavailable(){
 let sk=(typeof skillList==='function'?skillList():[]),hasA=!!(agent&&typeof agentState==='function'&&agentState(agent)==='ready'),hasT=!!(typeof syncState==='object'&&syncState&&syncState.ok);
 let ok=b=>T(b?'已就绪':'未就绪',b?'green':'gold');
 modal('功能用不了？先看缺什么','<div class="guideBox"><p class="guideLead">大部分“点了没反应 / 用不了”只差下面某一项：</p><div class="well"><div class="row"><span>LYSKILL 技能包</span>'+ok(sk.length>0)+'</div><div class="row"><span>考生工作目录（LYSKILL 定稿产物）</span>'+ok(hasT)+'</div><div class="row"><span>AI 智能体（已登录，可选）</span>'+ok(hasA)+'</div></div><p>缺哪一项，就加作者微信 <b>'+AUTHOR_WX+'</b> 领取对应组件；智能体问题也可以让作者帮你看一眼登录。</p></div>',
  B('关闭','closeD()')+'<button type="button" class="primary" onclick="copyAuthor()">复制作者微信 '+AUTHOR_WX+'</button>'+L('打开 GitHub 仓库',"call('go',\'"+REPO_URL+"\')")+L('做环境自检',"closeD();openCheckup()"))
}
function needPack(kind){
 if(demo()||host.lab||!host)return false
 let explicit=typeof kind==='string'&&kind,miss=false
 if(explicit==='sheet')miss=!(typeof rows!=='undefined'&&rows&&rows.length)
 else if(explicit==='any'||explicit==='all')miss=!skillList().length
 else{
  let key=String(explicit||(typeof primarySkill!=='undefined'?primarySkill[page]:'')||'').toLowerCase()
  if(!key)return false
  miss=!hasSkill(key)
 }
 if(!miss)return false
 packTip(explicit||'');return true
}
function pageSkills(){
 if(demo()||(host&&host.lab))return []
 if(page==='skills')return skillList()
 let out=[]
 for(let [k,pages] of Object.entries(bindings))if(!pages.length||pages.includes(page))out.push(k)
 if(page!=='skills')out=out.filter(k=>bindings[k].includes(page))
 let p=primarySkill[page]
 out.sort((a,b)=>Number(a!==p)-Number(b!==p))
 return out.filter(hasSkill).map(canonSkill)
}
function moduleTitles(k){return names[k]||k}
let incomingModules=null
function routes(){return JSON.parse(host.modules||'{}')}
function activeSkill(){
 if(demo()||host.lab)return ''
 let pick=(saved.skillPick&&(saved.skillPick[page]||saved.skillPick.global))||''
 if(pick==='@none')return ''
 if(pick&&hasSkill(pick))return canonSkill(pick)
 if(page==='skills'){
  if(hasSkill('lyskill-start'))return canonSkill('lyskill-start')
  let l=skillList();return l.length?canonSkill(l[0]):''
 }
 let prim=primarySkill[page]
 return prim&&hasSkill(prim)?canonSkill(prim):''
}
function selectedModule(){
 if(demo())return
 let m=routes()
 return m[page]
}
function moduleCard(){
 let m=Object.keys(routes()),inst=skillList(),info=host.skillInfo||{},miss=SKILL_ALL.filter(k=>!hasSkill(k))
 let noRefs=inst.length&&Object.values(info).every(v=>v&&v.references===false)
 return card(row('<h2>LYSKILL 技能</h2>',T(inst.length?inst.length+' 个已找到':'未安装',inst.length?'green':'muted'))+
 (inst.length?'<p class="mini">已找到（只扫描 LYSKILL 考生版，共 13 项）：'+E(inst.map(skillLabel).join('、'))+'。'+(noRefs?'<b> 缺少 references 共享目录，请重新导入考生版 ZIP 或检查技能来源目录。</b>':' 已含 references 共享目录。')+'</p><p class="mini">各板块固定使用自己的专属技能（缺件会弹窗提示导入）。技能在 本机数据\\技能工作区 内运行，可读取技能脚本，产物写在该目录。</p>':'<div class="warn">还没有找到 LYSKILL 考生版技能，各板块目前使用内置提示词。请导入考生版 ZIP（或单技能 ZIP），或到「技能库」添加扫描目录。</div>')+
 (inst.length&&miss.length?'<p class="mini">未安装：'+E(miss.map(skillLabel).join('、'))+'</p>':'')+
 (demo()?'<p>示例与测试区不使用个人技能。</p>':'<div class="line gap">'+P('导入考生版 ZIP','readModules()')+B('技能库','go(\'skills\')')+B('旧版章节说明','listModules()')+'</div>'))
}
function skillInfoOf(k){let info=host.skillInfo||{},key=Object.keys(info).find(x=>x.toLowerCase()===String(k||'').toLowerCase());return key?info[key]:null}
function skillOriginOf(k){let i=skillInfoOf(k);return i&&i.origin?i.origin:''}
function skillSourceList(){return (host.skillSources||[]).map((s,i)=>{
 let act=s.custom?B('移除','removeSkillSource('+i+')','tiny soft'):T(s.exists?(s.local?'本机导入':'只读扫描'):'目录不存在',s.exists?'muted':'gold');
 return '<div class="row"><div><b>'+E(s.origin)+'</b> <small>'+E(s.dir)+'</small></div><div class="line">'+act+'</div></div>'
}).join('')}
function appLYSKILLScan(r){if(!r)return;if(r.skills)host.skills=r.skills;if(r.skillInfo)host.skillInfo=r.skillInfo;if(r.sources)host.skillSources=r.sources}
async function rescanSkills(){try{let r=await call('skillScan');appLYSKILLScan(r);go();toast('扫描完成：共 '+((r&&r.skills)||[]).length+' 个技能')}catch(e){toast(e.message)}}
async function addSkillSource(){try{let r=await call('skillAddSource');appLYSKILLScan(r);go();toast('已更新扫描目录')}catch(e){toast(e.message)}}
async function removeSkillSource(i){let s=(host.skillSources||[])[i];if(!s)return;try{let r=await call('skillRemoveSource',s.dir);appLYSKILLScan(r);go();toast('已移除扫描目录')}catch(e){toast(e.message)}}
function skillLibrary(){
 if(demo())return title('技能库','示例空间不调用技能。',B('切换到个人空间','changeMode()'))+card('<p>个人空间里可按已安装的 LYSKILL 技能逐个对话。</p>')
 let inst=skillList(),info=host.skillInfo||{},cur=activeSkill()
 let noRefs=inst.length&&Object.values(info).every(v=>v&&v.references===false)
 let srcs=host.skillSources||[]
 let cardOf=k=>{let meta=skillInfoMap[k]||[k,'',''],ok=hasSkill(k),o=ok?skillOriginOf(k):''
  return '<article class="'+(cur&&cur.toLowerCase()===k?'focus':'')+'">'+row('<b>'+E(meta[0])+' '+T(ok?'已安装':'未安装',ok?'green':'muted')+'</b>',ok?B(cur&&cur.toLowerCase()===k?'当前技能':'切换为当前技能',"pickSkill('"+k+"')",'tiny'+(cur&&cur.toLowerCase()===k?' sel':'')):'')+
   (ok?'<p class="mini">来源：'+E(o||'本机导入')+'</p>':'')+'<p class="mini">'+E(k)+' · '+E(meta[1])+'</p><p class="mini">工作台落点：'+E(meta[2])+'</p></article>'}
 let cards=SKILL_JOB.map(cardOf).join(''),examCards=SKILL_EXAM.map(cardOf).join('')
 return title('技能库','只扫描 LYSKILL 考生版技能（12 个 LYSKILL 技能 + 辅助填表，共 13 项；本机导入优先，外部已装目录只读不复制）。选中技能后在下方对话框直接提问，定稿产物自动同步到对应板块。',P('导入考生版 ZIP','readModules()')+B('重新扫描','rescanSkills()','soft')+B('添加扫描目录','addSkillSource()','soft'))+
  (inst.length?'':'<div class="warn">还没有扫描到技能。点上方「重新扫描」或「添加扫描目录」；也可以导入考生版 ZIP（安装到 本机数据\\技能）。</div>')+
  (noRefs?'<div class="warn">缺少 references 共享目录，技能里的「../references」会读不到：请检查技能来源目录，或重新导入考生版 ZIP。</div>':'')+
  card(row('<h2>总入口 · LYSKILL-start</h2>',hasSkill('lyskill-start')?(cur==='LYSKILL-start'?T('当前技能','green'):B('切换为当前技能',"pickSkill('lyskill-start')",'tiny')):T('未安装','muted'))+'<p>不知道从哪开始、考公还是求职、先做哪一步——在下方对话框直接问。当前技能：<b>'+E(cur?skillLabel(cur):'未使用技能')+'</b>。</p>')+
  '<h3 class="gap">求职主线 · '+SKILL_JOB.length+' 项</h3><div class="cols gap">'+cards+'</div>'+
  '<details class="gap"><summary>考公 / 存量技能 · '+SKILL_EXAM.length+' 项（默认收起，展开查看或对话）</summary><div class="cols gap">'+examCards+'</div></details>'+
  '<details class="gap"><summary>扫描目录 · '+srcs.length+' 个（自动发现已装技能，只读不改）</summary><div class="well mini">'+(skillSourceList()||'<p class="mini">暂无扫描目录</p>')+'<p class="mini">优先级：本机导入 → 外部智能体已装目录 → 手动添加目录；同名技能取靠前的那一份。</p></div></details>'+
  '<div class="gap">'+serviceCard()+'</div>'
}
function pickSkill(k){saved.skillPick??={};saved.skillPick[page]=k;save();go();toast(k==='@none'?'本页改用内置提示':'当前技能：'+(typeof skillLabel==='function'?skillLabel(k):k))}
function listModules(){
 if(demo())return
 let r=routes()
 modal('已连接的模块',Object.keys(r).map(k=>'<article>'+row('<b>'+E(moduleTitles(k))+'</b>',L('断开',"unplug('"+k+"')"))+'<p>'+E(r[k].file)+' · '+E(r[k].name)+'</p><details><summary>查看内容</summary><div class="doc">'+E(r[k].text)+'</div></details></article>').join('')||'<p>各板块正在使用内置任务说明。断开扩展说明会保留已有对话和成果。</p>',B('完成','closeD()'))
}
async function unplug(k){let r=routes();delete r[k];let res=await call('saveModules',JSON.stringify(r));host.modules=res.modules??host.modules;host.skills=res.skills??host.skills;host.skillInfo=res.skillInfo??host.skillInfo;go();listModules()}
async function readModules(){
 if(demo()&&!host.lab)return
 if(!host.lab){
  let auto=null;try{auto=await call('readModulesAuto')}catch(e){}
  if(auto&&auto.entries){if(auto.skills)host.skills=auto.skills;if(auto.skillInfo)host.skillInfo=auto.skillInfo;toast('已自动找到考生版 ZIP：'+auto.file);reviewModules(auto);return}
 }
 let zip=await call('readModules')
 if(zip){if(zip.skills)host.skills=zip.skills;if(zip.skillInfo)host.skillInfo=zip.skillInfo;reviewModules(zip)}
}
function excerpts(body){
 let out=[],current=null
 for(let line of body.replace(/\r/g,'').split('\n')){
 let m=line.match(/^#{1,4}\s+(.+)$/)
 if(m){current={heading:m[1].trim().slice(0,96),lines:[]};out.push(current)}
 else if(current)current.lines.push(line)
 }
 let parts=out.map(x=>({heading:x.heading,text:x.lines.join('\n').trim()})).filter(x=>x.text.length>15)
 return parts.length?parts:[{heading:'说明正文',text:body.trim()}]
}
function reviewModules(zip){
 let arr=[],seen=new Set()
 for(let [name,body] of Object.entries(zip.entries).sort(([a],[b])=>Number(a==='resume-autofill-agent'||a==='lyskill-schedule')-Number(b==='resume-autofill-agent'||b==='lyskill-schedule'))){
 if(!bindings[name]?.length){(zip.library??=[]).push(name);continue}
 let parts=excerpts(body)
 for(let key of bindings[name]||[]){
 let targets=[[key,null]]
 for(let [k,part] of targets){
 let re={position:/能力画像|定位访谈|定位|方向分流/,jobs:/过滤呈现/,rules:/过滤呈现/,edit:/价值翻译/,board:/状态机/,daily:/固定七段|首次设置/,stats:/台账字段/,queue:/五条铁律|字段/,delivery:/沟通话术/,me:/素材挖掘/,settings:/分流判定/}[k]
 let ix=Math.max(0,part?parts.indexOf(part):parts.findIndex(p=>re?.test(p.heading)))
 arr.push({name,k,parts,ix,check:!seen.has(k)});seen.add(k)
 }
 }}
 if(!arr.length){go();return toast(zip.library?.length?'已安装到技能库：'+zip.library.join('、'):'这个包没有可连接到求职板块的章节。')}
 incomingModules={arr,file:zip.file}
 let m=routes()
 modal(host.lab?'模拟匹配 · 不保存、不发送':'选择板块与说明','<b>'+E(zip.file)+'</b>'+(zip.skills?.length?'<p class="notice mini">已安装 '+zip.skills.length+' 个技能包到 本机数据\\技能：'+E(zip.skills.join('、'))+'。对话时按所选板块自动带上对应技能目录，由智能体读取 SKILL.md、references 与 scripts。</p>':'')+'<p>下方可按需为各板块绑定固定说明（超长章节只取前 4500 字，可编辑）；已安装技能时以技能目录为准。测试区不会发送，不会自动执行包内脚本。</p>'+
 (zip.library?.length?'<p class="mini">技能库可用：'+E(zip.library.join('、'))+'（在「技能库」页逐个对话）</p>':'')+(zip.skipped.length?'<p>未接入的其他技能　'+E(zip.skipped.join('、'))+'</p>':'')+
 arr.map(({name,k,parts,ix,check},i)=>'<article class="moduleChoice"><label><input type="checkbox" id="mod'+i+'" '+(check?'checked':'')+'> '+E(moduleTitles(k))+(m[k]?' · 将替换原说明':'')+'</label><small>'+E(name)+'</small><select aria-label="选择章节" onchange="replaceSection('+i+',this.value)">'+parts.map((p,j)=>opt(String(j),p.heading,String(ix))).join('')+'</select><details><summary id="size'+i+'">查看或编辑</summary>'+area('发送时引用的说明','extract'+i,'',6)+'</details></article>').join(''),host.lab?P('关闭预览','closeD()'):B('取消','closeD()')+P('保存到所选板块','attachModules()'))
 arr.forEach((x,i)=>replaceSection(i,x.ix))
}
function replaceSection(i,j){
 let a=incomingModules.arr[i],t=a.parts[+j].text
 a.ix=+j;$('#extract'+i).value=t.slice(0,4500)
 $('#size'+i).textContent='查看或编辑 · '+(t.length>4500?'已截取前 4500 字':t.length+' 字')
}
async function attachModules(){
 if(demo())return
 let {file,arr}=incomingModules,r=routes(),set=new Set()
 for(let [i,{name,k}] of arr.entries()){
 if(!$('#mod'+i).checked)continue
 if(set.has(k))return toast(moduleTitles(k)+' 同时选了两项，请保留一个。')
 let text=v('extract'+i)
 if(!text||text.length>4500)return toast('请核对 '+moduleTitles(k)+' 的文字长度。')
 set.add(k);r[k]={file,name,text,skill:name}
 }
 if(!set.size)return toast('至少选择一个板块。')
 let res=await call('saveModules',JSON.stringify(r));host.modules=res.modules??host.modules;host.skills=res.skills??host.skills;host.skillInfo=res.skillInfo??host.skillInfo;incomingModules=null;go();toast('已连接 '+set.size+' 项说明，可在发送前调整。')
}
// 0.4.59 · 设置页技能映射改两列表格（整宽对齐，不再用 row 挤压）；技能库恢复为侧栏独立板块
function skillMapCard(){
 let list=skillList();
 let rows=list.length?list.map(n=>{
  let meta=skillInfoMap[n.toLowerCase()]||[n];
  return '<div class="mapRow"><div class="mapName"><b>'+E(meta[0]||n)+'</b><small>'+E(n)+'</small></div><div class="mapDest">'+E(typeof skillDestination==='function'?skillDestination(n):'')+'</div></div>';
 }).join(''):'<p class="mini">尚未导入或扫描到技能。技能由 LYSKILL 在外部智能体运行，产物自动同步到对应板块。</p>';
 return card('<h2>已装技能 ↔ 板块映射</h2><p class="mini">只读展示；切换当前技能请到侧栏「技能库」。</p>'+(list.length?'<div class="mapTable"><div class="mapRow mapHead"><div class="mapName">技能</div><div class="mapDest">对应板块</div></div>'+rows+'</div>':rows))
}
