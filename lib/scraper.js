/**
 * lib/scraper.js
 * 網頁擷取：Defuddle + JSDOM（一般網頁）、Playwright（Threads）
 */

import { readFileSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { JSDOM } from 'jsdom';
import { Defuddle } from 'defuddle/node';

const __dirname = dirname(fileURLToPath(import.meta.url));
const COOKIES_PATH = join(__dirname, '..', 'session', 'cookies.json');

const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ' +
  'AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';

export class SessionExpiredError extends Error {}

function isThreadsUrl(url) {
  return url.includes('threads.com') || url.includes('threads.net');
}

/** 用 defuddle/node 萃取，回傳標準化結果（content 為 Markdown） */
async function extract(window, url) {
  // Defuddle 內部會 console.log 診斷訊息，將其導向 stderr 避免污染 stdout 的 JSON 輸出
  const origLog = console.log;
  console.log = (...args) => console.error(...args);
  const result = await Defuddle(window, url, { markdown: true });
  console.log = origLog;
  return {
    content: result.content ?? '',
    title: result.title ?? '',
    author: result.author ?? '',
    published: result.published ?? '',
    description: result.description ?? '',
    url,
  };
}

/** 一般網頁：JSDOM 直接 fetch → Defuddle */
async function scrapeGeneric(url) {
  const dom = await JSDOM.fromURL(url, {
    userAgent: USER_AGENT,
    pretendToBeVisual: true,
    resources: 'usable',
  });
  return extract(dom.window, url);
}

/** Threads：Playwright（帶 session cookies）→ Defuddle */
async function scrapeThreads(url) {
  const { chromium } = await import('playwright');

  const browser = await chromium.launch({ headless: true });
  const contextOptions = {
    userAgent: USER_AGENT,
    viewport: { width: 1280, height: 900 },
  };

  const context = existsSync(COOKIES_PATH)
    ? await (async () => {
        const ctx = await browser.newContext(contextOptions);
        const cookies = JSON.parse(readFileSync(COOKIES_PATH, 'utf-8'));
        await ctx.addCookies(cookies);
        return ctx;
      })()
    : await browser.newContext(contextOptions);

  const page = await context.newPage();

  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForSelector('article, [data-pressable-container]', { timeout: 10000 }).catch(() => {});

    const bodyText = await page.evaluate(() => document.body.innerText);
    const loginSignals = ['log in to threads', 'log in with instagram', 'sign up for threads'];
    if (loginSignals.some(s => bodyText.toLowerCase().includes(s))) {
      throw new SessionExpiredError(
        'Threads session 已失效，請執行：npm run setup'
      );
    }

    const html = await page.content();
    const dom = new JSDOM(html, { url });
    return extract(dom.window, url);
  } finally {
    await browser.close();
  }
}

/** 主要擷取入口 */
export async function scrape(url) {
  return isThreadsUrl(url) ? scrapeThreads(url) : scrapeGeneric(url);
}
