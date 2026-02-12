// 设置点击插件图标时打开侧边栏
chrome.sidePanel
  .setPanelBehavior({ openPanelOnActionClick: true })
  .catch((error) => console.error(error));

chrome.runtime.onInstalled.addListener(() => {
  console.log("推特检查器已就绪。请前往推特 Following 页面并点击插件图标。");
});