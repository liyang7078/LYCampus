let chk={data:null,cli:null,af:null};
function chkOpen(u){call('openUrl',u).catch(e=>toast(e.message))}
function chkLogin(id){try{loginAgent(id)}catch(e){toast(e.message)}}
function chkUse(k){chooseModel(k,'');chkPaint();toast('已设为当前智能体：'+(brands[k]||k))}
function chkImport(){closeD();readModules()}
function chkRow(ok,label,detail,extra){return '<div class="chkRow">'+T(ok?'通过':'需处理',ok?'green':'gold')+' <b>'+E(label)+'</b><span class="mini"> '+E(detail||'')+'</span>'+extra+'</div>'}
async function openCheckup(welcome){
 chk.data=null;chk.cli=null;chk.af=null;
 let lead=welcome?'<div class="guideCallout"><b>先花 2 分钟看一遍怎么用</b>，再顺手看本机环境是否就绪。两条线互不为前置：<b>求职线</b>做校招网申（资料 → 定位 → 筛岗 → 改稿）；<b>平台投递线</b>在招聘平台里自动打招呼 / 投递。随时可跳过。</div>':'';
 let acts=welcome?(B('开始新手引导 · 求职线',"closeD();onboardStart('job')",'cta')+B('看平台投递线指引',"closeD();onboardStart('portal')",'soft')+B('先自己逛逛','closeD()')):(B('重新检查','openCheckup()','soft')+B('关闭','closeD()'));
 modal(welcome?'欢迎使用 · 环境自检':'环境自检',lead+'<div id="chkBody"><p class="mini">正在检查本机环境…</p></div>',acts);
 let d=null,af=null;
 try{d=await call('envInfo')}catch(e){d={error:e.message}}
 if(!host.lab){
  if(!demo()){try{af=await call('autoFillCheck')}catch(e){af=null}}
  try{let r=await call('agentProbe');if(r&&r.agents){host.agents=r.agents;host.agentInfo=r.info}}catch(e){}
 }
 chk.data=d;chk.af=af;chkPaint();
}
function chkPaint(){let b=$('#chkBody');if(b)b.innerHTML=chkBody()}
async function chkInstall(id){
 if(chk.cli&&chk.cli.busy)return toast('已有一个安装任务在进行。');
 chk.cli={id,busy:true,code:null,log:''};chkPaint();
 try{await call('installAgent',id)}catch(e){chk.cli={id,busy:false,code:-3,log:e.message};chkPaint();return}
 let timer=setInterval(async()=>{
  let s;try{s=await call('installAgentStatus')}catch(e){return}
  if(!s)return;
  if(s.agents)host.agents=s.agents;
  chk.cli=s;chkPaint();
  if(!s.busy){
   clearInterval(timer);
   if(s.code===0){toast('安装完成。');try{let r=await call('agentProbe');if(r&&r.agents){host.agents=r.agents;host.agentInfo=r.info}chkPaint()}catch(e){}}
   else toast('安装未完成，请看自检里的输出。');
  }
 },1200);
}
function chkBody(){
 let d=chk.data;if(!d)return '<p class="mini">正在检查…</p>';
 if(d.error)return '<div class="warn">环境检查失败：'+E(d.error)+'</div>';
 let out='';
 out+=chkRow(!!d.writeable,'数据目录',(d.box||'')+(d.writeable?' · 可写':' · 不可写'),'');
 let rtOk=!!(d.runtime&&d.pyVer&&d.playwright);
 out+=chkRow(rtOk,'内置运行环境',d.runtime?('Python '+(d.pyVer||'?')+' · playwright '+(d.playwright||'未就绪')):'缺少 runtime\\python 文件夹，请重新运行安装包覆盖安装',rtOk?'':'<div class="line gap">'+B('重新运行安装包覆盖安装','closeD();toast(\'请重新运行 LYCampus-Setup.exe 覆盖安装，本机资料与登录态会保留。\')','tiny')+'</div>');
 out+=chkRow(!!d.webview,'WebView2 运行时','版本 '+(d.webview||'未检测到'),'');
 let netOk=(d.net||0)>=528040;
 out+=chkRow(netOk,'.NET Framework',d.net?('Release '+d.net+(netOk?'（4.8 或更高）':'（低于 4.8）')):'未读到版本',netOk?'':'<div class="line gap">'+B('打开 .NET 4.8 下载页',"chkOpen('https://dotnet.microsoft.com/download/dotnet-framework/net48')",'tiny')+'</div>');
 out+=chkRow(!!d.edge,'系统浏览器（网申用）',d.edge?'已找到 Edge 或 Chrome':'没有找到 Edge 或 Chrome，网申自动填写需要它',d.edge?'':'<div class="line gap">'+B('下载 Microsoft Edge',"chkOpen('https://www.microsoft.com/edge/download')",'tiny')+'</div>');
 out+=chkRow(!!d.npm,'Node.js / npm',d.npm?('Node '+(d.nodeVer||'?')+' · npm '+(d.npmVer||'?')):'未找到 npm；一键安装智能体 CLI 需要 Node.js LTS',d.npm?'':'<div class="line gap">'+B('打开 Node.js 下载页',"chkOpen('https://nodejs.org/')",'tiny')+'</div>');
 let ag='';
 for(let k of Object.keys(brands)){
  let x=agentInfoOf(k),st=agentState(k),act='';
  if(st==='missing'||st==='broken')act=d.npm?B('一键安装',"chkInstall('"+k+"')",'tiny'):'';
  else if(st==='noauth')act=B('打开登录窗口',"chkLogin('"+k+"')",'tiny');
  else if(st==='ready')act=(saved.agent===k?'':B('设为当前',"chkUse('"+k+"')",'tiny'));
  ag+='<div class="line gap">'+T(agentStateLabel(k),st==='ready'?'green':st==='noauth'?'gold':'muted')+' <b>'+E(x.name)+'</b> <span class="mini">'+E(st==='ready'?x.path:(st==='missing'?'未安装':'无法运行'))+'</span>'+act+'</div>';
 }
 if(chk.cli&&(chk.cli.busy||chk.cli.code!=null))ag+='<div class="'+(chk.cli.busy||chk.cli.code===0?'notice':'warn')+' gap">'+(chk.cli.busy?('正在安装 '+E(chk.cli.id)+'…（不要关闭工作台）'):(chk.cli.code===0?'安装完成。':'安装未完成（退出码 '+chk.cli.code+'）。'))+(chk.cli.log?'<pre class="afLog">'+E(String(chk.cli.log).slice(-1200))+'</pre>':'')+'</div>';
 ag+='<div class="line gap">'+B('接入向导（复制命令 / 登录）','closeD();agentWizard()','soft')+'</div>';
 let anyReady=Object.keys(brands).some(k=>agentState(k)==='ready');
 out+=chkRow(anyReady,'智能体（对话功能）',anyReady?'至少一个已接入':'都还没有接入，对话功能暂不可用',ag);
 let inst=skillList(),missing=SKILL_ALL.filter(k=>!hasSkill(k));
 out+=chkRow(missing.length===0,'LYSKILL 技能包',missing.length===0?'已全部安装（考生版共 '+SKILL_ALL.length+' 项）':('未安装 '+missing.length+' 项：'+missing.map(k=>typeof skillLabel==='function'?skillLabel(k):k).join('、')),missing.length===0?'':'<div class="line gap">'+(demo()?'<small class="mini">当前是示例空间，先在顶部切到个人空间再导入。</small>':B('导入考生版 ZIP','chkImport()','tiny')+B('复制作者微信','copyAuthor()','tiny')+B('查看领取说明',"packTip('any')",'tiny'))+'</div>');
 let mine=saved[saved.mode]||{},pv=Object.values(mine.profile||{}).filter(x=>typeof x==='string'&&x.trim()).length;
 out+=chkRow(pv>0,'求职画像 / 我的资料',pv?('已填 '+pv+' 项画像字段'):'还没填，画像与简历匹配会用到','<div class="line gap">'+B('去「我的资料」',"closeD();go('me')",'tiny')+'</div>');
 let af=chk.af;
 if(af&&!af.error){let ok=!!(af.hasProfile&&af.profile>0);out+=chkRow(ok,'网申档案',ok?('本机档案 '+af.profile+' 项'):('档案未建；首次自动填写会用「我的资料」'+(af.workProfile||0)+' 项建立'),'');}
 out+=chkRow(true,'招聘平台登录','登录态保存在本机；首次使用到投递首页登录一次','<div class="line gap">'+B('去投递首页',"closeD();go('delivery')",'tiny')+'</div>');
 return out;
}
