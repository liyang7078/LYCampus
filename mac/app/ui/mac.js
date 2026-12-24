'use strict';
(()=>{
art.afprofile??=''
const desktop=!!window.lyDesktop,assets=window.macAssets,lab=location.hash==='#lab'
const native=(op,arg='')=>window.lyDesktop.request(op,arg).then(r=>{if(r.error)throw Error(r.error);return r.value})
if(desktop){window.lyDesktop.onAddress(msg=>listener?.({data:msg}));window.lyDesktop.onAgent?.(msg=>listener?.({data:msg}))}
let conn,revision=0,blocked=false,listener,preview,stream=[],cvBusy=false
const temp=new Map(),onlySample=()=>lab||saved?.mode==='demo',pkey=()=>onlySample()?'sample:':'mine:'
const names=['我的画像.md','岗位方向卡.json','岗位方向卡.md','素材池.md']
const stamp=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')+' '+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')
const getStore=async()=>{
 if(lab||conn)return
 conn=await new Promise((resolve,reject)=>{
  const req=indexedDB.open('ly-aligned-03',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('local')
  req.onsuccess=()=>resolve(req.result)
  req.onerror=()=>reject(Error('本地存储不可用'))
 })
}
function kv(key,value){
 if(lab){if(value!==undefined)temp.set(key,value);return Promise.resolve(temp.get(key))}
 return new Promise((resolve,reject)=>{
  const write=value!==undefined,tx=conn.transaction('local',write?'readwrite':'readonly'),store=tx.objectStore('local')
  let req
  if(write){
   const gate=store.get('revision')
   gate.onsuccess=()=>{try{
    if(blocked||(gate.result||0)!==revision){blocked=true;tx.abort();return}
    store.put(value,key);store.put(revision+1,'revision')
   }catch{tx.abort()}}
  }else req=store.get(key)
  tx.oncomplete=()=>{if(write)revision++;resolve(req?.result)}
  tx.onabort=()=>reject(Error(blocked?'另一窗口已修改资料。请关闭本页并重新打开。':'保存失败，请检查本地可用空间。'))
 })
}
async function allKeys(){
 if(lab)return [...temp.keys()]
 return new Promise((resolve,reject)=>{
  const req=conn.transaction('local','readonly').objectStore('local').getAllKeys()
  req.onsuccess=()=>resolve(req.result||[]);req.onerror=()=>reject(Error('读取本地简历索引失败'))
 })
}
function choose(accept){
 return new Promise(resolve=>{
  const f=document.createElement('input')
  f.type='file';f.accept=accept
  f.onchange=()=>resolve(f.files[0]);f.oncancel=()=>resolve(null)
  f.click()
 })
}
async function retain(file){
 if(file.size>80000000)throw Error('文件过大，请分表或压缩至 80 MB 以内。')
 const key=crypto.randomUUID()+'.'+file.name.split('.').pop().toLowerCase()
 await kv(pkey()+'file:'+key,file)
 try{await kv(pkey()+'fmeta:'+key,{name:file.name,size:file.size,type:file.type||'',at:Date.now()})}catch{}
 return {key,name:file.name,size:file.size,at:new Date().toISOString()}
}
async function fileGet(key){
 const file=await kv(pkey()+'file:'+key)
 if(!file)throw Error('没有找到原件，请重新导入。')
 return file
}
async function output(name,data){
 const bytes=data instanceof Uint8Array?data:new Uint8Array(await new Blob([data]).arrayBuffer())
 if(desktop)return native('export',{name,bytes})
 const url=URL.createObjectURL(new Blob([bytes]))
 const el=document.createElement('a');el.href=url;el.download=name;el.click()
 setTimeout(()=>URL.revokeObjectURL(url),30000)
 return name
}
async function readZip(file,filter){
 if(!file||file.size>100e6)throw Error('请选择 100 MB 内的压缩包')
 let bytes=0,count=0
 const entries=fflate.unzipSync(new Uint8Array(await file.arrayBuffer()),{filter:x=>{
  if(++count>15000)throw Error('压缩包文件数过多')
  if(!filter(x.name))return false
  if((bytes+=x.originalSize)>8e6||x.originalSize>6e6)throw Error('文件内容过大')
  return true
 }})
 return {entries,count}
}
async function wordText(file){
 const {entries}=await readZip(file,n=>n==='word/document.xml')
 const xml=new DOMParser().parseFromString(fflate.strFromU8(entries['word/document.xml']),'application/xml')
 if(xml.querySelector('parsererror'))throw Error('文档格式异常')
 return Array.from(xml.getElementsByTagNameNS('*','p'),p=>Array.from(p.getElementsByTagNameNS('*','t'),x=>x.textContent).join('')).join('\n')
}
function wordFile(lines,layout){
 const enc=fflate.strToU8, ns='http://schemas.openxmlformats.org'
 const doc=lines.map(str=>{
  const kind=str[0],bold=['t','h'].includes(kind),size=kind==='t'?36:kind==='h'?25:layout==='1'?20:22
  return '<w:p><w:pPr><w:spacing w:after="'+(layout==='1'?40:100)+'"/>'+(kind==='t'&&layout!=='1'?'<w:jc w:val="center"/>':'')+'</w:pPr><w:r><w:rPr><w:rFonts w:eastAsia="'+(layout==='2'?'宋体':'微软雅黑')+'"/>'+(bold?'<w:b/><w:color w:val="'+(['203A60','17635F','222222'][layout]||'203A60')+'"/>':'')+'<w:sz w:val="'+size+'"/></w:rPr><w:t xml:space="preserve">'+E(str.slice(1).replace(/[\u0000-\u0008\u000b-\u001f]/g,''))+'</w:t></w:r></w:p>'
 }).join('')
 return fflate.zipSync({
 '[Content_Types].xml':enc('<Types xmlns="'+ns+'/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'),
 '_rels/.rels':enc('<Relationships xmlns="'+ns+'/package/2006/relationships"><Relationship Id="rId1" Type="'+ns+'/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'),
 'word/document.xml':enc('<w:document xmlns:w="'+ns+'/wordprocessingml/2006/main"><w:body>'+doc+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="920" w:left="980" w:right="980" w:bottom="920"/></w:sectPr></w:body></w:document>')})
}
async function skillsZip(indexOnly){
 const file=await choose('.zip');if(!file)return null
 const {entries,count}=await readZip(file,n=>/(^|\/)SKILL\.md$/i.test(n)&&!n.includes('__MACOSX'))
 let found=Object.create(null),skipped=[]
 for(let [key,bytes] of Object.entries(entries)){
  const text=fflate.strFromU8(bytes),dir=key.split('/').at(-2)?.toLowerCase(),meta=text.match(/^name:\s*["']?([\w-]+)/mi)?.[1]?.toLowerCase()
  const name=[dir,meta].find(k=>k&&Object.hasOwn(bindings,k))
  if(name)found[name]=text;else skipped.push(dir||meta||'其他')
 }
 if(indexOnly)return JSON.stringify({file:file.name,count,path:'临时内存 · 未执行',skills:[...Object.keys(found),...skipped]})
 if(!Object.keys(found).length)throw Error('未找到可映射的考生版 SKILL.md 章节。')
 return {file:file.name,entries:found,skipped}
}
async function request(op,arg){
 const scope=pkey()
 switch(op){
 case 'init':{
  await getStore();revision=await kv('revision')||0
  const info=desktop&&!lab?await native('info'):{}
  let state=await kv('state')
  if(!state&&(!desktop||lab))state=JSON.stringify({mode:lab||location.hash==='#sample'?'demo':'mine',mine:blank(),demo:fresh(),agent:'',checkupSeen:true,wizardSeen:true})
  if(desktop&&!lab&&info.autoUpdate) setTimeout(()=>{if(saved&&!onlySample())native('updateCheck').then(update=>{if(!onlySample()&&!$('dialog').open)listener?.({data:{update}})}).catch(()=>{})},4000)
  const modules=desktop&&!lab?(info.modules||''):(await kv('modules')||'{}')
  return {state,lab,index:'',linked:!!info.linked,test:!desktop||!!info.testing,folder:info.folder||'本机浏览器 · 独立数据库',incoming:info.incoming||'网页版只支持手动导入',cvDir:'本机导出',skills:info.skills||[],skillInfo:info.skillInfo||{},skillDir:info.skillDir||'',skillWork:info.skillWork||'',modules,agents:info.agents||{},agentInfo:info.agentInfo||{},catalog:info.catalog||[],pack:info.pack||'',terms:info.terms??null}
 }
 case 'save':if(desktop&&!lab)await native('saveState',arg).catch(()=>{});return kv('state',arg)
 case 'backup':return backup()
 case 'profileGet':return desktop&&!lab?native(op):(await kv(scope+'archive')||'{}')
 case 'profilePut':if(desktop&&!lab)return native(op,arg);JSON.parse(arg);await kv(scope+'archive',arg);return true
 case 'profileInfo':if(desktop&&!lab)return native(op);return {source:onlySample()?'虚构示例':'Mac 本机档案',path:'本地数据库 / 网申档案'}
 case 'table':case 'resume':{
  if(lab||op==='table'&&onlySample())return null
  const f=await choose(op==='table'?'.xlsx,.csv':desktop?'.pdf,.docx,.txt,.md':'.docx,.txt,.md')
  if(!f)return null
  if(!(op==='table'?/\.(xlsx|csv)$/i:desktop?/\.(pdf|docx|txt|md)$/i:/\.(docx|txt|md)$/i).test(f.name))throw Error('请选择支持的文件类型。')
  const item=await retain(f);return {...item,path:item.key}
 }
 case 'cvImagePick':{
  if(lab)return null
  const f=await choose('.png,.jpg,.jpeg,.webp');if(!f)return null
  if(!/\.(png|jpe?g|webp)$/i.test(f.name))throw Error('只支持 JPG / PNG / WEBP 图片。')
  if(f.size>8000000)throw Error('图片简历请控制在 8 MB 以内。')
  const item=await retain(f)
  return {...item,path:item.key,at:stamp(new Date())}
 }
 case 'resumeScan':{
  if(lab||onlySample())return []
  const pre=pkey()+'fmeta:',list=[]
  for(const mk of (await allKeys()).filter(k=>typeof k==='string'&&k.startsWith(pre))){
   const key=mk.slice(pre.length),m=await kv(mk)
   if(!m||typeof m.name!=='string'||!/\.(pdf|docx|txt|md)$/i.test(m.name))continue
   if(!(m.size>=100&&m.size<=20000000)||!/简历|履历|resume|cv/i.test(m.name))continue
   list.push({key,name:m.name,size:m.size,where:0,dir:'我的简历',time:stamp(new Date(m.at||Date.now()))})
  }
  return list.sort((a,b)=>b.time.localeCompare(a.time)).slice(0,30)
 }
 case 'resumeTake':{
  const [w,n]=String(arg).split('|')
  if(w!=='0')throw Error('Mac 版只扫描本机简历库；桌面或下载请用「浏览其他位置」。')
  const pre=pkey()+'fmeta:'
  for(const mk of (await allKeys()).filter(k=>typeof k==='string'&&k.startsWith(pre))){
   const m=await kv(mk);if(m&&m.name===n)return {key:mk.slice(pre.length),name:m.name}
  }
  throw Error('这份文件已不在简历库里，请重新选择。')
 }
 case 'cvImageInfo':{
  let f;try{f=await fileGet(arg)}catch{return {exists:false}}
  if(!f)return {exists:false}
  let w=0,h=0,thumb=''
  try{
   const bmp=await createImageBitmap(f)
   w=bmp.width;h=bmp.height
   const nw=Math.min(480,w)||1,nh=Math.max(1,Math.round(h*nw/(w||1)))
   const c=document.createElement('canvas');c.width=nw;c.height=nh
   c.getContext('2d').drawImage(bmp,0,0,nw,nh)
   thumb=c.toDataURL('image/jpeg',0.86)
   if(bmp.close)bmp.close()
  }catch{}
  return {exists:true,name:f.name,path:arg,size:f.size,w,h,at:stamp(new Date(f.lastModified||Date.now())),thumb}
 }
 case 'cvImageOpen':case 'open':case 'copyOriginal':{let f=await fileGet(arg);return output(f.name,f)}
 case 'docx':return wordText(await fileGet(arg))
 case 'docxOut':{
  const [name,style,...lines]=JSON.parse(arg)
  return output(name+'.docx',wordFile(lines,style))
 }
 case 'export':{let [file,body]=JSON.parse(arg);return output(file,'\ufeff'+body)}
 case 'report':return output('面试复盘-'+Date.now()+'.md',arg)
 case 'pdf':if(desktop)return native('pdf',arg)
  else throw Error('网页版请用打印另存为 PDF。桌面版可直接保存。')
 case 'print':window.print();return true
 case 'sheet':case 'refreshSheet':{
  if(desktop)return native(op,arg)
  const [,html]=JSON.parse(arg)
  if(!preview||preview.closed){if(op==='refreshSheet')return;preview=window.open('','_blank','width=770,height=920')}
  if(!preview)throw Error('请允许弹出预览窗口')
  preview.opener=null;preview.document.open();preview.document.write(html);preview.document.close();return true
 }
 case 'directions':{
  if(onlySample())return false
  const docs=JSON.parse(arg);await kv('directions',docs)
  if(desktop)await native('directions',docs)
  return true
 }
 case 'goalFiles':{if(desktop&&!lab)return native(op);let docs=await kv('directions')||[];return {profile:docs[0],cards:docs[1]}}
 case 'dir':if(desktop&&!lab)return native(op,arg)
  if(arg==='directions'&&!onlySample()){
   const data=await kv('directions')
   if(!data)throw Error('请先确认方向')
   return output('定位成果.zip',fflate.zipSync(Object.fromEntries(data.map((text,i)=>[names[i],fflate.strToU8(text)]))))
  }
  throw Error('网页版使用浏览器本地存储。')
 case 'candidate':if(!desktop||onlySample())return null
  {let item=await native('candidate',arg);if(!item||!item.bytes)return item
   return retain(new File([item.bytes],item.name))}
 case 'rankStart':if(!desktop||onlySample())throw Error('当前空间不调用个人筛岗规则。')
  stream=[JSON.stringify({op:'rank',...JSON.parse(arg)})];return true
 case 'rankData':stream.push(arg);return true
 case 'rank':{
  if(!desktop||onlySample())throw Error('当前空间不调用个人筛岗规则。')
  const payload=stream.join('\n')+'\n';stream=[]
  return native('rank',payload)
 }
 case 'readModulesAuto':if(desktop&&!lab)return native(op);return null
 case 'readModules':{
  if(desktop&&!lab){
   const f=await choose('.zip');if(!f)return null
   if(!/\.zip$/i.test(f.name))throw Error('请选择 ZIP 压缩包。')
   return native('installSkills',{name:f.name,bytes:new Uint8Array(await f.arrayBuffer())})
  }
  return skillsZip(false)
 }
 case 'saveModules':if(desktop&&!lab)return native(op,arg);if(onlySample())throw Error('示例不保存技能。');JSON.parse(arg);await kv('modules',arg);return {modules:arg}
 case 'inspectZip':if(!lab)throw Error('请先进入测试区');return skillsZip(true)
 case 'launchLab':if(desktop)return native(op)
  window.open(location.href.split('#')[0]+'#lab','_blank','noopener');return true
 case 'go':{
  if(onlySample())throw Error('示例空间不访问外部网站')
  const u=new URL(arg)
  if(u.protocol!=='https:'||u.username||u.password)throw Error('请检查 HTTPS 链接')
  if(desktop)return native(op,u.href)
  window.open(u.href,'_blank','noopener,noreferrer');return true
 }
 case 'clip':return navigator.clipboard.writeText(arg)
 case 'agent':if(desktop&&!lab)return native(op,arg);throw Error(lab?'测试区禁止调用真实服务。':'请在 Mac 桌面版个人空间使用智能体。')
 case 'agentProbe':if(desktop&&!lab)return native(op);return {agents:{},info:{}}
 case 'cancelAgent':if(desktop&&!lab)return native(op,arg);return true
 case 'agentLogin':if(desktop&&!lab)return native(op,arg);return false
 case 'installAgent':if(desktop&&!lab)return native(op,arg);throw Error('请在 Mac 桌面版安装智能体。')
 case 'installAgentStatus':if(desktop&&!lab)return native(op);return {id:'',busy:false,code:-1,log:'',agents:{}}
 case 'pack':if(desktop&&!lab)return native(op);return ''
 case 'eject':if(desktop&&!lab)return native(op);return true
 case 'terms':if(desktop&&!lab)return native(op);return null
 case 'autoFillCheck':if(desktop&&!lab)return native(op);return {error:'请在 Mac 桌面版个人空间使用网申自动填写。'}
 case 'autoFillStart':if(desktop&&!lab)return native(op,arg);throw Error('请在 Mac 桌面版个人空间使用自动填写。')
 case 'autoFillStatus':if(desktop&&!lab)return native(op);return {busy:false,installing:false,log:''}
 case 'autoFillOpen':if(desktop&&!lab)return native(op,arg);throw Error('请在 Mac 桌面版个人空间打开。')
 case 'currentPage':return desktop&&!lab&&!onlySample()?native(op):''
 case 'browser':if(desktop&&!lab&&!onlySample())return native(op,arg);throw Error('请在 Mac 桌面版个人空间打开官网窗口。')
 case 'closeSite':if(desktop&&!lab)return native(op).catch(()=>true);return true
 case 'closePeek':return true
 case 'platformRect':return desktop&&!lab?native(op,arg):true
 case 'platform':{
  const what=JSON.parse(arg).op
  if(!desktop||lab||onlySample()){
   if(what==='drop'||what==='close')return true
   throw Error('请在 Mac 桌面版个人空间打开真实招聘网站。')
  }
  if(what==='uploadImage'){
   const data=JSON.parse(arg)
   if(!db.imgCV?.path||data.path!==db.imgCV.path||data.slot!=='task')return false
   const image=await fileGet(data.path)
   if(!['image/png','image/jpeg','image/webp'].includes(image.type)||image.size>8e6)return false
   data.image=await new Promise((ok,fail)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=fail;r.readAsDataURL(image)})
   if(onlySample()||db.imgCV?.path!==data.path)return false
   return native(op,JSON.stringify(data))
  }
  return native(op,arg)
 }
 case 'envInfo':return desktop&&!lab?native(op):{writeable:!!conn,box:'本地浏览器',webview:navigator.userAgent,preview:true}
 case 'openUrl':if(desktop&&!lab)return native('go',arg);throw Error('请在桌面应用中检查环境。')
 case 'revealCV':if(desktop)return native(op,arg);throw Error('请在浏览器下载记录中查看。')
 case 'updateCheck':if(desktop&&!onlySample())return native(op);throw Error('请在 Mac 桌面版个人空间检查更新。')
 default:throw Error('Mac 开发版尚未接入此系统操作。')
 }
}
window.chrome??={}
window.chrome.webview={addEventListener:(type,fn)=>listener=fn,postMessage:({id,op,arg})=>request(op,arg).then(value=>listener({data:{id,value}}),err=>listener({data:{id,error:err.message}}))}
async function backup(){
 if(lab||onlySample())throw Error('请在个人空间备份。')
 if(!confirm('备份会包含个人档案、导入原件、对话和技能章节，文件未加密。确认保存到本机？'))return false
 const keys=await new Promise((resolve,reject)=>{
  const req=conn.transaction('local','readonly').objectStore('local').getAllKeys()
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)
 })
 const entries=Object.create(null)
 let total=0
 for(let key of keys){
  if(!key.startsWith('mine:')&&!['directions','modules','state'].includes(key))continue
  let value=await kv(key)
  if(key==='state')value=JSON.stringify(JSON.parse(value).mine)
  const leaf=key.replace(':','/').replaceAll(':','-')
  if(value instanceof Blob){
   total+=value.size
   if(total>160e6)throw Error('附件合计超过 160 MB，请先单独保留原件。')
   entries[leaf]=new Uint8Array(await value.arrayBuffer())
  }else entries[leaf+'.json']=fflate.strToU8(typeof value==='string'?value:JSON.stringify(value))
 }
 return output('LY-本机个人资料-'+Date.now()+'.zip',fflate.zipSync(entries,{level:1}))
}
localFile=async key=>new Response(await fileGet(key))
const normalSaveSheet=saveSheet
saveSheet=async(k,n,ext)=>{
 if(!desktop&&ext==='pdf'){if(cv(k)?.text&&confirm('网页预览使用系统打印。请在打印窗口选择“另存为 PDF”。'))printCV(k,n);return}
 return normalSaveSheet(k,n,ext)
}
const oldChange=changeMode
changeMode=async(...args)=>{if(!busy()){afData=null;afMeta=null;afAutoSynced=false;stream=[]}return oldChange(...args)}
if(assets){
 const WorkerClass=window.Worker,url=URL.createObjectURL(new Blob([assets.reader],{type:'text/javascript'}))
 window.Worker=class extends WorkerClass{constructor(src,opt){super(src==='reader.js'?url:src,opt)}}
}
// Native content views sit above the renderer. Hide one before a modal can be covered,
// even if the last frame of a platform switch has not been committed yet.
if(desktop&&!lab){
 const syncLayer=()=>{
  if(!saved||onlySample())return
  frameFit.last=null;webFitMark='forced'
  if($('dialog').open||!webPaneOn&&page!=='delivery')native('platformRect','').catch(()=>{})
  frameFit()
 }
 new MutationObserver(syncLayer).observe($('dialog'),{attributes:true,attributeFilter:['open']})
 new MutationObserver(syncLayer).observe($('main'),{childList:true})
}
window.macRules=async()=>{const info=await native('install');host.linked=info.linked;closeD();go();toast(info.linked?'本机规则已连接':'请核对 Python 3.13 与授权规则目录')}
// Only the system checks and copied terminal instructions depend on the OS.
const winCheck=chkBody,winGuide=agentGuide
agentGuide=()=>winGuide().replace('Windows','macOS').replace('%USERPROFILE%\\.local、%APPDATA%\\npm','~/.local/bin、/opt/homebrew/bin、/usr/local/bin')
chkBody=()=>{
 const html=winCheck()
 if(!chk.data||chk.data.error)return html
 const d=chk.data,t=document.createElement('template')
 t.innerHTML=html
 const items=t.content.querySelectorAll('.chkRow')
 const checks=[
 [!!d.python,'本机运行环境',d.python?'Python 3.13 可用':'未检测到 Python 3.13'],
 [!!d.webview,'内置浏览器',d.preview?'浏览器预览':'Chromium '+(d.webview||'未就绪')],
 [!!d.linked,'本机定位与筛岗',d.linked?'授权规则已校验':'请从应用菜单安装独立规则目录'],
 [!!d.embedded,'招聘平台浏览器',d.embedded?'工作台内打开':'当前仅预览']
 ]
 checks.forEach((r,i)=>{if(items[i+1])items[i+1].outerHTML=chkRow(...r,'')})
 if(d.preview)items[items.length-1].outerHTML=chkRow(false,'招聘平台登录','仅限桌面版个人空间','')
 return t.innerHTML
}
if(desktop)window.lyDesktop.onCommand(key=>{if($('dialog').open||!saved)return;if(key==='install-rules'&&!lab)window.macRules();else if(namesByKey(key))go(key)})
function namesByKey(k){return ['jobs','settings','edit','board','interview','position'].includes(k)}
})()
