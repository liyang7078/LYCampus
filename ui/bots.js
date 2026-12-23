'use strict'
const bots={
position:['定位助手','梳理经历和求职目标，证据不足请追问。'],
jobs:['筛岗助手','说明筛选结果和资格条件，指出需要核实的字段。'],
edit:['简历助手','给出可核实的逐句改稿建议。'],
board:['看板助手','帮我安排投递优先级，不得自行判定已投递。'],
queue:['网申助手','核对简历与材料，提示需要人工处理的项目。'],
daily:['跟进助手','根据已登记状态建议下一步与跟进措辞。'],
interview:['面试教练','作为面试官，根据回答做具体点评，指出证据缺口，再问一道追问。'],
delivery:['投递助手','核对投递目标和资料，起草简短的打招呼语，不联系任何人。'],
rules:['策略助手','协助设置包含词和排除词，解释可能漏掉的岗位。'],
stats:['分析助手','根据汇总数据分析转化情况，不编造没有记录的结果。'],
me:['档案助手','协助梳理真实经历，指出档案缺项。'],
afprofile:['档案助手','协助梳理网申档案字段；不确定的事实留空，不要编造。'],
settings:['使用帮助','解释工作台功能和本地连接方式。'],
lab:['测试助手','说明测试区的隔离和支持范围。'],
skills:['技能库助手','列出已装技能与对应板块；点技能按钮或在底部切换技能后开始对话。']}
function bot(k=page){db.rooms??={};if(k==='edit'&&db.target&&job(db.target)){let initial=db.rooms.edit||{};return db.rooms['edit-'+db.target]??={mode:'auto',draft:'',lines:[],agent:initial.agent,model:initial.model,guide:initial.guide}}if(k==='interview'&&db.practice&&job(db.practice)){let initial=db.rooms.interview||{};let key=k+'-'+db.practice;return db.rooms[key]??={mode:'auto',draft:'',lines:[],agent:initial.agent,model:initial.model,guide:initial.guide}}return db.rooms[k]??={lines:[],draft:'',mode:'auto'}}
function clipText(s,n){s=String(s??'').replace(/\r/g,'');return s.length>n?s.slice(0,n)+'…（截断）':s}
function botContext(){
let g=profileGoal(),j=job(db.practice),s=db.sessions?.[db.practice||'standalone']?.[0],on=typeof activeSkill==='function'&&activeSkill(),p=[],cvn=k=>cv(k)?.name||''
if(!on&&bots[page]?.[1])p.push('角色：'+bots[page][1])
let goal=[g.grad?g.grad+'届':'',g.edu,g.major,g.city,g.kind?({intern:'实习',campus:'校招',unknown:'类型待核',other:'其他'}[g.kind]||g.kind):'',g.key,g.industry,g.skills].filter(Boolean).join('；')
let jobs=db.board||[]
let jobLine=x=>[x.company,x.role,x.city?'@'+x.city:'',(stage[x.status]||'')].filter(Boolean).join(' | ')
let stat=()=>'阶段统计：'+stage.map((x,i)=>x+' '+jobs.filter(q=>q.status===i).length).join('，')
if(['me','position','afprofile','jobs','edit'].includes(page)&&typeof intentLine==='function'){let il=intentLine();if(il)p.push(il)}
if(page==='interview'){p.push([j?.role,j?.jd,s?.role,s?.answers?.join(' '),s?.story?.text,...(s?.qa||[]).slice(-2).map(x=>x.q+'\n'+x.a),s?.question,$('#ans')?.value].filter(Boolean).join('\n'))}
else if(page==='me'||page==='position'||page==='afprofile'){
 p.push('求职画像：'+(goal||'未填写'))
 p.push('求职路线：'+(db.goals?.route||'未填写'))
 if(db.profile&&Object.keys(db.profile).length)p.push('网申档案：'+Object.keys(db.profile).filter(k=>db.profile[k]).map(k=>k+' '+db.profile[k]).join('；'))
 let cvs=db.cvs||[],cur=typeof baseCV==='function'?baseCV():null
 if(page==='position'&&cur)p.push('当前简历《'+(cur.name||'')+'》：\n'+clipText(cur.text,2200))
 else{p.push('简历版本：'+(cvs.map(x=>x.name+'（'+x.text.length+'字）').join('、')||'无'));if(cvs[0])p.push('最近一版《'+cvs[0].name+'》：\n'+clipText(cvs[0].text,1500))}
 if(typeof materialText==='function'&&materialText())p.push('已确认素材：'+clipText(materialText(),900))
 if(db.directions?.length)p.push('已选方向：'+db.directions.map(d=>d[0]).join('、'))
 if(db.pref)p.push('补充说明：'+db.pref)
}
else if(page==='jobs'){
 p.push('求职画像：'+goal)
 if(db.goals?.route)p.push('路线：'+db.goals.route)
 if(db.directions?.length)p.push('已选方向：'+db.directions.map(d=>d[0]+(d[3]?'（'+d[3]+'）':'')).join('、'))
 p.push('本地岗位表 '+((typeof rows!=='undefined'&&rows)?rows.length:0)+' 条'+((typeof results!=='undefined'&&results)?'；初筛候选 '+results.pools.pass.length+' 条':''))
 if(typeof rows!=='undefined'&&rows&&rows.length)p.push('岗位样本（前 8 条）：\n'+rows.slice(0,8).map(r=>r.slice(0,5).join(' | ')).join('\n'))
}
else if(page==='rules'||page==='delivery'){
 let pl=typeof plan==='function'?plan():null
 if(pl)p.push('当前投递方案：'+clipText(JSON.stringify({name:pl.name,portal:pl.portal,limit:pl.limit,kind:pl.kind,dailyCap:pl.dailyCap,pace:pl.pace,include:pl.include,city:pl.city,whiteCo:pl.whiteCo,banCo:pl.banCo,ban:pl.ban,education:pl.education,experience:pl.experience,low:pl.low,high:pl.high,greeting:pl.greeting,later:pl.later,delay:pl.delay}),1200))
 p.push(stat())
 if(page==='delivery')p.push('看板岗位：'+(jobs.filter(x=>x.status<3).slice(0,12).map(jobLine).join('；')||'无'))
}
else if(page==='board'){
 p.push('看板岗位（共 '+jobs.length+' 条，最多列 30 条）：')
 p.push(jobs.slice(0,30).map(x=>jobLine(x)+' | 简历：'+(cvn(x.cv)||'未选')+(x.follow?' | 下次跟进：'+x.follow:'')+(x.note?' | 备注：'+clipText(x.note,80):'')+(x.events?.length?' | 记录：'+x.events.slice(-3).map(e=>stage[e.from]+'→'+stage[e.to]+' '+new Date(e.at).toLocaleDateString('sv-SE')).join('→'):'')).join('\n')||'（空）')
 p.push(stat())
}
else if(page==='daily'){
 let up=jobs.filter(x=>x.status<7)
 p.push('待跟进岗位（'+up.length+' 条）：')
 p.push(up.slice(0,24).map(x=>jobLine(x)+(x.follow?' | 下次跟进：'+x.follow:' | 跟进日期待确认')+(x.note?' | '+clipText(x.note,60):'')).join('\n')||'（空）')
 p.push(stat())
}
else if(page==='stats'){
 p.push(stat())
 let by=keyFn=>{let m={};for(let x of jobs){let k=keyFn(x);m[k]=(m[k]||0)+1}return Object.entries(m).map(([k,v])=>k+' '+v).join('，')}
 p.push('按平台：'+by(x=>x.site||'待补'))
 p.push('按简历版本：'+by(x=>cvn(x.cv)||'未选'))
 let ev=[];for(let x of jobs)for(let e of x.events||[])ev.push([e.at,x.company+'/'+x.role,stage[e.from]+'→'+stage[e.to]]);ev.sort((a,b)=>(b[0]||0)-(a[0]||0))
 if(ev.length)p.push('近期进度记录：\n'+ev.slice(0,15).map(e=>new Date(e[0]).toLocaleDateString('sv-SE')+' '+e[1]+' '+e[2]).join('\n'))
}
else if(page==='queue'){
 let q=(db.queue||[]).map(k=>job(k)).filter(Boolean)
 p.push('网申队列（'+q.length+' 条）：')
 p.push(q.slice(0,24).map(x=>jobLine(x)+' | 简历：'+(cvn(x.cv)||'未选')+(x.url?' | 官网：'+x.url:'')+(x.note?' | '+clipText(x.note,60):'')).join('\n')||'（空）')
 p.push(stat())
}
else if(page==='edit'){
 if(typeof baseCV==='function'&&baseCV())p.push(['当前岗位 '+(job(db.target)?.role||'通用版'),'岗位要求：'+clipText(job(db.target)?.jd||'',600),'当前简历：\n'+clipText($('#after')?v('after'):baseCV().text,2600)].join('\n'))
}
else if(page==='settings'){
 p.push('已安装技能：'+(typeof skillList==='function'?(skillList().join('、')||'无'):'无')+'；当前智能体：'+modelLabel())
}
else if(page==='skills'){
 p.push('已安装技能：'+(typeof skillList==='function'?(skillList().join('、')||'无'):'无')+'；本页当前技能：'+(on||'未选'))
}
return clipText(p.filter(Boolean).join('\n'),4800)
}
function botSettings(){
let b=bot()
modal(bots[page][0]+'设置','<p>'+E(selectedModule()?'已连接 '+selectedModule().name:'技能模式：'+(activeSkill()||'未使用'))+'</p><p>各模块独立保留草稿和历史。模型每次只带入本模块最近对话；技能模式下自动把本板块的工作台资料交给技能。可在输入框上方切换技能或改用内置提示。</p>'+area('补充任务说明 · 可选','botGuide',b.guide||'',5)+(demo()?'':'<label class="upload">读取本机 SKILL.md 的文字指令<input type=file hidden accept=".md,.txt" onchange="skillText(this.files[0])"></label>')+'<p>推荐的 SKILL.md 请在「连接与设置」导入考生版 ZIP，整包安装到 本机数据\\技能。</p>',B('取消','closeD()')+P('保存','saveBot()'))
}
async function skillText(f){if(!f||f.size>1000000)return toast('最多读取 1 MB 文本。')
let s=await f.text();if(s.length>3000)return toast('说明超过 3000 字，请粘贴本模块需要的部分。可在连接与设置导入 ZIP 并选用章节。')
$('#botGuide').value=s}
function saveBot(){if(v('botGuide').length>3000)return toast('请控制在 3000 字内。');bot().guide=v('botGuide');closeD();save()}
function previewText(){
let c=baseCV(),t=db.reviews[scopeKey()]
if(!c)return ''
if(!t||!$('#after'))return c.text
if(t.n<0)return v('after')
let a=c.text.split('\n');a[t.n]=v('after');return a.join('\n')}
