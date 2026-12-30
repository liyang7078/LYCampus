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
return title('校招日报','展示 LYSKILL 写入考生工作目录的《我的日报.md》；下方按报名条件初筛与截止倒计时，日期来自原表，请以官网通知为准。',B('查看看板',`go('board')`))+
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


