'use strict'
const portals={'BOSS直聘':'https://www.zhipin.com/web/geek/jobs','智联招聘':'https://www.zhaopin.com/','前程无忧':'https://www.51job.com/','猎聘':'https://www.liepin.com/','应届生':'https://www.yingjiesheng.com/','神仙外企':'https://www.waiqi.com/','LinkedIn':'https://www.linkedin.com/','Indeed':'https://www.indeed.com/'}
// 仅扫岗平台：没有站内自动打招呼 / 投递适配，只做打开页面、扫岗与加入看板
const NO_GREET=['神仙外企','LinkedIn','Indeed']
// 0.4.43 三家新平台未经实测验收，先隐藏入口（配置保留在 portals / portalLists / NO_GREET；验收后从 HIDDEN_PLATFORMS 移除即可恢复显示）
const HIDDEN_PLATFORMS=['神仙外企','LinkedIn','Indeed']
const visiblePlatforms=Object.keys(portals).filter(k=>!HIDDEN_PLATFORMS.includes(k))
// 默认打开直达职位列表页；portals 仍作域名基准（平台归属判断/登录态清理依赖它，不能换）
const portalLists={'BOSS直聘':'https://www.zhipin.com/web/geek/jobs','智联招聘':'https://sou.zhaopin.com/','前程无忧':'https://we.51job.com/pc/search','猎聘':'https://www.liepin.com/zhaopin/','应届生':'https://q.yingjiesheng.com/jobs/search/','神仙外企':'https://www.waiqi.com/position','LinkedIn':'https://www.linkedin.com/jobs/','Indeed':'https://www.indeed.com/jobs'}
function portalHome(k){return portalLists[k]||portals[k]||''}
function platformOf(j){
if(j.site&&/boss/i.test(j.site))return 'BOSS直聘';let domain=safe(j.url)?new URL(j.url).hostname:''
return Object.entries(portals).find(([k,u])=>domain&&('.'+domain).endsWith('.'+new URL(u).hostname.replace(/^www\./,''))||j.site===k)?.[0]||'企业官网'}
function newPlan(){return {id:id(),name:'默认方案',portal:'',limit:10,kind:'',dailyCap:40,pace:'1',listUrl:'',schedules:[],unique:true,greeting:'您好，我想应聘贵公司的{岗位}，希望能进一步了解岗位要求。',later:'您好，想请问一下{岗位}的招聘进展，谢谢。',delay:24,autoResume:false}}
function plan(){if(!db.plans?.length)db.plans=[newPlan()];let p=db.plans.find(x=>x.id===db.activePlan)||db.plans[0];if(p&&p.autoResumeV2!==1){if(p.autoResume===true)p.autoResume=false;p.autoResumeV2=1}return p} // 0.4.43 旧方案里的自动回简历（原默认开）一次性迁移为关，用户手动勾选后才开
function pickPlan(){return '<select aria-label="投递方案" onchange="changePlan(this.value)">'+db.plans.map(x=>opt(x.id,x.name,plan().id)).join('')+'</select>'}
function changePlan(k){if(page==='rules'&&!commitConfig())return;db.activePlan=k;go()}
function selectOf(k,t,list,x){return '<label>'+E(t)+'<select id="'+k+'">'+list.map(([a,b])=>opt(a,b,String(x??''))).join('')+'</select></label>'}
function platformList(){return [['','所有平台'],...[...visiblePlatforms,'企业官网'].map(x=>[x,x])]}
function rawValue(j,keys){return String(rawPairs(j).find(x=>keys.includes(x[0]))?.[1]||'')}
function salaryOf(j){let raw=rawValue(j,['薪资','月薪','薪资范围','薪酬','工资','薪资待遇']),m=raw.match(/(\d+(?:\.\d+)?)\s*([kK千万元]?)\s*[-~至—～]\s*(\d+(?:\.\d+)?)\s*([kK千万元])/)
if(!m||/年薪|\/年/.test(raw))return null
let scale=u=>u==='万'?10:u==='元'?.001:1
return [+m[1]*scale(m[2]||m[4]),+m[3]*scale(m[4])]}
function blockReason(j,p,seen){
let has=(v,s)=>words(s).some(x=>String(v||'').toLowerCase().includes(x))
if(j.status>=3)return '已处理';if(j.importBlock)return '导入待核 · '+j.importBlock
if(p.portal&&p.portal!==platformOf(j))return '平台'
if(j.due&&/^\d{4}-\d\d-\d\d$/.test(j.due)&&j.due<new Date().toLocaleDateString('sv-SE')||rawValue(j,['状态'])==='已截止')return '已截止'
if(!matchKind(kindOf(j),j.role,p.kind))return '招聘类型'
if(p.city&&!has(j.city,p.city)&&!has(j.city,'全国 不限'))return '地点'
if(p.include&&!has(j.role,p.include))return '岗位关键词'
if(p.whiteCo&&!has(j.company,p.whiteCo))return '非白名单公司'
if(has(j.company,p.banCo)||has(j.role+' '+j.jd,p.ban))return '排除词'
if(p.star&&!j.star)return '未收藏'
if(p.unique&&seen.has(j.company))return '同公司'
let norm=s=>String(s||'').replace(/\s+/g,'')
for(let [key,names] of [['education',['学历','学历要求']],['experience',['经验','经验要求','工作经验']],['size',['规模','公司规模']],['days',['每周到岗','实习天数']],['duration',['实习时长','实习周期']]]){
let x=rawValue(j,names);if(p[key]){if(!x){if(p.strict)return names[0]}else if(key==='education'&&/不限/.test(x)){}else if(!words(p[key]).some(w=>norm(x).includes(norm(w))))return names[0]}}
let salary=salaryOf(j)
if((p.low||p.high)&&(!salary?p.strict:p.low&&salary[1]<+p.low||p.high&&salary[0]>+p.high))return '月薪范围'
if(p.weekend&&!/双休/.test(j.jd+' '+rawValue(j,['福利','休息制度'])))return '双休待核'
if(p.hours&&!has(rawValue(j,['工作时间','工时','作息','上班时间'])+' '+rawValue(j,['福利','休息制度']),p.hours))return '工时待核'
if(p.active&&!/刚刚|今日|近3天|活跃中/.test(rawValue(j,['HR活跃','活跃时间'])))return '活跃度待核'
if(p.recent){let d=Date.parse(rawValue(j,['更新日期','刷新日期']));if(!Number.isFinite(d)?p.strict:Date.now()-d>86400000*p.recent)return '更新时间'}
return ''}
// 页面扫描岗位只有 公司/岗位/城市/薪资/卡片文字，以下已选条件读不到字段
function scanGapList(p){
let a=[],add=(on,name,mode)=>{if(on)a.push({name,mode})}
add(p.education,'学历要求','strict');add(p.experience,'工作经验','strict');add(p.size,'公司规模','strict');add(p.days,'实习每周到岗','strict');add(p.duration,'实习时长','strict');add(p.recent,'最近更新','strict')
add(p.weekend,'有双休标注','always');add(p.hours,'作息 / 工时','always');add(p.active,'有近期活跃标注','always');add(p.star,'仅收藏','always')
if(p.kind==='campus')a.push({name:'招聘类型（校招）',mode:'always'})
if(p.kind==='other')a.push({name:'招聘类型（其他）',mode:'always'})
return a}
function scanGapLines(p){
let a=scanGapList(p);if(!a.length)return []
let lines=[],always=a.filter(x=>x.mode==='always').map(x=>x.name),strict=a.filter(x=>x.mode==='strict').map(x=>x.name)
if(always.length)lines.push('扫描岗位会被全部排除：'+always.join('、'))
if(strict.length)lines.push((p.strict?'已勾「缺少所选条件也排除」→ 会全部排除：':'未勾「缺少所选条件也排除」→ 不生效：')+strict.join('、'))
return lines}
function deliveries(){
let p=plan(),seen=new Set(db.board.filter(x=>x.status>=3&&x.status<7).map(x=>x.company)),pass=[],skip=[]
for(let j of usable()){
let why=blockReason(j,p,seen)
if(why){skip.push({j,why});continue}
seen.add(j.company);pass.push(j)}
return {pass,skip}}
const filterOpts={
 education:[['初中及以下','初中及以下'],['中专/中技','中专/中技'],['高中','高中'],['大专','大专'],['本科','本科'],['硕士','硕士'],['博士','博士']],
 experience:[['在校生','在校生'],['应届生','应届生'],['经验不限','经验不限'],['1年以内','1年以内'],['1-3年','1-3年'],['3-5年','3-5年'],['5-10年','5-10年'],['10年以上','10年以上']],
 size:[['0-20人','0-20人'],['20-99人','20-99人'],['100-499人','100-499人'],['500-999人','500-999人'],['1000-9999人','1000-9999人'],['10000人以上','10000人以上']],
 days:[['3天','每周 3 天'],['4天','每周 4 天'],['5天','每周 5 天'],['6天','每周 6 天'],['7天','每周 7 天']],
 duration:[['3个月','至少 3 个月'],['6个月','至少 6 个月']]}
const cityList=['北京','上海','广州','深圳','杭州','成都','南京','武汉','西安','苏州','天津','重庆','长沙','郑州','青岛','合肥','厦门','济南','全国','不限']
function chipToggle(btn){let box=btn.closest('.chips'),inp=$('#'+box.dataset.for);if(!inp)return;let set=new Set(words(inp.value)),x=btn.dataset.v;set.has(x)?set.delete(x):set.add(x);inp.value=[...set].join(' ');btn.classList.toggle('on');btn.setAttribute('aria-pressed',btn.classList.contains('on')?'true':'false')}
function filterChips(id,label,list,val){let cur=words(val||''),known=new Set(list.map(x=>x[0])),all=[...list];for(let x of cur)if(!known.has(x))all.push([x,x])
return '<div class="filterItem"><span class="tagLabel">'+E(label)+'</span><input type="hidden" id="z_'+id+'" value="'+E(val||'')+'"><div class="chips" data-for="z_'+id+'">'+all.map(([v,t])=>'<button type="button" class="chip'+(cur.includes(v)?' on':'')+'" data-v="'+E(v)+'" aria-pressed="'+(cur.includes(v))+'" onclick="chipToggle(this)">'+E(t)+'</button>').join('')+'</div></div>'}
function cityChips(p){let cur=words(p.city||''),all=[...new Set([...cityList,...cur])]
return '<div class="filterItem"><span class="tagLabel">目标城市</span><input type="hidden" id="z_city" value="'+E(p.city||'')+'"><div class="chips" data-for="z_city">'+all.map(x=>'<button type="button" class="chip'+(cur.includes(x)?' on':'')+'" data-v="'+E(x)+'" aria-pressed="'+(cur.includes(x))+'" onclick="chipToggle(this)">'+E(x)+'</button>').join('')+'</div><div class="tagAdd"><input id="city_add" placeholder="其他城市，回车添加" onkeydown="if(event.key===\'Enter\'&&!event.isComposing){cityAdd()}"><button type="button" class="tiny" onclick="cityAdd()">添加城市</button></div></div>'}
function cityAdd(){let el=$('#city_add'),x=(el?.value||'').trim();if(!x)return;if(/\s/.test(x))return toast('城市名不要带空格。');let inp=$('#z_city'),set=new Set(words(inp.value));if(!set.has(x)){set.add(x);inp.value=[...set].join(' ');document.querySelector('.chips[data-for="z_city"]').insertAdjacentHTML('beforeend','<button type="button" class="chip on" data-v="'+E(x)+'" aria-pressed="true" onclick="chipToggle(this)">'+E(x)+'</button>')}el.value=''}
function tagVals(id){let el=$('#z_'+id);return words(el?el.value:plan()[id]||'')}
function tagsHtml(id){let l=tagVals(id);return l.map((x,i)=>'<span class="tag">'+E(x)+'<button type="button" aria-label="移除 '+E(x)+'" onclick="delTag(\''+id+'\','+i+')">×</button></span>').join('')||'<small>未添加</small>'}
function delTag(id,i){let inp=$('#z_'+id),l=words(inp.value);l.splice(i,1);inp.value=l.join(' ');$('#tags_'+id).innerHTML=tagsHtml(id)}
function tagAdd(id){let el=$('#tag_in_'+id),x=(el?.value||'').trim();if(!x)return;if(/\s/.test(x))return toast('每个词不要带空格。');let inp=$('#z_'+id),l=words(inp.value);if(!l.includes(x))l.push(x);inp.value=l.join(' ');el.value='';$('#tags_'+id).innerHTML=tagsHtml(id)}
function tagField(id,label,ph){return '<div class="tagField"><span class="tagLabel">'+E(label)+'</span><input type="hidden" id="z_'+id+'" value="'+E(plan()[id]||'')+'"><div class="chips tags" id="tags_'+id+'">'+tagsHtml(id)+'</div><div class="tagAdd"><input id="tag_in_'+id+'" placeholder="'+E(ph)+'" onkeydown="if(event.key===\'Enter\'&&!event.isComposing){tagAdd(\''+id+'\')}"><button type="button" class="tiny" onclick="tagAdd(\''+id+'\')">添加</button></div></div>'}
function platformPanel(a){let k=portalKey(),so=NO_GREET.includes(k)
 return card('<h2>当前平台 · '+E(k)+'</h2>'+platformSwitch()+
 '<h3 class="gap">投递选项</h3>'+(so?'<div class="actionPick"><label class="pill"><input type="radio" checked disabled>仅扫岗（只读取岗位）</label></div><p class="mini">'+E(k)+' 仅支持在工作台内打开页面、扫岗与加入看板，不提供自动打招呼或自动投递；请在平台页面本人完成投递。</p>':
 '<div class="actionPick">'+[['hello-img','打招呼并发送简历图片'],['hello-text','仅发送文字招呼'],['apply','投递在线简历']].map(([key,name])=>'<label class="pill"><input type=radio name=runMode value="'+key+'" '+((a.action==='apply'?key==='apply':key===(plan().imgFirst!==false?'hello-img':'hello-text'))?'checked':'')+((k==='BOSS直聘'&&key==='apply')?' disabled':'')+'>'+name+'</label>').join('')+'</div>'+
 (k==='BOSS直聘'?'<p class="mini">BOSS 直聘以沟通为主，通常无在线投递入口，「投递在线简历」已置灰。</p>':'')+
 (!db.imgCV?.path?'<p class="mini">提示：发送简历图片附件需先在下方「简历图片附件」上传；未上传时自动只发文字招呼。</p>':''))+
 '<label>每轮岗位数<input id="pf_limit" min="1" max="100" type="number" value="'+Number(a.limit)+'"></label>'+
 '<input class="ratioBar" type="range" min=1 max=100 id="pfSlider" aria-label="每轮岗位数" oninput="document.getElementById(\'pf_limit\').value=this.value" value="'+Number(a.limit)+'">'+
 area('招呼语（可用 {公司} 和 {岗位}）','pf_greeting',a.greeting,3)+
 '<p class="mini">这是默认话术（兜底）：手动一轮可在核对弹窗点「智能体按岗位写招呼语」按岗位重写（需先在「连接与设置」接入智能体）；定时投递接入智能体后会优先按岗位生成，不合格或失败时回落此模板。</p>'+
 '<p>只保存 '+E(k)+' 的动作、每轮数量和招呼语。切换平台后各自保留；单岗招呼语也读取这里。</p><div class="line gap">'+P('保存本平台设置','commitPlatform()')+'</div>')}
// 0.4.30 简历图片附件（打招呼时发送）+ 0.4.43 拟人节奏设置
let cvImgInfo=null
function cvImgCard(p){
 setTimeout(()=>{if(typeof loadCvImg==='function')loadCvImg()},40)
 return card('<h2>简历图片附件（打招呼时发送）</h2>'+'<p>上传一张竖版简历图片（JPG / PNG / WEBP，8 MB 以内）。勾选下方选项后，自动打招呼会<b>先发这份简历图片附件，再发招呼语</b>；平台聊天窗没有图片入口时自动只发文字，并在运行记录里写明。</p>'+'<div id="cvImgBox" class="cvImgBox"><p class="mini">正在读取简历图片附件…</p></div>'+'<div class="line gap">'+B('上传 / 更换简历图片附件','pickCvImage()')+'</div>'+'<label class="pill"><input type="checkbox" id="z_imgFirst" '+(p.imgFirst!==false?'checked':'')+'> 打招呼时先发简历图片附件（推荐的发送顺序：图片 → 招呼语）</label>'+'<p class="mini">图片只保存在本机「我的简历\\图片简历」文件夹；不会上传到任何服务器。平台聊天窗上传图片由工作台在页面内完成。</p>')
}
function humanizeCard(p){
 return card('<h2>操作节奏 · 拟人化停顿</h2>'+'<p>把连续操作拆成更接近手动操作的节奏，并在平台给出提示时停下交由本人处理。不破解验证码、不绕过安全验证（遇到验证仍停下交本人处理）。</p>'+'<label class="pill"><input type="checkbox" id="z_humanize" '+(p.humanize!==false?'checked':'')+'> 开启拟人节奏（推荐）</label>'+'<ul class="mini"><li>每轮开始先随机等待 3–9 秒；每个岗位之间保持原有随机间隔。</li><li>每 6–12 个岗位自动长休息 1–3 分钟（顶部进度条会显示休息倒计时）。</li><li>招呼语改为按 2–6 字分段输入、段间随机停顿；点击前先把按钮滚动到屏幕中间。</li><li>保持正常浏览器环境（不改写自动标记等任何页面指纹），不并发、不多开窗口、不连续重试。</li><li>平台提示「操作频繁 / 请稍后再试 / 账号异常」等字样时立即停止本轮，休息 30 分钟后再试（不记待核对、不熔断）。</li></ul>')
}
async function loadCvImg(){
 let box=$('#cvImgBox');if(!box)return
 let c=db.imgCV
 if(!c||!c.path){cvImgInfo=null;box.innerHTML='<p class="mini">还没有上传简历图片附件。支持 JPG / PNG / WEBP，建议竖版一页，8 MB 以内。</p>';return}
 if(cvImgInfo&&cvImgInfo.path===c.path){cvImgRender();return}
 let r=null;try{r=await call('cvImageInfo',c.path)}catch(e){}
 if(page!=='rules'||!$('#cvImgBox'))return
 cvImgInfo=Object.assign({path:c.path},r||{exists:false});cvImgRender()
}
function cvImgRender(){
 let box=$('#cvImgBox');if(!box||!db.imgCV)return
 let c=db.imgCV,i=cvImgInfo||{}
 if(i.exists===false){box.innerHTML='<p class="knock">图片文件找不到了（可能被移动）：'+E(c.name||'')+'。请重新上传。</p><div class="line gap">'+B('移除记录','clearCvImage()')+'</div>';return}
 box.innerHTML='<div class="cvImgWrap">'+(i.thumb?'<img class="cvThumb" alt="简历图片附件预览" src="'+i.thumb+'">':'<div class="cvThumb ph">简历图片附件</div>')+'<div><b>'+E(c.name||'')+'</b><br><small>'+(i.w?i.w+' × '+i.h+' 像素 · ':'')+Math.round((c.size||0)/1024)+' KB · '+E(c.at||'')+'</small><div class="line gap">'+B('打开图片',"call('cvImageOpen',db.imgCV.path).catch(e=>toast(e.message))")+L('移除','clearCvImage()')+'</div></div></div>'
}
async function pickCvImage(){
 if(demo()||host.lab)return toast('示例或测试区不上传图片。')
 try{let r=await call('cvImagePick');if(!r)return;db.imgCV={path:r.path,name:r.name,size:r.size,at:r.at};await save();cvImgInfo=null;toast('简历图片附件已保存：'+r.name);go()}
 catch(e){toast(e.message||'简历图片附件上传失败')}
}
function clearCvImage(){
 if(!db.imgCV)return;if(!confirm('移除简历图片附件记录？已保存的图片文件不会删除。'))return
 delete db.imgCV;cvImgInfo=null;loadCvImg();save();toast('已移除简历图片附件记录。')
}
function deliveryRules(){
let p=plan(),pref=autoPrefs(),f=(n,k,ph='')=>field(n,'z_'+k,p[k],ph),check=(k,n)=>'<label class="pill"><input type="checkbox" id="z_'+k+'" '+(p[k]?'checked':'')+'>'+n+'</label>'
let sum=(p.schedules||[]).reduce((t,s)=>t+(+s.qty||0),0),nx=nextSchedule(p),gaps=scanGapLines(p)
return title('投递设置','上方管方案（筛选与节奏），下方管当前平台（动作、每轮数量、招呼语），切换平台互不影响。',pickPlan()+B('新建方案','makePlan()')+B('重命名','renamePlan()')+L('删除','removePlan()')+P('保存方案','commitPlan()'))+
'<div class="two">'+platformPanel(pref)+
card('<h2>投递方案</h2><div class="two">'+f('方案名称','name')+f('职位列表地址','listUrl',p.listUrl,'定时投递时自动打开，可留空')+selectOf('z_portal','分析范围',platformList(),p.portal)+field('每日上限','z_dailyCap',p.dailyCap||40,'1—200')+selectOf('z_pace','投递节奏',[['1.5','保守（间隔更长）'],['1','标准'],['0.6','快（间隔更短）']],String(p.pace||'1'))+'<label>招聘类型'+kindSelect(p.kind,'').replace('<select','<select id=z_kind')+'</label></div>'+f('提醒时间','times','例如 09:30 14:00')+'<p>到点仅提醒，开始前核对本轮岗位。</p><div>'+check('unique','同公司不重复')+check('star','仅收藏')+'</div>'+area('跟进语（可用 {公司} 和 {岗位}）','z_later',p.later,2)+selectOf('z_delay','提交多久后提示跟进',[12,24,48,72].map(x=>[String(x),x+' 小时']),p.delay)+'<p>切换方案用右上角下拉；精准过滤与名单由每个方案各自保存。</p><p class="mini">平台账号里的求职意向决定候选岗位来源；本方案只做二次过滤，不修改平台设置。</p>')+'</div>'+
'<div class="stack gap">'+
card('<h2>精准过滤</h2><p>不选即不限，可多选（命中任一即通过）。保存后立即计算。</p><div class="filterGrid">'+
 cityChips(p)+
 filterChips('education','学历要求',filterOpts.education,p.education)+
 filterChips('experience','工作经验',filterOpts.experience,p.experience)+
 filterChips('size','公司规模',filterOpts.size,p.size)+
 filterChips('days','实习每周到岗',filterOpts.days,p.days)+
 filterChips('duration','实习时长',filterOpts.duration,p.duration)+
 '<div class="filterItem"><span class="tagLabel">最近更新</span><select id="z_recent" aria-label="最近更新">'+[['','不限'],['3','3 天'],['7','7 天'],['14','14 天'],['30','30 天']].map(([v,t])=>opt(v,t,p.recent??'')).join('')+'</select></div>'+
 '<div class="filterItem"><span class="tagLabel">最低月薪 K</span><input id="z_low" type="number" min="0" placeholder="不限" value="'+E(p.low||'')+'"></div>'+
 '<div class="filterItem"><span class="tagLabel">最高月薪 K</span><input id="z_high" type="number" min="0" placeholder="不限" value="'+E(p.high||'')+'"></div>'+
 '<div class="filterItem"><span class="tagLabel">作息 / 工时</span><input id="z_hours" placeholder="如 双休 9:00-18:00" value="'+E(p.hours||'')+'"></div>'+
 '</div><div class="line gap">'+check('weekend','有双休标注')+check('active','有近期活跃标注')+check('strict','缺少所选条件也排除')+'</div><p>行业表格可能不含薪资、活跃度或排班信息。双休和近期活跃需有明确标注。</p><p class="mini">自动投递只读取招聘页面的岗位卡片：公司、岗位、城市、薪资文本、卡片文字可用；学历、经验、规模、到岗、实习时长、更新时间、工时、活跃、双休、仅收藏等字段读不到（招聘类型只有「实习」可按岗位名判断）。</p>'+(gaps.length?'<p class="warn gap">当前方案已选中的条件在扫描岗位上：'+E(gaps.join('；'))+'</p>':'')+'<div class="line gap">'+P('保存并去投递','commitPlan(true)')+'</div>')+
card('<h2>回复与简历</h2><p>对方在沟通里索要简历时，由工作台在平台聊天页自动回应。只发平台账号里已有的在线/附件简历，不会替你在平台新建简历；平台在线简历用「投递首页 → 填平台简历」按网申档案填写。</p><div class="line gap"><label class="pill"><input type="checkbox" id="z_autoResume" '+(p.autoResume===true?'checked':'')+'> 对方索要简历时自动发送（实验，默认关闭）</label>'+'</div><p class="mini">实验功能，默认关闭：开启后，只有 1 份简历时直接发；有多份简历时按当前岗位/公司匹配方向版或岗位专版，匹配不出唯一一份就不自动发，登记后由本人处理。平台按钮和页面结构未在全部平台真机验收，建议开启后先在旁观察一轮。</p>')+
cvImgCard(p)+humanizeCard(p)+card('<h2>名单管理</h2><p>白名单是必须满足的条件（命中任一）；黑名单命中任一即排除。每个词不含空格。</p><div class="two">'+
 tagField('include','岗位白名单','岗位名关键词，如 会计')+tagField('whiteCo','公司白名单','公司名关键词')+tagField('banCo','排除公司','不投的公司名')+tagField('ban','排除关键词','岗位或描述中出现即排除')+'</div>')+
card('<h2>定时投递</h2><p>到点（5 分钟内）自动打开职位列表并跑一轮，不再人工确认。需保持工作台打开且平台已登录；使用当前方案的平台、动作与筛选条件。</p>'+
 '<div class="line gap"><label class="pill"><input type="checkbox" id="z_scheduleOn" '+(p.scheduleOn!==false?'checked':'')+'>启用定时投递</label><small>'+(nx?'下次投递：'+E(nx.text)+'（'+E(nx.biz)+'），各波合计 '+sum+' 个':'没有待执行的定时任务')+'</small></div>'+
 ((p.schedules||[]).length?'<div>'+p.schedules.map(s=>'<div class="line gap schedRow"><span>'+E((s.repeat==='once'?'仅一次 '+(s.date||''):'每天')+' '+s.time+' · '+s.qty+' 个')+'</span>'+T(s.enabled===false?'已停用':'启用中',s.enabled===false?'muted':'green')+B(s.enabled===false?'启用':'停用',"toggleSchedule('"+s.id+"')",'tiny')+B('删除',"delSchedule('"+s.id+"')",'tiny')+'</div>').join('')+'<p>各波合计 '+sum+' 个岗位。</p></div>':'<p>还没有定时任务。</p>')+
 '<div class="line gap"><label>时间<input id="sc_time" type="time" value="09:30"></label>'+selectOf('sc_repeat','重复',[['daily','每天'],['once','仅一次']],'daily')+'<label>日期<input id="sc_date" type="date" value="'+new Date().toLocaleDateString('sv-SE')+'"></label><label>本轮数量<input id="sc_qty" type="number" min="1" max="100" value="'+Number(pref.limit||10)+'"></label>'+B('添加定时','addSchedule()')+'</div>')+
card('<h2>数据与维护</h2><p>设置文件只含方案与筛选，不含登录态、简历与投递记录；导入会整体替换现有方案。</p><div class="line gap">'+B('导出设置文件','exportSettings()')+'<label class="upload">导入设置文件<input type="file" accept=".json,application/json" hidden onchange="importSettings(this.files[0]);this.value=null"></label>'+B('重置当前方案','resetPlan()')+B('清除'+portalKey()+'登录态','clearLogin()')+'</div>')+
'</div>'
}
function commitPlatform(){let a=autoPrefs(),m=document.querySelector('input[name=runMode]:checked')?.value||null,lim=Number(v('pf_limit')),g=v('pf_greeting')
if(!Number.isInteger(lim)||lim<1||lim>100)return toast('每轮岗位数请填 1 到 100 的整数。')
if(!g||g.length>500)return toast('请填写 500 字以内的招呼语。')
let act=m==='apply'?'apply':m==='hello-img'||m==='hello-text'?'hello':a.action
if(m==='hello-img')plan().imgFirst=true;else if(m==='hello-text')plan().imgFirst=false
Object.assign(a,{action:act,limit:lim,greeting:g});save();toast(portalKey()+' 设置已保存。')}
function nextSchedule(p){let now=new Date(),sch=(p.schedules||[]).filter(s=>s&&s.enabled!==false&&p.scheduleOn!==false),best=null
for(let s of sch){let m=/^([01]\d|2[0-3]):([0-5]\d)$/.exec(s.time||'');if(!m)continue
 if(s.repeat==='once'){if(!/^\d{4}-\d\d-\d\d$/.test(s.date||''))continue;let d=new Date(s.date+'T'+s.time+':00');if(!(d>now))continue;if(!best||d<best.at)best={at:d,text:s.date+' '+s.time,biz:'仅一次'};continue}
 let d=new Date(now);d.setHours(+m[1],+m[2],0,0);if(d<=now)d.setDate(d.getDate()+1);if(!best||d<best.at)best={at:d,text:(d.toDateString()===now.toDateString()?'今天 ':'明天 ')+s.time,biz:'每天'}}
return best}
function toggleSchedule(k){let p=plan(),s=(p.schedules||[]).find(x=>x.id===k);if(!s)return;s.enabled=s.enabled===false;go()}
function exportSettings(){let data={app:'LY求职工作台',kind:'delivery-settings',v:1,at:new Date().toISOString(),activePlan:plan().id,portalChoice:db.portalChoice||'',plans:db.plans}
call('export',JSON.stringify(['LY-投递设置-'+new Date().toLocaleDateString('sv-SE').replaceAll('-','')+'.json',JSON.stringify(data,null,1)])).then(x=>x&&toast('已导出全部投递设置。'))}
async function importSettings(file){if(!file||demo())return toast('示例空间不能导入设置。')
try{let z=JSON.parse(await file.text())
if(!z||z.kind!=='delivery-settings'||!Array.isArray(z.plans)||!z.plans.length||!z.plans.every(x=>x&&typeof x.name==='string'&&typeof x.id==='string'))throw Error('文件不是本工作台导出的投递设置。')
if(!confirm('导入将把当前 '+db.plans.length+' 份方案替换为文件中的 '+z.plans.length+' 份，登录态、简历与投递记录不受影响。继续？'))return
db.plans=z.plans;db.activePlan=z.plans.some(x=>x.id===z.activePlan)?z.activePlan:z.plans[0].id;if(z.portalChoice&&portalNames().includes(z.portalChoice))db.portalChoice=z.portalChoice
await save();go();toast('已导入 '+z.plans.length+' 份投递设置。')}catch(e){toast(e.message||'设置文件无法读取。')}}
function portalNames(){return [...visiblePlatforms,'企业官网']}
function resetPlan(){let p=plan();if(!confirm('重置方案「'+p.name+'」的筛选、节奏与定时设置？平台设置不受影响。'))return;let keep=p.platformPrefs,d=Object.assign(newPlan(),{id:p.id,name:p.name});for(let k of Object.keys(p))delete p[k];Object.assign(p,d);if(keep)p.platformPrefs=keep;go();toast('方案已重置。')}
function clearLogin(){let k=portalKey();if(batch)return toast('本轮投递进行中，结束后再清除登录态。');if(!confirm('清除 '+k+' 的登录状态？下次打开需重新登录，已投记录不受影响。'))return
platformCall('clear',portals[k]).then(()=>{if(hostnameKey(platformURL)===k){platformURL='';observedAddress='';activeSlot='search';searchTabs.delete(k)}go();toast(k+' 登录态已清除。')}).catch(e=>toast(e.message))}
function makePlan(){if(!commitConfig())return;if(db.plans.length>=8)return toast('最多保存 8 份投递方案。');let p=newPlan();p.name='方案 '+(db.plans.length+1);db.plans.push(p);db.activePlan=p.id;go()}
function commitPlan(open=false){
let p={...plan()};for(let e of all('[id^="z_"]'))p[e.id.slice(2)]=e.type==='checkbox'?e.checked:e.value.trim();if(!p.dailyCap)p.dailyCap=40;if(!p.pace)p.pace='1'
if(!p.name||p.name.length>20||db.plans.some(x=>x.name===p.name&&x.id!==p.id)||!/^\d+$/.test(p.limit)||+p.limit<1||+p.limit>100)return toast('请使用不同的方案名称（20 字以内），数量填 1 到 100 间的整数。');if(p.listUrl&&!safe(p.listUrl))return toast('职位列表地址需为完整 HTTPS 链接。')
if(!/^\d+$/.test(String(p.dailyCap))||+p.dailyCap<1||+p.dailyCap>200)return toast('每日上限请填 1 到 200 之间的整数。');if(!['1.5','1','0.6'].includes(String(p.pace)))return toast('投递节奏无效。');
if([p.low,p.high].some(s=>s&&!/^\d+(\.\d+)?$/.test(s))||p.low&&p.high&&+p.low>+p.high)return toast('请检查月薪范围。')
if(words(p.times).some(t=>!/^([01]\d|2[0-3]):[0-5]\d$/.test(t)))return toast('时间请按 09:30 填写，多项用空格隔开。')
Object.assign(plan(),p);go(open?'delivery':page);toast('已保存投递方案。')}
function launchPage(url){
if(demo()||host.lab)return toast('示例或测试区不打开招聘网站。')
if(!safe(url))return toast('请输入完整 HTTPS 链接。')
if(hostnameKey(url))return platformOpen(hostnameKey(url),url);if(confirm('打开独立窗口？请确认域名。\n'+safe(url)))call('browser',safe(url))}
function startRound(){
let p=plan(),take=deliveries().pass.slice(0,+p.limit)
if(!take.length)return toast('还没有符合条件的待投岗位。')
db.round={ids:take.map(x=>x.id),name:p.name,at:Date.now(),paused:false};db.queue=[...new Set([...db.round.ids,...db.queue])];go()}
function messageFor(j,later){let p=plan();return (later?p.later:autoPrefs().greeting).replaceAll('{岗位}',()=>j.role).replaceAll('{公司}',()=>j.company)}
function composeGreeting(k,later=false){
let j=job(k);modal(later?'跟进文案':'招呼语','<b>'+E(jn(j))+'</b>'+area('可编辑后复制，需本人发送','greet',messageFor(j,later),4),B('复制文案',"call('clip',v('greet')).then(()=>toast('已复制'))")+(later?P('本人已跟进',"markFollow('"+k+"')"):''))}
function markFollow(k){job(k).lastContact=Date.now();go()}
function deliveryRow(j,action=true){
let k=j.id
return '<div class="slot">'+row('<h3>'+E(jn(j))+'</h3><p>'+E([platformOf(j),j.city,kindOf(j),cv(j.cv)?.name||'未选简历',stage[j.status]].filter(Boolean).join(' · '))+'</p>',
action&&j.status<3?L(j.star?'取消收藏':'收藏',"job('"+k+"').star=!job('"+k+"').star;go()")+B('招呼语',"composeGreeting('"+k+"')",'tiny')+B('选简历',"bindCV('"+k+"')",'tiny')+(j.url?B('打开官网',"openSite('"+k+"',true)",'tiny'):B('补链接',"detail('"+k+"')",'tiny'))+B('本人已投',"statusFor('"+k+"',3)",'tiny sel'):T(stage[j.status],'muted'))+'</div>'}
function reminder(){
if(!db||demo()||!db.plans?.length||running||$('dialog').open)return
let time=new Date(),key=time.toLocaleDateString('sv-SE')+' '+time.toTimeString().slice(0,5)
if(words(plan().times).includes(key.slice(-5))&&plan().notified!==key){plan().notified=key;save();toast('已到投递提醒时间 · '+plan().name+'，请查看投递首页。')}}
function renamePlan(){let p=plan();modal('重命名方案',field('方案名称','planRename',p.name)+'<p>20 字以内，不能与其他方案同名。</p>',B('取消','closeD()')+P('保存名称','applyPlanRename()'))}
function applyPlanRename(){let n=v('planRename'),p=plan();if(!n||n.length>20||db.plans.some(x=>x.name===n&&x.id!==p.id))return toast('请填写 20 字以内且不重复的方案名称。');p.name=n;closeD();go();toast('方案已重命名。')}
function removePlan(){if(db.plans.length<=1)return toast('至少保留一份投递方案。');let p=plan();if(!confirm('删除方案「'+p.name+'」？其他方案不受影响。'))return;db.plans=db.plans.filter(x=>x.id!==p.id);db.activePlan=db.plans[0].id;go();toast('已删除方案。')}
function addSchedule(){if(!commitConfig())return;let time=v('sc_time'),rep=v('sc_repeat'),date=v('sc_date'),qty=+v('sc_qty');if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))return toast('请选择定时时间。');if(!['daily','once'].includes(rep))return toast('请选择重复方式。');if(rep==='once'&&!/^\d{4}-\d\d-\d\d$/.test(date))return toast('仅一次需要选择日期。');if(!Number.isInteger(qty)||qty<1||qty>100)return toast('本轮数量请填 1 到 100 的整数。');let p=plan();p.schedules??=[];if(p.schedules.length>=24)return toast('最多添加 24 个定时任务。');p.schedules.push({id:'sc'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),time,repeat:rep,date:rep==='once'?date:'',qty,enabled:true,fired:''});if(p.scheduleOn===false)p.scheduleOn=true;go();toast('已添加定时：'+(rep==='daily'?'每天 ':date+' ')+time)}
function delSchedule(k){let p=plan();if(!p.schedules)return;p.schedules=p.schedules.filter(x=>x.id!==k);go();toast('已删除定时任务。')}
setInterval(()=>{reminder();scheduleTick()},15000)


let statOffset=0,statQuery={}
function statChanges(){for(let e of all('[id^=st_]'))statQuery[e.id.slice(3)]=e.type==='checkbox'?(e.checked?'1':''):e.value.trim();statOffset=0;go()}
function statRange(n){let d=new Date();d.setDate(d.getDate()-n);statQuery.from=d.toLocaleDateString('sv-SE');statQuery.to=new Date().toLocaleDateString('sv-SE');statOffset=0;go()}
function statRangeClear(){delete statQuery.from;delete statQuery.to;statOffset=0;go()}
function statData(f=statQuery){
let skip=new Map(deliveries().skip.map(x=>[x.j.id,x.why]))
return db.board.map(j=>({j,why:skip.get(j.id)||'',pay:salaryOf(j),edu:rawValue(j,['学历','学历要求']),exp:rawValue(j,['经验','工作经验','经验要求']),on:statusDate(f.action==='已打招呼'?j.greetedAt||j.outreach?.at:j.submittedAt||j.outreach?.at)})).filter(({j,why,pay,edu,exp,on})=>{
if(!platformMatch(j,f.action))return false; if(f.portal&&platformOf(j)!==f.portal||f.word&&![jn(j),j.city,exp,edu].join(' ').toLowerCase().includes(f.word.toLowerCase()))return false
if(f.place&&!(j.city||'').includes(f.place)||f.edu&&!(edu||'').includes(f.edu)||f.exp&&!(exp||'').includes(f.exp))return false
if(f.weekend&&!/双休/.test((j.jd||'')+' '+rawValue(j,['福利','休息制度'])))return false
if(f.status==='skip'? !why:f.status==='follow'?!j.lastContact:f.status&&String(j.status)!==f.status)return false
if((f.from||f.to)&&(!on||f.from&&on<f.from||f.to&&on>f.to))return false
return !(f.low&&(!pay||pay[1]<+f.low)||f.high&&(!pay||pay[0]>+f.high))})}
function chartRows(name,arr){
let m=new Map();for(let n of arr)m.set(n||'未标注',(m.get(n||'未标注')||0)+1)
return '<div class="chart"><h3>'+E(name)+'</h3>'+([...m].sort((a,b)=>b[1]-a[1]).slice(0,6).map(([key,n])=>'<div class="barRow"><span title="'+E(key)+'">'+E(key)+'</span><div><i style="width:'+100*n/arr.length+'%"></i></div><b>'+n+'</b></div>').join('')||'<p>暂无记录</p>')+'</div>'}
function statCells({j,why,pay,edu,exp,on}){
return [j.company,j.role,platformOf(j),j.city||'',kindOf(j),stage[j.status],on,j.platformCV?'平台在线简历':cv(j.cv)?.name||'',edu,exp,pay?pay.join('–')+'K':'',why,j.lastContact?new Date(j.lastContact).toLocaleDateString('sv-SE'):'',j.url||'',j.outreach?.status||'',statusDate(j.greetedAt)]}
const statLabels=['公司','岗位','平台','地点','招聘类型','进度','操作日期','简历','学历','经验','月薪','过滤原因','跟进日期','链接','平台操作','首次招呼日期']
function exportStats(){
let wrap=x=>{let s=String(x??'');return '"'+(/^[\s]*[=+@-]/.test(s)?"'":'')+s.replaceAll('"','""')+'"'}
call('export',JSON.stringify(['投递分析.csv',[statLabels,...statData().map(statCells)].map(r=>r.map(wrap).join(',')).join('\r\n')])).then(x=>x&&toast('已导出当前筛选结果。'))}
let statPick=new Set()
function pickChanged(el){let id=el.value;el.checked?statPick.add(id):statPick.delete(id);let c=$('#pickCount');if(c)c.textContent='已选 '+statPick.size+' 条';let h=$('#stPickAll');if(h){let rows=all('.stPick');h.checked=rows.length>0&&rows.every(x=>x.checked)}}
function statPickAll(on){for(let el of all('.stPick')){el.checked=on;on?statPick.add(el.value):statPick.delete(el.value)}let c=$('#pickCount');if(c)c.textContent='已选 '+statPick.size+' 条'}
function dropStats(ids,label){if(!ids.length)return toast('没有可删除的记录。');if(batch)return toast('本轮投递进行中，结束后再删除。');if(!confirm('确定删除'+label+' '+ids.length+' 条？删除后无法恢复，建议先导出表格备份。'))return
let gone=new Set(ids);db.board=db.board.filter(j=>!gone.has(j.id));db.queue=(db.queue||[]).filter(x=>!gone.has(x));for(let k in (db.recentLists||{}))db.recentLists[k]=(db.recentLists[k]||[]).filter(x=>!gone.has(x));if(gone.has(db.target))db.target='';for(let id of ids)statPick.delete(id);statOffset=0;save();go();toast('已删除 '+ids.length+' 条记录。')}
function dropPicked(){dropStats([...statPick],'所选记录')}
function dropFiltered(){dropStats(statData().map(x=>x.j.id),'当前筛选结果')}
function dropAll(){dropStats(db.board.map(j=>j.id),'全部记录')}
function deliveryStats(){
let a=statData(),f=statQuery,salaries=a.filter(x=>x.pay),n=a.length,submitted=a.filter(x=>x.j.submittedAt||x.j.status>=3&&x.j.status<7).length
let size=+f.size||20,pg=Math.max(1,Math.ceil(n/size));statOffset=Math.min(statOffset,pg-1)
let pageRows=a.slice(statOffset*size,(statOffset+1)*size),pageAll=pageRows.length>0&&pageRows.every(x=>statPick.has(x.j.id))
let values=[['岗位数',n],['已投过',submitted],['待投',a.filter(x=>x.j.status<3&&!x.why).length],['被过滤',a.filter(x=>x.why).length],['已跟进',a.filter(x=>x.j.lastContact).length],['平均月薪',salaries.length?(salaries.reduce((t,x)=>t+(x.pay[0]+x.pay[1])/2,0)/salaries.length).toFixed(1)+'K':'—']]
let inp=(k,ph,type='text')=>'<input id="st_'+k+'" type="'+type+'" placeholder="'+ph+'" aria-label="'+ph+'" value="'+E(f[k]||'')+'" onkeydown="if(event.key===\'Enter\')statChanges()">'
return title('投递分析','打招呼与平台投递分别计数。同一岗位两项都做过时，会出现在两个筛选结果里。',B('运行记录','platformLog()')+transferButton()+B('导出表格','exportStats()')+B('备份资料',"call('backup')"))+
actionStats()+card('<div class="line statSearch">'+inp('word','岗位、公司、城市、学历、经验')+selectOf('st_portal','平台',platformList(),f.portal)+selectOf('st_status','状态',[['','全部'],...stage.map((x,i)=>[String(i),x]),['skip','已过滤'],['follow','已跟进']],f.status)+P('筛选','statChanges()')+L('重置',"statQuery={};statOffset=0;go()")+'</div>'+
'<details'+(f.place||f.edu||f.exp||f.weekend||f.from||f.to||f.low||f.high?' open':'')+'><summary>更多筛选：地点 / 学历 / 经验 / 双休 / 月薪 / 操作日期</summary>'+
'<div class="line gap statSearch">'+inp('place','地点')+inp('edu','学历')+inp('exp','经验')+'<label class="pill"><input type="checkbox" id="st_weekend" '+(f.weekend?'checked':'')+' onchange="statChanges()">仅双休标注</label></div>'+
'<div class="line gap statSearch">从 '+inp('from','开始日期','date')+' 至 '+inp('to','结束日期','date')+inp('low','最低月薪 K','number')+inp('high','最高月薪 K','number')+B('近 7 天','statRange(7)','tiny')+B('近 30 天','statRange(30)','tiny')+B('近 90 天','statRange(90)','tiny')+B('清除日期','statRangeClear()','tiny')+'</div></details>')+
'<div class="metrics gap">'+values.map(([k,x])=>'<div><small>'+k+'</small><h2>'+x+'</h2></div>').join('')+'</div><div class="two gap">'+
card(chartRows('投递进度',a.map(x=>stage[x.j.status]))+chartRows('经验要求',a.map(x=>x.exp)))+card(chartRows('学历要求',a.map(x=>x.edu))+chartRows('月薪区间',a.map(x=>{if(!x.pay)return '';let m=(x.pay[0]+x.pay[1])/2;return m<5?'5K 以下':m<10?'5–10K':m<15?'10–15K':m<20?'15–20K':'20K 以上'})))+'</div>'+
'<article class="gap">'+row('<h2>岗位列表</h2>',(statOffset?B('上一页','statOffset--;go()','tiny'):'')+(statOffset+1)+' / '+pg+(statOffset+1<pg?B('下一页','statOffset++;go()','tiny'):'')+'<select id=st_size onchange="statChanges()">'+[20,50,100].map(k=>opt(String(k),k+' 条',f.size)).join('')+'</select>')+
'<div class="line gap batchBar"><span id="pickCount">已选 '+statPick.size+' 条</span>'+B('删除所选','dropPicked()','tiny')+B('删除筛选结果 '+n+' 条','dropFiltered()','tiny')+B('清空全部 '+db.board.length+' 条','dropAll()','tiny')+'<small>删除不可恢复，建议先导出表格备份。</small></div>'+
'<div class="statList"><table><thead><tr><th class="selCell"><input type="checkbox" id="stPickAll" aria-label="全选本页" '+(pageAll?'checked':'')+' onchange="statPickAll(this.checked)"></th>'+statLabels.map(t=>'<th>'+t+'</th>').join('')+'</tr></thead><tbody>'+(pageRows.map(x=>'<tr><td class="selCell"><input type="checkbox" class="stPick" value="'+x.j.id+'" '+(statPick.has(x.j.id)?'checked':'')+' onchange="pickChanged(this)"></td>'+statCells(x).map((t,i)=>'<td>'+(i===0?L(t,"statDetail('"+x.j.id+"')"):i===13&&safe(t)?L('官网',"openSite('"+x.j.id+"',true)"):E(t||'—'))+'</td>').join('')+'</tr>').join('')||'<tr><td colspan="17" class="mini">当前筛选没有记录。</td></tr>')+'</tbody></table></div></article>'}

let pendingTransfer=null
function transferButton(){return demo()?'':'<label class="upload">导入投递记录<input type=file accept=".xlsx,.csv" hidden onchange="reviewTransfer(this.files[0]);this.value=null"></label>'}
function transferRows(sheet){
let i=sheet.slice(0,15).findIndex(r=>['公司名称','岗位名称','投递状态','平台'].every(x=>r.some(y=>String(y).trim()===x)))
if(i<0)throw Error('请使用投递记录 Excel 或 CSV，首张表需要平台、公司名称、岗位名称、投递状态。')
let keys=sheet[i].map(x=>String(x).trim()),a=[],dups=0,invalid=0
let key=x=>[x.company,x.role,x.city||'',x.url||''].join('\n')
let known=new Set(db.board.map(key))
for(let r of sheet.slice(i+1)){
let get=k=>String(r[keys.indexOf(k)]||'').trim()
let name=get('公司名称'),title=get('岗位名称'),s=get('投递状态')
if(!name||!title){invalid++;continue}
let success=['已投递','网页投递','已跟进','投递成功'].includes(s)
let j={id:id(),company:name,role:title,url:safe(get('岗位链接')),city:get('地点'),site:get('平台'),kind:get('招聘类型'),jd:get('职位描述'),rev:0,cv:'',status:success?3:0,sourceState:s,importBlock:!success&&s!=='未投递'?(get('过滤原因')||s||'状态待核'):'',note:'平台记录 · '+(s||'状态待核')+' '+get('处理时间')}
j.raw=keys.map((x,k)=>[x,String(r[k]||'')]).filter(x=>x[0]&&x[1]&&!/HR姓名|HR职位|公司介绍/.test(x[0]))
if(known.has(key(j))){dups++;continue}known.add(key(j));a.push(j)}
return {a,dups,invalid}}
async function reviewTransfer(file){
if(!file||demo()||host.lab)return
if(!/\.(xlsx|csv)$/i.test(file.name)||file.size>50000000)return toast('请使用 50 MB 内的 Excel 或 CSV。')
let w=new Worker('reader.js'),space=db
try{
let data=await new Promise((ok,fail)=>{w.onmessage=e=>ok(e.data);w.onerror=()=>fail(Error('未能读取表格'));w.postMessage({f:file,i:0})})
if(space!==db)return
if(data.error)throw Error('文件读取失败。请使用投递分析导出的表格。')
let {a,dups,invalid}=transferRows(data.rows)
if(JSON.stringify(a).length+JSON.stringify(saved).length>37000000)return toast('数据较多，请按日期分批导出后导入。')
pendingTransfer={space,a}
modal('核对投递记录','<p>新增 '+a.length+' 条，跳过 '+dups+' 条重复和 '+invalid+' 条不完整记录。不会替换岗位总表。</p><div class="notice mini">'+a.filter(x=>x.status===3).length+' 条按原表状态登记为已投，'+a.filter(x=>x.importBlock).length+' 条过滤、失败或状态待核记录不会进入本轮。</div>'+a.slice(0,5).map(x=>'<p class="mini">'+E(jn(x)+' · '+x.sourceState)+'</p>').join(''),B('取消','pendingTransfer=null;closeD()')+(a.length?P('确认导入看板','applyTransfer()'):''))
}finally{w.terminate()}}
async function applyTransfer(){if(!pendingTransfer||pendingTransfer.space!==db)return
let x=pendingTransfer;pendingTransfer=null;db.board=x.a.concat(db.board);closeD();statOffset=0;statQuery={};await save();go('stats');toast('已导入 '+x.a.length+' 条记录。')}
async function collectPage(){
let s=await call('currentPage')
if(!safe(s))return toast('请先从投递首页打开招聘官网，并进入具体岗位页。')
detail();let u=new URL(s);u.hash='';$('#url').value=u.href
$('#err').textContent='已带入当前网页地址。请先移除临时登录参数，核实公司和职位后再保存。'}

