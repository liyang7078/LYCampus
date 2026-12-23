param([switch]$TestMode)
# 构建 LY 求职工作台可执行文件。需要 Windows + .NET Framework 4.8 的 csc.exe。
# 编译前请把 Microsoft.Web.WebView2 的以下两个 DLL 放到仓库根目录的 lib\ 下（不随仓库分发）：
#   Microsoft.Web.WebView2.Core.dll / Microsoft.Web.WebView2.WinForms.dll
# 获取方式见 README「从源码构建」。
$ErrorActionPreference='Stop'
Push-Location (Join-Path $PSScriptRoot '..')
try{
  $cache=Join-Path (Get-Location) '.build-cache'
  New-Item -Path $cache -ItemType Directory -Force | Out-Null
  $env:TEMP=$cache;$env:TMP=$cache
  foreach($dll in @('lib\Microsoft.Web.WebView2.Core.dll','lib\Microsoft.Web.WebView2.WinForms.dll')){if(!(Test-Path $dll)){throw "缺少 $dll，请先按 README 放置 WebView2 SDK 文件"}}
  $extra=@()
  foreach($file in (Get-ChildItem -LiteralPath .\ui -File -Filter '*.js')){if($file.Name -ne 'reader.js'){$extra+=("/resource:ui\"+$file.Name+",scripts."+$file.Name)}}
  $name='LYCampus.exe'
  if($TestMode){$extra+= '/define:TEST';$name='LYTest.exe'}
  $sources=Get-ChildItem -LiteralPath .\src -File -Filter '*.cs' | ForEach-Object { $_.FullName }
  & "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /codepage:65001 /nologo /target:winexe /win32icon:src\LY.ico /win32manifest:src\LY.manifest /platform:x64 /optimize+ "/out:$name" /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.Web.Extensions.dll /r:System.IO.Compression.dll /r:System.IO.Compression.FileSystem.dll /r:System.Xml.Linq.dll /r:lib\Microsoft.Web.WebView2.Core.dll /r:lib\Microsoft.Web.WebView2.WinForms.dll @extra $sources
  if($LASTEXITCODE -ne 0){throw '编译失败'}
  Copy-Item -LiteralPath src\LY.config -Destination "$name.config" -Force
  Write-Output "已生成 $name"
}finally{Pop-Location}
