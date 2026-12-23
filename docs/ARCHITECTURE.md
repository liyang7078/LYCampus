# 架构说明（Architecture）

## 总体结构

```
LYCampus.exe（C# .NET Framework 4.8 WinForms 宿主）
  └─ WebView2 窗口，加载 https://ly.localhost/ui/index.html（映射到程序目录 ui/）
        ├─ 界面脚本（ui/*.js）：各板块页面、对白、弹窗、表格
        └─ postMessage → 宿主 call(op, arg) 请求-响应
  └─ 宿主职责：本机文件与数据读写、备份、技能导入、智能体 CLI 调用、平台内嵌窗口、CDP 控制、网申引擎调度
```

## 宿主源码（src/）

| 文件 | 职责（按文件名与调用面归纳） |
|---|---|
| `LY.cs` | 主窗体、WebView2 初始化与资源内嵌、消息路由 `call(op,arg)`、技能导入、自检数据 |
| `Integration.cs` | 智能体 CLI 探测、登录状态、会话/续聊、技能组装、模型调用对接 |
| `Platforms.cs` | 招聘平台内嵌窗口、CDP 控制、输入注入、平台页脚本注入（`ui/platform-page.js`） |
| `AutoFill.cs` | 网申自动填写引擎的调度、环境检查与结果回传 |
| `Storage.cs` | 数据目录、文件存取、登录态快照、备份 |
| `Modules.cs` | 技能/模块安装与说明（“模块”= 技能章节文本绑定） |
| `ResumeFiles.cs` | 简历 docx 读取、资料导出（Word）等 |
| `Filter.cs` | 岗位表筛选与字段匹配（与界面脚本配合） |
| `AgentStream.cs` | 智能体流式输出解析 |
| `Control.cs` | 本机自动化测试用控制口（默认关闭，仅 127.0.0.1） |
| `Lab.cs` | 隔离测试区（仅本机检查 ZIP，不执行脚本、不调模型） |
| `Windows.cs` | Win32 窗口与前台/最小化辅助 |

## 界面脚本（ui/）

- `index.html` 依次加载各板块脚本；`app.js` 负责状态、路由 `go(page)`、本地存储 `saved`、对话底座。
- `modules.js` 维护技能与板块绑定（`bindings` / `primarySkill`）及缺失提醒 `needPack()` / `packTip()`。
- `platforms.js` + `platform-page.js`：招聘平台页的扫描、核对、执行、结果回传协议（`scan / inspect / act / result`）。
- 其他：`jobs.js / match.js / position.js / studio.js / resumes.js`（岗位、定位、简历）、`delivery.js / track.js`（平台投递与看板统计）、`coach.js / training.js`（面试教练）、`autofill.js / afprofile.js / affields.js`（网申填写与档案）、`chat.js / bots.js / conversation.js / intake.js / checkup.js / sheets.js / reader.js`。
- `pdf.mjs`、`pdf.worker.mjs`、`cmaps/` 为 PDF.js 第三方文件。

## 不随仓库分发的外部能力

| 能力 | 说明 |
|---|---|
| LYSKILL 技能包 | 导入后放在本机 `本机数据/技能/`，供各板块调用 |
| 内置网申引擎（`engine/`） | 网申自动填写所需的运行时，由作者单独提供 |
| 便携运行时（`runtime/`） | Python + Playwright，供引擎使用 |
| 校招岗位数据 | 由使用者或授权渠道提供，本仓库只带虚构示例 |

## 构建

见 `README.md`「从源码构建」。`src/build.ps1` 用系统 csc 编译全部 `src/*.cs`，并把 `ui/*.js`（除 `reader.js`）嵌入程序集为 `scripts.<name>.js` 资源；`ui/` 其余文件（HTML、CSS、PDF.js、cmaps、图片）由 WebView2 从磁盘读取。
