'use strict'
function listFor(j){
 let words=[...new Set([...(j?.role||'').match(/[\u4e00-\u9fa5]{2,}|[a-zA-Z]{2,}/g)||[],...(j?.jd||'').match(/Excel|Python|SQL|CAD|Java|财务|运营|审计|核算|会计|成本|报销|金融|设计|开发|数据|分析|采购|测试|电气|机械|研究|营销|销售|材料|策划|沟通/gi)||[]])]
 if(j?.role)for(let word of j.role.match(/财务|会计|审计|核算|运营|数据|分析|营销|开发|测试|销售|产品|技术|法务|人事|银行|管理|市场|行政/g)||[])words.push(word)
 return db.cvs.map((c,i)=>{
 let hits=[...new Set(words.filter(w=>(c.name+'\n'+c.text).toLowerCase().includes(w.toLowerCase())))]
 let rank=j&&j.id&&c.id===j.cv?4:(j&&j.id&&c.job===j.id)?3:!c.job?2:1
 return {c,hits,rank,i}
 }).sort((a,b)=>b.rank-a.rank||b.hits.length-a.hits.length||a.i-b.i)
}
function bindCV(k){
 let j=job(k);if(!j||j.status>=3)return toast('已投递的版本已锁定。')
 let sorted=listFor(j)
 modal('为本岗选择简历','<b>'+E(jn(j))+'</b><p>先列出本岗版本，再按岗位和简历的共同用词排列通用版。请自行核对内容。</p>'+sorted.map(({c,hits,rank})=>'<article>'+row('<strong>'+E(c.name)+'</strong>　'+T(rank===4?'正在使用':rank===3?'本岗专版':rank===2?'通用版':'其他岗位专版',rank===1?'gold':'muted'),L('预览',"detached(cv('"+c.id+"').name,cv('"+c.id+"').text,"+(c.layout||0)+")")+(rank!==4?B('选择',"setVersion('"+k+"','"+c.id+"')"):''))+'<p>'+E(hits.length?'共同用词　'+hits.slice(0,6).join('、'):'没有明显的共同用词')+'</p></article>').join(''),B('导入简历',"importFor('"+k+"')")+P('为本岗制作',"startEdit('"+k+"')"))
}
function setVersion(k,b,confirmed=false){
 let j=job(k),c=cv(b);if(!c||!j||j.status>=3)return toast('岗位状态已变，请重新选择。')
 if(c.job&&c.job!==k&&!confirmed)return modal('这是另一岗位的专版','<p>'+E(c.name)+' → '+E(jn(j))+'</p><p>请确认原文没有其他公司的名称或求职意向。</p>',B('重新选择',"bindCV('"+k+"')")+P('确认复用',"setVersion('"+k+"','"+b+"',true)"))
 if(j.cv!==b){delete j.platformCV;j.cv=b;j.checked=false;j.receipt='';j.status=1;j.rev=(j.rev||0)+1}
 db.editBases??={};db.editBases[k]=b;if(db.target===k)db.base=b;go()
}
function importFor(k){if(demo())return newCV();startEdit(k);importDoc()}
function editScope(){return db.target||'general'}
function startEdit(k='',base=''){
 if(busy())return
 let j=job(k)
 if(k&&(!j||j.status>=3))return toast('该岗位不可修改，已投版本请在看板查看。')
 db.target=k;db.dir='';db.editBases??={}
 let remembered=cv(db.editBases[editScope()]),chosen=cv(base)||remembered||cv(j?.cv)||listFor(j).find(o=>o.rank>1)?.c
 db.base=chosen?.id||'';db.editBases[editScope()]=db.base;go('edit')
}
function normalizeStudio(){
 if(db.target&&(!job(db.target)||job(db.target).status>=3)){db.target='';db.base=listFor(null).find(x=>!x.c.job)?.c.id||''}
 db.editBases??={}
 let k=editScope(),j=job(db.target)
 if(Object.hasOwn(db.editBases,k)){
 let old=cv(db.editBases[k]);db.base=old?.id||cv(j?.cv)?.id||listFor(j).find(o=>o.rank>1)?.c.id||''
 }else if(j)db.base=cv(j.cv)?.id||listFor(j).find(o=>o.rank>1)?.c.id||''
 db.editBases[k]=db.base
}
function baseCV(){
 if(!cv(db.base))db.base=page==='edit'?listFor(job(db.target)).find(x=>x.rank>1)?.c.id||'':db.cvs[0]?.id
 return cv(db.base)
}
function editFrom(b){
 let c=cv(b)
 if(c?.job&&c.job!==db.target&&!confirm('这是其他岗位的专版。确认要以这份简历为底稿吗？'))return go()
 db.dir='';db.base=b;db.editBases[editScope()]=b;go()
}
function studioKey(){return (db.dir?'dir:'+db.dir:editScope())+'_'+(db.base||'empty')}
function draftList(){return db.cvDrafts??={}}
function studioLaunch(blank=false,manual=false){
 let c=baseCV(),j=job(db.target),g=profileGoal(),p=db.profile,key=studioKey()
 let d=draftList()[key]
 if(!d){
 let from=manual?c:null,contact=[p.手机号,p.邮箱].filter(Boolean).join('　|　')
 let ed=[g.school||p.毕业院校,g.edu||p.学历,g.major||p.专业,g.grad?g.grad+'届':p.毕业时间].filter(Boolean).join('　')
 let heading=[p.姓名,contact,j?.role?'求职意向：'+j.role:'',ed?'教育背景\n'+ed:''].filter(Boolean).join('\n')
 let text=from?from.text:[heading,!blank&&materialText()?'相关经历\n'+materialText():''].filter(Boolean).join('\n')
 d=draftList()[key]={name:versionName(j),text,source:from?.id,rev:j?.rev,mode:from?'手动修改':'新建简历'}
 }
 if(j&&d.rev!==j.rev)return modal('目标岗位已变动','草稿仍在本机，请先核对新的岗位要求。'+area('保留的草稿','previous',d.text,9),B('返回','closeD()')+P('按当前岗位继续','resumeChangedDraft()'))
 showDraft()
}
function resumeChangedDraft(){let d=draftList()[studioKey()];d.rev=job(db.target)?.rev;d.text=v('previous');showDraft()}
function versionName(j){
 let stem=j?jn(j):'通用简历',i=1
 while(db.cvs.some(x=>x.name===stem+' V'+i))i++
 return stem+' V'+i
}
let editorTimer
function showDraft(){
 let d=draftList()[studioKey()],j=job(db.target)
 modal(d.mode+' · '+(j?jn(j):'通用版'),field('另存为','draftTitle',d.name)+
 '<div class="line gap">'+B('插入素材','insertStory()','tiny')+B('添加栏目','addSection()','tiny')+B('独立预览','draftPreview()','tiny','file')+'</div>'+
 area('正文 · 在本机自动保留草稿','draftText',d.text,12)+'<p class="mini" id="draftTips"></p><label><input id="draftCheck" type=checkbox> 已核对个人经历、数字和联系方式</label>',
 L('放弃草稿','abandonDraft()')+B('稍后继续','go()')+P(j?'保存并用于本岗':'保存新版本','commitDraft()'))
 $('#draftTitle').oninput=$('#draftText').oninput=()=>{rememberDraft();$('#draftCheck').checked=false}
 rememberDraft()
}
function rememberDraft(){
 let d=draftList()[studioKey()];d.text=$('#draftText').value;d.name=v('draftTitle')
 $('#draftTips').textContent=localCheck(d.text)
 clearTimeout(editorTimer);editorTimer=setTimeout(()=>{save();if($('#draftText'))draftPreview(true)},220)
}
function localCheck(text){
 let notes=[]
 if(!/@|1\d{10}/.test(text))notes.push('核对联系方式')
 if(!/大学|学院|学校|教育/.test(text))notes.push('检查教育信息')
 if(/待补|待确认|XX|占位|已隐藏|【隐私\d+】/.test(text))notes.push('检查占位内容')
 return text.length+' 字　'+(notes.length?notes.join(' · '):'请核对事实和岗位要求')
}
function draftPreview(refresh=false){let d=draftList()[studioKey()];return detached(d.name,d.text,cv(d.source)?.layout||0,refresh)}
function insertAt(text){
 let el=$('#draftText'),i=el.selectionStart,pre=el.value.slice(0,i),post=el.value.slice(el.selectionEnd)
 let s=(pre&&!pre.endsWith('\n')?'\n':'')+text+'\n'
 el.setRangeText(s,i,el.selectionEnd,'end');el.focus();$('#draftCheck').checked=false;rememberDraft()
}
function insertStory(){
 let list=(db.materials||[]).map(x=>x.text).concat((db.stories||[]).map(x=>x.text))
 if(!list.length)return toast('还没有确认的经历。可直接手写，或到简历定位补充素材。')
 pickerCV(list)
}
function addSection(){pickerCV(['教育背景','实习经历','校园经历','项目经历','技能与证书','荣誉奖项','自我评价'])}
function pickerCV(list){
 let old=$('#insertChoices');if(old)old.remove()
 let panel=document.createElement('div');panel.id='insertChoices';panel.className='well'
 list.forEach(x=>{let b=document.createElement('button');b.className='tiny';b.textContent=x.slice(0,48);b.onclick=()=>{insertAt(x);panel.remove()};panel.append(b)})
 $('#draftText').parentElement.before(panel)
}
function abandonDraft(){if(confirm('丢弃这一份未定稿内容？已保存的简历不会改变。')){delete draftList()[studioKey()];go()}}
function commitDraft(){
 let j=job(db.target),d=draftList()[studioKey()]
 if(!v('draftTitle')||!v('draftText')||!$('#draftCheck').checked)return toast('填写名称和正文，核对后勾选确认。')
 if(db.cvs.some(x=>x.name===v('draftTitle')))return toast('已有同名版本，请更换名称。')
 if(db.target&&(!j||j.status>=3||j.rev!==d.rev))return toast('岗位已变化，草稿仍保留。')
 if(/\[已隐藏\]|【隐私\d+】/.test(v('draftText')))return toast('请补回脱敏内容。')
 let x={id:id(),name:v('draftTitle'),text:v('draftText'),job:j?.id,parent:d.source,layout:cv(d.source)?.layout||0};if(d.dir)x.dir=d.dir
 delete draftList()[studioKey()];saveVersion(x,j)
}
function saveVersion(x,j){
 db.cvs.unshift(x);db.base=x.id;db.dir='';db.editBases??={};db.editBases[editScope()]=x.id
 if(j){delete j.platformCV;j.cv=x.id;j.rev=(j.rev||0)+1;j.status=1;j.receipt='';j.checked=false}
 go('edit')
 modal('已保存新版本','<div class="well">'+E(x.name)+'</div><p>'+(j?'已用于 '+E(jn(j))+'，其他岗位保持原版。':'已加入简历库，未变更看板选版。')+'请预览并生成上传附件。</p>',
 (x.parent?L('对比修改',"compareCV('"+x.id+"','"+x.parent+"')"):'')+(j?B('加入网申队列',"enqueue(['"+j.id+"'])"):B('继续修改','closeD()'))+P('排版与导出',"seeCV('"+x.id+"')"))
}
function startDirectionEdit(dir){
 if(busy())return
 db.target='';db.dir=dir
 let c=baseCV()||listFor(null).find(x=>x.rank>1)?.c;db.base=c?.id||''
 let arr=draftList(),d=arr[studioKey()]
 if(!d){
  let g=profileGoal(),p=db.profile
  let head=[p.姓名,'求职意向：'+dir,[g.school||p.毕业院校,g.edu||p.学历,g.major||p.专业,g.grad?g.grad+'届':p.毕业时间].filter(Boolean).join('　')].filter(Boolean).join('\n')
  let text=c?c.text:[head,materialText()?'相关经历\n'+materialText():''].filter(Boolean).join('\n')
  let name=dir+'方向版',i=1;while(db.cvs.some(x=>x.name===name+' V'+i))i++
  d=arr[studioKey()]={name:name+' V'+i,text,source:c?.id,mode:'方向版制作',dir}
 }
 showDraft()
}
function dirVersionBar(){
 if(!db.directions?.length)return ''
 return card('<h2>定位方向 → 建议简历版本</h2><p class="mini">按「简历定位」勾选的方向，每个方向做一版。做完会进入下方版本库；投递时按岗位选版，同一份档案不用反复填。</p><div class="chips">'+
  db.directions.map(d=>{let done=db.cvs.find(c=>c.dir===d[0]);return done
   ?'<button type="button" class="chip on" data-id="'+E(done.id)+'" onclick="editFrom(this.dataset.id)">'+E(d[0])+' · 已有版本</button>'
   :'<button type="button" class="chip" data-dir="'+E(d[0])+'" onclick="startDirectionEdit(this.dataset.dir)">+ 做「'+E(d[0])+'」版</button>'}).join('')+'</div>')
}
function cvLibrary(cur){
 if(!db.cvs.length)return ''
 return card(row('<h2>版本库 · '+db.cvs.length+' 份</h2>',L('管理全部',"go('me')"))+'<div class="verGrid">'+db.cvs.map(x=>{
  let tag=x.job?'岗位专版':x.dir?'方向版':'通用版'
  return '<article class="verItem'+(x.id===cur.id?' sel':'')+'"><b>'+E(x.name)+'</b><p class="mini">'+E(tag)+' · '+x.text.length+' 字</p><div class="line">'+B(x.id===cur.id?'正在调整':'切换调整',"editFrom('"+x.id+"')",'tiny')+B('排版','seeCV(\''+x.id+'\')','tiny')+'</div></article>'}).join('')+'</div>')
}
function revise(){
 let c=baseCV(),j=job(db.target),d=draftList()[studioKey()]
 let heading=title('简历制作','定位选方向 → 按方向起稿 → 所有版本都在这里切换和单独调整。定稿可直接排版导出。',L('我的版本 →',"go('me')")+B('导入简历','importDoc()','','plus')+B(d?'继续草稿':'新建简历','studioLaunch(false)','sel'))
 let scope='<label>投递目标<select id="editJob" onchange="db.dir=\'\';startEdit(this.value)">'+opt('','通用版 · 暂不指定岗位',db.target||'')+db.board.filter(x=>x.status<3).map(x=>opt(x.id,jn(x),db.target)).join('')+'</select></label>'
 let source='<label>修改底稿<select id="editBase" onchange="editFrom(this.value)">'+(!c?opt('','请选择或新建简历',''):'')+listFor(j).map(({c:x})=>opt(x.id,x.name+(x.dir?' · 方向版':'')+(x.job&&x.job!==j?.id?' · 其他岗位专版':''),c?.id)).join('')+'</select></label>'
 let header='<div class="two cvToolbar">'+scope+source+'</div>'
 if(j)header+='<div class="cvJD">'+row('<strong>'+E(jn(j))+'</strong>　'+E(j.cv?'看板已选 '+(cv(j.cv)?.name||'待核对'):'看板未选版'),L('查看岗位要求',"detail('"+j.id+"')"))+'</div>'
 let bar=dirVersionBar()
 if(!c)return heading+header+bar+empty(d?'有一份未完成的草稿':'从你的经历开始',d?'切换板块不会丢失输入。':'已有简历可直接导入，也可以用已确认的档案和素材起稿。',P(d?'继续草稿':db.materials?.length?'用素材起稿':'创建简历','studioLaunch(false)')+B('导入简历','importDoc()')+L('让 AI 帮我梳理经历',"go('position')"))
 let review=db.reviews[scopeKey()]
 let left=card(row('<h2>'+E(c.name)+'</h2>',L('独立预览','previewLive()')+B('排版与导出',"seeCV('"+c.id+"')",'sel'))+'<div class="sheetBox editPaper gap">'+folio(c.text,c.layout||0)+'</div>'+row('<small>'+E(localCheck(c.text))+'</small>',c.parent?L('与上一版对比',"compareCV('"+c.id+"','"+c.parent+"')"):''))
 let right=card(row('<h2>修改内容</h2>',B(d?'继续草稿':'手动修改','studioLaunch(false,true)','tiny'))+editControls(c,j,review)+(!review?'<div class="divider"></div><h3>不用 AI 也能完成</h3><p>保留原文，选择版式后导出可编辑的 Word 或 PDF。</p>'+L('直接排版 →',"seeCV('"+c.id+"')"):''))
 return heading+header+bar+cvLibrary(c)+'<div class="split cvStudio">'+left+right+'</div>'
}
function retainReview(){
 let el=$('#after'),t=db.reviews[scopeKey()]
 if(!el||!t)return
 el.oninput=()=>{t.out=el.value;$('#confirm').checked=false;clearTimeout(editorTimer);editorTimer=setTimeout(()=>{save();if(page==='edit'&&$('#after')===el)previewLive(true)},220)}
}

// 对方在平台索要简历时选哪一份：只有 1 份直接发；多份按本岗匹配，匹配不出唯一一份则不发（交本人）
function pickReplyResume(j){
 let list=db.cvs||[];if(!list.length)return null;if(list.length===1)return list[0]
 if(!j)return null
 let ranked=listFor(j),top=ranked[0],second=ranked[1]
 if(!top)return null
 if(top.rank>=3)return top.c
 if(top.hits.length&&(!second||second.hits.length<top.hits.length))return top.c
 let role=String(j.role||'')
 if(top.c.dir&&role.includes(top.c.dir)&&!(second?.c.dir&&role.includes(second.c.dir)))return top.c
 if(top.c.name&&role.length>=2&&top.c.name.includes(role)&&!(second?.c.name&&second.c.name.includes(role)))return top.c
 return null
}
