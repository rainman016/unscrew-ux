<h1 align="center">Unscrew UX（拧开 UX）</h1>

<p align="center">可以拆开看的设计原理：一个开源的界面设计知识库（中文，UI / UX）。目前是<b>预览版</b>。</p>

<p align="center"><b>在线阅读：<a href="https://rainman016.github.io/unscrew-ux/">https://rainman016.github.io/unscrew-ux/</a></b></p>

<p align="center">
  <a href="https://rainman016.github.io/unscrew-ux/"><img src="docs/images/home.webp" width="100%" alt="首页开场：标题“界面设计知识库”，周围散落着一张活动卡片拆出的碎片"></a>
</p>

## 看一看

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="https://rainman016.github.io/unscrew-ux/"><img src="docs/images/areas.webp" width="100%" alt="首页的八个领域卡片，背景是蓝色层叠纸雕"></a>
      <br><b>八个领域</b><br>从首页进入，卡片翻过来能看到里面的篇目。
    </td>
    <td width="50%" valign="top">
      <a href="https://rainman016.github.io/unscrew-ux/library.html"><img src="docs/images/library.webp" width="100%" alt="知识库总览：卡片排成队列立在水面一样的背景上，右侧是当前篇目的简介"></a>
      <br><b>知识库</b><br>队列、卡带、网格三种看法。
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="https://rainman016.github.io/unscrew-ux/library/02-01.html"><img src="docs/images/article.webp" width="100%" alt="知识页 Fitts 定律：左侧章节目录，正文开头是核心结论和速览"></a>
      <br><b>知识页</b><br>先给核心结论，再展开机制、做法和适用条件。
    </td>
    <td width="50%" valign="top">
      <a href="https://rainman016.github.io/unscrew-ux/lab.html"><img src="docs/images/lab.webp" width="100%" alt="动手试页：页头的‘复制全部代码’按钮和‘拖一拖’一组动效卡片"></a>
      <br><b>动手试</b><br>12 个演示设计原理的小动效，可以拖、按、移上去看；代码能一键全部复制（外观比页面简单）。
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="https://rainman016.github.io/unscrew-ux/atlas.html"><img src="docs/images/atlas.webp" width="100%" alt="知识星图：深色背景上，每篇知识是一颗星，按领域聚成星团"></a>
      <br><b>知识星图</b><br>每篇知识是一颗星，顺着相互关系找下一篇。
    </td>
    <td width="50%" valign="top">
      <a href="https://rainman016.github.io/unscrew-ux/resources.html"><img src="docs/images/resources.webp" width="100%" alt="参考资料页：按证据类型分组的来源列表，左侧有一滴蓝色水银标记当前条目"></a>
      <br><b>参考资料</b><br>各篇引用的来源汇总在一页，能回到引用它的知识页。
    </td>
  </tr>
</table>

手机上也能读：

<p align="center">
  <img src="docs/images/mobile.webp" width="100%" alt="手机宽度下的三个画面：八个领域、Fitts 定律知识页、Fitts 演示">
</p>

## 内容和特色

- **46 篇中文知识页，分八个领域**：知识地图、视觉设计基础、交互设计基础、UX 与可用性、信息架构与流程、设计模式与规范、研究与验证、索引与书单。
- **写清依据和边界**：每篇都写明来源、证据类型和适用条件，大部分带“速览”。
- **动手看原理**：首页开场点几下，看设计原理怎样把碎片组成界面；视觉层级、Gestalt、Fitts 定律配有可以动手调的演示；动手试页有 12 个交互小动效。
- **几种找内容的方式**：七天入门路径、知识库、知识星图，或按 `/` 直接搜索。
- **结构简单**：正文是 Markdown，网页由 Python 脚本生成，只用标准库。

## 本地运行

仓库里带有生成好的网页，下载后直接打开 `原型/index.html` 就能看。改过内容或样式后要重新生成，需要 Python 3.12 或更新版本，只用标准库。

```sh
git clone https://github.com/rainman016/unscrew-ux.git
cd unscrew-ux
python 设计系统/生成原型.py
python 设计系统/校验原型.py
```

自己部署时，请把 `设计系统/站点配置.json` 里的仓库地址和统计设置换成你自己的。

## 目录结构

| 位置 | 放什么 |
|---|---|
| `内容/` | 知识正文（Markdown，唯一维护源） |
| `设计系统/` | 样式、脚本和网站生成器 |
| `原型/` | 生成出的网站，公开网址发布的就是它 |
| `docs/images/` | 本页用的截图 |
| `.github/` | 自动发布到 GitHub Pages 的流程 |

## 许可与署名

- 代码（`设计系统/`，以及 `原型/` 页面里的样式和脚本）：MIT，见 `LICENSE`。
- 内容（`内容/`，以及 `原型/` 页面里的正文文字）：CC BY 4.0，见 `LICENSE-CONTENT`。
- 转载署名：来源：Unscrew UX（rainman016.github.io/unscrew-ux），CC BY 4.0
- 正文引用的第三方材料版权归原作者。字体许可见 `NOTICE`。

## 隐私说明
1. 本站用 Umami 云端服务统计访问和点击。它用访客 IP、浏览器信息和一个定期更换（默认每月）的随机值算出匿名编号来区分访客。统计记录里不保存 IP；Umami 及其服务商的运行和安全日志可能记录 IP。
2. 收集：访问的页面、来源网站、浏览器和设备类型、屏幕尺寸、语言、大致地区，以及页面上的点击（首页入口、领域和文章、翻页与站内跳转、外链的网站域名、打开搜索和点开的结果、演示操作、是否滚到文末）。
3. 不使用 Cookie；不收集搜索框里输入的字、姓名、账号和鼠标轨迹。
4. 字体从 Google Fonts 加载，访问时 Google 会看到你的 IP。读过哪些页、看过的提示和过场、显示偏好和返回位置只保存在你自己的浏览器里，不上传。
5. 内容由 AI 辅助起草，经人工审核。

统计数据按免费档保留 6 个月。装了广告拦截插件时统计脚本可能被拦，不影响使用网站。
