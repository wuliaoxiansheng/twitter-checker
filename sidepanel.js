let isPaused = false;
let globalUserList = [];

function renderUI(users) {
  globalUserList = users;
  const listBody = document.getElementById('real-time-list');
  listBody.innerHTML = users.map(u => `
    <div class="user-row">
      <div class="user-info">
        <div class="user-name">${u.name || '未知'}</div>
        <div class="user-handle">${u.handle}</div>
      </div>
      <span class="user-fans">${u.followers || '读取中'}</span>
    </div>
  `).join('');
  document.getElementById('list-container').scrollTop = document.getElementById('list-container').scrollHeight;
  document.getElementById('count').innerText = users.length;
}

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === "UPDATE") {
    renderUI(msg.allNames);
    if (msg.finished) {
      document.getElementById('status').innerText = "✅ 扫描已全部结束";
      document.getElementById('startBtn').disabled = false;
      document.getElementById('exportBtn').style.display = "block";
    }
  } else if (msg.type === "TIMER") {
    const timerDiv = document.getElementById('timer');
    timerDiv.innerText = msg.second > 0 ? `⏱ 安全延迟中：${msg.second}s` : "🚀 正在抓取...";
  }
});

document.getElementById('startBtn').addEventListener('click', async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const url = tab?.url || "";
  
  if (!url.includes("/following")) {
    document.getElementById('status').innerText = "❌ 请先进入『正在关注』列表页";
    return;
  }

  document.getElementById('startBtn').disabled = true;
  document.getElementById('pauseBtn').style.display = "inline-block";
  document.getElementById('status').innerText = "🚀 正在连接脚本...";
  
  chrome.tabs.sendMessage(tab.id, { action: "START" }, (resp) => {
    if (chrome.runtime.lastError) {
      document.getElementById('status').innerText = "❌ 失败，请刷新推特页";
      document.getElementById('startBtn').disabled = false;
    }
  });
});

document.getElementById('pauseBtn').addEventListener('click', async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  isPaused = !isPaused;
  document.getElementById('pauseBtn').innerText = isPaused ? "继续" : "暂停";
  document.getElementById('status').innerText = isPaused ? "⏸ 已暂停" : "▶️ 正在恢复...";
  
  chrome.tabs.sendMessage(tab.id, { action: "PAUSE", value: isPaused });
  
  if (isPaused && globalUserList.length > 0) {
    downloadFile(globalUserList, "paused_current");
  }
});

document.getElementById('exportBtn').addEventListener('click', () => {
  downloadFile(globalUserList, "final_data");
});

function downloadFile(data, suffix) {
  const content = data.map(u => `${u.name} (${u.handle})\t详情: ${u.followers}`).join('\n');
  const blob = new Blob([content], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `twitter_check_${suffix}.txt`;
  a.click();
}