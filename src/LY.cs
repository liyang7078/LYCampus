using System;
using System.IO;
using System.Text;
using System.Windows.Forms;
using System.Web.Script.Serialization;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;
using System.IO.Compression;
using System.Xml.Linq;
using System.Diagnostics;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
[assembly: System.Reflection.AssemblyTitle("LY 求职工作台")]
[assembly: System.Reflection.AssemblyVersion("0.4.74")]
[assembly: System.Reflection.AssemblyFileVersion("0.4.74")]
[assembly: System.Reflection.AssemblyInformationalVersion("0.4.74")]
partial class LY : Form {
 static string root=AppDomain.CurrentDomain.BaseDirectory;
 static string home;
 static string data,files;
 static Encoding utf=new UTF8Encoding(false);
 const string origin="https://ly.localhost/";
 const string quietArgs="--disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows --disable-features=CalculateNativeWinOcclusion";
 static JavaScriptSerializer json=new JavaScriptSerializer(){MaxJsonLength=48000000,RecursionLimit=95};
 WebView2 web=new WebView2();
 static string Read(string p){return File.Exists(p)?File.ReadAllText(p,utf):"";}
 static readonly object writeLock=new object();
 static void Write(string p,string s){
 lock(writeLock){
 string temp=p+"."+Guid.NewGuid().ToString("N")+".tmp"; File.WriteAllText(temp,s,utf);
 if(File.Exists(p))File.Replace(temp,p,p+".previous",true);else File.Move(temp,p);
 }
 }
 [STAThread]static void Main(string[] argv){
 lab=argv.Contains("--lab");Application.EnableVisualStyles();
 try{InitStorage();}catch(Exception ex){Report("工作台目录不可用，请检查磁盘与写入权限。\n"+ex.Message);return;}
 data=Path.Combine(home,"资料");files=Path.Combine(data,"文件");
 try{if(!lab&&!IsTestBuild())EnsureStateAnchor();}catch{}
 try{foreach(string d in new[]{data,files})Directory.CreateDirectory(d);
 using(var session=new FileStream(Path.Combine(home,"session.lock"),FileMode.OpenOrCreate,FileAccess.Write,FileShare.None))Application.Run(new LY());}
 catch(Exception e){Report("请确认客户端没有重复打开，且本机目录可写。\n"+e.Message);}
 }
 static void Report(string t){
#if TEST
 File.WriteAllText(Path.Combine(root,"failure.log"),t);
#else
 MessageBox.Show(t,"LY 校招助手");
#endif
 }
 [System.Runtime.InteropServices.DllImport("user32.dll")]static extern uint GetDpiForSystem();
 LY(){
 Text="LY 求职工作台    0.4.74    /    本机版";AutoScaleMode=AutoScaleMode.None;
 double scale=1;try{scale=GetDpiForSystem()/96.0;}catch(EntryPointNotFoundException){}
 var area=Screen.PrimaryScreen.WorkingArea;
 Width=Math.Min((int)(1540*scale),area.Width-24);Height=Math.Min((int)(970*scale),area.Height-22);
 MinimumSize=new System.Drawing.Size(Math.Min(Width,(int)(810*scale)),Math.Min(Height,(int)(515*scale)));StartPosition=FormStartPosition.CenterScreen;
 if(lab)Text+="  ·  隔离测试区";Icon=System.Drawing.Icon.ExtractAssociatedIcon(Application.ExecutablePath);
 web.Dock=DockStyle.Fill;Controls.Add(web);
#if TEST
 ShowInTaskbar=false;Opacity=0;
#endif
 Shown+=Start;
 }
 // 0.4.51：系统最小化消息偶发被吞（实测 SC_MINIMIZE 1/6、点击 0/8），
 // 直接走 Win32 SW_MINIMIZE（实测 4/4 立即生效）；不影响关闭与最大化。
 [System.Runtime.InteropServices.DllImport("user32.dll")]static extern bool ShowWindow(IntPtr hWnd,int nCmdShow);
 protected override void WndProc(ref Message m){
  if((m.Msg==0x0112&&(m.WParam.ToInt64()&0xFFF0)==0xF020)||(m.Msg==0x00A1&&m.WParam.ToInt64()==8)){
   ShowWindow(Handle,6);return;
  }
  base.WndProc(ref m);
 }
 static string WebViewVersion(){try{return CoreWebView2Environment.GetAvailableBrowserVersionString()??"";}catch{return "";}}
 static bool IsTestBuild(){
#if TEST
 return true;
#else
 return false;
#endif
 }
 static bool EnsureWebViewRuntime(){
  if(WebViewVersion()!="")return true;
#if TEST
  return false;
#else
  string setup=Path.Combine(root,"MicrosoftEdgeWebView2Setup.exe");
  string link="https://go.microsoft.com/fwlink/p/?LinkId=2124703";
  if(!File.Exists(setup)){
   var ask=MessageBox.Show("未检测到 Microsoft Edge WebView2 运行时，工作台需要它才能启动。\n\n是否打开微软官方下载页？安装完成后重新打开工作台即可。","LY 校招助手",MessageBoxButtons.YesNo,MessageBoxIcon.Warning);
   if(ask==DialogResult.Yes){try{Process.Start(new ProcessStartInfo(link){UseShellExecute=true});}catch{}}
   return false;
  }
  var yes=MessageBox.Show("未检测到 Microsoft Edge WebView2 运行时。\n\n是否现在用程序自带的安装程序联网安装？安装约 1–2 分钟，完成后工作台会自动继续。","LY 校招助手",MessageBoxButtons.YesNo,MessageBoxIcon.Question);
  if(yes!=DialogResult.Yes)return false;
  try{
   var p=Process.Start(new ProcessStartInfo(setup,"/silent /install"){UseShellExecute=true});
   if(p!=null)p.WaitForExit(600000);
  }catch{}
  for(int i=0;i<40;i++){if(WebViewVersion()!="")return true;System.Threading.Thread.Sleep(1500);}
  MessageBox.Show("WebView2 运行时还没有安装完成。可以稍后重新打开工作台，或到微软官方页面手动安装：\n"+link,"LY 校招助手",MessageBoxButtons.OK,MessageBoxIcon.Information);
  return false;
#endif
 }
#if TEST
 static void TLog(string s){try{File.AppendAllText(Path.Combine(root,"test-debug.log"),DateTime.Now.ToString("HH:mm:ss.fff")+" "+s+"\r\n",utf);}catch{}}
#else
 static void TLog(string s){}
#endif
 async void Start(object sender,EventArgs a){
 try{
  TLog("start webview="+WebViewVersion());
  if(WebViewVersion()==""&&!EnsureWebViewRuntime()){Report("未检测到 Microsoft Edge WebView2 运行时。\n请安装 Microsoft Edge WebView2 运行时后重试：https://go.microsoft.com/fwlink/p/?LinkId=2124703");Close();return;}
  var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(home,"WebView"),new CoreWebView2EnvironmentOptions(quietArgs));
 TLog("env created");
 await web.EnsureCoreWebView2Async(env);var w=web.CoreWebView2;
 TLog("core ready");
 ControlStart(web);
 if(!lab&&!IsTestBuild())StartUpdateCheck(this,w,6000);
 w.SetVirtualHostNameToFolderMapping("ly.localhost",Path.Combine(root,"ui"),CoreWebView2HostResourceAccessKind.Deny);
 w.Settings.AreHostObjectsAllowed=false;w.Settings.AreDefaultContextMenusEnabled=false;w.Settings.AreDevToolsEnabled=false;w.Settings.AreBrowserAcceleratorKeysEnabled=false;
 w.Settings.IsStatusBarEnabled=false;w.Settings.IsPasswordAutosaveEnabled=false;w.Settings.IsGeneralAutofillEnabled=false;
 w.NavigationStarting+=(o,e)=>{if(e.Uri!=origin+"index.html")e.Cancel=true;};
 w.NewWindowRequested+=(o,e)=>{e.Handled=true;};
 w.PermissionRequested+=(o,e)=>{e.State=CoreWebView2PermissionState.Deny;};
 w.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.All);
 w.WebResourceRequested+=(o,e)=>{
 string u=e.Request.Uri;
 if(!u.StartsWith(origin)&&!u.StartsWith("blob:"+origin)&&!u.StartsWith("data:"))e.Response=env.CreateWebResourceResponse(null,403,"Blocked","");
 };
 w.WebMessageReceived+=(o,e)=>{
 TLog("msg "+e.Source+" "+(e.WebMessageAsJson==null?"":e.WebMessageAsJson.Substring(0,Math.Min(60,e.WebMessageAsJson.Length))));
 if(e.Source!=origin+"index.html")return;string raw=e.WebMessageAsJson;
 BeginInvoke(new Action(async()=>{object id=null;
 try{var m=json.Deserialize<Dictionary<string,object>>(raw);id=m["id"];string op=(string)m["op"],arg=m.ContainsKey("arg")?(string)m["arg"]:"";if(lab&&(op=="agent"||op=="rank"))throw new Exception("测试区禁止调用真实服务。");object result=op=="platform"?await PortalAction(arg):op=="rank"?await Filter(arg):op=="agent"?await RunAgent(arg):op=="pdf"?await MakePDF(arg):await Command(op,arg);w.PostWebMessageAsJson(json.Serialize(new{id=id,value=result}));}
 catch(Exception ex){w.PostWebMessageAsJson(json.Serialize(new{id=id,error=ex.Message}));}
 }));};
#if TEST
 w.NavigationCompleted+=async(o,e)=>{TLog("navcompleted "+e.IsSuccess);
  try{await w.ExecuteScriptAsync(File.ReadAllText(Path.Combine(root,"test.js")));TLog("test.js executed");}catch(Exception ex){TLog("exec err "+ex.Message);}};
#endif
 if(!File.Exists(Path.Combine(root,"ui","app.js"))){
 var bundle=new StringBuilder();
 foreach(string name in new[]{"affields","app","resumes","jobs","match","position","coach","chat","intake","bots","delivery","modules","sheets","studio","track","platforms","autofill","conversation","checkup","onboard","afprofile"}){
 using(var stream=typeof(LY).Assembly.GetManifestResourceStream("scripts."+name+".js"))
 using(var sr=new StreamReader(stream,utf)){bundle.AppendLine(sr.ReadToEnd());bundle.AppendLine(";");}}
 bundle.AppendLine("boot().catch(e=>toast(e.message))");
 await w.AddScriptToExecuteOnDocumentCreatedAsync("if(location.href==='https://ly.localhost/index.html')document.addEventListener('DOMContentLoaded',function(){let script=document.createElement('script');script.textContent="+json.Serialize(bundle.ToString())+";document.body.appendChild(script)},{once:true});");
 }
 w.Navigate(origin+"index.html");
 }catch(Exception ex){TLog("start err "+ex);Report("请检查 Microsoft Edge WebView2 运行时。\n请安装后重试：https://go.microsoft.com/fwlink/p/?LinkId=2124703\n\n"+ex);Close();}
 }
 static string CvImageDir(){return Path.Combine(cvDir,"图片简历");}
 static bool CvImgOK(string p){
  try{
   if(String.IsNullOrEmpty(p)||!File.Exists(p))return false;
   string dir=Path.GetFullPath(CvImageDir());
   return Path.GetFullPath(p).StartsWith(dir+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase);
  }catch{return false;}
 }
 static string FileKey(string s){
 if(!Regex.IsMatch(s,@"^[a-f0-9]{32}\.(csv|xlsx|pdf|docx|txt|md|jpg|jpeg|png|webp)$"))throw new Exception("文件标识不正确");return Path.Combine(files,s);}
 static object Import(string p,bool tab){
 string ext=Path.GetExtension(p).ToLowerInvariant();if(!tab&&ext==".doc")throw new Exception("暂不支持旧版 .doc：请用 Word 或 WPS 另存为 .docx 后再导入，或直接把文字粘贴到正文框。");
 if(!Regex.IsMatch(ext,tab?@"^\.(xlsx|csv)$":@"^\.(docx|pdf|md|txt|jpg|jpeg|png|webp)$"))throw new Exception(tab?"不支持此格式":"不支持此格式：简历请用 DOCX / PDF / TXT / MD 或 JPG / PNG / WEBP 图片。");
 if(new FileInfo(p).Length>(tab?80000000:20000000))throw new Exception("岗位表限 80 MB，简历限 20 MB");
 string key=Guid.NewGuid().ToString("N")+ext; File.Copy(p,FileKey(key));return new{key=key,name=Path.GetFileName(p)};
 }
 async System.Threading.Tasks.Task<object> Command(string op,string s){
 string state=Path.Combine(data,"工作台.json");
 if(lab&&new[]{"go","browser","pack","eject","candidate","rankStart","rankData","resume","table","launchLab","autoFillStart","gateMark","syncPull","syncPush","ledgerPush","syncBind","cvBaseFile","syncDaily","apiConfigSet","apiProbe"}.Contains(op))throw new Exception("当前为隔离测试区。");
 switch(op){
 case "version":return CurrentVersion();
 case "updateCheck":if(lab||IsTestBuild())return new Dictionary<string,object>{{"ok",true},{"current",CurrentVersion()},{"latest",CurrentVersion()},{"latestClean",CurrentVersion()},{"newer",false},{"offline",true},{"note",""},{"page","https://github.com/"+RepoOwner+"/"+RepoName+"/releases"},{"setup",""},{"checkedAt",DateTime.Now.ToString("yyyy-MM-dd HH:mm")}};return FetchUpdate();
 case "launchLab":Process.Start(new ProcessStartInfo(Application.ExecutablePath,"--lab"){WorkingDirectory=root,UseShellExecute=false});return true;
 case "controlState":return ControlState();
 case "readModules":return ReadModules();
case "saveModules":return SaveModules(s);
case "report":return SaveReport(s);
#if TEST
case "testOptions":return "ok";
case "dbg":try{File.AppendAllText(Path.Combine(root,"dbg.log"),DateTime.Now.ToString("HH:mm:ss.fff")+" "+s+"\r\n",utf);}catch{}return true;
case "testModules":return ModuleZip(Path.Combine(root,s));
case "testInstall":InstallSkillFiles(Path.Combine(root,s));return new{skills=SkillList(),skillInfo=SkillInfo(),refs=File.Exists(Path.Combine(SkillRoot(),"references","隐私保护红线.md")),gate=File.Exists(Path.Combine(SkillRoot(),"_门禁总表.md")),work=Directory.Exists(SkillWork())};
#endif
 case "inspectZip":return InspectZip();
#if TEST
 case "testZip":return LabZip(Path.Combine(root,s));
#endif
 case "rankStart":tableInput=new StringBuilder();tableInput.AppendLine(s);return true;
 case "rankData":if(tableInput==null||tableInput.Length+s.Length>135000000){tableInput=null;throw new Exception("表格过大，请分表筛选。");}tableInput.AppendLine(s);return true;
 case "peek":case "refreshPeek":Peek(s,op=="refreshPeek");return true;
 case "closePeek":if(preview!=null)preview.Dispose();preview=null;layoutPane=null;return true;
 case "currentPage":return site==null||site.CoreWebView2==null?"":site.CoreWebView2.Source;
 case "platformRect":PortalRect(s);return true;
#if TEST
 case "webCdpProbe":return PlatformsCdpProbe();
 case "cdpAttachProbe":return PlatformsCdpAttach();
#endif
case "cancelAgent":return CancelAgent(s);
case "sheet":case "refreshSheet":RenderSheet(s,op=="refreshSheet");return true;
case "docxOut":return WordCV(s);
case "revealCV":Process.Start("explorer.exe","/select,\""+CheckedAttachment(s)+"\"");return true;
 case "init":return new{stateRoot=lab?"":EnsureStateAnchor(),skills=SkillList(),skillInfo=SkillInfo(),sources=SkillSourcesInfo(),skillDir=SkillRoot(),skillWork=SkillWork(),modules=GetModules(),restore=lab?"":Read(Path.Combine(home,"待核对的回答.json")),lab=lab,index=lab?Read(LabIndex()):"",linked=!lab&&Linked(),catalog=lab?new string[0]:Catalog(),state=Read(state),folder=data,incoming=incoming,cvDir=cvDir,agents=lab?new Dictionary<string,string>():Detect(),agentInfo=lab?new Dictionary<string,object>():AgentInfo(false),pack=PackName(),terms=Terms(),test=IsTestBuild()};
 case "candidate":return Candidate(s);
 case "terms":return Terms();
 case "pack":return SetPack();
 case "eject":File.Delete(Path.Combine(home,"adapter.path"));return true;
 case "agentProbe":if(lab)return new{agents=new Dictionary<string,string>(),info=new Dictionary<string,object>()};return await System.Threading.Tasks.Task.Run(()=>AgentProbe(s=="force"));
 case "envInfo":return EnvInfo();
 case "installAgent":{if(lab)throw new Exception("当前为隔离测试区。");StartCliInstall((s??"").Trim());return true;}
 case "installAgentStatus":return CliInstallStatus();
 case "openUrl":{string u=(s??"").Trim();if(!new[]{"https://nodejs.org/","https://www.microsoft.com/edge/download","https://go.microsoft.com/fwlink/p/?LinkId=2124703","https://dotnet.microsoft.com/download/dotnet-framework/net48"}.Contains(u))throw new Exception("不支持的链接。");Process.Start(new ProcessStartInfo(u){UseShellExecute=true});return true;}
 case "agentLogin":if(lab)return false;return LaunchLogin((s??"").Trim());
 case "autoFillCheck":return AfCheck();
 case "autoFillStart":{if(lab)throw new Exception("当前为隔离测试区。");string[] p=(s??"").Split('|');return AfStart(p[0].Trim(),p.Length>1?p[1].Trim():"");}
 case "autoFillStatus":return AfStatus();
 case "gateMark":if(lab)throw new Exception("当前为隔离测试区。");return AfGateMark(s);
 case "profileGet":return AfProfileLoad();
 case "profilePut":return AfProfileSave(s);
 case "profileInfo":return AfProfileInfo();
 case "resumeScan":return AfResumeScan();
 case "cvInbox":return AfResumeInbox();
 case "cvBaseFile":if(lab)throw new Exception("当前为隔离测试区。");return AfBaseFile(s);
 case "resumeTake":{string[] rt=(s??"").Split('|');int rw=0;int.TryParse(rt[0],out rw);return AfResumeTake(rw,rt.Length>1?rt[1]:"");}
 case "readModulesAuto":return AfZipAuto();
 case "goalFiles":return AfGoalFiles();
 case "skillScan":return SkillScan();
 case "skillAddSource":return SkillAddSource();
 case "skillAddSourcePath":if(lab||IsTestBuild())throw new Exception("当前为隔离测试区。");return SkillAddSourcePath(s);
 case "skillRemoveSource":return SkillRemoveSource(s);
 case "apiConfigGet":return ApiConfigGet();
 case "apiConfigSet":if(lab)throw new Exception("当前为隔离测试区。");return ApiConfigSet(s);
 case "apiProbe":if(lab)throw new Exception("当前为隔离测试区。");return ApiProbe();
 case "syncPull":return SyncPull();
 case "syncPush":return SyncPush(s);
 case "ledgerPush":return LedgerPush(s);
 case "syncDaily":return SyncDaily();
 case "syncBind":{
  using(var d=new FolderBrowserDialog()){d.Description="选择 LYSKILL 考生工作目录（桌面「我的工作目录」）";d.SelectedPath=SyncLocate();
   if(d.ShowDialog(this)!=DialogResult.OK)return null;return SyncBind(d.SelectedPath);}
 }
 case "autoFillOpen":{string p=s=="shot"?afShot:s=="sheet"?AfSheetHtml():s=="profile"?AfProfileFile():"";if(p==""||!File.Exists(p))throw new Exception("还没有可打开的文件。");if(s=="shot"||s=="sheet")Process.Start(new ProcessStartInfo(p){UseShellExecute=true});else Process.Start("explorer.exe","/select,\""+p+"\"");return true;}
#if TEST
 case "testAutoFill":{int f0;bool cr0;var prof=AfProfileMerge(out f0,out cr0);var ck=AfCheck();return new{created=cr0,filled=f0,email=prof.ContainsKey("电子邮箱")&&Convert.ToString(prof["电子邮箱"]).Length>0,check=ck};}
 case "testRuntime":{string rp=s??"";bool ex=File.Exists(rp);string o="";int c=-1;if(ex)c=AfExec(rp,"-c \"import playwright;print('rt-ok')\"",AfWork(),40000,false,out o);return new{exists=ex,code=c,ok=o.Contains("rt-ok")};}
#endif
 case "browser":ShowSite(s);return true;
 case "closeSite":CloseSite();return true;
 case "save":await System.Threading.Tasks.Task.Run(()=>Write(state,s));return true;
 case "table":case "resume":
 using(var d=new OpenFileDialog()){d.InitialDirectory=op=="table"?incoming:cvDir;d.Title=op=="table"?"选择腾讯文档下载的岗位表":"添加本地简历";d.Filter=op=="table"?"岗位表|*.xlsx;*.csv":"简历与图片|*.docx;*.doc;*.pdf;*.txt;*.md;*.jpg;*.jpeg;*.png;*.webp|全部文件|*.*";if(d.ShowDialog(this)!=DialogResult.OK)return null;return Import(d.FileName,op=="table");}
 case "chunk":
 var args=s.Split(':');long offset=Int64.Parse(args[1]);using(var stream=File.OpenRead(FileKey(args[0]))){stream.Position=offset;byte[] b=new byte[786432];int count=stream.Read(b,0,b.Length);return new {bytes=Convert.ToBase64String(b,0,count),size=stream.Length};} case "docx":
 using(var z=ZipFile.OpenRead(FileKey(s))){
 var f=z.GetEntry("word/document.xml");if(f==null||f.Length>8000000)throw new Exception("请使用普通 DOCX 文件");
 using(var stream=f.Open()){XNamespace n="http://schemas.openxmlformats.org/wordprocessingml/2006/main";
 var doc=XDocument.Load(stream);return String.Join("\n",doc.Descendants(n+"p").Select(p=>String.Concat(p.Descendants(n+"t").Select(t=>t.Value))).Where(t=>t.Length>0));}}
 case "cvImagePick":{
  if(lab)throw new Exception("当前为隔离测试区。");
  Directory.CreateDirectory(CvImageDir());
   using(var d=new OpenFileDialog()){d.Title="选择简历图片附件（JPG / PNG / WEBP，建议竖版一页）";d.InitialDirectory=CvImageDir();d.Filter="简历图片附件|*.jpg;*.jpeg;*.png;*.webp";if(d.ShowDialog(this)!=DialogResult.OK)return null;
   var fi=new FileInfo(d.FileName);
   if(fi.Length>8000000)throw new Exception("简历图片附件请控制在 8 MB 以内。");
   string ext=fi.Extension.ToLowerInvariant();
   if(!new[]{".jpg",".jpeg",".png",".webp"}.Contains(ext))throw new Exception("只支持 JPG / PNG / WEBP 图片。");
   string name="图片简历-"+DateTime.Now.ToString("yyyyMMdd-HHmmss")+ext;
   string dst=Path.Combine(CvImageDir(),name);
   File.Copy(fi.FullName,dst);
   return new{path=dst,name=name,size=fi.Length,at=DateTime.Now.ToString("yyyy-MM-dd HH:mm")};
  }
 }
 case "cvImageInfo":{
  string p=(s??"").Trim();
  if(p==""||!File.Exists(p))return new{exists=false};
  if(!CvImgOK(p))throw new Exception("简历图片附件路径不正确。");
  var fi=new FileInfo(p);
  string thumb="";int w=0,h=0;
  try{
   using(var imgSrc=System.Drawing.Image.FromFile(p)){
    w=imgSrc.Width;h=imgSrc.Height;
    int nw=Math.Min(480,w),nh=Math.Max(1,(int)Math.Round(h*(double)nw/w));
    using(var bmp=new System.Drawing.Bitmap(nw,nh)){
     using(var g=System.Drawing.Graphics.FromImage(bmp)){
      g.InterpolationMode=System.Drawing.Drawing2D.InterpolationMode.HighQualityBicubic;
      g.DrawImage(imgSrc,0,0,nw,nh);
     }
     using(var ms=new MemoryStream()){bmp.Save(ms,System.Drawing.Imaging.ImageFormat.Jpeg);thumb="data:image/jpeg;base64,"+Convert.ToBase64String(ms.ToArray());}
    }
   }
  }catch{}
  return new{exists=true,name=fi.Name,size=fi.Length,w=w,h=h,at=fi.LastWriteTime.ToString("yyyy-MM-dd HH:mm"),thumb=thumb};
 }
 case "cvImageOpen":{
  string p=(s??"").Trim();
  if(!CvImgOK(p))throw new Exception("还没有上传简历图片附件或路径不正确。");
  Process.Start("explorer.exe","/select,\""+p+"\"");return true;
 }
 case "copyOriginal":
 var src=FileKey(s);var suffix=Path.GetExtension(src);
 if(!new[]{".pdf",".docx",".txt",".md"}.Contains(suffix))throw new Exception("仅可导出简历");
 using(var d=new SaveFileDialog()){d.InitialDirectory=cvDir;d.FileName="简历原件"+suffix;d.Filter="原始格式|*"+suffix;if(d.ShowDialog(this)==DialogResult.OK){if(!d.FileName.EndsWith(suffix,StringComparison.OrdinalIgnoreCase))throw new Exception("请保留原件格式");File.Copy(src,d.FileName,true);return true;}return false;}
 case "open":Process.Start("explorer.exe","/select,\""+FileKey(s)+"\"");return true;
 case "directions":{
 if(lab)throw new Exception("测试区不写入个人空间。");
 string[] parts=json.Deserialize<string[]>(s);if(parts.Length!=4)throw new Exception("方向卡数据错误");
 string folder=Directory.CreateDirectory(Path.Combine(data,"定位成果")).FullName;
 string[] names={"我的画像.md","岗位方向卡.json","岗位方向卡.md","素材池.md"};
 for(int i=0;i<names.Length;i++)Write(Path.Combine(folder,names[i]),parts[i]);return true;}
 case "dir":Process.Start("explorer.exe","\""+(s=="reports"?Directory.CreateDirectory(Path.Combine(data,"面试复盘")).FullName:s=="directions"?Directory.CreateDirectory(Path.Combine(data,"定位成果")).FullName:s=="download"?incoming:s=="cv"?cvDir:s=="backup"?backups:data)+"\"");return true;
 case "go":Uri uri;if(!Uri.TryCreate(s,UriKind.Absolute,out uri)||uri.Scheme!="https"||uri.UserInfo!="")throw new Exception("仅支持 HTTP(S) 链接");{string gh=uri.Host.ToLowerInvariant();if(gh!="github.com"&&gh!="raw.githubusercontent.com"&&gh!="api.github.com"&&gh!="liyang7078.github.io"&&gh!="cdn.jsdelivr.net")throw new Exception("不支持打开该域名。");}Process.Start(new ProcessStartInfo(uri.AbsoluteUri){UseShellExecute=true});return true;
 case "clip":Clipboard.SetText(s);return true;
 case "export":
 using(var d=new SaveFileDialog()){var pair=json.Deserialize<string[]>(s);d.InitialDirectory=cvDir;d.FileName=Path.GetFileName(pair[0]);d.Filter=d.FileName.EndsWith(".csv")?"CSV 表格|*.csv":d.FileName.EndsWith(".json")?"JSON 设置|*.json":"纯文本|*.txt";if(d.ShowDialog(this)==DialogResult.OK){File.WriteAllText(d.FileName,pair[1],Encoding.UTF8);return true;}return false;}
 case "print":web.CoreWebView2.ShowPrintUI(CoreWebView2PrintDialogKind.Browser);return true;
 case "backup":
 using(var d=new SaveFileDialog()){d.InitialDirectory=backups;d.Filter="完整资料备份|*.zip";d.FileName="LY-备份-"+DateTime.Now.ToString("yyyyMMdd-HHmmss")+".zip";if(d.ShowDialog(this)!=DialogResult.OK)return false;
 if(d.FileName.StartsWith(data+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase)||File.Exists(d.FileName))throw new Exception("请在资料目录之外选新文件名");ZipFile.CreateFromDirectory(data,d.FileName);return true;}
#if TEST
 case "fixture":return Import(Path.Combine(root,s),!s.EndsWith("docx")&&!s.EndsWith("pdf"));

 case "done":File.WriteAllText(Path.Combine(root,"test-log.txt"),s,utf);BeginInvoke(new Action(async()=>{using(var stream=File.Create(Path.Combine(root,"photo.png")))await web.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,stream);Close();}));return true;
#endif
 default:throw new Exception("未识别操作");
 }}
}









