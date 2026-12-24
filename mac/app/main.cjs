'use strict'
const {app,BrowserWindow,Menu,session,dialog,shell,ipcMain}=require('electron')
const path=require('node:path'),fs=require('node:fs/promises'),fsSync=require('node:fs'),os=require('node:os'),crypto=require('node:crypto')
const {Skills}=require('./skills.cjs'),{createAgents}=require('./agents.cjs'),{createAutoFill}=require('./autofill.cjs')
// 数据目录统一到 macOS 的 Application Support/LYCareer；隔离测试脚本可设 LY_MAC_KEEP_USERDATA 保留临时目录
if(!process.env.LY_MAC_KEEP_USERDATA)app.setPath('userData',path.join(app.getPath('appData'),'LYCareer'))
const engine=require('./engine.cjs').bridge(path.join(app.getPath('userData'),'LocalEngine'))
const portalLib=require('./portal.cjs')
const root=path.join(app.getPath('userData'),'本机数据')
const folders={'':root,download:path.join(root,'岗位下载'),directions:path.join(root,'定位成果'),reports:path.join(root,'面试复盘'),cv:path.join(root,'我的简历')}
const safePrefs={nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true}
// 反自动化指纹（与 Windows 0.4.30 同口径）：文档起始层关闭 AutomationControlled；不破解验证码/风控
app.commandLine.appendSwitch('disable-blink-features','AutomationControlled')
const ui=path.join(__dirname,'ui','index.html')
const skills=new Skills(root),agents=createAgents()
const adapterPath=path.join(root,'adapter.path')
function readPack(file){
 if(!file||!fsSync.existsSync(file))throw Error('请重新连接本机适配包。')
 if(fsSync.statSync(file).size>60000)throw Error('请重新连接本机适配包。')
 let m;try{m=JSON.parse(fsSync.readFileSync(file,'utf8'))}catch{throw Error('请选择 LY 工作台适配包，不直接加载旧版 Skill。')}
 if(!m||typeof m!=='object'||m.format!=='ly.local.1')throw Error('请选择 LY 工作台适配包，不直接加载旧版 Skill。')
 for(const k of ['name','position','revise'])if(typeof m[k]!=='string'||!m[k].trim()||m[k].length>(k==='name'?60:12000))throw Error('适配包缺少有效的名称、定位或改稿模块。')
 return m
}
const packStore={
 path:()=>{try{return fsSync.readFileSync(adapterPath,'utf8').trim()}catch{return ''}},
 read:()=>readPack(packStore.path()),
 name:()=>{try{return readPack(packStore.path()).name}catch{return ''}},
 terms:()=>{try{return readPack(packStore.path()).terms??null}catch{return null}},
 async pick(w){const r=await dialog.showOpenDialog(w,{properties:['openFile'],title:'选择你有权使用的适配包',filters:[{name:'LY 本地指令包',extensions:['json']}]});if(r.canceled||!r.filePaths[0])return packStore.name();const name=readPack(r.filePaths[0]).name;await fs.mkdir(root,{recursive:true});await fs.writeFile(adapterPath,r.filePaths[0]);return name},
 eject:async()=>{try{await fs.unlink(adapterPath)}catch{};return true}
}
const af=createAutoFill({root,skills,openPath:p=>shell.openPath(p)})
const allowed=new Map(),exported=new Map()
let primary,lab,peek,siteWin
if(!app.requestSingleInstanceLock())app.quit()
app.on('second-instance',()=>{if(primary){primary.show();primary.focus()}})
function secure(opts){
 const w=new BrowserWindow(opts)
 w.webContents.on('will-navigate',ev=>ev.preventDefault())
 w.webContents.setWindowOpenHandler(()=>({action:'deny'}))
 return w
}
function openWindow(test=false){
 const w=secure({width:1390,height:900,minWidth:1050,minHeight:680,show:false,title:test?'LY · 隔离测试':'LY 求职工作台 · macOS',
 webPreferences:{...safePrefs,partition:test?'isolated-'+crypto.randomUUID():'persist:aligned03',preload:path.join(__dirname,'preload.cjs')}})
 allowed.set(w.webContents.id,{w,test,portal:test?null:portalLib.attach(w)})
 const id=w.webContents.id
 w.once('ready-to-show',()=>w.show())
 w.on('closed',()=>{allowed.delete(id);if(test)lab=null;else{primary=null;if(peek&&!peek.isDestroyed())peek.close()}})
 w.loadFile(ui,{hash:test?'lab':''})
 return w
}
function openSite(url){
 const ok=u=>!!portalLib.siteAddress(u)
 if(!ok(url))throw Error('请检查 HTTPS 地址')
 if(siteWin&&!siteWin.isDestroyed())siteWin.close()
 const win=new BrowserWindow({width:1260,height:960,minWidth:720,minHeight:560,title:'LY · 招聘官网',webPreferences:{...safePrefs,partition:'site-'+crypto.randomUUID()}})
 siteWin=win
 win.webContents.on('will-navigate',(ev,u)=>{if(!ok(u))ev.preventDefault()})
 win.webContents.setWindowOpenHandler(({url:u})=>{if(ok(u))setImmediate(()=>{if(!win.isDestroyed())win.loadURL(u).catch(()=>{})});return {action:'deny'}})
 win.on('closed',()=>{if(siteWin===win)siteWin=null})
 win.loadURL(url).catch(()=>{})
 return true
}
async function folder(k){
 if(!Object.hasOwn(folders,k))throw Error('目录不存在')
 const dir=folders[k];await fs.mkdir(dir,{recursive:true,mode:0o700});return dir
}
async function candidate(stamp){
 const dir=await folder('download'),files=[]
 for(const item of await fs.readdir(dir,{withFileTypes:true})){
  if(!item.isFile()||/^(\.|~)/.test(item.name)||!/\.(xlsx|csv)$/i.test(item.name))continue
  const file=path.join(dir,item.name),s=await fs.lstat(file)
  if(s.isFile()&&s.size>0&&s.size<80000000&&Date.now()-s.mtimeMs>3000)files.push({name:item.name,time:s.mtimeMs,stamp:[item.name,s.size,s.mtimeMs].join('|')})
 }
 const latest=files.sort((a,b)=>b.time-a.time)[0]
 if(!stamp||!latest)return latest||null
 if(latest.stamp!==stamp)return null
 const file=path.join(dir,latest.name),bytes=await fs.readFile(file),s=await fs.lstat(file)
 if(!s.isFile()||s.mtimeMs!==latest.time||s.size!==bytes.length)return null
 return {name:latest.name,bytes}
}
async function save(w,name,bytes){
 name=path.basename(name).replace(/[\x00-\x1f\\/:?%*"<>|]/g,'_')
 const ext=path.extname(name).slice(1).toLowerCase()
 if(!['docx','txt','csv','json','md','pdf','jpeg','jpg','png','zip'].includes(ext)||name.length>196||!ArrayBuffer.isView(bytes)||bytes.length>100e6)throw Error('不支持该导出文件')
 const {filePath,canceled}=await dialog.showSaveDialog(w,{defaultPath:path.join(await folder(ext==='md'?'reports':'cv'),name),filters:[{name:ext.toUpperCase(),extensions:[ext]}]})
 if(!filePath||canceled)throw Error('已取消保存')
 if(path.extname(filePath).toLowerCase()!=='.'+ext)throw Error('文件扩展名不匹配')
 await fs.writeFile(filePath,bytes,{mode:0o600})
 exported.set(filePath,filePath)
 return filePath
}
async function handle(ev,op,arg){
 if(ev.senderFrame!==ev.sender.mainFrame||!allowed.has(ev.sender.id))throw Error('窗口不可用')
 const {w,test,portal}=allowed.get(ev.sender.id)
 if(test)throw Error('隔离测试区不调用本机服务。')
 switch(op){
 case 'info':case 'install':{
  if(op==='install'){
   const r=await dialog.showOpenDialog(w,{properties:['openDirectory'],title:'选择已授权的 0.4.30 独立规则目录'})
   if(!r.canceled)await engine.install(r.filePaths[0])
  }
  const s=await engine.status()
  let catalog=[];try{const cache=JSON.parse(fsSync.readFileSync(path.join(os.homedir(),'.codex','models_cache.json'),'utf8'));if(cache&&Array.isArray(cache.models))catalog=cache.models.filter(m=>m&&m.visibility==='list'&&/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,70}$/.test(String(m.slug||''))).map(m=>m.slug)}catch{}
  return {autoUpdate:process.platform==='darwin'&&app.isPackaged,linked:s.rules&&s.python,folder:root,incoming:await folder('download'),skills:skills.list(),skillInfo:skills.info(),skillDir:skills.skillRoot,skillWork:skills.skillWork,modules:skills.modules(),catalog,agents:agents.detect(),agentInfo:await agents.agentInfo(false),pack:packStore.name(),terms:packStore.terms()}
 }
 case 'updateCheck':return require('./updates.cjs').check()
 case 'envInfo':{
  let writeable=false
  try{await fs.access(await folder(''),2);writeable=true}catch{}
  const s=await engine.status()
  return {writeable,box:root,linked:s.rules&&s.python,python:s.python,webview:process.versions.chrome,embedded:!!portal}
 }
 case 'platform':return portal.command(arg)
 case 'platformRect':return portal.resize(arg)
 case 'rank':return JSON.stringify(await engine.run(arg))
 case 'directions':{
  if(!Array.isArray(arg)||arg.length!==4||arg.some(x=>typeof x!=='string'||x.length>4e6))throw Error('定位成果格式异常')
  const dir=await folder('directions'),names=['我的画像.md','岗位方向卡.json','岗位方向卡.md','素材池.md']
  for(const [i,name] of names.entries()){
   const tmp=path.join(dir,crypto.randomUUID()+'.tmp')
   await fs.writeFile(tmp,arg[i],{flag:'wx',mode:0o600})
   await fs.rename(tmp,path.join(dir,name))
  }
  return true
 }
 case 'candidate':return candidate(arg)
 case 'go':{
  const u=new URL(arg)
  if(u.protocol!=='https:'||u.username||u.password||u.href.length>8192)throw Error('请检查 HTTPS 地址')
  await shell.openExternal(u.href);return true
 }
 case 'browser':return openSite(arg)
 case 'closeSite':if(siteWin&&!siteWin.isDestroyed())siteWin.close();return true
 case 'currentPage':return siteWin&&!siteWin.isDestroyed()?siteWin.webContents.getURL():''
 case 'launchLab':if(lab)lab.focus();else lab=openWindow(true);return true
 case 'dir':{let result=await shell.openPath(await folder(arg||''));if(result)throw Error('打开文件夹失败');return true}
 case 'revealCV':if(!exported.has(arg))throw Error('请在之前保存的文件夹内查找该版本。');shell.showItemInFolder(exported.get(arg));return true
 case 'pdf':return save(w,arg+'.pdf',await w.webContents.printToPDF({pageSize:'A4',printBackground:true,preferCSSPageSize:true}))
 case 'export':return save(w,arg.name,arg.bytes)
 case 'sheet':case 'refreshSheet':{
  if(op==='refreshSheet'&&!peek)return false
  const [,html]=JSON.parse(arg)
  if(typeof html!=='string'||html.length>600000)throw Error('预览内容过长')
  if(!peek){
   peek=secure({width:730,height:865,show:false,title:'简历预览',webPreferences:{...safePrefs,javascript:false,partition:'preview'}})
   peek.on('closed',()=>{peek=null})
  }
  const preview=peek
  const csp='<meta http-equiv="Content-Security-Policy" content="default-src \'none\';style-src \'unsafe-inline\';base-uri \'none\';form-action \'none\'">'
  await preview.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent('<!doctype html>'+csp+html))
  if(!preview.isDestroyed()&&op==='sheet')preview.show()
  return true
 }
 case 'saveState':await fs.mkdir(root,{recursive:true});await fs.writeFile(path.join(root,'工作台.json'),String(arg));return true
 case 'pack':return packStore.pick(w)
 case 'eject':return packStore.eject()
 case 'terms':return packStore.terms()
 case 'agentProbe':return {agents:agents.detect(),info:await agents.agentInfo(true)}
 case 'agent':return agents.run(arg,{pack:packStore,skills,root,onProgress:msg=>{if(!ev.sender.isDestroyed())ev.sender.send('agent-progress',msg)}})
 case 'cancelAgent':return agents.cancelAgent(String(arg||''))
 case 'agentLogin':return agents.launchLogin(String(arg||'').trim())
 case 'installAgent':agents.startCliInstall(String(arg||'').trim());return true
 case 'installAgentStatus':return agents.cliInstallStatus()
 case 'autoFillCheck':return af.check()
 case 'autoFillStart':{const p=String(arg||'').split('|');return af.start(p[0].trim(),p.length>1?p[1].trim():'')}
 case 'autoFillStatus':return af.status()
 case 'autoFillOpen':{
  const p=String(arg||'')
  if(p==='profile'){const f=af.profileInfo().path;if(!f||!fsSync.existsSync(f))throw Error('还没有可打开的文件。');shell.showItemInFolder(f);return true}
  return af.open(p)
 }
 case 'profileGet':return af.profileLoad()
 case 'profilePut':return af.profileSave(String(arg||''))
 case 'profileInfo':return af.profileInfo()
 case 'goalFiles':return af.goalFiles()
 case 'readModulesAuto':return skills.auto(await folder('download'))
 case 'saveModules':return skills.saveModules(String(arg||''))
 case 'installSkills':{const b=Buffer.from(arg&&arg.bytes||[]);return skills.readModules(b,(arg&&arg.name)||'skills.zip')}
 case 'chunk':throw Error('Mac 版文件保存在本地数据库，不支持分段读取。')
 default:throw Error('此功能还未适配 Mac。')
 }
}
ipcMain.handle('local',async(...args)=>{try{return {value:await handle(...args)}}catch(e){return {error:e.message}}})
function menu(){
 const nav=(label,shortcut,key)=>({label,accelerator:shortcut,click:()=>{if(!primary){primary=openWindow();primary.webContents.once('did-finish-load',()=>primary?.webContents.send('nav',key))}else{primary.show();primary.webContents.send('nav',key)}}})
 const settings=nav('连接与设置…','CmdOrCtrl+,','settings')
 Menu.setApplicationMenu(Menu.buildFromTemplate([
 ...(process.platform==='darwin'?[{label:app.name,submenu:[{role:'about'},nav('安装本机筛岗规则…','CmdOrCtrl+Shift+R','install-rules'),settings,{type:'separator'},{role:'hide'},{role:'hideOthers'},{role:'quit'}]}]:[]),
 {label:'文件',submenu:[...(process.platform==='darwin'?[]:[nav('安装本机筛岗规则…','CmdOrCtrl+Shift+R','install-rules')]),{role:'close'}]},{label:'编辑',submenu:['undo','redo','cut','copy','paste','selectAll'].map(role=>({role}))},
 {label:'前往',submenu:[nav('简历定位','CmdOrCtrl+1','position'),nav('岗位筛选','CmdOrCtrl+2','jobs'),nav('简历制作','CmdOrCtrl+3','edit'),nav('投递看板','CmdOrCtrl+4','board'),nav('面试教练','CmdOrCtrl+7','interview'),...(process.platform==='darwin'?[]:[settings])]},
 {role:'viewMenu',submenu:['resetZoom','zoomIn','zoomOut','togglefullscreen'].map(role=>({role}))},{role:'windowMenu'}]))
}
app.on('session-created',s=>{s.setPermissionRequestHandler((wc,p,cb)=>cb(false));s.setPermissionCheckHandler(()=>false)})
app.whenReady().then(()=>{menu();primary=openWindow();app.on('activate',()=>{if(!primary)primary=openWindow();else primary.show()})})
app.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit()})
