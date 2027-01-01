<div align="center">

<img src="public/tomato-awake.svg" width="82" alt="小番茄">

# 自律之王

**番茄钟 · 自律 · 日历计划 · 时间管理 · 学习复盘**

从今天的计划开始专注，晚上回看完成情况和学习时间。 月历、跨日项目和原有工作台仍可从「日历」「更多」打开。

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Release](https://img.shields.io/badge/release-5.24.0-blue.svg)](https://github.com/huanweide/dayglance-zh/releases)
[![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20Web-lightgrey.svg)](#从源码运行)

[下载 Windows 版](https://github.com/huanweide/dayglance-zh/releases/download/v5.24.0/dayGLANCE.Setup.5.24.0.exe) · [更新说明](https://github.com/huanweide/dayglance-zh/releases/tag/v5.24.0) · [直接使用](#直接使用) · [功能特点](#功能特点) · [截图](#截图) · [从源码运行](#从源码运行) · [与上游的关系](#与上游的关系)

![今天的计划与番茄钟](screenshots/zh/v5.24.0/today.png)

</div>

---

## 学习版

当前版本为 5.24.0。桌面、托盘和计时器共用小番茄，支持浅色与深色。安装包以 Releases 中已发布的版本为准。

1. 在「今天」录入任务，选高、中、低优先级。单击任务右边的播放键开始专注。Windows 版会弹出可拖动、暂停和收起的置顶钟。
2. 番茄、心流和分段都可填写目标，留空默认「专注学习」。番茄默认 25 分钟，时长可改。每轮可休 5 分钟，当天第 4、8、12 轮改为 15 分钟。选择「继续学习」会保留之前的休息时间。连续四轮都不休息，合计可休 30 分钟。
3. 「成就与复盘」默认打开日回顾。切换日、周、月、年，环图直接标出活动、时长和占比。每日笔记与月历共用。专注结束不会代替本人勾选计划。
4. 「提醒」提供 08:00 今日计划、19:00 未完成汇总和临期通知。保持桌面端运行或留在托盘，按需开启登录启动。完全退出或关机期间不能实时通知。
5. 本机 MCP 由「设置 → 本地集成」单独授权。只读查询与写入分别启用。任务工具和专注统计见 [MCP 参考](docs/mcp-tools-reference.md)。

计时与复盘使用本机数据，换电脑前请保留原用户数据目录。系统通知由 Windows 决定是否显示横幅。网页没有跨应用置顶窗口。

## 这个版本适合谁

| 你是谁 | 从这里开始 |
|---|---|
| 只想用，不想配置 | [直接使用](#直接使用)：下载 Windows 安装包，双击即用 |
| 想在浏览器/自己服务器上用 | [从源码运行](#从源码运行)：`npm install` + `npm run dev` |
| 想改代码或合并上游 | [与上游的关系](#与上游的关系)：保留 `upstream`，改动集中在月历与计划模块 |

## 功能特点

### 1. 一眼读完的清晰月历

日期格里直接显示任务标题与开始时间，四个字的中文任务完整显示，不缩成色块。点某一天，右侧当天面板跟着切换；点任务标题直接打开编辑。

### 2. 跨日长期计划是一条连续长条

项目填了开始日期与目标日期，就在月历上画一条横跨多天的长条。跨周自动切片，两端显示 `‹ ›`；多条计划并行时自动分轨，互不遮挡。条内深色填充 = 已完成任务占比。

### 3. 计划与日历双向联动

项目卡点「在日历查看」→ 切到日历、切到月视图、定位开始日，并自动只显示这个计划。点月历上的长期条 → 打开项目面板；点目标条 → 回到计划空间并聚焦该目标。

### 4. 每日计划 / 复盘，写在界面里

桌面右侧当天面板、手机当天清单里直接写；停顿 0.9 秒或失焦自动保存。月历上的红黄点只是内外联动标识：写过就点亮，首次写出有脉冲动画和轻提示音。点圆点或顶部按钮，只做「选中该日 + 聚焦输入框」，不弹小窗。

### 5. 按月查看与筛选

顶部固定一条「本月 · N 个计划 · 完成 X/Y」，翻月自动更新；计划 chips 一键筛选，只看某个计划的任务与长条，再点「全部」恢复。

### 6. 年总览

12 个月缩略图，有计划/目标的月份标出计数；点日期直接回到该月并选中，年份箭头可翻年。

### 7. 中文界面

菜单、月历、计划空间、Obsidian 笔记面板、窗口标题、PWA 名称全部中文；简体中文词条与英文包 key 一一对齐（2928 条，零缺失）。

### 8. Windows 桌面与自动更新

本仓库的 Windows 安装版联网启动后检查更新。开启自动下载后，按提示重启即可安装。安装包与更新清单沿用 dayGLANCE 文件名。

## 截图

下面是 5.24.0 的日回顾和沉浸专注界面，使用示例数据。

![日回顾与活动用时](screenshots/zh/v5.24.0/recap.png)

![沉浸专注](screenshots/zh/v5.24.0/focus.png)

| 月历 + 当天面板 | 年总览 |
|---|---|
| ![月历](screenshots/zh/month.png) | ![年总览](screenshots/zh/year.png) |

| 计划空间 | 手机 |
|---|---|
| ![计划空间](screenshots/zh/projects.png) | <img src="screenshots/zh/mobile.png" width="300" alt="手机月历" /> |

## 直接使用

1. 在 [Releases](https://github.com/huanweide/dayglance-zh/releases) 下载 `dayGLANCE.Setup.5.24.0.exe` 和校验清单。
2. 这是未签名的 Windows x64 安装包。核对下载来源和 SHA-256 后再安装。
3. 打开 dayGLANCE，原版日历从「更多」进入。

## 从源码运行

```bash
npm install
npm run dev          # 开发服务器
npm run build        # 网页构建，产物在 dist/
npx vitest run       # 测试
```

Windows 安装包：

```bash
npx vite build --config vite.config.electron.js
npx tsc -p tsconfig.electron.json
npx tsc -p tsconfig.electron.preload.json
npx electron-builder --config electron-builder.config.cjs --win nsis --x64 --publish never --config.directories.output=C:/dg-dist
```

输出在 `C:/dg-dist`（纯 ASCII 路径，避开 NSIS 在中文路径下的执行失败）。

## 数据与隐私

- 任务、项目、计划/复盘都保存在本机（localStorage / IndexedDB），不上传服务器。
- 每日计划/复盘使用独立键 `day-planner-daily-plan`、`day-planner-daily-review`，不进入现有的备份与同步链路。
- AI 的 key 手填优先；也可用环境变量（`DEEPSEEK_API_KEY` / `SILICONFLOW_API_KEY`），生产构建默认不打包 key。

## 与上游的关系

本项目基于开源项目 [dayGLANCE](https://github.com/krelltunez/dayGLANCE)（v5.18.1，MIT）改良，保留其 MIT 协议与原作者版权。上游远程保留为 `upstream`，可随时合并：

```bash
git fetch upstream
git merge upstream/main
```

本仓库改动集中在 `src/components/month/`、`src/components/projects/`、`src/App.jsx`、`src/utils/plannerCalendar.js`、`src/utils/dayMarks.js` 与 `public/locales/zh-CN/`。

## License

[MIT](LICENSE) · 原项目版权归 krelltunez 与 GLANCE Apps 所有。
