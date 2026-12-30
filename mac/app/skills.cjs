'use strict'
// Windows Modules.cs / LY.cs 的 Node 移植：ZIP 读取、技能解包安装、模块说明读写
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),os=require('node:os')
const SKILL_SEG=/^(lyskill-(resume|plan|apply|apply-track|positions|soe-daily|interview|schedule|start|bookshelf|cangjie|papertoexam|zc)|resume-autofill-agent)$/
const ROOT_FILES=['_门禁总表.md','VERSION','依赖清单.md']
// 0.4.65 · 只认 LYSKILL 考生版技能（12 个 LYSKILL + 辅助填表），与 Windows Modules.cs 同口径
const CAMPUS_SKILLS=new Set(['LYSKILL-apply','LYSKILL-apply-track','LYSKILL-bookshelf','LYSKILL-cangjie','LYSKILL-interview','LYSKILL-papertoexam','LYSKILL-positions','LYSKILL-resume','LYSKILL-schedule','LYSKILL-soe-daily','LYSKILL-start','LYSKILL-zc','resume-autofill-agent'].map(x=>x.toLowerCase()))
const OK_EXT=new Set(['.md','.txt','.py','.js','.mjs','.json','.html','.css','.csv','.yaml','.yml','.ps1','.sh','.ts','.toml','.template','.ttf','.svg','.png','.webmanifest','.exe','.dll','._pth','.xml','.ico'])

function unzip(buf){
 if(!Buffer.isBuffer(buf)||buf.length<22||buf.length>300e6)throw Error('压缩包过大或无效')
 let eocd=-1
 for(let i=buf.length-22;i>=Math.max(0,buf.length-22-65535);i--)if(buf.readUInt32LE(i)===0x06054b50){eocd=i;break}
 if(eocd<0)throw Error('不是有效的 ZIP 文件')
 const count=buf.readUInt16LE(eocd+10),cdOff=buf.readUInt32LE(eocd+16)
 if(count>20000||cdOff>=buf.length)throw Error('压缩包文件数过多')
 const out=[];let p=cdOff
 for(let n=0;n<count;n++){
  if(p+46>buf.length||buf.readUInt32LE(p)!==0x02014b50)throw Error('压缩包目录损坏')
  const method=buf.readUInt16LE(p+10),csize=buf.readUInt32LE(p+20),usize=buf.readUInt32LE(p+24)
  const nlen=buf.readUInt16LE(p+28),elen=buf.readUInt16LE(p+30),clen=buf.readUInt16LE(p+32)
  const lho=buf.readUInt32LE(p+42)
  const rawName=buf.subarray(p+46,p+46+nlen).toString('utf8')
  p+=46+nlen+elen+clen
  if(lho+30>buf.length||buf.readUInt32LE(lho)!==0x04034b50)throw Error('压缩包条目损坏')
  const lnlen=buf.readUInt16LE(lho+26),lelen=buf.readUInt16LE(lho+28)
  const start=lho+30+lnlen+lelen,end=start+csize
  if(end>buf.length)throw Error('压缩包内容越界')
  const data=buf.subarray(start,end)
  out.push({name:rawName,method,size:usize,raw:data})
 }
 return out
}
function entryData(e){
 if(e.size>12000000)throw Error('文件内容过大')
 if(!e.raw||e.raw.length===0)return Buffer.alloc(0)
 if(e.method===0)return Buffer.from(e.raw)
 if(e.method===8)return zlib.inflateRawSync(e.raw,{maxOutputLength:12000000})
 throw Error('不支持的压缩方式')
}
function skillFileOk(name){
 if(name.toLowerCase().includes('.bak'))return false
 return OK_EXT.has(path.extname(name).toLowerCase())
}
class Skills{
 constructor(root){
  this.root=root
  this.skillRoot=path.join(root,'技能')
  this.skillWork=path.join(root,'技能工作区')
  this.modulePath=path.join(root,'模块说明.json')
 }
 list(){
  try{
   if(!fs.existsSync(this.skillRoot))return []
   return fs.readdirSync(this.skillRoot,{withFileTypes:true}).filter(d=>d.isDirectory()&&CAMPUS_SKILLS.has(d.name.toLowerCase())&&fs.existsSync(path.join(this.skillRoot,d.name,'SKILL.md'))).map(d=>d.name).sort((a,b)=>a.localeCompare(b))
  }catch{return []}
 }
 info(){
  const map={}
  try{
   if(!fs.existsSync(this.skillRoot))return map
   const refs=fs.existsSync(path.join(this.skillRoot,'references','隐私保护红线.md'))
   for(const d of fs.readdirSync(this.skillRoot,{withFileTypes:true}).filter(x=>x.isDirectory()).map(x=>x.name).sort()){
    if(!CAMPUS_SKILLS.has(d.toLowerCase()))continue
    const dir=path.join(this.skillRoot,d)
    if(!fs.existsSync(path.join(dir,'SKILL.md')))continue
    let files=0,bytes=0
    const walk=p=>{for(const x of fs.readdirSync(p,{withFileTypes:true})){const f=path.join(p,x.name);if(x.isDirectory())walk(f);else if(x.isFile()){files++;bytes+=fs.statSync(f).size}}}
    try{walk(dir)}catch{}
    map[d]={files,bytes,references:refs}
   }
  }catch{}
  return map
 }
 modules(){try{return fs.existsSync(this.modulePath)?fs.readFileSync(this.modulePath,'utf8'):''}catch{return ''}}
 installEntries(entries,srcName){
  const root=this.skillRoot;fs.mkdirSync(root,{recursive:true})
  let total=0,count=0
  for(let pass=0;pass<2;pass++)for(const e of entries){
   if(count>=3000||total>90000000)continue
   const parts=e.name.replace(/\\/g,'/').split('/')
   const leaf=parts[parts.length-1]
   if(!leaf||e.size<=0||e.size>12000000)continue
   const isSkill=leaf.toLowerCase()==='skill.md'
   if((pass===0)!==isSkill)continue
   let dst=null
   if(parts.length===1||parts[0].toLowerCase()==='references'){
    const rootFile=parts.length===1?ROOT_FILES.some(x=>x.toLowerCase()===parts[0].toLowerCase()):parts.slice(1).length>=1&&parts.slice(1).every(p=>p&&p!=='.'&&p!=='..'&&!p.startsWith('.')&&!p.includes('.bak'))
    if(!rootFile||!skillFileOk(leaf))continue
    dst=path.join(root,...parts)
   }else{
    let idx=-1
    for(let i=parts.length-2;i>=0;i--)if(SKILL_SEG.test(parts[i].toLowerCase())){idx=i;break}
    if(idx<0)continue
    if(parts.slice(idx+1).some(p=>p==='.'||p==='..'||p.startsWith('.')||p.includes('.bak'))||!skillFileOk(leaf))continue
    dst=path.join(root,parts[idx],...parts.slice(idx+1))
   }
   try{fs.mkdirSync(path.dirname(dst),{recursive:true});fs.writeFileSync(dst,entryData(e));total+=e.size;count++}catch{}
  }
  try{fs.writeFileSync(path.join(root,'_安装清单.json'),JSON.stringify({updated:new Date().toLocaleString('zh-CN',{hour12:false}),source:srcName,skills:this.info()}))}catch{}
 }
 moduleZip(buf,fileName){
  if(buf.length>260000000)throw Error('请选择 260 MB 以内的技能包。')
  const list=unzip(buf)
  if(list.length>16000)throw Error('文件过多。')
  const entries={},skipped=[]
  for(const e of list){
   const parts=e.name.replace(/\\/g,'/').split('/')
   if(parts.length<2||parts[parts.length-1].toLowerCase()!=='skill.md'||parts.some(x=>!x||x.startsWith('.')||x.startsWith('_')))continue
   const key=parts[parts.length-2].toLowerCase()
   if(!SKILL_SEG.test(key)){skipped.push(key.slice(0,70));continue}
   if(Object.hasOwn(entries,key))throw Error('含有同一技能的多个版本，请选择单一版本。')
   if(e.size<10||e.size>900000)throw Error('说明文件为空或过大。')
   const data=entryData(e)
   let body
   try{body=new TextDecoder('utf-8',{fatal:true}).decode(data)}catch{throw Error('说明文件编码不正确。')}
   if(body.charCodeAt(0)===0xfeff)body=body.slice(1)
   body=body.trim()
   if(body.includes('\0'))throw Error('不支持二进制说明。')
   entries[key]=body
  }
  if(!Object.keys(entries).length)throw Error('未识别到对应板块。请保留 LYSKILL-技能名/SKILL.md 目录结构。')
  return {file:path.basename(fileName||'skills.zip'),entries,skipped:[...new Set(skipped)].slice(0,24)}
 }
 readModules(buf,fileName){
  const res=this.moduleZip(buf,fileName)
  try{this.installEntries(unzip(buf),path.basename(fileName||'skills.zip'))}catch{}
  return {...res,skills:this.list(),skillInfo:this.info()}
 }
 saveModules(value){
  if(value.length>250000)throw Error('请在个人空间使用有效的模块说明。')
  let list;try{list=JSON.parse(value)}catch{throw Error('模块格式不正确。')}
  if(!list||typeof list!=='object'||Object.keys(list).length>20)throw Error('模块格式不正确。')
  for(const [k,a] of Object.entries(list)){
   if(!/^(position|jobs|edit|board|daily|queue|delivery|stats|me|rules|settings|interview[0-7]?)$/.test(k)||!a||[3,4].includes(Object.keys(a).length)===false||String(a.file).length>255||String(a.name).length>100||!String(a.text||'').trim()||a.text.length>4500||(a.skill&&!/^[A-Za-z0-9_-]{1,60}$/.test(a.skill)))throw Error('请选择有效的板块和 4500 字以内的说明。')
  }
  fs.mkdirSync(this.root,{recursive:true});fs.writeFileSync(this.modulePath,value)
  return {modules:value,skills:this.list(),skillInfo:this.info()}
 }
 zipHasSkill(file){
  try{return unzip(fs.readFileSync(file)).some(e=>path.basename(e.name).toLowerCase()==='skill.md'&&!e.name.includes('__MACOSX'))}catch{return false}
 }
 auto(incoming){
  const home=os.homedir()
  const dirs=[path.join(home,'Downloads'),path.join(home,'Desktop'),path.join(home,'Documents'),incoming].filter(x=>x&&fs.existsSync(x))
  let pick=null,best=0
  for(const d of dirs){
   let names=[];try{names=fs.readdirSync(d)}catch{}
   for(const n of names){
    if(!/\.zip$/i.test(n)||n.startsWith('.')||n.startsWith('~')||/^payload/i.test(n))continue
    const f=path.join(d,n);let s;try{s=fs.statSync(f)}catch{continue}
    if(!s.isFile()||s.size<10000||s.size>260000000)continue
    if(s.mtimeMs>best&&this.zipHasSkill(f)){best=s.mtimeMs;pick=f}
   }
  }
  if(!pick)return null
  const res=this.moduleZip(fs.readFileSync(pick),pick)
  try{this.installEntries(unzip(fs.readFileSync(pick)),path.basename(pick))}catch{}
  return {...res,skills:this.list(),skillInfo:this.info(),auto:true,path:pick}
 }
}
module.exports={Skills,unzip,entryData,SKILL_SEG}
