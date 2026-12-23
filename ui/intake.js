'use strict'
const factKeys={届别:'grad',学历:'edu',学校:'school',专业:'major',本科专业:'under',硕士专业:'master',求职路线:'route',目标城市:'city',招聘类型:'kind',行业偏好:'industry',岗位偏好:'key',能力关键词:'skills'}
const kindText={intern:'实习',campus:'校招',other:'其他类型',unknown:'待核', '':'不限'}
const fmtFact=(k,x)=>k==='kind'?kindText[x]||x:x
function materialDoc(){return (db.materials||[]).map((m,i)=>'## 素材 '+(i+1)+'\n\n'+m.text).join('\n\n')}
function materialText(){return (db.materials||[]).map(m=>m.text).join('\n\n')}
function intakeContext(){
let c=baseCV(),il=typeof intentLine==='function'?intentLine():''
return [il,'已确认的求职画像（不重复询问）：',cardPayload().profile,'已记录经历：',materialText().slice(-2500),il?'当前简历或经历（正文里的旧求职意向已过时，以上面的当前求职意向为准）：':'当前简历或经历：',c?.text.slice(0,6000)||'没有简历，请直接访谈。'].filter(Boolean).join('\n')}
function askFirst(){
if(db.pending)return reviewAnswer()
$('#conversationMode').value=bot().mode='intake'
if(!v('facts')){$('#facts').value=bot().draft='请根据已有信息，一次问我一个问题，帮我找到适合的岗位方向。';save()}
$('#facts').focus();askChat()}
function editAnswers(){
modal('调整求职画像',manualQuestions(profileGoal()),B('取消','closeD()')+P('保存画像','applyManual()'))
$('#p_edu').onchange=syncStudies;syncStudies()}
async function applyManual(){keepIntake();closeD();go();await writeDirection();toast('求职画像已更新。')}
function resetPos(){delete db.position;go()}
function position(){
let c=baseCV(),g=profileGoal(),d=db.position&&db.position.cv===c?.id?db.position:null
let last=db.inSession?db.lastQuestion:''
let facts=Object.entries(factKeys).filter(([n,k])=>g[k]).map(([n,k])=>'<div class="fact"><small>'+n+'</small><span>'+E(fmtFact(k,g[k]))+'</span></div>').join('')
let h=title('简历定位','从对话中整理经历，确认方向后自动筛选岗位。',L('直接看岗位表 →', "go('jobs')"))
let left=row('<h2>求职画像</h2>',L('手动调整','editAnswers()'))+(facts?'<div class="profileGrid">'+facts+'</div>':'<p class="mini">访谈中确认的学历、专业和求职条件会保存在这里。</p>')+
'<div class="divider"></div>'+row('<h3>简历与经历</h3>',L('导入简历','importDoc()'))+
(c?'<div class="mini">'+cvSel(c.id,'db.base=this.value;go()')+'</div><details><summary>展开原文</summary><div class="doc">'+paper(c.text)+'</div></details>':'<p class="mini">暂时没有简历也可以开始。直接说说你做过的事。</p>')+
(db.materials?.length?'<details><summary>已确认 '+db.materials.length+' 条经历</summary><div class="doc">'+E(materialText())+'</div></details><div class="line gap">'+B('用素材起稿','draftFromMaterial()')+'</div>':'')+
'<div class="line mini">'+L('手写经历','manualMaterial()')+(host.linked&&(c||db.materials?.length)?L('本机推荐方向','recommendLocal()'):'')+'</div>'
if(db.directions.length)left+='<div class="divider"></div><h3>已用于筛岗</h3><div class="mini">'+db.directions.map(x=>T(x[0],'green')).join(' ')+'</div>'
if(!demo())left+='<div class="mini">'+L('查看定位文件',"call('dir','directions')")+'</div>'
let content=db.pending?'<div class="focus"><h2>有一份信息待核对</h2><p>'+E(db.pending.from==='recover'?'从截图找回了上次未保存的回答。请核对后再写入。':db.pending.reply)+'</p><div class="gap">'+P('查看并确认','reviewAnswer()')+'</div></div>':
d?recommendations(d,g):'<div class="line">'+ico('ai')+'<h2>定位访谈</h2>'+T(demo()?'固定示例':'一次一问')+'</div><div class="focus gap"><h2>'+E(last||'还没有简历？也可以从一段经历聊起。')+'</h2><p>在底部直接回复。助手会根据已有材料继续追问，你随时可以补充或纠正。</p></div>'+
'<div class="line gap">'+P(last?'继续回答':'开始访谈',last?"focusInterview()":"askFirst()",'ai')+L('查看对话','historyOpen(true)')+'</div>'+
'<div class="divider"></div><h3>确认后会用在哪里？</h3><p class="mini">画像用于核对岗位资格，经历进入素材池。勾选推荐方向后，工作台生成方向卡并筛选岗位。改稿时可以继续使用这些材料。</p>'
return h+'<div class="split coach">'+card(left)+card(content)+'</div>'}
function focusInterview(){$('#conversationMode').value=bot().mode='intake';$('#facts').focus();save()}
function manualMaterial(){modal('添加一段真实经历',area('当时负责什么、做了什么、有什么结果？','manualStory','',5),P('保存到素材池','storeMaterial()'))}
async function storeMaterial(){
if(!v('manualStory'))return toast('请先写下经历。')
addMaterial(v('manualStory'));delete db.position;go();await writeDirection()}
function addMaterial(t){db.materials??=[];if(!db.materials.some(x=>x.text===t)){db.materials.push({id:id(),text:t});if(typeof markStale==='function')markStale('materials')}}
function draftFromMaterial(){
let g=profileGoal()
newCV('经历初稿 '+(db.cvs.length+1),['教育背景',[g.school,g.edu,g.major,g.grad?g.grad+'届':''].filter(Boolean).join('　'),'经历素材',materialText()].join('\n'))}
function decodeIntake(raw){
let p
try{p=JSON.parse(raw.replace(/^\s*```(?:json)?\s*/i,'').replace(/\s*```\s*$/,''))}catch{return null}
if(!p||typeof p.reply!=='string'||!p.reply.trim())return null
let facts={}
for(let [key,k] of Object.entries(factKeys)){
let s=p.facts?.[key];if(typeof s!=='string'&&typeof s!=='number')continue
s=String(s).trim().slice(0,250);if(!s||/^(不详|未知|未提供|待补|未填写|待定)$/.test(s))continue
if(k==='grad'){s=s.match(/20\d\d/)?.[0];if(!s)continue}
if(k==='kind'){s=({'实习':'intern','校招':'campus','不限':''})[s];if(s===undefined)continue}
if(k==='edu'&&!['大专','专科','本科','硕士','博士'].includes(s))continue
facts[k]=s}
let dirs=[]
if(Array.isArray(p.directions))for(let x of p.directions){
if(!x||typeof x.direction!=='string'||!x.direction.trim()||typeof x.evidence!=='string'||!x.evidence.trim())continue
let t=['强','中','弱','不限专业'].includes(x.tier)?x.tier:'待核'
let names=Array.isArray(x.job_titles)?x.job_titles.filter(n=>typeof n==='string').slice(0,5).join(' '):''
dirs.push([x.direction.trim(),names,x.evidence.trim(),t])}
return {reply:p.reply.trim(),facts,material:typeof p.material==='string'?p.material.trim():'',dirs,from:'assistant',cv:baseCV()?.id}}
function receiveAnswer(q,raw){
let p=decodeIntake(raw)
db.inSession=true
if(!p){recordTurn(q,raw,'未能识别为画像，仅保存对话');return}
db.lastQuestion=p.reply
let needs=Object.keys(p.facts).length||p.material||p.dirs.length
if(needs)db.pending=p
recordTurn(q,p.reply,modelLabel()+' · 定位访谈',!needs)
if(needs){if(page==='position')go();reviewAnswer()}
else if(page==='position')go()}
function reviewAnswer(){
let p=db.pending;if(!p)return
let g=profileGoal()
let fields=Object.entries(factKeys).filter(([,k])=>Object.hasOwn(p.facts,k)).map(([title,k])=>{
let before=g[k]&&g[k]!==p.facts[k]?'（原值 '+E(fmtFact(k,g[k]))+'）':''
return k==='kind'?'<label>'+title+before+kindSelect(p.facts[k],'').replace('<select','<select id="accept_kind"')+'</label>':field(title+(g[k]&&g[k]!==p.facts[k]?'（原值 '+g[k]+'）':''),'accept_'+k,p.facts[k])}).join('')
modal(p.from==='recover'?'恢复上次回答':'核对本轮信息','<div class="notice">'+E(p.reply)+'</div><div class="two">'+fields+'</div>'+(p.material?area('真实经历 · 将加入素材池，可编辑或清空','acceptedMaterial',p.material,4):'')+(p.dirs.length?'<h3 class="gap">建议方向</h3><p>'+E(p.dirs.map(x=>x[0]).join('、'))+'。下一步由你勾选。</p>':'')+'<p class="gap">仅更新求职画像和素材。不会覆盖网申档案，也不会提交申请。</p>',L('不采用','declineIntake()')+P(p.dirs.length?'确认并选择方向':'确认保存','acceptIntake()'))}
function declineIntake(){delete db.pending;closeD();save();if(page==='position')go();historyOpen()}
async function acceptIntake(){
let p=db.pending;if(!p)return
let patch={}
for(let k of Object.keys(p.facts)){
let x=v('accept_'+k);if(!x&&k!=='kind')continue
if(k==='grad'&&!/^20\d\d$/.test(x))return toast('请填四位毕业年份。')
patch[k]=x}
let mat=$('#acceptedMaterial')?v('acceptedMaterial'):''
Object.assign(db.goals,patch);if(mat)addMaterial(mat)
dropRank()
if(p.dirs.length)db.position={cv:p.cv,list:p.dirs,local:false}
else if(mat||Object.keys(patch).length)delete db.position
delete db.pending;closeD();await save()
try{await writeDirection()}catch(e){toast('资料已保存，定位文件更新失败：'+e.message)}
if(p.dirs.length){if(p.cv&&cv(p.cv))db.base=p.cv;historyOpen(false);go('position')}
else{if(page==='position'||page==='jobs'||page==='me')go();if(p.from!=='recover'){historyOpen(true);focusInterview()}}
}

