# Threads Clipper

網頁內容擷取 → AI 整理 → 自動存入 Obsidian

- 擷取引擎：[Defuddle](https://github.com/kepano/defuddle)（去除廣告雜訊，萃取正文）
- Threads 支援：Playwright（帶登入 session）
- AI 整理：Claude API（付費）或本地 Ollama（免費）
- 存檔：寫入 Obsidian vault，支援 `obsidian://` URI 自動開啟
- 平台：macOS / Windows / Linux

---

## 快速開始

### 1. 安裝相依套件

需要 Node.js 18+。

```bash
cd threads-clipper
npm install
```

僅在需要抓取 Threads 網址時安裝 Playwright 瀏覽器：

```bash
npx playwright install chromium
```

### 2. 設定環境變數

```bash
cp .env.example .env
```

編輯 `.env`：

```bash
# ── 使用 Claude API（付費）──
AI_PROVIDER=claude
AI_MODEL=claude-sonnet-4-6
ANTHROPIC_API_KEY=sk-ant-...

# ── 或使用本地 Ollama（免費）──
# AI_PROVIDER=ollama
# AI_MODEL=qwen2.5

# ── Obsidian Vault 路徑 ──
# macOS：
OBSIDIAN_VAULT_PATH=/Users/yourname/Documents/MyVault
# Windows：
# OBSIDIAN_VAULT_PATH=C:/Users/yourname/Documents/MyVault
```

### 3. 建立 Threads Session（僅需一次，僅限 Threads 網址）

```bash
node setup_session.js
```

瀏覽器會開啟，手動登入 Threads（含 2FA），完成後按 Enter。

---

## 使用方式

### 全流程（擷取 → AI 整理 → 存入 Obsidian）

```bash
node clip.js https://example.com/article
node clip.js https://www.threads.net/@xxx/post/xxx 這篇很重要
node clip.js https://example.com/article --open    # 存檔後自動在 Obsidian 開啟
```

### 只擷取頁面內容（輸出 JSON）

```bash
node clip-fetch.js https://example.com/article
```

### 擷取後 AI 整理再存檔（pipe 版）

```bash
node clip-fetch.js https://example.com/article | node clip-process.js --save
node clip-fetch.js https://example.com/article | node clip-process.js --save --open
node clip-fetch.js https://example.com/article | node clip-process.js --save --note "補充說明"
```

---

## Claude Code Skill

安裝好後可在 Claude Code 介面直接使用：

```
/clip https://example.com/article
/clip https://www.threads.net/@xxx/post/xxx 補充說明
/clip-fetch https://example.com/article
/clip-save https://example.com/article
```

---

## 使用本地 Ollama

1. 安裝 Ollama：https://ollama.com
2. 下載模型：
   ```bash
   ollama pull qwen2.5      # 推薦：繁體中文支援佳
   ollama pull llama3.2
   ```
3. 在 `.env` 設定：
   ```
   AI_PROVIDER=ollama
   AI_MODEL=qwen2.5
   ```
4. 啟動 Ollama 服務後正常執行即可：
   ```bash
   ollama serve
   node clip.js https://example.com/article
   ```

> | 模型 | 特點 |
> |------|------|
> | `qwen2.5` | 繁體中文最佳，推薦首選 |
> | `llama3.2` | 英文內容表現佳 |
> | `mistral` | 速度快，適合較低階硬體 |

---

## Session 失效處理

若 Threads session 過期，執行：

```bash
node setup_session.js
```

---

## 目錄結構

```
threads-clipper/
├── clip.js              # 全流程 CLI
├── clip-fetch.js        # 只擷取（輸出 JSON）
├── clip-process.js      # 只做 AI 整理（從 stdin 讀 JSON）
├── setup_session.js     # 一次性 Threads session 初始化
├── lib/
│   ├── scraper.js       # Defuddle + JSDOM + Playwright（Threads）
│   ├── ai.js            # AI 整理（Claude / Ollama）
│   └── obsidian.js      # 存檔 + obsidian:// URI 開啟
├── package.json
├── session/
│   └── cookies.json     # Threads session（gitignored）
├── .env                 # 環境變數（gitignored）
└── .env.example
```
