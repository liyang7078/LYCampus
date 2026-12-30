using System;
using System.IO;
using System.Linq;
using System.Collections.Generic;
using System.IO.Compression;
using System.Text;
using System.Text.RegularExpressions;
using System.Windows.Forms;
partial class LY {
 static string ModulePath(){return Path.Combine(home,"模块说明.json");}
 static string SkillRoot(){return Path.Combine(home,"技能");}
 static string SkillWork(){return Path.Combine(home,"技能工作区");}
 const string SkillSeg=@"^(lyskill-(resume|plan|apply|apply-track|positions|soe-daily|interview|schedule|start|bookshelf|cangjie|papertoexam|zc)|resume-autofill-agent)$";
 static readonly string[] RootFiles={"_门禁总表.md","VERSION","依赖清单.md"};
 // 0.4.65 · 只扫描 LYSKILL 考生版：12 个 LYSKILL 技能 + 辅助填表（resume-autofill-agent）。
 // 外部智能体目录里另装的个人/开发技能（lyskill-plan、lyskill-soe-daily-sandbox、LYSKILL-soe-video 等）不属于考生版，不扫描、不展示。
 static readonly HashSet<string> CampusSkills=new HashSet<string>(StringComparer.OrdinalIgnoreCase){"LYSKILL-apply","LYSKILL-apply-track","LYSKILL-bookshelf","LYSKILL-cangjie","LYSKILL-interview","LYSKILL-papertoexam","LYSKILL-positions","LYSKILL-resume","LYSKILL-schedule","LYSKILL-soe-daily","LYSKILL-start","LYSKILL-zc","resume-autofill-agent"};
 // 0.4.60 · 技能自动扫描：本机导入目录优先，其次只读扫描外部智能体已装目录（不复制、不改动外部文件）；0.4.65 起只认考生版名单
 static string SkillSourceFile(){return Path.Combine(home,"技能扫描目录.txt");}
 static List<string> SkillCustomSources(){
  var list=new List<string>();
  try{if(File.Exists(SkillSourceFile()))foreach(var l in File.ReadAllLines(SkillSourceFile())){string p=l.Trim();if(p.Length>2&&!list.Any(x=>x.Equals(p,StringComparison.OrdinalIgnoreCase)))list.Add(p);}}catch{}
  return list;
 }
 static string SkillOrigin(string root){
  string sr=SkillRoot();
  if(root.Equals(sr,StringComparison.OrdinalIgnoreCase))return "本机导入";
  string prof=Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
  foreach(var pair in new[]{new[]{".workbuddy","WorkBuddy"},new[]{".claude","Claude Code"},new[]{".codex","Codex"},new[]{".gemini","Gemini"},new[]{".agents","Agents"}})
   if(root.StartsWith(Path.Combine(prof,pair[0]),StringComparison.OrdinalIgnoreCase))return pair[1];
  return "自定义目录";
 }
 static List<string> SkillSources(){
  var list=new List<string>();
  var add=new Action<string>(p=>{
   if(String.IsNullOrEmpty(p))return;
   try{p=Path.GetFullPath(p);}catch{return;}
   if(list.Any(x=>x.Equals(p,StringComparison.OrdinalIgnoreCase)))return;
   list.Add(p);
  });
  add(SkillRoot());
  if(lab||IsTestBuild())return list;
  string prof=Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
  foreach(var rel in new[]{".workbuddy",".claude",".codex",".gemini",".agents"})add(Path.Combine(Path.Combine(prof,rel),"skills"));
  foreach(var c in SkillCustomSources())add(c);
  return list;
 }
 static bool SkillNameOk(string name){
  if(String.IsNullOrEmpty(name))return false;
  return CampusSkills.Contains(name);
 }
 static List<KeyValuePair<string,string>> SkillDirs(){
  var seen=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
  var list=new List<KeyValuePair<string,string>>();
  foreach(var root in SkillSources()){
   try{
    if(!Directory.Exists(root))continue;
    foreach(var d in Directory.GetDirectories(root).OrderBy(x=>x,StringComparer.OrdinalIgnoreCase)){
     string n=Path.GetFileName(d);
     if(!SkillNameOk(n))continue;
     if(!File.Exists(Path.Combine(d,"SKILL.md")))continue;
     if(!seen.Add(n))continue;
     list.Add(new KeyValuePair<string,string>(n,d));
    }
   }catch{}
  }
  return list.OrderBy(x=>x.Key,StringComparer.OrdinalIgnoreCase).ToList();
 }
 static string SkillFind(string name){
  if(String.IsNullOrEmpty(name))return null;
  foreach(var root in SkillSources()){
   try{string d=Path.Combine(root,name);if(File.Exists(Path.Combine(d,"SKILL.md")))return d;}catch{}
  }
  return null;
 }
 static string[] SkillList(){return SkillDirs().Select(x=>x.Key).ToArray();}
 static object SkillInfo(){
  var map=new Dictionary<string,object>();
  string localRoot=SkillRoot();
  try{
   foreach(var kv in SkillDirs()){
    string dir=kv.Value,root=Path.GetDirectoryName(dir)??"";
    bool local=root.Equals(localRoot,StringComparison.OrdinalIgnoreCase);
    int n=0;long sz=0;
    if(local){try{foreach(var f in Directory.GetFiles(dir,"*",SearchOption.AllDirectories)){n++;sz+=new FileInfo(f).Length;}}catch{}}
    bool refs=File.Exists(Path.Combine(root,"references","隐私保护红线.md"))||File.Exists(Path.Combine(dir,"references","隐私保护红线.md"));
    map[kv.Key]=new{files=n,bytes=sz,references=refs,source=root,origin=SkillOrigin(root),local=local};
   }
  }catch{}
  return map;
 }
 static object SkillSourcesInfo(){
  var custom=SkillCustomSources();
  return SkillSources().Select(r=>(object)new{dir=r,origin=SkillOrigin(r),exists=Directory.Exists(r),local=r.Equals(SkillRoot(),StringComparison.OrdinalIgnoreCase),custom=custom.Any(c=>c.Equals(r,StringComparison.OrdinalIgnoreCase))}).ToArray();
 }
 static object SkillScanResult(){return new{skills=SkillList(),skillInfo=SkillInfo(),sources=SkillSourcesInfo()};}
 static object SkillScan(){return SkillScanResult();}
 static object SkillAddSource(){
  if(lab||IsTestBuild())throw new Exception("当前为隔离测试区。");
  using(var d=new FolderBrowserDialog()){
   d.Description="选择已安装 LYSKILL 技能的目录（只读扫描，不复制文件）";
   if(d.ShowDialog()!=DialogResult.OK)return SkillScanResult();
   return SkillAddSourcePath(d.SelectedPath);
  }
 }
 static object SkillAddSourcePath(string p){
  p=(p??"").Trim();
  if(p.Length<3||!Directory.Exists(p))throw new Exception("所选目录不存在。");
  var list=SkillCustomSources();
  if(!list.Any(x=>x.Equals(p,StringComparison.OrdinalIgnoreCase))){list.Add(p);Directory.CreateDirectory(home);File.WriteAllLines(SkillSourceFile(),list.ToArray(),new UTF8Encoding(false));}
  return SkillScanResult();
 }
 static object SkillRemoveSource(string p){
  var list=SkillCustomSources().Where(x=>!x.Equals((p??"").Trim(),StringComparison.OrdinalIgnoreCase)).ToList();
  Directory.CreateDirectory(home);File.WriteAllLines(SkillSourceFile(),list.ToArray(),new UTF8Encoding(false));
  return SkillScanResult();
 }
 static bool SkillFileOk(string name){
  string ext=Path.GetExtension(name).ToLowerInvariant();
  if(!new[]{".md",".txt",".py",".js",".mjs",".json",".html",".css",".csv",".yaml",".yml",".ps1",".sh",".ts",".toml",".template",".ttf",".svg",".png",".webmanifest",".exe",".dll","._pth",".xml",".ico"}.Contains(ext))return false;
  return !name.ToLowerInvariant().Contains(".bak");
 }
 void InstallSkillFiles(string path){
  if(lab)return;
  var root=SkillRoot();Directory.CreateDirectory(root);
  using(var zip=ZipFile.OpenRead(path)){
   long total=0;int count=0;
   for(int pass=0;pass<2;pass++)
   foreach(var e in zip.Entries){
    if(count>=3000||total>90000000)break;
    var parts=e.FullName.Replace('\\','/').Split('/');
    if(parts.Length<1||e.Name==""||e.Length<=0||e.Length>12000000)continue;
    bool isSkill=e.Name.Equals("SKILL.md",StringComparison.OrdinalIgnoreCase);
    if((pass==0)!=isSkill)continue;
    string dst=null;
    if(parts.Length==1||parts[0].Equals("references",StringComparison.OrdinalIgnoreCase)){
     bool rootFile=parts.Length==1?(RootFiles.Any(x=>x.Equals(parts[0],StringComparison.OrdinalIgnoreCase))):(parts.Length>=2&&parts.Skip(1).All(p=>p!=""&&p!="."&&p!=".."&&!p.StartsWith(".")&&!p.Contains(".bak")));
     if(!rootFile||!SkillFileOk(e.Name))continue;
     dst=Path.Combine(new[]{root}.Concat(parts).ToArray());
    }else{
     int idx=-1;
     for(int i=parts.Length-2;i>=0;i--){if(Regex.IsMatch(parts[i].ToLowerInvariant(),SkillSeg)){idx=i;break;}}
     if(idx<0)continue;
     bool bad=false;for(int i=idx+1;i<parts.Length;i++){if(parts[i]=="."||parts[i]==".."||parts[i].StartsWith(".")||parts[i].Contains(".bak")){bad=true;break;}}
     if(bad||!SkillFileOk(e.Name))continue;
     dst=Path.Combine(new[]{root,parts[idx]}.Concat(parts.Skip(idx+1)).ToArray());
    }
    Directory.CreateDirectory(Path.GetDirectoryName(dst));
    try{e.ExtractToFile(dst,true);total+=e.Length;count++;}catch{}
   }
  }
  try{Write(Path.Combine(root,"_安装清单.json"),json.Serialize(new{updated=DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss"),source=Path.GetFileName(path),skills=SkillInfo()}));}catch{}
 }
 string GetModules(){return lab?"":Read(ModulePath());}
 object ReadModules(){
 
 using(var d=new OpenFileDialog()){
 d.Title="读取你有权使用的 LYSKILL 说明";d.Filter="考生版或单技能压缩包|*.zip";
 if(d.ShowDialog(this)!=DialogResult.OK)return null;
 var res=ModuleZip(d.FileName);
 try{InstallSkillFiles(d.FileName);}catch{}
 return new {file=res.file,entries=res.entries,skipped=res.skipped,skills=SkillList(),skillInfo=SkillInfo()};
 }}
 class ModZip{public string file;public Dictionary<string,string> entries;public string[] skipped;}
 static ModZip ModuleZip(string path){
 if(new FileInfo(path).Length>260000000)throw new Exception("请选择 260 MB 以内的技能包。");
 var entries=new Dictionary<string,string>();
 var skipped=new List<string>();
 using(var zip=ZipFile.OpenRead(path)){
 if(zip.Entries.Count>16000)throw new Exception("文件过多。");
 foreach(var e in zip.Entries){
 var parts=e.FullName.Replace('\\','/').Split('/');
 if(parts.Length<2||!parts.Last().Equals("SKILL.md",StringComparison.OrdinalIgnoreCase)||parts.Any(x=>x.StartsWith(".")||x.StartsWith("_")||x==""))continue;
 string key=parts[parts.Length-2].ToLowerInvariant();
 if(!Regex.IsMatch(key,SkillSeg)){skipped.Add(key.Substring(0,Math.Min(70,key.Length)));continue;}
 if(entries.ContainsKey(key))throw new Exception("含有同一技能的多个版本，请选择单一版本。");
 if(e.Length<10||e.Length>900000)throw new Exception("说明文件为空或过大。");
 var bytes=new byte[(int)e.Length];int n=0,t;
 using(var stream=e.Open()){
 while(n<bytes.Length&&(t=stream.Read(bytes,n,bytes.Length-n))>0)n+=t;
 if(n!=bytes.Length||stream.ReadByte()!=-1)throw new Exception("文件长度不匹配。");}
 var body=new UTF8Encoding(false,true).GetString(bytes).TrimStart('\uFEFF');
 if(body.Contains("\0"))throw new Exception("不支持二进制说明。");
 entries.Add(key,body);
 }}
 if(entries.Count==0)throw new Exception("未识别到对应板块。请保留 LYSKILL-技能名/SKILL.md 目录结构。");
 return new ModZip{file=Path.GetFileName(path),entries=entries,skipped=skipped.Distinct().Take(24).ToArray()};
 }
 object SaveModules(string value){
 if(lab||value.Length>250000)throw new Exception("请在个人空间使用有效的模块说明。");
 var list=json.Deserialize<Dictionary<string,Dictionary<string,string>>>(value);
 if(list==null||list.Count>20)throw new Exception("模块格式不正确。");
 foreach(var pair in list){
 var a=pair.Value;
 if(!Regex.IsMatch(pair.Key,@"^(position|jobs|edit|board|daily|queue|delivery|stats|me|rules|settings|interview[0-7]?)$")||(a.Count!=3&&a.Count!=4)||a["file"].Length>255||a["name"].Length>100||String.IsNullOrWhiteSpace(a["text"])||a["text"].Length>4500||(a.ContainsKey("skill")&&!Regex.IsMatch(a["skill"]??"",@"\A[A-Za-z0-9_-]{1,60}\z")))throw new Exception("请选择有效的板块和 4500 字以内的说明。");
 }
 Write(ModulePath(),value);return new {modules=value,skills=SkillList(),skillInfo=SkillInfo()};
 }
 string SaveReport(string value){
 if(lab||value.Length>500000)throw new Exception("报告过长或当前处于测试区。");
 string dir=Directory.CreateDirectory(Path.Combine(data,"面试复盘")).FullName;
 string path=Path.Combine(dir,"复盘-"+DateTime.Now.ToString("yyyyMMdd-HHmmss-fff")+"-"+Guid.NewGuid().ToString("N").Substring(0,5)+".txt");
 File.WriteAllText(path,value,Encoding.UTF8);return path;
 }
}