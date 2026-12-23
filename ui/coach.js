'use strict'
const rounds=[['面试轮次','AI 面初筛','初面','复面','终面','其他'],['面试形式','一对一','多对一','无领导小组','视频录制','已面完'],['距离面试','今天','1～3 天','一周内','一周以上','已面完'],['最想练什么','自我介绍','项目深挖','岗位理解','临场追问','面后复盘']]
function storyForm(){modal('整理一段真实经历',field('经历名称','sn')+area('背景 · 当时出了什么问题','ss','',2)+area('任务 · 你负责什么','st','',2)+area('行动 · 你做了什么','sa','',3)+area('结果 · 如何验证','sr','',2),P('保存经历','storeStory()'))}
function storyView(x){return '<details><summary>'+E(x.name)+'</summary><div class="well">'+E(x.text)+'</div></details>'}
function storeStory(){let keys=['ss','st','sa','sr'];if(!v('sn')||keys.some(k=>!v(k)))return toast('请补全这段经历。没有数字也可以描述实际反馈。')
let x={id:id(),name:v('sn'),text:keys.map((k,i)=>['背景','任务','行动','结果'][i]+'　'+v(k)).join('\n')};db.stories??=[];db.stories.unshift(x);save();closeD();if($('#storyChoice')){$('#storyChoice').insertAdjacentHTML('beforeend',opt(x.id,x.name,x.id));$('#storyChoice').value=x.id}$('#storyBank').insertAdjacentHTML('afterbegin',storyView(x));toast('经历已保存在当前空间。')}
function coachFor(k){db.practice=k;go('interview')}
function coachLog(){db.sessions??={};return db.sessions[db.practice||'standalone']??=[]}
function coachSetup(j){
return '<h2>准备这次面试</h2><p>选好方式就能练习，记录按岗位保存在本机。</p>'+modePick()+(!j?field('想练的岗位（选填）','customRole','','不填按目标岗位出题'):'')+'<details class="gap" id="coachOptions"><summary>更多设置 · 练习素材</summary><label>练习素材<select id="storyChoice">'+opt('','不指定经历','')+(db.stories||[]).map(x=>opt(x.id,x.name,'')).join('')+'</select></label></details>'+B('开始练习','beginCoach()','primary big')}
function beginCoach(){
let j=job(db.practice)
let role=j?.role||v('customRole')||'目标岗位'
let story=db.stories?.find(x=>x.id===v('storyChoice'))
let first=story?'以「'+story.name+'」为例，说明你负责哪一部分、当时为什么这样做、最后如何判断效果。':'请用一分钟做自我介绍，结合一段具体经历，说明你为什么适合'+role+'。'
let session=sessionStart(role,first);if(!session)return
let answers=['方式 '+training[+v('trainMode')][0],'岗位 '+role].concat(story?['素材 '+story.name]:[])
coachLog().unshift({...session,story,date:new Date().toLocaleDateString('zh-CN'),role,cv:j?.cv||'',answers,qa:[]});go()}
function evaluateAnswer(){
let s=coachLog()[0],ans=v('ans');if(!ans)return toast('请先写下你的回答。')
let notes=[]
if(!/我(曾|做|在|负责|用|把|先|主动|通过|将|与|组织|设计|参与|提出|带)/.test(ans))notes.push('把团队的工作和你个人负责的部分分开。')
if(!/结果|最终|完成|交付|通过|提升|降低|发现|解决|获|改进|反馈/.test(ans))notes.push('补一个能核对的结果，例如交付物或收到的反馈。没有数字可以不写。')
if(s.role!=='目标岗位'&&!ans.includes(s.role))notes.push('用一句话把这段经历与目标岗位的职责连起来。')
if(ans.length>380)notes.push('先讲结论，再留下一个能展开的细节。')
addAnswer(s,{q:s.question,a:ans,notes})}
function advanceCoach(retry){
let s=coachLog()[0],last=s.qa.at(-1)
let next=retry?last.q:nextPractice(s);s.question=next?next:last.notes.length?'围绕刚才的回答继续说。'+last.notes[0]+' 可以举一个实际例子吗？':
['如果同一项任务的时间缩短一半，你会如何取舍？','你在这段经历里遇到的最大分歧是什么，如何解决？','进入这个岗位的第一个月，你会先弄清楚什么？'][s.qa.length%3]
go()}
function finishCoach(early=false){let s=coachLog()[0];s.note=v(early?'endNote':'coachNote');s.done=true;go();toast('练习已归档，可在练习记录中查看。')}
function historyItem(x,i){return '<details><summary>第 '+(i+1)+' 题　'+E(x.q)+'</summary><div class="doc">'+E(x.a)+'</div><p>'+E((x.ai?x.ai+' · ':'本地自查 · ')+(x.notes.join(' ')||'可继续核对事实、表达和岗位相关性。'))+'</p></details>'}
function interview(){
if(db.practice&&!job(db.practice))db.practice=''
let j=job(db.practice),log=coachLog(),s=log[0],c=cv(s&&!s.done?s.cv:j?.cv)
let left='<label style="margin-top:0">本次练习<select onchange="coachFor(this.value)">'+opt('','单独练习',db.practice||'')+db.board.map(x=>opt(x.id,jn(x),db.practice)).join('')+'</select></label>'+
((j||c)?'<details class="gap"><summary>背景材料（已带入简历/JD，点开查看）</summary>'+(j?'<div class="well">'+E(j.jd||'暂未录入岗位要求')+'</div>':'')+(c?'<h3 class="gap">'+E(c.name)+'</h3><div class="doc">'+paper(c.text)+'</div>':'')+'</details>':'<p>可以直接开始，或从投递看板关联已投简历。</p>')+
(db.materials?.length?'<details><summary>定位访谈中的经历</summary><div class="doc">'+E(materialText())+'</div></details>':'')+'<div class="divider"></div>'+row('<h3>我的 STAR 故事</h3>',L('添加经历','storyForm()'))+'<div id=storyBank>'+(db.stories||[]).map(storyView).join('')+'</div>'+'<div class="divider"></div><h3>练习记录</h3>'+log.map(archived).join('')+(!log.some(x=>x.done)?'<p>结束练习后可在这里复盘。</p>':'')
let right=!s||s.done?coachSetup(j):'<div class="line">'+s.answers.slice(0,s.mode?3:4).map(x=>T(x,'muted')).join('')+'</div>'+sessionIntro(s)+(s.story?storyView(s.story):'')+(s.mode===7&&s.question?'':(s.qa.length?'<details><summary>本轮已答 '+s.qa.length+' 题</summary>'+s.qa.map(historyItem).join('')+'</details>':''))+
(s.question?'<div class="focus gap"><h2>'+(s.qa.length?'追问与练习':'先试答一题')+'</h2><div>'+E(s.question)+'</div></div>'+area('你的回答','ans',s.draft||'',4)+coachButtons(s):afterPractice(s))
return title('面试教练','可直接本地练习。个人空间可选 AI 点评，发送前核对材料。',L('投递看板 →',`go('board')`))+'<div class="split coach">'+card(left)+card(right)+'</div>'}
function daily(){
let today=new Date().toLocaleDateString('sv-SE'),active=db.board.filter(j=>j.status<6).slice().sort((a,b)=>(a.follow||'9999').localeCompare(b.follow||'9999')||(a.due||'9999').localeCompare(b.due||'9999'))
return title('日常跟进','按你登记的进度整理。日期来自原表，请以官网通知为准。',B('查看看板',`go('board')`))+
'<div class="line">'+stage.map((s,i)=>T(s+' '+db.board.filter(j=>j.status===i).length,'muted')).join('')+'</div><div class="gap"></div>'+
(active.map(j=>'<article>'+row('<h3>'+E(jn(j))+'</h3>'+(j.follow?T((j.follow<today?'已过跟进日 ':j.follow===today?'今天跟进 ':'下次跟进 ')+j.follow,j.follow<=today?'gold':'green'):'')+'<p>'+E(stage[j.status]+'　·　报名截止 '+(j.due||'待核'))+'</p><div class="preview">'+E(j.note)+'</div>',B('安排跟进',`detail('${j.id}')`)+(j.status===5?P('面试练习',`coachFor('${j.id}')`):j.status<3?B('准备网申',`enqueue(['${j.id}'])`):''))+'</article>').join('')||empty('目前没有待跟进岗位','选岗加入看板后，可在这里查看。',P('去筛选',`go('jobs')`)))}


function skillDestination(n){
let map={'LYSKILL-resume':'我的资料、简历定位、简历修改','LYSKILL-soe-daily':'岗位筛选、岗位表更新','LYSKILL-apply-track':'投递看板、日常跟进','LYSKILL-apply':'网申队列','LYSKILL-interview':'面试教练','LYSKILL-start':'入口引导与求职目标','resume-autofill-agent':'网申队列'}
return bindings[n.toLowerCase()]?.map(x=>names[x]).join("、")||map[n]||'未映射到求职主线'}
function labView(){
let index=host.index?JSON.parse(host.index):null
return title('LYSKILL 测试区',host.lab?'当前为独立窗口，关闭后回到个人空间。':'在独立窗口检查技能包，不改变个人资料和正式连接。')+
card('<h2>'+(host.lab?'导入考生版 ZIP':'隔离测试')+'</h2><p class="gap">可以直接预览板块与技能章节的对应关系，或另行解压检查目录。不会安装到智能体、运行包内脚本或调用真实模型。可用左侧页面演练固定示例，不能据此判断真实技能的输出质量。</p><div class="gap">'+(host.lab?P('预览板块匹配','readModules()')+B('解压检查文件','importZip()'):P('打开独立测试区',`call('launchLab')`))+'</div>')+
(index?'<article class="gap"><h2>'+E(index.file)+'</h2><p>'+index.count+' 个文件 · '+E(index.path)+'</p>'+index.skills.map(n=>'<div class="well mini">'+E(n)+'　'+T('已识别，未执行','muted')+'<p>对应页面　'+E(skillDestination(n))+'</p>'+'</div>').join('')+'</article>':'')}
async function importZip(){host.index=await call('inspectZip');go()}

