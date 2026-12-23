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
 static string[] SkillList(){
  try{return Directory.Exists(SkillRoot())?Directory.GetDirectories(SkillRoot()).Where(d=>File.Exists(Path.Combine(d,"SKILL.md"))).Select(d=>Path.GetFileName(d)).OrderBy(x=>x).ToArray():new string[0];}catch{return new string[0];}
 }
 static object SkillInfo(){
  var map=new Dictionary<string,object>();
  try{
   if(!Directory.Exists(SkillRoot()))return map;
   bool refs=File.Exists(Path.Combine(SkillRoot(),"references","隐私保护红线.md"));
   foreach(var d in Directory.GetDirectories(SkillRoot()).Where(x=>File.Exists(Path.Combine(x,"SKILL.md"))).OrderBy(x=>x)){
    int n=0;long sz=0;
    try{foreach(var f in Directory.GetFiles(d,"*",SearchOption.AllDirectories)){n++;sz+=new FileInfo(f).Length;}}catch{}
    map[Path.GetFileName(d)]=new{files=n,bytes=sz,references=refs};
   }
  }catch{}
  return map;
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