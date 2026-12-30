let afInfo=null,afStatus=null;
function afAge(){return !afInfo||Date.now()-(afInfo._t||0)>20000}
function afQueueJob(){return typeof queueFocus!=='undefined'?job(queueFocus):null}
function afLogTail(s){s=String(s||'');return s.length>6000?s.slice(-6000):s}
async function afKick(force){
 if(demo()||host.lab)return
 if(!force&&!afAge()){renderAf();return}
 try{let r=await call('autoFillCheck');r._t=Date.now();afInfo=r}catch(e){afInfo={error:e.message,_t:Date.now()}}
 if(!afStatus||(!afStatus.busy&&!afStatus.installing))afStatus=afInfo;
 renderAf();
 if(afInfo.busy||afInfo.installing)setTimeout(afPoll,1200);
}
function renderAf(){let b=$('#afBox');if(b&&page==='queue')b.innerHTML=afBoxInner();let sb=$('#sheetBar');if(sb&&page==='queue')sb.outerHTML=sheetBar()}
async function afPoll(){
 let s;try{s=await call('autoFillStatus')}catch(e){return}
 afStatus=s;renderAf();
 if(s.busy||s.installing){setTimeout(afPoll,1300);return}
 if(s.kind==='run'&&s.job&&s.code!=null){
  let j=job(s.job),changed=false;
  if(j){
   let ok=String(s.code)==='0';
   j.af={at:new Date().toLocaleString('zh-CN'),code:s.code,stage:s.stage||'',report:s.report||'',shot:s.shot||''};
   if(ok&&j.status<3){
    if(j.status<2){
     j.events??=[];j.events.push({at:new Date().toISOString(),from:j.status,to:2,src:'自动填写'});
     j.status=2;changed=true;
    }
    if(!j.checked){j.checked=true;changed=true}
    j.receipt=s.stage||'自动填写完成，待本人核对后提交';
    j.af.synced=true;
   }
   save();
  }
  if(changed&&page==='queue')go();
 }
 if(s.kind==='install'){afInfo=null;afStatus=null;setTimeout(()=>{afKick(true);if(!s.busy&&s.stage)toast(s.stage)},300);return}
 if(s.stage)toast(s.stage);
 else if(s.kind==='run'&&s.code!=null&&String(s.code)!=='0')toast('自动填写未完成（退出码 '+s.code+'）：可在「连接与设置」配置大模型 API 直连辅助识别难站点，或点上方「打开网申填写清单」降级。');
}
async function afStart(kind){
 if(kind!=='install'&&needPack('lyskill-apply'))return
 let j=afQueueJob();if(!j)return toast('先在左侧选一个岗位。');
 if(kind==='prepare'||kind==='run')markApplyOpen(j.id,'网申队列');
 if(kind==='run'&&!j.url)return toast('先到岗位详情补全官网链接。');
 afStatus={busy:kind!=='install',installing:kind==='install',kind,job:j.id,stage:kind==='install'?'正在安装依赖…':'正在开始…',log:''};
 renderAf();
 try{await call('autoFillStart',kind+'|'+j.id)}catch(e){afStatus=null;return toast(e.message)}
 setTimeout(afPoll,700);
}
function afBoxInner(){
 if(demo()||host.lab)return '';
 let i=afInfo,s=afStatus||{},j=afQueueJob();
 if(!i)return '<p class="mini">正在检查网申引擎环境…</p>';
 if(i.error)return '<div class="warn">环境检查失败：'+E(i.error)+'</div>';
 let busy=!!(s.busy||i.busy),inst=!!(s.installing||i.installing),kind=s.kind||i.kind||'';
 let st=s.stage||i.stage||'',log=s.log||i.log||'';
 let badges=[];
 badges.push(i.skill?T('LYSKILL-apply 已安装','green'):T('未安装 LYSKILL-apply','gold'));
 badges.push(i.python?(i.playwright?T(i.builtin?'内置 Python 3.13 + playwright 就绪':'填表依赖就绪','green'):T(i.builtin?'内置运行环境不完整':'缺填表依赖 playwright','gold')):T('未找到 Python','gold'));
 badges.push(i.edge?T('浏览器已找到','green'):T('未找到 Edge 或 Chrome','gold'));
 badges.push(i.hasProfile?T('本机档案 '+i.profile+' 项','green'):T('档案未建 · 运行时用「我的资料」'+i.workProfile+' 项建立','muted'));
 let acts='';
 if(!i.skill)acts+=P('去导入考生版 ZIP',"packTip()");
 else if(busy||inst)acts+=T(inst?'安装中…':'运行中…','gold');
 else{
  acts+=P('① 打开登录浏览器（先登录官网）',"afStart('prepare')");
  acts+=(i.python&&i.playwright)?B('② 自动填写',"afStart('run')"):B('② 自动填写（缺依赖）',"afStart('run')");
  if(i.python&&!i.playwright&&!i.builtin)acts+=B('安装填表依赖',"afStart('install')");
 }
 let out='<div class="divider"></div><div class="line">'+badges.join('')+'</div>'+(afBatch&&afBatch.on?'<div class="notice gap">批量自动填写中：'+(Math.min(afBatch.i+1,afBatch.ids.length))+' / '+afBatch.ids.length+'（成功 '+afBatch.ok+'）'+B('停止批量','afBatchStop()','tiny')+'</div>':'')+
  '<p class="mini">顺序：① 打开登录浏览器（独立窗口，登录一次即可保留登录态）→ ② 回这里点自动填写。LYSKILL-apply 引擎接管这个浏览器、按档案填表、回读校验，停在提交前，提交由本人点。档案真值直接交给引擎，不经过对话模型。</p>'+
  '<p class="mini"><b>自动填写卡住、超时或想自己填：</b>用页面上方固定的「打开网申填写清单（手动逐项复制）」按钮生成清单（按分类折叠、可搜索），每项单独「复制」；填完回这里点「本人已提交」。</p>';
 if(!i.skill)out+='<p class="mini">步骤：连接与设置 → LYSKILL 模块 → 导入考生版 ZIP。</p>';
 else if(!i.python)out+='<p class="mini">没有找到 Python 解释器，引擎无法运行。请先装 Python 3。</p>';
 else if(!i.playwright)out+='<p class="mini">'+(i.builtin?'内置运行环境缺少 playwright，请重新运行 LYCampus-Setup.exe 覆盖安装（本机资料与登录态会保留）。':'「安装填表依赖」只给 Python 装 playwright 库，不下载浏览器内核（用本机 Edge/Chrome）。')+'</p>';
 if(!i.edge)out+='<p class="mini">没有找到 Edge 或 Chrome。网申填写用系统浏览器：先装 Microsoft Edge，再回这里点「打开登录浏览器」。<button type="button" class="tiny" onclick="chkOpen(\'https://www.microsoft.com/edge/download\')">下载 Edge</button></p>';
 out+='<div class="line gap">'+acts+'</div>';
 if(inst||busy||st)out+='<div class="notice gap">'+E(st||(inst?'安装中…':'运行中…'))+'</div>';
 if(log)out+='<details class="gap"'+(busy||inst?' open':'')+'><summary>运行输出</summary><pre class="afLog">'+E(afLogTail(log))+'</pre></details>';
 if(s.shot)out+='<div class="line gap">'+P('看填后截图',"call('autoFillOpen','shot').catch(e=>toast(e.message))")+'</div>';
 if(j&&j.af&&!(busy||inst)&&s.job===j.id){
  out+='<div class="well gap"><b>最近一次自动填写</b>　'+E(j.af.at)+'　'+(String(j.af.code)==='0'?T('已填待核','green'):T('未完成','gold'))+'<p>'+E(j.af.stage||'')+'</p>'+(j.af.report?'<pre class="afLog">'+E(j.af.report)+'</pre>':'')+'<div class="line gap">'+(j.af.shot?P('看填后截图',"call('autoFillOpen','shot').catch(e=>toast(e.message))"):'')+'</div></div>';
 }
 return out;
}

// ── 0.4.30 批量自动填写（网申队列）：对带网申链接的岗位串行自动填写，停在提交前，提交仍由本人点 ──
let afBatch=null
async function afBatchStart(){
 if(demo()||host.lab)return
 if(afBatch&&afBatch.on)return toast('批量自动填写正在进行中。')
 if(needPack('lyskill-apply'))return
 let ids=db.queue.map(job).filter(j=>j&&j.status<3&&!j.checked&&typeof afTargetUrl==='function'&&afTargetUrl(j)).map(j=>j.id)
 if(!ids.length)return toast('队列里没有带网申链接（或官网链接）的待处理岗位。请先到岗位详情补全「网申链接」。')
 if(!confirm('对队列里 '+ids.length+' 个带链接的岗位依次自动填写？每个岗位填完停在提交前，提交仍由你本人在浏览器里点。开始后请保持工作台开启，登录浏览器保持已登录状态。'))return
 afBatch={on:true,ids,i:0,ok:0,fail:0,stop:false,cur:''}
 afBatchLoop().catch(e=>{afBatch=null;toast('批量自动填写出错：'+((e&&e.message)||e))})
}
function afBatchStop(){if(afBatch){afBatch.stop=true;toast('已请求停止，当前岗位跑完后结束。')}}
function afSleep(ms){return new Promise(r=>setTimeout(r,ms))}
async function afBatchLoop(){
 let b=afBatch
 while(b&&b.i<b.ids.length&&!b.stop){
  let jid=b.ids[b.i],j=job(jid)
  if(!j||j.status>=3||j.checked||!afTargetUrl(j)){b.i++;continue}
  queueFocus=jid;b.cur=jid
  if(page==='queue')go()
  afStatus={busy:true,kind:'run',job:jid,stage:'批量自动填写 '+(b.i+1)+' / '+b.ids.length+'：'+j.company+' · '+j.role,log:''}
  renderAf()
  try{await call('autoFillStart','run|'+jid)}catch(e){b.fail++;b.i++;toast('自动填写未能启动：'+((e&&e.message)||e));continue}
  let res=null
  for(let t=0;t<480;t++){
   await afSleep(1500)
   let s=null;try{s=await call('autoFillStatus')}catch(e){continue}
   if(!s)continue
   afStatus=s;res=s
   if(page==='queue'&&(t%8===7))renderAf()
   if(!s.busy)break
   if(b.stop){/* 等当前岗位结束 */ }
  }
  let ok=res&&String(res.code)==='0'
  if(ok){
   b.ok++
   if(j.status<2){j.events??=[];j.events.push({at:new Date().toISOString(),from:j.status,to:2,src:'自动填写'});j.status=2}
   j.checked=true;j.receipt=res.stage||'自动填写完成，待本人核对后提交'
   j.af={at:new Date().toLocaleString('zh-CN'),code:res.code,stage:res.stage||'',report:res.report||'',shot:res.shot||''}
   await save()
  }else{
   b.fail++
   if(j){j.af={at:new Date().toLocaleString('zh-CN'),code:(res&&res.code)||'',stage:(res&&res.stage)||'未完成',report:(res&&res.report)||'',shot:(res&&res.shot)||''};await save()}
   let stopMsg='岗位「'+j.company+' · '+j.role+'」自动填写未完成，批量已暂停：'+((res&&res.stage)||'请看运行输出')
   b.stop=true
   afBatch=null;afStatus=null
   if(page==='queue')go()
   return toast(stopMsg)
  }
  b.i++
 }
 let msg='批量自动填写结束：成功 '+b.ok+' 个'+(b.fail?'，未完成 '+b.fail+' 个':'')+'。每个岗位请到浏览器核对后由本人点提交，再回工作台点「本人已提交」。'
 afBatch=null;afStatus=null
 if(page==='queue')go()
 toast(msg)
}
