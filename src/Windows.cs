using System;
using System.Linq;
using System.Windows.Forms;
using System.IO;
using System.Diagnostics;
using System.Drawing;
using System.Collections.Generic;
using System.Text.RegularExpressions;
partial class LY{
 Form preview;RichTextBox paperView;
 void Peek(string raw,bool update){
 if(update&&(preview==null||preview.IsDisposed))return;
 string[] x=json.Deserialize<string[]>(raw);if(x.Length!=2)return;
 if(preview==null||preview.IsDisposed){
 preview=new Form{Text="简历预览",Width=840,Height=1000,StartPosition=FormStartPosition.CenterScreen,Icon=Icon,BackColor=Color.FromArgb(245,246,248),Padding=new Padding(28)};
 paperView=new RichTextBox{Dock=DockStyle.Fill,ReadOnly=true,DetectUrls=false,BackColor=Color.White,BorderStyle=BorderStyle.None,Font=new Font("Microsoft YaHei UI",12),ForeColor=Color.FromArgb(33,43,65)};
 preview.Controls.Add(paperView);preview.Show();}
 preview.Text="LY 简历预览（文字稿）  ·  "+x[0];paperView.Text=x[1];
 using(var h=new Font("Microsoft YaHei UI",14,FontStyle.Bold)){
 foreach(Match m in Regex.Matches(x[1],@"(?m)^(教育背景|项目经历|工作经历|实习经历|校园经历|技能与证书|自我评价|经历素材)\s*$")){
 paperView.Select(m.Index,m.Length);paperView.SelectionFont=h;paperView.SelectionColor=Color.FromArgb(73,52,165);}}
 paperView.Select(0,0);paperView.ScrollToCaret();if(!update)preview.Activate();}
 async void Assist(){
 var v=site;
 try{
 if(v==null||v.CoreWebView2==null||lab)return;
 var w=v.CoreWebView2;string url=w.Source;if(!SiteOK(url))return;
 var state=json.Deserialize<Dictionary<string,object>>(Read(Path.Combine(data,"工作台.json")));
 if((string)state["mode"]!="mine")return;
 var profile=(Dictionary<string,object>)((Dictionary<string,object>)state["mine"])["profile"];
 var values=new Dictionary<string,string>();
 foreach(string k in new[]{"姓名","手机号","邮箱","毕业院校","专业","学历","毕业时间","意向城市"}){
 if(profile.ContainsKey(k)&&profile[k] is string&&!String.IsNullOrWhiteSpace((string)profile[k]))values[k]=(string)profile[k];}
 if(values.Count==0){MessageBox.Show(pane,"请在我的资料中先保存网申档案。");return;}
 string code=@"(data=>{
 const labels={'姓名':['姓名','真实姓名','中文姓名','name','fullname'],'手机号':['手机','手机号','手机号码','联系电话','tel','mobile'],'邮箱':['邮箱','电子邮箱','电子邮件','email'],'毕业院校':['院校','毕业院校','学校名称','学校','school'],'专业':['所学专业','专业名称','专业','major'],'学历':['学历','最高学历'],'毕业时间':['毕业时间','毕业日期'],'意向城市':['意向城市','求职城市']};
 const candidates={};for(const e of document.querySelectorAll('input')){
 if(!['text','email','tel','search'].includes(e.type)||e.value.trim()||e.disabled||e.readOnly||!e.getClientRects().length||!e.checkVisibility())continue;
 const name=(e.labels?.[0]?.innerText||e.getAttribute('aria-label')||e.placeholder||e.name||'').toLowerCase().replace(/[\s*:：＊]/g,'').replace(/^请输入/,'');
 const key=Object.keys(labels).find(k=>labels[k].includes(name));if(!key)continue;
 (candidates[key]??=[]).push(e)}
 let done=[];for(let [k,list] of Object.entries(candidates)){
 if(list.length!==1||!data[k])continue;
 if(typeof data[k]==='string'){let el=list[0];Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,data[k]);el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));if(el.value!==data[k])continue}
 done.push(k)}return done})(";
 var found=json.Deserialize<string[]>(await w.ExecuteScriptAsync(code+json.Serialize(values.ToDictionary(x=>x.Key,x=>true))+")"));
 if(found==null||!found.Any()){MessageBox.Show(pane,"未发现能明确匹配的空白文本框，请手动填写。");return;}
 if(found.Any(k=>!values.ContainsKey(k))||w.Source!=url)return;
 var agreed=found.Distinct().ToDictionary(x=>x,x=>values[x]);
 if(MessageBox.Show(pane,"当前网站 "+new Uri(url).Host+"\n\n"+String.Join("\n",agreed.Select(k=>k.Key+"　"+k.Value))+"\n\n填入后网站可能立即读取这些信息。仅填以上空白字段，不提交。确定吗？","核对填写内容",MessageBoxButtons.YesNo,MessageBoxIcon.Question,MessageBoxDefaultButton.Button2)!=DialogResult.Yes)return;
 if(v!=site||url!=w.Source)return;
 string guard="location.href==="+json.Serialize(url)+"?";
 var done=json.Deserialize<string[]>(await w.ExecuteScriptAsync(guard+code+json.Serialize(agreed)+"):[]"));
 MessageBox.Show(pane,"已尝试填写 "+(done==null?0:done.Length)+" 项。请逐项核对，尚未提交。");
 }catch{if(pane!=null)MessageBox.Show(pane,"该页未能读取，请手动填写。");}}
}
