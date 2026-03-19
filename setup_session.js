#!/usr/bin/env node
/**
 * setup_session.js - 建立 Threads 登入 Session（取代 setup_session.py）
 *
 * 第一次使用 Threads URL 前執行：
 *   node threads-clipper/setup_session.js
 *
 * 瀏覽器會開啟，手動登入 Threads（含 2FA），完成後按 Enter。
 * cookies 存至 session/cookies.json。
 */

import { mkdirSync, writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import * as readline from 'readline/promises';
import { chromium } from 'playwright';

const __dirname = dirname(fileURLToPath(import.meta.url));
const SESSION_DIR = join(__dirname, 'session');
const COOKIES_PATH = join(SESSION_DIR, 'cookies.json');

console.log('=== Threads Session 設定 ===\n');
console.log('瀏覽器即將開啟，請手動登入 Threads（含 2FA）。');
console.log('登入完成後，回到此終端機按 Enter。\n');

const browser = await chromium.launch({ headless: false });
const context = await browser.newContext({
  userAgent:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ' +
    'AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
  viewport: { width: 1280, height: 900 },
});

const page = await context.newPage();
await page.goto('https://www.threads.net');

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
await rl.question('完成登入後，請按 Enter 繼續...');
rl.close();

const cookies = await context.cookies();
mkdirSync(SESSION_DIR, { recursive: true });
writeFileSync(COOKIES_PATH, JSON.stringify(cookies, null, 2), 'utf-8');

await browser.close();
console.log(`\n✓ Session 已儲存至：${COOKIES_PATH}`);
console.log('現在可以使用 node threads-clipper/clip.js <threads-url> 了。');
