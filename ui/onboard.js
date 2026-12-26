'use strict'
// 0.4.33 新手引导：两条独立线（求职=校招网申 / 平台投递=招聘平台），半透明聚光遮罩 + 气泡卡
// 进度按本机记录判断（不编状态）；每步不改动资料，只做说明与跳转
const OB_LINES={
 job:{name:'求职线（校招网申）',steps:[
  {id:'nav',title:'先认清两条线',text:'左栏上半「求职」是校招网申全流程；下半「平台投递」是招聘平台上的自动打招呼 / 投递。两条线互不为前置，可以分开用。',sel:'#side'},
  {id:'me',page:'me',title:'① 我的资料',text:'先在这里填资料或导入简历（Word / PDF / JPG / PNG / WEBP 图片）。后面的定位、筛岗、改稿都会读取这里。',sel:'main',act:()=>importDoc(),pack:'all',check:()=>((db.cvs||[]).length>0||Object.values(db.profile||{}).some(x=>typeof x==='string'&&x.trim())),need:'填了资料或导入至少一份简历'},
  {id:'position',page:'position',title:'② 简历定位',text:'和助手聊过几轮，勾选方向；定位结果会沿用到筛岗和改稿。',sel:'main',act:()=>askFirst(),pack:'all',check:()=>((db.directions||[]).length>0),need:'至少得到一个方向'},
  {id:'jobs',page:'jobs',title:'③ 岗位筛选',text:'先导入校招日更表（.xlsx / .csv），再按专业、城市、学历等条件筛岗位。',sel:'main',act:()=>loadSheet(),pack:'sheet',check:()=>((typeof rows!=='undefined'&&rows.length>0)||!!(db&&db.src)),need:'导入校招日更表'},
  {id:'edit',page:'edit',title:'④ 简历制作',text:'选一个版本，按方向改稿；改完另存为新版本，原稿保留。',sel:'main',act:()=>studioLaunch(false),pack:'all',check:()=>Object.values(db.reviews||{}).some(r=>r&&(r.range||r.out)),need:'至少有一次改稿或诊断记录'},
  {id:'board',page:'board',title:'⑤ 投递看板 / 网申队列',text:'在投递看板登记进度；网申队列按平台整理官网链接，用「自动填写」按档案补空，提交由本人完成。',sel:'main',act:()=>detail(),pack:'all',check:()=>((db.board||[]).length>0||(db.queue||[]).length>0),need:'看板或网申队列里有岗位'},
  {id:'interview',page:'interview',title:'⑥ 面试教练',text:'八种练习、AI 点评和复盘都在这里；练完的记录按岗位保存。',sel:'main',act:()=>beginCoach(),pack:'all',check:()=>{try{return typeof coachLog==='function'&&coachLog().length>0}catch(e){return false}},need:'至少练过一次'}
 ]},
 portal:{name:'平台投递线（招聘平台）',steps:[
  {id:'prep',page:'delivery',title:'① 投递前 3 件事（都在招聘平台做）',text:'在平台里做好在线简历、编辑平台账号里的求职意向、先自己在平台筛出岗位——当前页面显示出来的岗位才是可投的。',sel:'#portalPrep',check:()=>(!!platformURL||(db.platformLog||[]).length>0),need:'打开过职位页或已有平台记录'},
  {id:'scan',page:'delivery',title:'② 打开职位页，手动筛选岗位',text:'点「打开职位页」进入平台，自己搜索、筛选、翻页；页面上的岗位你看过之后，再回工作台点「开始自动投递」。',sel:'.portalBar',check:()=>((db.platformLog||[]).length>0),need:'已有实际打招呼 / 投递记录'},
  {id:'rules',page:'rules',title:'③ 投递设置：投递方案与简历图片附件',text:'投递方案里选动作（打招呼并发送简历图片 / 仅发送文字招呼 / 投递在线简历）；要用「打招呼时发送简历图片附件」，先到「简历图片附件」上传。',sel:'main',check:()=>!!(db.imgCV&&db.imgCV.path),need:'已上传简历图片附件（可选）'},
  {id:'stats',page:'stats',title:'④ 投递分析',text:'自动打招呼与平台投递分别计数，按日期、平台筛选，可导出表格。',sel:'main',check:()=>((db.platformLog||[]).length>0),need:'已有平台运行记录'}
 ]}
}
let obState=null
function obSeen(which){let x=saved.onboard&&saved.onboard[which];return x&&Array.isArray(x.seenIds)?x.seenIds:[]}
function obMark(which,id){
 if(!id)return
 saved.onboard??={}
 let x=saved.onboard[which]||(saved.onboard[which]={seen:true,at:Date.now(),seenIds:[]})
 if(!Array.isArray(x.seenIds))x.seenIds=[]
 if(!x.seenIds.includes(id)){x.seenIds.push(id);try{save()}catch(e){}}
}
function onboardProgress(which){
 let l=OB_LINES[which]
 if(!l)return {done:0,total:0}
 let seen=obSeen(which),done=0
 for(let s of l.steps)if(seen.includes(s.id))done++
 return {done,total:l.steps.length}
}
function onboardHeadBtn(){
 let p=onboardProgress('job')
 if(p.done>=p.total)return ''
 return B('新手引导 '+p.done+'/'+p.total,'onboardStart()','obHead')
}
function onboardStart(which='job',at=null){
 if(typeof closeD==='function')closeD()
 let l=OB_LINES[which]
 if(!l)return
 let i=at
 if(i==null){
  let seen=obSeen(which)
  i=l.steps.findIndex(s=>!seen.includes(s.id))
  if(i<0)i=0
 }
 obState={which,i:Math.max(0,Math.min(l.steps.length,i))}
 saved.onboard??={}
 let prev=saved.onboard[which]||{}
 saved.onboard[which]={seen:true,at:Date.now(),seenIds:Array.isArray(prev.seenIds)?prev.seenIds:[]}
 try{save()}catch(e){}
 obMount()
 obGoStep()
}
function obMount(){
 window.obActive=true
 if(!$('#obMask')){
  document.body.insertAdjacentHTML('beforeend','<div class="obMask" id="obMask"></div><div class="obSpot" id="obSpot" hidden></div><div class="obCard" id="obCard" role="dialog" aria-modal="true" aria-label="新手引导"></div>')
  document.addEventListener('keydown',obKey)
  window.addEventListener('resize',obPaint)
  window.addEventListener('scroll',obPaint,true)
 }
}
function obKey(e){if(e.key==='Escape')obSkip()}
function obGoStep(){
 let st=obState
 if(!st)return
 let l=OB_LINES[st.which],s=l.steps[st.i]
 if(s){obMark(st.which,s.id);if(s.page&&page!==s.page&&typeof go==='function'){try{go(s.page)}catch(e){}}}
 setTimeout(obPaint,90)
}
function obPaint(){
 let st=obState,spot=$('#obSpot'),card=$('#obCard')
 if(!st||!spot||!card)return
 let l=OB_LINES[st.which],total=l.steps.length,endCard=st.i>=total,s=endCard?null:l.steps[st.i]
 card.innerHTML=endCard?obEndHtml(st.which):obStepHtml(st.which,st.i)
 let r=null
 if(s&&s.sel){
  let el=document.querySelector(s.sel)
  if(el){
   let q=el.getBoundingClientRect()
   if(q.width>0&&q.height>0){
    let pad=6,left=Math.max(6,q.left-pad),top=Math.max(6,q.top-pad),w=Math.min(innerWidth-left-6,q.width+pad*2),h=Math.min(innerHeight-top-6,q.height+pad*2)
    r={left,top,width:w,height:h,bottom:top+h,right:left+w}
    spot.hidden=false
    spot.style.left=left+'px';spot.style.top=top+'px';spot.style.width=w+'px';spot.style.height=h+'px'
   }
  }
 }
 if(!r)spot.hidden=true
 obPlace(card,r)
}
function obPlace(card,r){
 if(!r){card.style.left=Math.round((innerWidth-card.offsetWidth)/2)+'px';card.style.top=Math.round(Math.max(12,(innerHeight-card.offsetHeight)/2))+'px';return}
 let w=card.offsetWidth,h=card.offsetHeight,vw=innerWidth,vh=innerHeight
 let left=Math.min(Math.max(12,r.left),Math.max(12,vw-w-12))
 let top=r.bottom+14
 if(top+h>vh-12)top=r.top-h-14
 if(top<12)top=Math.max(12,Math.min(vh-h-12,Math.round((vh-h)/2)))
 card.style.left=left+'px';card.style.top=top+'px'
}
function obStepHtml(which,i){
 let l=OB_LINES[which],s=l.steps[i],total=l.steps.length
 let done=false
 try{done=s.check?s.check():true}catch(e){done=false}
 let last=i===total-1
 return '<div class="obHead"><span class="obNo">'+E(l.name)+' · 第 '+(i+1)+' / '+total+' 步</span><button class="tiny" onclick="obSkip()">跳过引导</button></div>'+
  '<h3>'+E(s.title)+'</h3><p>'+E(s.text)+'</p>'+
 (s.need?'<p class="obSt '+(done?'ok':'no')+'">'+(done?'✓ 已试过：':'可以顺手试试：')+E(s.need)+'（不做也能继续）</p>':'')+
 (s.pack?'<p class="mini">'+B(s.pack==='sheet'?'缺校招日更表？怎么领':'缺技能包 / 岗位表？怎么领','obPack(\''+s.pack+'\')','tiny')+'</p>':'')+
 '<div class="obFoot"><div class="line">'+(i>0?B('上一步','obPrev()','soft'):'')+(s.page&&!done?B(s.act?'试一下':'去试试','obDo()','soft'):'')+'</div><div class="line">'+B(last?'看完了':'下一步','obNext()','cta')+'</div></div>'
}
function obEndHtml(which){
 let l=OB_LINES[which],p=onboardProgress(which)
 return '<div class="obHead"><span class="obNo">'+E(l.name)+'</span><button class="tiny" onclick="obSkip()">关闭</button></div>'+
  '<h3>这一组看完了 · 已看过 '+p.done+' / '+p.total+'</h3>'+
  '<p class="mini">引导是带你熟悉流程和功能，跟着点一遍、知道每一步在哪里、做什么就可以了；不用真去做完，资料也不会被改动。</p>'+
  '<ul class="obBullets"><li>资料只保存在本机，不上传；</li><li>每次发给智能体的材料，发送前都能核对；</li><li>对话消耗的是你所选智能体账号的额度。</li></ul>'+
  '<p class="mini">分不清是「坏了」还是「缺件」时，用下面两个入口。</p>'+
  '<div class="obFoot"><div class="line">'+B('环境自检','obClose();openCheckup()','soft')+B('功能用不了？','obClose();whyUnavailable()','soft')+B('缺技能包 / 岗位表？','obClose();packTip(\'all\')','soft')+'</div><div class="line">'+B('再重看',"obReplay('"+which+"')",'cta')+'</div></div>'
}
function obNext(){
 let st=obState
 if(!st)return
 let l=OB_LINES[st.which]
 if(st.i>=l.steps.length-1){st.i=l.steps.length;setTimeout(obPaint,0);return}
 st.i++
 obGoStep()
}
function obPrev(){
 let st=obState
 if(!st||st.i<=0)return
 st.i--
 obGoStep()
}
function obDo(){
 let st=obState
 if(!st)return
 let s=OB_LINES[st.which].steps[st.i]
 if(!s)return
 if(s.act){try{s.act()}catch(e){toast((e&&e.message)||String(e))}}
 else if(s.page){try{go(s.page)}catch(e){}}
 setTimeout(obPaint,160)
}
function obPack(kind){if(typeof packTip==='function')packTip(kind)}
function obReplay(which){obClose();onboardStart(which,0)}
function obSkip(){obClose()}
function obClose(){
 obState=null
 window.obActive=false
 for(let x of ['#obMask','#obSpot','#obCard']){let el=$(x);if(el)el.remove()}
 document.removeEventListener('keydown',obKey)
 window.removeEventListener('resize',obPaint)
 window.removeEventListener('scroll',obPaint,true)
 setTimeout(()=>{
  if(window.obActive||$('dialog').open)return
  if(page==='jobs'&&typeof needPack==='function')needPack('sheet')
 },80)
}
function onboardHub(){
 let rows=['job','portal'].map(k=>{
  let l=OB_LINES[k],p=onboardProgress(k),all=p.done>=p.total
  let desc=k==='job'?'校招网申：我的资料 → 简历定位 → 岗位筛选 → 简历制作 → 投递看板 / 网申队列 → 面试教练':'招聘平台：投递前 3 件事 → 打开职位页手动筛岗 → 投递设置 → 投递分析'
  return '<div class="well mini">'+row('<b>'+E(l.name)+' · 已看过 '+p.done+' / '+p.total+'</b><p>'+E(desc)+'</p>',B(all?'重看':'继续引导',"closeD();onboardStart('"+k+"',"+(all?'0':'null')+')',all?'soft':'cta'))+'</div>'
 }).join('')
 modal('新手引导','<p class="mini">两条线互不为前置，按你需要的那条走。引导只带你熟悉流程和功能，不要求完成任务；进度只看你看过哪几步（按本机记录），不改动你的资料。</p>'+rows,B('环境自检','closeD();openCheckup()','soft')+B('功能用不了？','closeD();whyUnavailable()','soft')+B('关闭','closeD()'))
}
