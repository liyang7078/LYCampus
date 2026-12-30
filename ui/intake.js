'use strict'
function materialDoc(){return (db.materials||[]).map((m,i)=>'## 素材 '+(i+1)+'\n\n'+m.text).join('\n\n')}
function materialText(){return (db.materials||[]).map(m=>m.text).join('\n\n')}
function editAnswers(){
modal('调整求职画像',manualQuestions(profileGoal()),B('取消','closeD()')+P('保存画像','applyManual()'))
$('#p_edu').onchange=syncStudies;syncStudies()}
async function applyManual(){keepIntake();closeD();go();await writeDirection();toast('求职画像已更新。')}
// 0.4.58 · 简历定位只读考生工作目录三件套（我的画像 / 岗位方向卡 / 素材池），不读校招母库
function position(){
let s=(typeof syncState==='object'&&syncState)?syncState:null,wd=s?.workdir||''
let h=title('简历定位','展示 LYSKILL 定稿后写入考生工作目录的定位成果；修改画像或求职目标会字段级写回本地文件。',B('同步定稿结果','syncPull(true)','soft')+B('绑定工作目录','syncBind()','tiny'))
let left=row('<h2>唯一真源根</h2>',s?.ok?T('已连接','green'):T('未绑定','gold'))+
 '<p class="mini">'+(wd?'<b>'+E(wd)+'</b>':'工作台按锚点自动查找桌面「我的工作目录」；也可点右上角绑定。')+'</p>'+
 '<div class="divider"></div>'+row('<h2>我的画像.md</h2>',L('修改并写回','editAnswers()'))+
 (s?.profile?'<div class="doc">'+E(s.profile)+'</div>':'<p class="mini">尚未同步《我的画像.md》。LYSKILL 定位定稿后点「同步定稿结果」。</p>')+
 '<div class="line gap">'+B('同步 LYSKILL','syncPull(true)','soft')+'</div>'
let dirs=''
try{let j=JSON.parse(s?.cards||'{}');dirs=(j.directions||[]).map(d=>'<div class="well mini"><b>'+E(d.direction)+'</b> '+T(d.tier||'待核')+(d.job_titles?.length?'<p class="mini">岗位名　'+E(d.job_titles.join('、'))+'</p>':'')+(d.evidence?'<p class="mini">依据　'+E(d.evidence)+'</p>':'')+'</div>').join('')}catch{}
let right=card('<h2>岗位方向卡.json</h2>'+(dirs||'<p class="mini">尚未同步《岗位方向卡.json》。</p>')+
 '<div class="divider"></div><h2>素材池.md</h2>'+(s?.materials?'<div class="doc">'+E(s.materials)+'</div>':'<p class="mini">尚未同步《素材池.md》。</p>')+
 '<div class="divider"></div><h2>已定稿简历</h2>'+(s?.cvs?.length?s.cvs.map(f=>'<div class="mini">'+E(f.name)+'</div>').join(''):'<p class="mini">尚未同步「求职材料」中的定稿简历。</p>')+
 '<p class="mini">定位、改稿、筛岗由 LYSKILL 在外部智能体完成，产物自动同步到对应板块；工作台只做展示与画像字段级写回。</p>')
return h+'<div class="split coach">'+card(left)+right+'</div>'}
function manualMaterial(){modal('添加一段真实经历',area('当时负责什么、做了什么、有什么结果？','manualStory','',5),P('保存到素材池','storeMaterial()'))}
async function storeMaterial(){
if(!v('manualStory'))return toast('请先写下经历。')
addMaterial(v('manualStory'));delete db.position;go();await writeDirection()}
function addMaterial(t){db.materials??=[];if(!db.materials.some(x=>x.text===t)){db.materials.push({id:id(),text:t});if(typeof markStale==='function')markStale('materials')}}
