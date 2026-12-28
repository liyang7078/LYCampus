# LY 求职工作台 · macOS 版（同源版 0.4.51）

macOS 版用 Electron 封装**同一套界面与业务逻辑**（仓库根 `ui/`），功能蓝本是本仓库的 Windows 0.4.51 源码；本目录只做系统层移植（窗口、文件对话框、本机智能体 CLI、内嵌浏览器、CDP、Python 引擎调度）。界面脚本与 `call(op, arg)` 协议与 Windows 版一致。

许可：与仓库根 `LICENSE` 一致（PolyForm Noncommercial License 1.0.0，非商业）；内嵌的 `ui/fflate.js` 为 MIT（见 `ui/fflate-LICENSE.txt`）。

## 文件与 Windows 源码对应

| 本目录 | Windows 0.4.51 | 作用 |
|---|---|---|
| `app/main.cjs` | `src/LY.cs`（消息分发）+ `Program.cs` | 窗口、IPC `local`/`nav`/`agent-progress`、目录、导出、状态持久化 |
| `app/preload.cjs` | — | 暴露 `lyDesktop.request / onAddress / onAgent / onCommand` |
| `app/portal.cjs` | `src/Platforms.cs` | 招聘网站 BrowserWindow、隔离分区、CDP 注入（分段输入、图片注入）、反指纹 |
| `app/engine.cjs` | `src/Filter.cs` / `Storage.cs`（规则部分） | 调用本机 Python 3.13 规则目录（授权校验 + `run.pyc`） |
| `app/skills.cjs` | `src/Modules.cs` | ZIP 解析、考生版技能安装、`模块说明.json`、自动扫描技能包 |
| `app/agents.cjs` | `src/Integration.cs` + `src/AgentStream.cs` | 智能体探测/登录态/模型/安装/流式调用/取消/超时 |
| `app/autofill.cjs` | `src/AutoFill.cs` | 本机档案查找合并、Python 探测、`apply_run.py`/`manual_sheet.py` 工作流、报告摘要、CDP 9333 |
| `app/updates.cjs` | `src/Updater.cs` | 更新检测（读本仓库 Releases 的 `.dmg`，仅打包后启用） |
| `app/ui/mac.js` | — | `window.chrome.webview` 假桥：把 Windows op 翻成 Electron IPC 或浏览器 IndexedDB 兜底 |
| `app/ui/index.html`、`app/ui/*.js` | `ui/`（同源） | 由 `sync.cjs` 从仓库根 `ui/` 拷贝，不在本目录重复存放 |
| `app/ui/fflate.js` | 无 | 浏览器内 zip 处理（仅 Mac 用） |
| `sync.cjs` | `src/build.ps1`（同类：组装共享前端） | 同步根 `ui/` 到 `app/ui`、校验基线、生成单文件 HTML |
| `baseline.json` | — | 根 `ui/` 文件哈希基线（防前端静默漂移） |

## 构建与运行（在 macOS 上）

环境：macOS 13+、Node.js 20+（含 npm）。

```sh
cd mac
node sync.cjs          # 同步仓库根 ui/ 到 app/ui，校验基线，生成单文件 LY-Mac-0.4.html
cd app
npm ci
npm start
```

也可传入 Windows 0.4.51 开发目录做跨仓同步：

```sh
node sync.cjs /path/to/Windows/开发/源码043
```

打包 dmg（在 macOS 上执行，产物在 `app/dist/`）：

```sh
npm run dist:arm64     # Apple Silicon
npm run dist:x64       # Intel
```

说明：没有 Apple 开发者签名 / 公证证书，产物为 **ad-hoc 签名 dmg**；发布到本仓库 Release 时标签形如 `mac-v0.4.37`，或把资产追加到已有的 `v<版本>` Release（0.4.37 曾追加在 `v0.4.37`，不动 `/releases/latest`）；资产名带 `arm64` / `x64`（或 `universal`），Mac 端「检查更新」按芯片匹配对应 dmg（`app/updates.cjs`），固定下载页 <https://liyang7078.github.io/LYCampus/>（`docs/index.html`）也会自动匹配并给出对应芯片的下载按钮，发布后无需改页面或链接。

### 在 GitHub Actions 上打包（无需 Mac 本机）

仓库 `.github/workflows/macos-dmg.yml`：Actions → **macOS dmg** → Run workflow，输入要追加资产的 Release 标签（须等于 v<package.json version>，如 `v0.4.51`）。运行器（`macos-latest`）依次执行：`node mac/sync.cjs` 合成共享 `ui/` → `npm ci` → `electron-builder --mac dir` 出 arm64 与 x64 两个 `.app` → `codesign --force --deep --sign -` ad-hoc 签名 → `hdiutil` 生成 `dist/LYCampus-<version>-arm64.dmg` / `-x64.dmg` → `gh release upload --clobber` 追加到该 Release，并保留 workflow artifact 7 天。

## 数据目录

`~/Library/Application Support/LYCareer/本机数据`（`岗位下载 / 我的简历 / 定位成果 / 面试复盘 / 技能 / 模块说明.json` 等，与 Windows 版目录结构一致；窗口标题 `LY 求职工作台 · macOS`）。不登录、不上传；仅在你主动发送消息时，内容交给你自己选择的智能体 CLI 处理。

## 与 Windows 版的系统层差异

| 项目 | Windows 版 | macOS 版 |
|---|---|---|
| 内嵌浏览器 | WebView2 | Electron `BrowserWindow`（独立 session 分区） |
| 反自动化标记 | 注入 `navigator.webdriver` 隐藏 + 开关 | 同口径（`AutomationControlled` 开关 + `dom-ready` 注入），不破解验证码/风控 |
| 智能体 CLI | PATH + 常见安装目录 | PATH + Homebrew、`~/.local/bin`、npm 全局、nvm/volta/bun/asdf 等目录 |
| 智能体登录 | 拉起终端命令 | 通过 Terminal（`osascript`）执行登录命令 |
| 取消 / 超时 | JobObject 结束进程树 | 独立进程组 + `kill(-pid, SIGKILL)`（超时 240s） |
| 筛岗 / 网申引擎 | 可带便携 Python 运行时 | 使用本机 CPython 3.13（framework / Homebrew / `/usr/local`），`builtin:false`，不随仓库分发运行时 |
| 简历原件 | 磁盘文件（`chunk` 分段读取） | 原件保存在渲染层 IndexedDB；`open`（定位原件）改为另存副本，`chunk` 不再支持 |
| 更新检测 | `version.json` | 读本仓库 Releases 的 macOS `.dmg`（仅 `app.isPackaged` 时启用） |

## 状态说明

- 本目录为**源码同源移植**：界面与功能对照 Windows 0.4.51 逐项移植；打包已由 GitHub Actions macOS 运行器完成，但尚未在 macOS 实机验证启动、界面、智能体登录与调用、网申脚本实跑（🕐待核）。
- 已发布 macOS 安装包（2026-12-28，追加在 Release `v0.4.51`，与 Windows 资产同一 Release）：
  - `LYCampus-0.4.51-arm64.dmg`（Apple 芯片）135,256,516 B，sha256 `9c851935a0ca29b86906a6176367f8c58270758bce2358cc7027487ae73dc116`
  - `LYCampus-0.4.51-x64.dmg`（Intel）143,556,709 B，sha256 `72d16fb3f02181211779ed5c0d77d340afdfdb62506709623025e4991807985e`
  - 历史：`LYCampus-0.4.50-arm64.dmg`（135,256,517 B，sha256 `4f43112ea0f16cf5f27d32be4977049b0b06b54010276d6e27cfa3f74ffecbc3`）、`LYCampus-0.4.50-x64.dmg`（143,556,705 B，sha256 `380658e5f27b53e01613c551b141ce39e5b2db40c39d0e3e6b17d935a2d0297d`）
  - 历史：`LYCampus-0.4.49-arm64.dmg`（135,256,746 B，sha256 `60ff2318546c02f8b996eaad42ad6190306f9321baab8b2c7844a94ac929ac6c`）、`LYCampus-0.4.49-x64.dmg`（143,556,374 B，sha256 `099fd52abf34f244ca89843d57cc99fc22e148692c1df40b323b63ba23a4dc4b`）
  - 历史：`LYCampus-0.4.37-arm64.dmg`（135,242,333 B，sha256 `a2e84ee0…41ea`）、`LYCampus-0.4.37-x64.dmg`（143,432,473 B，sha256 `b0b0ef33…6f7d`）
  - 历史：`LYCampus-0.4.36-arm64.dmg`（135,242,330 B，sha256 `4d9e5533…71aa`）、`LYCampus-0.4.36-x64.dmg`（143,432,489 B，sha256 `be79feff…746f`）；`LYCampus-0.4.33-arm64.dmg`（135,235,497 B，sha256 `f430cbcb…a300`）、`LYCampus-0.4.33-x64.dmg`（143,539,278 B，sha256 `8c840dfd…75ae`）；`LYCampus-0.4.31-arm64.dmg`（135,233,069 B，sha256 `4689a425…401a`）、`LYCampus-0.4.31-x64.dmg`（144,120,355 B，sha256 `def768eb…ecb3`）；`LYCampus-0.4.30-arm64.dmg`（135,237,414 B，sha256 `d0a5dc27…ce30`）、`LYCampus-0.4.30-x64.dmg`（143,500,106 B，sha256 `56256dbd…1057`）
  - ad-hoc 签名、未公证：首次打开若提示「无法验证开发者 / 已损坏」，右键 App 选「打开」或到「系统设置 → 隐私与安全性」点「仍要打开」。
- 依赖的外部资产（LYSKILL 技能包、校招日更表、规则引擎目录）不随仓库分发，按界面提示导入或由作者授权提供。
