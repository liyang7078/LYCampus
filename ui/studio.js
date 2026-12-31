'use strict'
let cvFilter='all',cvDir='',cvUse='',cvQuery='',cvTodoMore=false,cvInboxItems=[],cvInboxPick='';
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
 modal('为本岗选择简历','<b>'+E(jn(j))+'</b><p>先列出本岗版本，再按岗位和简历的共同用词排列通用版。请自行核对内容。</p>'+sorted.map(({c,hits,rank})=>'<article>'+row('<strong>'+E(c.name)+'</strong>　'+T(rank===4?'正在使用':rank===3?'本岗专版':rank===2?'通用版':'其他岗位专版',rank===1?'gold':'muted'),L('预览',"detached(cv('"+c.id+"').name,cv('"+c.id+"').text,"+(c.layout||0)+")")+(rank!==4?B('选择',"setVersion('"+k+"','"+c.id+"')"):''))+'<p>'+E(hits.length?'共同用词　'+hits.slice(0,6).join('、'):'没有明显的共同用词')+'</p></article>').join(''),B('导入简历',"importFor('"+k+"')")+P('复制定制指令',"cvCmdDialog('"+k+"')"))
}
function setVersion(k,b,confirmed=false){
 let j=job(k),c=cv(b);if(!c||!j||j.status>=3)return toast('岗位状态已变，请重新选择。')
 if(c.job&&c.job!==k&&!confirmed)return modal('这是另一岗位的专版','<p>'+E(c.name)+' → '+E(jn(j))+'</p><p>请确认原文没有其他公司的名称或求职意向。</p>',B('重新选择',"bindCV('"+k+"')")+P('确认复用',"setVersion('"+k+"','"+b+"',true)"))
 if(j.cv!==b){delete j.platformCV;j.cv=b;j.checked=false;j.receipt='';j.status=1;j.rev=(j.rev||0)+1}
 db.editBases??={};db.editBases[k]=b;if(db.target===k)db.base=b;if(typeof ledgerTouch==='function')ledgerTouch();go()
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
 x.updatedAt=x.updatedAt||new Date().toISOString();db.cvs.unshift(x);db.base=x.id;db.dir='';db.editBases??={};db.editBases[editScope()]=x.id
 if(j){delete j.platformCV;j.cv=x.id;j.rev=(j.rev||0)+1;j.status=1;j.receipt='';j.checked=false;if(typeof ledgerTouch==='function')ledgerTouch()}
 go('edit')
 modal('已保存新版本','<div class="well">'+E(x.name)+'</div><p>'+(j?'已用于 '+E(jn(j))+'，其他岗位保持原版。':'已加入简历库，未变更看板选版。')+'请预览并生成上传附件。</p>',
 (x.parent?L('对比修改',"compareCV('"+x.id+"','"+x.parent+"')"):'')+(j?B('加入网申队列',"enqueue(['"+j.id+"'])"):B('继续修改','closeD()'))+P('排版与导出',"seeCV('"+x.id+"')"))
}
/* ---------- 0.4.70 · 简历管理：版本库 + 待定制队列 + 定制指令 + 新简历识别 ---------- */
function cvKind(c){return c.job?'job':c.dir?'dir':'general'}
function cvKindName(c){return c.job?'岗位专版':c.dir?'方向版':'通用版'}
function cvTime(v){if(!v)return '—';let d=new Date(v);if(isNaN(d.getTime()))return '—';let p=n=>String(n).padStart(2,'0');return p(d.getMonth()+1)+'-'+p(d.getDate())+' '+p(d.getHours())+':'+p(d.getMinutes())}
function cvPages(c){return Math.max(1,Math.ceil(String(c.text||'').length/1100))}
function cvUsedJobs(c){return (db.board||[]).filter(j=>j.cv===c.id)}
function cvCompanyKey(name){
 let s=String(name||'').replace(/[（(].*$/,'').replace(/股份有限责任公司|有限责任公司|股份有限公司|有限公司|集团有限公司|集团|公司|研究院|研究所|中心/g,'').trim()
 return s.slice(0,8)||'岗位'
}
function cvRoleKey(role){return String(role||'').replace(/[\\/:*?"<>|\s（）()]+/g,'_').replace(/_+/g,'_').replace(/^_+|_+$/g,'').slice(0,20)||'岗位'}
function cvCmdStem(j){return '定制简历_'+cvCompanyKey(j.company)+'_'+cvRoleKey(j.role)}
function cvOutState(c){
 let o=c.outputs||{},keys=['pdf','docx'].filter(k=>o[k])
 if(!keys.length)return {text:'未导出',warn:false}
 let at=Math.max.apply(null,keys.map(k=>o[k].at?new Date(o[k].at).getTime():0))
 let stale=at>0&&c.updatedAt&&new Date(c.updatedAt).getTime()>at
 return {text:'已导出 '+keys.map(k=>k==='pdf'?'PDF':'Word').join(' / '),warn:stale}
}
function cvContactWarn(c){
 let s=String(c.text||''),p=db.profile||{},out=[]
 let mail=String(p.邮箱||'').trim();if(mail&&/@/.test(s)&&!s.includes(mail))out.push('邮箱')
 let ph=String(p.手机号||'').trim();if(/^1\d{10}$/.test(ph)){let m=s.match(/1[3-9]\d{9}/g)||[];if(m.length&&!m.includes(ph))out.push('手机号')}
 return out.join('、')
}
function cvIntent(j){let n=Number(j.track&&j.track.intent);return Number.isFinite(n)?n:0}
function cvDueDays(j){
 let m=String(j.due||'').trim().match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/)
 if(!m)return null
 let t=new Date(+m[1],+m[2]-1,+m[3]).getTime();if(isNaN(t))return null
 let now=new Date(),today=new Date(now.getFullYear(),now.getMonth(),now.getDate()).getTime()
 return Math.round((t-today)/86400000)
}
function cvTodoList(){
 let cvs=db.cvs||[],out=[]
 for(let j of db.board||[]){
  if(j.status>=3)continue
  if(cvs.some(c=>c.job===j.id))continue
  let it=cvIntent(j),pass=/资格初筛通过/.test(j.match||''),dd=cvDueDays(j),near=dd!=null&&dd>=0&&dd<=7
  if(!(it>=4||pass||near))continue
  let lf=listFor(j),hits=lf.length?lf[0].hits.length:0
  out.push({j:j,it:it,pass:pass,near:near,dd:dd,hits:hits})
 }
 out.sort((a,b)=>b.it-a.it||(b.pass?1:0)-(a.pass?1:0)||b.hits-a.hits||((a.dd==null?999:a.dd)-(b.dd==null?999:b.dd)))
 return out
}
function cvSetKey(id){
 let j=job(id);if(!j)return toast('岗位已不在看板里。')
 j.track??={};j.track.intent='5'
 if(typeof ledgerTouch==='function')ledgerTouch()
 save();go();toast('已标为重点：'+jn(j))
}
function cvTodoRow(r){
 let j=r.j,c=j.cv?cv(j.cv):null,ask=j.cvAsk,hasCvs=(db.cvs||[]).length>0
 let tags=''
 if(r.it>=4)tags+=T('意向度 '+r.it,'gold')
 if(r.pass)tags+=T('初筛通过','green')
 if(r.near)tags+=T(r.dd===0?'今天截止':'截止 '+String(j.due||'').slice(5),'gold')
 if(r.hits)tags+=T('共同用词 '+r.hits,'muted')
 let now=c?(c.name+'（'+cvKindName(c)+'）'):'未选简历'
 let acts=''
 if(hasCvs)acts+=B(ask?'查看指令':'复制定制指令',"cvCmdDialog('"+j.id+"')",'tiny','file')
 if(r.it<4)acts+=B('设为重点',"cvSetKey('"+j.id+"')",'tiny')
 acts+=L('去看板',"go('board')")
 return '<div class="cvTodoRow"><div class="cvTodoMain"><div class="line"><b>'+E(jn(j))+'</b>'+(j.city?T(j.city,'muted'):'')+tags+'</div><div class="line mini"><small>现用：'+E(now)+'</small>'+(ask&&hasCvs?T('指令已复制 '+cvTime(ask.at)+' · 待导入','green'):'')+'</div></div><div class="line cvTodoActs">'+acts+'</div></div>'
}
function cvTodoInner(){
 let list=cvTodoList(),all=db.board||[],hasCvs=(db.cvs||[]).length>0
 let right=(hasCvs&&list.length>8&&!cvTodoMore)?L('展开全部 '+list.length+' 个','cvTodoMore=true;go()'):''
 let head=row('<div class="line"><h2>待定制（'+list.length+'）</h2><small>重点 / 高匹配岗位还没有本岗定制版</small></div>',right)
 if(!hasCvs)return head+'<div class="cvTodoNone">还没有简历：先导入，或去技能库生成一份基础版，才能做岗位定制。</div><div class="line gap">'+P('导入简历','importDoc()')+B('去技能库',"go('skills')")+'</div>'
 if(!list.length)return head+'<div class="cvTodoNone">还没有重点岗位。在看板给 1–5 个岗位标上意向度 4–5，这里会帮你盯它们的定制版。</div>'
 let noIntent=!all.some(j=>cvIntent(j)>=1)
 let hint=noIntent?'<p class="mini cvTodoHint">还没有标重点：先在看板给 3–5 个岗位标意向度 4–5；下面先按初筛通过和临期截止排。</p>':''
 return head+hint+list.slice(0,cvTodoMore?list.length:8).map(cvTodoRow).join('')
}
function cvBarInner(){
 let cvs=db.cvs||[],b=db.board||[]
 let usedJobs=b.filter(j=>j.cv).length
 let unbound=cvs.filter(c=>!b.some(j=>j.cv===c.id)).length
 let noCV=b.filter(j=>j.status<3&&!j.cv).length
 let miss=0;try{if(typeof afStats==='function'&&typeof afData!=='undefined'&&afData)miss=afStats().miss}catch(e){}
 let a=[T('共 '+cvs.length+' 份'),T('已绑 '+usedJobs+' 岗'),T('未绑定 '+unbound+' 份')]
 let tail=[]
 if(noCV)tail.push(L('在投岗位未选简历 '+noCV+' 个 →',"go('board')"))
 if(miss)tail.push(L('网申档案必填缺 '+miss+' 项 →',"go('afprofile')"))
 return '<div class="line cvBarL">'+a.join('')+'</div>'+(tail.length?'<div class="line cvBarR">'+tail.join('')+'</div>':'')
}
function cvFiltered(){
 let q=String(cvQuery||'').trim().toLowerCase()
 return (db.cvs||[]).filter(c=>{
  if(cvFilter!=='all'&&cvKind(c)!==cvFilter)return false
  if(cvDir&&String(c.dir||'')!==cvDir)return false
  if(cvUse==='used'&&!cvUsedJobs(c).length)return false
  if(cvUse==='unused'&&cvUsedJobs(c).length)return false
  if(q&&!((c.name||'')+' '+(c.text||'')).toLowerCase().includes(q))return false
  return true
 })
}
function cvCardHtml(c){
 let kind=cvKind(c),used=cvUsedJobs(c),out=cvOutState(c),warn=cvContactWarn(c)
 let bind=used.length?('绑定 '+used.length+' 个岗位：'+E(used.map(j=>jn(j)).join('、'))):'<span class="cvUnbound">未绑定岗位 · 去投递看板选版</span>'
 let acts=L('预览',"detached(cv('"+c.id+"').name,cv('"+c.id+"').text,"+(c.layout||0)+")")+B('排版与导出',"seeCV('"+c.id+"')",'tiny')+B('改字',"cvEditText('"+c.id+"')",'tiny')+B('删除',"delCVVersion('"+c.id+"')",'tiny')
 return '<article class="cvCard"><div class="row cvCardHead"><b class="cvName">'+E(c.name)+'</b>'+T(cvKindName(c)+(c.dir?' · '+c.dir:''),kind==='job'?'green':kind==='dir'?'gold':'muted')+'</div>'+
  '<p class="cvBind">'+bind+'</p>'+
  '<p class="mini cvInfo">'+String(c.text||'').length+' 字 · 约 '+cvPages(c)+' 页 · '+E(stylesCV[c.layout||0]||stylesCV[0])+' · 更新 '+cvTime(c.updatedAt)+'</p>'+
  '<p class="mini cvOut'+(out.warn?' stale':'')+'">'+E(out.text)+(out.warn?'（早于最近修改，建议重新导出）':'')+(warn?'　·　联系方式与网申档案不一致（'+E(warn)+'）':'')+'</p>'+
  '<div class="line cvActs">'+acts+'</div></article>'
}
function cvCardsInner(){
 let list=cvFiltered()
 if(!list.length)return '<p class="mini cvNoMatch">没有符合条件的版本。'+(cvQuery?'　清空搜索可看全部。':'')+'</p>'
 return '<div class="cvGrid">'+list.map(cvCardHtml).join('')+'</div>'
}
function cvEditText(id){let c=cv(id);if(!c)return toast('找不到该版本。');if(busy())return;let j=c.job?job(c.job):null;db.target=(j&&j.status<3)?j.id:'';db.dir='';db.base=id;studioLaunch(false,true)}
function cvFilterSet(k){cvFilter=k;if(typeof busy==='function'&&busy())return;go()}
function cvDirSet(k){cvDir=String(k||'');if(typeof busy==='function'&&busy())return;go()}
function cvUseSet(k){cvUse=String(k||'');if(typeof busy==='function'&&busy())return;go()}
function cvSearchSet(val){cvQuery=val;if(!(db.cvs||[]).length)return;let el=$('#cvList');if(el)el.innerHTML=cvCardsInner()}
function cvInboxJob(name){
 let key=String(name||'').replace(/\.\w+$/,'').replace(/^定制简历[_-]?/,'').split(/[_-]/)[0]||''
 if(!key)return []
 return (db.board||[]).filter(j=>{
  let c=String(j.company||''),ck=cvCompanyKey(c)
  return c.includes(key)||ck===key||(ck.length>1&&(ck.includes(key)||key.includes(ck)))
 })
}
function cvInboxHtml(){
 if(!cvInboxItems.length)return ''
 return cvInboxItems.map((f,i)=>{
  let hits=cvInboxJob(f.name)
  let label=hits.length===1?'导入并绑定：'+cvCompanyKey(hits[0].company):'导入并绑定'
  return '<div class="cvInboxRow"><div class="line"><b>发现新简历：'+E(f.name)+'</b>'+T(cvTime(f.mtime),'muted')+(hits.length>1?'<small>认到 '+hits.length+' 个候选岗位</small>':'')+'</div><div class="line">'+P(label,"cvInboxGo("+i+")")+B('忽略',"cvInboxSkip("+i+")",'tiny')+'</div></div>'
 }).join('')
}
function cvInboxGo(i){let f=cvInboxItems[i];if(f)cvInboxImport(f.name)}
function cvInboxSkip(i){
 let f=cvInboxItems[i];if(!f)return
 db.inboxSkip??={};db.inboxSkip[f.name+'|'+f.mtime]=1
 cvInboxItems.splice(i,1);save();if(page==='edit')cvInboxRepaint()
}
function cvInboxRepaint(){
 let a=$('#cvInbox');if(a)a.innerHTML=cvInboxHtml()
 let b=$('#cvBar');if(b)b.innerHTML=cvBarInner()
 let c=$('#cvTodo');if(c)c.innerHTML=cvTodoInner()
}
async function cvInboxLoad(){
 if(demo()||host.lab||page!=='edit')return
 if(typeof afData!=='undefined'&&!afData){try{let r=await call('profileGet');afData=r?JSON.parse(r):{}}catch(e){}}
 try{
  let r=await call('cvInbox')||[]
  let skip=db.inboxSkip||{},cvs=db.cvs||[]
  cvInboxItems=(Array.isArray(r)?r:[]).filter(f=>{
   if(skip[f.name+'|'+f.mtime])return false
   if(cvs.some(c=>c.srcFile===f.name))return false
   let hits=cvInboxJob(f.name)
   return hits.length>0&&hits.some(j=>j.cvAsk&&j.cvAsk.at&&Number(f.mtime)>=Number(j.cvAsk.at)-2000)
  })
 }catch(e){cvInboxItems=[]}
 if(page==='edit')cvInboxRepaint()
}
function cvInboxImport(name){
 let hits=cvInboxJob(name)
 if(!hits.length)return toast('认不到这个文件名对应的岗位，请用「导入简历」手动导入。')
 if(hits.length===1)return cvInboxBind(name,hits[0].id)
 cvInboxPick=name
 modal('这份定制简历绑到哪个岗位？','<p>文件名「'+E(name)+'」能对上 '+hits.length+' 个看板岗位，请选一个。</p><label>绑定岗位<select id="cvInboxSel">'+hits.map(j=>opt(j.id,jn(j),'')).join('')+'</select></label>',B('取消','closeD()')+P('导入并绑定','cvInboxBindPick()'))
}
function cvInboxBindPick(){let k=v('cvInboxSel');closeD();if(cvInboxPick)cvInboxBind(cvInboxPick,k)}
async function cvInboxBind(name,jid){
 let j=job(jid);if(!j)return toast('岗位已不在看板里。')
 let f=null;try{f=await call('resumeTake','3|'+name)}catch(e){return toast(e.message)}
 if(!f)return
 let text='';try{text=String(await cvTextOf(f)).trim()}catch(e){}
 if(!text)return toast('没读到文字，请用「导入简历」打开核对正文。')
 let c={id:id(),name:name.replace(/\.\w+$/,''),text:text,file:f,job:j.id,updatedAt:new Date().toISOString(),srcFile:name}
 let stem=c.name,k=2;while(db.cvs.some(x=>x.name===c.name))c.name=stem+'（'+(k++)+'）'
 db.cvs.unshift(c);db.base=c.id
 delete j.platformCV;j.cv=c.id;j.checked=false;j.rev=(j.rev||0)+1;delete j.cvAsk
 await save();if(typeof ledgerTouch==='function')ledgerTouch()
 go('edit');toast('已导入并绑定：'+c.name+' → '+jn(j))
}
function cvCmdDialog(k){
 if(demo())return toast('示例空间不保存个人资料。')
 let j=job(k);if(!j)return toast('岗位已不在看板里。')
 if(!(db.cvs||[]).length)return toast('还没有简历：先导入一份基础版。')
 let list=listFor(j)
 let opts=list.map(o=>opt(o.c.id,o.c.name+' · '+(o.rank===4?'本岗在用':o.rank===3?'本岗专版':o.rank===2?'通用版':'其他岗位专版'),'')).join('')
 modal('复制定制指令 · '+jn(j),
  '<p>把下面的指令粘到你自己的 AGENT（WorkBuddy / CodeBuddy / Codex…）执行。只按岗位调整重点与措辞，不改事实；新版本落到考生工作目录的「求职材料」，回到这里会自动提示导入。</p>'+
  '<label>底稿<select id="cvCmdBase" onchange="cvCmdPreview(\''+j.id+'\')">'+opts+'</select></label>'+
  '<label>将要复制的指令<textarea id="cvCmdText" rows="15" readonly></textarea></label>'+
  '<p class="mini">底稿会另存一份到 求职材料/_工作台底稿/，指令里带绝对路径，AGENT 不用去翻工作台数据。</p>',
  B('取消','closeD()')+P('复制指令','cvCmdCopy(\''+j.id+'\')'))
 cvCmdPreview(j.id)
}
function cvBaseFileName(j,c){return cvCompanyKey(j.company)+'_'+cvRoleKey(j.role)+'_'+String(c.name||'版本').replace(/[\\/:*?"<>|\s]/g,'_').slice(0,24)+'.md'}
function cvCommand(j,c,absPath,outDir,stem){
 let arr=[];arr.push('用 LYSKILL-resume 技能，按下面的岗位 JD 把简历改成这个岗位的定制版。');arr.push('')
 arr.push('目标岗位：'+[j.company,j.role,j.city].filter(Boolean).join(' · '))
 let due=String(j.due||'').trim();if(/^\d{4}[-/.年]\d{1,2}[-/.月]\d{1,2}日?$/.test(due))arr.push('截止：'+due)
 if(/^https?:\/\//i.test(String(j.url||'').trim()))arr.push('投递链接：'+String(j.url).trim())
 arr.push('')
 let jd=String(j.jd||'').trim()
 if(jd){arr.push('岗位 JD：');arr.push(jd)}else arr.push('JD 我还没贴，缺什么先问我。')
 arr.push('')
 arr.push('底稿：'+absPath);arr.push('输出目录：'+outDir);arr.push('文件名：'+stem)
 return arr.join('\n')
}
function cvCmdPreview(jid){
 let j=job(jid),c=cv(v('cvCmdBase')),ta=$('#cvCmdText');if(!j||!c||!ta)return
 let wd=(typeof syncState!=='undefined'&&syncState&&syncState.workdir)?syncState.workdir:'（考生工作目录）'
 ta.value=cvCommand(j,c,wd+'\\求职材料\\_工作台底稿\\'+cvBaseFileName(j,c),wd+'\\求职材料\\',cvCmdStem(j))
}
async function cvCmdCopy(jid){
 let j=job(jid),c=cv(v('cvCmdBase'));if(!j||!c)return toast('请选择底稿。')
 let r=null
 try{r=await call('cvBaseFile',JSON.stringify({name:cvBaseFileName(j,c),text:c.text||''}))}catch(e){return toast('底稿写入失败：'+e.message)}
 if(!r||!r.path)return toast('底稿写入失败。')
 let text=cvCommand(j,c,r.path,r.dir,cvCmdStem(j))
 try{await call('clip',text)}catch(e){return toast('复制失败：'+e.message)}
 j.cvAsk={at:Date.now(),base:c.id,file:cvCmdStem(j)}
 await save();closeD();go('edit')
 toast('已复制定制指令。粘给你的 AGENT 执行，完成后切回这里会自动提示导入并绑定。')
}
function revise(){
 let cvs=db.cvs||[]
 let heading=title('简历管理','投递材料的控制台：上面提醒哪些重点岗位还没有定制版，下面管已有版本的预览、排版导出和绑定。写简历、改内容在技能库。',syncBtn()+B('去技能库',"go('skills')")+P('导入简历','importDoc()','plus'))
 let out=heading+'<div id="cvInbox">'+cvInboxHtml()+'</div><section class="cvTodo" id="cvTodo">'+cvTodoInner()+'</section><div class="cvBar" id="cvBar">'+cvBarInner()+'</div>'
 let cnt=k=>k==='all'?cvs.length:cvs.filter(c=>cvKind(c)===k).length
 let fb=(k,text)=>B(text+' '+cnt(k),"cvFilterSet('"+k+"')",cvFilter===k?'sel':'')
 let dirs=[];cvs.forEach(c=>{if(c.dir&&dirs.indexOf(c.dir)<0)dirs.push(c.dir)})
 let dsel=dirs.length?'<select id="cvDirSel" aria-label="按方向筛选" onchange="cvDirSet(this.value)"><option value="">全部方向</option>'+dirs.map(d=>'<option value="'+E(d)+'"'+(cvDir===d?' selected':'')+'>'+E(d)+'</option>').join('')+'</select>':''
 let usel='<select id="cvUseSel" aria-label="按使用状态筛选" onchange="cvUseSet(this.value)"><option value="">全部状态</option><option value="used"'+(cvUse==='used'?' selected':'')+'>看板在用</option><option value="unused"'+(cvUse==='unused'?' selected':'')+'>未使用</option></select>'
 out+='<div class="cvFilters"><div class="line">'+fb('all','全部')+fb('job','岗位专版')+fb('dir','方向版')+fb('general','通用版')+'</div><div class="line">'+dsel+usel+'</div><div class="line"><input id="cvSearch" placeholder="搜索名称或正文" value="'+E(cvQuery)+'" oninput="cvSearchSet(this.value)"></div></div>'
 if(!cvs.length)return out+'<div id="cvList"><p class="cvEmptyLine">还没有简历。简历由技能库（LYSKILL）生成，或在这里导入 PDF / DOCX；有基础版后，上面的「待定制」会帮你盯重点岗位的定制版。</p></div>'
 out+='<div id="cvList">'+cvCardsInner()+'</div>'
 return out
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
