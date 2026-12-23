using System;
using System.Collections.Generic;
using System.Net;
using System.Reflection;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;

partial class LY {
 const string RepoOwner="liyang7078",RepoName="LYCampus";
 static readonly string[] UpdateUrls=new[]{
  "https://raw.githubusercontent.com/"+RepoOwner+"/"+RepoName+"/main/version.json",
  "https://cdn.jsdelivr.net/gh/"+RepoOwner+"/"+RepoName+"@main/version.json",
  "https://api.github.com/repos/"+RepoOwner+"/"+RepoName+"/releases/latest"
 };
 static string CurrentVersion(){
  try{var v=Assembly.GetExecutingAssembly().GetName().Version;return new Version(v.Major,v.Minor,Math.Max(0,v.Build)).ToString();}catch{return "0.0.0";}
 }
 static Version ParseVer(string s){
  int[] n=new int[4];int idx=0,cur=0;bool has=false;
  foreach(char ch in (s??"").Trim().TrimStart('v','V')){
   if(ch>='0'&&ch<='9'){cur=cur*10+(ch-'0');has=true;}
   else if(ch=='.'){if(idx<4)n[idx++]=cur;cur=0;has=false;}
   else break;
  }
  if(has&&idx<4)n[idx]=cur;else if(idx==0)n[0]=cur;
  return new Version(n[0],n[1],n[2],n[3]);
 }
 static string HttpGet(string url,int timeoutMs){
  try{ServicePointManager.SecurityProtocol=ServicePointManager.SecurityProtocol|(SecurityProtocolType)3072|(SecurityProtocolType)768;}catch{}
  var req=(HttpWebRequest)WebRequest.Create(url);
  req.Timeout=timeoutMs;req.ReadWriteTimeout=timeoutMs;
  req.CachePolicy=new System.Net.Cache.RequestCachePolicy(System.Net.Cache.RequestCacheLevel.NoCacheNoStore);
  req.UserAgent="LYCampus/"+CurrentVersion();
  req.Accept="application/json";
  req.AutomaticDecompression=DecompressionMethods.GZip|DecompressionMethods.Deflate;
  using(var r=req.GetResponse())
  using(var s=r.GetResponseStream())
  using(var sr=new System.IO.StreamReader(s,Encoding.UTF8))return sr.ReadToEnd();
 }
 static Dictionary<string,object> FetchUpdate(){
  var res=new Dictionary<string,object>();
  res["ok"]=false;res["current"]=CurrentVersion();res["checkedAt"]=DateTime.Now.ToString("yyyy-MM-dd HH:mm");
  string lastErr="";
  foreach(string u in UpdateUrls){
   try{
    string reqUrl=u.Contains("api.github.com")?u:(u+(u.Contains("?")?"&":"?")+"t="+DateTimeOffset.UtcNow.ToUnixTimeMilliseconds());
   string txt=HttpGet(reqUrl,3500);
    var m=json.Deserialize<Dictionary<string,object>>(txt);
    if(m==null){lastErr="返回为空";continue;}
    string ver="";
    if(u.EndsWith("/latest")){object tv;if(m.TryGetValue("tag_name",out tv))ver=Convert.ToString(tv);}
    else if(m.ContainsKey("version"))ver=Convert.ToString(m["version"]);
    if(string.IsNullOrWhiteSpace(ver)){lastErr="没有版本号";continue;}
    string note=Convert.ToString(m.ContainsKey("note")?m["note"]:"");
    string page=Convert.ToString(m.ContainsKey("page")?m["page"]:"");
    string setup=Convert.ToString(m.ContainsKey("setup")?m["setup"]:"");
    if(u.EndsWith("/latest")){
     if(m.ContainsKey("body"))note=Convert.ToString(m["body"]);
     if(m.ContainsKey("html_url"))page=Convert.ToString(m["html_url"]);
     if(m.ContainsKey("assets")){
      try{var arr=(object[])m["assets"];if(arr!=null&&arr.Length>0){var a=(Dictionary<string,object>)arr[0];setup=Convert.ToString(a["browser_download_url"]);}}catch{}
     }
    }
    if(page=="")page="https://github.com/"+RepoOwner+"/"+RepoName+"/releases";
    string clean=ver.Trim().TrimStart('v','V');
    Version cur,latest;
    try{cur=ParseVer(CurrentVersion());latest=ParseVer(clean);}catch{cur=new Version(0,0,0);latest=new Version(0,0,0);}
    res["ok"]=true;res["latest"]=clean;res["latestClean"]=clean;res["note"]=note;res["page"]=page;res["setup"]=setup;
    res["newer"]=latest>cur;
    return res;
   }catch(Exception ex){lastErr=ex.Message;}
  }
  res["error"]=string.IsNullOrEmpty(lastErr)?"网络不可用":lastErr;
  return res;
 }
 static void NotifyUpdate(Dictionary<string,object> r,Form form,Microsoft.Web.WebView2.Core.CoreWebView2 core){
  try{
   if(r==null||core==null||form==null)return;
   if(!(r.ContainsKey("newer")&&Convert.ToBoolean(r["newer"])))return;
   var payload=new Dictionary<string,object>();payload["update"]=r;
   if(form.IsDisposed)return;
   form.BeginInvoke(new Action(()=>{try{core.PostWebMessageAsJson(json.Serialize(payload));}catch{}}));
  }catch{}
 }
 static void StartUpdateCheck(Form form,Microsoft.Web.WebView2.Core.CoreWebView2 core,int firstDelayMs){
  try{
   var t=new Thread(()=>{
    try{
     Thread.Sleep(firstDelayMs);
     while(true){
      var r=FetchUpdate();
      NotifyUpdate(r,form,core);
      Thread.Sleep(6*3600*1000);
     }
    }catch{}
   });
   t.IsBackground=true;t.Start();
  }catch{}
 }
}
