# WUST OJ 刷题助手

给武汉科技大学 OJ（<https://oj.wust-acm.top/>）用的一个小工具，解决两个痛点：

- 全站暗色模式（含代码编辑器、代码高亮）
- 快捷「上一题 / 下一题」，不用再返回列表翻
- 章节密码自动填写，切换未解锁章节也能直接出题

## 功能

- 暗色模式 / 亮色模式切换（记住选择）
- 右下角悬浮工具栏：
  - 教学班 2842 的 10 个章节快速跳转（密码自动填 `2842`）
  - 上一题 / 下一题按钮 + 进度显示
  - ⬆ 更新：检查 GitHub Release，一键下载安装并自动重启
- 快捷键：`[` 上一题、`]` 下一题，也支持 `Alt + ← / →`
- 以 Edge 应用窗口打开，像一个独立桌面程序

## 更新

v3 起可在工具栏点「⬆ 更新」自查更新。检查走 GitHub API，下载的是 Release 里的
`wust-oj-booster-portable.zip`；只覆盖助手自身文件（`proxy.py` / `injector.js` /
`dark.css` / `version.txt` / 启动器 / 说明），不会碰 `.edge-profile` 登录态和
Python 运行时。覆盖后自动重启助手，浏览器刷新一次即可用新版。

校园网访问 GitHub 不通时，手动到 [Releases](https://github.com/SkyNeonMC/wust-oj-booster/releases)
下载解压同样可以。

## 使用

### 方式一：直接下载成品

到 Releases 下载 `wust-oj-booster-portable.zip`，解压后双击 `启动刷题.vbs`。

### 方式二：自己打包

需要在 Windows 上安装 Python 3：

```bash
git clone https://github.com/SkyNeonMC/wust-oj-booster.git
cd wust-oj-booster
python build.py
```

产物在 `dist/WUST-OJ刷题助手-便携版.zip`，自带 Python 运行时，可拷到别的电脑用。

## 原理

学校 OJ 基于 QingdaoU OnlineJudge，设置了 `X-Frame-Options: SAMEORIGIN`，
外部网页无法嵌入，也不允许直接注入脚本。

本工具在本机 `127.0.0.1:8848` 起一个反向代理，把 OJ 页面原样转发，
同时在 HTML 响应里注入 `dark.css`（暗色样式）和 `injector.js`（工具栏与快捷键）。
账号密码和提交的代码只在你的电脑与学校 OJ 之间传输，不经过任何第三方。

端口 8848 被占用时会自动顺延到 8849~8877。

## 文件说明

| 文件 | 作用 |
| --- | --- |
| `proxy.py` | 本地反向代理 + 注入逻辑 |
| `dark.css` | 暗色模式样式 |
| `injector.js` | 悬浮工具栏、快捷键、题目列表缓存、自动解锁、更新入口 |
| `version.txt` | 当前版本号，供更新检查比对 |
| `启动刷题.vbs` | 无黑窗启动器（纯 ASCII，避免中文路径被脚本宿主误读） |
| `build.py` | 打包成便携版 |
| `使用说明.txt` | 给最终用户看的说明 |

## 注意

- 需要安装 Microsoft Edge
- 第一次打开需在页面内登录 OJ，章节密码由助手自动填写
- 后台会保留一个 `pythonw.exe` 进程（内存占用很小），可在任务管理器结束

## License

MIT
