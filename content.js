let namesMap = new Map();
let isScanning = false;
let isPaused = false;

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

  while (isScanning) {
    if (isPaused) { await new Promise(r => setTimeout(r, 500)); continue; }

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
        if (["关注了你", "已关注你", "Follows you", "回关了你"].includes(t)) isFollower = true;
        if (!handle && t.startsWith('@') && t.length > 1) {
          handle = t;
          handleEl = s;
          // 向上找名字
          for (let i = idx - 1; i >= 0; i--) {
            const pName = allSpans[i].innerText.trim();
            if (pName && !pName.startsWith('@')) { displayName = pName; break; }
          }
        }
      });

      if (handle && !isFollower && !namesMap.has(handle)) {
        namesMap.set(handle, { handle: handle, name: displayName, followers: "抓取中..." });
        
        try {
          const oldCard = document.querySelector('[data-testid="HoverCard"]');
          if (oldCard) oldCard.remove();

          handleEl.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
          
          let foundFans = false;
          // 循环探测 4 秒 (8次检查)
          for (let attempt = 0; attempt < 8; attempt++) {
            await new Promise(r => setTimeout(r, 500));
            const hoverCard = document.querySelector('[data-testid="HoverCard"]');
            if (hoverCard) {
              const potentialElements = hoverCard.querySelectorAll('a, div, span');
              for (let el of potentialElements) {
                const txt = el.innerText;
                if (txt.includes("关注者") || txt.includes("Followers")) {
                  const count = txt.replace(/关注者|Followers/g, "").trim();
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

          // 实时同步数据到侧边栏
          chrome.runtime.sendMessage({ 
            type: "UPDATE", 
            allNames: Array.from(namesMap.values()), 
            finished: false 
          });

          // 每个用户抓取后的随机 10-20 秒延迟 (极重要：防封禁)
          await randomWait(10, 20);

        } catch (e) {
          namesMap.get(handle).followers = "失败";
        }
      }
    }

    window.scrollBy(0, 600);
    await new Promise(r => setTimeout(r, 3000));
    
    let newHeight = document.documentElement.scrollHeight;
    if (newHeight === lastHeight) break; // 到达底部
    lastHeight = newHeight;
    if (!isScanning) break;
  }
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