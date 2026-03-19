#!/usr/bin/env node
/**
 * clip-fetch.js - 只擷取頁面內容
 *
 * 用法：
 *   node threads-clipper/clip-fetch.js <url>                        # 輸出 JSON 到 stdout
 *   node threads-clipper/clip-fetch.js <url> --markdown             # 輸出 Markdown 到 stdout
 *   node threads-clipper/clip-fetch.js <url> --output result.json   # 存成 JSON 檔
 *   node threads-clipper/clip-fetch.js <url> --markdown --output result.md  # 存成 Markdown 檔
 *
 * 輸出（預設）：JSON { content, title, author, published, description, url }
 * 輸出（--markdown）：Markdown 純文字，附簡短 metadata 標頭
 * 選項（--output <檔名>）：寫入指定檔案，不輸出到 stdout
 */

import { config } from 'dotenv';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { writeFileSync } from 'fs';

const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: join(__dirname, '.env') });

import { scrape, SessionExpiredError } from './lib/scraper.js';

const args = process.argv.slice(2);
const markdownFlag = args.includes('--markdown');
const outputIdx = args.indexOf('--output');
const outputFile = outputIdx !== -1 && args[outputIdx + 1] ? args[outputIdx + 1] : null;
const url = args.find(a => !a.startsWith('--') && a !== args[outputIdx + 1]);

if (!url) {
  console.error('用法：node threads-clipper/clip-fetch.js <url> [--markdown] [--output <檔名>]');
  process.exit(1);
}

try {
  const result = await scrape(url);

  let output;
  if (markdownFlag) {
    const lines = [];
    if (result.title)     lines.push(`# ${result.title}`);
    if (result.author)    lines.push(`作者：${result.author}`);
    if (result.published) lines.push(`發布：${result.published}`);
    lines.push(`來源：${result.url}`);
    lines.push('');
    lines.push(result.content);
    output = lines.join('\n');
  } else {
    output = JSON.stringify(result, null, 2);
  }

  if (outputFile) {
    writeFileSync(outputFile, output, 'utf-8');
    console.error(`已儲存至：${outputFile}`);
  } else {
    console.log(output);
  }
} catch (err) {
  if (err instanceof SessionExpiredError) {
    console.error(JSON.stringify({ error: 'session_expired', message: err.message }));
    process.exit(2);
  }
  console.error(JSON.stringify({ error: 'scrape_failed', message: err.message }));
  process.exit(1);
}
