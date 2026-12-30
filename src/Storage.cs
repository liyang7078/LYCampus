using System;
using System.IO;
using System.Linq;
using System.Diagnostics;
using System.Threading.Tasks;
using System.Windows.Forms;
using System.Text.RegularExpressions;
partial class LY{
 static string box=@"D:\LY求职工作台";
 static string incoming,cvDir,backups;
 static bool BoxOk(string p){
  try{Directory.CreateDirectory(p);string t=Path.Combine(p,".写测试");File.WriteAllText(t,"");File.Delete(t);return true;}catch{return false;}
 }
 static string ResolveBox(){
  // 0.4.59 · 安装位置以用户安装时选的盘/目录为准（注册表 Box / 数据目录.txt），不写死 D 盘
  try{
   using(var k=Microsoft.Win32.Registry.CurrentUser.OpenSubKey(@"Software\LY求职工作台")){
    string reg=k==null?"":Convert.ToString(k.GetValue("Box")??"").Trim();
    if(reg.Length>3&&BoxOk(reg))return reg;
   }
  }catch{}
  string alt=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"LY求职工作台");
  if(BoxOk(alt))return alt;
  string want=@"D:\LY求职工作台";
  if(Directory.Exists(@"D:\")&&BoxOk(want))return want;
  return want;
 }
 static void InitStorage(){
#if TEST
 box=Path.Combine(root,"_test");
#endif
#if !TEST
  {
   string f=Path.Combine(root,"数据目录.txt");
   string b="";try{if(File.Exists(f))b=Read(f).Trim();}catch{}
   if(b.Length>3&&Directory.Exists(b))box=b;
   else{box=ResolveBox();try{File.WriteAllText(f,box,utf);}catch{}}
  }
#endif
 if(lab)box=Path.Combine(box,"测试区","0.4.58");
 home=Path.Combine(box,"本机数据");
 incoming=Path.Combine(box,"岗位下载");cvDir=Path.Combine(box,"我的简历");backups=Path.Combine(box,"备份");
 foreach(string p in new[]{home,incoming,cvDir,backups})Directory.CreateDirectory(p);
 var temp=Directory.CreateDirectory(Path.Combine(home,"临时文件")).FullName;
 Environment.SetEnvironmentVariable("TEMP",temp);Environment.SetEnvironmentVariable("TMP",temp);
 }
 static bool IsSheet(FileInfo f){
 return !(f.Name.StartsWith("~")||f.Name.StartsWith(".")||(f.Attributes&(FileAttributes.ReparsePoint|FileAttributes.Hidden|FileAttributes.System))!=0)
 && Regex.IsMatch(f.Extension,@"^\.(csv|xlsx)$",RegexOptions.IgnoreCase)&&f.Length>0&&f.Length<=80000000;
 }
 static string Stamp(FileInfo f){return f.Name+"|"+f.LastWriteTimeUtc.Ticks+"|"+f.Length;}
 static string FolderStamp(out System.Collections.Generic.List<FileInfo> files){
 files=new DirectoryInfo(incoming).EnumerateFiles().Where(IsSheet).OrderByDescending(o=>o.LastWriteTimeUtc).ThenBy(o=>o.Name).ToList();
 if(files.Count==0)return "";
 return string.Join(";",files.Select(f=>f.Name+"|"+f.LastWriteTimeUtc.Ticks+"|"+f.Length));
 }
 static string SheetKey(FileInfo f,string ext){
  using(var md=System.Security.Cryptography.MD5.Create()){
   var h=md.ComputeHash(System.Text.Encoding.UTF8.GetBytes(Stamp(f)));
   return BitConverter.ToString(h).Replace("-","").ToLowerInvariant()+ext;
  }
 }
 static object Candidate(string request){
  if(!Directory.Exists(incoming))return null;
  System.Collections.Generic.List<FileInfo> files;
  var stamp=FolderStamp(out files);
  if(files.Count==0||files.Any(f=>DateTime.UtcNow-f.LastWriteTimeUtc<TimeSpan.FromSeconds(2)))return null;
  if(request=="")return new{stamp=stamp,count=files.Count,name=files.Count==1?files[0].Name:files.Count+" 个岗位表",names=files.Select(f=>f.Name).ToArray()};
  if(stamp!=request)return null;
  try{
   var list=new System.Collections.Generic.List<object>();
   foreach(var f in files){
    var ext=f.Extension.ToLowerInvariant();
    if(ext!=".xlsx"&&ext!=".csv")continue;
    var key=SheetKey(f,ext);var target=FileKey(key);
    if(!File.Exists(target)){
     using(var input=new FileStream(f.FullName,FileMode.Open,FileAccess.Read,FileShare.Read)){
      f.Refresh();if(!IsSheet(f))continue;
      File.Copy(f.FullName,target,true);
     }
    }
    list.Add(new{key=key,name=f.Name});
   }
   if(list.Count==0)return null;
   return new{stamp=stamp,files=list.ToArray()};
  }catch(IOException){return null;}
 }
 async Task<object> MakePDF(string name){
 string path=CVPath(name,".pdf");
 var settings=web.CoreWebView2.Environment.CreatePrintSettings();settings.ShouldPrintHeaderAndFooter=false;
 settings.PageWidth=8.2677;settings.PageHeight=11.6929;
 settings.MarginLeft=0.32;settings.MarginRight=0.32;settings.MarginTop=0.39;settings.MarginBottom=0.39;
 if(File.Exists(path)||!await web.CoreWebView2.PrintToPdfAsync(path,settings)||!File.Exists(path)||new FileInfo(path).Length<50)throw new Exception("PDF 导出失败，请稍后重试。");
 return path;
 }
}
