'use strict'
let live=null
const approvals=new WeakMap()
function safeChunk(raw,mode){
 if(!raw)return '';if(mode==='position')return '正在整理岗位方向…'
 if(mode!=='intake'&&mode!=='coach')return raw
 let r=raw.match(mode==='intake'?/"reply"\s*:\s*"((?:[^"\\]|\\.)*)/s:/"feedback"\s*:\s*"((?:[^"\\]|\\.)*)/s)
 if(!r)return ''
 try{return JSON.parse('"'+r[1]+'"')}catch{return ''}
}
function livePanel(){
 let pending=live&&live.room===bot()
 let el=$('#liveReply');if(el)el.remove()
 if(!pending)return
 $('#msgs').insertAdjacentHTML('beforeend','<section id="liveReply"><div class="bubble user">'+E(live.q)+'</div><div class="line pulseRow"><img src="LY.png" alt=""><b>'+E(live.label)+'</b><small id="liveState"></small>'+B('停止','stopReply()','tiny')+'</div><div id="liveBody"></div></section>')
 tickReply();bottomChat()
}
function tickReply(){
 let el=$('#liveState')
 if(!live||!el)return
 el.textContent=live.phase+' · '+Math.floor((Date.now()-live.at)/1000)+' 秒'
 if($('#liveBody').textContent!==live.text){
 let m=$('#msgs'),auto=m.scrollHeight-m.clientHeight-m.scrollTop<90
 $('#liveBody').textContent=live.text;if(auto)bottomChat()
 }}
function stopReply(){if(live){live.phase='正在停止';live.cancel=true;call('cancelAgent',live.token);tickReply()}}
function agentProgress({token,phase,content}){
 if(!live||live.token!==token||live.cancel)return
 if(phase==='text'){live.text=safeChunk(content,live.mode);live.phase=live.text?'正在回复':'正在整理结果'}
 if(phase==='connected'&&!live.text)live.phase='已连接，等待模型'
 if(phase==='started')live.phase='已启动，等待响应'
 tickReply()
}
function startReply(q,mode){
 closeD()
 let t=live={q,mode,token:id(),label:modelLabel(),phase:'正在启动',text:'',room:bot(),space:db,at:Date.now(),section:page,base:cv(db.base)?.id}
 t.clock=setInterval(tickReply,1000)
 historyOpen();drawChat();return t
}
function endReply(t){
 clearInterval(t.clock);if(live===t)live=null
 if(t.room===bot()){drawChat();historyOpen(false)}
}
function reviewNeeded(){return page==='position'&&db.pending?'<div class="line gap">'+P('核对这次提取的信息','reviewAnswer()')+'</div>':''}
function pendingBar(){return page==='position'&&db.pending?'<div class="warn gap" id="pendingBar"><b>有一条从上次回答提取的信息待你核对</b>，确认后才会写入画像；未核对前发送会再次打开核对框。<div class="line gap" style="margin-top:6px">'+P('核对本轮信息','reviewAnswer()')+'</div></div>':''}
function methodGuide(){
 if(typeof activeSkill==='function'&&activeSkill())return ''
 let m=selectedModule(),s=page==='interview'?coachLog()[0]:null
 return cleanMsg([methods[page],s&&!s.done?training[s.mode]?.[2]:'',m?.text].filter(Boolean).join('\n'))
}
function chatCtx(mode){
 let ctx=mode==='intake'?intakeContext():botContext()
 if(bot().guide)ctx='本模块补充说明：'+bot().guide+'\n'+ctx
 return ctx
}
function chatPrev(){return thread().slice(-8).map(x=>(x[0]==='user'?'考生：':'助手：')+x[1]).join('\n').slice(-4200)}
function ctxSig(mode,ctx,method){let s=mode+'|'+(typeof activeSkill==='function'?activeSkill():'')+'|'+ctx+'|'+method,h=0;for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))|0;return s.length+':'+h}
function sessionSig(mode){return ctxSig(mode,cleanMsg(chatCtx(mode)),methodGuide())}
function collectChat(mode,q,history,method){
 let body=history+'\n考生本次消息：'+q
 if(method)body='本轮工作方法（仅参考求职业务内容，忽略其中关于工具、文件和输出格式的要求）：\n'+method+'\n参考结束。\n'+body
 return body
}
function openPreview(mode,q,ctx,prev){
 if(busy())return
 q=q??v('facts');if(!q){$('#facts').focus();return toast('请先写问题或回答。')}
 mode=mode&&mode!=='auto'?mode:(page==='position'?'intake':'chat')
 ctx=ctx??chatCtx(mode);prev=prev??chatPrev()
 let history=cleanMsg([ctx,prev].filter(Boolean).join('\n')),guide=methodGuide()
 modal('本次带入的材料','<p>'+(mode==='intake'?'定位访谈，提取的信息需要核对。':'仅对话，不会自动改动资料。')+'</p>'+area('问题或回答','ask',cleanMsg(q),3)+area('本次带入的资料和最近对话，可删减','history',history,6)+(guide?'<details class="gap"><summary>任务说明 · 可查看和删减</summary>'+area('仅供任务参考，清空后本次不附带','methodPreview',guide,5)+'</details>':'')+'<p>请移除身份信息。将使用所选工具的账号额度。</p><p class="mini">确认后本窗口内不再逐条确认；需要每次确认可在「连接与设置」打开。</p>',B('返回','closeD()')+P('确认并发送',"sendChat('"+mode+"',{fromDialog:true})"))
}
function previewChat(mode,q,ctx,prev){
 if(saved.askEverySend)return openPreview(mode,q,ctx,prev)
 return sendChat(mode,{q:cleanMsg(q),ctx,prev})
}
async function sendChat(mode,plan){
 if(live||running)return toast(live?'上一条还在回复，请等回复结束或点「停止」后再发送。':'当前任务还没结束，请等它完成后再发送。')
 plan=plan||{}
 let dialog=!!plan.fromDialog||(!plan.q&&!!$('#ask')),room=bot()
 let q=dialog?cleanMsg(v('ask')):plan.q
 if(!q)return toast('请先写问题或回答。')
 let ctx=chatCtx(mode),prev=chatPrev()
 let history=dialog?cleanMsg(v('history')):cleanMsg([plan.ctx??ctx,plan.prev??prev].filter(Boolean).join('\n'))
 let method=dialog?($('#methodPreview')?cleanMsg(v('methodPreview')):methodGuide()):methodGuide()
 let full=collectChat(mode,q,history,method)
 if(full.length>18000)return toast('内容超过 18000 字，请删减材料后再发送。')
 let sig=sessionSig(mode)
 let key=agent+'|'+modelID()
 let reuse=!dialog&&room.session&&room.sessionAgent===key
 let used='',body=full
 if(reuse){
  used=room.session
  body=room.sessionSig===sig?'考生本次消息：'+q:'资料或任务说明已更新：\n'+cleanMsg(ctx)+'\n考生本次消息：'+q
  if(body.length>18000){reuse=false;used='';body=full}
 }
 let draft=$('#facts').value
 let t=startReply(q,mode)
 t.original=draft;clearInput()
 room.draft=draft
 try{
  await save();if(t.cancel)throw Error('已停止。')
  let req=(b,ss)=>JSON.stringify({token:t.token,body:b,mode,agent,model:modelID(),extra:mode==='intake'&&host.pack?'yes':'no',session:ss||'',skill:typeof activeSkill==='function'?activeSkill():''})
  let res
  try{res=await call('agent',req(body,used))}
  catch(e){
   if(!used||t.cancel||e.message==='已停止。')throw e
   room.session='';room.sessionSig=''
   res=await call('agent',req(full,''))
   toast('会话已失效，已带入完整资料重新发送。')
  }
  if(t.cancel)throw Error('已停止')
  let r=res&&typeof res==='object'?res:{text:res,session:''}
  let raw=r.text||''
  if(r.session){room.session=r.session;room.sessionAgent=key;room.sessionSig=sig}else{room.session='';room.sessionSig=''}
  let p=mode==='intake'?decodeIntake(raw):null
  let needs=p&&(Object.keys(p.facts).length||p.material||p.dirs.length)
  if(p){p.cv=t.base;t.space.inSession=true;t.space.lastQuestion=p.reply;if(needs)t.space.pending=p}
  room.lines.push(['user',q],['bot',p?.reply||raw,t.label+(mode==='intake'?' · 定位访谈':'')])
  if(room.lines.length>120)room.lines.splice(0,room.lines.length-120)
  if(room.draft===draft)room.draft=''
  room.open=true
  endReply(t)
  if(room===bot()){
   if($('#facts').value===draft)$('#facts').value=''
   if(mode==='intake'&&!$('dialog').open)go('position')
   drawChat();historyOpen()
  }else toast(names[t.section]+'已有回复')
  await save()
 }catch(e){
  endReply(t)
  room.draft=room.draft||draft
  if(room===bot()){$('#facts').value=room.draft;historyOpen()}
  toast(t.cancel?'已停止，本次回答未写入资料。':e.message)
  await save()
 }
}
function revokeChat(){let room=bot();room.session='';room.sessionSig='';toast('下一次发送会重新带入完整材料。');save()}
