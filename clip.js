#!/usr/bin/env node
/**
 * clip.js - 全流程 CLI：擷取 → AI 整理 → 存入 Obsidian
 *
 * 用法：
 *   node threads-clipper/clip.js <url> [補充說明...] [--open]
 *   npm run clip <url>
 *
 * 選項：
 *   --open   存檔後自動用 obsidian:// URI 在 Obsidian 中開啟筆記
 *
 * AI 提供者由 threads-clipper/.env 控制：
 *   AI_PROVIDER=claude   → Claude API（需要 ANTHROPIC_API_KEY）
 *   AI_PROVIDER=ollama   → 本地 Ollama（不需要 API key）
 */

import { config } from 'dotenv';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: join(__dirname, '.env') });

import { scrape, SessionExpiredError } from './lib/scraper.js';
import { process as aiProcess, currentProviderInfo } from './lib/ai.js';
import { makeFilename, save, openInObsidian } from './lib/obsidian.js';

async function main() {
  const args = process.argv.slice(2);
  const openFlag = args.includes('--open');
  const cleanArgs = args.filter(a => a !== '--open');

  if (cleanArgs.length === 0) {
    console.log('用法：node threads-clipper/clip.js <url> [補充說明] [--open]');
    process.exit(1);
  }

  const url = cleanArgs[0];
  const note = cleanArgs.slice(1).join(' ');
  const { provider, model } = currentProviderInfo();

  // ── Step 1：擷取 ──────────────────────────────────────────────
  console.log(`[1/3] 擷取頁面：${url}`);
  let scraped;
  try {
    scraped = await scrape(url);
  } catch (err) {
    if (err instanceof SessionExpiredError) {
      console.error(`\n錯誤：${err.message}`);
      process.exit(2);
    }
    console.error(`\n擷取失敗：${err.message}`);
    process.exit(1);
  }

  // ── Step 2：AI 整理 ───────────────────────────────────────────
  console.log(`[2/3] AI 整理中（${provider} / ${model}）...`);
  let result;
  try {
    result = await aiProcess(scraped, note);
  } catch (err) {
    console.error(`\nAI 整理失敗：${err.message}`);
    if (provider === 'ollama') console.error('請確認 Ollama 服務已啟動（ollama serve）');
    process.exit(1);
  }

  // ── Step 3：存入 Obsidian ─────────────────────────────────────
  const vaultPath = (process.env.OBSIDIAN_VAULT_PATH || '').trim();
  const filename = makeFilename(result.title);

  if (!vaultPath) {
    console.log('\n[3/3] 未設定 OBSIDIAN_VAULT_PATH，Markdown 預覽：');
    console.log('\n' + '─'.repeat(60));
    console.log(result.markdown);
    console.log('─'.repeat(60));
    console.log('\n請在 threads-clipper/.env 設定 OBSIDIAN_VAULT_PATH 以自動存檔。');
    return;
  }

  let filepath;
  try {
    filepath = save(vaultPath, result.markdown, filename);
  } catch (err) {
    console.error(`\n存檔失敗：${err.message}`);
    process.exit(1);
  }

  console.log(`[3/3] 已儲存至：${filepath}`);

  if (openFlag) {
    openInObsidian(vaultPath, filepath);
    console.log('已嘗試在 Obsidian 中開啟筆記。');
  }
}

main();
