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
  if(where==3)return Path.Combine(SyncLocate(),"求职材料");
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
  // 0.4.70 · 第 4 个来源：考生工作目录 求职材料/（AGENT / LYSKILL 产出定制简历的地方，30 天内）
  try{
   string cw=AfResumeRoot(3);var cut=DateTime.Now.AddDays(-30);
   if(!String.IsNullOrEmpty(cw)&&Directory.Exists(cw)){
    foreach(var f in new DirectoryInfo(cw).EnumerateFiles().Where(x=>AfResumeFile(x,true)&&x.LastWriteTime>=cut).OrderByDescending(x=>x.LastWriteTimeUtc).Take(10)){
     if(!seen.Add(f.FullName))continue;
     list.Add(new{name=f.Name,where=3,size=f.Length,time=f.LastWriteTime.ToString("yyyy-MM-dd HH:mm"),dir="求职材料"});
    }
   }
  }catch{}
  return list.ToArray();
 }
 // 0.4.70 · 新简历收件箱：列 求职材料/定制简历_*（.md/.docx/.pdf），按修改时间倒序
 object AfResumeInbox(){
  var list=new List<object>();
  try{
   string cw=AfResumeRoot(3);
   if(String.IsNullOrEmpty(cw)||!Directory.Exists(cw))return list.ToArray();
   foreach(var f in new DirectoryInfo(cw).EnumerateFiles().Where(x=>x.Name.StartsWith("定制简历")&&Regex.IsMatch(x.Extension,@"^\.(md|docx|pdf)$",RegexOptions.IgnoreCase)&&x.Length>200).OrderByDescending(x=>x.LastWriteTimeUtc).Take(20)){
    list.Add(new{name=f.Name,size=f.Length,time=f.LastWriteTime.ToString("yyyy-MM-dd HH:mm"),mtime=new DateTimeOffset(f.LastWriteTime).ToUnixTimeMilliseconds()});
   }
  }catch{}
  return list.ToArray();
 }
 // 0.4.70 · 把工作台里选中的底稿写 md 到 求职材料/_工作台底稿/，供考生的 AGENT 直接读
 object AfBaseFile(string s){
  var d=json.Deserialize<Dictionary<string,object>>(s);
  if(d==null)throw new Exception("参数不正确。");
  string name=d.ContainsKey("name")?Convert.ToString(d["name"]??""):"";
  string text=d.ContainsKey("text")?Convert.ToString(d["text"]??""):"";
  name=Path.GetFileName(name??"").Trim();
  if(name==""||name.IndexOfAny(new[]{'/','\\'})>=0||name.Contains(".."))throw new Exception("文件名不正确。");
  if(!name.EndsWith(".md",StringComparison.OrdinalIgnoreCase))name+=".md";
  string wd=SyncLocate();
  if(String.IsNullOrEmpty(wd)||!Directory.Exists(wd))throw new Exception("找不到考生工作目录，请先在「连接与设置」绑定。");
  string baseDir=Path.Combine(wd,"求职材料");
  string dir=Path.Combine(baseDir,"_工作台底稿");
  Directory.CreateDirectory(dir);
  string path=Path.Combine(dir,name);
  File.WriteAllText(path,text??"",new System.Text.UTF8Encoding(false));
  return new{path=path,dir=baseDir+Path.DirectorySeparatorChar};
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
 // ── 0.4.55 双向同步：唯一真源根 = LYSKILL 考生工作目录（手册口径：桌面「我的工作目录」，按锚点定位） ──
 static string SyncWorkdir(){
  string f=Path.Combine(data,"考生工作目录.txt");
  string b="";try{if(File.Exists(f))b=Read(f).Trim();}catch{}
  return b.Length>2&&Directory.Exists(b)?b:"";
 }
 static string SyncLocate(){
  string bound=SyncWorkdir();if(bound!="")return bound;
  string desktop=Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
  string guess=Path.Combine(desktop,"我的工作目录");
  if(Directory.Exists(guess)&&(File.Exists(Path.Combine(guess,"lyskill-root.md"))||Directory.Exists(Path.Combine(guess,"求职材料"))))return guess;
  try{
   string[] idx=Directory.GetFiles(desktop,"LYSKILL-考生索引.md",SearchOption.AllDirectories);
   foreach(string x in idx){
    if(x.Contains("\\_归档\\")||x.Contains("\\_沙盒")||x.Contains("\\.workbuddy\\"))continue;
    foreach(string line in Read(x).Split('\n')){
     if(!line.StartsWith("|"))continue;
     string[] cols=line.Split('|');if(cols.Length<4)continue;
     string p=cols[2].Trim();if(p.Length>2&&Directory.Exists(p))return p;
    }
   }
  }catch{}
  return guess;
 }
 // 0.4.63 · 运行态根：有状态根（工作台本机数据）时 _同步 / _运行状态 落那，考生目录只留考生会打开的文件
 static string StateRootOf(string wd){
  try{
   string f=Path.Combine(wd,"lyskill-root.md");
   if(File.Exists(f))foreach(string ln in File.ReadAllLines(f,utf)){
    string s=ln.Trim();
    if(s.StartsWith("状态根")){
     string v=s.Substring(3).TrimStart(':','：',' ','\t').Trim();
     if(v.Length>2&&Directory.Exists(v))return v;
    }
   }
  }catch{}
  return wd;
 }
 static string SyncEventFile(string wd){return Path.Combine(StateRootOf(wd),"_同步","events.jsonl");}
 static string EnsureStateAnchor(){
  string wd=SyncLocate();if(!Directory.Exists(wd))return "";
  string root=Path.GetFullPath(home);
  try{
   string f=Path.Combine(wd,"lyskill-root.md");
   string txt=File.Exists(f)?Read(f):"# LYSKILL 考生工作目录标记\r\n考生: （未填）\r\n建根日期: "+DateTime.Now.ToString("yyyy-MM-dd")+"\r\n";
   var lines=txt.Replace("\r","").Split('\n').ToList();
   int idx=lines.FindIndex(x=>x.Trim().StartsWith("状态根"));
   string want="状态根: "+root.Replace('\\','/');
   bool changed=false;
   if(idx>=0){if(lines[idx].Trim()!=want){lines[idx]=want;changed=true;}}
   else{while(lines.Count>0&&lines[lines.Count-1].Trim()=="")lines.RemoveAt(lines.Count-1);lines.Add(want);lines.Add("");changed=true;}
   if(changed){try{File.WriteAllText(f,String.Join("\r\n",lines),utf);}catch{}}
  }catch{}
  foreach(string sub in new[]{"_运行状态","_同步"}){
   try{
    string src=Path.Combine(wd,sub);if(!Directory.Exists(src))continue;
    string dst=Path.Combine(root,sub);if(Directory.Exists(dst))continue;
    Directory.CreateDirectory(root);Directory.Move(src,dst);
   }catch{}
  }
  return root;
 }
 static string SyncSha(string p){
  try{using(var sha=System.Security.Cryptography.SHA256.Create())using(var st=File.OpenRead(p))return BitConverter.ToString(sha.ComputeHash(st)).Replace("-","").ToLowerInvariant();}catch{return "";}
 }
 static void SyncAppend(string wd,string origin,string skill,string artifact,string path){
  try{
   Directory.CreateDirectory(Path.GetDirectoryName(SyncEventFile(wd)));
   var rec=new Dictionary<string,object>{{"ts",DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss")},{"origin",origin},{"skill",skill},{"artifact",artifact},{"path",path},{"sha256",File.Exists(path)?SyncSha(path):""},{"version","0.4.55"}};
   File.AppendAllText(SyncEventFile(wd),json.Serialize(rec)+"\r\n",utf);
  }catch{}
 }
 static object SyncPull(){
  string wd=SyncLocate();if(!Directory.Exists(wd))return new{ok=false,workdir=wd,reason="未找到考生工作目录"};
  string prof=Path.Combine(wd,"我的画像.md"),cards=Path.Combine(wd,"岗位方向卡.json"),ledger=Path.Combine(wd,"我的投递.csv"),mats=Path.Combine(wd,"素材池.md"),ev=SyncEventFile(wd);
  string dailyP=Path.Combine(wd,"我的日报.md");if(!File.Exists(dailyP)){string altP=Path.Combine(wd,"每日校招汇总.md");if(File.Exists(altP))dailyP=altP;}
  var cvs=new List<object>();
  try{string cd=Path.Combine(wd,"求职材料");if(Directory.Exists(cd))foreach(var f in Directory.GetFiles(cd).OrderByDescending(x=>File.GetLastWriteTimeUtc(x)).Take(30))cvs.Add(new{name=Path.GetFileName(f),path=f,sha256=SyncSha(f)});}catch{}
  var events=new List<object>();
  try{if(File.Exists(ev))foreach(string line in File.ReadAllLines(ev,utf).Reverse().Take(40).Reverse())if(line.Trim().Length>0)events.Add(json.DeserializeObject(line));}catch{}
  var coach=new List<object>();
  try{string cd=Path.Combine(wd,"求职材料");if(Directory.Exists(cd))foreach(var f in Directory.GetFiles(cd)){
   string nm=Path.GetFileName(f);
   if(nm.StartsWith("学员卡_")||nm.StartsWith("训练单_")||nm.StartsWith("AI面带练记录_")){
    string tx=Read(f);if(tx.Length>24000)tx=tx.Substring(0,24000);
    string stem=Path.GetFileNameWithoutExtension(nm);int us=stem.IndexOf('_');
    coach.Add(new{name=nm,kind=us>=0?stem.Substring(0,us):stem,dir=us>=0?stem.Substring(us+1):"",text=tx,sha256=SyncSha(f),mtime=File.GetLastWriteTime(f).ToString("yyyy-MM-dd HH:mm")});
   }
  }}catch{}
  return new{ok=true,workdir=wd,profile=File.Exists(prof)?Read(prof):"",cards=File.Exists(cards)?Read(cards):"",materials=File.Exists(mats)?Read(mats):"",ledger=File.Exists(ledger)?Read(ledger):"",daily=File.Exists(dailyP)?Read(dailyP):"",cvs=cvs,coach=coach,events=events,eventsSha=File.Exists(ev)?SyncSha(ev):""};
 }
 static object SyncPush(string body){
  string wd=SyncLocate();if(!Directory.Exists(wd))return new{ok=false,workdir=wd,reason="未找到考生工作目录，请先绑定"};
  var d=json.Deserialize<Dictionary<string,object>>(body??"");if(d==null)throw new Exception("同步内容不是有效对象。");
  string prof=Path.Combine(wd,"我的画像.md");
  string old=File.Exists(prof)?Read(prof):"";
  var lines=old.Split(new[]{'\r','\n'},StringSplitOptions.RemoveEmptyEntries).ToList();
  int changed=0;
  foreach(var kv in d){
   string k=Convert.ToString(kv.Key),v=Convert.ToString(kv.Value??"").Replace("\r"," ").Replace("\n"," ");
   if(String.IsNullOrWhiteSpace(k)||k=="dir"||k.EndsWith(".json")||k.EndsWith(".md"))continue;
   string prefix=k+"：";int idx=lines.FindIndex(x=>x.StartsWith(prefix)||x.StartsWith(k+":"));
   if(idx>=0){if(lines[idx]!=prefix+v){lines[idx]=prefix+v;changed++;}}
   else{lines.Add(prefix+v);changed++;}
  }
  if(changed>0){
   if(File.Exists(prof)){try{File.Copy(prof,prof+".bak-"+DateTime.Now.ToString("yyyyMMdd-HHmmss"),false);}catch{}}
   Write(prof,String.Join("\r\n",lines)+"\r\n");SyncAppend(wd,"workbench","LYCampus","画像写回",prof);
  }
  string mirror=Path.Combine(data,"定位成果");Directory.CreateDirectory(mirror);
  try{Write(Path.Combine(mirror,"我的画像.md"),File.Exists(prof)?Read(prof):"");}catch{}
  foreach(string fn in new[]{"岗位方向卡.json","素材池.md"}){
   if(!d.ContainsKey(fn))continue;
   string p=Path.Combine(wd,fn),val=Convert.ToString(d[fn]??"");
   if(p!=Path.Combine(mirror,fn)){Write(p,val);Write(Path.Combine(mirror,fn),val);}
   SyncAppend(wd,"workbench","LYCampus",fn,p);
  }
  return new{ok=true,workdir=wd,changed=changed};
 }
 // 0.4.67 · 投递看板改完自动回写《我的投递.csv》（17 列台账）：先备份旧文件再写，并记同步事件
 static object LedgerPush(string body){
  string wd=SyncLocate();if(!Directory.Exists(wd))return new{ok=false,reason="未找到考生工作目录"};
  string csv=body??"";
  if(csv.Length>3000000)throw new Exception("台账内容过大（上限 3 MB）。");
  string ledger=Path.Combine(wd,"我的投递.csv");
  if(File.Exists(ledger)){try{File.Copy(ledger,ledger+".bak-"+DateTime.Now.ToString("yyyyMMdd-HHmmss"),true);}catch{}}
  Write(ledger,csv);
  SyncAppend(wd,"workbench","LYCampus","我的投递.csv",ledger);
  return new{ok=true,path=ledger,bytes=System.Text.Encoding.UTF8.GetByteCount(csv)};
 }
 static object SyncBind(string p){
  string wd=(p??"").Trim();if(wd.Length<2||!Directory.Exists(wd))throw new Exception("请选择存在的考生工作目录。");
  Write(Path.Combine(data,"考生工作目录.txt"),wd);
  EnsureStateAnchor();
  return SyncPull();
 }
 static object SyncDaily(){
  string wd=SyncLocate();if(!Directory.Exists(wd))return new{ok=false,workdir=wd,reason="未找到考生工作目录"};
  string[] cands={Path.Combine(wd,"我的日报.md"),Path.Combine(wd,"每日校招汇总.md")};
  string p="";foreach(string x in cands)if(File.Exists(x)){p=x;break;}
  return new{ok=true,workdir=wd,path=p,text=p!=""?Read(p):"",sha256=p!=""?SyncSha(p):""};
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
 static string AfSkillDir(){return SkillFind("LYSKILL-apply")??Path.Combine(SkillRoot(),"LYSKILL-apply");}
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
   string raDir=SkillFind("resume-autofill-agent")??Path.Combine(SkillRoot(),"resume-autofill-agent");
   string tpl=Path.Combine(raDir,"assets","candidate-profile-template.json");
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

 // 0.4.57 · 用报告「规则库未命中」字段标签调 API 生成补充映射表（只送标签，真值仍本机注入）
 // 0.4.62 修两点：① 模型返回键名须在「本机档案键 ∪ 基础表键」内，否则拒收并计数 ② 历次补充累积合并，不再每轮覆盖
 static int apiMapNew=0,apiMapTotal=0,apiMapRej=0;
 static string ApiNorm(string s){
  if(String.IsNullOrEmpty(s))return "";
  string t=System.Text.RegularExpressions.Regex.Replace(s,"[*＊：:]","");
  t=System.Text.RegularExpressions.Regex.Replace(t,"[-－]","");
  t=System.Text.RegularExpressions.Regex.Replace(t,"[（(][^）)]*[)）]","");
  t=System.Text.RegularExpressions.Regex.Replace(t,@"[\s　]+","");
  return t.ToLowerInvariant();
 }
 static HashSet<string> AfProfileKeys(){
  var ks=new HashSet<string>();
  try{
   if(File.Exists(AfProfileFile())){
    var d=json.Deserialize<Dictionary<string,object>>(Read(AfProfileFile()));
    if(d!=null)foreach(var kv in d){string k=Convert.ToString(kv.Key);if(k.Length>0&&!k.StartsWith("_"))ks.Add(k);}
   }
  }catch{}
  return ks;
 }
 static string ApiBuildTable(string report){
  apiMapNew=0;apiMapTotal=0;apiMapRej=0;
  if(!ApiEnabled()||String.IsNullOrEmpty(report)||!File.Exists(report))return "";
  try{
   var d=json.Deserialize<Dictionary<string,object>>(Read(report));
   var miss=d!=null&&d.ContainsKey("规则库未命中")?d["规则库未命中"] as object[]:null;
   var labels=new List<string>();
   if(miss!=null)foreach(var m in miss){string sv=Convert.ToString(m);if(sv.Length>=2&&sv.Length<=80&&!labels.Contains(sv))labels.Add(sv);}
   if(labels.Count==0)return "";
   string baseTable=Path.Combine(AfSkillDir(),"assets","字段映射_通用.json");
   var tbl=File.Exists(baseTable)?json.Deserialize<Dictionary<string,object>>(Read(baseTable)):null;
   if(tbl==null)tbl=new Dictionary<string,object>();
   var baseFields=new List<object>();
   if(tbl.ContainsKey("fields")&&tbl["fields"] is object[])baseFields.AddRange((object[])tbl["fields"]);
   var baseLabelIdx=new Dictionary<string,string>();
   var valid=AfProfileKeys();
   foreach(var it in baseFields){
    var m=it as Dictionary<string,object>;if(m==null)continue;
    string ky=m.ContainsKey("键")?Convert.ToString(m["键"]):"";
    if(ky.Length>0)valid.Add(ky);
    var tg=m.ContainsKey("标签")?m["标签"] as object[]:null;
    if(tg!=null)foreach(var t in tg){string n=ApiNorm(Convert.ToString(t));if(n.Length>0&&ky.Length>0&&!baseLabelIdx.ContainsKey(n))baseLabelIdx[n]=ky;}
   }
   if(valid.Count==0)return "";
   string outp=Path.Combine(AfWork(),"字段映射_模型补充.json");
   // 继承上一轮已采纳的模型补充（基础表标签索引里没有的才算补充）
   var merged=new Dictionary<string,string>();
   var mergedNorm=new HashSet<string>();
   if(File.Exists(outp)){
    try{
     var old=json.Deserialize<Dictionary<string,object>>(Read(outp));
     var of=old!=null&&old.ContainsKey("fields")?old["fields"] as object[]:null;
     if(of!=null)foreach(var it in of){
      var m=it as Dictionary<string,object>;if(m==null)continue;
      string ky=m.ContainsKey("键")?Convert.ToString(m["键"]):"";
      if(ky.Length==0||!valid.Contains(ky))continue;
      var tg=m.ContainsKey("标签")?m["标签"] as object[]:null;
      if(tg==null)continue;
      foreach(var t in tg){
       string lb=Convert.ToString(t);string n=ApiNorm(lb);
       if(lb.Length<2||lb.Length>80||n.Length==0)continue;
       if(baseLabelIdx.ContainsKey(n)||mergedNorm.Contains(n))continue;
       merged[lb]=ky;mergedNorm.Add(n);
      }
     }
    }catch{}
   }
   int priorCount=merged.Count;
   // 只把「基础表和历史补充里都没有的新标签」发给模型（避免每轮重复请求）
   var fresh=new List<string>();
   foreach(var lb in labels){
    string n=ApiNorm(lb);
    if(n.Length==0||baseLabelIdx.ContainsKey(n)||mergedNorm.Contains(n))continue;
    fresh.Add(lb);
   }
   int rej=0;string map="";
   if(fresh.Count>0)map=ApiMapJson(fresh,valid,out rej);
   apiMapRej=rej;
   if(!String.IsNullOrEmpty(map)){
    var mp=json.Deserialize<Dictionary<string,string>>(map);
    if(mp!=null)foreach(var kv in mp){
     string n=ApiNorm(kv.Key);
     if(n.Length==0||baseLabelIdx.ContainsKey(n)||mergedNorm.Contains(n))continue;
     if(String.IsNullOrEmpty(kv.Value)||!valid.Contains(kv.Value))continue;
     merged[kv.Key]=kv.Value;mergedNorm.Add(n);
    }
   }
   if(merged.Count==0)return "";
   apiMapTotal=merged.Count;apiMapNew=merged.Count-priorCount;
   // 组装：基础表全量 + 模型补充（同键则并入标签，否则新建条目）
   var rebuilt=new List<Dictionary<string,object>>();
   foreach(var it in baseFields){
    var m=it as Dictionary<string,object>;if(m==null)continue;
    var copy=new Dictionary<string,object>();
    foreach(var kv in m)copy[kv.Key]=kv.Value;
    rebuilt.Add(copy);
   }
   foreach(var kv in merged){
    string lb=kv.Key,ky=kv.Value;
    if(ky==null||ky.Length==0)continue;
    bool put=false;
    foreach(var f in rebuilt){
     if(!f.ContainsKey("键")||Convert.ToString(f["键"])!=ky)continue;
     var cur=f.ContainsKey("标签")?f["标签"] as object[]:null;
     var lst=new List<object>();if(cur!=null)lst.AddRange(cur);
     bool dup=false;foreach(var x in lst)if(ApiNorm(Convert.ToString(x))==ApiNorm(lb))dup=true;
     if(!dup)lst.Add(lb);
     f["标签"]=lst.ToArray();put=true;break;
    }
    if(!put)rebuilt.Add(new Dictionary<string,object>{{"键",ky},{"标签",new object[]{lb}},{"类型","文本"},{"必填",false},{"来源","模型补充"}});
   }
   tbl["fields"]=rebuilt.ToArray();
   Write(outp,json.Serialize(tbl));
   return outp;
  }catch{return "";}
 }
 static string AfBridge(){try{string ra=SkillFind("resume-autofill-agent")??Path.Combine(SkillRoot(),"resume-autofill-agent");return Path.Combine(ra,"scripts","browser-bridge","browser_bridge.js");}catch{return "";}}
 static string AfGates(){return Path.Combine(AfSkillDir(),"scripts","apply_gates.py");}
 // 0.4.73 · G0 未放行时的人话提示：缺什么 / 去哪里 / 怎么做（读 apply_gates.py 输出里的硬闸行）
 static string AfGateHint(string go){
  string s=go??"";var items=new List<string>();
  if(s.IndexOf("硬闸Ⅰ")>=0||s.IndexOf("无可选简历")>=0)items.Add("缺简历 —— 考生工作目录「求职材料」里没有简历（也没有 版本清单.md）。\n   去哪做：工作台「技能库 → LYSKILL-resume」跑一版简历定稿（会写进 求职材料/），或把已有简历（PDF / DOCX / MD）放进 求职材料/");
  if(s.IndexOf("硬闸Ⅲ")>=0||s.IndexOf("本机档案未建")>=0)items.Add("缺本机档案 —— 求职材料/本机档案.json 不存在或没填值。\n   去哪做：工作台「我的资料」把必填项填好并保存（工作台会自动同步到 求职材料/本机档案.json）");
  if(s.IndexOf("硬闸Ⅳ")>=0||s.IndexOf("数字核对回执")>=0)items.Add("缺数字核对回执 —— 求职材料/数字核对清单_回执.md 没有。\n   去哪做：到 LYSKILL-resume 的数字核对环节逐条核对并导出回执，把 数字核对清单_回执.md 放进 求职材料/");
  if(s.IndexOf("硬闸Ⅱ")>=0||s.IndexOf("志愿额度")>=0)items.Add("志愿额度不够 —— 该企业投递次数已到上限。\n   去哪做：换一个岗位，或核对简章里的限投说明");
  if(items.Count==0)return "G0 未放行（上方关卡卡写了原因）。补齐后重试。";
  var sb=new StringBuilder();
  sb.Append("G0 未放行，缺 ").Append(items.Count).Append(" 项：");
  for(int i=0;i<items.Count;i++)sb.Append("\n").Append(i+1).Append(". ").Append(items[i]);
  sb.Append("\n补齐后点「① 打开登录浏览器」重试。");
  return sb.ToString();
 }
 // 0.4.56 · G3/G4 回写 apply_gates.py（G0 仍只由 --prep 产出，禁止 --mark G0）
 static object AfGateMark(string s){
  string[] p=(s??"").Split('|');if(p.Length<3)return new{ok=false,reason="参数不足"};
  string gate=p[0].Trim().ToUpperInvariant(),jobId=p[1].Trim(),result=p[2].Trim();
  if(gate!="G3"&&gate!="G4")return new{ok=false,reason="只允许 G3/G4"};
  if(result!="pass"&&result!="wait"&&result!="fail")return new{ok=false,reason="结果无效"};
  string gates=AfGates();if(!File.Exists(gates))return new{ok=false,reason="未安装 apply_gates.py"};
  string wd=SyncLocate();if(!Directory.Exists(wd))return new{ok=false,reason="未找到考生工作目录"};
  string py=AfPick(false);if(py=="")return new{ok=false,reason="未找到 Python 解释器"};
  string co,ro,u,cv,md;AfFindJob(jobId,out co,out ro,out u,out cv,out md);
  string args=AfQ(gates)+" --mark "+gate+" --result "+result+" --workdir "+AfQ(wd)+" --company "+AfQ(co)+" --job "+AfQ(ro)+" --note "+AfQ("工作台登记");
  string o;int c=AfExec(py,args,AfWork(),60000,false,out o);
  return new{ok=c==0,code=c,log=o.Length>600?o.Substring(o.Length-600):o};
 }
 static object AfCheck(){
  string py=AfPick(false);
  bool pw=py!=""&&AfHasPlaywright(py);
  bool skill=File.Exists(AfApplyRun());
  bool bridge=File.Exists(AfBridge())&&Find("node")!="";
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
  lock(afSync){return new{python=py,playwright=pw,builtin=builtin,skill=skill,bridge=bridge,sheet=sheet,edge=AfHasEdge(),profile=profile,hasProfile=hasProfile,workProfile=wb,busy=afBusy,installing=afInstalling,kind=afKind,stage=afStage,code=afCode,log=afLog,job=afJob,shot=afShot,report=afReport,workdir=AfWork()};}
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
   string co,ro,u,cv2,md;AfFindJob(jobId,out co,out ro,out u,out cv2,out md);
   // 0.4.56 · G0 静默预备：apply_gates.py --prep 产出放行，拦下则真停（禁止 --mark G0 伪造放行）
   string wd=SyncLocate();
   if(!Directory.Exists(wd))throw new Exception("未找到考生工作目录，请先在「连接与设置 → 绑定考生工作目录」绑定。");
   // 0.4.73 · G0 查的是考生工作目录 求职材料/本机档案.json；把工作台「我的资料」的档案先同步过去（较新才覆盖）
   try{string ap=AfProfileFile();if(File.Exists(ap)){string wp=Path.Combine(wd,"求职材料","本机档案.json");Directory.CreateDirectory(Path.GetDirectoryName(wp));if(!File.Exists(wp)||File.GetLastWriteTimeUtc(ap)>File.GetLastWriteTimeUtc(wp))File.Copy(ap,wp,true);}}catch{}
   string gates=AfGates();
   if(File.Exists(gates)){
    AfSet("正在做 G0 静默预备（简历版本 / 志愿额度 / 数字核对回执 / 资格预筛）…");
    string gargs=AfQ(gates)+" --prep --workdir "+AfQ(wd)+" --company "+AfQ(co)+" --job "+AfQ(ro);
    if(!String.IsNullOrEmpty(u))gargs+=" --url "+AfQ(u);
    string go;int gc=AfExec(py2,gargs,AfWork(),180000,true,out go);
    if(gc!=0){
     lock(afSync){afCode=gc.ToString();}
     AfSay(go.Length>4000?go.Substring(go.Length-4000):go);
     AfSet(gc==3?AfGateHint(go):"G0 静默预备未完成（退出码 "+gc+"）。");
     return;
    }
    AfSay("G0 静默预备放行。");
   }
   AfSet("正在打开专属登录浏览器…");
   string o;int c=AfExec(py2,AfQ(AfApplyRun())+" --prepare-only --recover",AfWork(),180000,true,out o);
   lock(afSync){afCode=c.ToString();}
   if(c==0&&!String.IsNullOrEmpty(u)){try{AfCdpOpen(u);}catch{}}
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
   string extraTable=Path.Combine(AfWork(),"字段映射_模型补充.json");
   if(!File.Exists(extraTable))extraTable="";
   if(extraTable!="")args+=" --table "+AfQ(extraTable);
   AfSet("正在接管登录浏览器并按档案填表（最多 10 分钟）…");
   string o;int c=AfExec(py,args,AfWork(),600000,true,out o);
   lock(afSync){afCode=c.ToString();afShot="";afReport="";}
   string[] cands={Path.Combine(AfWork(),"_截图",shot),Path.Combine(AfWork(),shot)};
   foreach(string p2 in cands)if(File.Exists(p2)){lock(afSync){afShot=p2;break;}}
   string summary=AfReportSummary(report);
   if(summary.Length>0){AfSay("—— 报告摘要 ——");AfSay(summary);lock(afSync){afReport=summary;}}
   string built=ApiBuildTable(report);
   if(built!=""&&apiMapNew>0)AfSay(("已用大模型 API 生成键名映射建议：本轮新增 "+apiMapNew+" 条，累计 "+apiMapTotal+" 条"+(apiMapRej>0?"（模型给出、但不在本机档案键名里的 "+apiMapRej+" 条已拒绝）":"")+"。只送字段标签，值仍从本机档案读取。再点一次「自动填写」即可应用；提交由本人完成。"));
   AfSet(c==0?(built!=""&&apiMapNew>0?"已填完并停在提交前，并新增 "+apiMapNew+" 条 API 映射建议（累计 "+apiMapTotal+" 条）：再点一次「自动填写」应用后核对，提交由本人完成。":"已填完并停在提交前。请到登录浏览器窗口核对，提交由本人完成。"):
    c==4?"自动填写未启用（缺少 playwright）。已降级：请点页面上方「打开网申填写清单（手动逐项复制）」照清单填写，提交由本人完成。":
    "未完成（退出码 "+c+"）。自动填写卡住时请点页面上方「打开网申填写清单（手动逐项复制）」降级，不静默重试。");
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
