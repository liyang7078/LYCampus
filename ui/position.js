'use strict'
function manualQuestions(g){
let y=new Date().getFullYear(),select=(id,options,x)=>'<select id="'+id+'">'+opt('','暂未确定',x)+[...new Set([...options,x].filter(Boolean))].map(t=>opt(t,t,x)).join('')+'</select>'
return '<p>只修改求职画像，保留网申档案原值。</p>'+
'<div class="two"><label>1　哪一届毕业？'+select('p_grad',[-1,0,1,2,3,4].map(n=>String(y+n)),g.grad)+'</label><label>2　最高学历？'+select('p_edu',['专科','本科','硕士','博士'],g.edu)+'</label></div>'+
'<div class="two">'+field('学校','p_school',g.school||db.profile.毕业院校,'可选')+field('所学专业','p_major',g.major,'专业全称')+'</div>'+
'<div id=studies class="two">'+field('本科专业','p_under',g.under,'如有其他学历')+field('硕士专业','p_master',g.master,'博士可补充')+'</div>'+
'<label>3　想走哪条路？'+select('p_route',['求职就业','求职与考公并行','还没想好，先看方向'],g.route||'求职就业')+'</label>'+field('意向方向 / 目标岗位','p_intent',typeof intentWords==='function'?intentWords().join(' '):(g.intent||''),'多个词用空格或顿号，如 新媒体运营 内容策划')+'<div class="two"><label>招聘类型'+kindSelect(g.kind,'').replace('<select','<select id=p_kind')+'</label>'+field('目标省份或城市','p_city',g.city,'留空全国，如 陕西 西安')+'</div>'+
'<details><summary>偏好与其他条件</summary><div class="two">'+field('行业偏好','p_industry',g.industry,'如 金融')+field('岗位偏好','p_key',g.key,'如 审计')+field('能力关键词','p_skills',g.skills,'如 数据')+field('异地网申单位','p_remote',g.remote,'可选')+'</div>'+area('给智能体的补充说明','pref',db.pref||'',2)+'</details>'+
''}
function syncStudies(){
if(!$('#p_edu'))return
$('#p_under').parentElement.hidden=!['硕士','博士'].includes(v('p_edu'))
$('#p_master').parentElement.hidden=v('p_edu')!=='博士'}
function keepIntake(){
if(!$('#p_grad'))return
let g={...db.goals},base=profileGoal({})
for(let k of ['route','grad','edu','major','under','master','city','kind','industry','key','remote','skills','school','intent']){
g[k]=v('p_'+k)
if(['grad','edu','major','city'].includes(k)&&base[k]===g[k])delete g[k]}
if($('#p_intent')&&typeof parseIntent==='function'){let w=parseIntent(v('p_intent'));g.intent=w.join(' ');if(typeof applyIntentDirs==='function')applyIntentDirs(w)}
if(!['硕士','博士'].includes(v('p_edu')))g.under=''
if(v('p_edu')!=='博士')g.master=''
db.goals=g;db.pref=v('pref');dropRank();delete db.position;save()}
function tierOf(x){return x[3]||(['不限专业','强','中','弱'].find(k=>String(x[2]).replace(/^[【［\[ ]+/,'').startsWith(k))||'待核')}
function recommendations(d,g){
let a=d.list
if(!a.some(x=>tierOf(x)==='不限专业'))a.push(['不限专业','','还需核实具体岗位的其他要求。','不限专业'])
let parts=['强','中','弱','待核','不限专业'].map(t=>{
let items=a.map((x,i)=>tierOf(x)!==t?'':'<label class="well dirCard"><input type=checkbox class="dir" value="'+i+'" '+(db.directions.some(r=>r[0]===x[0])?'checked':'')+'>'+E(x[0])+'<p>'+E(x[2])+'</p>'+(x[1]?'<p>岗位名　'+E(x[1])+'</p>':'')+(typeof x[4]==='number'?'<p>本地样本 '+x[4].toLocaleString()+' 条，尚未筛资格</p>':'')+'</label>').join('')
return items?'<h3 class="gap">'+({强:'强匹配',中:'中匹配',弱:'弱匹配',待核:'待核实',不限专业:'不限专业'})[t]+'</h3>'+items:''}).join('')
return row('<h2>想投哪些方向？</h2>',L('调整回答','resetPos()'))+
'<p>'+E([g.grad?g.grad+' 届':'',g.edu,g.major,g.city||'全国',({intern:'实习',campus:'校招',unknown:'待核类型',other:'其他'})[g.kind]||'全部招聘类型'].filter(Boolean).join(' · '))+'</p>'+
'<p class="mini">'+(d.local?'本机初判，依据来自档案和材料关键词，样本量只作参考。':demo()?'示例数据，仅供演练。':'模型建议，请对照简历核实依据。')+'可多选，方向用于推荐排序。</p>'+parts+
'<div class="dirSubmit">'+P(!host.linked?'确认方向，查看原表':rows.length?'确认方向，自动筛岗':'确认方向，去导入岗位表',"useDir('jobs')")+B('确认方向，去做简历','useDir(\'edit\')')+'</div><p class="mini">做完方向选择后：一条路去岗位筛选；另一条路直接进简历制作，按勾选方向逐版做简历，做好的版本都在简历制作页的版本库里，可单独调整。</p>'}
async function recommendLocal(){
if(busy())return
if(busySheet)return toast('岗位表正在读取，请稍候。')
keepIntake()
let c=baseCV(),major=head.findIndex(h=>/^(专业|专业要求|所学专业)$/.test(h))
running=true;modal('正在分析方向','读取本机简历与岗位名称，不会发送给模型。');$('dialog button').disabled=true
try{
await call('rankStart',JSON.stringify({op:'locate',goals:profileGoal(),resume:[c?.text,materialText()].filter(Boolean).join('\n')}))
for(let i=0;i<rows.length;i+=3000)await call('rankData',JSON.stringify(rows.slice(i,i+3000).map(r=>[get(r,'role'),String(r[major]||'')])))
let list=JSON.parse(await call('rank'))
db.position={cv:c?.id,list,local:true}
} catch(e){running=false;return modal('无法完成本机分析',E(e.message),B('返回','closeD()'))}
running=false;go()}
function useDir(next='jobs'){
let d=all('.dir:checked').map(x=>db.position.list[+x.value]);if(!d.length)return toast('请选择至少一个想投的方向。')
db.inSession=false;if(bot().mode==='intake')$('#conversationMode').value=bot().mode='auto';db.directionSource='position';db.directions=d;db.goals.intent=d.map(x=>x[0]).join('、');db.auto=host.linked
if(next==='edit'){writeDirection().catch(e=>toast('保存定位文件失败：'+e.message));go('edit');startDirectionEdit(d[0][0]);return}
rerank()}
function cardPayload(){
let g=profileGoal()
return {directions:db.directions.map(x=>({direction:x[0],job_titles:String(x[1]).split(/[、,，;；\s]+/).filter(Boolean).slice(0,5),tier:tierOf(x),evidence:x[2]})),profile:[['学校',g.school||db.profile.毕业院校],['赛道',g.route||'求职就业'],['届别',g.grad?g.grad+'届':''],['最高学历',g.edu],['本科',g.edu==='本科'?g.major:g.under],['硕士',g.edu==='硕士'?g.major:g.master],['博士',g.edu==='博士'?g.major:''],['专业',g.major],['目标省份/城市',g.city],['意向方向',db.directions.map(x=>x[0]).join('、')||g.intent],['可接受异地网申雇主',g.remote],['行业偏好（排序用）',g.industry],['岗位类型偏好（排序用）',g.key],['能力画像',g.skills],['定位补充',db.pref||''],['招聘类型',({intern:'实习',campus:'校招',unknown:'类型待核',other:'其他'})[g.kind]||'不限']].map(([k,x])=>k+'：'+String(x||'').replace(/[\r\n]+/g,' ')).join('\n')}}
async function writeDirection(){if(demo()||host.lab)return
let x=cardPayload()
await call('directions',JSON.stringify([x.profile,JSON.stringify({directions:x.directions},null,2),x.directions.map(d=>'## '+d.direction+'（'+d.tier+'）\n\n岗位名　'+d.job_titles.join('、')+'\n\n依据　'+d.evidence).join('\n\n'),materialDoc()]))}

