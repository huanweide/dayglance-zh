<div align="center">

# 日历计划

**日历 + 计划 + 复盘，一屏看完。** 跨日长期计划是一根连续的长条，每天的计划与复盘直接写在当天面板里，写完点亮。

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Version](https://img.shields.io/badge/version-5.18.1--zh-blue.svg)](https://github.com/huanweide/dayglance-zh/releases)
[![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20Web-lightgrey.svg)](#从源码运行)
[![Tests](https://img.shields.io/badge/tests-45%20passing-brightgreen.svg)](#从源码运行)

[直接使用](#直接使用) · [功能特点](#功能特点) · [截图](#截图) · [从源码运行](#从源码运行) · [与上游的关系](#与上游的关系)

![月历与当天面板](screenshots/zh/month.png)

</div>

---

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

内置 Electron + electron-updater：应用启动后自动检查更新，发现新版本自动下载，重启后安装。安装包与 `latest.yml` 作为 Release 资产提供。

## 截图

| 月历 + 当天面板 | 年总览 |
|---|---|
| ![月历](screenshots/zh/month.png) | ![年总览](screenshots/zh/year.png) |

| 计划空间 | 手机 |
|---|---|
| ![计划空间](screenshots/zh/projects.png) | <img src="screenshots/zh/mobile.png" width="300" alt="手机月历" /> |

## 直接使用

1. 打开 [Releases](https://github.com/huanweide/dayglance-zh/releases)，下载 `dayGLANCE.Setup.5.18.1.exe`。
2. 双击安装（当前为未签名构建，Windows 可能提示 SmartScreen，点「更多信息 → 仍要运行」）。
3. 桌面出现「日历计划」快捷方式，双击打开。

免安装版：下载 Release 中的 `win-unpacked` 压缩包，解压后运行 `dayGLANCE.exe`。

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
npx electron-builder --config electron-builder.local.cjs --win nsis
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
