'use strict'
const training=[
 ['逐题陪练','一次一题，回答后再追问。','先指出一个有依据的亮点和一个缺口，再针对最重要的缺口追问。'],
 ['题库扫盲','从动机、经历、业务三类练习题入手。','围绕岗位列出三类模拟题及答题框架、常见误区。标明模拟，不暗示是真题。'],
 ['单题精修','带一道自己卡住的问题，反复改到能说清。','拆解该题考点和回答漏洞，给出基于原话的口语示例，未知事实用待补标注。下一题继续练原题。'],
 ['缺口出题','针对简历与岗位之间的薄弱处练习。','从岗位要求和现有证据找出未覆盖能力，给出模拟题及判断要点，不把推测当事实。'],
 ['群面实战','练习提出标准、回应异议和收敛分歧。','扮演持不同意见的两位同组同学，分别提出相互冲突的理由，最后邀请考生推进讨论。'],
 ['AI 面逐字稿','把真实经历压缩成可朗读的回答。','依据答复写一版一分钟口语逐字稿，再列出应核对的事实、可能被追问处和精简建议。'],
 ['HR 面与终面','练习动机、选择取舍与长期发展。','扮演 HR 或业务负责人，核对动机与经历的一致性，针对关键选择追问，不推断隐私。'],
 ['整场模拟','连续六题，建议 20 分钟。答完再统一复盘。','逐题引用答复，分析前后矛盾、疲劳或遗漏的证据，优先指出三项可改进的地方。不得伪造评分。']
]
const mockSet=['请用一分钟自我介绍，说明你与岗位的关联。','哪项经历最能证明你能承担工作？请说明个人贡献。','举例说明一次团队冲突，你怎样推动解决？','任务截止前发现关键数据有误，你如何取舍并汇报？','如果录用你，入职后第一个月最想验证什么？','你还想向我们了解什么？为什么？']
function topicBank(role){return [
 ['求职动机','为什么选择'+role+'？','选择依据、真实尝试、岗位联系','避免只说平台好。'],
 ['行为经历','你在时间紧张时怎么处理多个任务？','具体约束、取舍、可核实的结果','别只讲团队做了什么。'],
 ['岗位理解','你认为'+role+'交付什么成果才算做得好？','职责、衡量方式、反馈来源','避免照念岗位描述。']]}
function modePick(){
 return '<div class="trainingModes altModes">'+training.map(([n],i)=>B(n,'pickMode('+i+')',i===(coachPick??-1)?'sel':'')).join('')+'</div>'+
 '<select hidden id="trainMode" onchange="modeHelp()">'+training.map(([n],i)=>opt(String(i),n,'0')).join('')+'</select>'+
 '<p class="well" id="modeInfo">不指定时，按上面 4 项情况自动定练法（摸底后会给建议）；也可以直接点上面对应的练法。</p>'+
 '<div hidden id="customWrap">'+area('想练的题目或能力缺口','customQ','',2)+'</div><div class="gap" id="topics" hidden></div>'
}
function pickMode(i){coachPick=i;let sel=$('#trainMode');if(sel)sel.value=String(i);modeHelp()}
function pickTraining(i){pickMode(i)}
function modeHelp(){
 let sel=$('#trainMode'),i=+((sel&&sel.value)||0),t=training[i]||training[0]
 all('.altModes button').forEach(b=>b.classList.toggle('sel',b.getAttribute('onclick')==='pickMode('+i+')'))
 if($('#modeInfo'))$('#modeInfo').textContent=coachPick==null?'不指定时，按上面 4 项情况自动定练法（摸底后会给建议）；也可以直接点上面对应的练法。':'已指定练法：'+t[0]+' —— '+t[1]
 if($('#customWrap'))$('#customWrap').hidden=![2,3].includes(i)
 if($('#topics')){$('#topics').hidden=i!==1;if(i===1)$('#topics').innerHTML='<label>选择一道模拟题<select id="topicIndex">'+topicBank('目标岗位').map(([t,q],i)=>opt(String(i),t+' · '+q,'0')).join('')+'</select></label>'}
}
function firstForMode(mode,role,first,custom,topic){
 return [first,
  topicBank(role)[topic||0][1],
  custom,
  '针对「'+(custom||role+'的一项关键能力')+'」，如果没有直接实践，你有哪些可迁移的经历？还缺哪一步验证？',
  '团队有预算支持两项工作。甲坚持优先拉新，乙要求先提升服务质量。请提出选择标准并回应其中一人。',
  '你有 60 秒，请介绍一次与'+role+'相关的真实经历，重点讲你的行动和结果。',
  '在多份机会之间，你选择'+role+'最看重什么？有哪次真实选择能证明？',
  mockSet[0]][mode]||first
}
function sessionStart(role,first){
 let mode=+v('trainMode'),custom=v('customQ'),topic=$('#topicIndex')?+v('topicIndex'):0
 if(mode===2&&!custom){toast('请填写想精修的面试题。');return}
 let question=firstForMode(mode,role,first,custom,topic)
 return {uid:id(),mode,topic,question,started:Date.now()}
}
function sessionIntro(s){
 let i=s.mode??0
 let bank=i===1?topicBank(s.role)[s.topic]:null
 let pills=s.case?'<div class="line">'+caseChips(s.case)+'</div>':''
 let plan=(s.baseline&&s.qa.length>=1&&typeof casePlan==='function')?casePlan(s):''
 return '<div class="gap">'+row('<h3>'+E(s.baseline&&!s.qa.length?'摸底一题 · '+training[i][0]:training[i][0])+'</h3>',L('结束并归档','endPractice()'))+pills+'<p>'+E(training[i][1])+'</p>'+plan+
 (i===7?'<div class="well">已答 '+s.qa.length+' / 6　·　已用 '+Math.floor((Date.now()-s.started)/60000)+' 分钟（含离开时间）</div>':'')+
 (bank?'<div class="well">'+E(bank[0]+' · '+bank[2])+'<p>'+E(bank[3])+'</p></div>':'')+'</div>'
}
function switchCoach(i){
 let s=coachLog()[0];if(!s||s.done)return
 if(i===2){toast('「单题精修」需要先写题目：请回到练习设置里选它并填题目。');return}
 s.mode=i;s.topic=0;s.switched=true;s.baseline=false
 s.question=firstForMode(i,s.role,'请用一分钟做自我介绍，结合一段具体经历，说明你为什么适合'+s.role+'。','',0)
 go();toast('已切换练法：'+training[i][0])
}
function coachButtons(s){
 if(s.mode===7)return P('提交这一题','evaluateAnswer()')
 // 主按钮只留一个「发送回答」：接入智能体就 AI 点评并出下一题；未接入才走本地自查
 if(demo()||!agent||!host.agents[agent])return P('发送回答','evaluateAnswer()','primary')
 return P('发送回答','coachRequest(false)','primary')
}
function endPractice(){
 let s=coachLog()[0]
 modal('提前结束本轮？','已作答内容和当前草稿会保留在练习记录中。'+area('本轮笔记','endNote',s.note||'',2),B('继续练习','closeD()')+P('保存并结束','finishCoach(true)'))
}
function keepCoach(s){
 if(!s||s.done){preserveSetup();return}
 let el=$('#ans')||$('#coachNote')
 if(el)el.oninput=()=>{s[el.id==='ans'?'draft':'note']=el.value;clearTimeout(coachTimer);coachTimer=setTimeout(()=>save(),220)}
}
let coachTimer
function addAnswer(s,item){
 s.qa.push(item);s.draft='';s.question=''
 if(s.mode===7&&s.qa.length<6)s.question=mockSet[s.qa.length]
 go()
}
function nextPractice(s){
 let previous=s.qa.at(-1)
 if(s.mode===7)return ''
 if(previous.next&&s.mode!==2)return previous.next
 if(s.mode===2)return previous.q
 if(s.mode===1){s.topic=(s.topic+1)%3;return topicBank(s.role)[s.topic][1]}
 if(s.mode===4)return ['甲认为讨论已超时，不想再听新标准。你怎么推动小组形成结论？','乙认为你的建议忽略风险，请提出一个可行的折中方案。','请作为代表，用三句话报告小组共识与仍有分歧的部分。'][(s.qa.length-1)%3]
 if(s.mode===6)return '假如实际工作与你的预期不一致，你会如何验证是否还值得坚持？'
 if(s.mode===5)return '请把刚才的回答再压缩到三句话，保留最关键的真实细节。'
 return ''
}
function afterPractice(s){
 let x=s.qa.at(-1)
 let notes=s.mode===7?'六题已完成，可以展开上面的每题查看本地自查提示。':x.notes.join('\n')||'基础表达要素已提及，请结合真实经历再核对。'
 return '<div class="notice gap">'+E(notes)+'</div>'+(s.summary?'<div class="doc">'+E(s.summary)+'</div>':'')+
 '<div class="line gap">'+(s.mode===7?'':B('再答一次','advanceCoach(true)')+(s.mode===2?'':P(s.mode===1?'换一类题':'继续追问','advanceCoach(false)')))+
 (!demo()?B('请 AI 复盘本轮','coachRequest(true)'):'')+'</div>'+area('复盘笔记','coachNote',s.note||'',2)+P('结束练习并保存','finishCoach()')
}
function coachFacts(s,j,summary,ans){return [bot().guide,'岗位 '+s.role,j?.jd,'情况 '+s.answers.join(' / '),s.story?.text,cv(s.cv)?.text?.slice(0,2400),...s.qa.slice(summary?-6:-2).map(x=>x.q+'\n'+x.a.slice(0,1200))].filter(Boolean).join('\n').slice(-11200)}
function coachRequest(summary){
 if(demo()||busy())return
 if(needPack('lyskill-interview'))return
 let s=coachLog()[0],j=coachTarget(),ans=summary?'':v('ans')
 if(!summary&&!ans)return toast('请先写下你的回答。')
 if(!agent||!host.agents[agent])return pickAI()
 let facts=coachFacts(s,j,summary,ans)
 // 本轮已勾选「不再询问」：直接发送，资料与原答不做改动
 if(s.noAsk){sendCoach(summary,{ctx:cleanMsg(facts),q:summary?'':cleanMsg(s.question),a:summary?'':cleanMsg(ans)});return}
 modal('确认发给 '+modelLabel(),'<p>'+E(training[s.mode??0][0])+' · 将使用所选智能体的账户额度。请删去身份信息。</p>'+skillPreview()+area('练习材料，可删减','coachContext',cleanMsg(facts),6)+(summary?'':area('当前问题','coachQuestion',cleanMsg(s.question),2)+area('本次回答','coachAnswer',cleanMsg(ans),4))+'<p>编辑只影响本次发送，练习记录保留本机原答。</p><label class="line"><input type="checkbox" id="coachNoAsk"> 本轮不再询问</label>',B('返回','closeD()')+P('确认并发送','coachSendFromModal('+summary+')'))
}
function coachSendFromModal(summary){let s=coachLog()[0];if(s&&$('#coachNoAsk')&&$('#coachNoAsk').checked)s.noAsk=true;sendCoach(summary)}
async function sendCoach(summary,pre){
 if(demo()||running||live)return
 let s=coachLog()[0],ans=summary?'':v('ans')
 let ctx=pre?pre.ctx:v('coachContext'),q=summary?'':(pre?pre.q:v('coachQuestion')),an=summary?'':(pre?pre.a:v('coachAnswer'))
 if(!summary&&(!q||!an))return toast('请保留题目和回答。')
 let body=withMethod(String(ctx||'')+(summary?'\n请复盘上述整轮练习。':'\n问题：'+q+'\n本次回答：'+an))
 if(body.length>18000)return toast('请删减说明或材料后发送。')
 let t=startReply(summary?'复盘本轮':ans,summary?'debrief':'coach');running=true;$('main').inert=true
 try{
 let out=await call('agent',JSON.stringify({token:t.token,body,mode:summary?'debrief':'coach',agent,model:modelID(),extra:'no',skill:typeof activeSkill==='function'?activeSkill():''}))
 out=out&&typeof out==='object'?out.text:out
 let result=null
 if(!summary){
  try{result=JSON.parse(out.trim().replace(/^```(?:json)?\s*|\s*```$/gi,''))}catch{}
  if(!result||typeof result!=='object')result=null
  if(result){if(typeof result.feedback!=='string')result.feedback=String(result.feedback??'');if(typeof result.next!=='string')result.next=''}
  if(!result||!result.feedback.trim()){
   // 模型未给结构化点评时保留原文并标注来源，不替模型编造点评。
   result={feedback:String(out||'').trim().slice(0,1200),next:'',raw:true}
  }
  if(!result.feedback)throw Error('模型没有返回点评内容。')
  if(!result.next){result.next='请结合上面的点评，补充一个可核实的细节。';result.fallbackNext=true}
 }
 if(t.cancel)throw Error('已停止。');running=false;endReply(t);$('main').inert=false
 if(summary){s.summary=out;go()}else{
  let label=modelLabel()+(result.raw?' · 原文（未结构化）':'')+(result.fallbackNext?' · 追问为内置兜底':'')
  addAnswer(s,{q:s.question,a:ans,notes:[result.feedback],next:result.next,ai:label})
 }
 }catch(e){endReply(t);$('main').inert=false;modal('未能保存点评',E(e.message)+'<p>原回答已保留，可以继续本地练习。</p>',B('返回','closeD()'))}finally{running=false}
}
function reportText(s){
 return [s.date+'　'+s.role+'　'+training[s.mode??0][0],s.answers.join(' / '),...s.qa.map((x,i)=>(i+1)+'. '+x.q+'\n'+x.a+'\n'+(x.ai||'本地自查')+'　'+x.notes.join('\n')+(x.next?'\n建议追问　'+x.next:'')),s.draft?'未完成的回答　'+s.draft:'',s.summary?'AI 复盘\n'+s.summary:'','个人笔记\n'+(s.note||'')].filter(Boolean).join('\n\n')
}
async function reportFile(i){
 let s=coachLog()[i]
 if(!s?.done||demo())return
 let path=await call('report',reportText(s))
 modal('已另存复盘报告',E(path),B('打开文件夹',"call('dir','reports')")+P('完成','closeD()'))
}
function useAnswer(i,n){
 let x=coachLog()[i].qa[n]
 modal('把真实经历加入简历素材',area('只保留可核实的本人经历，不含模型点评','toMaterial',x.a,6)+'<p>确认后可在「简历定位」查看，并可用于后续简历改稿。</p>',B('取消','closeD()')+P('确认加入','saveAnswerMaterial()'))
}
async function saveAnswerMaterial(){
 if(!v('toMaterial'))return toast('请先填写经历。')
 addMaterial(v('toMaterial'));await save();await writeDirection();closeD();toast('已加入素材。可在简历定位查看。')
}
function archived(s,i){
 if(!s.done)return ''
 return '<details><summary>'+E(s.date+' · '+training[s.mode??0][0]+' · '+s.role+' · '+s.qa.length+' 题')+'</summary><div class="doc">'+E([s.summary,s.note,s.draft?'草稿　'+s.draft:''].filter(Boolean).join('\n'))+'</div>'+(s.case?'<div class="line">'+caseChips(s.case)+'</div>':'')+s.qa.map((x,n)=>historyItem(x,n)+L('提取第 '+(n+1)+' 题为素材','useAnswer('+i+','+n+')')).join('')+(demo()?'':B('另存复盘报告','reportFile('+i+')'))+'</details>'
}

function preserveSetup(){
 let root=$('#coachOptions')
 if(!root)return
 let key=coachKey()
 db.coachSetup??={}
 let setup=db.coachSetup[key]
 const askIds=new Set()
 for(let q of caseQs){askIds.add(q.id+'Pick');askIds.add(q.id+'Note')}
 function restoreAsk(){
  let d=db.coachAskDraft
  if(d){for(let q of caseQs){let el=$('#'+q.id+'Pick');if(el)el.value=q.multi?JSON.stringify(stuckList({stuck:d[q.id]||q.def})):d[q.id]||q.def;let n=$('#'+q.id+'Note');if(n)n.value=(d.notes&&d.notes[q.id])||''}}
  syncCasePicks()
 }
 if(setup){
  for(let [k,v] of Object.entries(setup)){
   if(k==='trainMode'||k==='coachTargetQ'||k.startsWith('cpm')||askIds.has(k))continue
   let el=document.getElementById(k)
   if(el&&el.closest('main')&&(el.tagName==='INPUT'||el.tagName==='TEXTAREA'||el.tagName==='SELECT'))el.value=v
  }
 }
 restoreAsk()
 function stash(){
  let vals={}
  for(let el of all('main input[id],main textarea[id],main select[id]')){
   if(['coachTargetQ'].includes(el.id)||el.id.startsWith('cpm'))continue
   vals[el.id]=el.value
  }
  db.coachSetup[key]=vals
  let d={notes:{}}
  for(let q of caseQs){d[q.id]=(document.getElementById(q.id+'Pick')?.value)||q.def;d.notes[q.id]=document.getElementById(q.id+'Note')?.value||''}
  db.coachAskDraft=d
  clearTimeout(coachTimer);coachTimer=setTimeout(()=>save(),250)
 }
 root.closest('.card').oninput=stash
 all('.trainingModes button,.caseBox .chip').forEach(b=>b.addEventListener('click',stash))
}
