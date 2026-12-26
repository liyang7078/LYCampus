using System;
using System.IO;
using System.Threading.Tasks;
using System.Text;
using System.Diagnostics;
using System.Collections.Generic;
using System.Text.RegularExpressions;
using System.Linq;
partial class LY{
 static readonly string engine=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"engine");
 static readonly string runtime=Path.Combine(engine,@"runtime\python.exe");
 static readonly string script=Path.Combine(engine,"run.pyc");
 static bool Linked(){return File.Exists(script)&&File.Exists(runtime);}
 static string[] Catalog(){
 try{
 string file=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),@".codex\models_cache.json");
 var models=json.Deserialize<Dictionary<string,object>>(Read(file));
 var ids=new List<string>();
 foreach(Dictionary<string,object> m in (System.Collections.IEnumerable)models["models"]){
 if(m.ContainsKey("visibility") && (string)m["visibility"]=="list" && Regex.IsMatch((string)m["slug"],@"^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,70}$"))ids.Add((string)m["slug"]);}
 return ids.ToArray();
 }catch{return new string[0];}}
 StringBuilder tableInput;
 async Task<string> Filter(string s){
 if(tableInput==null||!Linked())throw new Exception("未连接本机筛岗模块，仍可查看原表。");
 var input=tableInput;tableInput=null;
 var start=new ProcessStartInfo(runtime,"-B -I -X utf8 \""+script+"\""){WorkingDirectory=engine,UseShellExecute=false,CreateNoWindow=true,RedirectStandardInput=true,RedirectStandardOutput=true,RedirectStandardError=true,StandardOutputEncoding=utf,StandardErrorEncoding=utf};
 return await Task.Run(async()=>{
 using(var proc=Process.Start(start)){
 try{
 var output=proc.StandardOutput.ReadToEndAsync();var err=proc.StandardError.ReadToEndAsync();
 byte[] bytes=utf.GetBytes(input.ToString());input.Clear();
 await proc.StandardInput.BaseStream.WriteAsync(bytes,0,bytes.Length);proc.StandardInput.Close();
 if(!proc.WaitForExit(90000)){AfKillTree(proc);proc.WaitForExit(5000);throw new Exception("筛选超时，原表已保留。");}
 var result=await output;string msg=await err;
#if TEST
 if(msg.Length>0)File.WriteAllText(Path.Combine(root,"filter-test.txt"),msg,utf);
#endif
 if(proc.ExitCode!=0||result.Length==0||result.Length>32000000)throw new Exception("筛岗模块没有返回有效结果，请检查版本和表格。");
 return result;
 }finally{if(!proc.HasExited){AfKillTree(proc);proc.WaitForExit(5000);}}
 }});
 }
}
