# 发布规范（GitHub Release）

目标：对外只需要记住一条链接，永远下载到最新版安装包。

**永久下载链接（固定不变）**

```
https://github.com/liyang7078/LYCampus/releases/latest/download/LYCampus-Setup.exe
```

`/releases/latest/` 由 GitHub 自动指向当前最新正式版，资产名固定为 `LYCampus-Setup.exe`，所以版本升级时链接不用改。

## 固定下载页（自动识别 Windows / macOS）

```
https://liyang7078.github.io/LYCampus/
```

- 页面为 `docs/index.html`（GitHub Pages，源为 `main` 分支 `/docs` 目录，含 `docs/.nojekyll`）；对外只发这一条地址，不随版本变化。
- 打开时按访问设备自动把对应系统排到最前：Windows 用上面的永久直链；macOS 每次实时读取本仓库 Releases，挑选最新正式发布里符合命名规则的 `.dmg`（Apple 芯片 `arm64`/`aarch64`/`apple-silicon`，Intel `x64`/`intel`/`amd64`/`x86_64`，或 `universal`）。
- 发布 macOS 版时沿用固定命名规则：Release 标签形如 `mac-v<版本>`（或 `v<版本>-mac`），资产为 `.dmg` 且名称带 `arm64` / `x64`（或 `universal`）；上传后下载页与 Mac 端「检查更新」（`mac/app/updates.cjs`）会自动识别，无需改页面或链接。
- 未发布 macOS 安装包前，下载页只在 macOS 卡片显示「尚未发布」与 `mac/` 源码说明；不要为占位上传空文件或假资产。
- 下载页只做展示与跳转，不存储安装包，不含统计脚本。
- macOS 包构建：`.github/workflows/macos-dmg.yml`（Actions 手动触发 → 输入已有 Release 标签，如 `v0.4.43`（须等于 v<package.json version>））在 GitHub 托管 macOS 运行器上执行 `electron-builder --mac dir`（arm64 + x64）→ ad-hoc `codesign` → `hdiutil`，产出 `LYCampus-<version>-arm64.dmg` / `-x64.dmg` 并 `gh release upload --clobber` 追加到该 Release。**不要把 macOS 资产放到单独新建的更新 Release**：`/releases/latest` 一旦指向没有 `LYCampus-Setup.exe` 的 Release，Windows 永久直链会 404（除非给旧 Release 显式 `make_latest`）。

## 每次发版的步骤

1. **本地打包**：`开发/源码043/release.ps1` 产出 `交付记录/LYCampus-<ver>-Setup.exe`，并用 `--install-only --target=…\程序\<ver>` 验证安装；本地归档文件名保留版本号，便于回滚。
2. **更新仓库文件**：`version.json`（`version` / `tag` / `note`；`setup` 始终写永久链接 `…/releases/latest/download/LYCampus-Setup.exe`）、`CHANGELOG.md`；提交并推送 `main`。
3. **建 Release**：tag 用 `v<ver>`，标题 `LY 求职工作台 <ver>`，说明取 `CHANGELOG.md` 对应段。**不要**勾选 prerelease、不要留作草稿（否则 `/releases/latest/` 会跳过它）。
4. **上传资产**：每个 Release 只上传一个 exe，资产名必须是 `LYCampus-Setup.exe`：
   - 创建 Release 上传：`POST https://uploads.github.com/repos/liyang7078/LYCampus/releases/<release_id>/assets?name=LYCampus-Setup.exe`（`Content-Type: application/octet-stream`，body 为安装包）。
   - 已存在的 Release 补传：同理，`name=` 写固定名即可，不必改本地文件名。
5. **验证**：
   - 不登录 anonymously 访问永久链接返回 200（会 302 到 `release-assets.githubusercontent.com`）；
   - Release 资产大小、`sha256` 与本地 `交付记录/LYCampus-<ver>-Setup.exe` 一致；
   - `version.json` 的 `setup` 是永久链接，且程序内「检查更新」返回最新版本。
6. **可选**：若更新检测退回 jsDelivr，需 purge `@main/version.json` 缓存（`https://purge.jsdelivr.net/gh/liyang7078/LYCampus@main/version.json`）。

## 注意

- 资产名**不要**再带版本号（如 `LYCampus-0.4.28-Setup.exe`）：带版本号会让永久链接失效，每次发版都得重新发链接。
- 上传后不要随意改名或删除该 Release 的固定名资产；删除会导致永久链接 404。
- `v0.4.27` 是过渡版本：同时留有带版本号的归档资产 `LYCampus-0.4.27-Setup.exe` 与固定名 `LYCampus-Setup.exe`（同一文件，SHA256 `45b2096e…`），只为兼容已发出的旧链接；`v0.4.28` 起只传固定名一个。
- 本地 `交付记录/` 里的安装包仍按 `LYCampus-<ver>-Setup.exe` 命名归档。
