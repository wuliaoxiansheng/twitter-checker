// 允许点击插件图标时打开侧边栏
chrome.sidePanel
  .setPanelBehavior({ openPanelOnActionClick: true })
  .catch((error) => console.error(error));

// 监听安装事件，确保设置生效
chrome.runtime.onInstalled.addListener(() => {
  console.log("推特检查器已安装，点击图标即可开启侧边栏");
});