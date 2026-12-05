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
    "#wb-bar .wb-icon{font-size:14px;line-height:1}"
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

  function cacheProblemList(cid) {
    // 等 Vue 把题目列表渲染出来
    setTimeout(function () {
      var re = new RegExp("/contest/" + cid + "/problem/[^/]+/?$");
      var links = [];
      var anchors = document.querySelectorAll("a[href]");
      for (var i = 0; i < anchors.length; i++) {
        var h = normalizeHref(anchors[i].getAttribute("href"));
        if (h && re.test(h)) links.push(h);
      }
      links = links.filter(function (v, i, a) { return a.indexOf(v) === i; });
      if (links.length) {
        try {
          localStorage.setItem(LS_PREFIX + cid, JSON.stringify(links));
        } catch (e) { /* 隐私模式下忽略 */ }
        problemLinks = links;
        showHint("已记住本章 " + links.length + " 道题");
      }
    }, 1200);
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

  // 没访问过题目列表页时，按当前题号顺序推算一个兜底列表
  function fallbackLinks(cid, cur) {
    var out = [];
    var base = "/contest/" + cid + "/problem/";
    if (/^[A-Za-z]$/.test(cur)) {
      var start = cur.toUpperCase().charCodeAt(0) - 65;
      for (var i = 0; i < 15; i++) {
        out.push(base + String.fromCharCode(65 + start + i) + "/");
      }
    } else if (/^\d+$/.test(cur)) {
      var n = parseInt(cur, 10);
      for (var j = 0; j < 15; j++) out.push(base + (n + j) + "/");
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
      '<button id="wb-next" title="下一题（快捷键 ] ）">下一题 ▶</button>',
      '<span class="wb-sep"></span>',
      '<button id="wb-theme" title="切换暗色/亮色">◐</button>'
    ].join("");
    (document.body || document.documentElement).appendChild(bar);

    var hint = document.createElement("div");
    hint.id = "wb-hint";
    (document.body || document.documentElement).appendChild(hint);

    document.getElementById("wb-prev").addEventListener("click", gotoPrev);
    document.getElementById("wb-next").addEventListener("click", gotoNext);
    document.getElementById("wb-theme").addEventListener("click", toggleTheme);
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
      cacheProblemList(currentContestId);
      currentIndex = -1;
    } else if (mProb) {
      currentContestId = mProb[1];
      problemLinks = getProblemLinks(currentContestId);
      if (!problemLinks.length) {
        problemLinks = fallbackLinks(currentContestId, mProb[2]);
      }
      var cur = pathKey(path);
      currentIndex = -1;
      for (var i = 0; i < problemLinks.length; i++) {
        if (pathKey(problemLinks[i]) === cur) { currentIndex = i; break; }
      }
      if (currentIndex < 0) {
        for (var j = 0; j < problemLinks.length; j++) {
          if (problemLinks[j].indexOf("/problem/" + mProb[2]) >= 0) { currentIndex = j; break; }
        }
      }
    } else {
      currentContestId = null;
      problemLinks = [];
      currentIndex = -1;
    }
    render();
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
