'use strict'
// 0.4.67 · 面试教练页与相关代码已清理；本文件保留「校招日报 / 测试区」共用的辅助函数
// 0.4.54 日常跟进：按资格初筛口径筛出符合报名条件的岗位，按截止日期倒计时排序
function dailyDue(j,today){
let s=String(j?.due||'').trim()
if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return {days:null,text:'截止日期待核',level:'unknown'}
let [y,m,d]=s.split('-').map(Number),dt=new Date(y,m-1,d)
if(dt.getFullYear()!==y||dt.getMonth()!==m-1||dt.getDate()!==d)return {days:null,text:'截止日期待核',level:'unknown'}
let [ty,tm,td]=String(today||'').split('-').map(Number)
if(!ty||!tm||!td)return {days:null,text:'截止日期待核',level:'unknown'}
let diff=Math.round((Date.UTC(y,m-1,d)-Date.UTC(ty,tm-1,td))/86400000)
if(diff<0)return {days:diff,text:'已截止 '+(-diff)+' 天',level:'past'}
if(diff===0)return {days:0,text:'今天截止',level:'urgent'}
if(diff===1)return {days:1,text:'明天截止（剩 1 天）',level:'urgent'}
return {days:diff,text:'剩 '+diff+' 天',level:diff<=3?'urgent':'normal'}
}
function dailyFit(j){return String(j?.match||'').startsWith('资格初筛通过')}
function dailyPending(j){return String(j?.match||'').split('·').map(x=>x.trim()).filter(x=>x.includes('待核'))}
function dailyRank(j,today){let z=dailyDue(j,today);return z.days==null?2:(z.days<0?1:0)}
function dailyDueKey(j){let s=String(j?.due||'').trim();return /^\d{4}-\d{2}-\d{2}$/.test(s)?s:'9999-99-99'}
function dailyList(board,today,scope,showExpired){
let set=(board||[]).filter(j=>j&&j.status<6&&(scope!=='fit'||dailyFit(j))&&(showExpired||dailyRank(j,today)!==1))
return set.sort((a,b)=>{
 let ra=dailyRank(a,today),rb=dailyRank(b,today);if(ra!==rb)return ra-rb
 let ka=dailyDueKey(a),kb=dailyDueKey(b)
 if(ka!==kb)return ra===1?kb.localeCompare(ka):ka.localeCompare(kb)
 let fa=String(a.follow||'9999'),fb=String(b.follow||'9999');if(fa!==fb)return fa.localeCompare(fb)
 return String((a.company||'')+' · '+(a.role||'')).localeCompare(String((b.company||'')+' · '+(b.role||'')))
 })
}
function daily(){
let today=new Date().toLocaleDateString('sv-SE'),scope=db.dailyScope==='all'?'all':'fit',showExpired=db.dailyExpired===true
let board=db.board||[],open=board.filter(j=>j&&j.status<6)
let scoped=board.filter(j=>scope==='all'||dailyFit(j))
let active=dailyList(board,today,scope,showExpired)
let expired=open.filter(j=>(scope==='all'||dailyFit(j))&&dailyDue(j,today).days<0).length
return title('校招日报','展示 LYSKILL 写入考生工作目录的《我的日报.md》；下方按报名条件初筛与截止倒计时，日期来自原表，请以官网通知为准。',syncBtn()+B('查看看板',`go('board')`))+
'<div id="dailyDoc" class="card"><p class="mini">正在读取考生工作目录的《我的日报.md》…</p></div><div class="gap"></div>'+
'<div class="line">'+
 '<button type="button" class="dailySw'+(scope==='fit'?' on':'')+'" onclick="dailyScopeSet(\'fit\')">仅看符合条件 '+open.filter(dailyFit).length+'</button>'+
 '<button type="button" class="dailySw'+(scope==='all'?' on':'')+'" onclick="dailyScopeSet(\'all\')">全部 '+open.length+'</button>'+
 (expired?'<button type="button" class="dailySw'+(showExpired?' on':'')+'" onclick="dailyExpiredToggle()">'+(showExpired?'隐藏已截止':'显示已截止')+' '+expired+'</button>':'')+
 '</div>'+
'<div class="line dailyStages">'+stage.map((s,i)=>T(s+' '+scoped.filter(j=>j.status===i).length,'muted')).join('')+'</div><div class="gap"></div>'+
(active.map(j=>{
 let due=dailyDue(j,today),pend=dailyPending(j)
 return '<article>'+row('<h3>'+E(jn(j))+'</h3>'+
  '<span class="dailyDue '+due.level+'">'+E(due.text)+'</span>'+
  (j.follow?T((j.follow<today?'已过跟进日 ':(j.follow===today?'今天跟进 ':'下次跟进 '))+j.follow,j.follow<=today?'gold':'green'):'')+
  '<p>'+E(stage[j.status]+'　·　报名截止 '+String(j.due||'待核'))+'</p>'+
  (pend.length?'<p class="mini">'+pend.map(x=>T(x,'gold')).join(' ')+'</p>':'')+
  '<div class="preview">'+E(j.note)+'</div>',
  B('安排跟进',`detail('${j.id}')`)+(j.status<3?B('准备网申',`enqueue(['${j.id}'])`):''))+'</article>'
}).join('')||empty('目前没有待跟进岗位','可在上方切换到「全部」查看其他在跟岗位，或去投递看板核对已入库岗位。',P('去投递看板',`go('board')`)))
}
async function loadDailyDoc(){
 let el=$('#dailyDoc');if(!el)return;
 try{
  let r=await call('syncDaily');
  if(!r||!r.ok){el.innerHTML='<p class="mini">未找到《我的日报.md》：'+E(r?.reason||'未绑定考生工作目录')+'</p>';return}
  el.innerHTML=r.text?'<div class="dailyDoc">'+E(r.text).replace(/\n/g,'<br>')+'</div>':'<p class="mini">《我的日报.md》暂无内容（'+E(r.path||'')+'）。</p>';
 }catch(e){el.innerHTML='<p class="mini">日报读取失败：'+E(e.message)+'</p>'}
}
function dailyScopeSet(s){db.dailyScope=s;save();go()}
function dailyExpiredToggle(){db.dailyExpired=db.dailyExpired!==true;save();go()}


function skillDestination(n){
let map={'LYSKILL-resume':'我的资料、简历定位、简历管理','LYSKILL-soe-daily':'校招日报','LYSKILL-apply-track':'投递看板','LYSKILL-apply':'网申队列','LYSKILL-interview':'技能库（单独对话）','LYSKILL-start':'入口引导与求职目标','resume-autofill-agent':'网申队列'}
return bindings[n.toLowerCase()]?.map(x=>names[x]).join("、")||map[n]||'未映射到求职主线'}
function labView(){
let index=host.index?JSON.parse(host.index):null
return title('LYSKILL 测试区',host.lab?'当前为独立窗口，关闭后回到个人空间。':'在独立窗口检查技能包，不改变个人资料和正式连接。')+
card('<h2>'+(host.lab?'导入考生版 ZIP':'隔离测试')+'</h2><p class="gap">可以直接预览板块与技能章节的对应关系，或另行解压检查目录。不会安装到智能体、运行包内脚本或调用真实模型。可用左侧页面演练固定示例，不能据此判断真实技能的输出质量。</p><div class="gap">'+(host.lab?P('预览板块匹配','readModules()')+B('解压检查文件','importZip()'):P('打开独立测试区',`call('launchLab')`))+'</div>')+
(index?'<article class="gap"><h2>'+E(index.file)+'</h2><p>'+index.count+' 个文件 · '+E(index.path)+'</p>'+index.skills.map(n=>'<div class="well mini">'+E(n)+'　'+T('已识别，未执行','muted')+'<p>对应页面　'+E(skillDestination(n))+'</p>'+'</div>').join('')+'</article>':'')}
async function importZip(){host.index=await call('inspectZip');go()}



// 0.4.73 · 面试教练板块：展示 LYSKILL-interview 落盘的 学员卡 / 训练单 / AI面带练记录
function coachFiles(){return (typeof syncState!=='undefined'&&syncState&&Array.isArray(syncState.coach))?syncState.coach:[]}
function mdCells(l){return String(l||'').trim().replace(/^\|/,'').replace(/\|$/,'').split('|').map(x=>x.trim())}
function mdTable(text){
 let lines=String(text||'').split(/\r?\n/),on=false,head=[],rows=[]
 for(let i=0;i<lines.length;i++){
  let l=lines[i].trim()
  if(!on){
   if(l.startsWith('|')&&l.endsWith('|')&&lines[i+1]&&/^\|[\s:\-|]+\|$/.test(lines[i+1].trim())){head=mdCells(l);on=true;i++;continue}
   continue
  }
  if(!l.startsWith('|'))break
  if(/^\|[\s:\-|]+\|$/.test(l))continue
  let c=mdCells(l),r={};head.forEach((h,j)=>r[h]=c[j]||'');rows.push(r)
 }
 return {head:head,rows:rows}
}
function mdSec(text,key){
 let lines=String(text||'').split(/\r?\n/),on=false,out=[]
 for(let l of lines){
  if(/^#{1,3}\s/.test(l)){if(on)break;if(l.includes(key)){on=true;continue}}
  if(on)out.push(l)
 }
 return out.join('\n')
}
function coachPos(t){let o={};mdTable(mdSec(t,'当前定位')).rows.forEach(r=>{let ks=Object.keys(r),k=r[ks[0]]||'',v=r[ks[1]]||'';if(k)o[k]=v});return o}
function coachCardHtml(card){
 let t=card.text||'',pos=coachPos(t)
 let tr=mdTable(mdSec(t,'训练记录')),trend=mdTable(mdSec(t,'轮次趋势'))
 let passed=mdSec(t,'已过关项').split(/\r?\n/).map(x=>x.replace(/^\s*[-*]\s*/,'').trim()).filter(x=>x&&!x.startsWith('>')&&!/^[—\-]+$/.test(x))
 let kv=[['卡在哪一层',pos['卡在哪一层']],['当前阶段',pos['当前阶段']],['这周只改一处',pos['这周只改一处']],['依据',pos['依据（他自己说的原句）']||pos['依据']]].filter(x=>x[1]&&!/^[—\-]+$/.test(x[1]))
 let h=''
 if(kv.length)h+='<div class="line">'+kv.map(([k,v])=>T(k+'：'+v,k==='卡在哪一层'?'gold':(k==='这周只改一处'?'green':'muted'))).join('')+'</div>'
 if(tr.rows.length)h+='<div class="gap"><b>训练记录（'+tr.rows.length+' 次）</b><div class="scroll gap"><table><thead><tr>'+tr.head.map(x=>'<th>'+E(x)+'</th>').join('')+'</tr></thead><tbody>'+tr.rows.slice(-10).reverse().map(r=>'<tr>'+tr.head.map(x=>'<td>'+E(r[x]||'')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div></div>'
 if(trend.rows.length)h+='<div class="gap"><b>轮次趋势</b><div class="scroll gap"><table><thead><tr>'+trend.head.map(x=>'<th>'+E(x)+'</th>').join('')+'</tr></thead><tbody>'+trend.rows.map(r=>'<tr>'+trend.head.map(x=>'<td>'+E(r[x]||'')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div></div>'
 if(passed.length)h+='<div class="gap"><b>已过关项（不再练）</b><div class="line gap">'+passed.slice(0,10).map(x=>T(x,'green')).join('')+'</div></div>'
 return h||'<p class="mini">学员卡里还没有可显示的内容。</p>'
}
function coachAdviceHtml(card){
 let t=card.text||'',pos=coachPos(t)
 let sec=mdSec(t,'惯性弱点'),weak=''
 let mm=sec.match(/```[\s\S]*?```/)
 if(mm)weak=mm[0].replace(/```[^\n]*\n?/g,'').replace(/```/g,'').trim()
 if(!weak)weak=sec.split(/\r?\n/).filter(x=>/【第/.test(x)).join('\n').trim()
 let h=''
 if(pos['这周只改一处']&&!/^[—\-]+$/.test(pos['这周只改一处']))h+='<div class="notice">这周只改一处：'+E(pos['这周只改一处'])+'</div>'
 if(weak)h+='<div class="well gap">'+E(weak)+'</div>'
 return h||'<p class="mini">学员卡里还没有惯性弱点清单。</p>'
}
function coachPlanHtml(plan){
 let t=plan.text||'',head={}
 mdTable(mdSec(t,'单头')).rows.forEach(r=>{let ks=Object.keys(r),k=r[ks[0]]||'',v=r[ks[1]]||'';if(k)head[k]=v})
 let main=mdTable(mdSec(t,'下一轮训练单'))
 let kv=[['方向 / 岗位',head['方向 / 岗位']],['面试日期',head['面试日期']],['剩余天数',head['剩余天数']],['当前阶段 / 卡在哪层',head['当前阶段 / 卡在哪层']]].filter(x=>x[1]&&!/^[—\-]+$/.test(x[1]))
 let h=''
 if(kv.length)h+='<div class="line">'+kv.map(([k,v])=>T(k+'：'+v,k==='剩余天数'?'gold':'muted')).join('')+'</div>'
 if(main.rows.length)h+='<div class="scroll gap"><table><thead><tr>'+main.head.map(x=>'<th>'+E(x)+'</th>').join('')+'</tr></thead><tbody>'+main.rows.map(r=>'<tr>'+main.head.map(x=>'<td>'+E(r[x]||'')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
 else h+='<p class="mini">训练单里没有读到「下一轮训练单」主表。</p>'
 return h
}
function interview(){
 let files=coachFiles()
 if(!files.length)return title('面试教练','工作台只负责呈现训练结果、建议与下次训练计划；练习在 AI 大模型里做。',syncBtn())+
  empty('还没有面试训练记录','练完一轮 AI 面试后，训练结果、建议与下次训练计划会出现在这里。怎么练：复制下面提示词，去 AI 大模型粘贴发送。','')+coachGuideHtml('')
 let by={},dirs=[]
 files.forEach(f=>{let d=String(f.dir||'');if(!by[d]){by[d]=[];dirs.push(d)}by[d].push(f)})
 let cur=dirs.includes(db.coachDir)?db.coachDir:dirs[0]
 let list=by[cur]||[]
 let card=list.find(f=>f.kind==='学员卡'),plan=list.find(f=>f.kind==='训练单'),ai=list.find(f=>f.kind==='AI面带练记录')
 let out=title('面试教练','展示 LYSKILL-interview 跑完后的训练结果、建议与下次训练计划；练习在 AI 大模型里做，提示词见页面底部。',syncBtn()+P('复制提示词 · 去 AI 练下一轮','coachCopy()'))
 if(dirs.length>1)out+='<div class="line">'+dirs.map(d=>'<button type="button" class="dailySw'+(d===cur?' on':'')+'" data-d="'+E(d)+'" onclick="coachDirSet(this.getAttribute(\'data-d\'))">'+E(d||'未分方向')+'</button>').join('')+'</div>'
 if(card)out+='<h2 class="gap">训练结果</h2><div class="card gap">'+coachCardHtml(card)+'</div>'
 if(card)out+='<h2 class="gap">建议</h2><div class="card gap">'+coachAdviceHtml(card)+'</div>'
 if(plan)out+='<h2 class="gap">下次训练计划</h2><div class="card gap">'+coachPlanHtml(plan)+'</div>'
 if(ai)out+='<details class="gap"><summary>AI 面带练记录（'+E(ai.mtime||'')+'）</summary><div class="doc">'+E(String(ai.text||'').slice(0,6000))+'</div></details>'
 out+='<h2 class="gap">去哪里继续练</h2>'+coachGuideHtml(cur)
 out+='<p class="mini gap">数据来源：'+list.map(f=>E(f.name)).join('、')+'（'+E(cur||'未分方向')+'）</p>'
 return out
}
function coachDirSet(d){db.coachDir=d;save();go()}
function coachPrompt(dir){
 let d=String(dir||'').trim()
 let lines=['lySkill 面试教练：帮我练一轮模拟面试。']
 if(d&&d!=='未分方向')lines.push('目标方向 / 岗位：'+d+'。')
 lines.push('按 LYSKILL-interview 的流程来：先问我面试信息，再让我裸答一题摸底，然后定练法陪我练。')
 lines.push('练完把结果写回我的工作目录「求职材料/」：学员卡_<方向>.md、训练单_<方向>.md、AI面带练记录_<方向>.md（文件名带方向；工作台「面试教练」页读这三份显示训练结果、建议和下次训练计划）。')
 return lines.join('\n')
}
function coachCopyFallback(t,done){try{let a=document.createElement('textarea');a.value=t;a.style.position='fixed';a.style.top='-999px';document.body.appendChild(a);a.select();let ok=document.execCommand('copy');document.body.removeChild(a);if(ok)done();else toast('复制失败，请手动选中提示词复制')}catch(e){toast('复制失败，请手动选中提示词复制')}}
function coachCopy(){let el=$('#coachPrompt'),t=el?el.textContent:coachPrompt(db.coachDir||'');let done=()=>toast('已复制提示词，去 AI 大模型粘贴发送即可。');if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(done,()=>coachCopyFallback(t,done));else coachCopyFallback(t,done)}
function coachGuideHtml(dir){
 return '<div class="card gap"><b>去哪里练：AI 大模型</b><p class="mini">工作台只负责把练完的结果、建议和下次训练计划摆出来，练习本身在 AI 大模型里更顺手：打开你常用的 AI 大模型（CodeBuddy、Claude Code、Codex、WorkBuddy 等装了 lySkill 的对话窗口），把下面这段整段复制粘贴发送即可。</p><div class="well gap" id="coachPrompt">'+E(coachPrompt(dir))+'</div><div class="line gap">'+P('复制提示词','coachCopy()')+'<span class="mini">练完 AI 会把《学员卡》《训练单》写回 求职材料/，回到本页点右上角「同步最新数据」就能看到新一轮结果。</span></div></div>'
}
