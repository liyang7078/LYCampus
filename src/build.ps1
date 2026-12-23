param([switch]$TestMode)
$ErrorActionPreference='Stop'
Push-Location (Join-Path $PSScriptRoot '..')
try{
  $env:TEMP=Join-Path (Get-Location) '..\..\开发\编译缓存'
  New-Item -Path $env:TEMP -ItemType Directory -Force | Out-Null
  $env:TMP=$env:TEMP
  $extra=@()
  foreach($file in (Get-ChildItem -LiteralPath .\ui -File -Filter '*.js')){if($file.Name -ne 'reader.js'){$extra+=("/resource:ui\"+$file.Name+",scripts."+$file.Name)}}
  $name='LYCampus.exe'
  if($TestMode){$extra+= '/define:TEST';$name='LYTest.exe'}
  & "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /codepage:65001 /nologo /target:winexe /win32icon:LY.ico /win32manifest:source\LY.manifest /platform:x64 /optimize+ "/out:$name" /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.Web.Extensions.dll /r:System.IO.Compression.dll /r:System.IO.Compression.FileSystem.dll /r:System.Xml.Linq.dll /r:Microsoft.Web.WebView2.Core.dll /r:Microsoft.Web.WebView2.WinForms.dll @extra source\LY.cs source\Integration.cs source\Storage.cs source\Filter.cs source\Lab.cs source\Windows.cs source\Modules.cs source\Platforms.cs source\ResumeFiles.cs source\AgentStream.cs source\AutoFill.cs source\Control.cs source\Updater.cs
  if($LASTEXITCODE -ne 0){throw '编译失败'}
  Copy-Item -LiteralPath source\LY.config -Destination "$name.config" -Force
}finally{Pop-Location}
