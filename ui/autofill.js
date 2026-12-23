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
function renderAf(){let b=$('afBox');if(b&&page==='queue')b.innerHTML=afBoxInner()}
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
}
async function afStart(kind){
 if(kind!=='install'&&needPack('lyskill-apply'))return
 let j=afQueueJob();if(!j)return toast('先在左侧选一个岗位。');
 if(kind==='run'&&!j.url)return toast('先到岗位详情补全官网链接。');
 if(kind==='run'&&!demo()&&!host.lab&&safe(j.url)&&typeof openWeb==='function'){
  afStatus={busy:true,kind,job:j.id,stage:'正在工作台内置网页打开官网并准备填表…',log:''};renderAf();
  try{let ok=await openWeb(j.url);if(!ok)throw Error('工作台内置网页没有打开，请检查链接。')}catch(e){afStatus=null;renderAf();return toast(e.message)}
  await new Promise(r=>setTimeout(r,1200));
 }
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
  if(i.python)acts+=L('生成待填清单（降级）',"afStart('sheet')");
  acts+=L('打开本机档案',"call('autoFillOpen','profile').catch(e=>toast(e.message))");
 }
 let out='<div class="divider"></div><div class="line">'+badges.join('')+'</div>'+
  '<p class="mini">顺序：① 先在内置网页登录企业官网 → ② 回来点自动填写。LYSKILL-apply 引擎接管页面、按档案填表、回读校验，停在提交前，提交由本人点。档案真值直接交给引擎，不经过对话模型。</p>';
 if(!i.skill)out+='<p class="mini">步骤：连接与设置 → LYSKILL 模块 → 导入考生版 ZIP。</p>';
 else if(!i.python)out+='<p class="mini">没有找到 Python 解释器，引擎无法运行。请先装 Python 3（或改用智能体对话让它执行 LYSKILL-apply）。</p>';
 else if(!i.playwright)out+='<p class="mini">'+(i.builtin?'内置运行环境缺少 playwright，请把 程序\\runtime 文件夹完整复制过来（或重新解压发布包）。':'「安装填表依赖」只给 Python 装 playwright 库，不下载浏览器内核（用本机 Edge/Chrome）。')+'</p>';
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
