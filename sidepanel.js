let isPaused = false;
let globalUserList = [];

// 渲染 UI 列表
function renderUI(users) {
  globalUserList = users;
  const listBody = document.getElementById('real-time-list');
  listBody.innerHTML = users.map(u => `
    <div class="user-row" style="display: flex; justify-content: space-between; align-items: center; padding: 10px; border-bottom: 1px solid #eff3f4;">
      <div class="user-info" style="display: flex; flex-direction: column; flex: 2;">
        <div class="user-name" style="font-weight: bold; font-size: 13px;">${u.name || '未知'}</div>
        <div class="user-handle" style="font-size: 11px; color: #536471;">${u.handle}</div>
      </div>
      <span class="user-fans" style="flex: 1; text-align: right; color: #1d9bf0; font-weight: bold;">${u.followers || '读取中'}</span>
    </div>
  `).join('');
  document.getElementById('list-container').scrollTop = document.getElementById('list-container').scrollHeight;
  document.getElementById('count').innerText = users.length;
}

// 监听消息
chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === "UPDATE") {
    renderUI(msg.allNames);
    if (msg.finished) {
      document.getElementById('status').innerText = "✅ 扫描已全部结束";
      document.getElementById('startBtn').disabled = false;
      document.getElementById('exportBtn').style.display = "block";
    }
  } else if (msg.type === "TIMER") {
    document.getElementById('timer').innerText = msg.second > 0 ? `⏱ 安全延迟中：${msg.second}s` : "🚀 正在抓取...";
  }
});

// 开始扫描
document.getElementById('startBtn').addEventListener('click', async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.url.includes("/following")) {
    document.getElementById('status').innerText = "❌ 请确保在推特关注页";
    return;
  }
  document.getElementById('startBtn').disabled = true;
  document.getElementById('pauseBtn').style.display = "inline-block";
  document.getElementById('status').innerText = "🚀 正在建立连接...";
  chrome.tabs.sendMessage(tab.id, { action: "START" }, (resp) => {
    if (chrome.runtime.lastError) {
      document.getElementById('status').innerText = "❌ 失败，请刷新推特页";
      document.getElementById('startBtn').disabled = false;
    }
  });
});

// 暂停与下载
document.getElementById('pauseBtn').addEventListener('click', async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  isPaused = !isPaused;
  document.getElementById('pauseBtn').innerText = isPaused ? "继续" : "暂停";
  document.getElementById('status').innerText = isPaused ? "⏸ 已暂停" : "▶️ 扫描中...";
  chrome.tabs.sendMessage(tab.id, { action: "PAUSE", value: isPaused });
  
  if (isPaused && globalUserList.length > 0) {
    downloadCSV(globalUserList, "paused_data");
  }
});

// 导出最终数据
document.getElementById('exportBtn').addEventListener('click', () => {
  downloadCSV(globalUserList, "final_data");
});

/**
 * 核心优化：下载为 CSV 格式
 */
function downloadCSV(data, suffix) {
  // 定义表头
  const headers = ["显示名称", "账号Handle", "个人介绍"];
  
  // 处理数据行，去除可能存在的逗号以防 CSV 格式错乱
  const rows = data.map(u => {
    const cleanName = (u.name || "未知").replace(/,/g, "，").trim();
    const cleanHandle = (u.handle || "").replace(/,/g, "，").trim();
    const cleanFollowers = (u.followers || "读取中").replace(/,/g, "").trim();
    return `"${cleanName}","${cleanHandle}","${cleanFollowers}"`;
  });

  // 合并内容，加入 \ufeff 解决 Excel 中文乱码问题
  const csvContent = "\ufeff" + headers.join(",") + "\n" + rows.join("\n");
  
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `twitter_non_followers_${suffix}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}