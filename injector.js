/* WUST OJ Booster — 刷题增强：上一题/下一题、快捷键、章节快速跳转 */
(function () {
  "use strict";

  // 教学班 2842 的全部 contest（按章节顺序）
  var CONTESTS = [
    { id: 596, name: "第一章 概述" },
    { id: 605, name: "第二章 数据类型、运算符和表达式" },
    { id: 614, name: "第三章 输入输出与简单程序设计" },
    { id: 623, name: "第四章 选择结构" },
    { id: 632, name: "第五章 循环结构 1" },
    { id: 641, name: "第五章 循环结构 2" },
    { id: 650, name: "第六章 数组 1" },
    { id: 659, name: "第六章 数组 2" },
    { id: 668, name: "第六章 数组 3" },
    { id: 677, name: "第七章 函数" }
  ];

  var LS_PREFIX = "wust_booster_problems_";
  var LS_STATUS_PREFIX = "wust_booster_status_";
  var CONTEST_PASSWORD = "2842";          // 教学班 2842 的章节密码
  var UPDATE_API = "/__wb";               // 本地代理提供的管理接口前缀
  var VERSION = window.__WB_VERSION__ || "3.0.0";

  // ---------------------------------------------------------------- 自身样式
  var uiCss = [
    "#wb-bar{position:fixed;right:18px;bottom:18px;z-index:99999;display:flex;align-items:center;gap:6px;",
    "padding:7px 9px;border-radius:12px;background:rgba(28,31,38,.94);border:1px solid #3a4150;",
    "box-shadow:0 8px 28px rgba(0,0,0,.45);backdrop-filter:blur(8px);font:13px/1.4 -apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#dfe4ec;user-select:none}",
    "#wb-bar button{cursor:pointer;border:1px solid #3a4150;background:#242832;color:#dfe4ec;",
    "border-radius:8px;padding:5px 10px;font-size:12px;transition:.15s;white-space:nowrap}",
    "#wb-bar button:hover:not(:disabled){background:#33405a;border-color:#6cb6ff;color:#fff}",
    "#wb-bar button:disabled{opacity:.35;cursor:not-allowed}",
    "#wb-bar .wb-info{min-width:64px;text-align:center;color:#9fb2cd;font-variant-numeric:tabular-nums;font-size:12px}",
    "#wb-bar .wb-sep{width:1px;height:20px;background:#3a4150;margin:0 2px}",
    "#wb-bar select{background:#242832;color:#dfe4ec;border:1px solid #3a4150;border-radius:8px;",
    "padding:5px 6px;font-size:12px;max-width:190px;outline:none;cursor:pointer}",
    "#wb-bar select:hover{border-color:#6cb6ff}",
    "#wb-bar .wb-dot{width:8px;height:8px;border-radius:50%;background:#4ec9a0;display:inline-block;margin-right:5px}",
    "#wb-hint{position:fixed;right:18px;bottom:64px;z-index:99999;background:rgba(28,31,38,.94);",
    "border:1px solid #3a4150;color:#98a2b3;border-radius:8px;padding:5px 9px;font-size:11px;",
    "opacity:0;transition:opacity .25s;pointer-events:none}",
    "#wb-hint.show{opacity:1}",
    "#wb-bar .wb-icon{font-size:14px;line-height:1}",
    "#wb-bar #wb-update{color:#9fd0ff}",
    "#wb-bar .wb-solved{font-size:11px;padding:2px 6px;border-radius:6px;white-space:nowrap}",
    "#wb-bar .wb-solved.done{background:#123c2a;color:#7ee2a8;border:1px solid #2f7a55}",
    "#wb-bar .wb-solved.todo{background:#2a2f3a;color:#8b95a5;border:1px solid #3a4150}",
    "#wb-modal-mask{position:fixed;top:0;left:0;right:0;bottom:0;z-index:100000;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center}",
    "#wb-modal{width:min(460px,90vw);max-height:80vh;overflow:auto;background:#1e222b;border:1px solid #3a4150;border-radius:14px;box-shadow:0 20px 60px rgba(0,0,0,.6);padding:20px 22px;color:#dfe4ec;font:13px/1.6 -apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif}",
    "#wb-modal h3{margin:0 0 12px;font-size:16px;color:#fff}",
    "#wb-modal .wb-modal-body{white-space:pre-wrap;color:#aab4c4;max-height:46vh;overflow:auto}",
    "#wb-modal .wb-modal-actions{margin-top:18px;display:flex;justify-content:flex-end;gap:8px}",
    "#wb-modal button{cursor:pointer;border:1px solid #3a4150;background:#242832;color:#dfe4ec;border-radius:8px;padding:7px 16px;font-size:13px}",
    "#wb-modal button.wb-primary{background:#2f6feb;border-color:#2f6feb;color:#fff}",
    "#wb-modal button:disabled{opacity:.5;cursor:wait}"
  ].join("");
  var styleEl = document.createElement("style");
  styleEl.id = "wb-ui-style";
  styleEl.textContent = uiCss;
  (document.head || document.documentElement).appendChild(styleEl);

  // ---------------------------------------------------------------- 工具函数
  function normalizeHref(href) {
    if (!href) return "";
    try {
      if (/^https?:\/\//i.test(href)) {
        return new URL(href).pathname;
      }
      if (href.charAt(0) === "/") return href.split(/[?#]/)[0];
      return new URL(href, location.href).pathname;
    } catch (e) {
      return href.split(/[?#]/)[0];
    }
  }

  function pathKey(p) {
    return (p || "").replace(/\/+$/, "");
  }

  function saveProblemLinks(cid, links) {
    try {
      localStorage.setItem(LS_PREFIX + cid, JSON.stringify(links));
    } catch (e) { /* 隐私模式下忽略 */ }
  }

  function getProblemLinks(cid) {
    try {
      var raw = localStorage.getItem(LS_PREFIX + cid);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function saveStatusMap(cid, map) {
    try { localStorage.setItem(LS_STATUS_PREFIX + cid, JSON.stringify(map)); } catch (e) {}
  }

  function getStatusMap(cid) {
    try {
      var raw = localStorage.getItem(LS_STATUS_PREFIX + cid);
      var o = raw ? JSON.parse(raw) : null;
      return o && typeof o === "object" ? o : {};
    } catch (e) {
      return {};
    }
  }

  // 直接从 OJ 接口拉取本章题目列表（列表页用 JS 跳转，抓不到 <a href>）
  function fetchProblemList(cid, callback) {
    var xhr = new XMLHttpRequest();
    xhr.open("GET", "/api/contest/problem?contest_id=" + encodeURIComponent(cid), true);
    xhr.withCredentials = true;
    xhr.onreadystatechange = function () {
      if (xhr.readyState !== 4) return;
      try {
        var res = JSON.parse(xhr.responseText);
        if (res.error || !res.data || !res.data.data || !res.data.data.length) {
          callback([]);
          return;
        }
        var ids = res.data.data.map(function (p) { return p._id; });
        // 同时记下每题的完成情况：my_status === 0 表示已 AC
        var statusMap = {};
        res.data.data.forEach(function (p) {
          // undefined 会被 JSON.stringify 丢掉，统一存成 null（= 未做）
          statusMap[String(p._id)] = (p.my_status === undefined ? null : p.my_status);
        });
        // 与前端一致：按 _id 升序
        ids.sort(function (a, b) { return String(a) > String(b) ? 1 : (String(a) < String(b) ? -1 : 0); });
        var links = ids.map(function (id) {
          return "/contest/" + cid + "/problem/" + encodeURIComponent(id) + "/";
        });
        saveProblemLinks(cid, links);
        saveStatusMap(cid, statusMap);
        callback(links);
      } catch (e) {
        callback([]);
      }
    };
    xhr.send();
  }

  // 直接查询当前题的完成状态。题目详情接口 /api/contest/problem?contest_id=&problem_id=
  // 会返回 my_status（0 = 已 AC），这正是 OJ 自己显示「You have solved」用的字段。
  function fetchProblemStatus(cid, pid, callback) {
    var url = "/api/contest/problem?contest_id=" + encodeURIComponent(cid)
      + "&problem_id=" + encodeURIComponent(pid);
    var xhr = new XMLHttpRequest();
    xhr.open("GET", url, true);
    xhr.withCredentials = true;
    xhr.onreadystatechange = function () {
      if (xhr.readyState !== 4) return;
      try {
        var res = JSON.parse(xhr.responseText);
        if (res.error || !res.data) { callback(null); return; }
        callback(res.data.my_status === undefined ? null : res.data.my_status);
      } catch (e) {
        callback(null);
      }
    };
    xhr.send();
  }

  function refreshSolvedStatus() {
    var m = location.pathname.match(/\/contest\/(\d+)\/problem\/([^/]+)/);
    if (!m) return;
    var cid = m[1];
    var pid = m[2];
    try { pid = decodeURIComponent(pid); } catch (e) {}
    var pathAtCall = location.pathname;
    var map = getStatusMap(cid);
    if (checked[cid + "/" + pid]
      || (Object.prototype.hasOwnProperty.call(map, pid) && map[pid] !== null)) {
      renderSolvedStatus();
      return;
    }
    fetchProblemStatus(cid, pid, function (st) {
      if (st === null || location.pathname !== pathAtCall) return;
      var cur = getStatusMap(cid);
      cur[pid] = st;
      saveStatusMap(cid, cur);
      // 记录已查过，避免「未做」的题每次切回来都重复请求
      checked[cid + "/" + pid] = true;
      renderSolvedStatus();
    });
  }

  // 接口暂时拿不到时的兜底：从 1 开始顺序推算，而不是从当前题号开始
  function fallbackLinks(cid, cur) {
    var out = [];
    var base = "/contest/" + cid + "/problem/";
    if (/^[A-Za-z]$/.test(cur)) {
      for (var i = 0; i < 15; i++) {
        out.push(base + String.fromCharCode(65 + i) + "/");
      }
    } else if (/^\d+$/.test(cur)) {
      for (var j = 1; j <= 15; j++) out.push(base + j + "/");
    }
    return out;
  }

  // ---------------------------------------------------------------- UI
  function buildBar() {
    var bar = document.createElement("div");
    bar.id = "wb-bar";
    bar.innerHTML = [
      '<span class="wb-dot"></span>',
      '<select id="wb-contest" title="教学班 2842 章节">',
      CONTESTS.map(function (c) {
        return '<option value="' + c.id + '">' + c.id + " · " + c.name + "</option>";
      }).join(""),
      "</select>",
      '<span class="wb-sep"></span>',
      '<button id="wb-prev" title="上一题（快捷键 [ ）">◀ 上一题</button>',
      '<span class="wb-info" id="wb-info">-</span>',
      '<span class="wb-solved" id="wb-solved"></span>',
      '<button id="wb-next" title="下一题（快捷键 ] ）">下一题 ▶</button>',
      '<span class="wb-sep"></span>',
      '<button id="wb-theme" title="切换暗色/亮色">◐</button>',
      '<button id="wb-update" title="检查更新（当前 v' + VERSION + '）">⬆ 更新</button>'
    ].join("");
    (document.body || document.documentElement).appendChild(bar);

    var hint = document.createElement("div");
    hint.id = "wb-hint";
    (document.body || document.documentElement).appendChild(hint);

    document.getElementById("wb-prev").addEventListener("click", gotoPrev);
    document.getElementById("wb-next").addEventListener("click", gotoNext);
    document.getElementById("wb-theme").addEventListener("click", toggleTheme);
    document.getElementById("wb-update").addEventListener("click", checkUpdate);
    document.getElementById("wb-contest").addEventListener("change", function () {
      location.href = "/contest/" + this.value + "/problems";
    });
    return bar;
  }

  var hintTimer = null;
  function showHint(msg) {
    var hint = document.getElementById("wb-hint");
    if (!hint) return;
    hint.textContent = msg;
    hint.classList.add("show");
    clearTimeout(hintTimer);
    hintTimer = setTimeout(function () { hint.classList.remove("show"); }, 2200);
  }

  function toggleTheme() {
    var s = document.getElementById("wust-booster-dark");
    if (!s) return;
    s.disabled = !s.disabled;
    try {
      localStorage.setItem("wust_booster_theme", s.disabled ? "light" : "dark");
    } catch (e) { /* ignore */ }
    showHint(s.disabled ? "已切换为亮色" : "已切换为暗色");
  }

  // 上次选的暗色偏好
  try {
    if (localStorage.getItem("wust_booster_theme") === "light") {
      var dark = document.getElementById("wust-booster-dark");
      if (dark) dark.disabled = true;
    }
  } catch (e) { /* ignore */ }

  var bar = buildBar();

  // ---------------------------------------------------------------- 状态
  var lastUrl = "";
  var currentContestId = null;
  var problemLinks = [];
  var currentIndex = -1;
  var fetchedContests = {};   // 已经成功拉过列表的章节，避免重复请求
  var unlocking = {};         // 正在自动解锁的章节
  var autoUnlocked = {};      // 本页已尝试解锁的章节，避免刷新死循环
  var checked = {};           // 本页已经查过完成状态的题目

  // 教学班 contest 多为密码保护，未解锁时题目接口拿不到数据。
  // 密码统一为 2842，检测到 access=false 就自动提交并刷新一次。
  function ensureAccess(cid) {
    if (!cid || unlocking[cid] || autoUnlocked[cid]) return;
    try { if (sessionStorage.getItem("wb_unlocked_" + cid)) return; } catch (e) {}
    var xhr = new XMLHttpRequest();
    xhr.open("GET", "/api/contest/access?contest_id=" + encodeURIComponent(cid), true);
    xhr.withCredentials = true;
    xhr.onreadystatechange = function () {
      if (xhr.readyState !== 4) return;
      var res = null;
      try { res = JSON.parse(xhr.responseText); } catch (e) { return; }
      if (res.error || !res.data || typeof res.data !== "object") return;
      if (res.data.access !== false) return;   // true=已解锁，其它结构不动
      unlocking[cid] = true;
      var px = new XMLHttpRequest();
      px.open("POST", "/api/contest/password", true);
      px.withCredentials = true;
      px.setRequestHeader("Content-Type", "application/json");
      px.onreadystatechange = function () {
        if (px.readyState !== 4) return;
        unlocking[cid] = false;
        var r = null;
        try { r = JSON.parse(px.responseText); } catch (e) { return; }
        autoUnlocked[cid] = true;
        if (!r.error) {
          try { sessionStorage.setItem("wb_unlocked_" + cid, "1"); } catch (e) {}
          showHint("已自动解锁章节 " + cid + "，正在加载题目…");
          setTimeout(function () { location.reload(); }, 500);
        } else {
          showHint("自动解锁失败，请在页面内手动输入密码");
        }
      };
      px.send(JSON.stringify({ contest_id: cid, password: CONTEST_PASSWORD }));
    };
    xhr.send();
  }

  // ---------------------------------------------------------------- 更新
  function apiJson(url, method, cb) {
    var xhr = new XMLHttpRequest();
    xhr.open(method || "GET", url, true);
    xhr.withCredentials = true;
    xhr.onreadystatechange = function () {
      if (xhr.readyState !== 4) return;
      var res = null;
      try { res = JSON.parse(xhr.responseText); } catch (e) {}
      cb(res, xhr.status);
    };
    xhr.send();
  }

  function closeModal() {
    var m = document.getElementById("wb-modal-mask");
    if (m && m.parentNode) m.parentNode.removeChild(m);
  }

  function showModal(title, bodyHtml, buttons) {
    closeModal();
    var mask = document.createElement("div");
    mask.id = "wb-modal-mask";
    var box = document.createElement("div");
    box.id = "wb-modal";
    var h = document.createElement("h3");
    h.textContent = title;
    var body = document.createElement("div");
    body.className = "wb-modal-body";
    body.innerHTML = bodyHtml;
    var acts = document.createElement("div");
    acts.className = "wb-modal-actions";
    buttons.forEach(function (b) {
      var btn = document.createElement("button");
      btn.textContent = b.text;
      if (b.primary) btn.className = "wb-primary";
      btn.addEventListener("click", function () { b.onClick(btn); });
      acts.appendChild(btn);
    });
    box.appendChild(h);
    box.appendChild(body);
    box.appendChild(acts);
    mask.appendChild(box);
    (document.body || document.documentElement).appendChild(mask);
    mask.addEventListener("click", function (e) { if (e.target === mask) closeModal(); });
  }

  function checkUpdate() {
    showHint("正在检查更新…");
    apiJson(UPDATE_API + "/update/check", "GET", function (res) {
      if (!res || res.error) {
        showHint("检查更新失败：" + ((res && res.message) || "网络不可用"));
        return;
      }
      if (!res.needUpdate) {
        showHint("已是最新版本 v" + (res.current || VERSION));
        return;
      }
      var notes = (res.notes || "（无更新说明）")
        .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
        .replace(/\n/g, "<br>");
      showModal("发现新版本 " + res.latest,
        "<div>当前 v" + res.current + " → 最新 " + res.latest + "</div><br><div>" + notes + "</div>",
        [
          { text: "取消", onClick: closeModal },
          { text: "立即更新", primary: true, onClick: function (btn) {
              btn.disabled = true;
              btn.textContent = "更新中…";
              apiJson(UPDATE_API + "/update/apply", "POST", function (r2) {
                if (!r2 || !r2.ok) {
                  showHint("更新失败：" + ((r2 && r2.message) || "请检查网络"));
                  btn.disabled = false;
                  btn.textContent = "重试";
                  return;
                }
                showModal("更新完成",
                  "<div>已安装 " + r2.latest + "。正在重启助手，稍后刷新页面即可使用新版。</div>",
                  [{ text: "知道了", primary: true, onClick: function () {
                      closeModal();
                      setTimeout(function () { location.reload(); }, 2500);
                    } }]);
                apiJson(UPDATE_API + "/restart", "POST", function () {});
              });
            } }
        ]);
    });
  }

  function locateCurrent() {
    var path = location.pathname;
    var mProb = path.match(/\/contest\/(\d+)\/problem\/([^/]+)/);
    if (!mProb || !problemLinks.length) { currentIndex = -1; return; }
    var cur = pathKey(path);
    var i;
    for (i = 0; i < problemLinks.length; i++) {
      if (pathKey(problemLinks[i]) === cur) { currentIndex = i; return; }
    }
    // 解码后再比一次，兼容题号里有特殊字符
    var decoded = decodeURIComponent(mProb[2]);
    for (i = 0; i < problemLinks.length; i++) {
      if (decodeURIComponent(problemLinks[i]).indexOf("/problem/" + decoded) >= 0) {
        currentIndex = i;
        return;
      }
    }
    currentIndex = -1;
  }

  function updateState() {
    var path = location.pathname;
    var url = path + location.search;
    if (url === lastUrl) return;
    lastUrl = url;

    var mList = path.match(/\/contest\/(\d+)\/problems/);
    var mProb = path.match(/\/contest\/(\d+)\/problem\/([^/]+)/);

    if (mList) {
      currentContestId = mList[1];
      problemLinks = getProblemLinks(currentContestId);
      currentIndex = -1;
      render();
      ensureAccess(currentContestId);
      ensureProblemList(currentContestId);
    } else if (mProb) {
      currentContestId = mProb[1];
      problemLinks = getProblemLinks(currentContestId);
      if (!problemLinks.length) {
        problemLinks = fallbackLinks(currentContestId, mProb[2]);
      }
      locateCurrent();
      render();
      ensureAccess(currentContestId);
      ensureProblemList(currentContestId);
      refreshSolvedStatus();
    } else {
      currentContestId = null;
      problemLinks = [];
      currentIndex = -1;
      render();
    }
  }

  // 拉取真实题目列表；拿到后重新定位当前题，修正进度和上下题
  function ensureProblemList(cid) {
    if (fetchedContests[cid]) return;
    fetchedContests[cid] = true;
    fetchProblemList(cid, function (links) {
      if (!links.length) return;                  // 未登录等，保留兜底
      if (currentContestId !== cid) return;       // 已切到别的章节
      problemLinks = links;
      locateCurrent();                            // 关键：用真实顺序重新算第几题
      render();
      showHint("已加载本章 " + links.length + " 道题");
    });
  }

  function renderSolvedStatus() {
    var el = document.getElementById("wb-solved");
    if (!el) return;
    var m = location.pathname.match(/\/contest\/(\d+)\/problem\/([^/]+)/);
    if (!m || !currentContestId) {
      el.textContent = "";
      el.className = "wb-solved";
      return;
    }
    var map = getStatusMap(currentContestId);
    var key = m[2];
    try { key = decodeURIComponent(key); } catch (e) {}
    if (!Object.prototype.hasOwnProperty.call(map, key) || map[key] === undefined) {
      el.textContent = "查询中…";
      el.className = "wb-solved todo";
      return;
    }
    var st = map[key];
    if (st === null) {
      el.textContent = "○ 未做";
      el.className = "wb-solved todo";
    } else if (Number(st) === 0) {
      el.textContent = "✓ 已完成";
      el.className = "wb-solved done";
    } else {
      el.textContent = "○ 未通过";
      el.className = "wb-solved todo";
    }
  }

  function render() {
    var sel = document.getElementById("wb-contest");
    var prev = document.getElementById("wb-prev");
    var next = document.getElementById("wb-next");
    var info = document.getElementById("wb-info");
    if (!sel || !prev || !next || !info) return;

    if (currentContestId) {
      sel.value = currentContestId;
    }
    var hasList = problemLinks.length > 0;
    prev.disabled = !hasList || currentIndex <= 0;
    next.disabled = !hasList || currentIndex < 0 || currentIndex >= problemLinks.length - 1;

    if (currentIndex >= 0 && hasList) {
      info.textContent = (currentIndex + 1) + " / " + problemLinks.length;
    } else if (/\/contest\/\d+\/problems/.test(location.pathname)) {
      info.textContent = "列表页";
    } else {
      info.textContent = "-";
    }
    renderSolvedStatus();
  }

  function gotoPrev() {
    if (currentIndex > 0 && problemLinks[currentIndex - 1]) {
      location.href = problemLinks[currentIndex - 1];
    } else {
      showHint("已经是第一题了");
    }
  }

  function gotoNext() {
    if (currentIndex >= 0 && currentIndex < problemLinks.length - 1 && problemLinks[currentIndex + 1]) {
      location.href = problemLinks[currentIndex + 1];
    } else if (currentIndex < 0 && problemLinks.length) {
      location.href = problemLinks[0];
    } else {
      showHint("已经是最后一题了");
    }
  }

  // ---------------------------------------------------------------- 快捷键
  document.addEventListener("keydown", function (e) {
    var t = e.target;
    var tag = t && t.tagName ? t.tagName.toLowerCase() : "";
    var typing = tag === "input" || tag === "textarea" || (t && t.isContentEditable);
    if (typing) return;

    if (e.key === "[") { e.preventDefault(); gotoPrev(); }
    else if (e.key === "]") { e.preventDefault(); gotoNext(); }
    else if (e.altKey && e.key === "ArrowLeft") { e.preventDefault(); gotoPrev(); }
    else if (e.altKey && e.key === "ArrowRight") { e.preventDefault(); gotoNext(); }
  }, true);

  // SPA 路由切换不会重新加载页面，持续检测 URL
  setInterval(updateState, 250);
  updateState();
  showHint("刷题助手已就绪：[ 上一题 / ] 下一题");

  // 顶部导航栏可能用了自定义类名，按位置强制暗色，避免白条刺眼
  function darkenTopbar() {
    var candidates = document.querySelectorAll(
      "header, .ivu-layout-header, [class*='header'], [class*='nav'], [class*='topbar']"
    );
    for (var i = 0; i < candidates.length; i++) {
      var el = candidates[i];
      var r = el.getBoundingClientRect();
      if (r.top <= 2 && r.height >= 30 && r.height <= 120 && r.width > 300) {
        el.style.setProperty("background", "#181b21", "important");
        el.style.setProperty("color", "#dfe4ec", "important");
        var all = el.querySelectorAll("*");
        for (var j = 0; j < all.length; j++) {
          all[j].style.setProperty("color", "#dfe4ec", "important");
        }
        var controls = el.querySelectorAll("button, .ivu-btn, a");
        for (var k = 0; k < controls.length; k++) {
          controls[k].style.setProperty("background", "#242832", "important");
          controls[k].style.setProperty("color", "#dfe4ec", "important");
          controls[k].style.setProperty("border-color", "#3a4150", "important");
        }
      }
    }
  }
  setInterval(darkenTopbar, 600);
  darkenTopbar();
})();
