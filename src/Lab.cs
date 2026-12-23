using System;
using System.IO;
using System.IO.Compression;
using System.Windows.Forms;
using System.Diagnostics;
using System.Text.RegularExpressions;
using System.Linq;
using System.Collections.Generic;
partial class LY {
 static bool lab;
 static string LabIndex(){return Path.Combine(home,"包清单.json");}
 static string LabZip(string file){
 if(!lab)throw new Exception("仅限独立测试区。");
 if(new FileInfo(file).Length>260000000)throw new Exception("压缩包超过 260 MB。");
 var path=Path.Combine(box,"待检查",Guid.NewGuid().ToString("N").Substring(0,12));
 var dest=Path.GetFullPath(path)+Path.DirectorySeparatorChar;
 var skills=new List<string>();int count=0;
 using(var z=ZipFile.OpenRead(file)){
 if(z.Entries.Count>16000)throw new Exception("文件过多。");
 var names=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
 long total=0;
 foreach(var e in z.Entries){
 string n=e.FullName.Replace('/','\\').TrimEnd('\\');
 if(n.Length<1||n.Split('\\').Any(x=>x.Length==0||x.EndsWith(".")||x.EndsWith(" ")||x.IndexOfAny(Path.GetInvalidFileNameChars())>=0||Regex.IsMatch(x,@"^(CON|NUL|AUX|PRN|COM\d|LPT\d)(\.|$)",RegexOptions.IgnoreCase))
 ||(e.ExternalAttributes&1024)!=0||((e.ExternalAttributes>>16)&0xf000)==0xa000)throw new Exception("包含不支持的路径或链接。");
 var target=Path.GetFullPath(Path.Combine(path,n));
 if(!target.StartsWith(dest,StringComparison.OrdinalIgnoreCase)||target.Length>245||!names.Add(target))throw new Exception("路径冲突或文件名过长。");
 if(String.IsNullOrEmpty(e.Name))continue;
 total+=e.Length;if(e.Length>120000000||total>800000000)throw new Exception("解压大小超限。");
 if(Path.GetFileName(n).Equals("SKILL.md",StringComparison.OrdinalIgnoreCase)&&!Regex.IsMatch(n,@"(^|\\)(_archive|_bak|__MACOSX)\\",RegexOptions.IgnoreCase))skills.Add(Path.GetFileName(Path.GetDirectoryName(n))??"单技能");
 }
 if(skills.Count==0)throw new Exception("未找到 SKILL.md，请选择考生版 ZIP。");
 var buf=new byte[65536];long actual=0;
 foreach(var e in z.Entries){
 if(String.IsNullOrEmpty(e.Name))continue;
 string to=Path.GetFullPath(Path.Combine(path,e.FullName.Replace('/','\\')));
 Directory.CreateDirectory(Path.GetDirectoryName(to));
 using(var input=e.Open())using(var output=new FileStream(to,FileMode.CreateNew,FileAccess.Write,FileShare.None)){
 int len;while((len=input.Read(buf,0,buf.Length))>0){actual+=len;if(actual>total)throw new Exception("展开长度异常。");output.Write(buf,0,len);}
 if(output.Length!=e.Length)throw new Exception("文件不完整。");}count++;
 }}
 var index=json.Serialize(new{file=Path.GetFileName(file),skills=skills.Distinct().ToArray(),count=count,path=path});
 Write(LabIndex(),index);return index;
 }
 string InspectZip(){
 if(!lab)throw new Exception("请先进入独立测试区。");
 using(var d=new OpenFileDialog()){d.Filter="考生版压缩包|*.zip";if(d.ShowDialog(this)!=DialogResult.OK)return Read(LabIndex());return LabZip(d.FileName);}}
}
