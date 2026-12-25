'use strict'
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto')
const {WebContentsView,session}=require('electron')
const script=fs.readFileSync(path.join(__dirname,'platform-page.js'),'utf8')
const domains=['zhipin.com','zhaopin.com','51job.com','liepin.com','yingjiesheng.com','waiqi.com','linkedin.com','indeed.com']
const commands=new Set(['scan','inspect','act','result','replies','replyAccept','fillProfile','snapshot','agentAct'])
// 0.4.30 反自动化指纹（与 Windows Platforms.cs 同一脚本）：抹掉 webdriver/cdc 标记，不解验证码、不绕风控
const antiPrint="(function(){try{Object.defineProperty(navigator,'webdriver',{get:function(){return undefined},configurable:true});}catch(e){}try{delete window.cdc_adoQpoasnfa76pfcZLmcfl_Array;delete window.cdc_adoQpoasnfa76pfcZLmcfl_Promise;delete window.cdc_adoQpoasnfa76pfcZLmcfl_Symbol;}catch(e){}})();"
// 内置网页槽（slot=web）可打开任意外部 HTTPS 官网；招聘平台槽只认 8 个招聘域名
function siteAddress(input){
 try{
  const u=new URL(input)
  if(u.protocol!=='https:'||u.username||u.password||u.href.length>8192)return null
  const h=u.hostname.toLowerCase().replace(/^\[|\]$/g,'')
  if(h==='localhost'||h==='ly.localhost'||h.endsWith('.localhost')||h==='::1'||h==='0:0:0:0:0:0:0:1'||/^127(\.\d{1,3}){3}$/.test(h))return null
  return {url:u.href,host:u.hostname}
 }catch{return null}
}
function address(input){
 const s=siteAddress(input)
 if(!s)return null
 let u;try{u=new URL(input)}catch{return null}
 if(u.port)return null
 const domain=domains.find(x=>u.hostname===x||u.hostname.endsWith('.'+x))
 return domain?{domain,url:s.url}:null
}
function attach(win){
 const entries=new Map()
 let active=null,rect=null,ended=false
 function display(){
  if(!active||ended||win.isDestroyed())return
  const {view}=active
  if(!rect){view.setVisible(false);return}
  const [width,height]=win.getContentSize(),zoom=win.webContents.getZoomFactor()
  // Windows provides a pixel ratio as the fifth field. Electron takes logical points.
  const [x,y,w,h]=rect.map(n=>Math.round(n*zoom))
  const box={x:Math.max(0,x),y:Math.max(0,y),width:Math.min(width-x,w),height:Math.min(height-y,h)}
  if(box.width<100||box.height<70||x<0||y<0){view.setVisible(false);return}
  view.setBounds(box);view.setVisible(true)
 }
 function resize(data){
  const r=data?JSON.parse(data):null
  rect=Array.isArray(r)&&r.length>=4&&r.slice(0,4).every(Number.isFinite)?r.slice(0,4):null
  display();return true
 }
 function use(item){
  if(active&&active!==item)active.view.setVisible(false)
  active=item||null;display()
 }
 function dispose(item){
  if(!item)return
  if(active===item)use(null)
  entries.delete(item.key)
  if(!win.isDestroyed())win.contentView.removeChildView(item.view)
  if(!item.wc.isDestroyed())item.wc.close({waitForBeforeUnload:false})
 }
 function close(){rect=null;for(const item of [...entries.values()])dispose(item)}
 win.on('resize',display)
 win.webContents.on('did-start-navigation',(_ev,_url,same,main)=>{if(main&&!same)close()})
 win.on('closed',()=>{ended=true;close()})
 function cdpReady(item){
  if(item.cdp)return item.cdp
  const wc=item.wc
  item.cdp=(async()=>{
   try{
    if(wc.isDestroyed())throw Error('页面已关闭')
    if(!wc.debugger.isAttached())wc.debugger.attach('1.3')
    wc.debugger.once('detach',()=>{item.cdp=null})
    try{await Promise.race([wc.debugger.sendCommand('DOM.enable'),new Promise(r=>setTimeout(r,1500))])}catch{}
    return true
   }catch(e){item.cdp=null;throw e}
  })()
  return item.cdp
 }
 async function cdpSend(item,method,params){
  await cdpReady(item)
  if(item.wc.isDestroyed()||!item.wc.debugger.isAttached())throw Error('CDP 未连接')
  let timer
  try{return await Promise.race([item.wc.debugger.sendCommand(method,params),new Promise((_,rej)=>{timer=setTimeout(()=>rej(Error('CDP 超时')),6000)})])}
  finally{clearTimeout(timer)}
 }
 function create(key,domain,slot){
  const partition='persist:ly-site-'+domain
  const view=new WebContentsView({webPreferences:{partition,sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true,allowRunningInsecureContent:false,webviewTag:false}})
  const wc=view.webContents,item={view,wc,key,domain,slot}
  entries.set(key,item);view.setVisible(false);win.contentView.addChildView(view)
  // Electron 调试器不支持 Page.addScriptToExecuteOnDocumentCreated；在 dom-ready 立即在主世界补抹标记
  // （文档起始层由 main.cjs 的 --disable-blink-features=AutomationControlled 负责）
  wc.on('dom-ready',()=>{if(!wc.isDestroyed())wc.executeJavaScript(antiPrint).catch(()=>{})})
  const web=slot==='web'
  const safe=u=>{const s=typeof u==='string'?u:u?.url;if(typeof s!=='string')return false;if(web)return !!siteAddress(s);const z=address(s);return !!z&&z.domain===domain}
  const restrict=(event,url)=>{if(!safe(typeof url==='string'?url:url?.url||event.url))event.preventDefault()}
  wc.on('will-navigate',restrict);wc.on('will-redirect',(e,u,_,main)=>{if(main!==false)restrict(e,u)})
  wc.setWindowOpenHandler(({url})=>{if(safe(url))setImmediate(()=>{if(!wc.isDestroyed())wc.loadURL(url).catch(()=>{})});return {action:'deny'}})
  wc.on('will-attach-webview',e=>e.preventDefault())
  const report=()=>{
   if(active!==item||ended||win.isDestroyed()||wc.isDestroyed())return
   const platformAddress=wc.getURL()
   if(safe(platformAddress))win.webContents.send('platform-address',{slot,domain,platformAddress})
  }
  wc.on('did-navigate',report)
  wc.on('did-navigate-in-page',report)
  wc.on('destroyed',()=>{if(entries.get(key)===item)entries.delete(key);if(active===item)active=null})
  return item
 }
 async function command(raw){
  const data=JSON.parse(raw),{op,url,slot}=data
  if(op==='close'){close();return true}
  const web=slot==='web'
  if(!['web','search','task'].includes(slot))throw Error('不支持的招聘平台地址')
  const target=web?siteAddress(url):address(url),domain=web?'web':target?.domain
  if(!domain)throw Error(web?'请选择受支持的 HTTPS 网页链接。':'不支持的招聘平台地址')
  const key=web?'web':slot==='task'?'task':domain
  let item=entries.get(key)
  if(op==='clear'){
   if(web)return false
   for(const t of [...entries.values()])if(t.domain===domain)dispose(t)
   const s=session.fromPartition('persist:ly-site-'+domain)
   await s.clearStorageData();await s.clearCache()
   return true
  }
  if(op==='drop'){if(item&&item.domain===domain)dispose(item);return true}
  if(op==='open'){
   if(!target)throw Error('请输入有效的 HTTPS 链接。')
   if(item&&item.domain!==domain){dispose(item);item=null}
   item??=create(key,domain,slot)
   use(item)
   try{await item.wc.loadURL(target.url);return active===item}
   catch{if(item.wc.isDestroyed()||active!==item)return false
    if(!item.wc.isLoadingMainFrame()){dispose(item);throw Error('网站未能打开，请检查网络或更换链接。')}
    return true}
  }
  if(!item||item.wc.isDestroyed()||item.domain!==domain)return null
  const {wc,view}=item
  if(op==='select'){use(item);return wc.getURL()}
  if(item!==active)return null
  const history=wc.navigationHistory
  if(op==='back'){if(history.canGoBack())history.goBack();return true}
  if(op==='forward'){if(history.canGoForward())history.goForward();return true}
  if(op==='reload'){wc.reload();return true}
  if(op==='read')return wc.getURL()
  if(web||!view.getVisible()||win.isMinimized()||wc.isLoadingMainFrame())return null
  const current=wc.getURL()
  if(address(current)?.domain!==domain)return null
  if(!['scan','fillProfile'].includes(op)&&slot!=='task')return null
  async function invoke(expression){
   const code='location.href==='+JSON.stringify(current)+'?('+expression+'):null'
   const result=await wc.executeJavaScriptInIsolatedWorld(892,[{code}])
   return active===item&&!wc.isDestroyed()&&wc.getURL()===current?result:null
  }
  if(op==='cdpInput'){
   const text=JSON.parse(data.params||'{}').text
   if(typeof text!=='string'||!text||text.length>1000)return false
   if(!await invoke("document.activeElement?.matches('textarea,[contenteditable=true],input[type=text]')"))return false
   // 0.4.30 拟人输入：按 2–6 字分段，段间 45–140ms 随机停顿（与 Windows Platforms.cs 一致）
   const chars=Array.from(text),parts=[]
   for(let i=0;i<chars.length;){const n=2+Math.floor(Math.random()*5);parts.push(chars.slice(i,i+n).join(''));i+=n}
   for(const part of parts){
    try{await cdpSend(item,'Input.insertText',{text:part})}catch{return false}
    await new Promise(r=>setTimeout(r,45+Math.floor(Math.random()*96)))
   }
   return active===item&&!wc.isDestroyed()
  }
  if(op==='uploadImage'){
   const m=/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+=*)$/.exec(data.image||'')
   if(!m||data.image.length>16000000)return false
   const tmp=path.join(os.tmpdir(),'ly-mac-cv-'+crypto.randomUUID()+'.'+(m[1]==='jpeg'?'jpg':m[1]))
   try{
    await fs.promises.writeFile(tmp,Buffer.from(m[2],'base64'),{mode:0o600})
    const r=await cdpSend(item,'Runtime.evaluate',{expression:"document.querySelector('input[type=file][data-ly-img=\"1\"]')",returnByValue:false})
    const oid=r?.result?.objectId||r?.objectId
    if(!oid)return false
    const sr=await cdpSend(item,'DOM.setFileInputFiles',{files:[tmp],objectId:oid})
    return !(sr&&sr.error)&&active===item&&!wc.isDestroyed()
   }catch{return false}
   finally{fs.promises.unlink(tmp).catch(()=>{})}
  }
  if(!commands.has(op))throw Error('该平台操作还未适配。')
  return invoke('('+script+'\n)('+JSON.stringify(data)+')')
 }
 function current(){return active&&!active.wc.isDestroyed()?active.wc.getURL():''}
 return {resize,command,current}
}
module.exports={attach,address,siteAddress}
