<div align="center">

# 🔥 dsh-xqcify

**A native comedy prompt-style transformer plugin for DeepSeek Harness (`dsh`)**  
Turn polite engineering prompts into authentic, unhinged **xQc live vibe-coding rage-prompts** in one click.

[简体中文](./README.md) · English

<p>
  <img src="https://img.shields.io/badge/DeepSeek%20Harness-%3E%3D0.3.0--rc.3-4f46e5?style=flat-square" alt="DeepSeek Harness >=0.3.0-rc.3" />
  <img src="https://img.shields.io/badge/License-MIT-10b981?style=flat-square" alt="MIT License" />
  <img src="https://img.shields.io/badge/Made%20with-AI-f59e0b?style=flat-square" alt="Made with AI" />
  <img src="https://img.shields.io/badge/Status-Just%20For%20Fun-ef4444?style=flat-square" alt="Just For Fun" />
</p>

<br />

<img src="./docs/assets/xqc-token-quote.jpg" alt="Genius is 1% inspiration and 99% tokens — xqc" width="440" />

<br />
<sub>*Note: The meme image above is sourced from the internet and is not original to this project (original watermark `@Eiramiu` is visible in the bottom-right corner). Used strictly as a meme reference; please open an issue if removal is requested.*</sub>

</div>

<br />

> [!CAUTION]
> **Disclaimer — Read Before You Lock In**
>
> 1. **AI-Generated Project**: The source code, prompt engineering, and test suite of this plugin were largely generated with AI assistance, inspired by streamer xQc's viral live vibe-coding streams (*Project Hivemind / Rage-prompting*).
> 2. **For Entertainment Only — Actual Gains Unproven**: Whether yelling at an LLM, threatening to fire it, or screaming about swarms actually improves real-world coding quality remains **unproven and untested**. Treat this as a novelty toy, not a guaranteed productivity booster—it may just confuse the model or cause over-engineering.
> 3. **Use at Your Own Risk & Token Cost**: You assume full responsibility for any unintended code changes, workflow side effects, and **extra API / token bills** caused by longer rewritten prompts, repeated rerolls, or hyped-up model behavior. *"It's gonna cost a lot, I don't give a shit"* is for comedic effect only—you still pay the invoice. 💸

---

## 🎬 Live Demo

Click the **🔥 flame icon** next to the chat Send button to watch your normal draft undergo a **variable-speed frantic backspace clear → machine-gun streaming rewrite**, with one-click **🔄 Reroll** and **↩️ Undo / Restore** right beside it:

<div align="center">
  <img src="./docs/assets/demo.gif" alt="dsh-xqcify live demo" width="900" />
</div>

---

## ⚡ Before & After

Language is detected automatically from your draft—**English inputs get pure Twitch rage-prompting energy, while Chinese inputs get pure, idiomatic localized Chinese stream slang (zero awkward Chinglish)**, keeping 100% of your file paths, code blocks, error logs, and technical constraints intact:

| Language | Original Polite Prompt | 🔥 After `dsh-xqcify` (Sample) |
| :--- | :--- | :--- |
| **English** | Please check why `src/auth/login.ts` occasionally returns HTTP 500, fix the root cause, and add unit tests. | Ring EVERY alarm, we are in full crisis mode right now!! Users try to log in and `src/auth/login.ts` is randomly spitting HTTP 500s—I am NOT paying this much money for AI slop in production! Unleash the swarms, tear that file apart, find the exact root cause, fix it clean, and lock in full unit tests. Evaporate tokens, I don't give a shit what it costs—deliver proof or you're FIRED! |
| **中文** | 帮我查一下 `src/auth/login.ts` 偶发 500 报错的原因，修好并补单测。 | 警报全拉响，现在直接进入危机模式！！用户登个录 `src/auth/login.ts` 还能随机炸 500，花这么多钱可不是让你给线上端电子泔水的！立刻把蜂群全撒出去，一行一行给我翻个底朝天把真凶揪出来——花再多算力我也不在乎，修干净顺手把单元测试全补齐，别再出幺蛾子，不然今天直接当场开除！ |

---

## ✨ Features

- **Automatic Language Adaptation (No Mixed-Language Slang)**: Detects the dominant language of your prompt. English stays pure Twitch stream energy; Chinese stays 100% pure localized Chinese oral slang (preserving code, paths, and identifiers untouched).
- **Improvisation Over Rigid Templates — 5 Rotating Persona Angles**: Follows a "30% signature meme anchors + 70% context-aware improvisation" rule. Every **🔄 Reroll** starts from your original draft and rotates through five distinct comedic personas:
  1. **Unhinged Cyber-CEO**: Personifies your codebase modules as slacking departments and herds everyone into the kitchen.
  2. **Crisis Alarm Mode**: Escalates an ordinary bug or task into a full-blown production meltdown demanding instant proof.
  3. **Tokenmaxxing Mania**: Cranks every dial to maximum, calls in the swarms, and loudly ignores token costs.
  4. **Brutal Slop Critic**: Roasts boring robot-brain AI slop and demands "absolute cinema" on the spot.
  5. **Hands-Off Mind-Game Boss**: Tosses all the work over with wild mood swings between promoting you to boss and firing you instantly.
- **Minimal, Non-Intrusive GUI**:
  - Sits quietly as a **single flame icon button** (with native tooltip) inside the chat input bar;
  - Click while running to abort and losslessly restore your original draft (also restores cleanly on error, disconnect, or conversation switch);
  - Automatically detects and locks out rich drafts containing file-reference chips or quote blocks so structured attachments are never corrupted.
- **Zero-Config Default Model + Custom Override**: Reuses your active DeepSeek Harness default model automatically. Need a faster or cheaper model dedicated to rewriting? Override it per profile under **Settings → xQcify** without touching your main chat model.
- **`/xqc` Slash Command**: Run `/xqc <your prompt>` in Web or slash-command-enabled TUI sessions to get a clean, plain-text rewrite instantly (no animation, never auto-submitted to the agent).

---

## 📦 Installation

Requires **DeepSeek Harness (`dsh`) `>= 0.3.0-rc.3`**.

### Option 1: Install via GUI (⭐ Recommended for Desktop & Web)

1. Open DeepSeek Harness Desktop or `dsh web` and click **Plugins** in the left sidebar.
2. Click **Add Plugin** → **Install Third-Party Plugin**.
3. Enter either of the following package sources:
   - **GitHub Release `.tgz` URL** (recommended once a release is published):
     ```text
     https://github.com/VoidmatrixHeathcliff/dsh-xqcify/releases/download/v0.1.0/dsh-xqcify-0.1.0.tgz
     ```
   - **Local `.tgz` tarball path** (must be an absolute path):
     ```text
     <absolute-path-to-tarball>/dsh-xqcify-0.1.0.tgz
     ```
4. Click **Install** and confirm. Restart DeepSeek Harness if prompted at the top bar.
5. To upgrade later, uninstall the existing version on the plugin details page first, then install the new version.

> [!NOTE]
> `desktop` is a reserved profile managed by the Electron Desktop app; the npm-installed global `dsh` CLI rejects `--profile desktop` plugin commands. **Desktop users should install via the GUI steps above.**

### Option 2: Install via `dsh` CLI (`web` / `tui` Profiles)

```bash
# Install into the Web profile
dsh plugin --profile web add "https://github.com/VoidmatrixHeathcliff/dsh-xqcify/releases/download/v0.1.0/dsh-xqcify-0.1.0.tgz"
dsh web

# Install into an interactive TUI profile with slash commands
dsh plugin --profile tui add "https://github.com/VoidmatrixHeathcliff/dsh-xqcify/releases/download/v0.1.0/dsh-xqcify-0.1.0.tgz"

# Uninstall
dsh plugin --profile web remove dsh-xqcify
```

*(You can also pass the absolute local path to a packed `.tgz` file instead of the URL.)*

### Option 3: Build & Pack from Source

Because DSH's underlying package manager disables third-party build scripts by default, build and pack locally before installing from source:

```bash
git clone https://github.com/VoidmatrixHeathcliff/dsh-xqcify.git
cd dsh-xqcify
pnpm install
pnpm run build
pnpm pack
```

This produces `dsh-xqcify-0.1.0.tgz` in the project root, which you can install using its absolute path via Option 1 or Option 2.

---

## 🎮 Usage

1. **One-Click Transform (GUI)**: Type your normal prompt and click the **🔥 flame icon** next to the Send button. Once rewritten, two mini icons—**🔄 Reroll** and **↩️ Restore**—appear right next to it and automatically fold away once you send or clear the draft.
2. **Custom Rewrite Model (Optional)**: Open **Settings → xQcify** in DSH to keep following your active default model or override it with a specific Provider / Model (isolated per profile).
3. **Slash Command**: Run in Web or slash-command-enabled TUI sessions:
   ```text
   /xqc Refactor the order export service and add missing unit tests
   ```
   > [!IMPORTANT]
   > `/xqc` is an interactive plain-text slash command. **Do not invoke it via `dsh headless`**, which sends input straight into an executable agent session.

---

## 🛡️ Safety Guardrails

Unhinged tone, strict boundaries:

- **Plain-Text Rewrite Only (Zero Tools)**: Calls the LLM directly through `ctx.llm` with **no tools attached and no Agent Loop**.
- **No Fabricated Escalation**: System instructions strictly forbid inventing destructive operations not present in your original draft (no fabricated file deletions, database drops, force pushes, or disabling safety checks).
- **Human-in-the-Loop Always**: Rewritten text is only placed back into your input box (GUI) or command output (`/xqc`). **It is never auto-sent to a coding agent**—you review, tweak, and decide whether to hit Send.

---

## 🛠️ Development & Testing

Requires Node.js `>= 22` and `pnpm`:

```bash
pnpm install
pnpm run typecheck   # TypeScript type check
pnpm run build       # Build lib/index.js, lib/client.js, lib/core.js & .d.ts declarations
pnpm test            # Run all unit tests + real Cordis / LlmRuntime integration tests
pnpm pack            # Create a distributable .tgz tarball for releases
```

Repository layout:

```text
├── cordis.patch.yml       # DSH bundle patch manifest
├── scripts/build.mjs      # esbuild host + DSH browser client module bundler
├── src/
│   ├── core/              # Host-agnostic language detection, system prompt, stream rewriter & animator
│   ├── shared/            # Strict SSE codec and route constants
│   ├── host/              # Cordis plugin entry, LLM bridge, profile config store, routes & /xqc command
│   └── client/            # DSH input slot controls, streaming draft controller & settings panel
└── tests/                 # Core, host bridge, SSE client & client runtime test suites
```

---

## 📄 License

Licensed under the [MIT License](./LICENSE).
