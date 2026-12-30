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
function cardPayload(){
let g=profileGoal()
return {directions:db.directions.map(x=>({direction:x[0],job_titles:String(x[1]).split(/[、,，;；\s]+/).filter(Boolean).slice(0,5),tier:tierOf(x),evidence:x[2]})),profile:[['学校',g.school||db.profile.毕业院校],['赛道',g.route||'求职就业'],['届别',g.grad?g.grad+'届':''],['最高学历',g.edu],['本科',g.edu==='本科'?g.major:g.under],['硕士',g.edu==='硕士'?g.major:g.master],['博士',g.edu==='博士'?g.major:''],['专业',g.major],['目标省份/城市',g.city],['意向方向',db.directions.map(x=>x[0]).join('、')||g.intent],['可接受异地网申雇主',g.remote],['行业偏好（排序用）',g.industry],['岗位类型偏好（排序用）',g.key],['能力画像',g.skills],['定位补充',db.pref||''],['招聘类型',({intern:'实习',campus:'校招',unknown:'类型待核',other:'其他'})[g.kind]||'不限']].map(([k,x])=>k+'：'+String(x||'').replace(/[\r\n]+/g,' ')).join('\n')}}
async function writeDirection(){if(demo()||host.lab)return
let x=cardPayload(),cards=JSON.stringify({directions:x.directions},null,2),mats=materialDoc()
await call('directions',JSON.stringify([x.profile,cards,x.directions.map(d=>'## '+d.direction+'（'+d.tier+'）\n\n岗位名　'+d.job_titles.join('、')+'\n\n依据　'+d.evidence).join('\n\n'),mats]))
let payload={};for(let line of x.profile.split('\n')){let i=line.indexOf('：');if(i>0)payload[line.slice(0,i)]=line.slice(i+1)}
payload['岗位方向卡.json']=cards;payload['素材池.md']=mats
await call('syncPush',JSON.stringify(payload))}

