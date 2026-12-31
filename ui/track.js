'use strict'
// 投递看板（与 LYSKILL-apply-track 台账 17 列同构 · 2026-12-22）
const T_PROGRESS=['已发现(待投递)','草稿待核','投递待核对','已投递','筛选中','测评','笔试','面试','面试·AI面','面试·一面','面试·二面','面试·三面','面试·终面','面试·HR面','offer','入职','简历挂','笔试挂','面试挂','主动放弃','超时无回应']
const T_STATE=['等消息','等我回复','等待中','待投递','待确认','等待开始','待参加','已考待结果','已过','已结束','未过','未通过','被调剂','已放弃','解约','无回应']
const T_NEXT=['测评','笔试','面试·AI面','面试·一面','面试·二面','面试·三面','面试·终面','面试·HR面','体检','背调','offer审批','待回复','无']
const T_EMPLOYER=['央国企','市属国企','省属国企','私企','外企','事业单位','科研','医院','高校','国际组织','其他','待确认']
const T_CHANNEL=['企业官网','校招平台','招聘平台','内推','双选会','其他']
const T_TERM=['简历挂','笔试挂','面试挂','主动放弃','超时无回应']
const T_ACTION=['待投递','待答复','等我回复','待参加','等待开始','待确认']
const T_COLS=[['company','单位'],['industry','行业'],['role','岗位'],['city','就业地点'],['employer','雇主类型'],['url','投递链接'],['appliedAt','投递时间'],['channel','渠道'],['cvName','简历版本'],['progress','进展'],['progressState','进展状态'],['updatedAt','状态更新日'],['nextType','下一节点类型'],['nextDate','下一节点日期'],['intent','意向度'],['source','来源'],['note','备注']]
let boardSort={k:'',asc:true},boardQ='',boardProg='',boardFilters={},tFpKey='',tFpVals=[],tFpSel=new Set(),tFpQ=''
const todayStr=()=>new Date().toLocaleDateString('sv-SE')
function tChannelOf(j){
 let site=String(j.site||'')
 if(/官网|企业自建|官网直搜/.test(site)||/官网/.test(String(j.source||'')))return '企业官网'
 if(['BOSS直聘','智联招聘','前程无忧','猎聘','应届生'].includes(site)||['BOSS直聘','智联招聘','前程无忧','猎聘','应届生'].includes(platformOf(j)))return '招聘平台'
 return site?'校招平台':''
}
function tProgressOf(j){
 let t=j.track||{}
 if(t.progress)return t.progress
 if(j.outreach?.status==='待核对')return '投递待核对'
 if(j.outreach?.status==='已投递'||j.platformCV)return '已投递'
 if(j.status===2)return '草稿待核'
 if(j.af&&String(j.af.code)==='0')return '草稿待核'
 if(j.outreach?.status==='已打招呼'&&j.status<3)return '已发现(待投递)'
 return ({0:'已发现(待投递)',1:'已发现(待投递)',2:'草稿待核',3:'已投递',4:'笔试',5:'面试',6:'offer',7:'已结束'})[j.status]||'已发现(待投递)'
}
function tStateOf(j,t){
 if(t.progressState)return t.progressState
 let p=t.progress,n=t.nextType
 if(p==='已发现(待投递)')return '待投递'
 if(p==='草稿待核'||p==='投递待核对')return '待确认'
 if(p==='已投递'||p==='筛选中')return '等待中'
 if(p==='测评'||p==='笔试'||p.startsWith('面试'))return ['待回复','无',''].includes(n||'')?'已考待结果':'待参加'
 if(p==='offer')return '待答复'
 if(p==='入职')return '已结束'
 if(['简历挂','笔试挂','面试挂'].includes(p))return '未通过'
 if(p==='主动放弃')return '已放弃'
 if(p==='超时无回应')return '无回应'
 return '待确认'
}
function trackView(j){
 let t=j.track||{},raw=x=>String(rawPairs(j).find(r=>r[0]===x)?.[1]||'')
 let o={
  company:j.company||'',role:j.role||'',city:j.city||'',
  industry:t.industry||raw('行业')||raw('所属行业')||raw('单位行业')||'',
  employer:t.employer||raw('雇主类型')||raw('单位性质')||raw('企业性质')||'',
  appliedAt:t.appliedAt||(j.submittedAt?String(j.submittedAt).slice(0,10):''),
  channel:t.channel||tChannelOf(j),
  progressState:'',
  updatedAt:t.updatedAt||(Array.isArray(j.events)&&j.events.length?String(j.events[j.events.length-1].at).slice(0,10):''),
  nextType:t.nextType||'',nextDate:t.nextDate||'',intent:t.intent||'',source:t.source||j.source||j.site||'',
  note:j.note||''}
 o.progress=tProgressOf(j)
 o.state=o.progressState=t.progressState||tStateOf(j,{progress:o.progress,nextType:o.nextType,progressState:''})
 o.stateAuto=!t.progressState
 o.progressStateValue=t.progressState||''
 o.cvName=j.platformCV?'平台在线简历':(cv(j.cv)?.name||'')
 return {j,t:o,state:o.state,cvName:o.cvName}
}
function tStageOf(p){
 if(p==='已发现(待投递)')return 1
 if(p==='草稿待核'||p==='投递待核对')return 2
 if(p==='已投递'||p==='筛选中')return 3
 if(p==='测评'||p==='笔试')return 4
 if(p.startsWith('面试'))return 5
 if(p==='offer'||p==='入职')return 6
 if(T_TERM.includes(p))return 7
 return null
}
function trackSet(k,field,val){
 let j=job(k);if(!j)return
 if(field==='cvName'){
  if(j.status>=3&&!demo())return toast('已投递的记录版本已锁定。')
  if(val==='__platform'){j.platformCV=true;j.cv=''}
  else{delete j.platformCV;j.cv=val}
 }else if(['company','role','city'].includes(field)){
  val=String(val||'').trim();if(!val)return toast('不能为空。')
  j[field]=val
 }else{
  j.track??={}
  if(field==='progress'){
   let st=tStageOf(val)
   if(st!=null&&st!==j.status){
    j.events??=[];j.events.push({at:new Date().toISOString(),from:j.status,to:st,cv:j.cv})
    if(j.status<3&&st>=3&&st<6){j.submittedAt=new Date().toISOString();db.queue=(db.queue||[]).filter(x=>x!==j.id)}
    j.status=st
   }
   j.track.progress=val;j.track.updatedAt=todayStr()
   if(st!=null&&st>=3&&!j.submittedAt)j.submittedAt=new Date().toISOString()
  }else if(field==='updatedAt'){
   j.track.updatedAt=val
  }else if(field==='note'){
   j.note=val
  }else{
   if(field==='progressState'&&val==='')delete j.track.progressState;else j.track[field]=val
  }
 }
 save();ledgerTouch();if(page==='board'){let y=$('main').scrollTop;refreshBoard();$('main').scrollTop=y}
}
function trackAuto(k){
 let j=job(k);if(!j||!j.track)return
 delete j.track.progress
 save();ledgerTouch();if(page==='board'){let y=$('main').scrollTop;refreshBoard();$('main').scrollTop=y}
 toast('已恢复自动：进展跟随网申队列与平台投递。')
}
function trackProg(p){boardProg=boardProg===p?'':p;refreshBoard()}
function trackSort(k){boardSort.asc=boardSort.k===k?!boardSort.asc:true;boardSort.k=k;refreshBoard()}
function trackSearch(v){boardQ=v;refreshBoard()}
function tSortVal(v,key){
 if(key==='intent')return Number(v.t.intent)||0
 if(key==='progress')return T_PROGRESS.indexOf(v.t.progress)
 if(key==='cvName')return v.cvName
 if(['company','industry','role','city'].includes(key))return String(v.j[key]||'')
 return String(v.t[key]||'')
}
function tCellVal(v,k){
 let j=v.j,t=v.t
 if(k==='company')return j.company||''
 if(k==='industry')return t.industry||''
 if(k==='role')return j.role||''
 if(k==='city')return j.city||''
 if(k==='employer')return t.employer||'待确认'
 if(k==='url')return j.url&&safe(j.url)?'打开 ↗':(j.url?'链接待核':'')
 if(k==='appliedAt')return t.appliedAt||''
 if(k==='channel')return t.channel||'未填'
 if(k==='cvName')return v.cvName||'未选'
 if(k==='progress')return t.progress||''
 if(k==='progressState')return t.progressStateValue||('自动 · '+t.state)
 if(k==='updatedAt')return t.updatedAt||''
 if(k==='nextType')return t.nextType||'无'
 if(k==='nextDate')return t.nextDate||''
 if(k==='intent')return t.intent||'—'
 if(k==='source')return t.source||''
 if(k==='note')return t.note||''
 return ''
}
function tFilterCounts(k){
 let m=new Map()
 for(let v of db.board.filter(j=>matchKind(kindOf(j),j.role,tabKind)).map(trackView)){
  let x=tCellVal(v,k);m.set(x,(m.get(x)||0)+1)
 }
 return [...m].sort((a,b)=>a[0]===''?1:b[0]===''?-1:a[0].localeCompare(b[0],'zh-CN',{numeric:true}))
}
function tFilterLabel(k){let f=boardFilters[k];return f&&f.length?(f.length===1?(f[0]||'（空白）'):'已选 '+f.length+' 项'):'全部 ▾'}
function tFilterRender(q=''){
 tFpQ=q
 let panel=$('#fp');if(!panel||!tFpKey)return
 let hits=tFpVals.filter(([v])=>!tFpQ||String(v).toLowerCase().includes(tFpQ.toLowerCase()))
 let show=hits.slice(0,200),list=$('#fpList')
 list.innerHTML=show.map(([v,n])=>'<label class="fpItem"><input type="checkbox" value="'+E(v)+'"'+(tFpSel.has(v)?' checked':'')+' onchange="tFilterPick(this.value,this.checked)"><span>'+E(v||'（空白）')+'</span><small>'+n+'</small></label>').join('')||'<p class="mini">没有可选值</p>'
 let hint=$('#fpHint');if(hint)hint.textContent=hits.length>200?'显示前 '+show.length+' / 共 '+hits.length+' 项，继续输入缩小范围':(tFpQ?'匹配 '+hits.length+' 项':'')
 let on=$('#fpAll');if(on)on.checked=!!hits.length&&hits.every(([v])=>tFpSel.has(v))
}
function tFilterPick(v,on){
 if(on)tFpSel.add(v);else tFpSel.delete(v)
 if(tFpSel.size)boardFilters[tFpKey]=[...tFpSel];else delete boardFilters[tFpKey]
 refreshBoard()
 tFilterRender(tFpQ)
}
function tFilterAll(on){
 let hits=tFpVals.filter(([v])=>!tFpQ||String(v).toLowerCase().includes(tFpQ.toLowerCase()))
 for(let [v] of hits)on?tFpSel.add(v):tFpSel.delete(v)
 if(tFpSel.size)boardFilters[tFpKey]=[...tFpSel];else delete boardFilters[tFpKey]
 refreshBoard();tFilterRender(tFpQ)
}
function tFilterClear(){tFpSel.clear();delete boardFilters[tFpKey];refreshBoard();tFilterRender(tFpQ)}
function tFilterClose(){tFpKey='';let p=$('#fp');if(p)p.remove()}
function tFilterClearAll(){boardFilters={};tFilterClose();refreshBoard()}
function tFilterOpen(ev,k){
 ev.stopPropagation()
 if(tFpKey===k){tFilterClose();return}
 tFilterClose();tFpKey=k
 tFpVals=tFilterCounts(k);tFpSel=new Set(boardFilters[k]||[]);tFpQ=''
 let el=document.createElement('div');el.id='fp';el.className='fp'
 el.innerHTML='<input id="fpq" placeholder="搜索选项（输入关键词过滤）" oninput="tFilterRender(this.value)">'+
  '<label class="fpAll"><input type=checkbox id="fpAll" onchange="tFilterAll(this.checked)">全选当前显示</label>'+
  '<small class="mini" id="fpHint" style="display:block"></small>'+
  '<div class="fpList" id="fpList"></div>'+
  '<div class="line fpFoot"><button class="tiny" onclick="tFilterClear()">清空</button><button class="primary tiny" onclick="tFilterClose()">完成</button></div>'
 el.onclick=e=>e.stopPropagation()
 document.body.appendChild(el)
 let r=ev.currentTarget.getBoundingClientRect()
 tFilterRender('')
 let w=el.offsetWidth,h=el.offsetHeight
 el.style.left=Math.max(8,Math.min(r.left,innerWidth-w-8))+'px'
 el.style.top=(r.bottom+6+h>innerHeight-8?Math.max(8,r.top-h-6):r.bottom+6)+'px'
}
document.addEventListener('click',e=>{if(tFpKey&&!(e.target&&e.target.closest&&e.target.closest('#fp')))tFilterClose()})
addEventListener('scroll',e=>{if(tFpKey&&!(e.target&&e.target.closest&&e.target.closest('#fp')))tFilterClose()},true)
function tOpts(list,cur,blank){
 let a=blank!=null?[opt('',blank,'')]:[]
 if(cur&&!list.includes(cur))a.push(opt(cur,cur,cur))
 return a.concat(list.map(x=>opt(x,x,cur))).join('')
}
function trackTableRow(v){
 let j=v.j,t=v.t,k=j.id,idAttr=E(k)
 let inp=(f,ph='')=>'<input class="tk" value="'+E(v.t[f]||'')+'" placeholder="'+E(ph)+'" onchange="trackSet(\''+idAttr+'\',\''+f+'\',this.value)">'
 let ops=L('详情','detail(\''+idAttr+'\')')
 if(j.status<3)ops+=B('改简历','startEdit(\''+idAttr+'\',\''+E(j.cv||'')+'\')','tiny')
 if(j.status<3)ops+=B('网申','enqueue([\''+idAttr+'\'])','tiny')
 if(j.track?.progress)ops+=B('恢复自动','trackAuto(\''+idAttr+'\')','tiny')
 let urlCell=j.url&&safe(j.url)?'<button type="button" class="tiny" title="'+E(j.url)+'" onclick="openSite(\''+idAttr+'\',false)">打开 ↗</button>':(j.url?'<small>链接待核</small>':'')
 let cvOpts=opt('','未选','')+db.cvs.map(c=>opt(c.id,c.name,j.platformCV?'':j.cv)).join('')+(j.platformCV||j.outreach?.status==='已投递'?opt('__platform','平台在线简历',j.platformCV?'__platform':''):'')
 let progOpts=T_PROGRESS.map(x=>opt(x,x,t.progress)).join('')+(t.progress&&!T_PROGRESS.includes(t.progress)?opt(t.progress,t.progress,t.progress):'')
 let stateOpts=opt('','自动 · '+t.state,'')+T_STATE.map(x=>opt(x,x,t.progressStateValue)).join('')
 return '<tr data-id="'+idAttr+'">'+
  '<td class="selCell"><input type="checkbox" aria-label="选择" '+(marked.has(k)?'checked':'')+' '+(j.status>=3?'disabled':'')+' onchange="this.checked?marked.add(\''+idAttr+'\'):marked.delete(\''+idAttr+'\');refreshBoard()"></td>'+
  '<td class="colCo">'+inp('company')+'</td>'+
  '<td>'+inp('industry','待补')+'</td>'+
  '<td class="colRole">'+inp('role')+'</td>'+
  '<td>'+inp('city')+'</td>'+
  '<td><select onchange="trackSet(\''+idAttr+'\',\'employer\',this.value)">'+tOpts(T_EMPLOYER,t.employer,'待确认')+'</select></td>'+
  '<td>'+urlCell+'</td>'+
  '<td><input type="date" value="'+E(t.appliedAt)+'" onchange="trackSet(\''+idAttr+'\',\'appliedAt\',this.value)"></td>'+
  '<td><select onchange="trackSet(\''+idAttr+'\',\'channel\',this.value)">'+tOpts(T_CHANNEL,t.channel,'未填')+'</select></td>'+
  '<td><select onchange="trackSet(\''+idAttr+'\',\'cvName\',this.value)">'+cvOpts+'</select></td>'+
  '<td><select class="colProg" aria-label="进展" title="'+(j.track?.progress?'手动设置（点「恢复自动」可跟随队列与平台记录）':'自动同步：跟随网申队列与平台投递记录')+'" onchange="trackSet(\''+idAttr+'\',\'progress\',this.value)">'+progOpts+'</select></td>'+
  '<td><select aria-label="进展状态" onchange="trackSet(\''+idAttr+'\',\'progressState\',this.value)">'+stateOpts+'</select></td>'+
  '<td><input type="date" value="'+E(t.updatedAt)+'" onchange="trackSet(\''+idAttr+'\',\'updatedAt\',this.value)"></td>'+
  '<td><select onchange="trackSet(\''+idAttr+'\',\'nextType\',this.value)">'+tOpts(T_NEXT,t.nextType,'无')+'</select></td>'+
  '<td><input class="tkSm" value="'+E(t.nextDate)+'" placeholder="YYYY-MM-DD" onchange="trackSet(\''+idAttr+'\',\'nextDate\',this.value)"></td>'+
  '<td><select onchange="trackSet(\''+idAttr+'\',\'intent\',this.value)">'+opt('','—',t.intent)+[1,2,3,4,5].map(n=>opt(String(n),String(n),String(t.intent))).join('')+'</select></td>'+
  '<td>'+inp('source')+'</td>'+
  '<td class="colNote">'+inp('note','备注只记本人补充')+'</td>'+
  '<td class="colOps">'+ops+'</td></tr>'
}
function dupGroups(){
 let m=new Map()
 for(let j of db.board){if(!j.company||!j.role)continue;let k=[j.company,j.role,j.city||''].join('\u0001');if(!m.has(k))m.set(k,[]);m.get(k).push(j)}
 return [...m.values()].filter(a=>a.length>1)
}
function dupBar(){
 let g=dupGroups();if(!g.length)return ''
 let n=g.reduce((s,a)=>s+a.length-1,0)
 return '<div class="staleBar"><div class="staleRow"><b>疑似重复 '+n+' 条</b><span class="mini">同公司 + 同岗位 + 同城市出现多条（多为不同就业网镜像页）。</span>'+B('查看并合并','dupDialog()','tiny')+'</div></div>'
}
function dupDialog(){
 let g=dupGroups();if(!g.length)return
 let h=g.map(a=>'<div class="well"><b>'+E(a[0].company+' · '+a[0].role)+'</b><p class="mini">'+E((a[0].city||'未填城市')+' · '+a.length+' 条')+'</p>'+a.map(j=>'<div class="line gap">'+row('<p class="mini">'+E((j.url||'无链接')+' · '+stage[Number(j.status)||0])+'</p>',B('保留这条',"dupKeep('"+j.id+"')",'tiny'))+'</div>').join('')+'</div>').join('')
 modal('疑似重复岗位','<p>同一「公司 + 岗位 + 城市」出现多条记录。请选择保留哪一条，其余将移出看板与网申队列；已保存的简历和面试记录不受影响。</p>'+h)
}
function dupKeep(id){
 let g=dupGroups().find(a=>a.some(j=>j.id===id));if(!g)return
 let keep=g.find(j=>j.id===id),rest=g.filter(j=>j.id!==id)
 if(!confirm('保留「'+jn(keep)+'」，移出 '+rest.length+' 条重复记录？'))return
 let gone=new Set(rest.map(j=>j.id))
 db.board=db.board.filter(j=>!gone.has(j.id))
 db.queue=(db.queue||[]).filter(x=>!gone.has(x))
 for(let x of gone)marked.delete(x)
 closeD();ledgerTouch();go('board');toast('已保留 1 条，移出 '+rest.length+' 条重复。')
}
function board(){
 let shown=db.board.filter(j=>matchKind(kindOf(j),j.role,tabKind)).map(trackView)
 let q=boardQ.trim().toLowerCase()
 let textOf=v=>[v.j.company,v.j.role,v.j.city,v.t.industry,v.t.employer,v.t.channel,v.t.progress,v.state,v.cvName,v.t.source,v.t.note,v.j.note].join(' ').toLowerCase()
 let fCols=Object.entries(boardFilters).filter(([k,s])=>s&&s.length)
 let filtered=shown.filter(v=>(!q||textOf(v).includes(q))&&(!boardProg||v.t.progress===boardProg)&&!fCols.some(([k,s])=>!s.includes(tCellVal(v,k))))
 if(boardSort.k)filtered.sort((a,b)=>{let x=tSortVal(a,boardSort.k),y=tSortVal(b,boardSort.k);return (boardSort.asc?1:-1)*(typeof x==='number'?x-y:String(x).localeCompare(String(y),'zh-CN',{numeric:true}))})
 let count={};for(let v of shown)count[v.t.progress]=(count[v.t.progress]||0)+1
 let total=shown.length,term=shown.filter(v=>T_TERM.includes(v.t.progress)).length,act=shown.filter(v=>T_ACTION.includes(v.state)).length
 let chips='<button type="button" class="chip'+(boardProg?'':' on')+'" onclick="boardProg=\'\';refreshBoard()">全部 '+total+'</button>'+T_PROGRESS.filter(p=>count[p]).map(p=>'<button type="button" class="chip'+(boardProg===p?' on':'')+'" onclick="trackProg(\''+E(p)+'\')">'+E(p)+' '+count[p]+'</button>').join('')
 let thead=`<tr><th class="selCell"><input type="checkbox" aria-label="全选本页" ${filtered.length>0&&filtered.every(v=>marked.has(v.j.id)||v.j.status>=3)?'checked':''} onchange="boardMarkAll(this.checked)"></th>`+T_COLS.map(([k,label])=>`<th${k==='company'?' class="colCo"':''}><button type="button" class="thSort" onclick="trackSort('${k}')">${E(label)}${boardSort.k===k?(boardSort.asc?' ↑':' ↓'):''}</button><button type="button" class="fpBtn tFpBtn${boardFilters[k]&&boardFilters[k].length?' on':''}" data-k="${k}" title="按本列筛选" onclick="tFilterOpen(event,'${k}')">${E(tFilterLabel(k))}</button></th>`).join('')+'<th>操作</th></tr>'
 let body=filtered.map(trackTableRow).join('')||'<tr><td colspan="19" class="mini">当前筛选没有记录。点「手动加岗」录入，或点「同步最新数据」读取《我的投递.csv》。</td></tr>'
 return title('投递看板','<details class="boardFold"><summary>说明</summary><span>与 LYSKILL-apply-track 台账 17 列同构：单元格可直接改，保存即写入看板；进展状态留空时按「进展＋下一节点」自动派生。进展默认跟随网申队列与平台投递自动更新，手动改过后以手动为准。改动自动保存到本机，并回写考生工作目录的《我的投递.csv》（写前自动备份旧文件）；本页筛选只作用于已入库的《我的投递.csv》行，不读取校招母库；表头「全部 ▾」可按列筛选。</span></details>',syncBtn()+B('手动加岗','detail()','','plus')+P('加入网申队列 ('+marked.size+')','enqueue([...marked])','queue')+
  '<label class="upload">导入台账 CSV<input type="file" accept=".csv" hidden onchange="importTrack(this.files[0]);this.value=null"></label>')+
 '<div class="trackTop">'+
  '<div class="trackOv"><div><small>总条数</small><b>'+total+'</b></div><div class="track"><small>在跟踪（未进终态）</small><b>'+(total-term)+'</b></div><div class="act"><small>需行动（待投递/待参加/待答复等）</small><b>'+act+'</b></div><div class="term"><small>终态（挂/放弃/无回应）</small><b>'+term+'</b></div></div>'+
  '<div class="line trackTools">'+kindSelect(tabKind,'tabKind=this.value;marked.clear();refreshBoard()')+
   '<input id="boardQ" type="search" placeholder="全局搜索：单位、岗位、进展、备注…" value="'+E(boardQ)+'" onkeydown="if(event.key===\'Enter\')trackSearch(this.value)" onchange="trackSearch(this.value)">'+
   B('搜索','trackSearch(v(\'boardQ\'))','tiny')+B('清空','boardQ=\'\';boardProg=\'\';boardFilters={};boardSort={k:\'\',asc:true};refreshBoard()','tiny')+B('清除列筛选','tFilterClearAll()','tiny',fCols.length?'filter':'')+'<span id="boardCount" class="mini">显示 '+filtered.length+' / '+total+' 条</span><span id="ledgerState" class="mini ledgerState">'+E(ledgerText())+'</span></div>'+
  '<div class="chips trackChips">'+chips+'</div>'+
'</div>'+dupBar()+
'<details class="boardFold"><summary>自动联动规则</summary><p class="mini">网申队列自动填写完成 / 登记草稿待核 → 草稿待核；网申队列「本人已提交」或平台确认投递 → 已投递（回写投递时间与简历版本）；平台投递待核对 → 投递待核对。手动选过进展后以手动为准，行尾「恢复自动」可改回跟随记录。</p></details>'+
'<div class="trackWrap"><table class="trackTable"><thead>'+thead+'</thead><tbody>'+body+'</tbody></table></div>'+
 (boardSort.k||boardQ||boardProg?'':'')
}
function refreshBoard(){let el=$('main');if(el&&page==='board')el.innerHTML=board()}
function boardMarkAll(on){for(let v of db.board)if(v.status<3){if(on)marked.add(v.id);else marked.delete(v.id)}refreshBoard()}

// 导入 apply-track 台账 CSV（17 列；按 单位+岗位 合并，不覆盖已有 17 列以外的数据）
function tParseCsv(text){
 let rows=[],row=[],cur='',q=false
 for(let i=0;i<text.length;i++){let c=text[i]
  if(q){if(c==='"'){if(text[i+1]==='"'){cur+='"';i++}else q=false}else cur+=c}
  else if(c==='"')q=true
  else if(c===','){row.push(cur);cur=''}
  else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cur);cur='';if(row.some(x=>x.trim()!==''))rows.push(row);row=[]}
  else cur+=c}
 if(cur!==''||row.length){row.push(cur);if(row.some(x=>x.trim()!==''))rows.push(row)}
 return rows
}
async function importTrack(file){
 if(!file)return;if(file.size>3000000)return toast('台账文件过大（上限 3 MB）。')
 let text='';try{text=(await file.text()).replace(/^\ufeff/,'')}catch{return toast('文件读取失败。')}
 await importTrackText(text,false)
}
async function importTrackText(text,quiet){
 if(!text||text.length>3000000)return quiet?0:toast('台账文件过大（上限 3 MB）。')
 text=text.replace(/^\ufeff/,'')
 let rows=tParseCsv(text)
 let hi=rows.findIndex(r=>r.some(x=>/^单位$/.test(String(x).trim()))&&r.some(x=>/^岗位$/.test(String(x).trim()))&&r.some(x=>/^进展$/.test(String(x).trim())))
 if(hi<0)return toast('没有找到 17 列表头（需要含 单位 / 岗位 / 进展 等列）。')
 let h=rows[hi].map(x=>String(x).trim()),at=n=>h.indexOf(n)
 let idx={company:at('单位'),industry:at('行业'),role:at('岗位'),city:at('就业地点'),employer:at('雇主类型'),url:at('投递链接'),applied:at('投递时间'),channel:at('渠道'),cvName:at('简历版本'),progress:at('进展'),pstate:at('进展状态'),updated:at('状态更新日'),nextType:at('下一节点类型'),nextDate:at('下一节点日期'),intent:at('意向度'),source:at('来源'),note:at('备注')}
 let add=0,upd=0,skip=0
 for(let r of rows.slice(hi+1)){
  let g=k=>idx[k]>=0?String(r[idx[k]]??'').trim():''
  let company=g('company'),role=g('role');if(!company||!role){skip++;continue}
  let j=db.board.find(x=>x.company===company&&x.role===role&&(!g('city')||!x.city||x.city===g('city')))
  if(!j){j={id:id(),company,role,city:g('city'),url:safe(g('url')),jd:'',rev:0,cv:'',status:0,match:'',raw:[]};db.board.push(j);add++}else upd++
  j.track??={}
  let map={industry:'industry',employer:'employer',appliedAt:'applied',channel:'channel',progressState:'pstate',updatedAt:'updated',nextType:'nextType',nextDate:'nextDate',intent:'intent',source:'source'}
  for(let [k,src] of Object.entries(map)){let v=g(src);if(v){if(k==='progressState'&&v==='(自动)')v='';if(v)j.track[k]=v}}
  // 进展：与本地自动派生值一致时不钉成手动（看板回写的 CSV 不会把自动进展锁死）；不一致才按外部台账记手动
  let pv=g('progress');if(pv&&(j.track.progress||pv!==tProgressOf(j))){j.track.progress=pv;let st=tStageOf(pv);if(st!=null)j.status=st}
  let cvn=g('cvName');if(cvn){let hit=db.cvs.find(c=>c.name===cvn);if(hit){j.cv=hit.id;delete j.platformCV}else if(/在线简历/.test(cvn)){j.platformCV=true;j.cv=''}}
  if(g('note'))j.note=g('note')
  if(g('url')&&safe(g('url')))j.url=safe(g('url'))
 }
 await save();boardProg='';boardQ='';boardFilters={};refreshBoard();
 if(!quiet)toast('已导入台账：新增 '+add+' 条，更新 '+upd+' 条'+(skip?'，跳过 '+skip+' 条不完整记录':'')+'。')
 return add+upd
}

// 0.4.67 · 看板改动自动回写《我的投递.csv》（17 列台账，UTF-8 BOM，写前后端自动备份旧文件）
let ledgerTimer=null,ledgerInfo={ok:null,at:'',msg:''}
function trackCsv(){
 let head=['单位','行业','岗位','就业地点','雇主类型','投递链接','投递时间','渠道','简历版本','进展','进展状态','状态更新日','下一节点类型','下一节点日期','意向度','来源','备注']
 let esc=x=>{x=String(x??'');return /[",\r\n]/.test(x)?'"'+x.replace(/"/g,'""')+'"':x}
 let lines=[head.join(',')]
 for(let j of db.board||[]){
  if(!j||!j.company||!j.role)continue
  let v=trackView(j),t=v.t
  lines.push([j.company,t.industry||'',j.role,j.city||'',t.employer||'',j.url||'',t.appliedAt||'',t.channel||'',t.cvName||'',t.progress||'',t.progressStateValue||'(自动)',t.updatedAt||'',t.nextType||'',t.nextDate||'',t.intent||'',t.source||'',t.note||''].map(esc).join(','))
 }
 return '\ufeff'+lines.join('\r\n')+'\r\n'
}
function ledgerText(){
 if(demo()||host.lab)return ''
 if(!syncState||!syncState.ok)return '未绑定考生工作目录：改动只保存到本机'
 if(ledgerInfo.ok===true)return '已自动保存并写回《我的投递.csv》 '+ledgerInfo.at
 if(ledgerInfo.ok===false)return ledgerInfo.msg
 return '改动自动保存，并写回《我的投递.csv》'
}
function ledgerTouch(){if(demo()||host.lab)return;clearTimeout(ledgerTimer);ledgerTimer=setTimeout(()=>pushLedger(false),1500)}
async function pushLedger(manual){
 if(demo()||host.lab)return false
 if(typeof syncState!=='object'||!syncState||!syncState.ok){if(manual)toast('未绑定考生工作目录，未写回《我的投递.csv》。');return false}
 try{
  let r=await call('ledgerPush',trackCsv())
  if(r&&r.ok){ledgerInfo={ok:true,at:new Date().toLocaleTimeString('zh-CN',{hour12:false,hour:'2-digit',minute:'2-digit'}),msg:''};lastSyncSha=''}
  else{ledgerInfo={ok:false,at:'',msg:'写回《我的投递.csv》失败：'+((r&&r.reason)||'未知原因')};if(manual)toast(ledgerInfo.msg)}
 }catch(e){ledgerInfo={ok:false,at:'',msg:'写回《我的投递.csv》失败：'+e.message};if(manual)toast(ledgerInfo.msg)}
 let el=$('#ledgerState');if(el)el.textContent=ledgerText()
 return ledgerInfo.ok===true
}
