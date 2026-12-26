using System;
using System.Collections;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading.Tasks;

partial class LY{
 static readonly object afSync=new object();
 static bool afBusy=false,afInstalling=false;
 static string afLog="",afStage="",afCode="",afShot="",afReport="",afJob="",afKind="";

 static void AfSay(string s){lock(afSync){afLog+=s+Environment.NewLine;if(afLog.Length>50000)afLog=afLog.Substring(afLog.Length-50000);}}
 static void AfSet(string stage){lock(afSync){afStage=stage;}}
 static object AfStatus(){lock(afSync){return new{busy=afBusy,installing=afInstalling,kind=afKind,stage=afStage,code=afCode,log=afLog,job=afJob,shot=afShot,report=afReport};}}

 static string AfWork(){return Path.Combine(home,"求职材料");}
 static string AfProfileFile(){return Path.Combine(AfWork(),"本机档案.json");}
 static string afAdoptSrc="";
 static Dictionary<string,object> AfReadProfileFile(string p){
  try{
   if(!File.Exists(p))return null;
   var fi=new FileInfo(p);if(fi.Length<=2||fi.Length>800000)return null;
   var d=json.Deserialize<Dictionary<string,object>>(Read(p));if(d==null||d.Count==0)return null;
   string[] keys={"姓名","手机号","电子邮箱","邮箱","身份证号","最高学历","学历","毕业院校","专业","毕业时间","求职意向","意向城市","性别","出生日期","政治面貌","民族","紧急联系人","身高","体重","现居住地","籍贯","实习","到岗"};
   int hit=0;
   foreach(var kv in d){
    if(kv.Value==null)continue;string s=Convert.ToString(kv.Value);if(String.IsNullOrWhiteSpace(s))continue;
    if(keys.Any(k=>kv.Key.Contains(k)))hit++;
   }
   return hit>=2?d:null;
  }catch{return null;}
 }
 static string AfFindProfile(out string source,out int scanned){
  source="";scanned=0;
  string canon=AfProfileFile();
  var roots=new List<string>();
  Action<string> add=d=>{
   if(String.IsNullOrEmpty(d))return;
   try{if(!Directory.Exists(d))return;foreach(var x in roots)if(x.Equals(d,StringComparison.OrdinalIgnoreCase))return;roots.Add(d);}catch{}
  };
  add(AfWork());add(home);add(data);add(box);add(SkillWork());add(SkillRoot());
  add(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory));
  add(Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments));
  add(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),"Downloads"));
  string[] skipDirs={"WebView","平台浏览器","临时文件","临时任务","官网隔离环境","程序","开发","备份","旧版本","交付记录","测试区","_test","runtime","engine","node_modules","AppData",".git",".workbuddy"};
  string best=null;DateTime bestT=DateTime.MinValue;int n=0;
  foreach(string root in roots){
   try{
    var stack=new List<KeyValuePair<string,int>>();stack.Add(new KeyValuePair<string,int>(root,0));
    while(stack.Count>0){
     var cur=stack[stack.Count-1];stack.RemoveAt(stack.Count-1);
     string[] files=null;try{files=Directory.GetFiles(cur.Key,"*.json");}catch{}
     if(files!=null)foreach(string f in files){
      try{
       if(f.Equals(canon,StringComparison.OrdinalIgnoreCase))continue;
       string nm=Path.GetFileName(f);
       if(nm.EndsWith(".bak",StringComparison.OrdinalIgnoreCase))continue;
       if(!(nm.Contains("档案")||nm.IndexOf("candidate-profile",StringComparison.OrdinalIgnoreCase)>=0))continue;
       n++;
       if(AfReadProfileFile(f)==null)continue;
       DateTime t=File.GetLastWriteTimeUtc(f);
       if(best==null||t>bestT){best=f;bestT=t;}
      }catch{}
     }
     if(cur.Value<3){
      string[] dirs=null;try{dirs=Directory.GetDirectories(cur.Key);}catch{}
      if(dirs!=null)foreach(string d in dirs){
       string seg=Path.GetFileName(d);
       if(seg.StartsWith("."))continue;
       if(skipDirs.Any(x=>x.Equals(seg,StringComparison.OrdinalIgnoreCase)))continue;
       stack.Add(new KeyValuePair<string,int>(d,cur.Value+1));
      }
     }
    }
   }catch{}
  }
  scanned=n;
  if(best!=null){source="自动找到："+best;return best;}
  return "";
 }
 static string AfProfileLoad(){
  Directory.CreateDirectory(AfWork());
  string path=AfProfileFile();
  bool ok=false;
  if(File.Exists(path)){
   try{string s=Read(path);if(json.Deserialize<Dictionary<string,object>>(s)!=null)ok=true;}catch{}
  }
  if(!ok){
   string src;int scanned;string found=AfFindProfile(out src,out scanned);
   if(found!=""){
    try{string js=Read(found);if(json.Deserialize<Dictionary<string,object>>(js)!=null){Write(path,js);ok=true;afAdoptSrc=src;}}catch{}
   }
  }
  if(ok){
   try{string s=Read(path);if(json.Deserialize<Dictionary<string,object>>(s)!=null)return s;}catch{}
  }
  int filled;bool created;var prof=AfProfileMerge(out filled,out created);
  return json.Serialize(prof);
 }
 static object AfProfileInfo(){
  Directory.CreateDirectory(AfWork());
  string path=AfProfileFile();bool exists=File.Exists(path);
  if(!exists){
   string src;int sc;string found=AfFindProfile(out src,out sc);
   if(found!=""){try{string js=Read(found);if(json.Deserialize<Dictionary<string,object>>(js)!=null){Write(path,js);exists=true;afAdoptSrc=src;}}catch{}}
  }
  int cnt=0;try{if(exists){var d=json.Deserialize<Dictionary<string,object>>(Read(path));if(d!=null)foreach(var kv in d)if(kv.Value!=null&&Convert.ToString(kv.Value).Trim().Length>0)cnt++;}}catch{}
  string info=exists?(afAdoptSrc!=""?afAdoptSrc:"默认位置（求职材料/本机档案.json）"):"未找到，将由「我的资料」或已导入简历自动建立";
  return new{path=path,dir=AfWork(),source=info,found=exists,count=cnt,work=AfWork()};
 }
 static string AfResumeRoot(int where){
  if(where==0)return cvDir;
  if(where==1)return Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
  if(where==2)return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),"Downloads");
  return "";
 }
 static bool AfResumeFile(FileInfo f,bool tighten){
  try{
   if(f.Name.StartsWith("~")||(f.Attributes&(FileAttributes.Hidden|FileAttributes.ReparsePoint))!=0)return false;
   if(!Regex.IsMatch(f.Extension,@"^\.(pdf|docx|txt|md)$",RegexOptions.IgnoreCase))return false;
   if(f.Length<100||f.Length>20000000)return false;
   if(!tighten)return true;
   return Regex.IsMatch(f.Name,@"简历|履历|resume|cv",RegexOptions.IgnoreCase);
  }catch{return false;}
 }
 static object AfResumeScan(){
  var list=new List<object>();var seen=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
  Action<int> scan=w=>{
   string root=AfResumeRoot(w);if(String.IsNullOrEmpty(root)||!Directory.Exists(root))return;
   try{
    foreach(var f in new DirectoryInfo(root).EnumerateFiles().Where(x=>AfResumeFile(x,w!=0)).OrderByDescending(x=>x.LastWriteTimeUtc).Take(10)){
     if(!seen.Add(f.FullName))continue;
     list.Add(new{name=f.Name,where=w,size=f.Length,time=f.LastWriteTime.ToString("yyyy-MM-dd HH:mm"),dir=w==0?"我的简历":w==1?"桌面":"下载"});
    }
   }catch{}
  };
  scan(0);scan(1);scan(2);
  return list.ToArray();
 }
 object AfResumeTake(int where,string name){
  string root=AfResumeRoot(where);if(String.IsNullOrEmpty(root))throw new Exception("找不到对应文件夹。");
  if(String.IsNullOrEmpty(name)||name.IndexOfAny(new[]{'/','\\'})>=0||name.Contains(".."))throw new Exception("文件名不正确。");
  string p=Path.Combine(root,name);
  if(!File.Exists(p))throw new Exception("这个文件已经不在了，请重新打开导入。");
  if(!AfResumeFile(new FileInfo(p),where!=0))throw new Exception("这份文件不能作为简历导入。");
  return Import(p,false);
 }
 static bool AfZipHasSkill(string p){
  try{using(var z=System.IO.Compression.ZipFile.OpenRead(p)){return z.Entries.Any(e=>Path.GetFileName(e.FullName).Equals("SKILL.md",StringComparison.OrdinalIgnoreCase)&&e.FullName.IndexOf("__MACOSX",StringComparison.OrdinalIgnoreCase)<0);}}catch{return false;}
 }
 object AfZipAuto(){
  var roots=new List<string>();
  Action<string> add=d=>{if(String.IsNullOrEmpty(d))return;try{if(!Directory.Exists(d))return;foreach(var x in roots)if(x.Equals(d,StringComparison.OrdinalIgnoreCase))return;roots.Add(d);}catch{}};
  add(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),"Downloads"));
  add(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory));
  add(Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments));
  add(box);add(cvDir);add(incoming);
  add(Path.Combine(box,"开发","下载缓存"));
  string pick=null;DateTime best=DateTime.MinValue;
  foreach(string root in roots){
   try{
    foreach(var f in new DirectoryInfo(root).EnumerateFiles("*.zip")){
     if(f.Name.StartsWith("~")||f.Name.StartsWith("payload",StringComparison.OrdinalIgnoreCase))continue;
     if(f.Length<10000||f.Length>260000000)continue;
     if(!AfZipHasSkill(f.FullName))continue;
     if(pick==null||f.LastWriteTimeUtc>best){pick=f.FullName;best=f.LastWriteTimeUtc;}
    }
   }catch{}
  }
  if(pick==null)return null;
  var res=ModuleZip(pick);
  try{InstallSkillFiles(pick);}catch{}
  return new{file=res.file,entries=res.entries,skipped=res.skipped,skills=SkillList(),skillInfo=SkillInfo(),auto=true,path=pick};
 }
 static object AfGoalFiles(){
  string dir=Path.Combine(data,"定位成果");
  string prof="",cards="";
  try{string p=Path.Combine(dir,"我的画像.md");if(File.Exists(p))prof=Read(p);}catch{}
  try{string p=Path.Combine(dir,"岗位方向卡.json");if(File.Exists(p))cards=Read(p);}catch{}
  return new{profile=prof,cards=cards,dir=dir};
 }
 static bool AfProfileSave(string body){
  Dictionary<string,object> d=null;
  try{d=json.Deserialize<Dictionary<string,object>>(body??"");}catch{}
  if(d==null)throw new Exception("档案内容不是有效对象。");
  Directory.CreateDirectory(AfWork());
  string path=AfProfileFile();
  if(File.Exists(path)){try{File.Copy(path,path+".bak-"+DateTime.Now.ToString("yyyyMMdd-HHmmss"),false);}catch{}}
  Write(path,json.Serialize(d));return true;
 }
 static string AfSkillDir(){return Path.Combine(SkillRoot(),"LYSKILL-apply");}
 static string AfApplyRun(){return Path.Combine(AfSkillDir(),"scripts","apply_run.py");}
 static string AfAutoFillScript(){return Path.Combine(AfSkillDir(),"scripts","autofill.py");}
 static string AfManualScript(){return Path.Combine(AfSkillDir(),"scripts","manual_sheet.py");}
 static string AfSheetScript(){return Path.Combine(AfSkillDir(),"scripts","build_manual_sheet_html.py");}
 static string AfSheetHtml(){return Path.Combine(AfWork(),"网申待填清单.html");}
 static string AfQ(string s){return "\""+s+"\"";}

 static string AfRuntimePy(){
  try{string p=Path.Combine(root,"runtime","python","python.exe");return File.Exists(p)?p:"";}catch{return "";}
 }
 static List<string> AfPythons(){
  var list=new List<string>();
  var add=new Action<string>(p=>{if(String.IsNullOrEmpty(p))return;try{if(File.Exists(p)&&!list.Any(x=>x.Equals(p,StringComparison.OrdinalIgnoreCase)))list.Add(p);}catch{}});
  add(Environment.GetEnvironmentVariable("LY_PYTHON"));
  add(AfRuntimePy());
  string path=Environment.GetEnvironmentVariable("PATH")??"";
  foreach(string seg in path.Split(';')){
   string d=seg.Trim().Trim('"');if(d.Length==0)continue;
   if(d.IndexOf("WindowsApps",StringComparison.OrdinalIgnoreCase)>=0)continue;
   add(Path.Combine(d,"python.exe"));
  }
  string up=Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
  add(Path.Combine(up,".workbuddy","binaries","python","envs","default","Scripts","python.exe"));
  try{foreach(string d in Directory.GetDirectories(Path.Combine(up,".workbuddy","binaries","python","versions")).OrderByDescending(x=>x))add(Path.Combine(d,"python.exe"));}catch{}
  add(Path.Combine("D:\\WorkBuddy","resources","vendor","python","python.exe"));
  string lad=Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
  try{foreach(string d in Directory.GetDirectories(Path.Combine(lad,"Programs","Python")).OrderByDescending(x=>x))add(Path.Combine(d,"python.exe"));}catch{}
  try{foreach(string d in Directory.GetDirectories("C:\\").Where(x=>Path.GetFileName(x).StartsWith("Python3",StringComparison.OrdinalIgnoreCase)))add(Path.Combine(d,"python.exe"));}catch{}
  try{foreach(string d in Directory.GetDirectories("D:\\ruanjian").Where(x=>Path.GetFileName(x).StartsWith("python",StringComparison.OrdinalIgnoreCase)))add(Path.Combine(d,"python.exe"));}catch{}
  return list;
 }
 static bool AfHasPlaywright(string py){
  if(String.IsNullOrEmpty(py))return false;
  string o;int c=AfExec(py,"-c \"import playwright\"",AfWork(),25000,false,out o);
  return c==0;
 }
 static string AfPick(bool needPw){
  var list=AfPythons();
  if(!needPw)return list.Count>0?list[0]:"";
  foreach(var p in list)if(AfHasPlaywright(p))return p;
  return "";
 }
 static bool AfHasEdge(){
  string[] c={
   Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86),"Microsoft","Edge","Application","msedge.exe"),
   Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),"Microsoft","Edge","Application","msedge.exe"),
   Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),"Google","Chrome","Application","chrome.exe"),
   Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Google","Chrome","Application","chrome.exe")};
  return c.Any(File.Exists);
 }
 static void AfKillTree(Process p){
  try{if(p==null||p.HasExited)return;Process.Start(new ProcessStartInfo("taskkill","/PID "+p.Id+" /T /F"){CreateNoWindow=true,UseShellExecute=false,RedirectStandardOutput=true,RedirectStandardError=true});}catch{}
  try{if(!p.HasExited)p.Kill();}catch{}
 }
 static int AfExec(string exe,string args,string cwd,int ms,bool stream,out string output){
  var sb=new StringBuilder();
  try{if(!String.IsNullOrEmpty(cwd)&&!Directory.Exists(cwd))Directory.CreateDirectory(cwd);}catch{}
  var psi=new ProcessStartInfo(exe,args){UseShellExecute=false,RedirectStandardOutput=true,RedirectStandardError=true,RedirectStandardInput=true,CreateNoWindow=true,StandardOutputEncoding=utf,StandardErrorEncoding=utf,WorkingDirectory=cwd};
  psi.EnvironmentVariables["PYTHONIOENCODING"]="utf-8";psi.EnvironmentVariables["PYTHONUTF8"]="1";
  using(var p=new Process{StartInfo=psi}){
   try{
    p.OutputDataReceived+=(s,e)=>{if(e.Data!=null){lock(sb){sb.AppendLine(e.Data);}if(stream)AfSay(e.Data);}};
    p.ErrorDataReceived+=(s,e)=>{if(e.Data!=null){lock(sb){sb.AppendLine(e.Data);}if(stream)AfSay(e.Data);}};
    p.Start();p.StandardInput.Close();
    p.BeginOutputReadLine();p.BeginErrorReadLine();
    bool done=p.WaitForExit(ms);
    if(!done){AfKillTree(p);p.WaitForExit(5000);AfSay("命令超时（"+(ms/1000)+" 秒），已结束。");}
    else p.WaitForExit(5000);
    lock(sb)output=sb.ToString();
    return done?p.ExitCode:-1;
   }catch(Exception ex){output=ex.Message;return -2;}
  }
 }

 static void AfCdpOpen(string url){
  try{
   if(String.IsNullOrEmpty(url)||url.IndexOf("http",StringComparison.OrdinalIgnoreCase)!=0)return;
   var req=(System.Net.HttpWebRequest)System.Net.WebRequest.Create("http://127.0.0.1:9333/json/new?"+Uri.EscapeDataString(url));
   req.Method="PUT";req.Timeout=4000;req.ReadWriteTimeout=4000;req.Proxy=null;req.ContentLength=0;
   using(var resp=req.GetResponse()){}
  }catch(Exception ex){AfSay("未能在登录浏览器里自动打开岗位页（"+ex.Message+"）。请把岗位链接粘贴到浏览器地址栏。");}
 }
 static IEnumerable<object> AfArr(object o){
  if(o==null)return new object[0];
  if(o is object[])return (object[])o;
  if(o is ArrayList)return ((ArrayList)o).Cast<object>();
  return new object[0];
 }
 static Dictionary<string,object> AfState(){
  try{string p=Path.Combine(data,"工作台.json");if(!File.Exists(p))return null;return json.Deserialize<Dictionary<string,object>>(Read(p));}catch{return null;}
 }
 static Dictionary<string,object> AfFindJob(string id,out string company,out string role,out string url,out string cv,out string mode){
  company=role=url=cv=mode="";
  var st=AfState();if(st==null)throw new Exception("还没有保存工作台资料。");
  mode=st.ContainsKey("mode")?Convert.ToString(st["mode"]):"";
  if(mode!="mine")throw new Exception("当前为示例模式，自动填写只在个人空间可用。");
  var mine=st.ContainsKey("mine")?st["mine"] as Dictionary<string,object>:null;
  if(mine==null)throw new Exception("工作台资料读取失败。");
  object boardObj=mine.ContainsKey("board")?mine["board"]:null;
  foreach(var item in AfArr(boardObj)){
   var j=item as Dictionary<string,object>;if(j==null)continue;
   string jid=j.ContainsKey("id")?Convert.ToString(j["id"]):"";
   if(jid!=id)continue;
   company=j.ContainsKey("company")?Convert.ToString(j["company"]):"";
   role=j.ContainsKey("role")?Convert.ToString(j["role"]):"";
   url=j.ContainsKey("url")?Convert.ToString(j["url"]):"";
   if(j.ContainsKey("applyUrl")&&!String.IsNullOrWhiteSpace(Convert.ToString(j["applyUrl"])))url=Convert.ToString(j["applyUrl"]);
   cv=j.ContainsKey("cv")?Convert.ToString(j["cv"]):"";
   return j;
  }
  throw new Exception("在工作台里没找到这个岗位。");
 }

 static Dictionary<string,object> AfProfileMerge(out int filled,out bool created){
  filled=0;created=false;
  Directory.CreateDirectory(AfWork());
  string path=AfProfileFile();
  Dictionary<string,object> prof=null;bool changed=false;
  if(File.Exists(path)){
   try{prof=json.Deserialize<Dictionary<string,object>>(Read(path));}catch{prof=null;}
   if(prof==null){
    try{File.Copy(path,path+".损坏-"+DateTime.Now.ToString("yyyyMMdd-HHmmss")+".bak",true);}catch{}
    prof=null;changed=true;
   }
  }
  if(prof==null){
   prof=new Dictionary<string,object>();created=true;changed=true;
   string tpl=Path.Combine(SkillRoot(),"resume-autofill-agent","assets","candidate-profile-template.json");
   if(File.Exists(tpl)){try{var t=json.Deserialize<Dictionary<string,object>>(Read(tpl));if(t!=null)prof=t;}catch{}}
  }
  string[][] map={
   new[]{"姓名","姓名"},new[]{"手机号","手机号"},new[]{"邮箱","电子邮箱"},new[]{"毕业院校","毕业院校"},
   new[]{"专业","专业"},new[]{"学历","最高学历"},new[]{"毕业时间","毕业时间"},new[]{"意向城市","意向城市"}};
  var st=AfState();
  if(st!=null&&st.ContainsKey("mine")){
   var mine=st["mine"] as Dictionary<string,object>;
   if(mine!=null&&mine.ContainsKey("profile")){
    var p=mine["profile"] as Dictionary<string,object>;
    if(p!=null)foreach(var kv in map){
     object v;if(!p.TryGetValue(kv[0],out v)||v==null)continue;
     string s=Convert.ToString(v).Trim();if(s.Length==0)continue;
     object old;string oldS="";
     if(prof.TryGetValue(kv[1],out old)&&old!=null)oldS=Convert.ToString(old).Trim();
     if(oldS!=s){prof[kv[1]]=s;changed=true;}
    }
   }
  }
  foreach(var kv in prof)if(kv.Value!=null&&Convert.ToString(kv.Value).Trim().Length>0)filled++;
  if(changed){
   try{Write(path,json.Serialize(prof));}catch{AfSay("档案写入失败："+path);}
  }
  return prof;
 }

 static string AfBrief(object v){
  if(v==null)return "";
  if(v is string)return ((string)v).Trim();
  if(v is bool)return ((bool)v)?"是":"否";
  if(v is Dictionary<string,object>){
   var d=(Dictionary<string,object>)v;return "共 "+d.Count+" 项";
  }
  var arr=v as IEnumerable;
  if(arr!=null&&!(v is string)){
   var list=new List<string>();
   foreach(var o in arr)list.Add(AfBrief(o));
   list=list.Where(x=>x.Length>0).ToList();
   return "共 "+list.Count+" 项"+((list.Count>0&&list.Count<=6)?"："+String.Join("；",list.Take(6)):"");
  }
  string s=Convert.ToString(v);
  if(s.Length>0)s=s.Trim();return s;
 }
 static string AfReportSummary(string path){
  if(String.IsNullOrEmpty(path)||!File.Exists(path))return "";
  try{
   var d=json.Deserialize<Dictionary<string,object>>(Read(path));
   if(d==null)return "";
   var sb=new StringBuilder();
   string[] keys={"页面标题","url","技术栈","控件总数","可自动填","映射命中（计划写入）","实际写入","回读","待手填或核对","需你核对","需人工接手","已跳过（不覆盖/断点）","清单兜底","人工门","页面语境拦截","超时降级","附件结果","断点状态"};
   foreach(string k in keys){
    if(!d.ContainsKey(k))continue;
    string s=AfBrief(d[k]);if(s.Length==0)continue;
    sb.AppendLine(k+"："+(s.Length>400?s.Substring(0,400)+"…":s));
   }
   return sb.ToString().Trim();
  }catch(Exception ex){return "（报告读取失败："+ex.Message+"）";}
 }

 static object AfCheck(){
  string py=AfPick(false);
  bool pw=py!=""&&AfHasPlaywright(py);
  bool skill=File.Exists(AfApplyRun());
  bool sheet=File.Exists(AfManualScript())&&File.Exists(AfSheetScript());
  int profile=0;
  bool hasProfile=File.Exists(AfProfileFile());
  if(hasProfile){try{var d=json.Deserialize<Dictionary<string,object>>(Read(AfProfileFile()));if(d!=null)foreach(var kv in d)if(kv.Value!=null&&Convert.ToString(kv.Value).Trim().Length>0)profile++;}catch{}}
  int wb=0;
  try{
   var st=AfState();
   if(st!=null&&st.ContainsKey("mine")){
    var mine=st["mine"] as Dictionary<string,object>;
    if(mine!=null&&mine.ContainsKey("profile")){
     var p=mine["profile"] as Dictionary<string,object>;
     if(p!=null)foreach(var kv in p)if(kv.Value!=null&&Convert.ToString(kv.Value).Trim().Length>0)wb++;
    }
   }
  }catch{}
  bool builtin=py!=""&&py.Equals(AfRuntimePy(),StringComparison.OrdinalIgnoreCase);
  lock(afSync){return new{python=py,playwright=pw,builtin=builtin,skill=skill,sheet=sheet,edge=AfHasEdge(),profile=profile,hasProfile=hasProfile,workProfile=wb,busy=afBusy,installing=afInstalling,kind=afKind,stage=afStage,code=afCode,log=afLog,job=afJob,shot=afShot,report=afReport,workdir=AfWork()};}
 }

 static string AfStart(string kind,string jobId){
  lock(afSync){
   if(afBusy||afInstalling)throw new Exception("已有任务在运行，请等它结束。");
   afLog="";afStage="";afCode="";afShot="";afReport="";afJob=jobId??"";afKind=kind;
   if(kind=="install")afInstalling=true;else afBusy=true;
  }
  Task.Run(()=>{
   try{AfWorkflow(kind,jobId);}
   catch(Exception ex){AfSay("出错："+ex.Message);AfSet(ex.Message);lock(afSync){afCode="error";}}
   finally{lock(afSync){afBusy=false;afInstalling=false;}}
  });
  return kind;
 }

 static void AfWorkflow(string kind,string jobId){
  Directory.CreateDirectory(AfWork());
  if(kind=="install"){
   string py=AfPick(false);
   if(py=="")throw new Exception("未找到 Python 解释器，无法安装填表依赖。");
   if(py.Equals(AfRuntimePy(),StringComparison.OrdinalIgnoreCase)){lock(afSync){afCode="0";}AfSet("正在使用工作台内置运行环境，无需安装。");return;}
   AfSet("正在安装填表依赖：pip install playwright（只装库，不下载浏览器内核）…");
   string o;int c=AfExec(py,"-m pip install playwright",AfWork(),600000,true,out o);
   lock(afSync){afCode=c.ToString();}
   AfSet(c==0?"填表依赖安装完成，可以点「自动填写」了。":"依赖安装未完成（退出码 "+c+"），请看下方输出。");
   return;
  }
  if(!File.Exists(AfApplyRun()))throw new Exception("还没有安装 LYSKILL-apply 技能。请先到「连接与设置 → 导入考生版 ZIP」。");
  string py2=AfPick(false);
  if(py2=="")throw new Exception("未找到 Python 解释器。");
  if(kind=="prepare"){
   AfSet("正在打开专属登录浏览器…");
   string o;int c=AfExec(py2,AfQ(AfApplyRun())+" --prepare-only --recover",AfWork(),180000,true,out o);
   lock(afSync){afCode=c.ToString();}
   if(c==0){
    try{string co,ro,u,cv2,md;AfFindJob(jobId,out co,out ro,out u,out cv2,out md);if(u!="")AfCdpOpen(u);}catch{}
   }
   AfSet(c==0?"登录浏览器已打开，并已尝试打开本岗位官网（若窗口空白，请把岗位链接粘到地址栏）。登录并核对岗位页后，回工作台点「自动填写」。":"打开登录浏览器失败（退出码 "+c+"），请看下方输出。");
   return;
  }
  string company,role,url,cv,mode;
  AfFindJob(jobId,out company,out role,out url,out cv,out mode);
  if(kind=="run"){
   if(String.IsNullOrEmpty(url)||url.IndexOf("http",StringComparison.OrdinalIgnoreCase)!=0)throw new Exception("这个岗位还没有官网链接，请先在岗位详情里补全。");
   string py=AfPick(true);
   if(py=="")throw new Exception("还没有安装填表依赖（playwright）。请先点「安装填表依赖」。");
   int filled;bool created;AfProfileMerge(out filled,out created);
   if(created)AfSay("已用「我的资料」建立本机档案，共 "+filled+" 项有值。要填更多字段，请打开档案文件补全。");
   string stamp=DateTime.Now.ToString("yyyyMMdd-HHmmss");
   string report=Path.Combine(AfWork(),"填表报告_"+stamp+".json");
   string shot="已填_"+stamp+".png";
   string args=AfQ(AfApplyRun())+" --url "+AfQ(url)+" --profile "+AfQ(AfProfileFile())+" --workdir "+AfQ(AfWork())+" --company "+AfQ(company)+" --job "+AfQ(role)+" --student --out "+AfQ(report)+" --screenshot "+AfQ(shot)+" --recover";
   AfSet("正在接管登录浏览器并按档案填表（最多 10 分钟）…");
   string o;int c=AfExec(py,args,AfWork(),600000,true,out o);
   lock(afSync){afCode=c.ToString();afShot="";afReport="";}
   string[] cands={Path.Combine(AfWork(),"_截图",shot),Path.Combine(AfWork(),shot)};
   foreach(string p2 in cands)if(File.Exists(p2)){lock(afSync){afShot=p2;break;}}
   string summary=AfReportSummary(report);
   if(summary.Length>0){AfSay("—— 报告摘要 ——");AfSay(summary);lock(afSync){afReport=summary;}}
   AfSet(c==0?"已填完并停在提交前。请到登录浏览器窗口核对，提交由本人完成。":"未完成（退出码 "+c+"）。看下方输出。");
   return;
  }
  if(kind=="sheet"){
   if(!File.Exists(AfManualScript())||!File.Exists(AfSheetScript()))throw new Exception("还没有安装 LYSKILL-apply 技能。请先导入考生版 ZIP。");
   int filled;bool created;AfProfileMerge(out filled,out created);
   AfSet("正在生成《网申待填清单》…");
   string a1="--profile "+AfQ(AfProfileFile())+" --company "+AfQ(company)+" --job "+AfQ(role)+" --workdir "+AfQ(AfWork());
   if(!String.IsNullOrEmpty(url))a1+=" --url "+AfQ(url);
   string o;int c=AfExec(py2,AfQ(AfManualScript())+" "+a1,AfWork(),180000,true,out o);
   string md=null;
   try{md=Directory.GetFiles(AfWork(),"网申填写清单*.md").OrderByDescending(f=>File.GetLastWriteTime(f)).FirstOrDefault();}catch{}
   if(c!=0||md==null){lock(afSync){afCode=c.ToString();}AfSet("清单生成失败（退出码 "+c+"），请看下方输出。");return;}
   string html=AfSheetHtml();
   int c2=AfExec(py2,AfQ(AfSheetScript())+" --md "+AfQ(md)+" --out "+AfQ(html)+" --profile "+AfQ(AfProfileFile())+" --force",AfWork(),120000,true,out o);
   lock(afSync){afCode=c2.ToString();}
   if(c2==0&&File.Exists(html)){
    try{Process.Start(new ProcessStartInfo(html){UseShellExecute=true});}catch{}
    AfSet("《网申填写清单》已生成并打开：按分类折叠、可搜索，每项都能单独「复制」；填完回这里点「本人已提交」。");
   }else AfSet("清单已生成（"+Path.GetFileName(md)+"），交互页生成失败（退出码 "+c2+"）。");
   return;
  }
  throw new Exception("未识别任务");
 }
}
