using System;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Collections.Generic;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

// 本机临时控制口（0.4.12）：只在 本机数据\临时文件\临时控制口.flag 存在时启动。
// 仅监听 127.0.0.1，随机口令写入 临时控制口令.txt；供自动化测试无鼠标、无前台切换地读取页面与执行页内函数。
partial class LY {
 static TcpListener ctlServer;
 static int ctlPort;
 static string CtlFlagFile(){return Path.Combine(home,"临时文件","临时控制口.flag");}
 static string CtlTokenFile(){return Path.Combine(home,"临时文件","临时控制口令.txt");}
 static void ControlStart(WebView2 view){
  try{
   if(!File.Exists(CtlFlagFile()))return;
   int port=18765;try{int p;if(int.TryParse(Read(CtlFlagFile()).Trim(),out p)&&p>=1024&&p<=65535)port=p;}catch{}
   var token=Guid.NewGuid().ToString("N");
   File.WriteAllText(CtlTokenFile(),token,utf);
   var l=new TcpListener(IPAddress.Loopback,port);l.Start();ctlServer=l;ctlPort=port;
   var th=new Thread(()=>ControlLoop(view,token)){IsBackground=true};th.Start();
   TLog("control on 127.0.0.1:"+port);
  }catch(Exception ex){TLog("control fail "+ex.Message);}
 }
 static string ControlState(){return ctlServer==null?"off":"on:"+ctlPort;}
 static void ControlLoop(WebView2 view,string token){
  while(true){
   try{
    var c=ctlServer.AcceptTcpClient();
    ThreadPool.QueueUserWorkItem(_=>{try{ControlOne(view,token,c);}catch(Exception ex){TLog("ctl one "+ex.Message);}finally{try{c.Close();}catch{}}});
   }catch(Exception ex){TLog("ctl accept "+ex.Message);Thread.Sleep(500);}
  }
 }
 static void ControlOne(WebView2 view,string token,TcpClient c){
  c.ReceiveTimeout=15000;
  var ns=c.GetStream();
  var head=new MemoryStream();
  var buf=new byte[8192];
  int hdrEnd=-1,len=0;
  while(true){
   byte[] arr=head.ToArray();
   if(hdrEnd<0){
    string hs=Encoding.ASCII.GetString(arr);
    int i=hs.IndexOf("\r\n\r\n");
    if(i>=0){
     hdrEnd=i+4;
     int ci=hs.IndexOf("\r\nContent-Length:",StringComparison.OrdinalIgnoreCase);
     if(ci>=0){int e=hs.IndexOf("\r\n",ci+2);if(e>0){int.TryParse(hs.Substring(ci+17,e-ci-17).Trim(),out len);}}
    }
   }
   if(hdrEnd>=0&&arr.Length>=hdrEnd+len)break;
   if(arr.Length>4000000)break;
   int n=ns.Read(buf,0,buf.Length);if(n<=0)break;
   head.Write(buf,0,n);
  }
  var all=head.ToArray();
  if(hdrEnd<0||all.Length<hdrEnd)return;
  var hstr=Encoding.ASCII.GetString(all,0,hdrEnd);
  string first=hstr.Substring(0,hstr.IndexOf('\n')).Trim();
  var ps=first.Split(' ');
  string path=ps.Length>1?ps[1]:"/";
  int blen=all.Length-hdrEnd;if(len>0&&len<blen)blen=len;
  var body=new byte[blen];if(blen>0)Buffer.BlockCopy(all,hdrEnd,body,0,blen);
  Dictionary<string,string> req=null;
  try{req=json.Deserialize<Dictionary<string,string>>(Encoding.UTF8.GetString(body));}catch{}
  string tk=req!=null&&req.ContainsKey("token")?req["token"]:"";
  if(tk!=token){ControlReply(ns,403,"text/plain","denied");return;}
  if(path.StartsWith("/shot")){
   byte[] png=ControlShot(view);
   if(png==null||png.Length==0){ControlReply(ns,500,"text/plain","shot failed");return;}
   ControlReply(ns,200,"image/png",png);return;
  }
  if(path.StartsWith("/eval")){
   string code=req!=null&&req.ContainsKey("code")?req["code"]:"";
   string pane=req!=null&&req.ContainsKey("pane")?req["pane"]:"";
   ControlReply(ns,200,"application/json",pane==""?ControlEval(view,code):ControlEvalPane(pane,code));return;
  }
  if(path.StartsWith("/cdp")){
   string cdpPane=req!=null&&req.ContainsKey("pane")?req["pane"]:"";
   string cdpMethod=req!=null&&req.ContainsKey("method")?req["method"]:"";
   string cdpPars=req!=null&&req.ContainsKey("params")?req["params"]:"{}";
   ControlReply(ns,200,"application/json",ControlCdp(view,cdpPane,cdpMethod,cdpPars));return;
  }
  ControlReply(ns,404,"text/plain","not found");
 }
 static void ControlReply(NetworkStream ns,int code,string ct,string s){ControlReply(ns,code,ct,Encoding.UTF8.GetBytes(s));}
 static void ControlReply(NetworkStream ns,int code,string ct,byte[] data){
  string h="HTTP/1.1 "+code+" OK\r\nContent-Type: "+ct+"\r\nContent-Length: "+data.Length+"\r\nConnection: close\r\n\r\n";
  var hb=Encoding.ASCII.GetBytes(h);ns.Write(hb,0,hb.Length);ns.Write(data,0,data.Length);
 }
 static void ControlRun(WebView2 view,Func<Task> fn,Action<Exception> fail){
  try{view.BeginInvoke(new Action(async()=>{try{await fn();}catch(Exception ex){fail(ex);}}));}catch(Exception ex){fail(ex);}
 }
 static string ControlCdp(WebView2 mainView,string pane,string method,string pars){
  if(string.IsNullOrEmpty(method)||method.Length>120||pars==null||pars.Length>20000)return "{\"error\":\"bad cdp\"}";
  WebView2 v=mainView;
  if(!string.IsNullOrEmpty(pane)){v=null;lock(paneLock){portals.TryGetValue(pane,out v);}}
  if(v==null||v.IsDisposed)return "{\"error\":\"no pane\"}";
  string res=null;Exception err=null;var ev=new ManualResetEventSlim(false);
  ControlRun(v,async()=>{try{var core=v.CoreWebView2;if(core==null)throw new Exception("view not ready");res=await core.CallDevToolsProtocolMethodAsync(method,pars);}finally{ev.Set();}},ex=>{err=ex;ev.Set();});
  if(!ev.Wait(30000))return "{\"error\":\"cdp timeout\"}";
  if(err!=null)return "{\"error\":"+json.Serialize(err.Message)+"}";
  return res??"{}";
 }
 static string ControlEvalPane(string key,string code){
  WebView2 p=null;lock(paneLock){portals.TryGetValue(key,out p);}
  if(p==null||p.IsDisposed)return "{\"error\":\"no pane\"}";
  return ControlEvalCore(p,code);
 }
 static string ControlEval(WebView2 view,string code){return ControlEvalCore(view,code);}
 static string ControlEvalCore(WebView2 view,string code){
  if(string.IsNullOrEmpty(code)||code.Length>200000)return "{\"error\":\"bad code\"}";
  var par=new Dictionary<string,object>();
  par["expression"]=code;par["awaitPromise"]=true;par["returnByValue"]=true;par["userGesture"]=true;
  string arg=json.Serialize(par),res=null;Exception err=null;var ev=new ManualResetEventSlim(false);
  ControlRun(view,async()=>{try{var core=view.CoreWebView2;if(core==null)throw new Exception("view not ready");res=await core.CallDevToolsProtocolMethodAsync("Runtime.evaluate",arg);}finally{ev.Set();}},ex=>{err=ex;ev.Set();});
  if(!ev.Wait(120000))return "{\"error\":\"eval timeout\"}";
  if(err!=null)return "{\"error\":"+json.Serialize(err.Message)+"}";
  return res??"{\"error\":\"no result\"}";
 }
 static byte[] ControlShot(WebView2 view){
  byte[] png=null;var ev=new ManualResetEventSlim(false);
  ControlRun(view,async()=>{try{using(var ms=new MemoryStream()){await view.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,ms);png=ms.ToArray();}}catch{}ev.Set();},ex=>ev.Set());
  return ev.Wait(20000)?png:null;
 }
}
