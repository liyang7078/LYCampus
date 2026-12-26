/* 平台适配层 · P1/P2（2026-12-22）
 * 入口：platformTask(a) —— 宿主把整份脚本拼成表达式在页面里执行。
 * 结构：按域名选适配器；适配器只覆盖已在真站核对过的部分，其余回落通用启发式。
 * 状态：BOSS 适配器已上测试；其余四家选择器尚未逐一真站验证。
 */
function platformTask(a){
 const txt=x=>String(x||'').replace(/\s+/g,'').trim(),flat=x=>String(x||'').replace(/\s+/g,' ').trim(),doc=document.body
 if(!doc||document.readyState==='loading')return {wait:true}
 const host=new URL(a.url),family=u=>['zhipin.com','zhaopin.com','liepin.com','51job.com','yingjiesheng.com','waiqi.com','linkedin.com','indeed.com'].find(d=>u.hostname===d||u.hostname.endsWith('.'+d))
 // 0.4.35 无法访问/拦截页（HTTP 451、无法访问此页面、ERR_*）：先于域名一致判断，451 跳转后会换域名
 {
  const head=txt(String(document.title||'')+' '+String(doc.innerText||'').slice(0,1200))
  if(/HTTP\s*ERROR\s*451|451\s*Unavailable|当前无法使用此页面|无法访问此网站|嗯…\s*无法访问此页面|ERR_[A-Z_]{4,}/i.test(head)){
   if(family(host)==='linkedin.com')return {stop:'LinkedIn 在国内网络直连会返回 451（页面显示无法访问），需本机自备可用代理后再打开；工作台不读取也不修改系统代理。',hard:true}
   return {stop:'目标网站暂时无法访问（'+head.slice(0,40)+'），请检查网络后点刷新重试。',hard:true}
  }
 }
 if(!family(host)||family(host)!==family(location)||location.protocol!=='https:')return null
 const visible=e=>e&&e.isConnected&&e.getClientRects().length&&e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&!e.disabled&&e.getAttribute('aria-disabled')!=='true'
 const find=(r,s)=>[...r.querySelectorAll(s)].filter(visible)
 const content=txt(doc.innerText)
 const VERIFY_MSG='页面出现访问验证（滑块/人机验证）：请先在内嵌页面手动拖完滑块、回到职位列表，再点「开始自动投递」重试。'
 const plat=family(host).replace('.com','')
 const pick=(r,s)=>{let e=r.querySelector(s);return e?String(e.innerText||e.textContent||'').trim().split('\n')[0].trim():''}
 const buttons=re=>find(doc,'button,a,[role=button],input[type=button],.btn,.job-op .btn,.btn-apply,.apply,.chat-btn,.apply-btn,.btn-submit,.btn-chat,.btn-startchat,.send-btn,.btn-send').filter(e=>re.test(txt(e.innerText||e.value)))
 const unique=xs=>xs.filter(e=>!xs.some(x=>e!==x&&e.contains(x)))
 const dailyCapText=t=>{const s=flat(t);return s.length<=80&&/达到上限|超过上限|已达上限|今日投递已超过上限|明天再试/.test(s)}
 const toastTexts=()=>find(doc,'.toast,[class*="toast"],[class*="message"],[class*="Message"],.ant-message-notice,.ant-message-notice-content,.el-message,.el-message-box__content,.ant-message,.zpui-toast').map(e=>flat(e.innerText)).filter(x=>x&&x.length<=80)
 // ───────────── 智能体接管：页面快照 + 白名单动作（2026-12-22 0.4.11） ─────────────
 if(a.op==='snapshot'||a.op==='agentAct'){
  if(family(host)!==family(location))return null
  if(a.op==='snapshot'){
   for(const o of doc.querySelectorAll('[data-ly-ai]'))o.removeAttribute('data-ly-ai')
   const cand=[...doc.querySelectorAll('button,a,[role=button],input,textarea,[contenteditable=true],.btn')].filter(e=>e.isConnected&&e.getClientRects().length&&e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&!e.disabled&&e.getAttribute('aria-disabled')!=='true')
   const ctls=[]
   for(const e of cand){
    if(ctls.length>=60)break
    const tag=e.tagName,typ=String(e.getAttribute('type')||'').toLowerCase()
    if(tag==='INPUT'&&['hidden','file','password','checkbox','radio'].includes(typ))continue
    const kind=(tag==='TEXTAREA'||e.isContentEditable||tag==='INPUT'&&!['button','submit'].includes(typ))?'input':'button'
    let t=flat(e.innerText||e.value||e.getAttribute('aria-label')||e.getAttribute('placeholder')||'').slice(0,40)
    if(kind==='button'&&!t)continue
    if(kind==='input')t=(t||'输入框')+'（'+(txt(e.value||e.innerText)?'已有内容':'空白')+'）'
    const i=ctls.length;e.setAttribute('data-ly-ai',String(i))
    ctls.push({i,kind,text:t})
   }
   return {url:location.href,title:String(document.title||'').slice(0,80),text:flat(doc.innerText||'').slice(0,4500),controls:ctls}
  }
  const i=String(a.i==null?'':a.i).replace(/[^0-9]/g,'')
  const el=i===''?null:doc.querySelector('[data-ly-ai="'+i+'"]')
  if(!el||!el.isConnected||!el.getClientRects().length)return {ok:false,stop:'智能体选择的控件已不在页面上'}
  if(a.act==='click'){
   const clickable=/^(BUTTON|A)$/.test(el.tagName)||el.getAttribute('role')==='button'||el.tagName==='INPUT'&&['button','submit'].includes(String(el.type||'').toLowerCase())||el.matches('.btn,[class*="btn"],[class*="button"]')
   if(!clickable)return {ok:false,stop:'该控件不是可点击的按钮或链接'}
   el.click();return {ok:true,clicked:true,label:flat(el.innerText||el.value||'').slice(0,30)}
  }
  if(a.act==='type'){
   if(!(el.tagName==='TEXTAREA'||el.tagName==='INPUT'||el.isContentEditable))return {ok:false,stop:'该控件不是输入框'}
   const v=String(a.text||'');if(!v||v.length>500)return {ok:false,stop:'输入内容为空或超过500字'}
   if(el.tagName==='TEXTAREA')Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(el,v)
   else if(el.tagName==='INPUT')Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,v)
   else el.innerText=v
   el.dispatchEvent(new InputEvent('input',{bubbles:true,data:v,inputType:'insertText'}))
   return {ok:true,typed:true}
  }
  return {ok:false,stop:'不支持的智能体动作'}
 }
 // ───────────── 平台适配器 ─────────────
 const BOSS={
  block(){
   if(/今日沟通已达上限|今日沟通次数已达上限|已达沟通上限|沟通次数已用完|今日沟通次数已用完/.test(content))return 'BOSS 今日沟通已达上限，已停止'
   return ''
  },
  scan(){
   const cards=[...doc.querySelectorAll('li.job-card-wrapper,.job-card-wrapper,.job-list-box>li,.job-list-box li,.search-job-result li')]
   if(!cards.length)return null
   const list=[],seen=new Set()
   for(const c of cards){
    const link=c.querySelector('a[href*="/job_detail"],a[href*="job_detail"],a[href*="/job?"]')
    if(!link)continue
    let u;try{u=new URL(link.href,location.href)}catch{continue}
    if(u.protocol!=='https:'||u.port||family(u)!==family(host)||seen.has(u.href))continue
    const role=pick(c,'.job-name,.job-title,.job-title-info')||String(link.innerText||'').trim().split('\n')[0].trim()
    const company=pick(c,'.company-name,.company-title,.comp-name,.company-name-box')
    const city=pick(c,'.job-area,.job-area-wrapper,.job-address')
    const pay=pick(c,'.job-salary,.salary')
    const tags=[...c.querySelectorAll('.tag-list li,.job-info .tag-list li,.company-tag-list li')].map(e=>txt(e.innerText)).filter(Boolean).slice(0,8)
    if(!role||!company||company===role||role.length>80||company.length>80)continue
    seen.add(u.href)
    list.push({url:u.href,role,company,city,pay,jd:(('岗位标签：'+tags.join(' · ')+'\n'+String(c.innerText||'').trim())).slice(0,600)})
    if(list.length>=100)break
   }
   return list.length?{list}:null
  },
  already(){
   // 详情页显示「继续沟通」= 此前已打过招呼，不该再点
   if(find(doc,'a,button,[role=button],span,div').some(e=>txt(e.innerText)==='继续沟通'))return '该岗位此前已沟通过（页面显示「继续沟通」），不重复发送'
   return ''
  },
  chatOK(scope){return txt(scope.innerText).includes(txt(a.company))||txt(scope.innerText).includes(txt(a.role))||content.includes(txt(a.company))||content.includes(txt(a.role))}
 }
 // 前程无忧（we.51job.com）：列表 .joblist-item-job；投递成功看弹窗文案；网页端无在线沟通
 const JOB51={
  block(){
   if(find(doc,'.nc-container,#nc_1_wrapper,.geetest_panel,.geetest_holder,#aliyunCaptcha,.aliyun-captcha,iframe[src*="captcha"]').length)return '前程无忧触发访问验证，请先完成验证后再试'
   if(toastTexts().some(dailyCapText))return '前程无忧提示今日投递已达上限，已停止'
   return ''
  },
  scan(){
   const cards=[...doc.querySelectorAll('[sensorsname="JobShortExposure"]')]
   if(!cards.length)return null
   const list=[],seen=new Set()
   for(const c of cards){
    let sd={};try{sd=JSON.parse(c.getAttribute('sensorsdata')||'{}')}catch{}
    const id=String(sd.jobId||'').trim()
    if(!/^\d+$/.test(id))continue
    let u;try{u=new URL('https://jobs.51job.com/all/'+id+'.html')}catch{continue}
    if(u.protocol!=='https:'||family(u)!==family(host)||seen.has(u.href))continue
    const role=String(sd.jobTitle||'').trim()||pick(c,"[class*='jname'],.joblist-item-job-title,[class*='job-title']")
    const company=pick(c,".cname,[class*='cname'],[class*='company-name']")
    const pay=String(sd.jobSalary||'').trim()||pick(c,"[class*='salary'],.joblist-item-salary")
    const city=String(sd.jobArea||'').trim()||pick(c,"[class*='area'],.joblist-item-area,[class*='loc']")
    if(!role||!company||company===role||role.length>80||company.length>80)continue
    seen.add(u.href)
    list.push({url:u.href,role,company,city,pay,jd:String(c.innerText||'').trim().slice(0,600)})
    if(list.length>=100)break
   }
   return list.length?{list}:null
  },
  already(){
   const hit=find(doc,'.apply-btn-new,.jobapply-wrapper').some(e=>/^(已投递|已申请|已投递该职位|已申请该职位)$/.test(txt(e.innerText)))||buttons(/^(已投递|已申请|已投递该职位|已申请该职位)$/).length>0
   if(hit)return '该岗位此前已投递（页面显示「已投递」），不重复投递'
   return ''
  },
  buttons(greet){
   if(greet)return []
   const cand=find(doc,'.apply-btn-new,.but_sq').filter(e=>/^(投递简历|立即投递|投递|立即申请|申请职位|申请该职位)$/.test(txt(e.innerText))).concat(buttons(/^(投递简历|立即投递|投递|立即申请|申请职位|申请该职位)$/))
   // 取最内层可点元素（事件绑在 div.apply-btn-new 上，外层 wrapper 只做容器）
   return cand.filter(e=>!cand.some(x=>x!==e&&e.contains(x)))
  },
  ok(){return /投递成功|简历投递成功|申请成功/.test(content)||buttons(/^(已投递|已申请)$/).length>0}
 }
 // 猎聘：列表卡是 CSS module（jobCardPcContainer），字段按卡片文本解析；
 // 投递 = 开沟通窗 → 发简历 → 确认「确定向对方发送简历」→ 简历已发送
 const LIEPIN={
  block(){
   if(/猎聘安全码|账号行为异常|账号异常|访问验证|人机验证/.test(content))return '猎聘触发安全验证/风控，请先手动处理'
   if(toastTexts().some(dailyCapText))return '猎聘提示今日次数已达上限，已停止'
   return ''
  },
  scan(){
   const cards=[...doc.querySelectorAll("div[class*='job-card-pc-container']")]
   if(!cards.length)return null
   // 2026-12 新版：卡片无独立详情链接，jobId 在 data-tlg-ext；详情在当前搜索页以抽屉打开，URL 用 #lyjob=<jobId> 定位
   const base=location.href.split('#')[0]
   const list=[],seen=new Set()
   for(const c of cards){
    let id='';try{id=String(JSON.parse(decodeURIComponent(c.getAttribute('data-tlg-ext')||'')).jobId||'')}catch{}
    if(!/^\d+$/.test(id))continue
    let u;try{u=new URL(base+'#lyjob='+id)}catch{continue}
    if(u.protocol!=='https:'||family(u)!==family(host)||seen.has(u.href))continue
    const compEl=c.querySelector('[data-nick="job-detail-company-info"]')
    const company=(compEl?compEl.innerText:'').replace(/\s+/g,' ').trim()
    const titleEl=[...c.querySelectorAll('span[title]')].find(s=>s.getAttribute('title')&&s.getAttribute('title')!==company)
    const role=String(titleEl?titleEl.getAttribute('title'):'').trim()
    const city=compEl&&compEl.nextElementSibling?String(compEl.nextElementSibling.innerText||'').trim():''
    const s=flat(c.innerText),sm=s.match(/(\d+(?:\.\d+)?\s*[-~]\s*\d+(?:\.\d+)?\s*[kK万](?:\s*·\s*\d+\s*薪)?)/)
    const pay=sm?sm[1].replace(/\s+/g,''):''
    if(!role||!company||company===role||role.length>60||company.length>60)continue
    seen.add(u.href)
    list.push({url:u.href,role,city,company,pay,jd:String(c.innerText||'').trim().slice(0,600)})
    if(list.length>=100)break
   }
   return list.length?{list}:null
  },
  already(){
   if(buttons(/^(继续沟通|继续聊)$/).length)return '该岗位此前已沟通过（页面显示「继续沟通」），不重复发送'
   return ''
  },
  chatOK(scope){const t=txt(scope.innerText);return t.includes(txt(a.company))||t.includes(txt(a.role))||content.includes(txt(a.company))||content.includes(txt(a.role))},
  tick(){
   // 发送简历确认弹窗：文本含「确定向对方发送简历」→ 点「确定」
   const roots=find(doc,'[role=dialog],.ant-modal,.ant-im-modal,.ant-modal-body').filter(e=>/确定向对方发送简历/.test(txt(e.innerText)))
   for(const r of roots){
    const ok=find(r,'button,span').find(e=>txt(e.innerText)==='确定')
    if(ok&&ok.getAttribute('data-ly-clicked')!=='1'){ok.setAttribute('data-ly-clicked','1');ok.click();return ''}
   }
   return ''
  },
  ok(){
   if(/简历已发送|已发送简历|发送成功|投递成功/.test(content))return true
   // 新版：发简历成功后本人侧出现卡片消息，网页端显示为「不支持此消息查看」（仅猎聘 App 可看）
   return find(doc,'.im-ui-message-item-body.im-ui-message-item-send,.im-ui-message-item-send').some(e=>/不支持此消息查看/.test(txt(e.innerText)))
  }
 }
 // 智联招聘：列表 div.joblist-box__item；投递按钮 .collect-and-apply__btn / .job-detail-summary__apply；
 // 投递后可能有二次确认节点（附件/简历选择/第三方提示）；成功看 toast/分栏按钮/欢迎弹窗
const ZHILIAN={
 block(){
   if(location.hostname==='passport.zhaopin.com')return '请先在页面登录智联账号后再操作'
   if(/你是不是真人|真人验证|智能验证|访问验证|人机验证|请按住滑块|滑动验证|EdgeOne|Security Verification/.test(content))return '智联触发真人/安全验证，请先手动处理'
   if(find(doc,'.geetest_panel,.geetest_holder,.nc-container,#aliyunCaptcha,p.waf-nc-title').length)return '智联触发真人/安全验证，请先手动处理'
   if(toastTexts().some(dailyCapText))return '智联提示今日投递已达上限，已停止'
   return ''
  },
  scan(){
   const cards=[...doc.querySelectorAll('div.job-card')]
   if(!cards.length)return null
   const list=[],seen=new Set()
   for(const c of cards){
    let j=null;try{j=c.__vue__&&c.__vue__.$props&&c.__vue__.$props.job}catch{}
    let u=null
    if(j)try{u=new URL(j.positionURL||j.positionUrl||'')}catch{}
    if(!u||u.protocol!=='https:'||family(u)!==family(host)){const link=c.querySelector("a[href*='jobdetail']");if(link)try{u=new URL(link.href,location.href)}catch{}}
    if(!u||u.protocol!=='https:'||u.port||family(u)!==family(host)||seen.has(u.href))continue
    const role=String(j&&j.name||pick(c,'.job-card__title-main,.job-card__title')).trim()
    const company=String(j&&j.companyName||pick(c,'.job-card__company-name')).trim()
    const pay=String(j&&j.salary60||pick(c,'.job-card__salary')).trim()
    const city=String(j&&[j.workCity,j.cityDistrict].filter(Boolean).filter((x,i,a)=>a.indexOf(x)===i).join(' ')||pick(c,'.job-card__location')).trim()
    if(!role||!company||company===role||role.length>80||company.length>80)continue
    seen.add(u.href)
    list.push({url:u.href,role,company,city,pay,jd:String(c.innerText||'').trim().slice(0,600)})
    if(list.length>=100)break
   }
   return list.length?{list}:null
  },
  already(){
   const hit=find(doc,'button.collect-and-apply__btn,.position-card__deliver-btn,.job-detail-summary__apply').some(e=>/已投递|已申请|继续沟通/.test(txt(e.innerText)))
   if(hit)return '该岗位此前已投递（页面显示「已投递/已申请」），不重复投递'
   return ''
  },
  buttons(greet){
   if(greet)return []
   const byText=buttons(/^(立即投递|投递简历|立即申请|申请职位|投递|申请该职位|继续投递)$/)
   const bySel=find(doc,'div.job-detail-summary__apply,button.collect-and-apply__btn,.position-card__deliver-btn').filter(e=>/^(立即投递|投递简历|立即申请|申请职位|投递|继续投递)$/.test(txt(e.innerText)))
   return unique(byText.concat(bySel))
  },
  tick(){
   // 投递后的二次确认节点，每个节点只点一次
   const nodes=find(doc,'.a-attachment-select__action-btn__delivery,.a-job-apply-resume-selection-panel__deliver,.a-job-apply-block-panel__primary,.third-party-deliver-tip__btn')
   for(const e of nodes){
    if(!/^(投递简历|立即申请|确定投递|继续投递|同意并投递)$/.test(txt(e.innerText)))continue
    if(e.getAttribute('data-ly-clicked')==='1')continue
    e.setAttribute('data-ly-clicked','1');e.click()
   }
   const exp=find(doc,'div.deliver-dialog,.a-job-apply-workflow,[role="dialog"],.ant-modal').find(e=>/附件实验|选择附件/.test(flat(e.innerText)))
   if(exp)return 'stop:需网申|智联要求选择附件简历（页面出现「附件实验/选择附件」），请在平台内手动投递，或到网申队列补官网链接后自动填写'
   return ''
  },
  ok(){
   if(/投递成功|申请成功|投递完成|已完成投递|已投递成功/.test(content))return true
   if(find(doc,'.job-detail-summary__apply').some(e=>/已投递|已申请/.test(txt(e.innerText))))return true
   if(find(doc,'.deliver-greeting-modal').length)return true
   return false
  }
 }
 // 智联校园（xiaoyuan.zhaopin.com，2026-12-23 实测）：卡片 div.position-card 没有 a 链接，
 // jdno 在 data-sensors-exposure-option 的 JSON 里；详情页 https://xiaoyuan.zhaopin.com/job/<jdno>；
 // 详情标题 .job-banner__name、单位 .company-info__name、投递按钮 div.job-apply（横幅 + 吸底两份）
 const ZHILIAN_CAMPUS={
  block(){
   if(location.hostname==='passport.zhaopin.com'||/请使用微信.{0,8}扫一扫|微信扫码登录/.test(content))return '请先在页面登录智联账号后再投递'
   if(/你是不是真人|真人验证|智能验证|访问验证|人机验证|请按住滑块|滑动验证|EdgeOne|Security Verification/.test(content))return '智联触发真人/安全验证，请先手动处理'
   if(find(doc,'.geetest_panel,.geetest_holder,.nc-container,#aliyunCaptcha,p.waf-nc-title').length)return '智联触发真人/安全验证，请先手动处理'
   if(toastTexts().some(dailyCapText))return '智联提示今日投递已达上限，已停止'
   return ''
  },
  scan(){
   const cards=[...doc.querySelectorAll('.position-card')]
   if(!cards.length)return null
   const list=[],seen=new Set()
   for(const c of cards){
    let op={};try{op=JSON.parse(c.getAttribute('data-sensors-exposure-option')||'{}')}catch{}
    const jdno=String((op.properties&&op.properties.jdno)||'').trim()
    let u=null
    if(/^[A-Za-z0-9_-]{6,48}$/.test(jdno))try{u=new URL('https://xiaoyuan.zhaopin.com/job/'+jdno)}catch{}
    if(!u){const a=c.querySelector("a[href*='/job/'],a[href*='jobdetail']");if(a)try{u=new URL(a.href,location.href)}catch{}}
    if(!u||u.protocol!=='https:'||family(u)!==family(host)||seen.has(u.href))continue
    const role=pick(c,'.position-card__job-name')
    const company=pick(c,'.position-card__company__name')
    const pay=pick(c,'.position-card__salary')
    const city=(pick(c,'.position-card__city-name')||pick(c,'.position-card__company__work-city')).replace(/[「」『』]/g,'').trim()
    const tags=[...c.querySelectorAll('.position-card__tags__item')].map(e=>txt(e.innerText)).filter(Boolean).slice(0,8)
    if(!role||!company||company===role||role.length>80||company.length>80)continue
    seen.add(u.href)
    list.push({url:u.href,role,company,city,pay,jd:(('岗位标签：'+tags.join(' · ')+'\n'+String(c.innerText||'').trim())).slice(0,600)})
    if(list.length>=100)break
   }
   return list.length?{list}:null
  },
  match(){
   if(!a.role)return false
   const h=txt((doc.querySelector('.job-banner__name')||{}).innerText||'')
   return (h&&h.includes(txt(a.role)))||content.includes(txt(a.role))
  },
  already(){
   if(find(doc,'div.job-apply,button,a,[role=button]').some(e=>/^(已投递|已申请|已投递简历|已申请该职位)$/.test(txt(e.innerText))))return '该岗位此前已投递（页面显示「已投递/已申请」），不重复投递'
   return ''
  },
  buttons(greet){
   if(greet)return []
   const re=/^(立即投递|投递简历|立即申请|申请职位|申请该职位|投递)$/
   const all=unique(buttons(re).concat(find(doc,'div.job-apply').filter(e=>re.test(txt(e.innerText)))))
   if(!all.length)return []
   const main=all.find(e=>/job-banner__deliver__btn|position-card__deliver-btn/.test(String(e.className||'')))||all[0]
   return [main]
  },
  tick(){
   const roots=find(doc,'[role=dialog],.el-dialog,.ant-modal,.zppp-wrapper,.dialog,.modal,[class*=dialog],[class*=modal]').filter(e=>{const t=txt(e.innerText);return t&&t.length<=170})
   for(const r of roots){
    const t=txt(r.innerText)
    if(/选择简历|上传附件|上传简历|附件简历|完善简历|填写.{0,4}(问卷|信息|资料)/.test(t)&&!/投递成功/.test(t))return 'stop:需网申|智联校园要求选择/完善简历或补填信息，请在平台内手动投递，或到网申队列补官网链接后自动填写'
    if(/确认投递|确定投递|确认申请|是否投递|是否确认|确认要投|确定要投|是否申请/.test(t)){
     const btns=[...r.querySelectorAll('button,a,[role=button],.btn,[class*=btn]')].filter(visible)
     let target=btns.find(b=>/^(确定|确认|投递|申请|确认投递|确定投递|立即投递)$/.test(txt(b.innerText)))||btns.find(b=>/确定|确认|投递/.test(txt(b.innerText))&&!/取消|关闭|返回|再想想/.test(txt(b.innerText)))
     if(target&&target.getAttribute('data-ly-clicked')!=='1'){target.setAttribute('data-ly-clicked','1');target.click();return ''}
    }
   }
   return ''
  },
  ok(){
   if(/投递成功|申请成功|投递完成|已投递成功|已成功投递|投递简历成功/.test(content))return true
   if(find(doc,'div.job-apply').some(e=>/^(已投递|已申请|已投递简历)$/.test(txt(e.innerText))))return true
   if(toastTexts().some(s=>/投递成功|投递已完成|已投递|申请成功/.test(s)))return true
   return false
  }
 }
 // 应届生（q.yingjiesheng.com）：列表 div.search-list-item.job → a.search-list-href；详情 div.delivery-btn；
 // 点申请后弹 .el-dialog/.el-message-box 确认框，需点「确定」
 const YJS={
  block(){
   if(/人机验证|请完成验证|请按住滑块|按住滑块|滑动验证|安全验证|访问验证|请进行验证|拖动到最右边|拖动滑块完成/.test(content)||find(doc,'.nc-container,#nc_1_wrapper,.geetest_panel,.geetest_holder,#aliyunCaptcha,p.waf-nc-title').length)return '应届生'+VERIFY_MSG
   if(/请先登录|登录后(投递|继续|沟通)|完善简历|选择简历|填写问卷/.test(content)&&find(doc,'.login-text,.el-dialog,[role="dialog"]').length)return '应届生要求先登录/完善简历或填写问卷，请先手动处理'
   return ''
  },
  scan(){
   const list=[],seen=new Set()
   const cards=[...doc.querySelectorAll('div.search-list-item.job')]
   for(const c of cards){
    if(find(c,'div.hasdelivery').length)continue
    const link=c.querySelector('a.search-list-href')||c.closest('a.search-list-href')
    if(!link)continue
    let u;try{u=new URL(link.href,location.href)}catch{continue}
    if(u.protocol!=='https:'||u.port||family(u)!==family(host)||seen.has(u.href))continue
    const role=pick(c,'div.left-title-name,div.left-title .text-cut')
    const company=pick(c,'div.left-detail-company')
    const pay=pick(c,'div.right-salary')
    const tags=[...c.querySelectorAll('span.left-tag-item')].map(e=>txt(e.innerText)).filter(Boolean).slice(0,8)
    if(!role||!company||role.length>80||company.length>80)continue
    seen.add(u.href)
    list.push({url:u.href,role,company,city:'',pay,jd:(('岗位标签：'+tags.join(' · ')+'\n'+String(c.innerText||'').trim())).slice(0,600)})
    if(list.length>=100)break
   }
   // 应届生主站（www.yingjiesheng.com，2026-12-23 实测）：首页/频道的推荐位是 a.job-list-item，
   // 标题 .job-list-item-title-t、薪资 .job-list-item-title-m、单位 .coname、地点 .job-list-item-com-area；
   // 链接指向 q.yingjiesheng.com/jobdetail/<id>.html，同域，详情流程沿用本适配器。
   if(!list.length){
    const alt=[...doc.querySelectorAll("a.job-list-item[href*='/jobdetail/']")]
    for(const aEl of alt){
     let u;try{u=new URL(aEl.href,location.href)}catch{continue}
     if(u.protocol!=='https:'||u.port||family(u)!==family(host))continue
     const key=u.origin+u.pathname
     if(seen.has(key))continue
     const role=pick(aEl,'.job-list-item-title-t,.job-list-item-title .text-cut')
     const pay=pick(aEl,'.job-list-item-title-m')
     const company=pick(aEl,'.job-list-item-com .coname,.job-list-item-com .left')
     const city=pick(aEl,'.job-list-item-com-area')
     if(!role||!company||role.length>80||company.length>80)continue
     seen.add(key)
     list.push({url:u.href,role,city,company,pay,jd:(('岗位标签：'+city+'\n'+String(aEl.innerText||'').trim())).slice(0,600)})
     if(list.length>=100)break
    }
   }
   return list.length?{list}:null
  },
  already(){
   const hit=find(doc,'div.delivery-btn,div.hasdelivery').some(e=>/^(已申请|已投递)/.test(txt(e.innerText)))
   if(hit)return '该岗位此前已申请（页面显示「已申请」），不重复投递'
   return ''
  },
  buttons(greet){
   if(greet)return buttons(/^(立即沟通|聊一聊|和TA聊聊|打招呼)$/)
   const byText=buttons(/^(立即申请|申请职位|投递简历)$/)
   const bySel=find(doc,'div.delivery-btn,div.notdelivery').filter(e=>/立即申请|^申请$/.test(txt(e.innerText)))
   return unique(byText.concat(bySel))
  },
  tick(){
   // 确认框：文案命中确认类，点「确定/确认/投递」主按钮（不点 取消/关闭/去完善）
   const roots=find(doc,'.el-dialog.confirm-class,.el-message-box,.el-dialog,[role="dialog"]')
   for(const r of roots){
    const t=txt(r.innerText)
    if(!t||t.length>140)continue
    if(/教育经历/.test(t)&&/完善|申请/.test(t))return 'stop:需网申|应届生要求先完善教育经历，请在平台内完善后再投递，或到网申队列补官网链接后自动填写'
    if(t.includes('立即投递')&&t.includes('继续完善简历'))return 'stop:需网申|应届生弹出「立即投递/继续完善简历」选择框，请在平台内确认后核对结果，或到网申队列补官网链接后自动填写'
    if(/完善简历|选择简历|填写问卷|安全验证|人机验证|请先登录/.test(t))return 'stop:需网申|应届生弹出「完善简历/选择简历/填写问卷」提示，请在平台内手动处理，或到网申队列补官网链接后自动填写'
    if(/投递成功|申请成功|投递完成/.test(t))continue
    const isConfirm=/确认投递|确定投递|确认申请|是否确认|确定要投递|确认要申请/.test(t)||(/提示/.test(t)&&/确定|确认/.test(t)&&t.length<80)
    if(!isConfirm)continue
    const btns=[...r.querySelectorAll('button,.el-button,[role="button"]')].filter(visible)
    let target=null
    for(const b of btns){
     const bt=txt(b.innerText);if(!bt||/取消|关闭|再想想|去完善/.test(bt))continue
     if(/^(确定|确认|投递|申请|确认投递|确定投递)$/.test(bt)){target=b;break}
     if(!target&&/el-button--primary|primary/.test(String(b.className||'')))target=b
    }
    if(target&&target.getAttribute('data-ly-clicked')!=='1'){target.setAttribute('data-ly-clicked','1');target.click();return ''}
   }
   return ''
  },
  ok(){return /投递成功|申请成功|投递完成/.test(content)}
 }
// 神仙外企（www.waiqi.com，2026-12-26 实测）：列表 .list-item .list-cell（UniApp，无 a 链接）；
// 岗位名 .val、公司 .company-info>div:1、城市 .cityOver span、经验/学历 .list-span-center span、更新时间 .cell-bottom；
// 点卡片在同 URL 打开浮层 .position-detail（浮层内没有 a[href]，也没有 http 文本；「立即投递」点后是登录框或外链）；
// 站内列表接口 POST backservice.offerxiansheng.com/.../social-position/foreign/page-list（size≤50）返回 id/薪资/outsideUrl。
// 工作台只扫岗与记录，不点「立即投递」；投递按「需网申」停手，由本人用网申链接到雇主官网投。
const WAIQI={
 block(){
  const path=(()=>{try{return location.pathname.replace(/\/+$/,'')}catch(e){return ''}})()
  if(path==='/info')return '这是神仙外企的「会员信息表」页面，不是官网实时职位列表；请打开 https://www.waiqi.com/position 后再扫岗。'
  return ''
 },
 scan(){
  const cards=[...doc.querySelectorAll('.list-item .list-cell')]
  if(!cards.length)return null
  let api=[]
  try{
   const x=new XMLHttpRequest()
   x.open('POST','https://backservice.offerxiansheng.com/api/position-service/social-position/foreign/page-list',false)
   x.setRequestHeader('Content-Type','application/json')
   x.send(JSON.stringify({expectId:0,workExp:'',education:'',businessCategoryIdList:'',companyTypeList:[],sort:0,type:2,cityIds:'',posIds:'',status:1,page:1,size:50,needAd:1}))
   const j=JSON.parse(x.responseText)
   const recs=j&&j.data&&j.data.positionVO&&j.data.positionVO.records
   if(Array.isArray(recs))api=recs.filter(r=>r&&r.id)
  }catch(e){}
  const key=(co,ro)=>txt(co)+'|'+txt(ro)
  const idx={};for(const r of api){const k=key(r.companyName,r.name);if(!idx[k])idx[k]=r}
  const base='https://www.waiqi.com/position',list=[],seen=new Set()
  for(const c of cards){
   const role=flat((c.querySelector('.val')||{}).innerText||'')
   const coBox=c.querySelector('.company-info')
   const company=flat(coBox&&coBox.firstElementChild?coBox.firstElementChild.innerText:(coBox?coBox.innerText:''))
   const city=flat((c.querySelector('.cityOver span')||{}).innerText||'')
   const tags=[...c.querySelectorAll('.list-span-center span')].map(e=>flat(e.innerText)).filter(Boolean).slice(0,4)
   const upd=flat((c.querySelector('.cell-bottom')||{}).innerText||'').split('\n')[0].replace(/更新时间[:：]?/,'').trim()
   if(!role||!company||company===role||role.length>80||company.length>80)continue
   const r=idx[key(company,role)]||null
   const u=base+'#lywq='+encodeURIComponent(company+'|'+role)
   if(seen.has(u))continue
   seen.add(u)
   const pay=r&&(r.salaryMin||r.salaryMax)?((r.salaryMin||'?')+'-'+(r.salaryMax||'?')+'K'):''
   const item={url:u,role,company,city,pay,jd:(('公司：'+company+'\n地点：'+city+(tags.length?'\n'+tags.join(' · '):'')+(upd?'\n更新时间：'+upd:'')+(r&&r.informationSource?'\n信息来源：'+r.informationSource:'')+'\n'+flat(c.innerText||'')).slice(0,600))}
   if(r&&r.outsideUrl)item.applyUrl=String(r.outsideUrl)
   list.push(item)
   if(list.length>=100)break
  }
  return list.length?{list}:null
 },
 already(){return ''},
 buttons(){return []},
 ok(){return false}
}
const ADAPTERS={zhipin:BOSS,'51job':JOB51,liepin:LIEPIN,zhaopin:/^xiaoyuan\./i.test(location.hostname)?ZHILIAN_CAMPUS:ZHILIAN,yingjiesheng:YJS,waiqi:WAIQI}
const ADAPTER=ADAPTERS[plat]||null
 // ───────────── 猎聘新版：搜索页抽屉详情（URL 用 #lyjob=<jobId> 定位） ─────────────
 const lyId=(()=>{try{const m=String(new URL(a.url).hash||'').match(/lyjob=(\d+)/);return plat==='liepin'&&m?m[1]:''}catch{return ''}})()
 const lyCard=()=>lyId?[...doc.querySelectorAll("div[class*='job-card-pc-container']")].find(c=>{try{return String(JSON.parse(decodeURIComponent(c.getAttribute('data-tlg-ext')||'')).jobId||'')===lyId}catch{return false}}):null
 const lyDrawer=()=>lyId?doc.querySelector('.search-job-detail-card[data-job-id="'+lyId+'"]'):null
 if(lyId&&!lyDrawer()&&(a.op==='inspect'||a.op==='act')&&!doc.querySelector('.im-ui-basic-chat-modal')){
  const card=lyCard()
  if(!card)return {wait:true}
  const now=Date.now()
  if(now-(+(card.getAttribute('data-ly-open')||0))>3000){
   card.setAttribute('data-ly-open',String(now))
   const t=card.querySelector('span[title]')||card
   t.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,view:window}))
  }
  return {wait:true}
 }
 // ───────────── 按网申档案填平台在线简历（只补空白，不覆盖，不保存/提交） ─────────────
 if(a.op==='fillProfile'){
  const norm=x=>String(x||'').replace(/[\s*＊:：()（）\[\]【】]/g,'').toLowerCase()
  const labelOf=e=>{
   let s=[e.getAttribute('aria-label'),e.getAttribute('placeholder'),e.getAttribute('name'),e.id]
   if(e.id){try{let l=doc.querySelector('label[for="'+CSS.escape(e.id)+'"]');if(l)s.push(l.innerText)}catch{}}
   let l=e.closest('label');if(l)s.push(l.innerText)
   try{let box=e.closest('.form-item,.form-group,.field,.input-wrap,.el-form-item,li,p,div');if(box&&String(box.innerText||'').length<90)s.push(box.innerText)}catch{}
   return norm(s.filter(Boolean).join(' '))
  }
  const isBlank=e=>{
   if(e.tagName==='SELECT'){let o=e.options[e.selectedIndex];return !e.value||(o&&/^(请选择|--|—|select)/i.test(o.text||''))}
   return !String(e.value||'').trim()
  }
  const ctls=[...doc.querySelectorAll('input,textarea,select')].filter(e=>{
   if(!e.isConnected||!e.getClientRects().length||e.disabled||e.readOnly)return false
   if(e.tagName==='INPUT'&&['hidden','file','submit','button','checkbox','radio','image','password'].includes(String(e.type||'').toLowerCase()))return false
   return true
  })
  const setVal=(e,v)=>{
   if(e.tagName==='SELECT'){
    let opts=[...e.options],hit=opts.find(o=>norm(o.text)===norm(v))||opts.find(o=>norm(o.text).includes(norm(v))||norm(v).includes(norm(o.text)))
    if(!hit||!norm(hit.text))return false
    e.value=hit.value;e.dispatchEvent(new Event('change',{bubbles:true}));return true
   }
   let proto=e.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype
   let d=Object.getOwnPropertyDescriptor(proto,'value');if(d&&d.set)d.set.call(e,v);else e.value=v
   e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));return true
  }
  let filled=0,skipped=0,empty=0,filledFields=[]
  const fields=(Array.isArray(a.fields)?a.fields:[]).slice().sort((x,y)=>String(y.labels?.[0]||'').length-String(x.labels?.[0]||'').length)
  const used=new Set()
  for(const f of fields){
   let val=String(f.value||'').trim();if(!val)continue
   let labs=(f.labels||[f.k]).map(norm).filter(x=>x.length>=2)
   let hit=null
   for(let e of ctls){
    if(used.has(e))continue
    let lb=labelOf(e);if(!lb)continue
    if(!labs.some(x=>lb.includes(x)))continue
    if(!isBlank(e)){skipped++;used.add(e);hit=e;break}
    hit=e;break
   }
   if(!hit)continue
   if(!isBlank(hit))continue
   if(setVal(hit,val)){filled++;used.add(hit);filledFields.push(f.k||f.labels?.[0]||'')}
   else{skipped++;used.add(hit)}
  }
  for(const e of ctls)if(!used.has(e)&&isBlank(e))empty++
  return {filled,skipped,total:ctls.length,empty,filledFields}
 }
 // ───────────── 回复里的「索要简历」：识别与点同意（BOSS 为参考实现选择器；其余按通用文案） ─────────────
 if(a.op==='replies'||a.op==='replyAccept'){
  const cards=[...doc.querySelectorAll('.im-list li.message-item,li.message-item,[class*="chat-item"],[class*="message-item"],[class*="msg-item"]')].filter(e=>e.getClientRects().length)
  const btnOf=c=>{let b=[...c.querySelectorAll('.btn-agree,button,[role=button],a')].filter(visible).filter(e=>/^(同意|同意并发送|发送简历|发简历|同意发送)$/.test(txt(e.innerText)));return b.length===1?b[0]:null}
  if(a.op==='replies'){
   let reqs=[]
   cards.forEach((c,i)=>{
    let t=flat(c.innerText||'');if(!/简历/.test(t))return
    if(!/附件简历|发.{0,4}简历|简历.{0,4}(发|给|看)|索要|想要/.test(t))return
    let b=btnOf(c);if(!b)return
    c.setAttribute('data-ly-ridx',String(i))
    let ctx=''
    try{let hd=doc.querySelector('.chat-top,.chat-header,.im-ui-chat-header,.position-name,.conversation-title,.chat-title,[class*="chat-title"],[class*="conversation-title"],[class*="friend-name"],[class*="job-title"]');ctx=hd?flat(hd.innerText).slice(0,160):''}catch{}
    if(!ctx)ctx=flat(location.href).length<200?flat(document.title||''):''
    reqs.push({idx:i,text:t.slice(0,160),ctx})
   })
   return {requests:reqs}
  }
  let c=[...doc.querySelectorAll('[data-ly-ridx="'+String(a.idx||'')+'"]')][0]
  if(!c)return {ok:false,stop:'这条请求已变化，请刷新聊天页后重试'}
  let b=btnOf(c);if(!b)return {ok:false,stop:'未找到唯一的同意按钮'}
  if(b.getAttribute('data-ly-clicked')==='1')return {ok:false,stop:'已经点过同意，等待平台回执'}
  b.setAttribute('data-ly-clicked','1');b.click()
  return {ok:true,text:flat(c.innerText||'').slice(0,120)}
 }
 // ───────────── 通用会话阻断 ─────────────
 let blk=ADAPTER&&ADAPTER.block?ADAPTER.block():''
 if(!blk&&/完成安全验证|拖动滑块|请按住滑块|按住滑块|拖动到最右边|拖动滑块完成|点击进行验证|请进行验证|访问验证|请完成验证/.test(content))blk=VERIFY_MSG
 if(!blk&&find(doc,'.geetest_panel,.geetest_holder,.nc-container,#nc_1_wrapper,.waf-nc-title,#aliyunCaptcha,.aliyun-captcha').length)blk=VERIFY_MSG
 if(!blk&&/请先登录|验证码登录|扫码登录|登录后(投递|继续|沟通)/.test(content))blk='请先在页面完成登录或验证'
 if(blk)return {stop:blk,hard:true}
 // 0.4.30 风控频控提示：平台提示操作频繁/系统繁忙 → 立即停止本轮（不记待核对、不熔断），休息后再试
 const RISK_RE=/操作(过于|太)?频繁|请稍后再试|访问过于频繁|请求过于频繁|系统繁忙|人数过多|活动太火爆|账号(存在)?异常/
 const riskT=toastTexts().find(t=>RISK_RE.test(t))||find(doc,'[role=dialog],.ant-modal,.el-message-box,.ant-message,.el-message,.el-notification').map(e=>flat(e.innerText)).find(t=>t&&t.length<=120&&RISK_RE.test(t))||''
 if(riskT)return {stop:'平台提示「'+riskT.slice(0,30)+'」，已停止本轮，请休息 30 分钟后再试',cool:true,hard:true}
 // 前程无忧投递成功会跳到 applysuccess.php 独立结果页，结果回验直接认这个页面
 if(a.op==='result'&&plat==='51job'&&/applysuccess/i.test(location.pathname))return {ok:true}
 // ───────────── 列表扫描 ─────────────
 if(a.op==='scan'){
  if(ADAPTER&&ADAPTER.scan){let r=ADAPTER.scan();if(r)return r}
  let seen=new Set(),list=[]
  let links=find(doc,'a[href]').filter(e=>/\/job[_-]?detail[\/.?-]|jobs\.51job\.com\/[^/]+\/\d|jobs\.zhaopin\.com\/|\/job\/|\/jobinfo[\/.?-]|\/job-\d|\/jobclass\/|\/jobsearch\/job-detail|\/jobs\/view\/[^/?#]+|\/viewjob\?|[?&]jk=|\/m\/viewjob|\/position\/[0-9A-Za-z_-]{2,}/i.test(e.href))
  for(let link of links){
   let u=new URL(link.href)
   if(u.protocol!=='https:'||family(u)!==family(host)||u.username||u.password||u.port||seen.has(u.href))continue
   let box=link.closest('li,article,.job-card-wrapper,.job-card-box,.joblist-item,.joblist-box__item,.job-card,.job_item,.j_joblist,.job-item,.job-info-item,.job-card-pc-container,.job-card-body,.job-card-container,.position-card,.position-list__item,.job-list-item,.job_seen_beacon,.jobs-search-results__list-item,.scaffold-layout__list-item,[data-jk],[data-job-id]')||link.parentElement
   if(!box||box.innerText.length>1450)continue
   const field=s=>find(box,s)[0]?.innerText?.trim().split('\n')[0]||''
   let role=field('.job-name,.job-title,.job-title-box,.job-title-info,.jobinfo__top,.jname,.jobinfo__name,.jobinfo__name a,.jobinfo__top a,.jobinfo__top h3,.job-title-text,.joblist-item__name,.job-name-box,.position-card__job-name,.job-list-item-title-t,.job-list-item-title .text-cut,h3')||link.innerText.trim().split('\n')[0]
   let company=field('.company-name,.company-name-box,.company-title,.company-info__name,.cname,.comp-name,.company-name-text,.company-name-link,.company-name a,.company-logo-title,.companyname,.job-comp-name,.job-card-comp-name,.company,.companyinfo__name,.position-card__company__name,.coname,[class*=companyName],a[href*="/gongsi/"],a[href*="/company/"],.artdeco-entity-lockup__subtitle,.job-card-container__primary-description,[data-testid="company-name"],.companyName')
   let city=field('.job-area,.job-address,.job-area-wrapper,.area,.city,.jobinfo__other-info-item,.job-location,[class*=city],.job-card-container__metadata-item,[data-testid="text-location"],.companyLocation')
   let pay=field('.salary,.sal,.job-salary,.jobinfo__salary,.job-salary-text,[class*=salary]')
   if(!role||!company||company.length>80||role.length>80||company===role)continue
   seen.add(u.href);list.push({url:u.href,role,company,city,pay,jd:box.innerText.slice(0,600)});if(list.length>=100)break
  }
  return {list}
 }
 // 0.4.35 神仙外企：没有站内自动投递（点「立即投递」只会弹登录或跳雇主官网），统一按「需网申」停手，不点任何投递按钮
 if(plat==='waiqi'&&(a.op==='inspect'||a.op==='act'||a.op==='result'))return {stop:'需网申|神仙外企没有站内自动投递：工作台不点「立即投递」，请用岗位的「网申链接」打开雇主官网本人投递，或到网申队列用档案自动填写。',hard:true}
 // ───────────── 岗位详情页核对 ─────────────
 let greet=a.action==='hello'
 let chatFlow=greet||(plat==='liepin'&&a.action==='apply')
 const chatPhase=plat==='zhipin'&&greet&&a.phase&&a.phase.indexOf('chat')===0
 if(!chatPhase){const okMatch=ADAPTER&&ADAPTER.match?ADAPTER.match():(!!a.role&&content.includes(txt(a.role))&&(!!lyId||content.includes(txt(a.company))));if(!a.role||(!lyId&&!a.company)||!okMatch)return {wait:true}}
 let exact=location.origin===host.origin&&location.pathname===host.pathname&&location.search===host.search&&location.hash===host.hash
 // 应届生：列表链接 href 与详情页 location 对 {}|" 等字符的百分号编码不同，按解码后比较
 if(!exact&&plat==='yingjiesheng'){try{exact=host.origin===location.origin&&host.pathname===location.pathname&&decodeURIComponent(host.search)===decodeURIComponent(location.search)&&host.hash===location.hash}catch(e){}}
 // 猎聘抽屉：站点会改写 query 并清掉 hash，改用同源同路径 + 对应 jobId 抽屉已打开来认定
 if(!exact&&lyId&&location.origin===host.origin&&location.pathname===host.pathname&&lyDrawer())exact=true
 // 智联校园：链接可能被补上 refcode / jobSourceType 等查询参数，按同源同路径认定是同一岗位
 if(!exact&&/^xiaoyuan\./i.test(location.hostname)&&location.origin===host.origin&&location.pathname===host.pathname)exact=true
 // 方案 A 的 result 校验走会话页专用分支（下方），不走通用消息节点校验
 if(a.op==='result'&&!chatPhase){
  if(ADAPTER&&ADAPTER.tick){let tick=ADAPTER.tick();if(tick&&tick.indexOf('stop:')===0)return {ok:false,stop:tick.slice(5),hard:true}}
  let success=greet?content.includes(txt(a.message))&&!!find(doc,'[class*="message"],[class*="chat-record"],[class*="chat-msg"],[role=log]').find(e=>!e.isContentEditable&&!e.querySelector('textarea,[contenteditable=true]')&&txt(e.innerText).includes(txt(a.message))):(ADAPTER&&ADAPTER.ok?ADAPTER.ok():/投递成功|申请成功|简历已投递|职位申请成功/.test(content))
  return {ok:success&&!!(chatFlow||exact)}
 }
 // 方案 A：点「立即沟通」后平台已发默认招呼语，工作台转到会话页补发自定义招呼语
 if(plat==='zhipin'&&greet&&a.phase&&a.phase.indexOf('chat')===0){
  const session=find(doc,'.friend-content')
  const pickFriend=()=>unique(session.filter(e=>txt(a.company)&&txt(e.innerText).indexOf(txt(a.company))>=0))
  const chatWrite=()=>{
   const el=find(doc,'#chat-input,.chat-input,[contenteditable=true]').filter(e=>!e.readOnly)
   const send=unique(buttons(/^发送$/))
   if(el.length!==1||send.length!==1)return {stop:'会话页输入框或发送按钮不唯一，请核对',hard:true}
   const box=el[0],scope=box.closest('.chat-conversation,.chat-wrap')||doc
   if(!txt(scope.innerText).includes(txt(a.company))&&!txt(scope.innerText).includes(txt(a.role)))return {stop:'会话对象与岗位不一致，请核对',hard:true}
   if(a.op==='inspect'){try{box.focus()}catch(e){};return {ready:'chatWrite'}}
   if(a.phase!=='chatWrite')return {stop:'会话页状态已变化'}
   if(txt(box.value||box.innerText)!==txt(a.message))return {stop:'招呼语未填入输入框，请核对',hard:true}
   send[0].click();return {clicked:true}
  }
  if(a.phase==='chatPick'){
   const f=pickFriend()
   if(!f.length)return {wait:true}
   if(f.length>1)return {stop:'会话列表有多条匹配的公司，请核对',hard:true}
   if(a.op==='inspect')return {ready:'chatPick'}
   if(f[0].classList.contains('selected'))return {clicked:true}
   // BOSS 会话列表是 Vue 虚拟列表，DOM click 不触发切换；直调组件 handleClickItem
   let vm=f[0].closest('.friend-content-warp')&&f[0].closest('.friend-content-warp').__vue__
   let list=vm;for(let i=0;i<4&&list;i++){if(list.$options&&list.$options.name==='boss-list'&&typeof list.handleClickItem==='function')break;list=list.$parent}
   if(list&&typeof list.handleClickItem==='function'){try{list.handleClickItem(vm.source||vm.$props.source||vm.event||vm.$props.event||{});return {clicked:true}}catch(e){}}
   f[0].click();return {clicked:true}
  }
  if(a.phase==='chatWrite'||a.phase==='chatWriteInspect')return chatWrite()
  if(a.phase==='chatSent'){
   const msgs=find(doc,'li.message-item').filter(e=>txt(e.innerText).indexOf(txt(a.message))>=0)
   if(a.op==='result')return {ok:msgs.length>0&&!!(find(doc,'li.message-item.item-myself').some(e=>txt(e.innerText).indexOf(txt(a.message))>=0))}
   return {wait:true}
  }
  return {wait:true}
 }
 const isImgPhase=!!(a.phase&&String(a.phase).indexOf('img')===0)
 if(!exact&&!(chatFlow&&(a.phase==='write'||a.phase==='chatPick'||a.phase==='chatWrite'||a.phase==='chatWriteInspect'||a.phase==='chatSent'||isImgPhase)))return {retry:true,stop:'岗位页面发生跳转，请核对'}
 if(!isImgPhase&&!greet&&!chatFlow&&/投递成功|申请成功|简历已投递|职位申请成功/.test(content))return {stop:'页面提示已处理，请核对',hard:true}
 if(!isImgPhase&&/确认投递|选择简历后投递|选择投递简历|确认申请|立即支付|确认购买/.test(content))return {stop:'需网申|需要本人确认简历或操作，或到网申队列补官网链接后自动填写',hard:true}
 // 前程无忧网页端没有在线沟通入口
 if(plat==='51job'&&greet)return {stop:'前程无忧网页端没有在线沟通入口（「去聊聊」只在 App/微信），请把动作改为「投递在线简历」',hard:true}
 let already=ADAPTER&&ADAPTER.already?ADAPTER.already():''
 // 猎聘：点「聊一聊」平台会自动发默认招呼语并把按钮变成「继续沟通」，中段阶段不能被判为重复
 if(!isImgPhase&&already&&(a.op==='inspect'||a.op==='act')&&!(plat==='liepin'&&(a.phase==='write'||a.phase==='sendResume')))return {stop:already,hard:true,skip:true}
 // ───────────── 猎聘：投递 = 开沟通窗 → 发简历 ─────────────
 if(plat==='liepin'&&!greet&&a.action==='apply'){
  const stage2=a.phase==='write'||a.phase==='sendResume'
  if(!stage2){
   const scope=lyId?(lyDrawer()||doc):doc
   const lyBtns=lyId?[...scope.querySelectorAll('button,a,[role=button]')].filter(visible).filter(e=>/^(立即沟通|聊一聊|和TA聊聊|立即开聊)$/.test(txt(e.innerText))):null
   const open=lyId?unique(lyBtns):unique(buttons(/^(立即沟通|聊一聊|和TA聊聊|立即开聊)$/))
   if(a.op==='inspect')return open.length===1?{ready:'openChat'}:{stop:open.length?'多个沟通入口，请核对':'未找到唯一的立即沟通按钮'}
   if(a.op==='act'){if(a.phase!=='openChat'||open.length!==1)return {stop:'招聘页面已变化'};open[0].click();return {clicked:true}}
  }else{
   const resume=unique(find(doc,'span.im-ui-action-button.action-resume,[class*="action-resume"],.im-ui-action-button').filter(e=>/发简历/.test(txt(e.innerText))))
   if(a.op==='inspect')return resume.length===1?{ready:'sendResume'}:{wait:true}
   if(a.op==='act'){if(a.phase!=='sendResume'||resume.length!==1)return {stop:resume.length?'多个发简历入口，请核对':'未找到唯一的发简历按钮'};resume[0].click();return {clicked:true}}
  }
  return {wait:true}
 }
 // ───────────── 图片简历：先发图再发招呼语（0.4.30，能发图的平台才发，找不到入口回落纯文字） ─────────────
 if(greet&&isImgPhase){
  const imgScope=()=>{
   const fs=find(doc,'textarea,[contenteditable=true]').filter(e=>!e.readOnly&&/chat|message|沟通|输入消息|打招呼|回复|消息|招呼语/i.test([e.id,e.className,e.placeholder,e.getAttribute('aria-label'),e.parentElement?.className].join(' ')))
   if(fs.length!==1)return null
   const el=fs[0],scope=el.closest('[role=dialog],.im-ui-basic-chat-modal,.im-ui-chat-modal,.ant-modal,.chat-container,.chat-box,.chat-window,.chat-panel,.chat-content,.chat-wrap,.message-dialog,.chat-dialog,.chat-con,.chat-area,.chat-input-container,.chat-page,main')||el.parentElement
   return {el,scope}
  }
  const imgEntry=sc=>{
   const all=find(sc||doc,'[aria-label*="图片"],[title*="图片"],[class*="pic"],[class*="image"],button,a,[role=button],span,i')
   const good=all.filter(e=>{
    const cls=String(e.className&&e.className.baseVal!==undefined?e.className.baseVal:e.className||'')
    const aria=String(e.getAttribute('aria-label')||'')+' '+String(e.getAttribute('title')||'')
    const t=txt(e.innerText||'')
    if(/^(图片|发送图片|图片消息|照片|发图片)$/.test(t))return true
    if(/图片|发送图片/.test(aria)&&!/上传|课程|头像|表情/.test(aria))return true
    if(/(icon|btn|send|tool|oper)[-_]?(pic|image)|(pic|image)[-_]?(icon|btn)/i.test(cls)&&e.getClientRects().length&&e.children.length<=1)return true
    return false
   })
   return good.length?good[0]:null
  }
  const imgFileInput=()=>{
   const ins=[...doc.querySelectorAll('input[type=file]')].filter(e=>e.isConnected&&!e.disabled)
   return ins.find(e=>/image|img|png|jpg|jpeg/i.test(String(e.accept||'')))||(ins.length===1?ins[0]:null)
  }
  const imgPreview=sc=>find(sc||doc,'img[src^="blob:"],img[src^="data:"],[class*="preview"] img,[class*="upload"] img').filter(e=>e.getClientRects().length&&e.getBoundingClientRect().width>=24)[0]||null
  const imgMsgShown=()=>[...doc.querySelectorAll('img')].some(e=>e.getClientRects().length&&e.getBoundingClientRect().width>=60&&/blob:|data:image/.test(String(e.src||''))&&/chat|message|msg|pic|item|bubble|content/i.test(String((e.closest('[class]')||{}).className||'')+' '+String((e.parentElement||{}).className||'')))
  const cur=imgScope()
  if(!cur)return {wait:true}
  const sendBtn=unique(buttons(/^发送$/)).filter(e=>cur.scope.contains(e))
  const okScope=ADAPTER&&ADAPTER.chatOK?ADAPTER.chatOK(cur.scope):(txt(cur.scope.innerText).includes(txt(a.company))&&txt(cur.scope.innerText).includes(txt(a.role)))
  if(!okScope)return {stop:'无法确认唯一沟通对象，请核对'}
  if(a.phase==='imgPick'){
   if(a.op==='inspect')return (imgEntry(cur.scope)||imgFileInput())?{ready:'imgPick'}:{ready:'write'}
   if(a.op==='act'){
    const inp=imgFileInput()
    if(inp){inp.setAttribute('data-ly-img','1');return {clicked:true}}
    const ib=imgEntry(cur.scope)||imgEntry(doc)
    if(!ib)return {stop:'未找到图片入口',imgSkip:true}
    try{ib.scrollIntoView({block:'center'})}catch(e){}
    ib.click();return {clicked:true}
   }
   return {wait:true}
  }
  if(a.phase==='imgUpload'){
   if(a.op==='inspect'){
    const inp=imgFileInput()
    if(!inp)return {wait:true}
    inp.setAttribute('data-ly-img','1')
    return {ready:'imgUpload'}
   }
   return {wait:true}
  }
  if(a.phase==='imgSend'){
   if(a.op==='inspect'){
    const pv=imgPreview(cur.scope)||imgPreview(doc)
    if(!pv&&!sendBtn.length)return {wait:true}
    return {ready:'imgSend'}
   }
   if(a.op==='act'){
    const dlg=find(doc,'[role=dialog],.ant-modal,.el-dialog,[class*="modal"],[class*="dialog"]').filter(e=>e.querySelector('img')&&/发送|确定/.test(txt(e.innerText)))
    let target=null
    if(dlg.length===1)target=find(dlg[0],'button,[role=button],.btn').filter(e=>/^(发送|发送图片|确定)$/.test(txt(e.innerText)))[0]||null
    if(!target&&sendBtn.length===1)target=sendBtn[0]
    if(!target)return {stop:'未找到图片发送按钮',imgSkip:true}
    try{target.scrollIntoView({block:'center'})}catch(e){}
    target.click();return {clicked:true}
   }
   return {wait:true}
  }
  if(a.phase==='imgVerify'){
   if(imgMsgShown())return {ready:'imgVerified'}
   return {wait:true}
  }
  return {wait:true}
 }
 // ───────────── 打招呼：找输入框 + 发送 ─────────────
 if(greet){
  let fields=find(doc,'textarea,[contenteditable=true]').filter(e=>!e.readOnly&&/chat|message|沟通|输入消息|打招呼|回复|消息|招呼语/i.test([e.id,e.className,e.placeholder,e.getAttribute('aria-label'),e.parentElement?.className].join(' ')))
  if(fields.length===1){
   let el=fields[0],send=unique(buttons(/^发送$/))
   let scope=el.closest('[role=dialog],.im-ui-basic-chat-modal,.im-ui-chat-modal,.ant-modal,.chat-container,.chat-box,.chat-window,.chat-panel,.chat-content,.chat-wrap,.message-dialog,.chat-dialog,.chat-con,.chat-area,.chat-input-container,.chat-page,main')||el.parentElement
   let okScope=ADAPTER&&ADAPTER.chatOK?ADAPTER.chatOK(scope):(txt(scope.innerText).includes(txt(a.company))&&txt(scope.innerText).includes(txt(a.role)))
   if(!okScope||send.length!==1||!scope.contains(send[0]))return {stop:'无法确认唯一沟通对象，请核对'}
   if(!a.message.trim()||txt(el.value||el.innerText))return {stop:'已有草稿或招呼语为空'}
   if(a.op==='inspect')return {ready:'write'}
   if(a.op!=='act'||a.phase!=='write')return {stop:'页面已变化'}
   if(el.tagName==='TEXTAREA')Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(el,a.message)
   else el.innerText=a.message
   el.dispatchEvent(new InputEvent('input',{bubbles:true,data:a.message,inputType:'insertText'}))
   if(!visible(send[0])||!visible(el)||txt(el.value||el.innerText)!==txt(a.message)||!scope.contains(send[0]))return {stop:'已准备文案，请核对发送按钮'}
   try{send[0].scrollIntoView({block:'center'})}catch(e){}
   send[0].click();return {clicked:true}
  }
  if(a.phase==='write')return {wait:true}
 }
 // ───────────── 投递：详情页点击投递/沟通入口 ─────────────
 if(find(doc,'article,li').filter(e=>e.querySelector('a[href*="job_detail"],a[href*="jobs.51job.com"],a[href*="jobs.zhaopin.com"],a[href*="/job/"]')).length>1&&!find(doc,'h1').some(e=>txt(e.innerText).includes(txt(a.role))))return {stop:'请使用单独的岗位详情链接'}
 if(!exact||!(find(doc,'h1,h2,.job-title,.job-name,.jname,.job-name-box,.job-detail-title,.job-title-box').some(e=>txt(e.innerText).includes(txt(a.role)))||plat==='liepin'||plat==='zhaopin'||plat==='yingjiesheng'))return {wait:true}
 let action=unique((ADAPTER&&ADAPTER.buttons?ADAPTER.buttons(greet):buttons(greet?/^(立即沟通|聊一聊|立即聊天|和TA聊聊|立即联系|打招呼|立即聊聊|发起沟通)$/:/^(立即投递|投递简历|申请职位|立即申请|一键投递|申请该职位|职位申请|我要投递)$/))||[])
 if(action.length!==1)return {stop:action.length?'多个操作入口，请核对':'未找到唯一的'+(greet?'沟通':'投递')+'按钮'}
 let phase=greet?'openChat':'apply'
 if(a.op==='inspect')return {ready:phase}
 if(a.op!=='act'||a.phase!==phase)return {stop:'招聘页面已变化'}
 try{action[0].scrollIntoView({block:'center'})}catch(e){}
 action[0].click()
 return {clicked:true}
}
