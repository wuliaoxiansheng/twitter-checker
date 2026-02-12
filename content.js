let namesSet = new Set();
let isScanning = false;
let isPaused = false;

async function scanAndScroll() {
  if (isScanning) return;
  isScanning = true;
  let lastHeight = 0;
  let retry = 0;

  while (isScanning) {
    if (isPaused) {
      await new Promise(r => setTimeout(r, 500));
      continue;
    }

    const cells = document.querySelectorAll('[data-testid="UserCell"]');
    cells.forEach(cell => {
      const allSpans = cell.querySelectorAll('span');
      let hasFollowsTag = false;
      let handle = null;

      allSpans.forEach(span => {
        const text = span.innerText.trim();
        if (text === "关注了你" || text === "已关注你" || text === "Follows you") hasFollowsTag = true;
        if (!handle && text.startsWith('@') && text.length > 1) handle = text;
      });

      if (handle && !hasFollowsTag) namesSet.add(handle);
    });

    // 发送全量名单供实时展示
    chrome.runtime.sendMessage({ 
      type: "UPDATE", 
      allNames: Array.from(namesSet), 
      finished: false 
    });

    lastHeight = document.documentElement.scrollHeight;
    window.scrollTo(0, lastHeight); 
    await new Promise(r => setTimeout(r, 3000));

    let newHeight = document.documentElement.scrollHeight;
    if (newHeight === lastHeight) {
      retry++;
      if (retry > 5) break;
    } else {
      retry = 0;
    }
  }

  isScanning = false;
  chrome.runtime.sendMessage({ type: "UPDATE", allNames: Array.from(namesSet), finished: true });
}

chrome.runtime.onMessage.addListener((req, sender, sendResponse) => {
  if (req.action === "START") {
    namesSet.clear();
    isPaused = false;
    scanAndScroll();
  } else if (req.action === "PAUSE") {
    isPaused = req.value;
  }
});