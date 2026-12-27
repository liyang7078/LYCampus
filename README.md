# LY 求职工作台

一个面向求职者的**本地求职工作台**（Windows 原生版 + macOS 同源 Electron 版，功能同为 0.4.45）：把简历、岗位筛选、投递看板、平台投递、网申填写、面试练习放在同一个桌面窗口里，并通过本机已登录的 AI 智能体（CodeBuddy / Codex / Claude Code / Gemini / DeepSeek Harness）接入技能工作流。

> 本仓库是工作台的「外壳 + 界面 + 平台适配 + 本地存储 + 智能体接入」源码，**非商业许可（PolyForm Noncommercial 1.0.0）**。
> 仓库**只包含参考案例（虚构）数据**：不含 LYSKILL 技能包、不含校招岗位数据、不含任何真实简历或个人信息。

- 作者微信：**liyang7078**（导入 lySkill、校招日更表，或商业授权）
- GitHub 仓库：**https://github.com/liyang7078/LYCampus**（固定下载地址：<https://liyang7078.github.io/LYCampus/> ；程序启动后会自动检测该仓库的新版本并在发现新版时弹窗提醒）

---

## 下载安装

**固定下载地址（永久不变，自动识别 Windows / macOS，推荐只转发这一条）**：<https://liyang7078.github.io/LYCampus/>

- 在 Windows 上打开 → 给出 Windows 安装包；在 Mac 上打开 → 给出 macOS 安装包（发布后自动按 Apple 芯片 / Intel 给出对应下载按钮）。
- 该页面由本仓库 [`docs/index.html`](docs/index.html) 经 GitHub Pages 提供，地址不含版本号、长期有效。

### Windows（x64）

- **永远最新版直链（固定不变）**：<https://github.com/liyang7078/LYCampus/releases/latest/download/LYCampus-Setup.exe>
  - 永久链接：GitHub 会把 `/releases/latest/` 自动指向当前最新正式版，下载到的文件名固定为 `LYCampus-Setup.exe`，发出去不用随版本改，也不需要登录 GitHub。
- 发布页（可看版本说明与历史版本）：<https://github.com/liyang7078/LYCampus/releases/latest>
- 下载后双击安装即可；已装旧版的电脑启动后会自动检测新版并弹窗提醒。安装包不内置技能包与岗位数据，装好后按界面提示导入。

### macOS

- 固定下载地址会自动匹配最新发布里对应芯片的 `.dmg`（`arm64` / `x64` / `universal`），按芯片给出两个按钮。
- 最近已发布的 macOS 安装包为 0.4.37（0.4.44 / 0.4.45 的 dmg 待在 macOS 运行器构建后追加）：
  - Apple 芯片（M 系列）：`…/releases/download/v0.4.37/LYCampus-0.4.37-arm64.dmg`（135,242,333 B，sha256 `a2e84ee0…41ea`）
  - Intel 芯片：`…/releases/download/v0.4.37/LYCampus-0.4.37-x64.dmg`（143,432,473 B，sha256 `b0b0ef33…6f7d`）
- 安装包由 GitHub Actions `macos-dmg` 工作流在 macOS 运行器上打包，追加到对应 Release；新版本发布后固定下载页会自动换成新版按钮。
- 安装包为 **ad-hoc 签名、未做 Apple 开发者签名与公证**：首次打开若提示「无法验证开发者 / 已损坏」，请在 App 上右键选「打开」，或到「系统设置 → 隐私与安全性」点「仍要打开」。源码与构建说明见 [`mac/README.md`](mac/README.md)。

---

## 功能概览

| 模块 | 说明 |
|---|---|
| 简历定位 / 简历制作 | 结合个人资料与 AI 做方向定位；在版本库里维护通用版、方向版、岗位专版 |
| 岗位筛选 | 导入自己的校招岗位表（xlsx / csv），本地排序与筛选（不依赖云端） |
| 投递看板 / 日常跟进 / 投递分析 | 17 列投递台账、状态流转、看板统计与本地分析 |
| 网申队列 | 把要投的岗位加入队列；用独立登录浏览器登录官网，按网申档案自动填写（停在提交前），卡住可打开清单逐项复制 |
| 平台投递 | BOSS 直聘 / 智联招聘 / 前程无忧 / 猎聘 / 应届生 的平台页内自动化（打开、搜索、读取、核对、投递/打招呼），登录与验证由本人完成；神仙外企 / LinkedIn / Indeed 未经实测验收，暂不显示入口（配置保留） |
| 面试教练 | 先问 4 项情况 → 试答一题摸底 → 按诊断定练法；本地练习 + 可选 AI 点评（接入智能体后生效） |
| 我的资料 / 网申档案 | 本地保存求职意向、素材、175 个网申字段（必填 / 应届求职常用 / 社会招聘常用 / 低频，分区保存）；支持 PDF / DOCX / TXT / Markdown 与图片版简历识别（JPG / PNG / WEBP，仅 CodeBuddy 通道）；「简历图片附件」用于打招呼时发送 |
| 技能库 | 导入 lySkill 技能包后，各板块调用对应技能；未导入时部分功能会弹窗提示 |
| 环境自检 | 首次打开检查数据目录、WebView2、.NET、Node、智能体 CLI、技能包等 |
| 版本更新 | 启动自动检测 GitHub 仓库新版并弹窗提醒；设置页可手动检查 |

## 目录结构

```
├─ src/                  C# 宿主（.NET Framework 4.8 WinForms + WebView2）
│  ├─ build.ps1          构建脚本（csc）
│  ├─ LY.cs / LY.manifest / LY.config / LY.ico
│  └─ …                  其余 .cs 源文件
├─ ui/                   WebView 界面（HTML / CSS / JS / PDF.js / cmaps），Windows / macOS 共用
├─ mac/                  macOS 同源版（Electron 壳 + 共享 ui/，见 mac/README.md）
├─ licenses/             第三方许可原文（WebView2、PDF.js 等）
├─ examples/             参考案例（虚构岗位表 + 虚构简历）
├─ docs/                 架构说明、数据边界、下载页（index.html → GitHub Pages）
├─ README.md / LICENSE / NOTICE / DISCLAIMER.md / PRIVACY.md
├─ CONTRIBUTING.md / SECURITY.md / THIRD-PARTY-NOTICES.md / CHANGELOG.md
└─ .gitignore / .gitattributes / .editorconfig
```

## 从源码构建

### Windows（.NET Framework + WebView2）

**环境要求**

- Windows 10/11 x64
- .NET Framework 4.8（系统自带 `csc.exe`）
- Microsoft Edge WebView2 运行时（Evergreen）
- Microsoft.Web.WebView2 SDK 的两个引用 DLL（**不随仓库分发**）

**放置 WebView2 SDK 引用**

从 NuGet 下载 `Microsoft.Web.WebView2` 包，解压后把下面两个文件复制到仓库根目录的 `lib\`：

```
lib\Microsoft.Web.WebView2.Core.dll
lib\Microsoft.Web.WebView2.WinForms.dll
```

（DLL 已列入 `.gitignore`，不会进入版本提交。）

**构建**

```powershell
cd src
powershell -ExecutionPolicy Bypass -File .\build.ps1
```

生成 `LYCampus.exe` 与 `LYCampus.exe.config`。`build.ps1 -TestMode` 生成带测试入口的 `LYTest.exe`。

**本地运行还需要（不随仓库分发）**

- `ui/` 与 `WebView2Loader.dll`（随 WebView2 SDK / 运行时提供）和 `LYCampus.exe` 放在同一目录
- 可选：`runtime/python` 便携运行时（网申自动填表引擎需要，非必需）
- 可选：LYSKILL 技能包（在「连接与设置 → LYSKILL 模块 → 导入考生版 ZIP」导入；未导入时相关功能会弹窗提示）

### macOS（Electron 同源版）

需在 macOS 上执行（Node.js 20+）：

```sh
cd mac
node sync.cjs          # 同步仓库根 ui/ 到 app/ui，校验基线，生成单文件 LY-Mac-0.4.html
cd app
npm ci
npm start              # 运行；打包：npm run dist:arm64 / npm run dist:x64（electron-builder，产物在 app/dist）
```

系统层差异（内嵌窗口、智能体 CLI 路径、Python 3.13、原件保存、更新检测）与待验证项见 [`mac/README.md`](mac/README.md)。

## 数据与许可

- **数据全部保存在本机**（默认 `D:\LY求职工作台`，没有 D 盘时在用户目录）。不登录、不上传；仅当你主动发送消息时，内容交给你自己选择的智能体 CLI 处理。
- **非商业许可**：个人学习、研究、实验、非商业使用、修改均可；**禁止商用**。详见 `LICENSE`。
- **免责声明**：本工具非官方工具，与任何招聘平台无关联；使用平台自动化功能的合规与账号风险由使用者自行承担。详见 `DISCLAIMER.md`。

## 导入 lySkill / 校招日更表

工作台的部分功能依赖作者单独提供的资产，不会出现在本仓库：

1. **lySkill 技能包**（LYSKILL 考生版等）：用于简历、岗位、投递、面试等 AI 技能。
2. **校招日更表**：校招岗位汇总表（xlsx / csv），放到「岗位下载」文件夹后由岗位筛选导入。

缺件时界面会弹窗提示：**本功能需要导入 lySkill 或校招日更表，请联系作者 v：liyang7078**。

## 许可摘要（非法律意见）

| 行为 | 是否允许 |
|---|---|
| 个人学习、研究、实验、非商业使用 | ✅ |
| 修改源码、非商业分发（保留署名与许可） | ✅ |
| 商业使用、企业内部经营使用、付费产品/服务内使用 | ❌ |
| 移除版权声明、以作者名义或商标推广衍生品 | ❌ |

商业授权请联系作者微信 **liyang7078**。
