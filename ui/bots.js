'use strict'
const bots={
skills:['技能库助手','按当前所选技能在下方对话框直接提问；输入框上方可切换本页技能。']}
function bot(k=page){db.rooms??={};return db.rooms[k]??={lines:[],draft:'',mode:'auto'}}
function clipText(s,n){s=String(s??'').replace(/\r/g,'');return s.length>n?s.slice(0,n)+'…（截断）':s}
function botContext(){
let on=typeof activeSkill==='function'&&activeSkill(),p=[]
if(!on&&bots[page]?.[1])p.push('角色：'+bots[page][1])
p.push('已安装技能：'+(typeof skillList==='function'?(skillList().join('、')||'无'):'无')+'；本页当前技能：'+(on||'未选'))
return clipText(p.filter(Boolean).join('\n'),4800)
}
function botSettings(){
let b=bot()
modal(bots[page][0]+'设置','<p>'+E(selectedModule()?'已连接 '+selectedModule().name:'技能模式：'+(activeSkill()||'未使用'))+'</p><p>技能库保留草稿和历史。模型每次只带入最近对话；按所选技能目录回答。可在输入框上方切换技能或改用内置提示。</p>'+area('补充任务说明 · 可选','botGuide',b.guide||'',5)+(demo()?'':'<label class="upload">读取本机 SKILL.md 的文字指令<input type=file hidden accept=".md,.txt" onchange="skillText(this.files[0])"></label>')+'<p>推荐的 SKILL.md 请在「连接与设置」导入考生版 ZIP，整包安装到 本机数据\\技能。</p>',B('取消','closeD()')+P('保存','saveBot()'))
}
async function skillText(f){if(!f||f.size>1000000)return toast('最多读取 1 MB 文本。')
let s=await f.text();if(s.length>3000)return toast('说明超过 3000 字，请粘贴本模块需要的部分。可在连接与设置导入 ZIP 并选用章节。')
$('#botGuide').value=s}
function saveBot(){if(v('botGuide').length>3000)return toast('请控制在 3000 字内。');bot().guide=v('botGuide');closeD();save()}
