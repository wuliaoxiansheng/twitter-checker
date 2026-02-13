let namesMap = new Map();
let isScanning = false;
let isPaused = false;

// 随机延迟函数
async function randomWait(min, max) {
  const secs = Math.floor(Math.random() * (max - min + 1) + min);
  for (let i = secs; i > 0; i--) {
    while (isPaused) { await new Promise(r => setTimeout(r, 500)); }
    chrome.runtime.sendMessage({ type: "TIMER", second: i });
    await new Promise(r => setTimeout(r, 1000));
  }
}

async function scanAndScroll() {
  if (isScanning) return;
  isScanning = true;
  let lastHeight = 0;
  let stagnantCycles = 0; 

  while (isScanning) {
    if (isPaused) { await new Promise(r => setTimeout(r, 500)); continue; }

    // --- 1. 强力抓取当前屏幕及缓冲区内的所有卡片 ---
    const cells = document.querySelectorAll('[data-testid="UserCell"]');
    
    for (let cell of cells) {
      if (isPaused) break;
      const allSpans = cell.querySelectorAll('span');
      let isFollower = false;
      let handle = null;
      let displayName = "未知";
      let handleEl = null;

      allSpans.forEach((s, idx) => {
        const t = s.innerText.trim();
        // 兼容更多回关标志
        if (["关注了你", "已关注你", "Follows you", "回关了你", "フォローされています"].includes(t)) isFollower = true;
        
        if (!handle && t.startsWith('@') && t.length > 1) {
          handle = t;
          handleEl = s;
          for (let i = idx - 1; i >= 0; i--) {
            const pName = allSpans[i].innerText.trim();
            if (pName && !pName.startsWith('@') && pName.length > 0) { 
              displayName = pName; 
              break; 
            }
          }
        }
      });

      // 只有全新的、没回关的才处理
      if (handle && !isFollower && !namesMap.has(handle)) {
        namesMap.set(handle, { handle: handle, name: displayName, followers: "读取中..." });
        
        try {
          // 清理可能遮挡的旧浮层
          const oldCard = document.querySelector('[data-testid="HoverCard"]');
          if (oldCard) oldCard.remove();

          // 模拟悬停
          handleEl.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
          
          let foundFans = false;
          // 循环探测 5 秒 (10次 x 500ms)
          for (let attempt = 0; attempt < 10; attempt++) {
            await new Promise(r => setTimeout(r, 500));
            const hoverCard = document.querySelector('[data-testid="HoverCard"]');
            if (hoverCard) {
              const elements = hoverCard.querySelectorAll('a, div, span');
              for (let el of elements) {
                const txt = el.innerText;
                if (txt.includes("关注者") || txt.includes("Followers") || txt.includes("关注者")) {
                  const count = txt.replace(/关注者|Followers|关注者/g, "").trim();
                  if (count && /\d/.test(count)) {
                    namesMap.get(handle).followers = count;
                    foundFans = true;
                    break;
                  }
                }
              }
            }
            if (foundFans) break;
          }

          if (!foundFans) namesMap.get(handle).followers = "未识别";
          handleEl.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }));

          // 实时更新全量名单到侧边栏
          chrome.runtime.sendMessage({ 
            type: "UPDATE", 
            allNames: Array.from(namesMap.values()), 
            finished: false 
          });

          // 核心安全延迟：每人抓完延迟 10-20s
          await randomWait(10, 20);

        } catch (e) {
          console.error("单个抓取失败:", e);
        }
      }
    }

    // --- 2. 强力滚动逻辑 ---
    const currentHeight = document.documentElement.scrollHeight;
    
    if (currentHeight <= lastHeight) {
      stagnantCycles++;
      // 如果高度不变，先往上弹一下，再猛冲到底
      window.scrollBy(0, -300);
      await new Promise(r => setTimeout(r, 300));
      window.scrollTo(0, document.documentElement.scrollHeight + 1000); 
      
      if (stagnantCycles > 10) { 
        console.log("检测到已到达真实底部或加载受限");
        break; 
      }
    } else {
      stagnantCycles = 0;
      lastHeight = currentHeight;
      // 大跨度滚动：向下滚 2500 像素
      window.scrollBy(0, 2500);
    }

    // 关键：给推特加载新内容留出更长的喘息时间
    await new Promise(r => setTimeout(r, 5000));
    if (!isScanning) break;
  }

  isScanning = false;
  chrome.runtime.sendMessage({ type: "UPDATE", allNames: Array.from(namesMap.values()), finished: true });
}

chrome.runtime.onMessage.addListener((req, sender, sendResponse) => {
  if (req.action === "START") {
    isPaused = false;
    scanAndScroll();
    sendResponse({ status: "started" });
  } else if (req.action === "PAUSE") {
    isPaused = req.value;
    sendResponse({ status: "paused_toggled" });
  }
  return true; 
});