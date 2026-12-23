// 网申档案：以 求职材料/本机档案.json 为真源，完整编辑 + 从简历本地抽取同步。
let afData=null;
const AF_DEF_BY={};for(const f of AF_DEFAULTS.fields)AF_DEF_BY[f[0]]=f;
const AF_COMMON_SET=new Set(AF_DEFAULTS.common||[]);
const AF_MIRROR=[['姓名','姓名'],['手机号','手机号'],['电子邮箱','邮箱'],['毕业院校','毕业院校'],['专业','专业'],['最高学历','学历'],['毕业时间','毕业时间'],['意向城市','意向城市']];
const AF_GOALMAP={毕业时间:'grad',最高学历:'edu',专业:'major',意向城市:'city'};

// 0.4.26 · 选填分区：应届求职常用 / 社会招聘常用 / 低频；每区按「被问到的次数」从多到少排，每区一个保存按钮。
const AF_SECTIONS=[
 {id:'req',title:'必填 · 多数网申提交必须',sub:'12 项，几乎所有网申都会问；先补齐这一区。'},
 {id:'campus',title:'应届求职常用',sub:'校园招聘高频问题，按被问到的次数从多到少排。',keys:(
  '通讯地址 微信号 现居地址 现居详细地址 通讯详细地址 紧急联系人姓名 紧急联系人电话 与紧急联系人关系 备用电话 邮政编码 英文名 年龄 '+
  '意向城市 意向岗位 到岗时间 是否应届 是否服从调剂 职业规划 备注 家庭成员 是否接受外派 是否申请其他单位 其他应聘单位 获知渠道 是否曾受到过惩罚/处分 获得惩罚/处分时间 惩罚/处分组织 惩罚/处分名称 惩罚/处分原因 '+
  '实习经历 实习内容 项目经历 项目描述 校园经历 活动名称 经历描述 担任角色 学生干部经历 担任职务 获奖情况 获奖项 获奖级别 获奖时间 获奖原因 奖项类型 颁发组织 '+
  '技能特长 自我评价 特长爱好 外语水平 外语成绩 外语种类 外语证书 雅思成绩 托福成绩 语言类型 语言掌握程度 听说能力 读写能力 '+
  '证书 证书种类 证书名称 证书获得时间 证书描述 其他证书 计算机水平 熟练掌握的计算机语言或工具 技能类型 '+
  '学位 入学时间 本科院校 本科专业 学制 学习形式 专业排名 专业类别 研究方向 GPA 成绩 学院 学号 导师姓名 辅导员姓名 辅导员联系方式 是否双学位 是否最高学历 是否最高学位 其他院校 其他专业 学校所在国别/地区 是否有海外留学经历 '+
  '论文专利 论文名称 论文详情 发表时间 刊物/机构 作者顺序 实验室 '+
  '民族 籍贯 生源地 生源地城市 出生地 身高 体重 健康状况').split(/\s+/)},
 {id:'social',title:'社会招聘常用',sub:'社招 / 有工作经验才用到，按常用次数从多到少排。',keys:(
  '工作年限 目前状态 现从事行业 现从事职业 现工作城市 现月薪 期望薪资 期望从事行业 期望从事职业 工作职责 工作地点 所在城市 '+
  '企业名称 单位名称 部门 职位名称 岗位 担任职务 岗位职责/业绩 用工形式 汇报对象 所在部门人数 下属人数 '+
  '开始时间 结束时间 至今 年份 获得时间 证明人 证明人联系方式 证明人岗位 离职/岗位变动原因 考核等级 '+
  '是否缴纳社保 社保缴纳地 是否有全职工作经历 是否有亲属在本单位任职 婚姻状况 职称名称 职业资格证书名称 认证时间 获取时间 颁发机构 其他语种').split(/\s+/)},
 {id:'rare',title:'其他选填 · 低频（问到再补）',sub:'个别企业才会问（房产、集体户口、参军、体检等），排在最后。'}
];
const AF_SEC_BY={};for(const x of AF_SECTIONS)AF_SEC_BY[x.id]=x;
const AF_SEC_OF={};
for(const f of AF_DEFAULTS.fields)if(f[2])AF_SEC_OF[f[0]]='req';
for(const sid of ['campus','social'])for(const k of AF_SEC_BY[sid].keys)if(AF_DEF_BY[k]&&!AF_DEF_BY[k][2]&&!AF_SEC_OF[k])AF_SEC_OF[k]=sid;
const AF_RARE_LAST=['参军服役经历','体检结论','是否集体户口','是否自有房产'];
function afSecOf(k){const f=AF_DEF_BY[k];if(!f)return 'rare';if(f[2])return 'req';return AF_SEC_OF[k]||'rare'}
const afBandOf=k=>afSecOf(k);
function afSecFields(id){
 let fs=AF_DEFAULTS.fields.filter(f=>afSecOf(f[0])===id);
 if(id==='campus'||id==='social'){const idx={};AF_SEC_BY[id].keys.forEach((k,i)=>idx[k]=i);fs.sort((a,b)=>(idx[a[0]]??9999)-(idx[b[0]]??9999))}
 if(id==='rare')fs.sort((a,b)=>{let ia=AF_RARE_LAST.indexOf(a[0]),ib=AF_RARE_LAST.indexOf(b[0]);if(ia<0&&ib<0)return 0;if(ia<0)return -1;if(ib<0)return 1;return ia-ib});
 return fs
}
const afVal=k=>String((afData&&afData[k])??'').trim();
function afStats(){let n=0,miss=0;for(const f of AF_DEFAULTS.fields){if(afVal(f[0]))n++;else if(f[2])miss++}return {n,miss}}
function afProfile(){
 let h='';
 try{h=title('网申档案','自动查找本机档案：先看默认位置 求职材料/本机档案.json，找不到就自动扫描本机数据、桌面、文档、下载等文件夹里的档案 JSON；导入简历或填过「我的资料」后也会自动建立并补空。只保存本人事实。必填 / 应届求职常用 / 社会招聘常用 / 低频 四个分区，每区底部有「保存本区」，底部固定条可一次保存全部修改。',
  B('从简历更新','afFromResume()')+P('保存档案','saveAfProfile()'))}catch(e){h='<h1>网申档案</h1>'}
 return h+'<div id="afPage"><div class="well">正在自动查找并读取本机档案…</div></div>'}
let afMeta=null,afAutoSynced=false;
async function loadAfProfile(){
 let el=$('#afPage');if(!el)return;
 try{let r=await call('profileGet');afData=r?JSON.parse(r):{}}catch(e){el.innerHTML='<div class="warn">读取档案失败：'+E(e.message)+'</div>';return}
 try{afMeta=await call('profileInfo')}catch(e){afMeta=null}
 // 档案还空时，自动从当前简历本地抽取补空（不覆盖已有值，不调用模型）
 if(!afAutoSynced&&afStats().n<=8&&typeof baseCV==='function'){
  afAutoSynced=true;let c=baseCV()||(db.cvs&&db.cvs[0]);
  if(c&&String(c.text||'').trim()){try{await afResumeSync(c,false,true)}catch(e){}}
 }
 // 同步到「我的资料」：只补空项
 try{let ch=0;db.profile??={};for(const [ak,dk] of AF_MIRROR){let v=afVal(ak);if(v&&!String(db.profile[dk]||'').trim()){db.profile[dk]=v;ch++}}if(ch)await save()}catch(e){}
 renderAfPage()}
function afField(f){
 const [k,type,req,dom,labels]=f,v=afVal(k),lab='<label class="afLabel">'+E(k)+(req?'<b class="afReq">*</b>':'')+'</label>';
 let ctl,opts=dom&&AF_DEFAULTS.domains[dom],ev=' oninput="afDirtyMark()" onchange="afDirtyMark()"';
 if(opts&&opts.length){let list=[...opts];if(v&&!list.includes(v))list.unshift(v);
  ctl='<select class="afV" data-k="'+E(k)+'"'+ev+'><option value="">（未填）</option>'+list.map(x=>'<option'+(x===v?' selected':'')+'>'+E(x)+'</option>').join('')+'</select>'}
 else if(type==='多行文本')ctl='<textarea class="afV" data-k="'+E(k)+'" rows="2"'+ev+'>'+E(v)+'</textarea>';
 else if(type==='日期')ctl='<input class="afV" data-k="'+E(k)+'" value="'+E(v)+'" placeholder="YYYY-MM 或 YYYY-MM-DD"'+ev+'>';
 else ctl='<input class="afV" data-k="'+E(k)+'" value="'+E(v)+'"'+ev+'>';
 return '<div class="afField" data-k="'+E(k)+'" data-search="'+E((k+' '+(labels||[]).join(' ')).toLowerCase())+'">'+lab+ctl+'</div>'}
function renderAfPage(){
 let el=$('#afPage');if(!el||!afData)return;
 let st=afStats(),conf=db.afConflicts||[];
 let info=afMeta||{};
 let srcTag=String(info.source||'').includes('自动找到')?'自动找到':'自动定位';
 let h='<div class="afBar"><div class="line">'+T('已填 '+st.n+' / '+AF_DEFAULTS.count+' 项','green')+(st.miss?'<button type="button" class="tiny" onclick="afJumpMissing()">必填还缺 '+st.miss+' 项 · 去补</button>':T('必填已齐','green'))+
  T(srcTag,String(info.source||'').includes('自动找到')?'green':'muted')+
  '<input id="afSearch" placeholder="搜索字段：如 身高、实习、紧急联系人" oninput="afFilter(this.value)"></div>'+
  '<p class="mini afSrc">档案来源：'+E(info.source||'自动查找本机档案')+'　·　位置：'+E(info.path||'求职材料/本机档案.json')+'</p>';
 if(conf.length)h+='<div class="notice">简历里有 '+conf.length+' 项与档案不同（'+E(conf.map(x=>x.k).join('、'))+'），已保留档案原值 '+L('核对','afFromResume()')+'</div>';
 h+='<p class="mini afHint">下拉字段按本机常用选项填；专业、院校等是自由文本。自动填写时引擎会做<b>智能匹配</b>：例如档案写「金融」可匹配官网下拉里的「金融学 / 金融类」，写「本科」可匹配「大学本科」；匹配不唯一时不会乱选，会留在报告里等你手动挑。</p>';
 h+='<div class="line afSectNav">'+AF_SECTIONS.map(x=>'<button type="button" class="chip" onclick="afJumpSec(\''+x.id+'\')">'+E(x.title.split(' · ')[0])+' <em>'+afSecFields(x.id).length+'</em></button>').join('')+'</div>';
 h+='</div><div class="afGroups">';
 h+=AF_SECTIONS.map(sec=>{
  let fs=afSecFields(sec.id);if(!fs.length)return '';
  let miss=sec.id==='req'?fs.filter(f=>!afVal(f[0])).length:0;
  let open=sec.id!=='rare';
  return '<details class="afBand" data-band="'+sec.id+'"'+(open?' open':'')+'><summary>'+E(sec.title)+'（'+fs.length+'）'+(miss?' · 还缺 '+miss+' 项':'')+'</summary>'+
   '<p class="mini afBandSub">'+E(sec.sub)+'</p><div class="afGrid">'+fs.map(afField).join('')+'</div>'+
   '<div class="afBandSave"><span class="afBandDirty ok" data-band="'+sec.id+'">本区已保存</span><button type="button" class="primary" onclick="saveAfProfile(\''+sec.id+'\')">保存本区</button></div></details>'
 }).join('');
 el.innerHTML=h+'</div>'+afSaveBar();
 afDirtyMark()}
function afBandChanged(band){
 let out=[];if(!afData)return out;
 let root=band?document.querySelector('#afPage .afBand[data-band="'+band+'"]'):$('#afPage');if(!root)return out;
 for(const el of root.querySelectorAll('.afV')){let k=el.dataset.k;if(k&&String(el.value||'').trim()!==afVal(k))out.push(k)}
 return out
}
function afDirtyList(){return afBandChanged('')}
function afDirtyMark(){
 let bar=$('#afSaveBar');let n=afDirtyList().length,txt=$('#afDirty'),rev=$('#afRevert');
 if(bar)bar.classList.toggle('dirty',n>0);
 if(txt){txt.textContent=n?'已修改 '+n+' 项 · 还没保存':'当前已保存';txt.className='afDirty'+(n?'':' ok')}
 if(rev)rev.hidden=!n;
 for(const d of all('#afPage .afBand')){let b=d.dataset.band,m=afBandChanged(b).length,t=d.querySelector('.afBandDirty');if(t){t.textContent=m?'本区已修改 '+m+' 项 · 还没保存':'本区已保存';t.className='afBandDirty'+(m?' dirty':' ok')}}
}
function afSaveBar(){
 return '<div class="afSaveBar" id="afSaveBar"><span id="afDirty" class="afDirty ok">当前已保存</span><button type="button" id="afRevert" class="ghost" hidden onclick="renderAfPage()">撤销修改</button><button type="button" onclick="afFromResume()">从简历更新</button><button type="button" class="primary" onclick="saveAfProfile()">保存档案</button></div>'
}
function afFilter(q){
 q=String(q||'').trim().toLowerCase();let keep={};
 for(const el of all('#afPage .afField')){let show=!q||el.dataset.search.includes(q);el.style.display=show?'':'none';if(show){let b=el.closest('.afBand');if(b)keep[b.dataset.band]=1}}
 for(const d of all('#afPage .afBand')){let on=!q||!!keep[d.dataset.band];d.style.display=on?'':'none';if(q&&on)d.open=true}
}
function afJumpSec(id){let d=document.querySelector('#afPage .afBand[data-band="'+id+'"]');if(!d)return;d.open=true;d.scrollIntoView({block:'start',behavior:'smooth'})}
function afJumpMissing(){
 let f=AF_DEFAULTS.fields.find(x=>x[2]&&!afVal(x[0]));if(!f)return toast('必填项已齐。')
 let d=document.querySelector('#afPage .afBand[data-band="req"]');if(d)d.open=true;
 let el=all('#afPage .afField').find(x=>x.dataset.k===f[0]);if(el){el.scrollIntoView({block:'center'});let inp=el.querySelector('input,select,textarea');if(inp)inp.focus()}
 toast('已定位到必填项：'+f[0])
}
async function saveAfProfile(band){
 if(!afData)return toast('档案还没读取完成，请稍候。');
 const sec=band&&AF_SEC_BY[band];
 const prof={...afData};
 const scope=band?all('#afPage .afBand[data-band="'+band+'"] .afV'):all('#afPage .afV');
 let n=0;for(const el of scope){let k=el.dataset.k;if(!k)continue;let v=String(el.value||'').trim();if(v!==afVal(k))n++;prof[k]=v}
 // 保存一个分区时，保留其他分区里尚未保存的输入，不被重绘冲掉
 const pending={};if(band)for(const el of all('#afPage .afV')){let k=el.dataset.k;if(k&&el.closest('.afBand')?.dataset.band!==band){let v=String(el.value||'').trim();if(v!==afVal(k))pending[k]=v}}
 let prev={...db.profile};
 try{await call('profilePut',JSON.stringify(prof))}catch(e){return toast(e.message)}
 afData=prof;await afMirror(prof,prev);await save();renderAfPage();
 if(band){for(const el of all('#afPage .afV')){let k=el.dataset.k;if(k&&Object.prototype.hasOwnProperty.call(pending,k))el.value=pending[k]}afDirtyMark()}
 toast(band&&sec?('已保存「'+sec.title.split(' · ')[0]+'」'+(n?' '+n+' 项修改':'')+'。'):'网申档案已保存。')}
async function afMirror(prof,prev){
 db.profile??={};db.goals??={};
 for(const [ak,dk] of AF_MIRROR){
  const nv=String(prof[ak]??'').trim(),ov=String(prev?.[dk]??'');
  const gk=AF_GOALMAP[ak];
  if(gk){let gv=nv;if(ak==='毕业时间')gv=nv.match(/20\d\d/)?.[0]||'';let cur=db.goals[gk];if(cur&&(cur===ov||cur===String(prev?.[dk]??'')))db.goals[gk]=gv}
  db.profile[dk]=nv}
 dropRank();writeDirection().catch(()=>{})}
async function afImportFile(f){
 if(!f)return;if(f.size>1000000)return toast('文件过大。');
 let raw;try{raw=JSON.parse(await f.text())}catch{return toast('不是有效的 JSON 文件。')}
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return toast('档案文件格式不对。');
 let prof;try{prof=JSON.parse(await call('profileGet')||'{}')}catch(e){return toast(e.message)}
 let prev={...db.profile},add=0,conf=0;
 for(const [k,v] of Object.entries(raw)){if(k.startsWith('_'))continue;if(typeof v!=='string'&&typeof v!=='number')continue;let val=String(v).trim();if(!val)continue;let cur=String(prof[k]??'').trim();if(!cur){prof[k]=val;add++}else if(cur!==val)conf++}
 try{await call('profilePut',JSON.stringify(prof))}catch(e){return toast(e.message)}
 afData=prof;await afMirror(prof,prev);await save();renderAfPage();toast('已导入 '+add+' 项新字段'+(conf?'；'+conf+' 项已有不同值未覆盖':'')+'。')}
// 本地正则抽取（手机/邮箱/身份证 + 字段标签），不调用模型。
function afExtract(text){
 const cand={},t=String(text||'');if(!t.trim())return cand;
 const flat=t.replace(/[\s\-－—–_·]/g,'');
 let m=/(?<![0-9])1[3-9][0-9]{9}(?![0-9])/.exec(flat);if(m)cand['手机号']={v:m[0],why:'正则直捕'};
 m=/(?<![\w.+-])[\w.+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+/i.exec(t);if(m)cand['电子邮箱']={v:m[0],why:'正则直捕'};
 m=/(?<![0-9])[0-9]{17}[0-9Xx](?![0-9])/.exec(flat);if(m)cand['身份证号']={v:m[0].toUpperCase(),why:'正则直捕'};
 for(const f of AF_DEFAULTS.fields){
  const k=f[0];if(k==='手机号'||k==='电子邮箱'||k==='身份证号'||cand[k])continue;
  for(const lb of f[4]||[]){
   let rx;try{rx=new RegExp(lb.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'[ \t　]*[：:][ \t　]*([^\n\r]{1,60})')}catch{continue}
   let mm=rx.exec(t);if(!mm)continue;
   let v=mm[1].split(/\s{2,}|　|\t|\||｜/)[0].replace(/^[ \t　·|｜,，;；]+|[ \t　·|｜,，;；]+$/g,'');
   if(v){cand[k]={v,why:'标签「'+lb+'」'};break}
  }
 }
 return cand}
async function afResumeSync(c,manual=false,silent=false){
 if(demo()||host.lab||!c||!String(c.text||'').trim()){if(manual)toast('请先在「我的资料」导入一份简历。');return}
 const cand=afExtract(c.text),keys=Object.keys(cand);
 if(!keys.length){if(manual)toast('没有从这份简历里识别到可写入的字段（识别需要「字段：值」或手机、邮箱）。');return}
 let prof;try{prof=JSON.parse(await call('profileGet')||'{}')}catch(e){return toast(e.message)}
 let prev={...db.profile},added=[],conflict=[];
 for(const k of keys){const v=cand[k].v,cur=String(prof[k]??'').trim();
  if(!cur){prof[k]=v;added.push(k)}else if(cur!==v)conflict.push([k,cur,v,cand[k].why])}
 if(added.length){try{await call('profilePut',JSON.stringify(prof))}catch(e){return toast('档案写入失败：'+e.message)}afData=prof;await afMirror(prof,prev);await save()}
 if(conflict.length){
  db.afConflicts=conflict.map(x=>({k:x[0],cur:x[1],val:x[2]}));await save();
  if(silent){if(added.length){if(page==='afprofile')renderAfPage();else toast('已从简历自动补入档案 '+added.length+' 项。')}return}
  let rows=conflict.map(x=>'<label class="afConfRow"><input type=checkbox class=afConf data-k="'+E(x[0])+'" data-v="'+E(x[2])+'"> <b>'+E(x[0])+'</b><br><small>档案：'+E(x[1])+'　→　简历：'+E(x[2])+'　'+E(x[3])+'</small></label>').join('');
  modal('简历与档案不一致','<p>以下项目档案里已有不同值。默认保留档案原值；勾选表示用简历里的值替换。</p>'+(added.length?'<p class="mini">已自动补入空字段 '+added.length+' 项：'+E(added.join('、'))+'</p>':'')+'<div class="afConfList">'+rows+'</div>',B('保留原值','closeD()')+P('用勾选值替换','afResumeApply()'));
  if(page==='afprofile')renderAfPage();return}
 db.afConflicts=[];await save();
 if(added.length)toast('已从简历更新网申档案 '+added.length+' 项。');
 else if(manual)toast('简历与档案一致，没有要更新的字段。');
 if(page==='afprofile')renderAfPage()}
async function afFromResume(){let c=baseCV()||db.cvs[0];if(!c)return toast('还没有简历，请先到「我的资料」导入简历。');await afResumeSync(c,true)}
async function afResumeApply(){
 let prof;try{prof=JSON.parse(await call('profileGet')||'{}')}catch(e){return toast(e.message)}
 let prev={...db.profile},n=0;
 for(const el of all('.afConf'))if(el.checked){prof[el.dataset.k]=el.dataset.v;n++}
 if(n){try{await call('profilePut',JSON.stringify(prof))}catch(e){return toast(e.message)}afData=prof;await afMirror(prof,prev);await save()}
 db.afConflicts=[];closeD();go();
 toast(n?'已按简历更新 '+n+' 项档案。':'未改动档案。')}

// 提交给平台页面「按档案填简历」的字段清单：网申档案为主 + 当前简历里能本地识别的补空（不写回档案）
function afFillList(prof){
 prof=prof||afData||{};
 let ex=null;try{let c=typeof baseCV==='function'?baseCV():null;if(c&&typeof afExtract==='function')ex=afExtract(c.text)}catch{}
 let list=[];
 for(const f of AF_DEFAULTS.fields){
  let k=f[0],v=String(prof[k]??'').trim();if(!v&&ex&&ex[k])v=String(ex[k].v||'').trim();if(!v)continue;
  let labels=[k,...(Array.isArray(f[4])?f[4]:[])].map(x=>String(x).trim()).filter(Boolean);
  list.push({k,labels:Array.from(new Set(labels)),value:v,type:f[1]})
 }
 const extra=[['姓名',prof.姓名||db.profile?.姓名],['手机号',prof.手机号||db.profile?.手机号],['邮箱',prof.电子邮箱||db.profile?.邮箱],['毕业院校',prof.毕业院校||db.profile?.毕业院校],['专业',prof.专业||db.profile?.专业],['学历',prof.最高学历||db.profile?.学历],['意向城市',prof.意向城市||db.profile?.意向城市]];
 for(const [k,v] of extra){let val=String(v||'').trim();if(!val)continue;let hit=list.find(x=>x.k===k||x.labels.includes(k));if(hit){if(!hit.labels.includes(k))hit.labels.push(k)}else list.push({k,labels:k==='邮箱'?['邮箱','电子邮箱','邮件地址','email']:[k],value:val,type:'文本'})}
 return list
}
