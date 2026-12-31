
let head=[],rows=[],tabs=[],pg=0,filters={},query='',chosen=new Set,sortKey=-1,asc=true,idx={},sheetToken=0,marked=new Set,queueFocus='',clock=null,playing=false,buffer=[],columns={kind:['招聘类型','岗位类型','工作类型','用工性质'],company:['单位','公司','企业名称','单位名称','公司名称','企业'],role:['岗位','主要岗位','职位','岗位名称','职位名称','招聘岗位'],url:['投递链接','网申链接','投递入口','申请链接','链接'],city:['工作地点','就业地点','城市','地点'],jd:['岗位职责','招聘要求','岗位要求','职位描述'],site:['平台','投递平台'],due:['截止日期','截止时间']}
function resetList(){dropRank();tabKind="";sheetToken++;head=[];tabs=[];rows=[];pg=0;filters={};query='';chosen.clear();marked.clear();sortKey=-1;queueFocus='';buffer=[]}
function setTable(table,sheets,index){
dropRank();let n=table.slice(0,24).findIndex(r=>r.filter(x=>Object.values(columns).flat().includes(String(x).trim())).length>=2);if(n<0)n=0
let width=table.reduce((w,r)=>Math.max(w,r.length),0);if(width>500||width===0)throw Error('请选用 1 至 500 列的有效表格。')
head=Array.from({length:width},(_,i)=>String(table[n]?.[i]||'列 '+(i+1)).trim());idx={};for(let [k,aliases] of Object.entries(columns))idx[k]=head.findIndex(h=>aliases.includes(h))
if(idx.company<0)idx.company=0
rows=table.slice(n+1);tabs=sheets;pg=0;filters={};query='';sortKey=-1;chosen.clear()
for(let i=0;i<head.length;i++)if(/日期|截止时间/.test(head[i]))for(let r of rows)if(/^\d{5}$/.test(r[i]))r[i]=new Date((+r[i]-25569)*86400000).toISOString().slice(0,10)}
async function loadSheet(src,index=0,stamp=""){
if(demo())return modal('导入自己的表格','自有表格只导入个人空间。切换后再点「导入岗位表」。',P('进入个人空间','changeMode()'))
if(!src)src=await call('table');if(!src||demo())return;let token=++sheetToken;busySheet++;try{
toast('正在本机读取岗位表…');let f=new File([await (await localFile(src.key)).blob()],src.name)
let w=new Worker('reader.js');try{
let a=await new Promise((res,rej)=>{w.onmessage=e=>res(e.data);w.onerror=e=>rej(Error(e.message));w.postMessage({f,i:index})})
if(token!==sheetToken)return;if(a.error||!a.rows?.length)throw Error(a.error||'表格为空。');if(stamp&&!autoOk(a))throw Error('未检测到唯一的完整岗位工作表。');if(stamp&&(screening||chosen.size||running||playing||$('dialog').open||['INPUT','SELECT','TEXTAREA'].includes(document.activeElement?.tagName)))return;setTable(a.rows,a.tabs,index);if(stamp){db.imported=stamp;db.rejected='';db.syncNotice='已自动导入 '+src.name+' · '+rows.length+' 条 · '+new Date().toLocaleString('zh-CN')}
db.src={...src,i:index};delete db.srcs;await save();if(page==='jobs'||stamp&&page==='settings')go();toast(`已读取 ${rows.length.toLocaleString()} 条 · ${head.length} 列`)
}finally{w.terminate()}}finally{busySheet--}}
function headerRow(rows,tab){
 if(!rows||rows.length<2)return -1
 if((tab||[]).slice(1).some(s=>!/^\s*(说明|使用说明|填表说明|更新说明|帮助|备注|readme)\s*$/i.test(s)))return -1
 let n=rows.slice(0,24).findIndex(r=>['company','role'].every(k=>r.some(t=>columns[k].includes(String(t).replace(/^\uFEFF/,'').trim()))))
 return n>=0&&!rows[n].includes('投递状态')&&rows.slice(n+1,n+25).some(r=>r.filter(t=>String(t||'').trim()).length>=2)?n:-1}
function mergeSheets(parts){
 let head=[],pos={},pairs=[],skipped=[],dup=0
 const nm=x=>String(x??'').replace(/^\uFEFF/,'').trim()
 for(let p of parts){
  let rows=p.rows||[],n=p.error?-1:headerRow(rows,p.tabs)
  if(n<0){skipped.push(p.name);continue}
  let hdr=rows[n].map((x,i)=>nm(x)||('列 '+(i+1)))
  let map=hdr.map((name,i)=>{if(pos[name]==null){pos[name]=head.length;head.push(name)}return pos[name]})
  for(let r of rows.slice(n+1)){
   if(!r.some(x=>nm(x)))continue
   let a=new Array(head.length).fill('')
   r.forEach((x,i)=>{if(i<map.length)a[map[i]]=x})
   pairs.push([a,p.name])
  }
 }
 const base=head.length;head.push('来源表')
 let rows=[],seen=new Set()
 const colIdx=k=>{for(let i=0;i<base;i++)if(columns[k].includes(head[i]))return i;return -1}
 const ci=colIdx('company'),ri=colIdx('role'),ui=colIdx('url'),di=colIdx('due'),yi=colIdx('city')
 const keyOf=a=>{let c=nm(a[ci]).toLowerCase(),r=nm(a[ri]).toLowerCase();if(!c||!r)return '';let u=nm(a[ui]).toLowerCase();if(u)return c+'|'+r+'|'+u;let y=nm(a[yi]).toLowerCase(),d=nm(a[di]).toLowerCase();if(!y&&!d)return '';return c+'|'+r+'|'+y+'|'+d}
 for(let [a,name] of pairs){
  while(a.length<base)a.push('')
  a.push(name)
  let k=keyOf(a)
  if(k){if(seen.has(k)){dup++;continue}seen.add(k)}
  rows.push(a)
 }
 return {head,rows,dup,skipped,used:parts.length-skipped.length}}
async function loadMerged(files,stamp,quiet=false){
 if(demo())return
 if(!files||!files.length)throw Error('岗位下载文件夹里没有可用岗位表')
 let token=++sheetToken;busySheet++
 try{
  toast('正在本机读取岗位表…')
  let parts=[]
  for(let f of files){
   if(token!==sheetToken)return
   let file=new File([await (await localFile(f.key)).blob()],f.name)
   let w=new Worker('reader.js')
   try{
    let a=await new Promise((res,rej)=>{w.onmessage=e=>res(e.data);w.onerror=e=>rej(Error(e.message));w.postMessage({f:file,i:0})})
    parts.push(a.error?{name:f.name,rows:[],tabs:[],error:a.error}:{name:f.name,rows:a.rows||[],tabs:a.tabs||[]})
   }catch(e){parts.push({name:f.name,rows:[],tabs:[],error:String(e.message||e)})}finally{w.terminate()}
  }
  if(token!==sheetToken)return
  let m=mergeSheets(parts)
  if(!m.rows.length)throw Error('没有识别到有效的岗位表（需含单位和岗位表头）')
  let msg=`已合并 ${m.used} 个岗位表 · ${m.rows.length.toLocaleString()} 条`+(m.dup?` · 跨表去重 ${m.dup.toLocaleString()} 条`:'')+(m.skipped.length?` · 跳过 ${m.skipped.length} 个（${m.skipped.slice(0,3).join('、')}${m.skipped.length>3?' 等':''}）`:'')+` · ${new Date().toLocaleString('zh-CN')}`
  setTable([m.head,...m.rows],[],0)
  if(!quiet){db.srcs=files;delete db.src;db.imported=stamp;db.rejected='';db.syncNotice=msg;await save();if(page==='jobs'||page==='settings')go();toast(msg)}
  return m
 }finally{busySheet--}}
const get=(r,k)=>String(r[idx[k]]||'').trim(),words=x=>String(x||'').toLowerCase().split(/[\s,，、;；/|]+/).filter(Boolean)
function toggleSort(i){asc=sortKey===i?!asc:true;sortKey=i;pg=0;paint()}
let visibleIds=[],paintKey=''
function paint(){
let q=query.toLowerCase(),f=Object.entries(filters).filter(([i,s])=>s&&s.length).map(([i,s])=>[i==='__why'?'__why':+i,new Set(s)])
let list=(results?results.pools[view]:Array.from(rows.keys())).filter(i=>{let r=rows[i];return (!q||r.some(x=>String(x).toLowerCase().includes(q)))&&!f.some(([j,t])=>j==='__why'?!whyTags(i).some(x=>t.has(x)):!t.has(String(r[j]??'').trim()))})
if(sortKey>=0)list.sort((a,b)=>(asc?1:-1)*String(rows[a][sortKey]||'').localeCompare(String(rows[b][sortKey]||''),'zh-CN',{numeric:true}))
let n=Math.max(1,Math.ceil(list.length/40));pg=Math.min(pg,n-1);visibleIds=list.slice(pg*40,pg*40+40)
$('#count').textContent=`${list.length.toLocaleString()} 条`
$('tbody').innerHTML=visibleIds.map(i=>`<tr><td><input type=checkbox ${chosen.has(i)?'checked':''} onchange="if(this.checked)chosen.add(${i});else chosen.delete(${i});pickState()"></td>${rawCols().map((j,z)=>`<td><div title="${E(rows[i][j])}">${idx.company===j?L(rows[i][j]||'查看详情',`rawRow(${i})`):E(rows[i][j])}</div></td>${z===1&&results?'<td>'+reason(i)+'</td>':''}`).join('')}</tr>`).join('')||`<tr><td colspan="${head.length+1}">未找到符合条件的岗位，请调整筛选条件。</td></tr>`
$('#pages').innerHTML=(pg?B('上一页','pg--;paint()','tiny'):'')+`第 ${pg+1} / ${n} 页`+(pg+1<n?B('下一页','pg++;paint()','tiny'):'')+L('清除勾选','chosen.clear();paint()')
let pk=pg+'|'+query+'|'+(results?view:'')+'|'+JSON.stringify(filters);if(pk!==paintKey){paintKey=pk;$('.scroll').scrollTop=0}pickState();syncFilterBtns()}
function whyTags(i){
 if(!results)return []
 let [score,dir,why,flags]=results.rows[i]
 return score<0?['未入选']:[dir||'资格初筛通过',...(score>=0&&flags.length?['待核']:[])]
}
function colCounts(j){
 let pool=results?results.pools[view]:Array.from(rows.keys()),m=new Map()
 if(j==='__why'){for(let i of pool)for(let v of whyTags(i))m.set(v,(m.get(v)||0)+1)}
 else for(let i of pool){let v=String(rows[i][j]??'').trim();m.set(v,(m.get(v)||0)+1)}
 return [...m].sort((a,b)=>a[0]===''?1:b[0]===''?-1:a[0].localeCompare(b[0],'zh-CN',{numeric:true}))
}
function filterLabel(i){let f=filters[i];return f&&f.length?(f.length===1?(f[0]||'（空白）'):'已选 '+f.length+' 项'):'全部 ▾'}
let fpIndex=-1,fpVals=[],fpSel=new Set(),fpQ=''
function syncFilterBtns(){
 if(fpIndex>=0&&!$('#fp'))fpIndex=-1
 for(let b of all('.fpBtn[data-i]')){let raw=b.dataset.i,i=raw==='__why'?'__why':+raw;b.classList.toggle('on',!!(filters[i]&&filters[i].length));b.textContent=filterLabel(i)}
 let cf=$('#clearFilters');if(cf)cf.hidden=!(Object.keys(filters).some(i=>filters[i]&&filters[i].length)||query)
}
function applyFilter(i,sel){if(sel&&sel.length)filters[i]=sel;else delete filters[i];pg=0;paint()}
function fpRender(q=''){
 fpQ=q
 let panel=$('#fp');if(!panel||fpIndex<0)return
 let hits=fpVals.filter(([v])=>!fpQ||String(v).toLowerCase().includes(fpQ.toLowerCase()))
 let show=hits.slice(0,200),list=$('#fpList')
 list.innerHTML=show.map(([v,n])=>'<label class="fpItem"><input type="checkbox" value="'+E(v)+'"'+(fpSel.has(v)?' checked':'')+' onchange="fpToggle(this.value,this.checked)"><span>'+E(v||'（空白）')+'</span><small>'+n+'</small></label>').join('')||'<p class="mini">没有可选值</p>'
 let hint=$('#fpHint');if(hint)hint.textContent=hits.length>200?'显示前 '+show.length+' / 共 '+hits.length+' 项，继续输入缩小范围':(fpQ?'匹配 '+hits.length+' 项':'')
 let on=$('#fpAll');if(on)on.checked=!!hits.length&&hits.every(([v])=>fpSel.has(v))
}
function fpToggle(v,on){if(on)fpSel.add(v);else fpSel.delete(v);applyFilter(fpIndex,[...fpSel])}
function fpAll(on){let hits=fpVals.filter(([v])=>!fpQ||String(v).toLowerCase().includes(fpQ.toLowerCase()));for(let [v] of hits)on?fpSel.add(v):fpSel.delete(v);applyFilter(fpIndex,[...fpSel]);fpRender(fpQ)}
function fpClear(){fpSel.clear();applyFilter(fpIndex,[]);fpRender(fpQ)}
function closeFilter(){if(fpIndex>=0){let p=$('#fp');if(p)p.remove();fpIndex=-1}}
function clearAllFilters(){filters={};query='';if($('#search'))$('#search').value='';pg=0;paint()}
function openFilter(ev,i){
 ev.stopPropagation()
 if(fpIndex===i){closeFilter();return}
 closeFilter();fpIndex=i
 fpVals=colCounts(i);fpSel=new Set(filters[i]||[]);fpQ=''
 let el=document.createElement('div');el.id='fp';el.className='fp'
 el.innerHTML='<input id="fpq" placeholder="搜索选项（输入关键词过滤）" oninput="fpRender(this.value)">'+
  '<label class="fpAll"><input type=checkbox id="fpAll" onchange="fpAll(this.checked)">全选当前显示</label>'+
  '<small class="mini" id="fpHint" style="display:block"></small>'+
  '<div class="fpList" id="fpList"></div>'+
  '<div class="line fpFoot"><button class="tiny" onclick="fpClear()">清空</button><button class="primary tiny" onclick="closeFilter()">完成</button></div>'
 el.onclick=e=>e.stopPropagation()
 document.body.appendChild(el)
 let r=ev.currentTarget.getBoundingClientRect()
 fpRender('')
 let w=el.offsetWidth,h=el.offsetHeight
 el.style.left=Math.max(8,Math.min(r.left,innerWidth-w-8))+'px'
 el.style.top=(r.bottom+6+h>innerHeight-8?Math.max(8,r.top-h-6):r.bottom+6)+'px'
}
document.addEventListener('click',closeFilter)
addEventListener('scroll',e=>{if(fpIndex>=0&&!(e.target&&e.target.closest&&e.target.closest('#fp')))closeFilter()},true)
function reasonText(i){let [score,dir,why,flags]=results.rows[i];return [score<0?'手动加入':dir||'资格初筛通过',...[...why,...flags].map(n=>results.labels[n])].join(' · ')}
function pickState(){$('#add').innerHTML=P('加入看板 ('+chosen.size+')','addJobs()');$('#add button').disabled=!chosen.size||screening;$('#allRows').checked=!!visibleIds.length&&visibleIds.every(i=>chosen.has(i))}
function markPage(on){for(let i of visibleIds)on?chosen.add(i):chosen.delete(i);paint()}
function rawRow(i){modal('岗位详情',reason(i,true)+head.map((k,j)=>`<div class="mini"><small>${E(k)}</small><div class="preview">${E(rows[i][j])}</div></div>`).join(''),P('加入看板',`addJobs([${i}])`))}
function addJobs(ids=[...chosen]){
if(screening)return toast('请等筛选结束。')
if(results&&ids.some(i=>results.rows[i][0]<0)&&!confirm('含未通过筛选的岗位，确定手动加入看板吗？'))return
if(!ids.length||ids.length>200)return toast('每次请选 1 至 200 条。')
let n=0;for(let i of ids){let r=rows[i],j=Object.fromEntries(Object.keys(columns).map(k=>[k,get(r,k)]));j.url=safe(j.url);j.role=j.role||'待补岗位'
if(db.board.some(x=>x.role===j.role&&x.company===j.company&&x.city===j.city&&x.url===j.url&&kindOf(x)===j.kind))continue
db.board.unshift({...j,id:id(),status:0,rev:0,cv:'',match:results?reasonText(i):'',raw:head.map((t,k)=>[t,r[k]||''])});n++}
chosen.clear();tabKind='';go('board');toast(`已加入 ${n} 条，跳过 ${ids.length-n} 条重复项。`)}
function siteName(j){return j.site||(safe(j.url)?new URL(j.url).hostname:'待补链接')}
function usable(){return db.board.filter(j=>j.status<3)}
// 投递看板已改为 17 列台账同构视图，见 track.js（board / refreshBoard）
function detail(k){let j=job(k)||{};modal(k?'岗位详情':'添加目标岗位',(j.status>=3?`<h3>${E(jn(j))}</h3>`:field('单位','co',j.company)+field('岗位','role',j.role)+field('招聘类型','kind',kindOf(j),'如 实习、春招、秋招')+field('官网链接 · 选填','url',j.url,'https://…')+field('网申链接 · 选填（自动填写用）','applyUrl',j.applyUrl||'','https://…')+area('岗位要求 · 用于针对性改稿','jd',j.jd))+'<label>下次跟进日期 · 选填<input id=follow type=date value="'+E(j.follow||'')+'"></label>'+area('进展和备注','note',j.note,2)+(Array.isArray(j.events)&&j.events.length?'<details><summary>进度记录</summary>'+j.events.map(e=>'<p>'+E(new Date(e.at).toLocaleString('zh-CN')+'　'+stage[e.from]+' → '+stage[e.to]+'　'+(cv(e.cv)?.name||'')+(e.src||e.source?'　'+(e.src||e.source):''))+'</p>').join('')+'</details>':'')+(j.importBlock?'<label><input type=checkbox id=allowRetry> 已核对导入状态，允许重新纳入方案</label>':'')+(j.match?'<div class="notice">'+E(j.match)+'</div>':'')+(rawPairs(j).length?`<details><summary>原表各列</summary>${rawPairs(j).map(([t,a])=>`<p>${E(t)}　${E(a)}</p>`).join('')}</details>`:''),(k?L('移出看板',`removeJob('${k}')`):'')+P('保存',`saveJob('${k||''}')`))}
function saveJob(k){let j=job(k)||{id:id(),rev:0,status:0,cv:''}
if(j.status<3){let url=safe(v('url')),apUrl=v('applyUrl')?safe(v('applyUrl')):'';if(!v('co')||!v('role')||v('url')&&!url||v('applyUrl')&&!apUrl)return toast('请填好单位、岗位，网址只支持 HTTPS。')
if(kindOf(j)!==v('kind')||j.role!==v('role')||j.company!==v('co')||j.url!==url||(j.applyUrl||'')!==apUrl||j.jd!==v('jd')){Object.assign(j,{kind:v('kind'),company:v('co'),role:v('role'),url,applyUrl:apUrl,jd:v('jd'),rev:j.rev+1,checked:false,receipt:'',status:j.cv?1:0});if(!demo())j.site=''}}
if($('#allowRetry')?.checked)j.importBlock='';j.note=v('note');j.follow=v('follow');if(!k)db.board.unshift(j);ledgerTouch();go()}
function removeJob(k){if(!confirm('移出岗位及其队列记录？已保存的简历版本仍保留。'))return;db.board=db.board.filter(j=>j.id!==k);db.queue=db.queue.filter(i=>i!==k);marked.delete(k);ledgerTouch();go('board')}
function statusFor(k,n,src){let j=job(k),was=j.status;if(was<3&&n>=3&&n<7&&!confirm('确认已由本人在官网投递？本次选版将锁定。')||was>=3&&n<3&&!confirm('重新打开记录并允许换版？'))return go()
if(was!==n){j.events??=[];j.events.push({at:new Date().toISOString(),from:was,to:n,cv:j.cv,src:src||'本人登记'});if(was<3&&n>=3&&n<7)j.submittedAt=new Date().toISOString()}if(n===3&&was<3){j.receipt=j.receipt||'本人已在官网提交';j.checked=false}j.status=n;if(n<3)delete j.platformCV;if(n>=3){marked.delete(k);db.queue=db.queue.filter(i=>i!==k);j.rev++}ledgerTouch();go()
if(!demo()&&!host.lab&&typeof call==='function'){
 if(n===3&&was<3)call('gateMark','G4|'+k+'|pass').catch(e=>toast('G4 审核单未写入（需先过 G0 静默预备）：'+e.message));
 else if(n===2&&src==='网申队列')call('gateMark','G3|'+k+'|pass').catch(()=>{});
}}
// 0.4.55 状态自动识别：点开网申链接只记「草稿待核」，不切页、不弹模态、不推断「已投递」
function markApplyOpen(k,src){let j=job(k);if(!j||j.status>=3||demo())return;let t=j.track||(j.track={});if(t.progress)return;t.progress='草稿待核';t.updatedAt=todayStr();j.applyOpenedAt=new Date().toISOString();if(typeof ledgerTouch==='function')ledgerTouch();save();toast('已记录：正在填写网申（草稿待核），回投递看板可见。')}
function openSite(k,inside){let j=job(k);if(!j)return;if(hostnameKey(j.url)){markApplyOpen(k,'平台');return platformOpen(hostnameKey(j.url),j.url,'task')}if(demo())return toast('示例不访问官网。');if(!safe(j.url))return detail(k)
markApplyOpen(k,'官网');return openWeb(j.url)}
function enqueue(keys){stopQueue();let a=keys.filter(k=>job(k)?.status<3);if(!a.length)return toast('先勾选待投岗位。');db.queue=[...new Set([...db.queue,...a])].sort((a,b)=>siteName(job(a)).localeCompare(siteName(job(b))));queueFocus=a[0];marked.clear();go('queue')}
function stopQueue(){clearTimeout(clock);playing=false;progress=''}
function pauseQ(){stopQueue();go('queue');toast('已暂停，已完成的复查继续保留。')}
function sheetBar(){
 if(demo()||host.lab)return '';
 let s=afStatus||{},i=afInfo||{},busy=!!(s.busy||i.busy),inst=!!(s.installing||i.installing),kind=s.kind||i.kind||'';
 let working=kind==='sheet'&&(busy||inst),st=working?(s.stage||'正在生成网申填写清单…'):'';
 return '<div class="sheetBar" id="sheetBar"><button type="button" class="sheetBtn" onclick="afStart(\'sheet\')"'+(busy||inst?' disabled':'')+'>'+(working?'正在生成网申填写清单…':'打开网申填写清单（手动逐项复制）')+'</button><div class="sheetTxt"><b>自动填写卡住 / 想自己填：</b>点这里直接生成并打开本地 HTML 清单——按「基本信息 / 教育 / 实习 / 项目 / 技能 / 意向」分类折叠，顶部能搜索，每项单独「复制」贴到官网；填完回这里点「本人已提交」。'+(st?'<span class="sheetSt">'+E(st)+'</span>':'')+'</div></div>'
}
function afTargetUrl(j){return String(j&&(j.applyUrl||(j.url&&!hostnameKey(j.url)?j.url:''))||'')}
function queueGuide(){
return `<div class="guideBanner" role="note">
 <div class="gHead"><span class="gTag">操作步骤</span>网申按这三步走，卡住了用清单兜底</div>
 <ol class="gSteps">
  <li><b>点「① 打开登录浏览器（先登录官网）」</b>：自动弹出独立浏览器并打开当前岗位官网，在里面注册 / 登录，进到投递页。</li>
  <li><b>回到这里点「② 自动填写」</b>：引擎接管刚才那个浏览器，按网申档案补空白字段、回读校验，停在提交前。</li>
  <li><b>本人核对后在浏览器里点提交</b>，回工作台点「本人已提交」；只填好没提交就点「登记为草稿待核」。</li>
  <li><b>自动填写卡住 / 想自己填</b>：点上面固定的「打开网申填写清单（手动逐项复制）」，打开本地 HTML 清单（按分类折叠、可搜索），每项单独点「复制」自己贴到官网表单；填完同样回这里点「本人已提交」。</li>
 </ol>
 <p class="gNote">登录态保存在这个独立浏览器里，下次不用重登；提交永远由你本人点。</p>
</div>`}
const qLeft=s=>card(s).replace('<div class="card">','<div class="card qLeft">'),qRight=s=>card(s).replace('<div class="card">','<div class="card qRight">');
function queue(){
let a=db.queue.map(job).filter(j=>j&&j.status<3),checked=a.filter(j=>j.checked).length
if(!a.some(j=>j.id===queueFocus))queueFocus=a[0]?.id||''
let h=title('网申队列',demo()?'虚构表单演练 · 同一时间只处理一个岗位，不访问外网。':'按平台归组 · 同一时间只处理一个岗位；照下方步骤点，卡住可用手动清单。',syncBtn()+B('从看板添加',`go('board')`)+(!demo()&&!host.lab&&a.some(x=>afTargetUrl(x))?B('批量自动填写','afBatchStart()','sel'):'')+(demo()&&a.length?(playing?P('暂停队列','pauseQ()'):P(checked===a.length?'重新演练':'开始批量演练','playQueue()')):''))
if(!a.length)return h+empty('没有待处理的网申','选择看板中尚未投递的岗位。',usable().length?P('加入全部待投岗位 ('+usable().length+')','enqueue(usable().map(j=>j.id))'):B('去投递看板',`go('board')`),'queue')
let j=job(queueFocus),c=cv(j.cv)
return h+sheetBar()+queueGuide()+`<div class="queue">${qLeft(`<b>已复查 ${checked} / ${a.length}</b><div class="progress"><i style="width:${100*checked/a.length}%"></i></div>`+a.map((x,i)=>`${!i||siteName(a[i-1])!==siteName(x)?`<p class="gap">${E(siteName(x))}</p>`:''}<button class="qrow ${x.id===queueFocus?'sel':''}" ${playing?'disabled':''} onclick="queueFocus='${x.id}';go()"><b>${E(x.company)}</b><small>${E(x.role)} · ${x.checked?'待本人复核':!x.cv?'缺简历':playing&&x.id===queueFocus?'演练中':'待处理'}</small></button>`).join(''))}${qRight(row(`<h2>${E(jn(j))}</h2><p>${E(c?.name||'请先选择简历')}</p>`,playing?T('演练中'):B('选择简历',`bindCV('${j.id}')`))+filesFor(c)+`<div class="divider"></div>`+(demo()?`<h3>示例官网　${T('仅演练','gold')}</h3><div class="two">${['姓名','邮箱','毕业院校','专业'].map((k,i)=>`<label>${k}<input readonly value="${E(i===2?'已有院校，不覆盖':j.checked||playing&&buffer.includes(i)?db.profile[k]:'')}"></label>`).join('')}</div><div class="notice gap">${E(progress||j.receipt||'点击开始批量演练，观察依次补空、保留原值、标记人工项。')}</div>`:`<div class="well">${E(afTargetUrl(j)||'请先到岗位详情补全网申链接（或官网链接）')}</div>`+(j.outreach?.status==='需网申'?`<div class="notice gap">平台提示该岗位需网申 / 需完善简历：在岗位详情补上「网申链接」后点上方「批量自动填写」，填完停在提交前由本人点提交。</div>`:'')+(afTargetUrl(j)?'':`<div class="line gap">${P('补充网申链接',`detail('${j.id}')`)}</div>`)+`<p class="gap">先点下方「① 打开登录浏览器」完成登录，再点「② 自动填写」；登录一次长期保留，下次直接自动填写。</p>`)+`<div id="afBox">${afBoxInner()}</div><div class="warn gap">请本人核对企业、志愿限制、附件、验证码与声明。复核完成不代表已投递。</div>`+(playing?'':`<div class="line gap">${L('移出队列',`db.queue=db.queue.filter(x=>x!=='${j.id}');go()`)}${B('登记为草稿待核',`job('${j.id}').checked=true;statusFor('${j.id}',2,'网申队列')`)}${!demo()?P('本人已提交',`statusFor('${j.id}',3,'网申队列')`):''}</div>`))}</div>`}
function playQueue(){
if(!demo()||playing)return
if(db.queue.every(i=>job(i).checked))for(let i of db.queue){job(i).checked=false;job(i).receipt=''}
playing=true
function next(){let k=db.queue.find(i=>!job(i).checked&&job(i).cv);if(!k){stopQueue();go('queue');return toast('演练已结束。缺简历的岗位保留等待，未投递。')}
queueFocus=k;buffer=[];progress='按顺序补入虚构资料…';$('main').innerHTML=queue()
function tick(){if(!playing||page!=='queue')return;if(buffer.length<3){buffer.push([0,1,3][buffer.length]);$('main').innerHTML=queue();clock=setTimeout(tick,530);return}
let j=job(k);j.checked=true;j.status=2;j.receipt='模拟回读一致 3 项，保留院校原值。附件和验证码待本人核对。';progress='';$('main').innerHTML=queue();save();clock=setTimeout(next,820)}
clock=setTimeout(tick,480)}next()}


let busySheet=0,watching=false,observed='',lastSkip='',tabKind=''
function kindOf(j){return j.kind||rawPairs(j).find(([k])=>columns.kind.includes(k))?.[1]||''}
function internship(s,role=''){return /实习|intern(?:ship)?\b/i.test(s||role)}
function matchKind(s,role,key){
if(!key)return true
if(key==='intern')return internship(s,role)
if(key==='campus')return /校招|春招|秋招|应届|校园招聘/.test(s)
if(key==='unknown')return !s&&!internship(s,role)
if(key==='other')return !!s&&!internship(s)&&!/校招|春招|秋招|应届|校园招聘/.test(s)
return true}
function kindSelect(active,action){
return `<select aria-label="招聘类型" onchange="${E(action)}">${[['','全部招聘类型'],['intern','实习'],['campus','校招（含春秋招）'],['other','其他类型'],['unknown','类型待核']].map(([k,t])=>opt(k,t,active)).join('')}</select>`}
function sourceBody(){
let m=saved.mine
return `<div class="well"><b>下载后自动导入</b>　${T(m.watch===false?'已暂停':'已开启','green')}<p>把下载的校招岗位表（.xlsx / .csv）放进下面的「岗位下载」文件夹，可以放多张。工作台启动后自动检查一次，此后每 5 分钟并切回窗口时检查一次，自动合并文件夹内全部岗位表，也可点「更新岗位表」→「立即检查下载目录」。</p><p>${E(host.incoming)}</p><div class="line mini">${B('打开下载目录',`call('dir','download')`)}${L(m.watch===false?'重新开启':'暂停识别','toggleWatch()')}</div></div>
<p class="mini">自动扫描文件夹内所有岗位表：按表头列名对齐合并成一张总表，末尾「来源表」标注文件，跨表重复岗位（同单位+同岗位+同链接，或同单位+同岗位+同地点+同截止）只留新表那条；识别不到岗位表头的文件跳过并在提示里列出。全部无效或文件夹为空时不会清空当前岗位表。保留看板和原表副本。选岗中或编辑中会延后到操作完成。</p>
${m.syncNotice?`<p class="notice mini">${E(m.syncNotice)}</p>`:''}`}
function sourceDialog(){if(demo())return modal('岗位表更新','在个人空间设置下载文件夹。示例不读取你的下载文件。',P('进入个人空间','changeMode()'));modal('岗位表更新',sourceBody(),B('手动选择表格','closeD();loadSheet()')+P('立即检查下载目录','closeD();checkDownload(true)'))}
async function toggleWatch(){saved.mine.watch=saved.mine.watch===false;await save();if($('dialog').open)sourceDialog();else go()}
function autoOk(a){
if(!a.rows||a.tabs.slice(1).some(s=>!/^\s*(说明|使用说明|填表说明|更新说明|帮助|备注|readme)\s*$/i.test(s))||a.rows.length<2)return false
let n=a.rows.slice(0,24).findIndex(r=>['company','role'].every(k=>r.some(t=>columns[k].includes(String(t).trim()))))
return n>=0&&!a.rows[n].includes("投递状态")&&a.rows.slice(n+1,n+25).some(r=>r.filter(t=>String(t||'').trim()).length>=2)}
function deferUpdate(){return host.lab||screening||demo()||!!busySheet||running||playing||chosen.size||$('dialog').open||['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName)}
async function checkDownload(now=false,quiet=false,force=false){
if(watching||demo()||!now&&saved.mine?.watch===false)return
if(deferUpdate()){if(now)toast('请先完成当前操作，或处理已勾选的岗位。');return}
watching=true
try{
let item=await call('candidate')
if(!item){if(now&&!quiet)toast('暂无已完成的 XLSX 或 CSV，请检查文件夹或稍后重试。');return}
if(item.stamp===db.imported){if(now&&!quiet)toast('岗位下载文件夹里的岗位表已全部导入。');return}
if(!now&&(lastSkip===item.stamp||item.stamp===db.rejected))return
if(!force&&!now&&observed!==item.stamp){observed=item.stamp;return}
if(deferUpdate())return
let f=await call('candidate',item.stamp);if(!f||deferUpdate()){if(now&&!quiet)toast('文件可能正在写入，请稍后重试。');return}
try{await loadMerged(f.files,item.stamp)}catch(err){if(demo())return;db.rejected=lastSkip=item.stamp;db.syncNotice='没有替换原表。'+item.name+' · '+err.message+' 请使用手动导入。';await save();toast(db.syncNotice);if(page==='settings'&&!$('dialog').open)go()}
}finally{watching=false}}

