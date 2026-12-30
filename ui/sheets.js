'use strict'
const stylesCV=['经典单栏','紧凑校招','简洁黑白']
const sectionCV=/^(教育背景|教育经历|教育信息|专业技能|专业能力|技能与证书|项目经验|项目经历|社会实践|校园经历|实习经历|在校经历|实践经历|工作经历|相关经历|获奖情况|荣誉奖项|奖项与荣誉|证书与技能|语言能力|自我评价|个人简介|经历素材|求职意向|研究经历|科研经历|个人技能|核心优势|社团经历|校园实践|技能证书|主修课程|个人信息|志愿经历|其他信息)[：:]?$/
const sheetCss='.folio{display:block;background:white;font:11pt/1.56 "Microsoft YaHei",sans-serif;color:#202833;--cvaccent:#203a60;overflow-wrap:anywhere;text-align:left;white-space:pre-wrap;letter-spacing:0}.folio .l{padding:0;margin:0 0 1.8pt}.folio .t,.folio .h{font-weight:700;color:var(--cvaccent);break-after:avoid}.folio .t{font-size:18pt;text-align:center;margin-bottom:3pt}.folio .s{text-align:center;font-size:10pt;color:#384651}.folio .h{font-size:12.5pt;border-bottom:1px solid var(--cvaccent);margin:10pt 0 5pt;padding-bottom:2pt}.folio.f1{font-size:10pt;line-height:1.42;--cvaccent:#17635f}.folio.f1 .h{margin:6pt 0 3pt;border-bottom:0}.folio.f1 .s,.folio.f1 .t{text-align:left}.folio.f2{--cvaccent:#222;font-family:SimSun,"宋体",serif;line-height:1.68;color:black}.folio.f2 .s{color:black}.folio.f2 .h{font-family:"Microsoft YaHei",sans-serif;font-size:12pt}.folio .l.i{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:3pt 16pt;margin:4pt 0 6pt;padding:5pt 8pt;border-top:1px solid var(--cvaccent);border-bottom:1px solid #d7dee8;white-space:normal}.folio .l.i1{grid-template-columns:minmax(0,1fr)}.folio .kv{display:flex;gap:6pt;align-items:baseline;min-width:0}.folio .kv .k{color:var(--cvaccent);font-weight:700;white-space:nowrap}.folio .kv .v{color:#202833;overflow-wrap:anywhere}.folio.f1 .l.i{gap:1pt 10pt;margin:2pt 0 4pt;padding:3pt 6pt;border-color:#c8d6d4}.folio.f2 .l.i{border-top:1px solid #333;border-bottom:1px solid #333}.folio.f2 .kv .k{color:#000}.folio .l:empty:after{content:"\\00a0"}'
const infoKeys='姓名|性别|年龄|出生年月|民族|政治面貌|所在地|现居地|籍贯|电话|手机|联系方式|邮箱|电子邮箱|求职意向|意向岗位|意向城市|学历|毕业院校|专业|毕业时间|工作年限|微信号|个人主页|求职方向'
const infoKeyRe=new RegExp('^('+infoKeys+')[：:]?$')
function linesCV(text){
 let a=text.replace(/\r\n?/g,'\n').split('\n'),title=a[0].trim()&&a[0].length<32&&!sectionCV.test(a[0].trim())&&!/[@：:]|\d{6}/.test(a[0])
 let i=title?1:0,out=title?['t'+a[0]]:[]
 if(i<a.length&&/^（示例数据|^（示例[^）]*履历/.test(a[i].trim())){out.push('s'+a[i]);i++}
 let pairs=[],flush=()=>{for(let k=0;k<pairs.length;k+=2){let g=pairs.slice(k,k+2).map(([x,y])=>x+'\t'+y);out.push('i'+g.join('\t'))}pairs=[]}
 while(i<a.length){
  let k=a[i].trim()
  if(infoKeyRe.test(k)&&i+1<a.length){let v=a[i+1].trim();if(v&&!infoKeyRe.test(v)&&!sectionCV.test(v)&&v.length<=60){pairs.push([k,v]);i+=2;continue}}
  flush();out.push((sectionCV.test(k)?'h':'b')+a[i]);i++
 }
 flush();return out
}
function infoRow(l){
 let p=l.slice(1).split('\t'),n=Math.ceil(p.length/2)
 return '<div class="l i'+(n===1?' i1':'')+'">'+Array.from({length:n},(_,j)=>'<span class="kv"><span class="k">'+E(p[j*2]||'')+'</span><span class="v">'+E(p[j*2+1]||'')+'</span></span>').join('')+'</div>'
}
function folio(text,n=0){
 return '<style>'+sheetCss+'</style><section class="folio f'+Number(n)+'">'+linesCV(text).map(l=>l[0]==='i'?infoRow(l):'<div class="l '+l[0]+'">'+E(l.slice(1))+'</div>').join('')+'</section>'
}
function detached(name,text,layout,refresh=false){
 let html='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\';style-src \'unsafe-inline\'"><style>body{margin:0;background:#e6ebf2;padding:16px}.folio{margin:auto;padding:7.5%;max-width:177mm;min-height:90vh;box-shadow:0 3px 15px #24395d18}</style><body>'+folio(text,layout)+'</body></html>'
 return call(refresh?'refreshSheet':'sheet',JSON.stringify([name,html]))
}
function seeCV(k,layout=cv(k)?.layout||0){
 let c=cv(k);if(!c)return toast('找不到该版本。')
 let origin=cv(c.parent),j=job(c.job)
 let a='<p><b>'+E(c.name)+'</b>　'+E(j?jn(j):c.job?'岗位专版':'通用简历')+(origin?'　·　基于 '+E(origin.name):'')+'</p>'
 a+='<div class="line gap">'+stylesCV.map((x,i)=>B(x,"seeCV('"+c.id+"',"+i+")",layout===i?'sel':'')).join('')+'</div><div class="sheetBox gap">'+folio(c.text,layout)+'</div>'
 a+='<p class="mini">切换版式只重排文字。Word 和 PDF 另存到「我的简历」，不会更改原附件或自动上传。</p>'
 let more=[]
 if(c.file)more.push(L('另存导入原件',"call('copyOriginal','"+c.file.key+"')"))
 if(origin)more.push(L('与上一版对比',"compareCV('"+c.id+"','"+origin.id+"')"))
 more.push(L('独立预览',"openSheet('"+k+"',"+layout+")"),L('打印',"printCV('"+k+"',"+layout+")"),L('导出文字',"exportCV('"+k+"')"))
 a+='<div class="line gap">'+more.join('')+'</div>'
 modal('排版与导出 · '+c.name,a,B('保存 Word',"saveSheet('"+k+"',"+layout+",'docx')")+P('保存 PDF',"saveSheet('"+k+"',"+layout+",'pdf')"))
}
function openSheet(k,n){let c=cv(k);detached(c.name,c.text,n);closeD()}
function printCV(k,n=0){closeD();$('#paper').innerHTML=folio(cv(k).text,n);call('print')}
async function saveSheet(k,n,ext){
 if(window.printBusy||running)return
 let c=cv(k);if(!c)return
 if(/\[已隐藏\]|【隐私\d+】/.test(c.text))return toast('请先补回脱敏内容再导出。')
 let name=(demo()?'示例-':'')+c.name+'-'+stylesCV[n],space=db
 window.printBusy=true
 try{
 modal('正在生成文件','正在生成 '+E(name)+'。')
 $('dialog button').disabled=true
 let path
 if(ext==='docx')path=await call('docxOut',JSON.stringify([name,String(n),...linesCV(c.text)]))
 else{
 $('#paper').innerHTML=folio(c.text,n)
 await document.fonts.ready;await new Promise(resolve=>requestAnimationFrame(resolve))
 path=await call('pdf',name)
 }
 if(db!==space)return
 c.layout=n;c.outputs??={};c.outputs[ext]={leaf:path.split('\\').pop(),n:n,at:new Date().toISOString()}
 await save();go()
 modal('已保存 '+(ext==='pdf'?'PDF':'Word'),'<div class="well">'+E(path)+'</div><p>仅关联到「'+E(c.name)+'」。请上传前检查分页、联系方式和目标单位。</p>',B('返回预览',"seeCV('"+k+"')")+P('定位到文件',"revealCV('"+k+"','"+ext+"')"))
 }catch(e){modal('未能完成导出',E(e.message),B('返回',"seeCV('"+k+"')"))}
 finally{window.printBusy=false;$('#paper').innerHTML=''}
}
async function revealCV(k,ext){let f=cv(k)?.outputs?.[ext]
 if(!f)return toast('请先导出文件。')
 try{await call('revealCV',f.leaf)}catch(e){modal('附件需要重新确认',E(e.message),P('重新导出',"seeCV('"+k+"')"))}}
function filesFor(c){
 if(!c)return ''
 let a=Object.entries(c.outputs||{}).filter(([k])=>['pdf','docx'].includes(k)).map(([k,f])=>B('定位 '+(k==='pdf'?'PDF':'Word')+' · '+stylesCV[f.n],"revealCV('"+c.id+"','"+k+"')",'tiny'))
 if(c.file)a.push(B('定位导入原件',"call('open','"+c.file.key+"')",'tiny'))
 return '<div class="line gap">'+B('预览与导出',"seeCV('"+c.id+"')",'tiny')+a.join('')+'</div>'+(!a.length?'<p>这份文字稿还没有上传附件。</p>':'<p>仅定位到对应文件，请在官网自行核对并上传。</p>')
}
function compareCV(k,old){
 let c=cv(k),p=cv(old)
 if(!p||!c)return
 function diff(a,b,label,cls){
 let m=new Map()
 for(let x of b.text.split('\n'))m.set(x,(m.get(x)||0)+1)
 let parts=a.text.split('\n').map(x=>{let count=m.get(x)||0;if(count)m.set(x,count-1);return '<div class="'+(count?'':cls)+'">'+(E(x)||'<br>')+'</div>'})
 return '<h3>'+E(label+' · '+a.name)+'</h3><div class="cvDiff">'+parts.join('')+'</div>'
 }
 modal('对比简历内容',diff(p,c,'原稿','cut')+diff(c,p,'新版','added')+'<p>标出增删的行，原文顺序改变不会标记。</p>',B('返回新版',"seeCV('"+k+"')"))
}
