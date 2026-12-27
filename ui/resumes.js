
const profileKeys=['姓名','手机号','邮箱','毕业院校','专业','学历','毕业时间','意向城市']
const INTENT_KINDS=[['intern','实习'],['campus','校招'],['','不限'],['unknown','待定']];
const INTENT_ROUTES=['求职就业','求职与考公并行','还没想好，先看方向'];
function parseIntent(t){return [...new Set(String(t||'').split(/[\s、,，;；\/|]+/).map(x=>x.trim()).filter(Boolean))].slice(0,12)}
function intentNames(){return (db.directions||[]).map(x=>x[0]).filter(Boolean)}
function applyIntentDirs(words){
 let cur=intentNames().join('\u0001');
 if(words.join('\u0001')===cur)return false;
 db.directions=words.map(w=>[w,'','本人设定（求职意向卡）','待核']);
 db.directionSource='manual';delete db.position;return true;
}
function intentWords(){let n=intentNames();return n.length?n:parseIntent(db.goals?.intent)}
function intentTitle(){let g=db.goals||{};return intentWords().join('、')||g.key||''}
function intentLine(){
 let g=db.goals||{},w=intentWords(),a=[];
 if(w.length)a.push('意向方向：'+w.join('、'));
 if(g.key)a.push('岗位偏好：'+g.key);if(g.industry)a.push('行业偏好：'+g.industry);
 if(g.city)a.push('目标城市：'+g.city);
 if(g.kind)a.push('招聘类型：'+({intern:'实习',campus:'校招',other:'其他',unknown:'待定'}[g.kind]||g.kind));
 if(!a.length)return '';
 return '当前求职意向（本机最新设定；若与简历正文中的旧「求职意向」不一致，以本条为准）：'+a.join('；');
}
function cvIntentRefs(){
 let cur=intentTitle(),out=[];
 for(let c of db.cvs||[]){let m=String(c.text||'').match(/^[ \t　]*求职意向[ \t　]*[:：][ \t　]*([^\n\r]*)/m);if(!m)continue;let old=m[1].trim();if(old&&cur&&old!==cur)out.push({name:c.name,old})}
 return out;
}
function markStale(k){db.stale??={};db.stale[k]=new Date().toISOString().slice(0,16)}
function clearStale(k){if(db.stale)delete db.stale[k];save();if(page==='me')go();else toast('已标记为已处理。')}
function staleBanner(pg){
 if(demo()||host.lab)return ''
 let st=db.stale||{},rows=[]
 let can={intent:['me','jobs','position','edit','interview'].includes(pg),profile:['me','position','jobs','edit'].includes(pg),materials:['me','edit','interview'].includes(pg)}
 if(st.intent&&can.intent)rows.push('<b>求职意向已修改</b>：岗位筛选结果与推荐仍按旧意向排序，建议重新筛选；简历正文里的旧求职意向可一键同步。'+B('去岗位筛选',"go('jobs')")+B('把简历意向改为当前',"syncIntentToCvs()")+B('我知道了',"clearStale('intent')"))
 if(st.profile&&can.profile)rows.push('<b>我的画像已修改</b>：定位方向、筛岗排序与简历改稿会按新画像读取，但已有结果不会自动重算。'+B('重新定位',"go('position')")+B('去岗位筛选',"go('jobs')")+B('去简历制作',"go('edit')")+B('我知道了',"clearStale('profile')"))
 if(st.materials&&can.materials)rows.push('<b>素材卡已修改</b>：已生成的简历版本不会自动改写；面试 STAR 故事取自素材池，建议核对。'+B('去简历制作',"go('edit')")+B('去面试教练',"go('interview')")+B('我知道了',"clearStale('materials')"))
 if(!rows.length)return ''
 return '<div class="staleBar" id="staleBar">'+rows.map(r=>'<div class="staleRow">'+r+'</div>').join('')+'</div>'
}
async function saveIntent(){
 if(typeof db!=='object'||!db)return;
 let g=db.goals||(db.goals={});
 let words=parseIntent(v('intentDir'));
 applyIntentDirs(words);markStale('intent');
 g.intent=words.join(' ');g.key=v('intentKey');g.industry=v('intentIndustry');g.city=v('intentCity');
 g.kind=v('intentKind');g.route=v('intentRoute');
 db.profile??={};if(g.city)db.profile.意向城市=g.city;
 dropRank();await save();
 if(!demo()&&!host.lab){
  try{
   let prof=JSON.parse(await call('profileGet')||'{}'),ch=0;
   if(words.length&&String(prof.意向岗位||'').trim()!==words.join('、')){prof.意向岗位=words.join('、');ch++}
   if(g.city&&String(prof.意向城市||'').trim()!==g.city){prof.意向城市=g.city;ch++}
   if(ch){await call('profilePut',JSON.stringify(prof));afData=prof}
  }catch(e){}
  try{await writeDirection()}catch(e){toast('已保存到本机，定位文件更新失败：'+e.message)}
 }
 if(page==='me')go();
 toast('求职意向已保存并写入定位成果文件；下一步：到岗位筛选按新意向重筛，或同步简历里的旧意向。');
}
async function syncIntentToCvs(){
 let t=intentTitle();if(!t)return toast('请先填写并保存求职意向。');
 if(!db.cvs?.length)return toast('还没有简历版本。');
 let n=0;
 for(let c of db.cvs){let s=String(c.text||''),r=s.replace(/(^[ \t　]*求职意向[ \t　]*[:：][ \t　]*)([^\n\r]*)/gm,(m,p1,o)=>{if(o.trim()===t)return m;n++;return p1+t});if(r!==s)c.text=r}
 if(!n)return toast('简历正文里没有需要更新的求职意向行。');
 await save();try{await writeDirection()}catch(e){}
 if(page==='me')go();
 toast('已更新简历里的求职意向 '+n+' 处。');
}
async function showGoalFiles(){
 let r=null;try{r=await call('goalFiles')}catch(e){}
 if(!r||(!r.profile&&!r.cards))return toast('还没有定位成果文件；保存求职意向或做一次简历定位后会生成。');
 modal('定位成果文件','<p class="mini">这些文件由本页资料生成，AI 会读取它们；在上方保存求职意向或修改素材卡后会同步更新。</p>'+(r.profile?'<h3>我的画像.md</h3><div class="doc">'+E(r.profile)+'</div>':'')+(r.cards?'<h3>岗位方向卡.json</h3><div class="doc">'+E(r.cards)+'</div>':''),B('打开目录',"call('dir','directions')")+B('关闭','closeD()'));
}
function editMaterial(i){
 let m=(db.materials||[])[i];if(!m)return toast('这条素材卡已不在列表里。');
 modal('修改素材卡',area('真实经历（本人核对后的事实）','matText',m.text,7)+'<p class="mini">修改只影响本机素材池与素材池.md；已生成的简历版本不会被自动改写。</p>',B('取消','closeD()')+P('保存素材卡','saveMaterial('+i+')'));
}
async function saveMaterial(i){
 let m=(db.materials||[])[i];if(!m)return closeD();
 let t=v('matText');if(!t)return toast('素材内容不能为空；要移除请用删除。');
 m.text=t;delete db.position;markStale('materials');await save();try{await writeDirection()}catch(e){}
 closeD();if(page==='me')go();toast('素材卡已保存。');
}
async function delMaterial(i){
 let m=(db.materials||[])[i];if(!m)return;
 if(!confirm('删除这条素材卡？删除后简历制作「插入素材」也不再出现它。'))return;
 db.materials.splice(i,1);delete db.position;markStale('materials');await save();try{await writeDirection()}catch(e){}
 if(page==='me')go();toast('已删除该素材卡。');
}
async function delCVVersion(k){
 let c=cv(k);if(!c)return;
 if(!confirm('删除简历版本《'+c.name+'》？只从版本库移除，原附件文件不会被删。'))return;
 let used=(db.board||[]).filter(j=>j.cv===k);
 if(used.length&&!confirm('有 '+used.length+' 个岗位正在使用这个版本，仍要删除吗？'))return;
 db.cvs=db.cvs.filter(x=>x.id!==k);
 for(let j of used){delete j.cv;delete j.platformCV;j.checked=false}
 if(db.base===k)db.base=db.cvs[0]?.id||'';
 for(let key of Object.keys(db.editBases||{}))if(db.editBases[key]===k)delete db.editBases[key];
 await save();if(page==='me')go();toast('已删除该简历版本。');
}
function portraitCard(){
 let g=db.goals||{},y=new Date().getFullYear()
 let grads=['','待定',...Array.from({length:7},(_,i)=>String(y-1+i))].map(x=>opt(x,x===y-1?y+'届（应届）':x?x+'届':'待定',String(g.grad||''))).join('')
 let edus=['','专科','本科','硕士','博士'].map(x=>opt(x,x||'未填',g.edu||'')).join('')
 return card('<h2>我的画像</h2><p class="mini">定位、筛岗排序与 AI 改稿读取的画像。保存后单独写回 <b>定位成果/我的画像.md</b>（同时更新方向卡与素材池），不覆盖简历与网申档案。</p>'+
  '<div class="two">'+field('学校','pfSchool',g.school||db.profile?.毕业院校||'')+field('专业（最高学历）','pfMajor',g.major||db.profile?.专业||'')+'</div>'+
  '<div class="two"><label>毕业届别<select id="pfGrad">'+grads+'</select></label><label>最高学历<select id="pfEdu">'+edus+'</select></label></div>'+
  '<div class="two">'+field('本科专业','pfUnder',g.under||'','如有其他学历')+field('硕士专业','pfMaster',g.master||'','博士可补充')+'</div>'+
  '<div class="two">'+field('能力画像','pfSkills',g.skills||'','如 财务分析 数据 表达')+field('可接受异地网申雇主','pfRemote',g.remote||'','可选')+'</div>'+
  area('定位补充','pfPref',db.pref||'',2)+
  '<div class="line gap">'+P('保存画像','savePortrait()')+B('查看定位成果文件','showGoalFiles()')+'</div>');
}
async function savePortrait(){
 if(demo())return toast('示例空间不保存个人资料。');
 let g=db.goals||(db.goals={});
 g.school=v('pfSchool').trim();g.major=v('pfMajor').trim();g.grad=v('pfGrad');g.edu=v('pfEdu');
 g.under=v('pfUnder').trim();g.master=v('pfMaster').trim();g.skills=v('pfSkills').trim();g.remote=v('pfRemote').trim();
 db.pref=v('pfPref');markStale('profile');delete db.position;dropRank();await save();
 if(!host.lab){try{await writeDirection();toast('我的画像已保存，并写入 定位成果/我的画像.md；下一步：可重新定位、重筛岗位或核对简历。')}catch(e){toast('画像已保存到本机，定位文件写入失败：'+e.message);go();return}}
 go();
}
function profile(){
 let g=db.goals||{},ms=db.materials||[],cur=intentWords().join(' '),refs=cvIntentRefs();
 let base=(typeof baseCV==='function'?baseCV():null)||(db.cvs||[])[0];
 let kindHtml='<select id="intentKind">'+INTENT_KINDS.map(([k,t])=>opt(k,t,g.kind||'')).join('')+'</select>';
 let routeHtml='<select id="intentRoute">'+INTENT_ROUTES.map(t=>opt(t,t,g.route||'求职就业')).join('')+'</select>';
 let ovCard=card('<h2>资料总览</h2><div class="profileGrid">'+[
  ['当前底稿',base?base.name:'未选择'],['简历版本',(db.cvs||[]).length+' 份'],['素材卡',ms.length+' 条'],['本机求职意向',intentWords().length?intentWords().join('、'):'未设置'],['定位成果','我的画像（可编辑） · 方向卡 · 素材池']
 ].map(([k,x])=>'<div class="fact"><small>'+E(k)+'</small><span>'+E(x)+'</span></div>').join('')+'</div><p class="mini">这些资料都保存在本机：本页可改求职意向、素材卡与简历版本，网申档案在右侧与「网申档案」页编辑。保存后，AI 对话、定位、筛岗与改稿都读取最新内容。</p>');
 let intentCard=card(
  '<h2>本机求职意向（AI 与筛岗用）</h2><p class="mini">这是本机资料里的意向，与招聘平台账号中设置的求职意向不同；供 AI 对话、定位与筛岗使用。保存后会写回「我的画像.md / 岗位方向卡.json」，之后的定位、筛岗与改稿都按这里读取。</p>'+
  '<div class="two">'+field('意向方向 / 目标岗位','intentDir',cur,'多个词用空格或顿号，如 新媒体运营 内容策划')+field('目标省份或城市','intentCity',g.city||'','留空全国，如 北京 苏州')+'</div>'+
  '<div class="two"><label>招聘类型'+kindHtml+'</label><label>求职路线'+routeHtml+'</label></div>'+
  '<div class="two">'+field('岗位类型偏好','intentKey',g.key||'','如 管培生 内容运营')+field('行业偏好','intentIndustry',g.industry||'','如 互联网 金融')+'</div>'+
  '<div class="line gap">'+P('保存本机求职意向','saveIntent()')+B('查看定位成果文件','showGoalFiles()')+'</div>'+
  (refs.length?'<div class="notice">简历正文里还写着旧的求职意向：'+E(refs.map(x=>'《'+x.name+'》「'+x.old+'」').join('、'))+'。AI 读简历时可能被旧内容带偏。<div class="line gap">'+B('把简历里的求职意向改为当前意向','syncIntentToCvs()')+'</div></div>':'<p class="mini">简历正文里的求职意向与当前设置一致，或正文没有写求职意向。</p>'));
 let matCard=card('<h2>素材卡　'+T(ms.length+' 条')+'</h2>'+
  (ms.length?'<div class="verGrid">'+ms.map((m,i)=>{let t=String(m.text||'');return '<article class="verItem"><p>'+E(t.length>90?t.slice(0,90)+'…':t)+'</p><p class="mini">'+t.length+' 字</p><div class="line">'+B('修改','editMaterial('+i+')','tiny')+B('删除','delMaterial('+i+')','tiny')+'</div></article>'}).join('')+'</div>':'<p class="mini">还没有素材卡。定位访谈确认的经历、或手写的经历会存在这里；每条都能修改、删除，简历制作「插入素材」读的就是这些。</p>')+
  '<div class="line gap">'+B('添加一段经历','manualMaterial()','tiny','plus')+'</div>');
 let cvCard=card('<h2>简历与版本　'+T((db.cvs||[]).length+' 份')+'</h2><div class="versions gap">'+((db.cvs||[]).map(x=>row('<b>'+E(x.name)+'</b>　'+T(x.job?'岗位专版':x.dir?'方向版':'通用版')+'<p>'+E(x.file?x.file.name:'本机文字稿')+' · '+x.text.length+' 字</p>',L('查看与导出',"seeCV('"+x.id+"')")+B('修改',"startEdit('','"+x.id+"')")+B('删除',"delCVVersion('"+x.id+"')"))).join('')||'<p>支持 PDF、DOCX、TXT、Markdown，也可以直接粘贴正文；JPG / PNG / WEBP 图片会在导入时走「图片版简历识别」；老版 .doc 请先另存为 .docx。</p>')+'</div>');
 let afCard=card('<h2>网申档案</h2><p>自动网申填表读取本机完整档案（求职材料/本机档案.json）；这里只列 8 个常用项，其余 167 个字段（必填 / 常用 / 选填）到「网申档案」页编辑。</p><div class="two">'+profileKeys.map((k,i)=>field(k,'i'+i,(db.profile||{})[k])).join('')+'</div><div class="line gap">'+P('保存资料','saveProfile()')+B('打开完整网申档案',"go('afprofile')")+(!demo()?L('从本机档案重读','syncMeArchive(true)'):'')+'</div><p class="mini">打开本页会自动读取本机档案并补入空栏；档案文件按默认位置与本机文件夹自动查找，不需要手动选择。</p>');
 return title('我的资料','资料卡：本机求职意向、素材卡、简历版本和网申档案都在这里查看、修改并保存；改完 AI 读取最新内容。',(demo()?'':L('定位成果',`call('dir','directions')`))+L('打开简历文件夹',`call('dir','cv')`)+B('粘贴或手写','newCV()')+P('导入简历','importDoc()','plus'))+'<div class="split"><div>'+ovCard+portraitCard()+intentCard+matCard+cvCard+'</div><div>'+afCard+'</div></div>';
}
async function saveProfile(){profileKeys.forEach((k,i)=>db.profile[k]=v('i'+i));dropRank();await save();
 if(!demo()){try{let prof=JSON.parse(await call('profileGet')||'{}'),m={姓名:'姓名',手机号:'手机号',邮箱:'电子邮箱',毕业院校:'毕业院校',专业:'专业',学历:'最高学历',毕业时间:'毕业时间',意向城市:'意向城市'},ch=0;
  for(let k of profileKeys){let ak=m[k],val=String(db.profile[k]||'').trim();if(String(prof[ak]??'').trim()!==val){prof[ak]=val;ch++}}
  if(ch){await call('profilePut',JSON.stringify(prof));afData=prof}}catch(e){toast('本机档案同步失败：'+e.message)}}
 writeDirection();toast('已保存。筛岗中单独调整过的条件会保留。')}
async function syncMeArchive(manual=false){
 if(demo()||host.lab)return;
 try{
  let prof={};try{prof=JSON.parse(await call('profileGet')||'{}')}catch(e){}
  let map={姓名:'姓名',手机号:'手机号',邮箱:'电子邮箱',毕业院校:'毕业院校',专业:'专业',学历:'最高学历',毕业时间:'毕业时间',意向城市:'意向城市'};
  let ch=0;
  for(let k of profileKeys){let ak=map[k],val=String(prof[ak]??'').trim();if(val&&!String(db.profile[k]||'').trim()){db.profile[k]=val;ch++}}
  if(ch){await save();if(page==='me')go()}else if(manual)toast('本机档案里的常用项已经和这里一致。')
  // 档案字段很少且有简历时，自动从简历识别补空并回写档案
  if((manual||!syncMeArchive.done)&&typeof afStats==='function'&&typeof afResumeSync==='function'&&afStats().n<=8){
   syncMeArchive.done=true;
   let c=(typeof baseCV==='function'?baseCV():null)||(db.cvs&&db.cvs[0]);
   if(c&&String(c.text||'').trim()){let before=afStats().n;afData=prof;await afResumeSync(c,false,true);if(page==='me'&&afStats().n>before)go()}
  }
 }catch(e){if(manual)toast('读取本机档案失败：'+e.message)}
}
async function importProfile(f){if(!f)return;if(f.size>1000000)throw Error('文件过大');let p=JSON.parse((await f.text()).replace(/^\ufeff/,''));profileKeys.forEach((k,i)=>{let s=p[k]||(k==='邮箱'?p.电子邮箱:k==='学历'?p.最高学历:'');if(typeof s==='string'&&!v('i'+i))$('#i'+i).value=s});toast('已补入可匹配的空栏，核对后点保存资料。')}
let fileTemp
function newCV(name='',text='',file=null,warn=''){if(demo())return modal('请在个人空间添加自己的资料','示例只用于练习，不要输入个人信息。',P('切到个人空间','changeMode()'))
fileTemp=file;modal('添加简历',(warn?'<div class="warn">'+E(warn)+'</div>':'')+field('版本名称','cn',name||'通用版')+area('简历正文 · 请核对提取结果','ct',text,12)+'<p>PDF 最多读取前 40 页；JPG / PNG / WEBP 图片会走「图片版简历识别」发给当前模型识别成文字。扫描件或图片版 PDF 暂不自动识别，可把页面另存为图片再导入；老版 .doc 请先另存为 .docx。原附件将单独保留。</p>',P('保存到简历库','commitCV()'))}
async function importDoc(file){
if(demo())return newCV();
if(!file){
 let list=[];try{list=await call('resumeScan')||[]}catch(e){}
 if(list.length===1){try{let t=await call('resumeTake',list[0].where+'|'+list[0].name);if(t)return importDoc(t)}catch(e){toast(e.message)}}
 else if(list.length>1)return resumePick(list);
}
let f=null;try{f=file||await call('resume')}catch(e){return toast(e.message)}if(!f)return;if(/\.(jpg|jpeg|png|webp)$/i.test(f.key))return extractAsk(f);let text='';try{
if(f.key.endsWith('docx'))text=await call('docx',f.key);else{let res=await localFile(f.key);
if(f.key.endsWith('pdf')){let pdf=await import('./pdf.mjs');pdf.GlobalWorkerOptions.workerSrc=new URL('pdf.worker.mjs',location.href).href;let doc=await pdf.getDocument({data:await res.arrayBuffer(),cMapUrl:new URL('cmaps/',location.href).href,cMapPacked:true,isEvalSupported:false}).promise;
for(let i=1;i<=Math.min(40,doc.numPages);i++){let page=await doc.getPage(i),items=(await page.getTextContent()).items;text+=items.map(t=>(t.str||'')+(t.hasEOL?'\n':'')).join('')+'\n'}await doc.destroy()}else text=await res.text()}}
catch{text=''}
let warn=text.trim()?'':(f.key.endsWith('pdf')?'这份 PDF 没有读到文字，可能是扫描件或图片版 PDF，暂不自动识别。可把页面另存为图片（JPG/PNG）后再导入，或把简历内容粘贴到下方正文框。':'这份文件没有读到文字，请把简历内容粘贴到下方正文框。')
newCV(f.name.replace(/\.\w+$/,''),text.trim(),f,warn);if(warn)toast(warn)}
async function cvImgParts(f){
 let res=await localFile(f.key),bmp=await createImageBitmap(await res.blob())
 try{
  let W=bmp.width,H=bmp.height,scale=Math.min(1,1100/W),seg=Math.max(1,Math.round(1500/scale)),n=Math.max(1,Math.ceil(H/seg))
  if(n>8){n=8;seg=Math.ceil(H/n);scale=Math.min(scale,1500/seg)}
  let out=[]
  for(let i=0;i<n;i++){
   let y=i*seg,hh=Math.min(seg,H-y),c=document.createElement('canvas');c.width=Math.max(1,Math.round(W*scale));c.height=Math.max(1,Math.round(hh*scale))
   c.getContext('2d').drawImage(bmp,0,y,W,hh,0,0,c.width,c.height);out.push(c.toDataURL('image/jpeg',0.85))
  }
  return out
 }finally{try{bmp.close()}catch{}}
}
let extractFile=null
const IMG_REFUSE=/看不到.{0,12}图|无法查看.{0,8}图|Unsupported Image|不支持图片|无法识别.{0,8}图|不能识别.{0,6}图|无法读取.{0,8}(?:这张|图片|图像)|没有收到.{0,8}图|无法看到.{0,8}图|can't see (?:the )?image|cannot see (?:the )?image|unable to (?:see|view) the image/i
async function extractAsk(f){
 let name=f.name.replace(/\.\w+$/,'')
 if(!agent||!host.agents[agent]){return newCV(name,'',f,'还没有选择智能体，无法识别图片。请先到「连接与设置」选择智能体（如 CodeBuddy）后重新导入，或把简历文字粘贴到下方正文框。')}
 if(agent!=='codebuddy')return newCV(name,'',f,'当前智能体暂未接入图片识别。请到「连接与设置」改用 CodeBuddy 后重新导入，或把简历文字粘贴到下方正文框。')
 let parts
 try{parts=await cvImgParts(f)}catch(e){return newCV(name,'',f,'这张图片读不出来（'+(e&&e.message||e)+'）。请换一张 JPG / PNG / WEBP 图片，或把简历文字粘贴到下方正文框。')}
 extractFile={f:f,parts:parts}
 let mb=(parts.reduce((a,b)=>a+b.length,0)/1024/1024).toFixed(1)
 modal('图片版简历识别 · 发送前确认','<p>要用 <b>'+E(modelLabel())+'</b> 识别这张图片版简历，会把它切成 '+parts.length+' 张图发给当前模型（共约 '+mb+' MB）。</p><div class="warn">图片里的姓名、电话等个人信息会随请求发送给模型厂商，请确认可以发送。识别结果只填在下方正文框，核对后由你自己点保存。</div>',P('开始识别','runExtract()','primary')+B('取消','closeD()'))
}
async function runExtract(){
 let e=extractFile;if(!e)return;extractFile=null
 let name=e.f.name.replace(/\.\w+$/,'')
 modal('正在识别图片版简历','<p>已把 '+e.parts.length+' 张图发给 '+E(modelLabel())+'，通常 10–60 秒。识别完成后会打开正文框让你核对。</p>')
 let out=''
 try{
  let r=await call('agent',JSON.stringify({token:'',body:'请提取这张简历图片里的全部文字。',mode:'extract',agent:agent,model:modelID(),extra:'no',skill:'',images:JSON.stringify(e.parts)}))
  out=(r&&typeof r==='object'?r.text:r)||''
 }catch(err){closeD();return newCV(name,'',e.f,'图片版简历识别没有成功：'+(err&&err.message||err)+'。可以把简历文字粘贴到下方正文框，或到「连接与设置」改用 CodeBuddy 后重试。')}
 closeD()
 out=String(out).replace(/^```[a-z]*\s*/i,'').replace(/```\s*$/,'').trim()
 let refused=!!out&&IMG_REFUSE.test(out)
 if(refused)out=''
 newCV(name,out,e.f,out?'':(refused?'当前模型回复看不到这张图片（可能不支持看图），识别内容没有写入正文。请到「连接与设置」改用 CodeBuddy 后重试，或把简历文字粘贴到下方正文框。':'图片版简历识别没有返回文字。请把简历文字粘贴到下方正文框，或换一张更清晰的图片。'))
}
let resumeFound=[];
function resumePick(list){
 resumeFound=list;
 modal('自动找到这些简历','<p>在「我的简历 / 桌面 / 下载」里找到 '+list.length+' 个简历文件，点一份开始导入；也可以从其他位置选择。</p>'+
  list.map((x,i)=>'<div class="afConfRow"><b>'+E(x.name)+'</b><br><small>'+E(x.dir)+' · '+E(x.time)+' · '+Math.max(1,Math.round(x.size/1024))+' KB</small><div class="line gap">'+P('导入这份',"resumeTake("+x.where+","+i+")")+'</div></div>').join('')+
  '<div class="line gap">'+B('浏览其他位置…','resumeBrowse()')+'</div>',B('取消','closeD()'))
}
async function resumeTake(where,i){
 let x=resumeFound[i];if(!x)return toast('这份文件已不在列表里，请重新点导入简历。');
 let t=null;try{t=await call('resumeTake',where+'|'+x.name)}catch(e){return toast(e.message)}
 if(t){closeD();importDoc(t)}
}
async function resumeBrowse(){closeD();let f=null;try{f=await call('resume')}catch(e){return toast(e.message)}if(f)importDoc(f)}
function commitCV(){if(!v('cn')||!v('ct'))return toast('请填写名称和正文。');let c={id:id(),name:v('cn'),text:v('ct'),file:fileTemp};if(db.cvs.some(x=>x.name===c.name))return toast('请更换版本名，以便区分。');db.cvs.unshift(c);db.base=c.id;if(page!=='edit'){db.editBases??={};db.editBases.general=c.id;db.target=''}if(page==='edit'){db.editBases??={};db.editBases[editScope()]=c.id}if(!['position','edit'].includes(page))db.target='';go();if(page==='edit'&&job(db.target))modal('导入完成',E(c.name)+' · 是否直接用于 '+E(jn(job(db.target)))+'？',B('只作修改底稿','closeD()')+P('直接选用',"setVersion('"+db.target+"','"+c.id+"')"));afResumeSync(c).catch(()=>{})}
function paper(t){return t.split('\n').map((l,i)=>`<div class="${/^(教育背景|项目经历|校园经历|实习经历|技能与证书|自我评价|工作经历)$/.test(l.trim())?'cvhead':!i&&l.length<=30?'cvtitle':''}">${E(l)||'<br>'}</div>`).join('')}
function exportCV(k){call('export',JSON.stringify([cv(k).name.replace(/[<>:"\/\\|?*]/g,'_')+'.txt',cv(k).text]))}
function needCV(){if(db.materials?.length)return empty('从已确认的经历起稿','已保存 '+db.materials.length+' 条经历。可先核对正文，再保存成新版本。',P('用素材起稿','draftFromMaterial()')+B('导入简历','importDoc()'));return empty('先选择一份简历','可以直接导入，也可以粘贴一段真实经历。',B('粘贴或手写','newCV()')+P('导入简历','importDoc()','plus'))}
function cvSel(k,change){return `<select class="full" onchange="${E(change)}">${db.cvs.map(c=>opt(c.id,c.name,k)).join('')}</select>`}
function agentTitle(){return `<div class="line"><div class="icon">${ico('ai')}</div><div><h2>求职助手</h2><p>${demo()?'示例回答 · 不消耗额度':E(brands[agent]||'未选择智能体')+' · '+E(host.pack||'通用模式')}</p></div></div>`}
function resetPos(){delete db.position;go()}
function scopeKey(){return (db.target||'general')+'_'+db.base}
function lineSelect(c){let ls=c.text.split('\n'),n=ls.findIndex(s=>s===sentence);if(n<0)n=ls.findIndex(s=>s.length>14);return `<label>选择要改的段落<select id=which>${ls.map((s,i)=>s.trim()?opt(i,s.slice(0,50),n):'').join('')}</select></label>`}
function rangeUI(){$('#pickline').hidden=v('range')!=='part'}
let request
function prepare(mode){
if(busy())return;let c=baseCV(),j=mode==='revise'?job(db.target):null,range=mode==='position'?'all':v('range'),n=range==='part'?+v('which'):-1,body=n>=0?c.text.split('\n')[n]:c.text,extra=mode==='position'?v('pref'):v('facts')
if(mode==='position'){db.pref=extra;let g=profileGoal();extra='求职条件　'+[g.route,g.grad,g.edu,g.major,g.under,g.master,g.city,g.key,g.industry,g.skills,({intern:'实习',campus:'校招'})[g.kind],(typeof intentWords==='function'?intentWords().join('、'):''),extra].filter(Boolean).join('、')}else body=continuation(c,n,body)
request={mode,range,n,cv:c.id,job:j?.id,rev:j?.rev,body,key:scopeKey(),jd:j?jn(j)+'\n'+j.jd:'',extra,intent:typeof intentLine==='function'?intentLine():''}
if(demo()){if(mode==='position')return finish('财务核算|财务|强 · 票据整理与财务管理课程经历。\\n成本会计|会计|中 · 接触过收入和成本数据，需补充实际成本核算案例。\\n数据运营|运营|弱 · 有用 Excel 汇总清单的经验，缺少运营指标分析。'.replaceAll('\\n','\n'))
return modal('确认一条真实经历',`<p>示例助手 · 固定问题，演示如何补充事实。</p><div class="focus gap"><h3>整理报销材料时，你亲自核对过金额吗？</h3><p>岗位涉及核对票据。确认过的动作才能写进简历。</p></div><div class="well gap">示例回答　我逐张核对过发票和登记表，差异交给负责人确认。</div>`,B('记不清，不补写','demoAnswer(false)')+P('使用示例回答','demoAnswer(true)'))}
if(!agent||!host.agents[agent])return pickAI()
let strip=s=>s.replace(/\b1\d{10}\b|\d{17}[\dXx]|[\w.-]+@[\w.-]+\.\w+/g,'[已隐藏]')
let mask=[];let txt=body.replace(/\b1\d{10}\b|\d{17}[\dXx]|[\w.-]+@[\w.-]+\.\w+/g,x=>'【隐私'+mask.push(x)+'】')
let name=db.profile.姓名
if(name&&name.length>=2&&txt.startsWith(name))txt='【隐私'+mask.push(name)+'】'+txt.slice(name.length)
request.restore=mask
modal('核对即将分享的内容',`<b>${E(modelLabel())}</b> ${T(host.pack||'通用指令')}<p>仅发送下方文字及任务指令${host.pack?'，包括已选适配包内的本次指令':''}。未附原件或档案。请删去可识别信息并核对遗漏，核对身份信息，保留的隐私标记将在本机还原。</p>${skillPreview()}${area('可编辑的正文','payload',txt,7)}${area('目标、要求及补充事实','context',strip((bot().guide||'')+'\n'+request.jd+'\n'+(mode==='revise'?revisionContext():'')+extra+(request.intent?'\n'+request.intent:'')),3)}<div class="warn">将启动你选择的本机程序。服务商可能记录内容并按已登录账户或工具配置计费，工作台无法保证使用哪类额度。</div>`,B('返回检查','closeD()')+P('确认并发送','sendAgent()'))}
function demoAnswer(ok){let t=request.body,s=t.includes(sentence)?t.replace(sentence,ok?newText:'协助整理学院活动发票和报销资料。'):t
if(s===t)s=t.replace('帮忙','协助')
if(request.range==='hint')s='建议在校园经历中说明亲自承担的动作。'+(ok?'可改为「'+newText+'」':'未确认核对步骤，先保留整理资料的事实。')
finish(s)}
async function sendAgent(){
if(running||live||!v('payload'))return
let body=(request.range==='hint'?'仅给建议和依据，不改写正文。\n':'')+'材料：\n'+v('payload')+'\n要求与背景：\n'+v('context')
body=withMethod(body);let t=startReply(request.extra||({part:'修改选中段落',all:'处理整份简历',hint:'诊断简历'})[request.range],request.mode);running=true;$('main').inert=true
try{let out=await call('agent',JSON.stringify({token:t.token,body,mode:request.range==='hint'?'diagnose':request.mode,agent,model:modelID(),extra:host.pack?'yes':'no',skill:typeof activeSkill==='function'?activeSkill():''}));if(t.cancel)throw Error('已停止。');out=out&&typeof out==='object'?out.text:out;running=false;endReply(t);$('main').inert=false;finish(out)}catch(e){running=false;endReply(t);$('main').inert=false;modal('未能完成本次请求',`<div class="warn">${E(e.message)}</div><p>没有覆盖原稿，不会自动重试或切换计费账户。</p>`,B('返回','closeD()'))}}
$('dialog').oncancel=e=>{if(running)e.preventDefault()}
function finish(out){
let q=request;if(q.restore){out=out.replace(/【隐私(\d+)】/g,(s,i)=>q.restore[i-1]||s);delete q.restore}if(q.mode==='position'){let list=out.split(/\n/).map(s=>s.split('|').map(t=>t.trim())).filter(l=>l.length===3&&l.every(Boolean));if(!list.length)return modal('返回的方向需要人工查看',`<div class="well">${E(out)}</div>`,B('暂不采用','closeD()'));db.position={cv:q.cv,list}}
else {db.reviews[q.key]={...q,out};logChange(q,out)}
go()}
function reviewUI(t,c,j){return `${agentTitle()}<div class="gap">${T(t.range==='hint'?'建议已返回':'修改稿待核对','green')}</div>${t.range==='hint'?`<div class="well gap">${E(t.out)}</div>`:`<div class="before gap"><small>改前</small><div class="preview" style="max-height:125px;overflow:auto">${E(t.body)}</div></div>${area('改后 · 可继续编辑','after',t.out,t.n<0?10:5)}<label><input type=checkbox id=confirm> 已核对经历、数字和完整性</label>${B(j?'采用为本岗专版':'另存通用新版','adopt()','primary big')}`}<div class="line mini">${L('保留原稿，结束本次','discard()')}${L('复制结果',`call('clip',db.reviews[scopeKey()].out).then(()=>toast('已复制'))`)}</div>`}
function discard(){delete db.reviews[scopeKey()];go()}
function adopt(){
let t=db.reviews[scopeKey()],j=job(t.job),c=cv(t.cv)
if(!$('#confirm').checked||!v('after'))return toast('请核对并勾选确认。')
if(!c||t.job&&(!j||j.rev!==t.rev||j.status>=3))return toast('岗位或选版已变化。请保留原稿，再按当前岗位发起。')
if(/\[已隐藏\]|【隐私\d+】/.test(v("after")))return toast("请先补回脱敏的内容。");let text=v('after');if(t.n>=0){let a=c.text.split('\n');a[t.n]=text;text=a.join('\n')}
let x={text,id:id(),name:versionName(j),parent:c.id,job:j?.id,layout:c.layout||0};delete db.reviews[scopeKey()];saveVersion(x,j)}
