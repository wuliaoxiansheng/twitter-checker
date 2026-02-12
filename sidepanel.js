let isPaused = false;
let namesList = [];

// 实时渲染列表
function updateUI(names) {
  namesList = names;
  const container = document.getElementById('list-container');
  container.innerHTML = names.map(name => `<div class="user-item">${name}</div>`).join('');
  // 自动滚动到列表底部
  container.scrollTop = container.scrollHeight;
}

chrome.runtime.onMessage.addListener((message) => {
  if (message.type === "UPDATE") {
    if (message.allNames) updateUI(message.allNames);
    if (message.finished) {
      document.getElementById('status').innerText = "✅ 扫描完成";
      document.getElementById('startBtn').disabled = false;
      document.getElementById('pauseBtn').style.display = "none";
      document.getElementById('exportBtn').style.display = "block";
    }
  }
});

document.getElementById('startBtn').addEventListener('click', async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  document.getElementById('startBtn').disabled = true;
  document.getElementById('pauseBtn').style.display = "inline-block";
  document.getElementById('status').innerText = "正在扫描中...";
  chrome.tabs.sendMessage(tab.id, { action: "START" });
});

document.getElementById('pauseBtn').addEventListener('click', async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  isPaused = !isPaused;
  document.getElementById('pauseBtn').innerText = isPaused ? "继续" : "暂停";
  chrome.tabs.sendMessage(tab.id, { action: "PAUSE", value: isPaused });

  if (isPaused && namesList.length > 0) {
    downloadData(namesList, "paused_current");
  }
});

document.getElementById('exportBtn').addEventListener('click', () => {
  downloadData(namesList, "final_results");
});

function downloadData(list, suffix) {
  const blob = new Blob([list.join('\n')], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `twitter_${suffix}.txt`;
  a.click();
}