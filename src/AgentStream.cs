using System;
using System.IO;
using System.Text;
using System.Linq;
using System.Diagnostics;
using System.Collections;
using System.Collections.Generic;
using System.Threading.Tasks;
partial class LY {
 string agentToken="";
 bool stopped;
 void PushAgent(string phase,string text=""){
 if(!IsDisposed&&web.CoreWebView2!=null&&!String.IsNullOrEmpty(agentToken))
 web.CoreWebView2.PostWebMessageAsJson(json.Serialize(new{token=agentToken,phase=phase,content=text}));
 }
 object CancelAgent(string token){
 if(!running||token!=agentToken)return false;
 stopped=true;
 if(workJob!=IntPtr.Zero)TerminateJobObject(workJob,1);
 return true;
 }
 static object Entry(object root,string name){
 var d=root as Dictionary<string,object>;object o;
 return d!=null&&d.TryGetValue(name,out o)?o:null;
 }
 static string Field(object root,string name){return Entry(root,name) as string??"";}
 class AgentResult{public string Text="",Session="";}
 async Task<AgentResult> StreamReply(StreamReader reader,bool buddy){
 var parts=new StringBuilder();string full="",final="",line;var res=new AgentResult();
 bool first=true,bad=false,done=false;
 var tick=Stopwatch.StartNew();
 while((line=await reader.ReadLineAsync())!=null){
 if(stopped||line.Length>2000000||!line.TrimStart().StartsWith("{"))continue;
 object x;try{x=json.DeserializeObject(line);}catch{continue;}
 string kind=Field(x,"type");
 if(first){PushAgent("connected");first=false;}
 if(!buddy){
 if(kind=="thread.started")res.Session=Field(x,"thread_id");
 var item=Entry(x,"item");
 if(kind=="item.completed"&&Field(item,"type")=="agent_message")PushAgent("text",Field(item,"text"));
 continue;
 }
 var ev=Entry(x,"event")??x;
 if(kind=="system"&&Field(x,"subtype")=="init"){string sid0=Field(x,"session_id");if(sid0!="")res.Session=sid0;}
 if(kind=="result"){done=true;bad=Object.Equals(Entry(x,"is_error"),true);final=Field(x,"result");string sid=Field(x,"session_id");if(sid!="")res.Session=sid;continue;}
 if(kind=="assistant"){
 var blocks=Entry(Entry(x,"message"),"content") as IEnumerable;
 if(blocks!=null){var sb=new StringBuilder();foreach(object b in blocks)if(Field(b,"type")=="text")sb.Append(Field(b,"text"));if(sb.Length>0)full=sb.ToString();}
 if(full.Length>0&&full.Length<=42000)PushAgent("text",full);
 }else if(Field(ev,"type")=="content_block_delta"){
 object delta=Entry(ev,"delta");
 if(Field(delta,"type")!="text_delta")continue;
 if(parts.Length>42000){bad=true;continue;}
 bool start=parts.Length==0;
 parts.Append(Field(delta,"text"));
 if(start||tick.ElapsedMilliseconds>70){PushAgent("text",parts.ToString());tick.Restart();}
 }
 }
 if(bad||!done)return res;
 res.Text=!String.IsNullOrWhiteSpace(final)?final:full;
 return res;
 }
}