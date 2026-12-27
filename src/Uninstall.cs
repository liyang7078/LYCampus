using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Windows.Forms;
using Microsoft.Win32;
class LYUninstall:Form{
 const string RegKey=@"Software\LY求职工作台";
 const string UnRegKey=@"Software\Microsoft\Windows\CurrentVersion\Uninstall\LY求职工作台";
 class Item{
  public string Name,Path;
  public int Kind; // 0=目录 1=快捷方式 2=注册表
  public override string ToString(){return Name+"  —  "+Path;}
 }
 string box;
 CheckedListBox list;
 Label tip;
 static string FindBox(){
  foreach(string a in Environment.GetCommandLineArgs())if(a.StartsWith("--box=",StringComparison.OrdinalIgnoreCase)){string b=a.Substring(6).Trim().Trim('"');if(Directory.Exists(b))return b;}
  try{using(var k=Registry.CurrentUser.OpenSubKey(RegKey)){string v=k==null?"":((k.GetValue("Box") as string)??"").Trim();if(v.Length>3&&Directory.Exists(v))return v;}}catch{}
  string f=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"数据目录.txt");
  if(File.Exists(f)){string b=File.ReadAllText(f).Trim();if(b.Length>3&&Directory.Exists(b))return b;}
  return AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\');
 }
 static bool ShortcutBelongs(string lnk,string b){
  try{
   dynamic ws=Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
   dynamic s=ws.CreateShortcut(lnk);string t=(string)s.TargetPath;
   return String.IsNullOrEmpty(t)||t.StartsWith(b+"\\",StringComparison.OrdinalIgnoreCase);
  }catch{return false;}
 }
 LYUninstall(){
  box=FindBox();
  Text="卸载 LY 求职工作台";BackColor=Color.White;ClientSize=new Size(680,470);StartPosition=FormStartPosition.CenterScreen;
  FormBorderStyle=FormBorderStyle.FixedDialog;MaximizeBox=false;Font=new Font("Microsoft YaHei UI",9.5f);
  var title=new Label{Text="卸载 LY 求职工作台",Location=new Point(20,14),Size=new Size(640,34),Font=new Font("Microsoft YaHei UI",15,FontStyle.Bold),ForeColor=Color.FromArgb(138,82,22)};
  tip=new Label{Location=new Point(20,48),Size=new Size(640,46),Text="安装位置："+box+"\r\n默认只删程序、快捷方式与注册项；资料目录默认不勾选，请按需勾选。"};
  list=new CheckedListBox{Location=new Point(20,100),Size=new Size(640,300),CheckOnClick=true,Font=new Font("Microsoft YaHei UI",9f)};
  var btn=new Button{Text="卸载所选",Location=new Point(470,414),Size=new Size(190,40),BackColor=Color.FromArgb(176,106,36),ForeColor=Color.White,FlatStyle=FlatStyle.Flat};
  var cancel=new Button{Text="取消",Location=new Point(370,414),Size=new Size(88,40),FlatStyle=FlatStyle.System};
  Controls.AddRange(new Control[]{title,tip,list,btn,cancel});
  string prog=Path.Combine(box,"程序");
  if(Directory.Exists(prog))list.Items.Add(new Item{Name="程序目录（全部版本）",Path=prog,Kind=0},true);
  foreach(var loc in new[]{Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),box}){
   if(String.IsNullOrEmpty(loc)||!Directory.Exists(loc))continue;
   foreach(string lnk in Directory.GetFiles(loc,"LY求职工作台*.lnk")){
    if(ShortcutBelongs(lnk,box))list.Items.Add(new Item{Name="快捷方式",Path=lnk,Kind=1},true);
   }
  }
  list.Items.Add(new Item{Name="注册表（安装位置 / 版本）",Path=@"HKCU\"+RegKey,Kind=2},true);
  list.Items.Add(new Item{Name="注册表（卸载入口）",Path=@"HKCU\"+UnRegKey,Kind=2},true);
  foreach(string sub in new[]{"本机数据","岗位下载","我的简历","备份"}){
   string p=Path.Combine(box,sub);
   if(Directory.Exists(p))list.Items.Add(new Item{Name="资料（默认保留）",Path=p,Kind=0},false);
  }
  cancel.Click+=(o,e)=>Close();
  btn.Click+=(o,e)=>Run();
 }
 void Run(){
  var sel=list.CheckedItems.Cast<Item>().ToList();
  if(sel.Count==0){MessageBox.Show(this,"没有勾选任何要删除的内容。","卸载");return;}
  if(Process.GetProcessesByName("LYCampus").Length>0){MessageBox.Show(this,"工作台仍在运行。请先保存并关闭工作台，再执行卸载。","卸载",MessageBoxButtons.OK,MessageBoxIcon.Warning);return;}
  string detail=String.Join("\r\n",sel.Select(x=>"· "+x.Name+"："+x.Path));
  if(MessageBox.Show(this,"即将删除以下 "+sel.Count+" 项（删除后不可恢复）：\r\n\r\n"+detail+"\r\n\r\n确认继续？","确认卸载",MessageBoxButtons.OKCancel,MessageBoxIcon.Warning,MessageBoxDefaultButton.Button2)!=DialogResult.OK)return;
  int ok=0,fail=0;string errs="";
  foreach(var it in sel){
   try{
    if(it.Kind==0&&Directory.Exists(it.Path))Directory.Delete(it.Path,true);
    else if(it.Kind==1&&File.Exists(it.Path))File.Delete(it.Path);
    else if(it.Kind==2){string sub=it.Path.StartsWith(@"HKCU\"+UnRegKey) ? UnRegKey : RegKey;Registry.CurrentUser.DeleteSubKeyTree(sub,false);}
    ok++;
   }catch(Exception ex){fail++;errs+="\r\n· "+it.Path+"："+ex.Message;}
  }
  MessageBox.Show(this,"卸载完成：成功 "+ok+" 项，失败 "+fail+" 项。"+(fail>0?("\r\n失败明细："+errs):"")+"\r\n未勾选的资料与原安装目录保留。","卸载结果");
  try{
   string self=Application.ExecutablePath;
   Process.Start(new ProcessStartInfo("cmd.exe","/c ping -n 2 127.0.0.1 >nul & del /F /Q \""+self+"\""){CreateNoWindow=true,UseShellExecute=true});
  }catch{}
  Close();
 }
 [STAThread]static void Main(){Application.EnableVisualStyles();Application.Run(new LYUninstall());}
}
