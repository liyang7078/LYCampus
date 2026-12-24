'use strict'
// A signed application should pin this allowlist at build time, never load it from the selected folder.
const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto')
const {spawn}=require('node:child_process')
const hashes=require('./rules-manifest.json')
const max=135000000
async function verified(root){
 const items=[]
 for(const [rel,hash] of Object.entries(hashes)){
  let file=path.join(root,rel)
  const stat=await fs.lstat(file)
  if(!stat.isFile()||stat.size>4e6)throw Error('规则文件不匹配')
  const data=await fs.readFile(file)
  if(crypto.createHash('sha256').update(data).digest('hex')!==hash)throw Error('本机规则版本不匹配')
  items.push([rel,data])
 }
 return items
}
async function materialize(root,items){
 await fs.mkdir(path.join(root,'rules'),{recursive:true,mode:0o700})
 for(const [rel,bytes] of items)await fs.writeFile(path.join(root,rel),bytes,{mode:0o600,flag:'wx'})
}
async function resolvePython(){
 if(process.platform!=='darwin')return null
 for(const file of ['/Library/Frameworks/Python.framework/Versions/3.13/bin/python3.13','/opt/homebrew/opt/python@3.13/bin/python3.13','/usr/local/opt/python@3.13/bin/python3.13']){
  try{await fs.access(file,1);return file}catch{}
 }
 return null
}
function execute(python,cwd,input){
 return new Promise((resolve,reject)=>{
  const child=spawn(python,['-B','-I','-S','-X','utf8',path.join(cwd,'run.pyc')],{cwd,windowsHide:true,stdio:['pipe','pipe','ignore']})
  let total=0,output=[],err=''
  const timeout=setTimeout(()=>{err='筛选超时，请缩小表格后重试';child.kill()},90000)
  child.stdout.on('data',d=>{total+=d.length;if(total>32000000){err='结果过大，请分表筛选';child.kill()}else output.push(d)})
  child.stdin.on('error',()=>{})
  child.on('error',()=>{err='无法启动 Python 3.13'})
  child.on('close',code=>{
   clearTimeout(timeout)
   if(code!==0||err)return reject(Error(err||'引擎未能完成计算，请检查 Python 3.13 和岗位表'))
   try{resolve(JSON.parse(Buffer.concat(output).toString('utf8')))}catch{reject(Error('返回结果异常'))}
  })
  child.stdin.end(input,'utf8')
 })
}
function bridge(root,findPython=resolvePython){
 const folder=path.join(root,'rules-0430')
 let running=false
 async function status(){
  const python=!!await findPython()
  try{await verified(folder);return {python,rules:true}}catch{return {python,rules:false}}
 }
 async function install(source){
  const data=await verified(source)
  await fs.mkdir(root,{recursive:true})
  if((await status()).rules)return status()
  let tmp=await fs.mkdtemp(path.join(root,'install-'))
  try{
   await materialize(tmp,data)
   try{await fs.rename(folder,path.join(root,'old-rules-'+Date.now()))}catch(e){if(e.code!=='ENOENT')throw e}
   await fs.rename(tmp,folder)
   return status()
  }finally{await fs.rm(tmp,{recursive:true,force:true})}
 }
 async function run(payload){
  if(running)throw Error('正在计算，请稍候')
  if(typeof payload!=='string'||payload.length>max)throw Error('表格过大，请分表筛选')
  const header=JSON.parse(payload.split('\n',1)[0])
  if(!['locate','rank'].includes(header.op)||!header.goals)throw Error('任务不支持')
  running=true
  let tmp
  try{
   const exe=await findPython()
   if(!exe)throw Error('请先安装 Python 3.13')
   const items=await verified(folder)
   tmp=await fs.mkdtemp(path.join(root,'compute-'))
   await materialize(tmp,items)
   return await execute(exe,tmp,payload)
  }finally{running=false;if(tmp)await fs.rm(tmp,{recursive:true,force:true})}
 }
 return {status,install,run}
}
module.exports={bridge}
