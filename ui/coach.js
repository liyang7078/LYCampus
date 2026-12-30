'use strict'
// 0.4.25 · 面试教练：按真人教练的顺序走 —— 先问清 4 件事（每题留补充位）→ 试答一题摸底 → 按诊断定练法。
// 选项口径对齐设计：哪一轮 / 什么形式 / 还有几天 / 最卡什么；8 种练法作为「摸底后按诊断推荐」或直接指定。
const caseQs=[
 {id:'round',q:'① 面到哪一轮？',opts:['AI 面初筛','初面','复面','终面','其他'],def:'初面',ph:'补充（选填）：如 二面业务面 / 终面 HR 面'},
 {id:'form',q:'② 什么面试形式？',opts:['一对一','多对一','无领导小组','电话','视频录制（AI 面）','已面完'],def:'一对一',ph:'补充（选填）：如 线上群面 6 人 / 电话面 20 分钟'},
 {id:'days',q:'③ 还有几天？',opts:['今天','1–3 天','一周内','一周以上','已面完'],def:'1–3 天',ph:'补充（选填）：如 明天上午 10 点'},
 {id:'stuck',q:'④ 现在最卡什么？（可多选）',opts:['自我介绍','经历深挖','岗位理解','临场追问','群面插不上话','面后复盘'],def:'自我介绍',multi:true,ph:'补充（选填）：如 一紧张就忘词 / 被问项目细节答不上'}
]
let coachPick=null
// 0.4.32 卡点多选：统一成数组（兼容旧存档的字符串）；空/非法回落默认。面后复盘与其余互斥（见 casePick）
function stuckList(c){
 let s=c&&c.stuck
 if(typeof s==='string'){let t=s.trim();if(t.startsWith('[')){try{s=JSON.parse(t)}catch(e){}}}
 let v=Array.isArray(s)?s:(typeof s==='string'&&s?[s]:[])
 v=v.filter(x=>caseQs[3].opts.includes(x))
 return v.length?v:['自我介绍']
}
function caseVal(q,el,fallback){
 if(!q.multi)return el&&el.value?el.value:(fallback||q.def)
 return stuckList({stuck:el&&el.value?el.value:fallback})
}
function coachKey(){return db.practice||db.practiceCustom?.id||'standalone'}
function coachTarget(){
 if(db.practice){let j=job(db.practice);if(j)return j}
 let c=db.practiceCustom
 return c&&(c.role||c.company)?c:null
}
function coachCase(){
 let c={notes:{}},d=db.coachAskDraft||{}
 for(let q of caseQs){
  let el=$('#'+q.id+'Pick');c[q.id]=caseVal(q,el,d[q.id])
  let n=$('#'+q.id+'Note');c.notes[q.id]=n?String(n.value||'').trim():((d.notes&&d.notes[q.id])||'')
 }
 return c
}
function coachDraft(){
 let c={notes:{}}
 for(let q of caseQs){let el=$('#'+q.id+'Pick'),n=$('#'+q.id+'Note');c[q.id]=caseVal(q,el);c.notes[q.id]=n?String(n.value||'').trim():''}
 db.coachAskDraft=c;return c
}
function casePick(id,val,silent){
 let q=caseQs.find(x=>x.id===id),el=$('#'+id+'Pick'),row=$('#case_'+id)
 if(q&&q.multi){
  let cur=caseVal(q,el),on=!cur.includes(val)
  if(!on&&cur.length<=1){if(!silent)toast('至少保留一个卡点。');return}
  let next=cur.filter(x=>x!==val)
  if(on){
   next.push(val)
   if(val==='面后复盘')next=['面后复盘']
   else next=next.filter(x=>x!=='面后复盘')
  }
  if(el)el.value=JSON.stringify(next)
  if(row)row.querySelectorAll('.chip').forEach(b=>{let k=next.includes(b.getAttribute('data-v'));b.classList.toggle('on',k);b.setAttribute('aria-pressed',k?'true':'false')})
  coachDraft();if(!silent)save();return
 }
 if(el)el.value=val
 if(row)row.querySelectorAll('.chip').forEach(b=>{let on=b.getAttribute('data-v')===val;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on?'true':'false')})
 if(val==='已面完'){
  let other=id==='form'?'days':'form',o=$('#'+other+'Pick')
  if(o&&o.value!=='已面完'){
   o.value='已面完'
   let r=$('#case_'+other)
   if(r)r.querySelectorAll('.chip').forEach(b=>{let on=b.getAttribute('data-v')==='已面完';b.classList.toggle('on',on);b.setAttribute('aria-pressed',on?'true':'false')})
  }
 }
 coachDraft();if(!silent)save()
}
function syncCasePicks(){for(let q of caseQs){let el=$('#'+q.id+'Pick');if(!el)continue
 if(q.multi){let v=stuckList({stuck:el.value}),row=$('#case_stuck');if(row)row.querySelectorAll('.chip').forEach(b=>{let on=v.includes(b.getAttribute('data-v'));b.classList.toggle('on',on);b.setAttribute('aria-pressed',on?'true':'false')});continue}
 casePick(q.id,el.value||q.def,true)}}
function caseChips(c){
 if(!c)return ''
 return [['轮次',c.round,'round'],['形式',c.form,'form'],['时间',c.days,'days'],['卡点',stuckList(c).join('、'),'stuck']]
  .map(([k,v,id])=>T(k+' · '+v+(c.notes&&c.notes[id]?'（'+c.notes[id]+'）':''),'muted')).join('')
}
function caseMode(c){
 let st=stuckList(c)
 if(c.form==='无领导小组'||st.includes('群面插不上话'))return 4
 if(c.form==='视频录制（AI 面）')return 5
 if(c.form==='已面完'||c.days==='已面完'||st.includes('面后复盘'))return 0
 if(c.days==='今天'&&st.includes('自我介绍'))return 5
 if(st.includes('岗位理解')&&c.round!=='终面')return 3
 if(c.round==='终面')return 6
 return 0
}
function caseWhy(c,m){
 let base='你的情况：'+[c.round,c.form,'还有 '+c.days,'最卡 '+stuckList(c).join('、')].filter(Boolean).join(' · ')+'。'
 let why={4:'无领导小组考的是先立标准、回应异议、把讨论收成结论，所以直接进群面实战。',
  5:'视频录制 / AI 面多是限时口述，先用 AI 面逐字稿把一段真实经历压成 60 秒能说清的话。',
  6:'终面更看动机、选择和长期发展，按 HR 面与终面练说法前后一致。',
  3:'卡在岗位理解，先照岗位要求找证据缺口，再用可迁移经历补位。',
  0:'先走逐题陪练：一题一答，答完立刻追问，把经历里的分工、行动和结果说实。'}[m]||training[m][1]
 return base+why
}
function jdSnip(jd){let s=String(jd||'').replace(/\s+/g,' ').trim();return s.length>46?s.slice(0,46)+'…':s}
function caseQuestion(c,role,story,jd){
 if(story)return '以「'+story.name+'」为例，说明你负责哪一部分、当时为什么这样做、最后如何判断效果。'
 let m=caseMode(c),snip=jdSnip(jd)
 if(m===4)return '【群面模拟】团队要就「预算优先拉新，还是先提升服务质量」达成一致：甲坚持先拉新，乙要求先补齐服务。请先说你的判断标准，再点名回应其中一位的理由。'
 if(m===5)return '（限时口述 60 秒）请介绍一次与'+role+'相关的真实经历，重点讲你的行动和结果'+(snip?'——岗位要求里提到「'+snip+'」，尽量对上。':'。')
 if(m===6)return '在多份机会之间，选择'+role+'时你最看重什么？有哪次真实选择能证明？'
 if(m===3)return (snip?'岗位要求里提到「'+snip+'」。':'')+'针对'+role+'这项关键能力，如果没有直接实践，你有哪些可迁移的经历？还缺哪一步验证？'
 let st=stuckList(c)
 if(st.includes('经历深挖'))return '挑一段你写在简历上的经历'+(snip?'（岗位要求提到「'+snip+'」，尽量挑能对上的一条）':'')+'：你具体负责什么？遇到的最大困难是什么？最后怎么验证结果？'
 if(st.includes('岗位理解'))return (snip?'岗位要求里写着「'+snip+'」。':'')+'你理解的'+role+'平常交付什么成果才算做得好？你有哪些证据？'
 if(st.includes('临场追问'))return '面试官追问：「你说这件事你负责，那别人做了什么？」请就一段真实经历说清分工'+(snip?'，尽量贴近「'+snip+'」。':'。')
 if(st.includes('面后复盘'))return '把刚结束那场面试里最没答好的一题复述一下：当时问什么、你怎么答、卡在哪？'
 return '请用一分钟做自我介绍，说明你为什么适合'+role+(snip?'（岗位要求提到「'+snip+'」）':'')+'，结合一段具体经历。'
}
function casePlan(s){
 let c=s.case||{},m=s.mode??0,t=coachTarget(),cvn=s.cv&&cv(s.cv)?cv(s.cv).name:''
 let mats=[]
 if(t)mats.push('岗位 '+(t.company?t.company+' · ':'')+(t.role||'目标岗位'))
 if(t&&String(t.jd||'').trim())mats.push('岗位详情 '+String(t.jd).trim().length+' 字');else mats.push('未录入岗位详情')
 if(cvn)mats.push('简历 '+cvn);else mats.push('未绑定简历')
 return '<div class="coachPlan"><b>摸底后的建议：'+E(training[m][0])+'</b><p>'+E(caseWhy(c,m))+'</p>'+
  '<p class="mini">已带入：'+E(mats.join(' · '))+'。'+(t&&String(t.jd||'').trim()&&cvn?'后面的追问与 AI 点评会同时参考岗位详情和这版简历。':'补全岗位详情 / 绑定简历后，出题和追问会更有针对性（AI 点评会带入材料）。')+'</p></div>'
}
// 本次练习岗位：岗位库 / 看板搜索 + 手填；选完自动保存
function coachSearch(q){
 q=String(q||'').trim()
 let box=$('#coachPickList');if(!box)return
 if(!q){box.hidden=true;box.innerHTML='';return}
 let ql=q.toLowerCase(),out=[],seen=new Set()
 for(let j of db.board){
  let t=[j.company,j.role,j.city].filter(Boolean).join(' ').toLowerCase()
  if(!t.includes(ql))continue
  let key=(j.company||'')+'|'+(j.role||'');if(seen.has(key))continue;seen.add(key)
  out.push('<button type="button" class="pickItem" onclick="coachPickBoard(\''+E(j.id)+'\')"><b>'+E(j.company||'未填公司')+' · '+E(j.role||'未填岗位')+'</b><small>'+E(j.city||'')+(j.jd?' · 有岗位详情':'')+(j.cv&&cv(j.cv)?' · 简历 '+E(cv(j.cv).name):' · 未绑简历')+'</small><em>看板</em></button>')
  if(out.length>=8)break
 }
 let n=0
 if(typeof rows!=='undefined'&&Array.isArray(rows)&&rows.length&&idx.company>=0&&idx.role>=0){
  for(let i=0;i<rows.length&&n<8;i++){
   let r=rows[i],co=String(r[idx.company]||'').trim(),ro=String(r[idx.role]||'').trim(),ci=idx.city>=0?String(r[idx.city]||'').trim():''
   if(!(co+' '+ro+' '+ci).toLowerCase().includes(ql))continue
   let key=co+'|'+ro;if(seen.has(key))continue;seen.add(key)
   out.push('<button type="button" class="pickItem" onclick="coachPickRow('+i+')"><b>'+E(co||'未填公司')+' · '+E(ro||'未填岗位')+'</b><small>'+E(ci)+(idx.jd>=0&&String(r[idx.jd]||'').trim()?' · 有岗位职责':'')+'</small><em>岗位库</em></button>');n++
  }
 }
 if(!out.length)out.push('<p class="mini pickNone">岗位库和看板里没找到「'+E(q)+'」，可以手填。</p>')
 out.push('<button type="button" class="pickItem hand" data-q="'+E(q)+'" onclick="coachManualPick(this.getAttribute(\'data-q\'))"><b>手填公司 / 岗位…</b><small>实际面试的单位不在岗位库时用；可顺手填岗位要求，用来定制出题。</small></button>')
 box.innerHTML=out.join('');box.hidden=false
}
function coachPickBoard(k){
 db.practice=k;delete db.practiceCustom;coachPick=null;save();go('interview');toast('已自动保存本次练习岗位。')
}
function coachPickRow(i){
 let r=rows&&rows[i];if(!r)return
 let g=k=>idx[k]>=0?String(r[idx[k]]||'').trim():''
 let co=g('company'),ro=g('role')||'目标岗位'
 db.practice=''
 db.practiceCustom={id:'c'+Date.now().toString(36),company:co,role:ro,city:g('city'),jd:g('jd'),url:safe(g('url'))}
 coachPick=null;save();go('interview');toast('已自动保存本次练习岗位：'+(co?co+' · ':'')+ro)
}
function coachPickNone(){
 db.practice='';delete db.practiceCustom;coachPick=null;save();go('interview');toast('已改为单独练习。')
}
function coachManualPick(q){
 modal('手填本次面试岗位',field('公司 / 单位（选填）','cpmCo','','如 某银行 / 某集团')+field('岗位','cpmRole',String(q||''),'如 客户经理')+area('岗位要求（选填，用于定制出题）','cpmJd','',3)+'<p class="mini">保存后自动带入本轮练习；公司不填也可以，岗位必填。</p>',B('取消','closeD()')+P('保存并选中','savePracticeManual()'))
}
function savePracticeManual(){
 let role=String(v('cpmRole')||'').trim();if(!role)return toast('请填写岗位名称。')
 db.practice=''
 db.practiceCustom={id:'c'+Date.now().toString(36),company:String(v('cpmCo')||'').trim(),role,jd:String(v('cpmJd')||'').trim(),city:'',url:''}
 coachPick=null;save();closeD();go('interview');toast('已保存本次练习岗位：'+(db.practiceCustom.company?db.practiceCustom.company+' · ':'')+role)
}
function coachTargetBox(){
 let t=coachTarget(),cur
 if(t){
  let cvn=t.cv&&cv(t.cv)?cv(t.cv).name:''
  cur='<div class="pickNow"><div><b>'+E(t.company?t.company+' · ':'')+E(t.role||'目标岗位')+'</b>'+(t.city?' <small>'+E(t.city)+'</small>':'')+'</div><div class="line mini">'+T('已自动保存','green')+' '+(String(t.jd||'').trim()?T('岗位详情 '+String(t.jd).trim().length+' 字','green'):T('无岗位详情','gold'))+' '+(cvn?T('简历 '+cvn,'green'):T('未绑定简历','gold'))+' '+L('清除','coachPickNone()')+'</div></div>'
 }else cur='<p class="mini">当前：单独练习（未指定岗位）。搜索下方岗位库或看板；实际面试单位不在库里可以直接手填。</p>'
 return '<div class="pickBox"><label>本次练习岗位</label>'+cur+
  '<div class="pickSearch"><input id="coachTargetQ" type="search" placeholder="搜索岗位库 / 看板：公司、岗位、城市" autocomplete="off" oninput="coachSearch(this.value)"><div class="pickList" id="coachPickList" hidden></div></div>'+
  '<p class="mini">选完自动保存；右边选完 4 项情况后，会连同岗位详情和对应简历一起用于出题和追问。</p></div>'
}
function coachSourceLine(j){
 if(!j)return '<p class="mini">还没选岗位：先按 4 项情况出题；也可以在上方搜索 / 手填岗位，带入岗位详情和简历做定制训练。</p>'
 let cvn=j.cv&&cv(j.cv)?cv(j.cv).name:'',jd=String(j.jd||'').trim()
 return '<div class="coachSrc"><b>本次带入：</b>'+T((j.company?j.company+' · ':'')+(j.role||'目标岗位'),'green')+' '+T(jd?'岗位详情 '+jd.length+' 字':'岗位详情未录入',jd?'green':'gold')+' '+T(cvn?'简历 '+cvn:'未绑定简历',cvn?'green':'gold')+'</div><p class="mini">4 项情况 + 岗位详情 + 简历会一起用于出题、追问与 AI 点评；没有岗位详情时按岗位名称出题。</p>'
}
function coachAskHtml(){
 let d=db.coachAskDraft||{}
 return '<div class="caseBox" id="caseBox">'+caseQs.map(q=>{
  let note=(d.notes&&d.notes[q.id])||''
  if(q.multi){
   let cur=stuckList({stuck:d[q.id]||q.def})
   return '<div class="caseRow" id="case_'+q.id+'"><div class="caseQ">'+E(q.q)+'</div>'+
    '<input type="hidden" id="'+q.id+'Pick" value="'+E(JSON.stringify(cur))+'">'+
    '<div class="chips">'+q.opts.map(x=>{let on=cur.includes(x);return '<button type="button" class="chip'+(on?' on':'')+'" data-v="'+E(x)+'" aria-pressed="'+on+'" onclick="casePick(\''+q.id+'\',this.getAttribute(\'data-v\'))">'+E(x)+'</button>'}).join('')+'</div>'+
    '<input class="caseNote" id="'+q.id+'Note" value="'+E(note)+'" placeholder="'+E(q.ph)+'"></div>'
  }
  let val=d[q.id]||q.def
  if(!q.opts.includes(val))val=q.def
  return '<div class="caseRow" id="case_'+q.id+'"><div class="caseQ">'+E(q.q)+'</div>'+
   '<select hidden id="'+q.id+'Pick" onchange="casePick(\''+q.id+'\',this.value)">'+q.opts.map(x=>opt(x,x,val)).join('')+'</select>'+
   '<div class="chips">'+q.opts.map(x=>'<button type="button" class="chip'+(x===val?' on':'')+'" data-v="'+E(x)+'" aria-pressed="'+(x===val)+'" onclick="casePick(\''+q.id+'\',this.getAttribute(\'data-v\'))">'+E(x)+'</button>').join('')+'</div>'+
   '<input class="caseNote" id="'+q.id+'Note" value="'+E(note)+'" placeholder="'+E(q.ph)+'"></div>'
 }).join('')+'</div>'
}
function storyForm(){modal('整理一段真实经历',field('经历名称','sn')+area('背景 · 当时出了什么问题','ss','',2)+area('任务 · 你负责什么','st','',2)+area('行动 · 你做了什么','sa','',3)+area('结果 · 如何验证','sr','',2),P('保存经历','storeStory()'))}
function storyView(x){return '<details><summary>'+E(x.name)+'</summary><div class="well">'+E(x.text)+'</div></details>'}
function storeStory(){let keys=['ss','st','sa','sr'];if(!v('sn')||keys.some(k=>!v(k)))return toast('请补全这段经历。没有数字也可以描述实际反馈。')
let x={id:id(),name:v('sn'),text:keys.map((k,i)=>['背景','任务','行动','结果'][i]+'　'+v(k)).join('\n')};db.stories??=[];db.stories.unshift(x);save();closeD();if($('#storyChoice')){$('#storyChoice').insertAdjacentHTML('beforeend',opt(x.id,x.name,x.id));$('#storyChoice').value=x.id}$('#storyBank').insertAdjacentHTML('afterbegin',storyView(x));toast('经历已保存在当前空间。')}
function coachFor(k){if(k){db.practice=k;delete db.practiceCustom}else{db.practice='';delete db.practiceCustom}coachPick=null;save();go('interview')}
function coachLog(){db.sessions??={};return db.sessions[coachKey()]??=[]}
function coachSetup(j){
return '<h2>准备这次面试</h2><p class="mini">像真人教练一样：先说清 4 件事（每题可补充），再让你试答一题摸底，最后按诊断定练法；会带入岗位详情和对应简历。</p>'+coachAskHtml()+(!j?field('想练的岗位（选填）','customRole','','不填按目标岗位出题'):'')+coachSourceLine(j)+'<details class="gap" id="coachOptions"><summary>更多设置 · 练习素材</summary><label>练习素材<select id="storyChoice">'+opt('','不指定经历','')+(db.stories||[]).map(x=>opt(x.id,x.name,'')).join('')+'</select></label></details>'+'<details class="gap" id="coachAltBox"><summary>直接指定练法（8 种，熟练后用）</summary>'+modePick()+'</details>'+B('开始：先答一题摸底','beginCoach()','primary big')}
function beginCoach(){
let j=coachTarget()
let cr=$('#customRole')?v('customRole'):''
let role=(j&&j.role)||cr||'目标岗位'
let story=db.stories?.find(x=>x.id===v('storyChoice'))
let c=coachDraft()
let mode=coachPick==null?caseMode(c):coachPick
let sel=$('#trainMode');if(sel)sel.value=String(mode)
let first=caseQuestion(c,role,story,j?.jd)
let session=sessionStart(role,first);if(!session)return
session.case=c;session.baseline=coachPick==null
let ans=['轮次 '+(c.round+(c.notes&&c.notes.round?'（'+c.notes.round+'）':'')),'形式 '+(c.form+(c.notes&&c.notes.form?'（'+c.notes.form+'）':'')),'还有 '+(c.days+(c.notes&&c.notes.days?'（'+c.notes.days+'）':'')),'卡点 '+(stuckList(c).join('、')+(c.notes&&c.notes.stuck?'（'+c.notes.stuck+'）':''))]
coachLog().unshift({...session,story,date:new Date().toLocaleDateString('zh-CN'),role,cv:j?.cv||'',answers:ans,qa:[]});coachPick=null;save();go()}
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
let j=coachTarget(),log=coachLog(),s=log[0],c=cv(s&&!s.done?s.cv:j?.cv)
let jd=String(j&&j.jd||'').trim()
let mat=(j||c)?'<details class="gap"><summary>背景材料（岗位详情 / 简历已带入，点开查看）</summary>'+
 (jd?'<div class="well">'+E(jd)+'</div>':'<p class="mini">未录入岗位详情：到投递看板 → 岗位详情补全后，可据此定制出题。</p>')+
 (c?'<h3 class="gap">'+E(c.name)+'</h3><div class="doc">'+paper(c.text)+'</div>':'<p class="mini">未绑定简历：可在投递看板给该岗位选一版简历，或直接开练。</p>')+
 '</details>':'<p>可以直接开始，或先从上面的搜索结果里选一个岗位（自动带入岗位详情和简历）。</p>'
let left=coachTargetBox()+mat+
(db.materials?.length?'<details><summary>定位访谈中的经历</summary><div class="doc">'+E(materialText())+'</div></details>':'')+'<div class="divider"></div>'+row('<h3>我的 STAR 故事</h3>',L('添加经历','storyForm()'))+'<div id=storyBank>'+(db.stories||[]).map(storyView).join('')+'</div>'+'<div class="divider"></div><h3>练习记录</h3>'+log.map(archived).join('')+(!log.some(x=>x.done)?'<p>结束练习后可在这里复盘。</p>':'')
let right=!s||s.done?coachSetup(j):'<div class="line">'+s.answers.slice(0,4).map(x=>T(x,'muted')).join('')+'</div>'+sessionIntro(s)+(s.story?storyView(s.story):'')+(s.mode===7&&s.question?'':(s.qa.length?'<details><summary>本轮已答 '+s.qa.length+' 题</summary>'+s.qa.map(historyItem).join('')+'</details>':''))+
(s.question?'<div class="focus gap"><h2>'+(s.baseline&&!s.qa.length?'先试答一题':'追问与练习')+'</h2><div>'+E(s.question)+'</div></div>'+area('你的回答','ans',s.draft||'',4)+coachButtons(s):afterPractice(s))
return title('面试教练','按真人教练的顺序：问情况 → 试答一题摸底 → 按诊断定练法；带入岗位详情与简历。',L('投递看板 →',`go('board')`))+'<div class="split coach">'+card(left)+card(right)+'</div>'}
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
return title('日常跟进','按考生报名条件初筛，按截止时间倒计时排序；日期来自原表，请以官网通知为准。',B('查看看板',`go('board')`))+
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
  B('安排跟进',`detail('${j.id}')`)+(j.status===5?P('面试练习',`coachFor('${j.id}')`):j.status<3?B('准备网申',`enqueue(['${j.id}'])`):''))+'</article>'
}).join('')||empty('目前没有待跟进岗位','可在上方切换到「全部」查看其他在跟岗位，或去筛选符合报名条件的岗位。',P('去筛选',`go('jobs')`)))
}
function dailyScopeSet(s){db.dailyScope=s;save();go()}
function dailyExpiredToggle(){db.dailyExpired=db.dailyExpired!==true;save();go()}


function skillDestination(n){
let map={'LYSKILL-resume':'我的资料、简历定位、简历修改','LYSKILL-soe-daily':'岗位筛选、岗位表更新','LYSKILL-apply-track':'投递看板、日常跟进','LYSKILL-apply':'网申队列','LYSKILL-interview':'面试教练','LYSKILL-start':'入口引导与求职目标','resume-autofill-agent':'网申队列'}
return bindings[n.toLowerCase()]?.map(x=>names[x]).join("、")||map[n]||'未映射到求职主线'}
function labView(){
let index=host.index?JSON.parse(host.index):null
return title('LYSKILL 测试区',host.lab?'当前为独立窗口，关闭后回到个人空间。':'在独立窗口检查技能包，不改变个人资料和正式连接。')+
card('<h2>'+(host.lab?'导入考生版 ZIP':'隔离测试')+'</h2><p class="gap">可以直接预览板块与技能章节的对应关系，或另行解压检查目录。不会安装到智能体、运行包内脚本或调用真实模型。可用左侧页面演练固定示例，不能据此判断真实技能的输出质量。</p><div class="gap">'+(host.lab?P('预览板块匹配','readModules()')+B('解压检查文件','importZip()'):P('打开独立测试区',`call('launchLab')`))+'</div>')+
(index?'<article class="gap"><h2>'+E(index.file)+'</h2><p>'+index.count+' 个文件 · '+E(index.path)+'</p>'+index.skills.map(n=>'<div class="well mini">'+E(n)+'　'+T('已识别，未执行','muted')+'<p>对应页面　'+E(skillDestination(n))+'</p>'+'</div>').join('')+'</article>':'')}
async function importZip(){host.index=await call('inspectZip');go()}

