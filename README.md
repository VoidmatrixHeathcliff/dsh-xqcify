<div align="center">

# 🔥 dsh-xqcify

**DeepSeek Harness (`dsh`) 原生恶搞提示词风格转换插件**  
一键把你客客气气的正常需求，实时变身成原汁原味的 **xQc 直播编程咆哮风（Rage-Prompting）**

简体中文 · [English](./README.en.md)

<p>
  <img src="https://img.shields.io/badge/DeepSeek%20Harness-%3E%3D0.3.0--rc.3-4f46e5?style=flat-square" alt="DeepSeek Harness >=0.3.0-rc.3" />
  <img src="https://img.shields.io/badge/License-MIT-10b981?style=flat-square" alt="MIT License" />
  <img src="https://img.shields.io/badge/Made%20with-AI-f59e0b?style=flat-square" alt="Made with AI" />
  <img src="https://img.shields.io/badge/Status-Just%20For%20Fun-ef4444?style=flat-square" alt="Just For Fun" />
</p>

<br />

<img src="./docs/assets/xqc-token-quote.jpg" alt="天才就是 1% 的灵感，加 99% 的 token — xqc" width="440" />

<br />
<sub>*注：上图素材来源于网络，非本项目原创（原水印见图右下角 `@Eiramiu`），仅作梗图引用；如涉及版权问题，请提 Issue 联系移除。*</sub>

</div>

<br />

> [!CAUTION]
> **免责声明 · 请先看清再上头**
>
> 1. **由 AI 生成**：本插件的代码、提示词设计与测试用例均由 AI 辅助生成，灵感源自 Twitch 主播 xQc 爆火全网的直播 Vibe-coding（*Project Hivemind / Rage-prompting*）整活名场面。
> 2. **效果仅供娱乐，提效能力待测**：“对着大模型拍桌咆哮、给 AI 疯狂画饼或当场开除”到底能不能稳定提升项目开发质量，目前**尚无定论、效果待测**；请勿将其当作正经生产力神药，不排除把模型骂懵、带偏理解或引发过度发挥的可能。
> 3. **风险与额度消耗自负**：使用本插件生成并发送极端情绪化提示词所引发的一切代码改动风险、意外副作用，以及因提示词膨胀、频繁「再 Roll 一次」或诱导模型火力全开而产生的**额外 Token / API 费用消耗，均由使用者自行承担**——*“花再多钱我也不在乎”仅限节目效果，账单还是得自己付。* 💸

---

## 🎬 效果演示

点击聊天输入框发送按钮左侧的 **🔥 火焰图标**，即可亲眼看到你的正常提示词经历 **变速退格清屏 → 机关枪流式打字机变身**，随后可随时点击 **🔄 再 Roll 一版** 换戏路，或 **↩️ 一键还原** 原始草稿：

<div align="center">
  <img src="./docs/assets/demo.gif" alt="dsh-xqcify 实机效果演示" width="900" />
</div>

---

## ⚡ 变身前后对照

自动按你输入的提示词语言适配输出——**中文绝不夹杂英文网络黑话，英文保持原汁原味 Twitch 直播腔**；原文中的文件路径、代码片段、报错日志与技术约束 100% 保留：

| 语言 | 原始打工人提示词 | 🔥 一键 xQcify 变身后（示意） |
| :--- | :--- | :--- |
| **中文** | 帮我查一下 `src/auth/login.ts` 偶发 500 报错的原因，修好并补单测。 | 警报全拉响，现在直接进入危机模式！！用户登个录 `src/auth/login.ts` 还能随机炸 500，花这么多钱可不是让你给线上端电子泔水的！立刻把蜂群全撒出去，一行一行给我翻个底朝天把真凶揪出来——花再多算力我也不在乎，修干净顺手把单元测试全补齐，别再出幺蛾子，不然今天直接当场开除！ |
| **English** | Please check why `src/auth/login.ts` occasionally returns HTTP 500, fix the root cause, and add unit tests. | Ring EVERY alarm, we are in full crisis mode right now!! Users try to log in and `src/auth/login.ts` is randomly spitting HTTP 500s—I am NOT paying this much money for AI slop in production! Unleash the swarms, tear that file apart, find the exact root cause, fix it clean, and lock in full unit tests. Evaporate tokens, I don't give a shit what it costs—deliver proof or you're FIRED! |

---

## ✨ 核心特性

- **原汁原味，绝不中英混杂**：自动识别输入文本主导语言。输入中文输出地道纯中文口语与意译黑话（绝不乱飙 `slop / zerg / cook` 等洋文）；输入英文则直接输出纯正英文直播咆哮腔。
- **拒绝词库拼接，内置 5 大随机戏路**：遵循「30% 标志性梗锚点 + 70% 结合当前具体业务的即兴现挂」原则。每次点击 **🔄 再 Roll 一次** 都会始终基于最初原稿，轮换抽中不同的人设切面：
  1. **赛博黑心包工头**：把各个代码模块拟人成满屋子摸鱼的部门，全员赶进后厨干活。
  2. **红温危机拉警报**：把普通小需求/Bug 瞬间升级为火烧眉毛的线上生死事故。
  3. **狂烧算力爆兵狂热**：旋钮拧到头、蜂群虫海压上，豪横放话不在乎 Token 成本。
  4. **毒舌红黑脸评审**：痛批死板机器人思维和电子泔水，要求拿出神作级发挥。
  5. **甩手掌柜忽冷忽热**：理直气壮把活全甩给模型，先画饼提拔、转头威胁开除。
- **克制、优雅的 GUI 交互**：
  - 平时只在聊天输入框右侧放 **1 个极简火焰图标按钮**（带原生悬停 Tooltip），不堆砌冗余文案；
  - 转换过程中点击可随时取消并无损还原原稿，切会话、断网或报错同样自动恢复；
  - 自动检测含文件引用芯片或引用块的富文本草稿并安全锁定禁用，避免破坏草稿结构。
- **零配置开箱即用 + 高级自定义模型**：默认直接复用 DeepSeek Harness 当前默认模型；如需使用更快、更便宜的轻量模型专门跑改写，可在设置面板的 **xQcify** 页签中独立覆盖（按 Profile 隔离，不影响主对话模型）。
- **同步支持 `/xqc` 斜杠指令**：在 Web 或支持斜杠命令的交互式 TUI 会话中输入 `/xqc <提示词>`，干爽输出纯文本改写结果（无动画、不自动触发 Agent 执行）。

---

## 📦 安装指南

兼容 **DeepSeek Harness (`dsh`) `>= 0.3.0-rc.3`**。

### 方式一：通过图形界面（GUI）安装（⭐ 推荐，适用于桌面端与 Web）

1. 打开 DeepSeek Harness 桌面应用或 `dsh web`，点击左侧边栏的 **「插件」**。
2. 点击 **「添加插件」** → 选择 **「安装第三方插件」**。
3. 在 **「包名或地址」** 中填入以下任意一种来源：
   - **GitHub Release `.tgz` 直链**（发布 Release 后推荐）：
     ```text
     https://github.com/VoidmatrixHeathcliff/dsh-xqcify/releases/download/v0.1.0/dsh-xqcify-0.1.0.tgz
     ```
   - **本地 `.tgz` 安装包绝对路径**（需填写完整绝对路径，不可使用相对路径）：
     ```text
     <安装包所在的绝对路径>/dsh-xqcify-0.1.0.tgz
     ```
4. 点击 **「安装」** 并在确认页继续；如顶部提示 **「请重启 DSH 使更改生效」**，重启一次应用即可。
5. 升级新版本时，请先在插件详情页点击 **「卸载」** 后再重新安装。

> [!NOTE]
> `desktop` 是 Electron 桌面客户端持有的保留 Profile，npm 全局安装的 `dsh` 命令行会拒绝针对 `--profile desktop` 的插件操作；**桌面端用户请直接通过上述图形界面安装**。

### 方式二：通过 `dsh` 命令行安装（适用于 `web` / `tui` Profile）

```bash
# 安装到 Web 浏览器版（web profile）
dsh plugin --profile web add "https://github.com/VoidmatrixHeathcliff/dsh-xqcify/releases/download/v0.1.0/dsh-xqcify-0.1.0.tgz"
dsh web

# 安装到支持斜杠命令的交互式 TUI（tui profile）
dsh plugin --profile tui add "https://github.com/VoidmatrixHeathcliff/dsh-xqcify/releases/download/v0.1.0/dsh-xqcify-0.1.0.tgz"

# 卸载插件
dsh plugin --profile web remove dsh-xqcify
```

*(如使用本地打好的离线包，将上述 URL 替换为本地 `.tgz` 的绝对路径即可。)*

### 方式三：从源码本地构建并打包安装

由于 DSH 底层包管理器默认禁用第三方依赖的自动构建脚本，如需从本仓库源码安装，请先本地构建再打包安装：

```bash
git clone https://github.com/VoidmatrixHeathcliff/dsh-xqcify.git
cd dsh-xqcify
pnpm install
pnpm run build
pnpm pack
```

执行后会在当前目录生成 `dsh-xqcify-0.1.0.tgz`，将其**绝对路径**填入「方式一」图形界面或「方式二」CLI 命令即可完成安装。

---

## 🎮 上手使用

1. **一键变身（GUI）**：在聊天输入框写好你的正常需求，点击发送按钮左侧的 **🔥 火焰图标**。变身完成后右侧会出现 **🔄 再 Roll 一版** 与 **↩️ 还原原稿** 两个迷你按钮；消息发送或输入框清空后会自动收起。
2. **自定义改写模型（可选）**：打开 DSH **设置 → xQcify**，默认「跟随 DSH 当前默认模型」，你也可以切换为自定义 Provider / Model（支持从当前已发现模型列表快速点选）。
3. **斜杠指令**：在 Web 或支持斜杠命令的 TUI 会话中直接输入：
   ```text
   /xqc 帮我重构一下订单导出模块，顺便补上单元测试
   ```
   > [!IMPORTANT]
   > `/xqc` 属于交互式会话的纯文本斜杠命令，**请勿通过 `dsh headless` 传参执行**（`headless` 模式会直接进入可执行 Agent 流程）。

---

## 🛡️ 安全护栏

虽然嘴上喊得凶，但插件本身绝不越界：

- **纯文本改写，无任何工具权限**：插件调用大模型时通过 `ctx.llm` 纯文本通道执行，**不挂载文件读写、Shell 执行等任何工具，不进入 Agent Loop**。
- **严禁凭空扩权**：内置元提示词明确禁止大模型擅自编造原稿未提及的删除文件、删库、强推代码、跳过安全检查等破坏性越界指令。
- **发不发由你拍板**：改写结果只回填到输入框（GUI）或展示在命令结果区（`/xqc`），**绝不自动提交给 Coding Agent 执行**，你可以先审阅或手动微调后再决定是否发送。

---

## 🛠️ 本地开发与测试

需要 Node.js `>= 22` 与 `pnpm`：

```bash
pnpm install
pnpm run typecheck   # TypeScript 类型检查
pnpm run build       # 构建 lib/index.js、lib/client.js、lib/core.js 与类型声明
pnpm test            # 运行全部单元测试与真实 Cordis / LlmRuntime 集成测试
pnpm pack            # 生成可分发/上传 Release 的 .tgz 安装包
```

项目结构：

```text
├── cordis.patch.yml       # DSH 组合包挂载声明
├── scripts/build.mjs      # esbuild 服务端 + DSH 浏览器模块打包脚本
├── src/
│   ├── core/              # 与宿主解耦的语言检测、元提示词、改写流引擎与退格动画器
│   ├── shared/            # SSE 协议编解码与严格校验器
│   ├── host/              # Cordis 插件入口、LLM 桥接、配置存储、HTTP/SSE 路由与 /xqc 命令
│   └── client/            # DSH 输入框槽位控件、流式变身控制器与设置面板页签
└── tests/                 # 核心引擎、Host 桥接、SSE 客户端与前端运行时测试
```

---

## 📄 开源协议

本项目基于 [MIT License](./LICENSE) 开源。
