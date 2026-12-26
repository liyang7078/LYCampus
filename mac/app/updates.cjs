'use strict'
const repo='liyang7078/LYCampus'
const github='https://github.com/'+repo+'/releases'
const version='0.4.43'
const newer=(a,b)=>a.split('.').reduce((r,n,i)=>r||Number(n)-Number(b.split('.')[i]||0),0)>0
function pick(releases,arch=process.arch){
 const chipset=arch==='arm64'?/(^|[-_. ])(arm64|aarch64|apple[-_ ]?silicon)([-_. ]|$)/i:/(^|[-_. ])(intel|x64|x86_64|amd64)([-_. ]|$)/i
 let selected
 for(const r of releases){
  const v=String(r.tag_name).match(/^(?:mac(?:os)?[-_])?v?(\d+\.\d+\.\d+(?:\.\d+)?)(?:-mac(?:os)?)?$/i)?.[1]
  if(!v||r.prerelease||r.draft)continue
  const valid=(r.assets||[]).filter(a=>{
   const url=a.browser_download_url||''
   return /\.dmg$/i.test(a.name)&&url.startsWith(github+'/download/'+r.tag_name+'/')&&/^https:\/\/github\.com\/liyang7078\/LYCampus\/releases\/download\/[A-Za-z0-9._-]+\/[A-Za-z0-9%._+-]+\.dmg$/i.test(url)
  })
  const a=valid.find(x=>chipset.test(x.name))||valid.find(x=>/universal/i.test(x.name))
  if(!a||selected&&!newer(v,selected.latest))continue
  selected={ok:true,newer:newer(v,version),latestClean:v,latest:v,current:version,page:github,setup:a.browser_download_url,checkedAt:new Date().toLocaleString('zh-CN'),note:String(r.body||'').slice(0,2400)}
 }
 return selected||{ok:false,error:'未找到当前芯片适用的 Mac 正式安装包。'}
}
async function check(){
 const r=await fetch('https://api.github.com/repos/'+repo+'/releases?per_page=30',{headers:{Accept:'application/vnd.github+json','User-Agent':'LYCareer-macOS'},signal:AbortSignal.timeout(9000),redirect:'error'})
 if(!r.ok)throw Error('无法检查版本，请稍后重试。')
 return pick(await r.json())
}
module.exports={pick,check}
