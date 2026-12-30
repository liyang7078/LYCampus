'use strict'
let results=null,view='raw',screening=false
const profileGoal=(g=db.goals)=>{let p=db.profile
return {grad:String(p.毕业时间||'').match(/20\d\d/)?.[0]||'',edu:p.学历||'',major:p.专业||'',city:p.意向城市||'',kind:'',industry:'',key:'',under:'',master:'',remote:'',skills:'',level:'',intent:'',...g}}
function dropRank(){results=null;view='raw'}
function directionsFor(g){
let ds=db.directions.length?db.directions:words(g.intent).map(n=>[n,''])
return ds.map(([direction,terms])=>({direction,job_titles:[...new Set([...words(terms),...words(ds.find(x=>x[0]===direction)?.[5]),...(!demo()&&Array.isArray(host.terms?.[direction])?host.terms[direction].flatMap(words):[])])]}))}
function prefs(g){
let dirs=directionsFor(g)
return '<div class="filters">'+row('<h2>我的求职目标</h2>',L('调整','editPrefs()'))+
'<div class="summary">'+[['学历专业',[g.edu,g.major].filter(Boolean).join(' · ')||'读取档案或填写'],['毕业届别',g.grad?g.grad+' 届':'待补充'],['希望工作地',g.city||'全国'],['岗位方向',dirs.map(x=>x.direction).join('、')||'可选，暂未定位']].map(([a,b])=>'<small>'+a+'</small><div>'+E(b)+'</div>').join('')+'</div>'+
(db.directions.length?T(db.directionSource==='file'?'已导入岗位方向卡':db.directionSource==='manual'?'已按求职意向卡设定':'已关联简历定位','green'):L('从简历定位开始 →',`go('position')`))+
'<label>招聘类型'+kindSelect(g.kind,"db.goals.kind=this.value;rerank()").replace('<select',screening?'<select disabled':'<select')+'</label>'+
(host.linked?B(screening?'筛选中…':results?'重新筛选':'按我的条件筛选','startRank()','primary big','jobs'):'')+'<p class="mini">'+(host.linked?'先核对资格，再按方向和偏好推荐。':'未连接筛岗模块，可手动查原表。')+'</p></div>'}
function editPrefs(){
if(screening)return toast('本轮筛选即将结束，请稍候。')
let g=profileGoal(),pick=(t,k,options)=>'<label>'+t+'<select id="g_'+k+'">'+opt('','暂不设置',g[k])+[...new Set([...options,g[k]].filter(Boolean))].map(x=>opt(x,x,g[k])).join('')+'</select></label>',f=(t,k,ph)=>field(t,'g_'+k,g[k],ph)
let year=new Date().getFullYear()
modal('调整求职目标','<div class="line">'+L('从网申档案带入','fromArchive()')+L('读取定位成果的画像','goalFromDir()')+L('读取定位成果的方向卡','cardsFromDir()')+'</div><p class="mini">定位成果会自动从 本机数据/定位成果 读取，不用手选文件；只有想用别处的文件时才点：<label class="upload">其他画像文件<input type=file accept=".md,.txt" hidden onchange="readGoals(this.files[0])"></label><label class="upload">其他方向卡<input type=file accept=".json" hidden onchange="readCards(this.files[0])"></label></p><p>修改仅用于筛岗，不覆盖原档案。没填的条件不推断。</p>'+
'<div class="two">'+pick('毕业届别','grad',[-1,0,1,2,3,4].map(x=>String(year+x)))+pick('最高学历','edu',['专科','本科','硕士','博士'])+f('所学专业','major','如 会计学')+f('目标省份或城市','city','如 陕西 西安，留空全国')+'</div>'+
'<div class="mini"><b>简历定位方向</b>　'+L('去做定位',`go('position')`)+'</div><div id="dirList"></div>'+f('没有勾选方向时，使用我的意向','intent','如 财务 审计')+
'<div class="two">'+f('偏好岗位','key','如 管培生 会计')+f('偏好行业','industry','如 金融 制造')+'</div><p>偏好影响顺序，不会排除其他合格岗位。多个词用空格隔开。</p>'+
'<details id=moreGoal><summary>其他学历、能力与异地网申</summary><div class="two">'+f('本科专业（硕博可补）','under','')+f('硕士专业（博士可补）','master','')+f('能力关键词','skills','如 数据 沟通')+f('单位层级偏好','level','如 总部')+'</div>'+f('接受异地网申的单位','remote','多个单位用空格分开')+'</details>',B('取消','closeD()')+P('保存并筛选','confirmGoals()'))
draftSource=db.directionSource||'';dirOptions([...(db.position?.list||[]),...db.directions].filter((d,i,a)=>a.findIndex(x=>x[0]===d[0])===i),db.directions)}
let draftDirs=[],draftSource=''
function dirOptions(ds,selected){draftDirs=ds;$('#dirList').innerHTML=ds.map((d,i)=>'<label class="pill"><input type=checkbox class=dirDraft value="'+i+'" '+(selected.some(x=>x[0]===d[0])?'checked':'')+'>'+E(d[0])+'</label>').join('')||'<p>暂时没有方向卡，可以直接填写意向。</p>'}
function fillG(k,x){if(x)$('#g_'+k).value=String(x).trim()}
function fromArchive(p=db.profile){fillG('grad',String(p.毕业时间||p.届别||p.毕业届别||'').match(/20\d\d/)?.[0]);fillG('edu',p.学历||p.最高学历);fillG('major',p.专业);fillG('city',p.意向城市||p['目标省份/城市']||p.目标城市||p.目标省份);toast('已带入可识别的字段，请核对。')}
function applyGoalText(text,okMsg){
let p=Object.fromEntries(String(text||'').replace(/\r/g,'').split(/\n/).map(x=>x.replaceAll('**','').match(/^\s*[-*· ]*([^:：]{1,30})[:：]\s*(.+)$/)).filter(Boolean).map(x=>[x[1].trim(),x[2].trim()]))
if(!Object.keys(p).length)return toast('未识别到画像字段。')
fromArchive(p);let m=k=>p[k]?.split(/[+｜|/、]/).pop()
fillG('major',m(v('g_edu'))||p.专业);fillG('under',m('本科'));fillG('master',m('硕士'))
for(let [k,name] of Object.entries({intent:'意向方向',key:'岗位类型偏好',industry:'行业偏好',remote:'可接受异地网申雇主',skills:'能力画像',level:'单位层级偏好'}))fillG(k,p[name]||p[name+'（排序用）'])
if(okMsg)toast(okMsg+'，已带入画像字段，请核对。')}
async function readGoals(file){if(!file||file.size>1000000)return toast('请选用 1 MB 内的画像。');applyGoalText(await file.text())}
async function goalFromDir(){
 let r=null;try{r=await call('goalFiles')}catch(e){}
 if(!r||!r.profile)return toast('定位成果里还没有《我的画像.md》，可先到「简历定位」确认方向，或点「其他画像文件」手动选。')
 applyGoalText(r.profile,'已读取定位成果《我的画像.md》')
}
function applyCardsText(text){
 let a=JSON.parse(String(text||'').replace(/^\ufeff/,'')).directions.filter(d=>typeof d?.direction==='string'&&d.direction.trim()).map(d=>[d.direction.trim(),Array.isArray(d.job_titles)?d.job_titles.join(' '):'','导入的方向卡'])
 if(!a.length)throw Error();
 draftSource='file';dirOptions(a,a);toast('已读取方向，请勾选本次要用的方向。')
}
async function cardsFromDir(){
 let r=null;try{r=await call('goalFiles')}catch(e){}
 if(!r||!r.cards)return toast('定位成果里还没有《岗位方向卡.json》，可先到「简历定位」确认方向，或点「其他方向卡」手动选。')
 try{applyCardsText(r.cards)}catch(e){toast('岗位方向卡读取失败。')}
}
async function readCards(file){try{if(!file||file.size>1000000)throw Error()
let a=JSON.parse((await file.text()).replace(/^\ufeff/,'')).directions.filter(d=>typeof d?.direction==='string'&&d.direction.trim()).map(d=>[d.direction.trim(),Array.isArray(d.job_titles)?d.job_titles.join(' '):'','导入的方向卡'])
if(!a.length)throw Error();draftSource='file';dirOptions(a,a);toast('已读取方向，请勾选本次要用的方向。')}catch{toast('请选用考生版岗位方向卡 JSON。')}}
function confirmGoals(){let g=profileGoal();for(let k of Object.keys(g))if($('#g_'+k))g[k]=v('g_'+k)
let base=profileGoal({});for(let k of ['major','edu','city','grad'])if(g[k]===base[k])delete g[k]
db.goals=g;delete db.position;db.directionSource=draftSource;db.directions=all('.dirDraft:checked').map(x=>draftDirs[+x.value]);closeD();rerank()}
function startRank(){let g=profileGoal();if(!g.edu&&!g.major&&!g.grad&&!g.city&&!g.key&&!db.directions.length&&!g.intent)return editPrefs();rerank()}
function rerank(){if(screening)return;db.auto=host.linked;writeDirection().catch(e=>toast('保存定位文件失败：'+e.message));dropRank();filters={};query='';sortKey=-1;pg=0;chosen.clear();go('jobs')}
function rawCols(){return [...new Set([idx.company,idx.role,idx.city,idx.kind,idx.due,...head.keys()].filter(i=>i>=0))]}
async function calculate(){
if(screening||!rows.length||!host.linked||!db.auto||results)return
let g=profileGoal(),source=rows,space=db,token=sheetToken
screening=true
if(page==='jobs'){$('.filters button.primary')?.setAttribute('disabled','');$('.filters select')?.setAttribute('disabled','')}
try{
let keys={company:'单位',role:'主要岗位',city:'就业地点',kind:'招聘类型',url:'投递链接',due:'截止日期'}
let cols=head.map((h,i)=>Object.keys(keys).find(k=>idx[k]===i)).map((k,i)=>keys[k]||head[i])
let used=cols.map((h,i)=>i).filter(i=>['单位','主要岗位','就业地点','招聘类型','投递链接','截止日期','雇主类型','行业','专业','毕业届别','状态','学历','更新日期','首次发现日期','官网地址','信息来源页'].includes(cols[i]))
if(idx.role<0)throw Error('请先确认表格含有岗位列。')
await call('rankStart',JSON.stringify({head:used.map(i=>cols[i]),goals:g,directions:directionsFor(g)}))
for(let i=0;i<rows.length;i+=1800){
if(source!==rows||space!==db||token!==sheetToken)return
await call('rankData',JSON.stringify(source.slice(i,i+1800).map(r=>used.map(j=>String(r[j]??'')).concat(matchKind(get(r,'kind'),get(r,'role'),g.kind)))))}
let data=JSON.parse(await call('rank'))
if(space!==db||source!==rows||token!==sheetToken)return
if(data.rows.length!==rows.length)throw Error('结果行数不一致，请重新筛选。')
results=data;view='top';pg=0;chosen.clear()
}catch(e){if(db===space){db.auto=false;toast(e.message)}}
finally{screening=false;if(page==='jobs'&&!$('dialog').open)go()}}
function switchView(k){view=k;pg=0;sortKey=-1;filters={};query='';chosen.clear();go()}
function jobPools(){
let p={top:[],hit:[],pass:[],check:[],drop:[],raw:[]}
for(let i=0;i<rows.length;i++){
p.raw.push(i)
if(!results)continue
let a=results.rows[i]
if(a[0]<0){p.drop.push(i);continue}
p.pass.push(i);if(a[3].length)p.check.push(i)}
if(results){p.pass.sort((a,b)=>results.rows[b][0]-results.rows[a][0]);p.hit=p.pass.filter(i=>results.rows[i][1]);p.top=results.top}
return p}
function reason(i,full=false){
if(!results)return ''
let [score,dir,why,flags]=results.rows[i],txt=x=>E(results.labels[x])
return '<div class="why">'+(score<0?T('未入选','muted'):T(dir||'资格初筛通过',dir?'green':''))+' '+(score>=0&&flags.length?T('待核','gold'):'')+'<p>'+[...why,...flags].slice(0,full?100:2).map(txt).join(' · ')+'</p></div>'}
function resultsHead(){
let p=results?.pools
if(!p&&!db.directions.length&&host.linked&&!screening&&!db.auto)return '<div class="line">'+P('从简历定位开始',`go('position')`,'position')+'<p>当前为原表。勾选方向后，自动按已答条件筛岗。</p></div>';if(!p&&!host.linked)return '<p>原表模式 · 此空间未启用筛岗模块。</p>';if(!p)return '<div class="line mini">'+(screening||db.auto&&host.linked?'正在本机筛选，请稍候…':'当前查看原表，按左侧条件筛选可生成清单。')+'</div>'
return (db.directions.length?'<p class="directionInfo">'+E(db.directions.map(x=>x[0]).join('、'))+'　·　候选中有 '+p.hit.length.toLocaleString()+' 条方向命中　'+L('重新定位',`go('position')`)+'</p>':'')+'<div class="line views">'+Object.entries({top:'优先看',...(db.directions.length||db.goals.intent?{hit:'方向命中'}:{}),pass:'全部候选',check:'其中待核',drop:'未入选',raw:'原表'}).map(([k,t])=>B(t+' '+p[k].length.toLocaleString(),`switchView('${k}')`,view===k?'sel tiny':'tiny')).join('')+'</div>'}
function jobsView(){
let h=title('岗位筛选',rows.length?E(db.srcs?.length?db.srcs.length+' 个岗位表':db.src?.name||'示例岗位表')+'　·　'+rows.length.toLocaleString()+' 条':'导入表格，或先设置个人条件。',(tabs.length>1?'<select onchange="loadSheet(db.src,+this.value)">'+tabs.map((x,i)=>opt(i,x,db.src?.i)).join('')+'</select>':'')+(!demo()&&db.directions.length?L('定位文件',`call('dir','directions')`):'')+B('更新岗位表','sourceDialog()')+'<small class="mini">自动：'+(saved.mine?.watch===false?'暂停':'开启')+'</small>'+B('导入岗位表','loadSheet()','','plus'))
if(results&&!results.pools)results.pools=jobPools()
let right=rows.length?resultsHead()+'<div class="row gap"><input id=search placeholder="搜索当前清单" value="'+E(query)+'" onchange="query=this.value;pg=0;paint()"><button class="tiny" id="clearFilters" onclick="clearAllFilters()" hidden>清除全部筛选</button><span id=count></span><div id=add></div></div>'+
'<div class="scroll gap"><table><thead><tr><th><input type=checkbox id=allRows onchange="markPage(this.checked)"></th>'+rawCols().map((i,z)=>'<th>'+L(head[i]+(sortKey===i?(asc?' ↑':' ↓'):''),`toggleSort(${i})`)+'<button class="fpBtn'+(filters[i]?.length?' on':'')+'" data-i="'+i+'" onclick="openFilter(event,'+i+')">'+E(filterLabel(i))+'</button></th>'+(z===1&&results?'<th>匹配说明<button class="fpBtn'+(filters.__why&&filters.__why.length?' on':'')+'" data-i="__why" onclick="openFilter(event,\'__why\')">'+E(filterLabel('__why'))+'</button></th>':'')).join('')+'</tr></thead><tbody></tbody></table></div><div id=pages class="line gap"></div><p class="mini">点单位查看原因和原表各列。待核项仍在候选内，请以公告为准。</p>':empty('导入一份岗位表','支持 Excel 和 CSV。已有目标可以先填左侧条件。',P('选择表格','loadSheet()'),'jobs')
return h+'<div class="jobs">'+card(prefs(profileGoal()))+card(right)+'</div>'}
