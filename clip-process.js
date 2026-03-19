#!/usr/bin/env node
/**
 * clip-process.js - 只做 AI 整理（從 stdin 讀取 JSON）
 *
 * 用法：
 *   node threads-clipper/clip-fetch.js <url> | node threads-clipper/clip-process.js
 *   node threads-clipper/clip-fetch.js <url> | node threads-clipper/clip-process.js --save
 *   node threads-clipper/clip-fetch.js <url> | node threads-clipper/clip-process.js --save --open --note "補充說明"
 *
 * 選項：
 *   --save       處理完後存入 Obsidian vault
 *   --open       存檔後用 obsidian:// URI 開啟（需搭配 --save）
 *   --note TEXT  補充說明
 *
 * stdout：Markdown 內容
 * stderr：進度訊息
 */

import { config } from 'dotenv';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: join(__dirname, '.env') });

import { process as aiProcess, currentProviderInfo } from './lib/ai.js';
import { makeFilename, save, openInObsidian } from './lib/obsidian.js';

const args = process.argv.slice(2);
const doSave = args.includes('--save');
const doOpen = args.includes('--open');
const noteIdx = args.indexOf('--note');
const note = noteIdx !== -1 && args[noteIdx + 1] ? args[noteIdx + 1] : '';

// 從 stdin 讀取 JSON
const raw = await new Promise((resolve) => {
  let buf = '';
  process.stdin.setEncoding('utf-8');
  process.stdin.on('data', chunk => { buf += chunk; });
  process.stdin.on('end', () => resolve(buf.trim()));
});

if (!raw) {
  console.error('錯誤：stdin 為空，請透過 pipe 傳入 clip-fetch.js 的輸出。');
  process.exit(1);
}

let scraped;
try {
  scraped = JSON.parse(raw);
} catch {
  console.error('錯誤：無法解析 JSON。');
  process.exit(1);
}

if (scraped.error) {
  console.error(`錯誤：${scraped.message || scraped.error}`);
  process.exit(1);
}

const { provider, model } = currentProviderInfo();
console.error(`AI 整理中（${provider} / ${model}）...`);

let result;
try {
  result = await aiProcess(scraped, note);
} catch (err) {
  console.error(`AI 整理失敗：${err.message}`);
  if (provider === 'ollama') console.error('請確認 Ollama 服務已啟動（ollama serve）');
  process.exit(1);
}

if (doSave) {
  const vaultPath = (process.env.OBSIDIAN_VAULT_PATH || '').trim();
  if (!vaultPath) {
    console.error('錯誤：未設定 OBSIDIAN_VAULT_PATH，請在 .env 設定。');
    process.exit(1);
  }
  const filename = makeFilename(result.title);
  const filepath = save(vaultPath, result.markdown, filename);
  console.error(`已儲存至：${filepath}`);
  if (doOpen) openInObsidian(vaultPath, filepath);
}

// Markdown 輸出到 stdout（方便串接）
console.log(result.markdown);
