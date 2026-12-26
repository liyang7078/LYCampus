using System;
using System.IO;
using System.Drawing;
using System.Windows.Forms;
using System.Linq;
using System.Threading.Tasks;
using System.Text;
using System.Threading;
using System.Collections.Generic;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
partial class LY {
 static readonly Dictionary<string,WebView2> portals=new Dictionary<string,WebView2>();
 static readonly object paneLock=new object();
 WebView2 platform;
 bool preparing;
 static int webDebugPort=0;
 static int WebCdpPort(){
  if(webDebugPort>0)return webDebugPort;
  try{var l=new System.Net.Sockets.TcpListener(System.Net.IPAddress.Loopback,0);l.Start();webDebugPort=((System.Net.IPEndPoint)l.LocalEndpoint).Port;l.Stop();}catch{webDebugPort=9335;}
  return webDebugPort;
 }
 static string WebCdpUrl(string url){
  try{
   WebView2 p;
   lock(paneLock){if(!portals.TryGetValue("web",out p))p=null;}
   if(p==null||p.IsDisposed||p.CoreWebView2==null)return null;
   string src=p.CoreWebView2.Source;
   if(String.IsNullOrEmpty(src)||!SiteOK(src)||!SiteOK(url))return null;
   if(!String.Equals(new Uri(src).Host,new Uri(url).Host,StringComparison.OrdinalIgnoreCase))return null;
   return "http://127.0.0.1:"+WebCdpPort();
  }catch{return null;}
 }
 string apiScript;
 static readonly object cookieLock=new object();
 System.Windows.Forms.Timer cookieTimer;
 bool cookieBusy=false;
 static string CookieFile(){return Path.Combine(home,"平台登录态.json");}
 static string CK(Dictionary<string,object> c,string k){object v;return c.TryGetValue(k,out v)&&v!=null?v.ToString():"";}
 // 0.4.36 风控/统计类 cookie（阿里云 WAF acw_*/ssxmod_*/_c_WBKFRo/_nb_*、百度 Hm_*/HMACCOUNT、神策 sensorsdata*/sajssdk*）每次访问由站点重算，快照保存再恢复会与服务器状态不一致，触发「访问验证」且滑块必失败；登录凭证类 cookie 不受影响
 static bool RiskCookie(string name){
  if(String.IsNullOrEmpty(name))return false;
  string n=name.ToLowerInvariant();
  return n.StartsWith("acw_")||n.StartsWith("ssxmod_")||n=="_c_wbkfro"||n.StartsWith("_nb_")||n.StartsWith("hm_")||n=="hmaccount"||n.StartsWith("sensorsdata")||n.StartsWith("sajssdk");
 }
 List<Dictionary<string,object>> ReadCookies(){
  try{var list=json.Deserialize<List<Dictionary<string,object>>>(Read(CookieFile()));return list??new List<Dictionary<string,object>>();}catch{return new List<Dictionary<string,object>>();}
 }
 async Task SnapshotDomain(WebView2 pane,string domain){
  if(cookieBusy||pane==null||pane.IsDisposed||pane.CoreWebView2==null||String.IsNullOrEmpty(domain))return;
  cookieBusy=true;
  try{
   var m=pane.CoreWebView2.CookieManager;
   var fresh=new List<Dictionary<string,object>>();
   foreach(string host in new[]{"https://"+domain+"/","https://www."+domain+"/"}){
    List<CoreWebView2Cookie> cs;
    try{cs=await m.GetCookiesAsync(host);}catch{continue;}
    if(cs==null)continue;
    foreach(var c in cs){
     if(RiskCookie(c.Name))continue;
     double exp=DateTimeOffset.UtcNow.AddDays(30).ToUnixTimeSeconds();
     if(!c.IsSession){try{double t=new DateTimeOffset(c.Expires.ToUniversalTime()).ToUnixTimeSeconds();if(t>DateTimeOffset.UtcNow.ToUnixTimeSeconds()+120)exp=t;}catch{}}
     fresh.Add(new Dictionary<string,object>{{"name",c.Name},{"value",c.Value},{"domain",c.Domain},{"path",c.Path},{"httpOnly",c.IsHttpOnly},{"secure",c.IsSecure},{"sameSite",(int)c.SameSite},{"expires",exp}});
    }
   }
   if(fresh.Count==0)return;
   lock(cookieLock){
    var all=ReadCookies();
    all.RemoveAll(x=>{string dd=CK(x,"domain").TrimStart('.');return dd==domain||dd.EndsWith("."+domain);});
    all.AddRange(fresh);
    string text=json.Serialize(all);
    if(text.Length<2000000&&Read(CookieFile())!=text)Write(CookieFile(),text);
   }
  }catch{}finally{cookieBusy=false;}
 }
 async Task RestoreCookies(WebView2 pane){
  try{
   if(pane==null||pane.IsDisposed||pane.CoreWebView2==null)return;
   var all=ReadCookies();if(all.Count==0)return;
   var m=pane.CoreWebView2.CookieManager;
   var have=new HashSet<string>();
   foreach(string d in domains){
    foreach(string host in new[]{"https://"+d+"/","https://www."+d+"/"}){
     try{var cs=await m.GetCookiesAsync(host);if(cs!=null)foreach(var c in cs)have.Add(c.Domain+"|"+c.Name);}catch{}
    }
   }
   double now=DateTimeOffset.UtcNow.ToUnixTimeSeconds();
   foreach(var c in all){
    string name=CK(c,"name"),domain=CK(c,"domain"),path=CK(c,"path");
    if(name==""||domain==""||path=="")continue;
    if(RiskCookie(name))continue;
    if(have.Contains(domain+"|"+name))continue;
    try{
     var ck=m.CreateCookie(name,CK(c,"value"),domain,path);
     ck.IsHttpOnly=CK(c,"httpOnly")=="True";ck.IsSecure=CK(c,"secure")=="True";
     object ss;if(c.TryGetValue("sameSite",out ss))ck.SameSite=(CoreWebView2CookieSameSiteKind)Convert.ToInt32(ss);
     double exp=now+30*86400;object ev;if(c.TryGetValue("expires",out ev)){try{double t=Convert.ToDouble(ev);if(t>now+3600)exp=t;}catch{}}
     ck.Expires=new DateTime(1970,1,1,0,0,0,DateTimeKind.Utc).AddSeconds(exp);m.AddOrUpdateCookie(ck);
    }catch{}
   }
  }catch{}
 }
 // 新建平台面板时清掉浏览器配置里残留的风控/统计 cookie（只删 RiskCookie 命中的，登录态不动）
 async Task PurgeRiskCookies(WebView2 pane){
  try{
   if(pane==null||pane.IsDisposed||pane.CoreWebView2==null)return;
   var m=pane.CoreWebView2.CookieManager;
   var seen=new HashSet<string>();var del=new List<CoreWebView2Cookie>();
   foreach(string d in domains){
    foreach(string host in new[]{"https://"+d+"/","https://www."+d+"/"}){
     try{var cs=await m.GetCookiesAsync(host);if(cs==null)continue;foreach(var c in cs)if(RiskCookie(c.Name)&&seen.Add(c.Domain+"|"+c.Name+"|"+c.Path))del.Add(c);}catch{}
    }
   }
   foreach(var c in del){try{m.DeleteCookie(c);}catch{}}
  }catch{}
 }
 void StartCookieWatch(){
  if(cookieTimer!=null)return;
  cookieTimer=new System.Windows.Forms.Timer{Interval=5000};
  cookieTimer.Tick+=(o,e)=>{
   try{
    if(platform!=null&&!platform.IsDisposed&&platform.CoreWebView2!=null){string d=RecruitDomain(platform.CoreWebView2.Source);if(d!=null)SnapshotDomain(platform,d);}
   }catch{}
  };
  cookieTimer.Start();
 }
 static readonly string[] domains={"zhipin.com","zhaopin.com","51job.com","liepin.com","yingjiesheng.com","waiqi.com","linkedin.com","indeed.com"};
 static string RecruitDomain(string url){
 if(!SiteOK(url))return null;
 var u=new Uri(url);if(!u.IsDefaultPort)return null;
 return domains.FirstOrDefault(d=>u.IdnHost==d||u.IdnHost.EndsWith("."+d,StringComparison.OrdinalIgnoreCase));
 }
 void SelectPlatform(WebView2 next){
 if(platform!=null&&platform!=next&&!platform.IsDisposed)platform.Visible=false;
 platform=next;
 }
 void PortalRect(string str){
 if(platform==null||platform.IsDisposed)return;
 if(str==""){platform.Visible=false;return;}
 double[] a=json.Deserialize<double[]>(str);
 if(a.Length!=5||a[4]<0.1||a[4]>6)return;
 var r=new Rectangle((int)Math.Round(a[0]*a[4]),(int)Math.Round(a[1]*a[4]),(int)Math.Round(a[2]*a[4]),(int)Math.Round(a[3]*a[4]));
 platform.Bounds=Rectangle.Intersect(r,ClientRectangle);
 platform.Visible=platform.Width>=80&&platform.Height>=60;
 if(platform.Visible)platform.BringToFront();
 }
 async Task<object> PortalAction(string arg){
 if(lab)throw new Exception("隔离测试区不访问招聘平台。");
 var a=json.Deserialize<Dictionary<string,string>>(arg);
 string cmd=a["op"],url=a["url"],domain=RecruitDomain(url);
 string slot;
 if(!a.TryGetValue("slot",out slot))slot="search";
 bool webSlot=slot=="web";
 if(cmd=="close"){
  var snap=new List<KeyValuePair<string,WebView2>>();lock(paneLock){foreach(var kv in portals)snap.Add(kv);}
  foreach(var kv in snap){try{string dd=kv.Value!=null&&!kv.Value.IsDisposed&&kv.Value.CoreWebView2!=null?RecruitDomain(kv.Value.CoreWebView2.Source):null;if(dd!=null)await SnapshotDomain(kv.Value,dd);}catch{}}
  SelectPlatform(null);
  lock(paneLock){foreach(var p in portals.Values)p.Dispose();portals.Clear();}return true;
 }
 if(preparing)throw new Exception("平台正在打开，请稍候。");
 if(webSlot){if(cmd=="open"&&!SiteOK(url))throw new Exception("请选择受支持的 HTTPS 网页链接。");}
 else if(domain==null||!(slot=="search"||slot=="task"))throw new Exception("请选择受支持的招聘平台链接。");
 if(cmd=="clear"){
  if(webSlot)return true;
 var stale=new List<KeyValuePair<string,WebView2>>();lock(paneLock){foreach(var kv in portals)if(kv.Key==domain||kv.Key=="task")stale.Add(kv);}
 foreach(var kv in stale){try{if(kv.Value==platform)SelectPlatform(null);if(kv.Value.CoreWebView2!=null)await kv.Value.CoreWebView2.CallDevToolsProtocolMethodAsync("Network.clearBrowserCookies","{}");}catch{}lock(paneLock){portals.Remove(kv.Key);}try{kv.Value.Dispose();}catch{}}
 try{lock(cookieLock){var all=ReadCookies();var keep=new List<Dictionary<string,object>>();foreach(var c in all){string dd=CK(c,"domain").TrimStart('.');if(dd!=domain&&!dd.EndsWith("."+domain))keep.Add(c);}Write(CookieFile(),json.Serialize(keep));}}catch{}
 return true;
 }
 string key=webSlot?"web":(slot=="task"?"task":domain);
 WebView2 pane;
 lock(paneLock){portals.TryGetValue(key,out pane);}
 if(cmd=="drop"){
 if(pane!=null){try{string dd=!pane.IsDisposed&&pane.CoreWebView2!=null?RecruitDomain(pane.CoreWebView2.Source):null;if(dd!=null)await SnapshotDomain(pane,dd);}catch{}if(pane==platform)SelectPlatform(null);lock(paneLock){portals.Remove(key);}pane.Dispose();}
 return true;}
 if(cmd=="select"){
 SelectPlatform(pane);
 if(pane==null||pane.CoreWebView2==null)return null;
 return pane.CoreWebView2.Source;
 }
 if(cmd=="open"&&pane==null){
 preparing=true;
 pane=new WebView2{Visible=false,Width=500,Height=300};
 lock(paneLock){portals[key]=pane;}Controls.Add(pane);
 try{
 var env=webSlot
#if TEST
  ?await CoreWebView2Environment.CreateAsync(null,Path.Combine(home,"官网浏览器"),new CoreWebView2EnvironmentOptions("--remote-debugging-port="+WebCdpPort()+" --remote-allow-origins=* "+quietArgs))
#else
  ?await CoreWebView2Environment.CreateAsync(null,Path.Combine(home,"官网浏览器"),new CoreWebView2EnvironmentOptions(quietArgs))
#endif
  :await CoreWebView2Environment.CreateAsync(null,Path.Combine(home,"平台浏览器"),new CoreWebView2EnvironmentOptions(quietArgs));
 if(pane.IsDisposed)return false;
 await pane.EnsureCoreWebView2Async(env);
 if(pane.IsDisposed)return false;
 await PurgeRiskCookies(pane);
 var view=pane.CoreWebView2;
 // 0.4.35 起不再注入改写浏览器指纹的脚本：实测覆写 navigator 的自动标记会被应届生阿里云 WAF 判为环境异常（下发滑块且验证必失败）；WebView2 正常启动时该标记本就是 false
 view.Settings.IsWebMessageEnabled=false;view.Settings.AreHostObjectsAllowed=false;view.Settings.IsPasswordAutosaveEnabled=false;view.Settings.IsGeneralAutofillEnabled=false;
 view.SourceChanged+=(o,e)=>{if(platform==pane&&web.CoreWebView2!=null&&SiteOK(view.Source))web.CoreWebView2.PostWebMessageAsJson(json.Serialize(new{platformAddress=view.Source,slot=webSlot?"web":slot,domain=key}));};
 view.NavigationCompleted+=(o,e)=>{try{string dd=RecruitDomain(view.Source);if(dd!=null)SnapshotDomain(pane,dd);}catch{}};
 view.NavigationStarting+=(o,e)=>{if(!SiteOK(e.Uri))e.Cancel=true;};
 view.NewWindowRequested+=(o,e)=>{e.Handled=true;if(SiteOK(e.Uri))view.Navigate(e.Uri);};
 view.PermissionRequested+=(o,e)=>e.State=CoreWebView2PermissionState.Deny;
 view.DownloadStarting+=(o,e)=>e.Cancel=true;
#if TEST
 view.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.All);
 view.WebResourceRequested+=(o,e)=>{
 string html=e.ResourceContext==CoreWebView2WebResourceContext.Document?Read(Path.Combine(root,"offline.html")):"";
 e.Response=env.CreateWebResourceResponse(new MemoryStream(utf.GetBytes(html)),200,"OK","Content-Type: text/html; charset=utf-8");};
#endif
 if(apiScript==null)using(var reader=new StreamReader(typeof(LY).Assembly.GetManifestResourceStream("scripts.platform-page.js"),utf))apiScript=reader.ReadToEnd();
 }catch{pane.Dispose();lock(paneLock){portals.Remove(key);}throw;}
 finally{preparing=false;}
 }
 if(pane==null||pane.CoreWebView2==null)return null;
 var w=pane.CoreWebView2;
 if(cmd=="open"){SelectPlatform(pane);StartCookieWatch();await RestoreCookies(pane);w.Navigate(url);return true;}
 if(cmd=="cdpInput"){
  string ip=a.ContainsKey("params")?a["params"]:"";
  if(string.IsNullOrEmpty(ip)||ip.Length>10000)return false;
  // PortalAction 已在 UI 线程；此处直接 await。若再 BeginInvoke 后阻塞等待会自锁超时。
  // 与控制口 /cdp 同一路径：放线程池执行 ControlCdp（它内部在 pane 的 UI 线程调用 CDP 并等待），
  // 主线程只 await，避免 UI 线程自锁或 WebMessageReceived 处理器内重入 CDP。
  string ck=key;
  // 0.4.30 拟人输入：按 2–6 字分段输入，段间随机停顿，不再一次性整段灌入
  var parts=new List<string>();var en=System.Globalization.StringInfo.GetTextElementEnumerator(ip);var cur=new StringBuilder();var rnd=new Random();
  while(en.MoveNext()){cur.Append(en.GetTextElement());if(cur.Length>=rnd.Next(2,7)){parts.Add(cur.ToString());cur.Length=0;}}
  if(cur.Length>0)parts.Add(cur.ToString());
  if(parts.Count==0)return false;
  foreach(string part in parts){
   string chunkArg=json.Serialize(new Dictionary<string,object>{{"text",part}});
   string r=await Task.Run(()=>ControlCdp(web,ck,"Input.insertText",chunkArg));
   if(r==null||r.IndexOf("\"error\"")>=0)return false;
   await Task.Delay(rnd.Next(45,140));
  }
  return true;
 }
 if(cmd=="uploadImage"){
  string ip=a.ContainsKey("params")?a["params"]:"";
  if(!CvImgOK(ip))return false;
  if(!pane.Visible)return false;
  string ck=key;
  string expr="document.querySelector('input[data-ly-img=\"1\"]')";
  string evalArg=json.Serialize(new Dictionary<string,object>{{"expression",expr},{"returnByValue",false}});
  string rr=await Task.Run(()=>ControlCdp(web,ck,"Runtime.evaluate",evalArg));
  if(rr==null||rr.IndexOf("\"error\"")>=0)return false;
  string objId="";
  try{
   var jo=json.Deserialize<Dictionary<string,object>>(rr);
   object r1;var res=jo!=null&&jo.TryGetValue("result",out r1)?r1 as Dictionary<string,object>:null;
   object r2;var inner=res!=null&&res.TryGetValue("result",out r2)?r2 as Dictionary<string,object>:null;
   object oid;if(inner!=null&&inner.TryGetValue("objectId",out oid)&&oid!=null)objId=Convert.ToString(oid);
  }catch{}
  if(String.IsNullOrEmpty(objId))return false;
  string filesArg=json.Serialize(new Dictionary<string,object>{{"files",new string[]{ip}},{"objectId",objId}});
  string sr=await Task.Run(()=>ControlCdp(web,ck,"DOM.setFileInputFiles",filesArg));
  return sr!=null&&sr.IndexOf("\"error\"")<0;
 }
 if(pane!=platform)return null;
 switch(cmd){
 case "read":return w.Source;
 case "back":if(w.CanGoBack)w.GoBack();return true;
 case "forward":if(w.CanGoForward)w.GoForward();return true;
 case "reload":w.Reload();return true;
 case "scan":case "inspect":case "act":case "result":case "replies":case "replyAccept":case "fillProfile":case "snapshot":case "agentAct":
 if(webSlot)return null;
 if(RecruitDomain(w.Source)!=domain)return null;
 bool taskOnly=cmd=="inspect"||cmd=="act"||cmd=="result"||cmd=="replies"||cmd=="replyAccept"||cmd=="snapshot"||cmd=="agentAct";
 if(taskOnly&&(slot!="task"||!pane.Visible))return null;
 if(cmd=="fillProfile"&&!pane.Visible)return null;
 if(cmd=="act"&&!Visible)return null;
 string source="("+apiScript+")("+json.Serialize(a)+")";
 var state=await w.ExecuteScriptAsync(source);
 if(pane!=platform||state=="null"||String.IsNullOrWhiteSpace(state))return null;
 return json.DeserializeObject(state);
 default:throw new Exception("未知的平台操作。");
 }}

#if TEST
 static string PlatformsCdpProbe(){
  WebView2 p;lock(paneLock){portals.TryGetValue("web",out p);}
  if(p==null||p.IsDisposed||p.CoreWebView2==null)return "closed";
  try{
   var req=(System.Net.HttpWebRequest)System.Net.WebRequest.Create("http://127.0.0.1:"+WebCdpPort()+"/json/version");
   req.Timeout=3000;req.Proxy=null;
   using(var r=req.GetResponse())using(var sr=new StreamReader(r.GetResponseStream()))return sr.ReadToEnd();
  }catch(Exception ex){return "err "+ex.Message;}
 }
 static string PlatformsCdpAttach(){
  string py=AfRuntimePy();
  if(py=="")return "no python";
  string script=Path.Combine(root,"_cdp_probe.py");
  string code="import sys,json\nfrom playwright.sync_api import sync_playwright\npw=sync_playwright().start()\ntry:\n    b=pw.chromium.connect_over_cdp(sys.argv[1])\n    pages=[pg for c in b.contexts for pg in c.pages]\n    p=pages[0] if pages else None\n    print(json.dumps({'ok':bool(p is not None),'count':len(pages),'url':(p.url if p else ''),'title':(p.title() if p else '')},ensure_ascii=False))\nfinally:\n    try: pw.stop()\n    except Exception: pass\n";
  try{File.WriteAllText(script,code,new System.Text.UTF8Encoding(false));}catch(Exception ex){return "write "+ex.Message;}
  string o;int c=AfExec(py,AfQ(script)+" http://127.0.0.1:"+WebCdpPort(),root,30000,false,out o);
  try{File.Delete(script);}catch{}
  return "rc="+c+" "+o.Trim();
 }
#endif

}
