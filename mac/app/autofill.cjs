'use strict'
// Windows AutoFill.cs 的 Node 移植：本机档案、Python 探测、网申自动填写任务
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http'),{spawn}=require('node:child_process')
const home=()=>os.homedir()
const PROFILE_KEYS=['姓名','手机号','电子邮箱','邮箱','身份证号','最高学历','学历','毕业院校','专业','毕业时间','求职意向','意向城市','性别','出生日期','政治面貌','民族','紧急联系人','身高','体重','现居住地','籍贯','实习','到岗']
function createAutoFill({root,skills,openPath}){
 const work=path.join(root,'求职材料'),profileFile=path.join(work,'本机档案.json'),stateFile=path.join(root,'工作台.json')
 let busy=false,installing=false,log='',stage='',code='',shot='',report='',job='',kind='',adoptSrc=''
 const say=s=>{log+=s+'\n';if(log.length>50000)log=log.slice(-50000)}
 const setStage=s=>{stage=s}
 const status=()=>({busy,installing,kind,stage,code,log,job,shot,report})
 const readJSON=p=>{try{return JSON.parse(fs.readFileSync(p,'utf8'))}catch{return null}}
 function profileReadable(p){
  try{if(!fs.existsSync(p))return null;const s=fs.statSync(p);if(s.size<=2||s.size>800000)return null
   const d=readJSON(p);if(!d||typeof d!=='object'||!Object.keys(d).length)return null
   let hit=0
   for(const [k,v] of Object.entries(d)){if(v===null||v===undefined)continue;const str=String(v);if(!str.trim())continue;if(PROFILE_KEYS.some(x=>k.includes(x)))hit++}
   return hit>=2?d:null
  }catch{return null}
 }
 function findProfile(){
  const roots=[];const add=d=>{if(!d)return;try{if(!fs.existsSync(d)||!fs.statSync(d).isDirectory())return;if(!roots.some(x=>x.toLowerCase()===d.toLowerCase()))roots.push(d)}catch{}}
  add(work);add(root);add(skills.skillWork);add(skills.skillRoot);add(path.join(home(),'Desktop'));add(path.join(home(),'Documents'));add(path.join(home(),'Downloads'))
  const skip=new Set(['WebView','平台浏览器','临时文件','临时任务','官网隔离环境','程序','开发','备份','旧版本','交付记录','测试区','_test','runtime','engine','node_modules','AppData','.git','.workbuddy'])
  let best='',bestT=0
  for(const r of roots){
   const stack=[[r,0]]
   while(stack.length){
    const [cur,depth]=stack.pop()
    let files=[];try{files=fs.readdirSync(cur)}catch{}
    for(const n of files){
     const f=path.join(cur,n);let st;try{st=fs.statSync(f)}catch{continue}
     if(st.isFile()){
      if(f===profileFile||!/\.json$/i.test(n)||/\.bak$/i.test(n))continue
      if(!n.includes('档案')&&!n.toLowerCase().includes('candidate-profile'))continue
      if(!profileReadable(f))continue
      if(st.mtimeMs>bestT){bestT=st.mtimeMs;best=f}
     }else if(st.isDirectory()&&depth<3){if(n.startsWith('.')||skip.has(n))continue;stack.push([f,depth+1])}
    }
   }
  }
  return best
 }
 function mergeProfile(){
  let filled=0,created=false;fs.mkdirSync(work,{recursive:true})
  let prof=fs.existsSync(profileFile)?readJSON(profileFile):null
  let changed=prof===null
  if(fs.existsSync(profileFile)&&(!prof||typeof prof!=='object')){try{fs.copyFileSync(profileFile,profileFile+'.损坏-'+stamp()+'.bak')}catch{};prof=null}
  if(!prof){
   prof={};created=true;changed=true
   const tpl=path.join(skills.skillRoot,'resume-autofill-agent','assets','candidate-profile-template.json')
   const t=fs.existsSync(tpl)?readJSON(tpl):null;if(t&&typeof t==='object')prof=t
  }
  const map=[['姓名','姓名'],['手机号','手机号'],['邮箱','电子邮箱'],['毕业院校','毕业院校'],['专业','专业'],['学历','最高学历'],['毕业时间','毕业时间'],['意向城市','意向城市']]
  const st=readJSON(stateFile)
  if(st&&st.mine&&st.mine.profile&&typeof st.mine.profile==='object'){
   for(const [k,to] of map){const v=st.mine.profile[k];if(v===undefined||v===null)continue;const s=String(v).trim();if(!s)continue;const old=prof[to]==null?'':String(prof[to]).trim();if(old!==s){prof[to]=s;changed=true}}
  }
  for(const v of Object.values(prof))if(v!==null&&v!==undefined&&String(v).trim())filled++
  if(changed){try{fs.writeFileSync(profileFile,JSON.stringify(prof))}catch{say('档案写入失败：'+profileFile)}}
  return {prof,filled,created}
 }
 function profileLoad(){
  fs.mkdirSync(work,{recursive:true})
  let ok=false,prof=fs.existsSync(profileFile)?readJSON(profileFile):null
  if(prof&&typeof prof==='object')ok=true
  if(!ok){const found=findProfile();if(found){const j=readJSON(found);if(j&&typeof j==='object'){try{fs.writeFileSync(profileFile,JSON.stringify(j))}catch{};ok=true;adoptSrc='自动找到：'+found}}}
  if(ok&&prof&&typeof prof==='object')return JSON.stringify(prof)
  const m=mergeProfile();return JSON.stringify(m.prof)
 }
 function profileInfo(){
  fs.mkdirSync(work,{recursive:true})
  let exists=fs.existsSync(profileFile)
  if(!exists){const found=findProfile();if(found){const j=readJSON(found);if(j&&typeof j==='object'){try{fs.writeFileSync(profileFile,JSON.stringify(j))}catch{};exists=true;adoptSrc='自动找到：'+found}}}
  let count=0;try{if(exists){const d=readJSON(profileFile);if(d)for(const v of Object.values(d))if(v!==null&&v!==undefined&&String(v).trim())count++}}catch{}
  return {path:profileFile,dir:work,source:exists?(adoptSrc||'默认位置（求职材料/本机档案.json）'):'未找到，将由「我的资料」或已导入简历自动建立',found:exists,count,work}
 }
 function profileSave(body){
  let d;try{d=JSON.parse(body||'')}catch{throw Error('档案内容不是有效对象。')}
  if(!d||typeof d!=='object'||Array.isArray(d))throw Error('档案内容不是有效对象。')
  fs.mkdirSync(work,{recursive:true})
  if(fs.existsSync(profileFile)){try{fs.copyFileSync(profileFile,profileFile+'.bak-'+stamp())}catch{}}
  fs.writeFileSync(profileFile,JSON.stringify(d));return true
 }
 function goalFiles(){
  const dir=path.join(root,'定位成果');let profile='',cards=''
  try{const p=path.join(dir,'我的画像.md');if(fs.existsSync(p))profile=fs.readFileSync(p,'utf8')}catch{}
  try{const p=path.join(dir,'岗位方向卡.json');if(fs.existsSync(p))cards=fs.readFileSync(p,'utf8')}catch{}
  return {profile,cards,dir}
 }
 function stamp(d=new Date()){const p=n=>String(n).padStart(2,'0');return d.getFullYear()+String(d.getMonth()+1).padStart(2,'0')+p(d.getDate())+'-'+p(d.getHours())+p(d.getMinutes())+p(d.getSeconds())}
 function pythons(){
  const list=[];const add=p=>{if(!p)return;try{if(fs.existsSync(p)&&fs.statSync(p).isFile()&&!list.includes(p))list.push(p)}catch{}}
  add(process.env.LY_PYTHON)
  for(const p of ['/Library/Frameworks/Python.framework/Versions/3.13/bin/python3.13','/opt/homebrew/bin/python3.13','/opt/homebrew/bin/python3','/usr/local/bin/python3.13','/usr/local/bin/python3','/usr/bin/python3'])add(p)
  try{const base=path.join(home(),'.workbuddy','binaries','python','versions');for(const v of fs.readdirSync(base).sort().reverse())add(path.join(base,v,'bin','python3'))}catch{}
  for(const d of (process.env.PATH||'').split(':'))for(const n of ['python3.13','python3','python'])add(path.join(d.trim(),n))
  return list
 }
 function exec(exe,args,cwd,ms,stream,onSay){
  return new Promise(resolve=>{
   try{fs.mkdirSync(cwd,{recursive:true})}catch{}
   let out='',done=false,child
   try{child=spawn(exe,args,{cwd,env:{...process.env,PYTHONIOENCODING:'utf-8',PYTHONUTF8:'1'},stdio:['ignore','pipe','pipe']})}catch(e){return resolve({code:-2,out:e.message})}
   const add=d=>{const s=d.toString('utf8');out+=s;if(out.length>2000000)out=out.slice(-2000000);if(stream){for(const ln of s.replace(/\r/g,'').split('\n'))if(ln)onSay?.(ln)}}
   child.stdout.on('data',add);child.stderr.on('data',add)
   const timer=setTimeout(()=>{if(!done){try{child.kill('SIGKILL')}catch{};say('命令超时（'+Math.round(ms/1000)+' 秒），已结束。')}},ms)
   child.on('error',e=>{if(!done){done=true;clearTimeout(timer);resolve({code:-2,out:e.message})}})
   child.on('close',c=>{if(!done){done=true;clearTimeout(timer);resolve({code:c??-2,out})}})
  })
 }
 async function hasPlaywright(py){if(!py)return false;const r=await exec(py,['-c','import playwright'],work,25000,false,say);return r.code===0}
 async function pick(needPw){
  const list=pythons();if(!list.length)return ''
  if(!needPw)return list[0]
  for(const p of list)if(await hasPlaywright(p))return p
  return ''
 }
 function hasBrowser(){
  return ['/Applications/Google Chrome.app','/Applications/Microsoft Edge.app'].some(p=>fs.existsSync(p))
 }
 const skillDir=()=>path.join(skills.skillRoot,'LYSKILL-apply')
 const applyRun=()=>path.join(skillDir(),'scripts','apply_run.py')
 const manualScript=()=>path.join(skillDir(),'scripts','manual_sheet.py')
 const sheetScript=()=>path.join(skillDir(),'scripts','build_manual_sheet_html.py')
 const sheetHtml=()=>path.join(work,'网申待填清单.html')
 async function check(){
  const py=await pick(false),pw=py?await hasPlaywright(py):false
  const skill=fs.existsSync(applyRun()),sheet=fs.existsSync(manualScript())&&fs.existsSync(sheetScript())
  let profile=0;if(fs.existsSync(profileFile)){const d=readJSON(profileFile);if(d)for(const v of Object.values(d))if(v!==null&&v!==undefined&&String(v).trim())profile++}
  let wb=0;const st=readJSON(stateFile);if(st&&st.mine&&st.mine.profile)for(const v of Object.values(st.mine.profile))if(v!==null&&v!==undefined&&String(v).trim())wb++
  return {python:py,playwright:pw,builtin:false,skill,sheet,edge:hasBrowser(),profile,hasProfile:fs.existsSync(profileFile),workProfile:wb,busy,installing,kind,stage,code,log,job,shot,report,workdir:work}
 }
 function findJob(id){
  const st=readJSON(stateFile);if(!st)throw Error('还没有保存工作台资料。')
  if(st.mode!=='mine')throw Error('当前为示例模式，自动填写只在个人空间可用。')
  const mine=st.mine;if(!mine||typeof mine!=='object')throw Error('工作台资料读取失败。')
  for(const j of (Array.isArray(mine.board)?mine.board:[])){
   if(!j||String(j.id)!==String(id))continue
   const company=String(j.company||''),role=String(j.role||'')
   let url=String(j.url||'');if(j.applyUrl&&String(j.applyUrl).trim())url=String(j.applyUrl)
   return {company,role,url,cv:String(j.cv||''),mode:st.mode}
  }
  throw Error('在工作台里没找到这个岗位。')
 }
 function cdpOpen(url){
  try{
   const req=http.request({host:'127.0.0.1',port:9333,path:'/json/new?'+encodeURIComponent(url),method:'PUT',timeout:4000},res=>{res.resume()})
   req.on('error',ex=>say('未能在登录浏览器里自动打开岗位页（'+ex.message+'）。请把岗位链接粘贴到浏览器地址栏。'))
   req.on('timeout',()=>{req.destroy();say('未能在登录浏览器里自动打开岗位页（超时）。请把岗位链接粘贴到浏览器地址栏。')})
   req.end()
  }catch(ex){say('未能在登录浏览器里自动打开岗位页（'+ex.message+'）。请把岗位链接粘贴到浏览器地址栏。')}
 }
 function brief(v){
  if(v===null||v===undefined)return ''
  if(typeof v==='string')return v.trim()
  if(typeof v==='boolean')return v?'是':'否'
  if(Array.isArray(v)){const list=v.map(brief).filter(x=>x);return '共 '+list.length+' 项'+(list.length&&list.length<=6?'：'+list.slice(0,6).join('；'):'')}
  if(typeof v==='object')return '共 '+Object.keys(v).length+' 项'
  return String(v).trim()
 }
 function reportSummary(p){
  if(!p||!fs.existsSync(p))return ''
  try{
   const d=readJSON(p);if(!d)return ''
   const keys=['页面标题','url','技术栈','控件总数','可自动填','映射命中（计划写入）','实际写入','回读','待手填或核对','需你核对','需人工接手','已跳过（不覆盖/断点）','清单兜底','人工门','页面语境拦截','超时降级','附件结果','断点状态']
   const lines=[]
   for(const k of keys){if(!(k in d))continue;const s=brief(d[k]);if(!s)continue;lines.push(k+'：'+(s.length>400?s.slice(0,400)+'…':s))}
   return lines.join('\n').trim()
  }catch(e){return '（报告读取失败：'+e.message+'）'}
 }
 function start(kindArg,jobId){
  if(busy||installing)throw Error('已有任务在运行，请等它结束。')
  log='';stage='';code='';shot='';report='';job=jobId||'';kind=kindArg
  if(kindArg==='install')installing=true;else busy=true
  ;(async()=>{
   try{await workflow(kindArg,jobId||'')}
   catch(e){say('出错：'+e.message);setStage(e.message);code='error'}
   finally{busy=false;installing=false}
  })()
  return kindArg
 }
 async function workflow(kindArg,jobId){
  fs.mkdirSync(work,{recursive:true})
  if(kindArg==='install'){
   const py=await pick(false);if(!py)throw Error('未找到 Python 解释器，无法安装填表依赖。')
   setStage('正在安装填表依赖：pip install playwright（只装库，不下载浏览器内核）…')
   const r=await exec(py,['-m','pip','install','playwright'],work,600000,true,say)
   code=String(r.code)
   setStage(r.code===0?'填表依赖安装完成，可以点「自动填写」了。':'依赖安装未完成（退出码 '+r.code+'），请看下方输出。')
   return
  }
  if(!fs.existsSync(applyRun()))throw Error('还没有安装 LYSKILL-apply 技能。请先到「连接与设置 → 导入考生版 ZIP」。')
  const py2=await pick(false);if(!py2)throw Error('未找到 Python 解释器。')
  if(kindArg==='prepare'){
   setStage('正在打开专属登录浏览器…')
   const r=await exec(py2,[applyRun(),'--prepare-only','--recover'],work,180000,true,say)
   code=String(r.code)
   if(r.code===0){try{const j=findJob(jobId);if(j.url)cdpOpen(j.url)}catch{}}
   setStage(r.code===0?'登录浏览器已打开，并已尝试打开本岗位官网（若窗口空白，请把岗位链接粘到地址栏）。登录并核对岗位页后，回工作台点「自动填写」。':'打开登录浏览器失败（退出码 '+r.code+'），请看下方输出。')
   return
  }
  const j=findJob(jobId)
  if(kindArg==='run'){
   if(!/^http/i.test(j.url))throw Error('这个岗位还没有官网链接，请先在岗位详情里补全。')
   const py=await pick(true);if(!py)throw Error('还没有安装填表依赖（playwright）。请先点「安装填表依赖」。')
   const m=mergeProfile();if(m.created)say('已用「我的资料」建立本机档案，共 '+m.filled+' 项有值。要填更多字段，请打开档案文件补全。')
   const st=stamp(),rep=path.join(work,'填表报告_'+st+'.json'),shotName='已填_'+st+'.png'
   const args=[applyRun(),'--url',j.url,'--profile',profileFile,'--workdir',work,'--company',j.company,'--job',j.role,'--student','--out',rep,'--screenshot',shotName,'--recover']
   setStage('正在接管登录浏览器并按档案填表（最多 10 分钟）…')
   const r=await exec(py,args,work,600000,true,say)
   code=String(r.code);shot='';report=''
   for(const p of [path.join(work,'_截图',shotName),path.join(work,shotName)])if(fs.existsSync(p)){shot=p;break}
   const summary=reportSummary(rep);if(summary){say('—— 报告摘要 ——');say(summary);report=summary}
   setStage(r.code===0?'已填完并停在提交前。请到登录浏览器窗口核对，提交由本人完成。':'未完成（退出码 '+r.code+'）。看下方输出。')
   return
  }
  if(kindArg==='sheet'){
   if(!fs.existsSync(manualScript())||!fs.existsSync(sheetScript()))throw Error('还没有安装 LYSKILL-apply 技能。请先导入考生版 ZIP。')
   mergeProfile()
   setStage('正在生成《网申待填清单》…')
   const a1=['--profile',profileFile,'--company',j.company,'--job',j.role,'--workdir',work]
   if(j.url)a1.push('--url',j.url)
   const r=await exec(py2,[manualScript(),...a1],work,180000,true,say)
   let md=null;try{md=fs.readdirSync(work).filter(n=>/^网申填写清单.*\.md$/.test(n)).map(n=>path.join(work,n)).sort((a,b)=>fs.statSync(b).mtimeMs-fs.statSync(a).mtimeMs)[0]||null}catch{}
   if(r.code!==0||!md){code=String(r.code);setStage('清单生成失败（退出码 '+r.code+'），请看下方输出。');return}
   const html=sheetHtml()
   const r2=await exec(py2,[sheetScript(),'--md',md,'--out',html,'--profile',profileFile,'--force'],work,120000,true,say)
   code=String(r2.code)
   if(r2.code===0&&fs.existsSync(html)){try{if(openPath)await openPath(html)}catch{};setStage('《网申填写清单》已生成并打开：按分类折叠、可搜索，每项都能单独「复制」；填完回这里点「本人已提交」。')}
   else setStage('清单已生成（'+path.basename(md)+'），交互页生成失败（退出码 '+r2.code+'）。')
   return
  }
  throw Error('未识别任务')
 }
 function open(arg){
  const p=arg==='shot'?shot:arg==='sheet'?sheetHtml():arg==='profile'?profileFile:''
  if(!p||!fs.existsSync(p))throw Error('还没有可打开的文件。')
  return openPath?openPath(p):true
 }
 function stateChanged(){/* state file written by main saveState; nothing cached here */}
 return {profileLoad,profileSave,profileInfo,mergeProfile,goalFiles,check,start,status,open,stateChanged,findJob}
}
module.exports={createAutoFill}
