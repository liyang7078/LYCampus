# 第三方组件与许可（Third-Party Notices）

本项目使用的第三方组件、许可与获取方式如下。相关许可原文见 `licenses/` 目录或对应组件包。

| 组件 | 用途 | 许可 | 是否随本仓库分发 |
|---|---|---|---|
| Microsoft Edge WebView2 SDK / Runtime | 内嵌浏览器内核 | Microsoft 软件许可（见 `licenses/WebView2.txt`、`licenses/WebView2-notice.txt`） | 仓库不含二进制；运行需自行安装 WebView2 Runtime 与 SDK 引用 |
| PDF.js（`ui/pdf.mjs`、`ui/pdf.worker.mjs`） | 本机读取 PDF 简历 | Apache License 2.0（见 `licenses/PDFjs.txt`） | 是 |
| PDF.js cmaps（`ui/cmaps/`） | PDF 字体映射表 | Apache License 2.0（见 `licenses/pdfjs-cmaps-LICENSE.txt`） | 是 |
| fflate（`mac/app/ui/fflate.js`） | macOS 版浏览器内 zip 处理 | MIT（见 `mac/app/ui/fflate-LICENSE.txt`） | 是 |
| .NET Framework（csc） | 编译宿主程序 | Microsoft 软件许可 | 否（使用系统自带） |
| Python + Playwright（便携运行时） | 可选：网申自动填表引擎 | PSF / Apache-2.0 等 | 否（不随仓库分发） |
| LYSKILL 技能包、内置引擎、校招数据 | 可选：专业能力与数据 | 作者另行授权 | 否（不随仓库分发） |

> 若你基于本项目再分发，请一并保留 `LICENSE`、`NOTICE` 与本文件。
