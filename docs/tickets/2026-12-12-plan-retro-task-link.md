---
tracker: local
spec: docs/specs/2026-12-12-plan-retro-task-link.md
date: 2026-12-12
---

# 工单：让完成看得见

每单可独立完成、可单独验收；按顺序做，前两单本轮已开工。

## T1 任务卡双进度（已完成）
- 范围：新增 taskProgress 纯函数 + 卡片进度行。
- 验收：子任务 2/3 显示 67%；时间块过一半显示剩 50%；全天任务不显示时间比。
- 状态：完成，测试通过。

## T2 完成音（本轮，已完成）
- 范围：完成用 spotlight，取消用 tick。
- 验收：勾选听到上行两音；取消听到中性轻响；关声音后都静音。

## T3 长期完成记录（已完成）
- 范围：只追加完成事件 + 月/年聚合读取。
- 验收：完成 3 个任务后，月视图计数 +3；不写每日汇总。
- 状态：完成。completionLog 接进 toggleComplete；周回顾弹窗里加了“本月/今年/累计 + 最近五条”，中文直写，不走多语言。

## T4 顶层合并与周回顾独立页（已完成）
- 范围：时间/空间两块；周回顾从弹窗变页面。
- 验收：侧栏只有两块；周回顾能看本周完成/未完成。
- 进度：完成。桌面周回顾整页（1100×88vh）；手机 tab 由 5 个变 4 个，“计划”不再占 tab，改为 GLANCE 页左上角入口，计划页内可“返回日历”；过期目标红点移到日历 tab。

## T5 日历高亮与内联编辑（下一轮）
- 范围：当天恒亮、完成日点亮；改名/删除/拖拽改期。
- 验收：完成复盘那天亮；未完成不亮；日历内改期后卡片跟着动。

## T6 收件箱降级与目标/项目区分（后续）
- 范围：收件箱并入未安排区；目标进度环、项目清单。
- 验收：侧栏无收件箱入口；目标与项目视觉可区分。

## T7 关闭新手引导 / 隐藏 Obsidian 入口（已完成 2026-12-12）
- src/hooks/useOnboarding.js：改为恒定「已全部完成」状态，欢迎页、入门清单、各处首次提示全部不出现；写操作变空操作。
- src/components/settings/topics/useIntegrationsTopic.jsx：obsidian 段 show: false（代码保留）。
- src/components/DesktopHeader.jsx：SHOW_OBSIDIAN = false，隐藏同步按钮。
- src/App.jsx：移除 ObsidianSyncToast 渲染与 import。
- src/components/settings/topics/useAboutTopic.jsx：移除「入门清单」开关。
- 证据：无痕窗口打开 http://localhost:5174 直接进月历，无欢迎页；设置→集成只剩 日历同步/Todoist/TRMNL/GLANCE 集成；全页搜索 Obsidian 无结果。
- 测试：settingsTopics 25、DesktopHeader 15、welcomeTour 5、SettingsModal.obsidianVault 6、MobileTabBar 4 全过；DesktopHeader.test.jsx 中 Obsidian 按钮断言改为 not.toContain。

## T8 电脑端默认月历（2026-12-12）
- App.jsx viewMode 初始化：旧安装里存的 day/week/multi 默认视图，第一次升级改写为 month（localStorage 键 day-planner-month-default-v2），之后尊重用户在设置里选的默认视图；无存储值时也开 month。
- 手机 mobileActiveTab 默认改为 timeline（日历），不再落在 GLANCE 首页。
- 说明：此前 1694px 窗口里显示成手机竖列，是调试用的浏览器把视口固定成 390×844 的模拟，不是代码把桌面当手机；复位到 1600×900 后是桌面三栏（侧栏/月历/当天面板）。

## T9 甲方案：月历下方整宽编辑带 + 所有任务面板（2026-12-12）
- PlannerMonthWorkspace：右侧 320–360px 窄栏删除，改为月历下方 300px 整宽编辑带（左 500px 当天计划/复盘，右侧当天任务列表 + 添加任务）。
- 新增 src/components/month/TasksOverviewPanel.jsx：全部任务表（名称/日期/起止时间/进度%/勾选），数据与日历同源，toggleComplete 即时同步。
- PlannerCalendar：ProjectBar 支持双击就地改名（Enter 保存、Esc 取消、失焦保存），onRename 接 updateProject。
- 中文化：ProjectPlanner 的 `· Planner` 删除、hyperGLANCE→专注模式；GlanceSidebar 的 hyperGLANCE→专注模式、GLANCEahead→明日预览。
- 验证：eslint 0；src/components/month 49 tests 通过；截图见 band 布局。
