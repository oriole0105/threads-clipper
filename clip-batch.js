#!/usr/bin/env node
/**
 * clip-batch.js - 批次擷取：讀入 URL 清單，逐一抓取並存檔
 *
 * 用法：
 *   node clip-batch.js <清單檔>
 *   node clip-batch.js <清單檔> --output-dir ./output
 *   node clip-batch.js <清單檔> --markdown --output-dir ./output
 *   node clip-batch.js <清單檔> --delay 2000
 *
 * 清單檔格式（每行一個 URL，# 開頭為註解，空行略過）：
 *   # 這是註解
 *   https://example.com/article1
 *   https://example.com/article2
 *   https://www.threads.net/@xxx/post/xxx
 *
 * 選項：
 *   --output-dir <目錄>  存檔目錄（預設：./batch-output）
 *   --markdown           輸出 Markdown 而非 JSON
 *   --delay <毫秒>       每筆請求間隔（預設：1000ms）
 */

import { config } from 'dotenv';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';
import { readFileSync, writeFileSync, mkdirSync } from 'fs';

const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: join(__dirname, '.env') });

import { scrape, SessionExpiredError } from './lib/scraper.js';

// ── 解析參數 ──────────────────────────────────────────────────────
const args = process.argv.slice(2);
const markdownFlag = args.includes('--markdown');

const outputDirIdx = args.indexOf('--output-dir');
const outputDir = resolve(outputDirIdx !== -1 && args[outputDirIdx + 1]
  ? args[outputDirIdx + 1]
  : './batch-output');

const delayIdx = args.indexOf('--delay');
const delay = delayIdx !== -1 && args[delayIdx + 1]
  ? parseInt(args[delayIdx + 1], 10)
  : 1000;

const listFile = args.find(a => !a.startsWith('--') && a !== args[outputDirIdx + 1] && a !== args[delayIdx + 1]);

if (!listFile) {
  console.error('用法：node clip-batch.js <清單檔> [--output-dir <目錄>] [--markdown] [--delay <毫秒>]');
  process.exit(1);
}

// ── 讀取 URL 清單 ─────────────────────────────────────────────────
let urls;
try {
  urls = readFileSync(listFile, 'utf-8')
    .split('\n')
    .map(line => line.trim())
    .filter(line => line && !line.startsWith('#'));
} catch {
  console.error(`無法讀取清單檔：${listFile}`);
  process.exit(1);
}

if (urls.length === 0) {
  console.error('清單檔中沒有有效的 URL。');
  process.exit(1);
}

// ── 建立輸出目錄 ──────────────────────────────────────────────────
mkdirSync(outputDir, { recursive: true });

const ext = markdownFlag ? 'md' : 'json';
const results = { success: [], failed: [] };

console.log(`共 ${urls.length} 筆，輸出目錄：${outputDir}\n`);

// ── 逐一抓取 ──────────────────────────────────────────────────────
for (let i = 0; i < urls.length; i++) {
  const url = urls[i];
  const prefix = `[${i + 1}/${urls.length}]`;

  process.stdout.write(`${prefix} 擷取：${url} ... `);

  try {
    const scraped = await scrape(url);

    // 產生檔名：用標題（若有）否則用 URL hostname + index
    const rawName = scraped.title
      ? scraped.title.replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, '_').trim().slice(0, 60)
      : new URL(url).hostname.replace(/\./g, '_') + `_${i + 1}`;
    const filename = `${String(i + 1).padStart(3, '0')}_${rawName}.${ext}`;
    const filepath = join(outputDir, filename);

    let content;
    if (markdownFlag) {
      const lines = [];
      if (scraped.title)     lines.push(`# ${scraped.title}`);
      if (scraped.author)    lines.push(`作者：${scraped.author}`);
      if (scraped.published) lines.push(`發布：${scraped.published}`);
      lines.push(`來源：${scraped.url}`);
      lines.push('');
      lines.push(scraped.content);
      content = lines.join('\n');
    } else {
      content = JSON.stringify(scraped, null, 2);
    }

    writeFileSync(filepath, content, 'utf-8');
    console.log(`完成 → ${filename}`);
    results.success.push({ url, filename });

  } catch (err) {
    const reason = err instanceof SessionExpiredError ? 'Threads session 已失效' : err.message;
    console.log(`失敗：${reason}`);
    results.failed.push({ url, reason });
  }

  // 最後一筆不需要等待
  if (i < urls.length - 1) {
    await new Promise(r => setTimeout(r, delay));
  }
}

// ── 摘要 ──────────────────────────────────────────────────────────
console.log('\n── 完成 ────────────────────────────────');
console.log(`成功：${results.success.length} 筆`);
if (results.failed.length > 0) {
  console.log(`失敗：${results.failed.length} 筆`);
  results.failed.forEach(f => console.log(`  ✗ ${f.url}\n    ${f.reason}`));
}

// 將摘要存成 JSON
const summaryPath = join(outputDir, '_summary.json');
writeFileSync(summaryPath, JSON.stringify(results, null, 2), 'utf-8');
console.log(`\n摘要已存至：${summaryPath}`);
