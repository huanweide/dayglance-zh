/**
 * 本 fork：所有新手引导全部关闭（2026-12-12，斯瑞要求）。
 *
 * 欢迎页、入门清单、以及各处「第一次做某事」的提示效果都不再出现：
 * 这里直接返回「已全部完成」的只读状态，组件照常读、写入调用变空操作。
 * 原实现（localStorage 键 gettingStartedDismissed / onboardingProgress）保留在
 * git 历史里，需要恢复时从这个文件找回。
 */

const ALL_DONE = Object.freeze({
  hasAddedInboxTask: true,
  hasAddedScheduledTask: true,
  hasDraggedToTimeline: true,
  hasAddedDeadline: true,
  hasSetPriority: true,
  hasAddedNotes: true,
  hasUsedTags: true,
  hasUsedActionButtons: true,
  hasCompletedTask: true,
  hasSetupSync: true,
  hasCreatedRecurring: true,
  hasSetupRoutines: true,
  hasUsedFocusMode: true,
  hasEnabledOptionalFeature: true,
});

const noop = () => {};

const useOnboarding = () => ({
  showWelcome: false,
  setShowWelcome: noop,
  gettingStartedDismissed: true,
  setGettingStartedDismissed: noop,
  onboardingComplete: true,
  setOnboardingComplete: noop,
  onboardingProgress: ALL_DONE,
  setOnboardingProgress: noop,
});

export default useOnboarding;
