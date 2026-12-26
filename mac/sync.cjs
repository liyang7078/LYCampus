// 同源同步：把共享前端（本仓库根 ui/ 或 Windows 0.4.37 开发目录 ui/）拷入 app/ui，
// 校验界面脚本清单与基线哈希，并生成单文件浏览版 LY-Mac-0.4.html。
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const root=__dirname,app=path.join(root,'app'),dir=path.join(app,'ui')
const dest=path.join(dir,'index.html'),baseline=path.join(root,'baseline.json')
const read=x=>fs.readFileSync(x,'utf8')
const digest=x=>crypto.createHash('sha256').update(fs.readFileSync(x)).digest('hex')
const arg=process.argv[2]
const src=arg?path.resolve(arg):(fs.existsSync(path.join(root,'..','src'))?path.join(root,'..'):'')
if(!src){console.error('用法: node sync.cjs <Windows 0.4.37 开发目录 | 本仓库根>');process.exit(1)}
const base=path.join(src,'ui')
const csharpFile=[path.join(src,'source','LY.cs'),path.join(src,'src','LY.cs')].find(f=>fs.existsSync(f))
if(!csharpFile)throw Error('未找到 LY.cs：需要 Windows 0.4.37 源码目录或本仓库根')
if(/Object\.defineProperty\(navigator\s*,\s*['"]webdriver['"]/.test(read(path.join(app,'portal.cjs'))))throw Error('portal.cjs 不得注入改写 navigator 指纹的脚本（会触发应届生 WAF 判环境异常）')
if(/AutomationControlled/.test(read(path.join(app,'main.cjs'))))throw Error('main.cjs 不得启用 AutomationControlled 改写自动化指纹（0.4.36 起与 Windows 同口径）')
if(read(path.join(app,'agents.cjs')).includes("'--allowedTools','Read,Glob"))throw Error('agents.cjs 的 --allowedTools 必须用空格分隔工具名（0.4.37：逗号串会被 CodeBuddy CLI 当成单个工具名，非交互模式拒绝全部工具授权）')
if(!read(path.join(app,'agents.cjs')).includes("'--allowedTools','Read','Glob','Grep','Bash','Write','Edit'"))throw Error('agents.cjs 缺少 0.4.37 起的 --allowedTools 空格分隔写法')
const doc=read(path.join(base,'index.html'))
const names=Array.from(doc.matchAll(/<script src="?([\w-]+\.js)"?>/g),x=>x[1])
const list=read(csharpFile).match(/foreach\(string name in new\[\]\{("affields"[^}]+)\}/)?.[1]
if(!list||JSON.parse('['+list+']').map(x=>x+'.js').join()!==names.join())throw Error('script order differs')
if(!read(path.join(base,'app.js')).includes("APP_VER='0.4.37'"))throw Error('Review version before switching')
fs.mkdirSync(dir,{recursive:true})
for(let file of [...names,'reader.js','style.css','LY.png','pdf.mjs','pdf.worker.mjs','cmaps']){
 if(file==='cmaps'){
  fs.mkdirSync(path.join(dir,file),{recursive:true})
  for(const item of fs.readdirSync(path.join(base,file)))fs.copyFileSync(path.join(base,file,item),path.join(dir,file,item))
 }else fs.copyFileSync(path.join(base,file),path.join(dir,file))
}
fs.copyFileSync(path.join(src,'licenses','PDFjs.txt'),path.join(dir,'PDFjs.txt'))
fs.copyFileSync(path.join(base,'platform-page.js'),path.join(app,'platform-page.js'))
fs.copyFileSync(path.join(base,'LY.png'),path.join(app,'avatar.png')) // 打包图标与界面 Logo 同图，仓库不重复存一份
const sha=Object.fromEntries([...names,'style.css','reader.js','LY.png','pdf.mjs','pdf.worker.mjs'].map(k=>[k,digest(path.join(base,k))]))
fs.writeFileSync(baseline,JSON.stringify({version:'0.4.37',names,sha,platform:digest(path.join(app,'platform-page.js'))},null,2))
fs.writeFileSync(dest,doc.replace('<script src=affields.js>','<script src="fflate.js"></script><script src=affields.js>').replace('<script>boot()','<script src="mac.js"></script><script>boot()'))
const {sha:expected,names:mods,platform}=JSON.parse(fs.readFileSync(baseline,'utf8'))
if(digest(path.join(app,'platform-page.js'))!==platform)throw Error('Platform adapter changed')
for(let [k,hash] of Object.entries(expected))if(digest(path.join(dir,k))!==hash)throw Error('Windows source changed: '+k)
if(!fs.existsSync(path.join(dir,'mac.js')))process.exit(0)
let inline=read(dest).replace('<link rel=stylesheet href=style.css>','')
 .replace('</title>',()=>'</title><style>'+read(path.join(dir,'style.css'))+'</style>')
 .replace(/<script src="?([\w-]+\.js)"?><\/script>/g,(_,f)=>'<script>\n'+read(path.join(dir,f)).replaceAll('src="LY.png"',()=>'src="data:image/png;base64,'+fs.readFileSync(path.join(dir,'LY.png')).toString('base64')+'"').replace(/<\/script/gi,'<\\/script')+'\n</script>')
 .replace('<body>',()=>'<body><script>window.macAssets='+JSON.stringify({reader:read(path.join(dir,'reader.js')),avatar:fs.readFileSync(path.join(dir,'LY.png')).toString('base64')})+'</script>')
inline=inline.replaceAll('url(LY.png)',()=> 'url(data:image/png;base64,'+fs.readFileSync(path.join(dir,'LY.png')).toString('base64')+')')
fs.writeFileSync(path.join(root,'LY-Mac-0.4.html'),inline)
console.log('verified',Object.keys(expected).length,'assets. Loaded',mods.length,'Windows modules')
