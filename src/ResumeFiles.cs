using System;
using System.IO;
using System.IO.Compression;
using System.Text;
using System.Linq;
using System.Xml.Linq;
using System.Text.RegularExpressions;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
partial class LY {
 static string CVPath(string name,string ext){
 string label=Regex.Replace(name,@"[^\p{L}\p{N} _.-]","_").Trim(' ','.');
 if(label.Length>68)label=label.Substring(0,68);
 return Path.Combine(cvDir,"简历-"+label+"-"+DateTime.Now.ToString("yyyyMMdd-HHmmss-fff")+ext);
 }
 static void PutXML(ZipArchive z,string name,XElement rootNode){
 using(var output=z.CreateEntry(name,CompressionLevel.Optimal).Open())rootNode.Save(output,SaveOptions.DisableFormatting);
 }
 static string WordCV(string raw){
 string[] args=json.Deserialize<string[]>(raw);
 if(args.Length<3||args.Length>20003||raw.Length>1500000)throw new Exception("请检查简历的长度。");
 int model=int.Parse(args[1]);if(model<0||model>2)throw new Exception("请选择版式。");
 string accent=new[]{"203A60","17635F","282828"}[model];
 string font=model==2?"宋体":"微软雅黑";
 XNamespace w="http://schemas.openxmlformats.org/wordprocessingml/2006/main";
 XNamespace rel="http://schemas.openxmlformats.org/package/2006/relationships";
 XNamespace typ="http://schemas.openxmlformats.org/package/2006/content-types";
 var body=new XElement(w+"body");
 for(int i=2;i<args.Length;i++){
 string p=args[i];bool h=p[0]=='h',title=p[0]=='t',sub=p[0]=='s',info=p[0]=='i';
 var prop=new XElement(w+"pPr");
 if(info){
  string[] kv=p.Substring(1).Split('\t');
  prop.Add(new XElement(w+"tabs",new XElement(w+"tab",new XAttribute(w+"val","left"),new XAttribute(w+"pos","1600")),new XElement(w+"tab",new XAttribute(w+"val","left"),new XAttribute(w+"pos","5200")),new XElement(w+"tab",new XAttribute(w+"val","left"),new XAttribute(w+"pos","6700"))));
  prop.Add(new XElement(w+"pBdr",new XElement(w+"top",new XAttribute(w+"val","single"),new XAttribute(w+"sz",4),new XAttribute(w+"space",3),new XAttribute(w+"color",accent)),new XElement(w+"bottom",new XAttribute(w+"val","single"),new XAttribute(w+"sz",4),new XAttribute(w+"space",3),new XAttribute(w+"color","D7DEE8"))));
  prop.Add(new XElement(w+"spacing",new XAttribute(w+"before",80),new XAttribute(w+"after",80),new XAttribute(w+"line",model==1?295:350),new XAttribute(w+"lineRule","auto")));
  var para=new XElement(w+"p",prop);
  for(int k=0;k+1<kv.Length;k+=2){
   if(k>0)para.Add(new XElement(w+"r",new XElement(w+"tab")));
   var fnt=new XElement(w+"rFonts",new XAttribute(w+"ascii","Calibri"),new XAttribute(w+"hAnsi","Calibri"),new XAttribute(w+"eastAsia",font));
   para.Add(new XElement(w+"r",new XElement(w+"rPr",fnt,new XElement(w+"b"),new XElement(w+"color",new XAttribute(w+"val",accent)),new XElement(w+"sz",new XAttribute(w+"val",model==1?20:22))),new XElement(w+"t",new XAttribute(XNamespace.Xml+"space","preserve"),kv[k])));
   para.Add(new XElement(w+"r",new XElement(w+"tab")));
   para.Add(new XElement(w+"r",new XElement(w+"rPr",new XElement(w+"rFonts",new XAttribute(w+"ascii","Calibri"),new XAttribute(w+"hAnsi","Calibri"),new XAttribute(w+"eastAsia",font)),new XElement(w+"color",new XAttribute(w+"val","202833")),new XElement(w+"sz",new XAttribute(w+"val",model==1?20:22))),new XElement(w+"t",new XAttribute(XNamespace.Xml+"space","preserve"),kv[k+1])));
  }
  body.Add(para);continue;
 }
 if(h||title)prop.Add(new XElement(w+"keepNext"));
 if(h&&model!=1)prop.Add(new XElement(w+"pBdr",new XElement(w+"bottom",new XAttribute(w+"val","single"),new XAttribute(w+"sz",6),new XAttribute(w+"space",3),new XAttribute(w+"color",accent))));
 prop.Add(new XElement(w+"spacing",new XAttribute(w+"before",h?(model==1?120:205):0),new XAttribute(w+"after",h?106:35),new XAttribute(w+"line",model==1?295:350),new XAttribute(w+"lineRule","auto")));
 if((title||sub)&&model!=1)prop.Add(new XElement(w+"jc",new XAttribute(w+"val","center")));
 var runs=new XElement(w+"rPr",new XElement(w+"rFonts",new XAttribute(w+"ascii","Calibri"),new XAttribute(w+"hAnsi","Calibri"),new XAttribute(w+"eastAsia",font)));
 if(h||title)runs.Add(new XElement(w+"b"));
 runs.Add(new XElement(w+"color",new XAttribute(w+"val",h||title?accent:"202833")),new XElement(w+"sz",new XAttribute(w+"val",title?36:h?25:model==1?20:22)));
 body.Add(new XElement(w+"p",prop,new XElement(w+"r",runs,new XElement(w+"t",new XAttribute(XNamespace.Xml+"space","preserve"),Regex.Replace(p.Substring(1),@"[\u0000-\u0008\u000b\u000c\u000e-\u001f]"," ")))));
 }
 body.Add(new XElement(w+"sectPr",new XElement(w+"pgSz",new XAttribute(w+"w",11906),new XAttribute(w+"h",16838)),new XElement(w+"pgMar",new XAttribute(w+"left",900),new XAttribute(w+"right",900),new XAttribute(w+"top",960),new XAttribute(w+"bottom",960),new XAttribute(w+"header",400),new XAttribute(w+"footer",400),new XAttribute(w+"gutter",0))));
 var path=CVPath(args[0],".docx");
 using(var file=new FileStream(path,FileMode.CreateNew,FileAccess.Write,FileShare.None))
 using(var z=new ZipArchive(file,ZipArchiveMode.Create)){
 PutXML(z,"[Content_Types].xml",new XElement(typ+"Types",new XElement(typ+"Default",new XAttribute("Extension","rels"),new XAttribute("ContentType","application/vnd.openxmlformats-package.relationships+xml")),new XElement(typ+"Default",new XAttribute("Extension","xml"),new XAttribute("ContentType","application/xml")),new XElement(typ+"Override",new XAttribute("PartName","/word/document.xml"),new XAttribute("ContentType","application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"))));
 PutXML(z,"_rels/.rels",new XElement(rel+"Relationships",new XElement(rel+"Relationship",new XAttribute("Id","rId1"),new XAttribute("Type","http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument"),new XAttribute("Target","word/document.xml"))));
 PutXML(z,"word/document.xml",new XElement(w+"document",new XAttribute(XNamespace.Xmlns+"w",w),body));
 }
 return path;
 }
 static string CheckedAttachment(string leaf){
 if(leaf!=Path.GetFileName(leaf)||!Regex.IsMatch(leaf,@"^简历-[\p{L}\p{N} _.-]+-\d{8}-\d{6}-\d{3}\.(pdf|docx)$"))throw new Exception("请重新导出这个版本。");
 string path=Path.Combine(cvDir,leaf);
 if(!File.Exists(path)||(File.GetAttributes(path)&FileAttributes.ReparsePoint)!=0)throw new Exception("文件已移动，请重新导出。");
 return path;
 }
 WebView2 layoutPane;
 string lastLayout;
 async void RenderSheet(string raw,bool refresh){
 try {
 if(refresh&&(preview==null||preview.IsDisposed||layoutPane==null))return;
 var x=json.Deserialize<string[]>(raw);
 if(x.Length!=2||x[1].Length>550000)throw new Exception("预览内容过长。");
 if(layoutPane==null||preview==null||preview.IsDisposed){
 if(preview!=null&&!preview.IsDisposed)preview.Dispose();
 var f=new Form{Width=850,Height=996,Icon=Icon,StartPosition=FormStartPosition.CenterScreen};
 var pane=new WebView2{Dock=DockStyle.Fill};
 preview=f;layoutPane=pane;f.Controls.Add(pane);f.Show();
 f.FormClosed+=(o,e)=>{if(preview==f){preview=null;layoutPane=null;lastLayout=null;}};
 }
 var viewer=layoutPane;
 lastLayout=x[1];preview.Text="LY 简历预览  ·  "+x[0];
 if(!refresh)preview.Activate();
 if(viewer.CoreWebView2==null){
 await viewer.EnsureCoreWebView2Async(web.CoreWebView2.Environment);
 if(viewer!=layoutPane||viewer.IsDisposed)return;
 var w=viewer.CoreWebView2;
 w.Settings.IsScriptEnabled=false;w.Settings.IsWebMessageEnabled=false;w.Settings.AreHostObjectsAllowed=false;w.Settings.AreDevToolsEnabled=false;
 w.NavigationStarting+=(o,e)=>{if(e.Uri!="about:blank")e.Cancel=true;};
 w.NewWindowRequested+=(o,e)=>e.Handled=true;
 w.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.All);
 w.WebResourceRequested+=(o,e)=>e.Response=w.Environment.CreateWebResourceResponse(null,403,"Blocked","");
 }
 viewer.NavigateToString(lastLayout);
 }catch(Exception){if(preview!=null&&!preview.IsDisposed)Report("预览窗口无法打开，请关闭后重试。");}
 }
}