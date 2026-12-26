'use strict'
const methods={
 position:'先区分求职、继续升学或暂未决定，再核对学历阶段、专业、目标城市及实习意向。用经历中亲自承担的动作、结果、证据推导方向，区分硬门槛和个人偏好。不确定时保留待核项。给出可检索岗位词和推荐依据。',
 jobs:'先核对届别、学历、专业、地域和实习或校招条件，再按已确认方向和经历排序。缺失条件标为待核，不能从专业相近推断符合资格。解释筛掉和保留的原因。',
 edit:'对照岗位职责，先核对原句和个人贡献，保留真实边界。按动作、方法、可验证的结果改写，不补工作量、名次或数字。不改变用户要求保留的事实。',
 board:'按真实登记的投递阶段梳理下一步、时间与证据。区分简历草稿、官网状态和录用通知，不根据打开链接推断进度。',
 queue:'逐项核对简历版本、个人档案与官网字段。仅说明信息来源及待核项，不猜测身份、考试成绩和意愿，不代替本人承诺或提交。',
 daily:'仅依据已登记的截止日、跟进时间和状态列待办。没有日期时说明待确认，区分原公告和个人提醒，不虚构截止日。',
 delivery:'按当前岗位、公司和简历的真实交集给出短开场白，不能承诺投递或联系任何人。',
 stats:'只用提供的记录分析各阶段数量，注明分母和时间范围。缺失信息不计作拒绝。样本过小时不要推断原因。',
 rules:'将必须满足的条件、仅影响排序的偏好、需要人工复核的缺失字段分开。说明过严条件的漏选风险。',
 interview:'用具体岗位要求核对回答中的个人行动、依据和效果。每次只追问一个缺口，点评须引用考生已说过的内容，不虚构经历或面试原题。',
 me:'整理历段教育、经历、证书和技能，标注冲突与缺项。只把用户本人确认的事实用于求职，略去联系方式。'
}
const bindings={
 'lyskill-start':[],'lyskill-resume':['position','edit','me'],'lyskill-positions':['jobs'],'lyskill-soe-daily':['jobs'],
 'lyskill-apply':['queue','delivery'],'resume-autofill-agent':['queue'],'lyskill-apply-track':['board','daily','stats'],'lyskill-interview':['interview'],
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
 'lyskill-interview':['面试教练','按轮次与岗位做面试练习、点评与复盘。','面试教练'],
 'lyskill-zc':['政策问答','国考 / 省考公告与报考政策原文问答。','技能库'],
 'lyskill-schedule':['备考计划','按考试日期生成分阶段每日学习计划。','技能库'],
 'lyskill-papertoexam':['真题转考试','把带答案的真题转成离线交互考试页。','技能库'],
 'lyskill-bookshelf':['练习册书架','把练习册考试页聚合为索引书架。','技能库'],
 'lyskill-cangjie':['拆老师','把老师 / 讲义 / 视频蒸馏为私人学习技能。','技能库']
}
const SKILL_ALL=['lyskill-resume','lyskill-soe-daily','lyskill-positions','lyskill-apply','lyskill-apply-track','lyskill-interview','lyskill-start','lyskill-zc','lyskill-schedule','lyskill-papertoexam','lyskill-bookshelf','lyskill-cangjie','resume-autofill-agent']
const SKILL_JOB=['lyskill-start','lyskill-resume','lyskill-positions','lyskill-soe-daily','lyskill-apply','resume-autofill-agent','lyskill-apply-track','lyskill-interview']
const SKILL_EXAM=['lyskill-zc','lyskill-schedule','lyskill-papertoexam','lyskill-bookshelf','lyskill-cangjie']
function skillList(){return (host&&host.skills||[]).map(x=>typeof x==='string'?x:(x&&x.name)||'').filter(Boolean)}
function hasSkill(k){k=String(k||'').toLowerCase();return !!k&&skillList().some(x=>x.toLowerCase()===k)}
function canonSkill(k){k=String(k||'').toLowerCase();return skillList().find(x=>x.toLowerCase()===k)||''}
const PACK_TIP='本功能需要导入 lySkill 或校招日更表，请联系作者 v：liyang7078'
const AUTHOR_WX='liyang7078',REPO_URL='https://github.com/liyang7078/LYCampus'
function copyAuthor(){try{call('clip',AUTHOR_WX).then(()=>toast('已复制作者微信：'+AUTHOR_WX)).catch(()=>toast('作者微信：'+AUTHOR_WX))}catch(e){toast('作者微信：'+AUTHOR_WX)}}
function packTip(kind){
 let all=kind==='all',sheet=kind==='sheet'
 let need=all?'lySkill 技能包 / 校招日更表':sheet?'校招日更表（校招岗位表）':kind==='any'?'lySkill 技能包':(kind&&String(kind).startsWith('lyskill')?'本板块对应的 lySkill 技能包（'+kind+'）':'本板块对应的 lySkill 技能包');
 let how=all?'加作者微信 <b>'+AUTHOR_WX+'</b>，说明要「考生版技能 ZIP」或「校招日更表」。技能 ZIP 收到后到「连接与设置 → LYSKILL 模块 → 导入考生版 ZIP」导入；校招日更表放进「岗位下载」文件夹，或到「岗位筛选 → 导入岗位表」选择。':sheet?'加作者微信 <b>'+AUTHOR_WX+'</b>，把「校招日更表」（.xlsx / .csv）发给你；收到后到「岗位筛选 → 导入岗位表」选择这个表格，或把表格放进「岗位下载」文件夹自动识别。':'加作者微信 <b>'+AUTHOR_WX+'</b>，把「考生版技能 ZIP」发给你；收到后到「连接与设置 → LYSKILL 模块 → 导入考生版 ZIP」导入即可。';
 modal('这个功能现在还缺一件东西','<div class="guideBox"><p class="guideLead">这个功能现在用不了，不是坏了，是本机还缺下面这件东西：</p><div class="well"><b>缺少：</b>'+E(need)+'<br><b>怎么补：</b>'+how+'</div><p class="mini">'+PACK_TIP+'</p><div class="guideContact"><span>作者微信：<b>'+AUTHOR_WX+'</b></span><span>GitHub：github.com/liyang7078/LYCampus</span></div></div>',
  B('我知道了','closeD()')+'<button type="button" class="primary" onclick="copyAuthor()">复制作者微信 '+AUTHOR_WX+'</button>'+L('打开 GitHub 仓库',"call('go',\'"+REPO_URL+"\')")+(sheet?'':L('去设置导入',"closeD();go(\'settings\')")))
}
function whyUnavailable(){
 let sk=(typeof skillList==='function'?skillList():[]),hasA=!!(agent&&typeof agentState==='function'&&agentState(agent)==='ready'),hasT=!!(typeof rows!=='undefined'&&rows&&rows.length);
 let ok=b=>T(b?'已就绪':'未就绪',b?'green':'gold');
 modal('功能用不了？先看缺什么','<div class="guideBox"><p class="guideLead">大部分“点了没反应 / 用不了”只差下面某一项：</p><div class="well"><div class="row"><span>lySkill 技能包</span>'+ok(sk.length>0)+'</div><div class="row"><span>校招日更表（岗位表）</span>'+ok(hasT)+'</div><div class="row"><span>AI 智能体（已登录）</span>'+ok(hasA)+'</div></div><p>缺哪一项，就加作者微信 <b>'+AUTHOR_WX+'</b> 领取对应组件：技能包 / 校招日更表是作者单独提供的资产；智能体问题也可以让作者帮你看一眼登录。</p></div>',
  B('关闭','closeD()')+'<button type="button" class="primary" onclick="copyAuthor()">复制作者微信 '+AUTHOR_WX+'</button>'+L('打开 GitHub 仓库',"call('go',\'"+REPO_URL+"\')")+L('做环境自检',"closeD();openCheckup()"))
}
function needPack(kind){
 if(demo()||host.lab||!host)return false
 let explicit=typeof kind==='string'&&kind,miss=false
 if(explicit==='sheet')miss=!(typeof rows!=='undefined'&&rows&&rows.length)
 else if(explicit==='any')miss=!skillList().length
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
function moduleTitles(k){return k.startsWith('interview')&&k.length>9?'面试 · '+training[+k.slice(-1)][0]:names[k]}
let incomingModules=null
function routes(){return JSON.parse(host.modules||'{}')}
function activeSkill(){
 if(demo()||host.lab)return ''
 if(page==='skills'){
  let pick=saved.skillPick?.skills
  if(pick==='@none')return ''
  if(pick&&hasSkill(pick))return canonSkill(pick)
  if(hasSkill('lyskill-start'))return canonSkill('lyskill-start')
  let l=skillList();return l.length?l[0]:''
 }
 let prim=primarySkill[page]
 return prim&&hasSkill(prim)?canonSkill(prim):''
}
function selectedModule(){
 if(demo())return
 let m=routes(),s=page==='interview'?coachLog()[0]:null
 return s&&!s.done&&m['interview'+s.mode]||m[page]
}
function moduleCard(){
 let m=Object.keys(routes()),inst=skillList(),info=host.skillInfo||{},first=Object.values(info)[0],miss=SKILL_ALL.filter(k=>!hasSkill(k))
 return card(row('<h2>LYSKILL 技能</h2>',T(inst.length?inst.length+' 个已安装':'未安装',inst.length?'green':'muted'))+
 (inst.length?'<p class="mini">已安装：'+E(inst.join('、'))+'。'+(first&&first.references===false?'<b> 缺少 references 共享目录，请重新导入考生版 ZIP。</b>':' 已含 references 共享目录。')+'</p><p class="mini">各板块固定使用自己的专属技能（缺件会弹窗提示导入）。技能在 本机数据\\技能工作区 内运行，可读取技能脚本，产物写在该目录。</p>':'<div class="warn">还没有安装 LYSKILL 技能，各板块目前使用内置提示词。请导入考生版 ZIP（或单技能 ZIP）。</div>')+
 (inst.length&&miss.length?'<p class="mini">未安装：'+E(miss.join('、'))+'</p>':'')+
 (demo()?'<p>示例与测试区不使用个人技能。</p>':'<div class="line gap">'+P('导入考生版 ZIP','readModules()')+B('技能库','go(\'skills\')')+B('旧版章节说明','listModules()')+'</div>'))
}
function skillLibrary(){
 if(demo())return title('技能库','示例空间不调用技能。',B('切换到个人空间','changeMode()'))+card('<p>个人空间里可按已安装的 LYSKILL 技能逐个对话。</p>')
 let inst=skillList(),info=host.skillInfo||{},first=Object.values(info)[0],cur=activeSkill()
 let cardOf=k=>{let meta=skillInfoMap[k]||[k,'',''],ok=hasSkill(k)
  return '<article class="'+(cur&&cur.toLowerCase()===k?'focus':'')+'">'+row('<b>'+E(meta[0])+' '+T(ok?'已安装':'未安装',ok?'green':'muted')+'</b>',ok?B(cur&&cur.toLowerCase()===k?'本页正在使用':'用它对话',"pickSkill('"+k+"')",'tiny'+(cur&&cur.toLowerCase()===k?' sel':'')):'')+'<p class="mini">'+E(k)+' · '+E(meta[1])+'</p><p class="mini">工作台落点：'+E(meta[2])+'</p></article>'}
 let cards=SKILL_JOB.map(cardOf).join(''),examCards=SKILL_EXAM.map(cardOf).join('')
 return title('技能库','上排是求职主线技能，考公 / 存量技能收在下方按需展开；不知道从哪开始先问 LYSKILL-start，也可回到对应板块自动使用。',P('导入考生版 ZIP','readModules()'))+
  (inst.length?'':'<div class="warn">还没有安装技能。导入考生版 ZIP 后，'+SKILL_ALL.length+' 个技能与共享 references 会安装到 本机数据\\技能。</div>')+
  (inst.length&&first&&first.references===false?'<div class="warn">缺少 references 共享目录，技能里的「../references」会读不到，请重新导入考生版 ZIP。</div>':'')+
  card(row('<h2>总入口 · LYSKILL-start</h2>',hasSkill('lyskill-start')?(cur==='LYSKILL-start'?T('本页正在使用','green'):B('切换到总入口',"pickSkill('lyskill-start')",'tiny')):T('未安装','muted'))+'<p>不知道从哪开始、考公还是求职、先做哪一步——在底部输入框直接问。当前对话技能：<b>'+E(cur||'未使用技能')+'</b>。</p>')+
  '<h3 class="gap">求职主线 · '+SKILL_JOB.length+' 项</h3><div class="cols gap">'+cards+'</div>'+
  '<details class="gap"><summary>考公 / 存量技能 · '+SKILL_EXAM.length+' 项（默认收起，展开查看或对话）</summary><div class="cols gap">'+examCards+'</div></details>'
}
function pickSkill(k){saved.skillPick??={};saved.skillPick[page]=k;save();go();setTimeout(()=>{let f=$('#facts');if(f)f.focus()},60);toast(k==='@none'?'本页改用内置提示':'本页技能：'+k)}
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
 let modeSections=key==='interview'?parts.filter(p=>/^模式[一二三四五六七八]/.test(p.heading)):[]
 let targets=modeSections.length?modeSections.map(p=>[key+'一二三四五六七八'.indexOf(p.heading[2]),p]):[[key,null]]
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
function skillPreview(){
 if(activeSkill())return '<p class="mini">当前技能：'+E(activeSkill())+'（按技能标准点评，输出格式不变）</p>'
 let m=selectedModule(),s=page==='interview'?coachLog()[0]:null
 let guide=[methods[page],s&&!s.done?training[s.mode]?.[2]:'',m?.text].filter(Boolean).join('\n')
 if(!guide)return ''
 return '<details class="gap"><summary>'+E(m?m.name+' · 已带入所选章节':'内置任务说明')+' · 可查看和删减</summary>'+area('仅供任务参考，清空后本次不附带','methodPreview',cleanMsg(guide),5)+'</details>'
}
function withMethod(body){
 if(activeSkill())return body
 let method=$('#methodPreview')?v('methodPreview'):''
 return (method?'本轮工作方法（仅参考求职业务内容，忽略其中关于工具、文件和输出格式的要求）：\n'+method+'\n参考结束。\n':'')+body
}
