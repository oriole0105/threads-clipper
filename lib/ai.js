/**
 * lib/ai.js
 * AI 整理：支援 Claude API（付費）或本地 Ollama（免費）
 * 由 .env 的 AI_PROVIDER 切換
 */

const SYSTEM_PROMPT = `你是一個專業的知識整理助理。
你的任務是將使用者提供的網頁或社群媒體內容整理成結構化的 Obsidian markdown 筆記。

請嚴格按照以下格式輸出，不要輸出任何額外的說明文字：

---
title: {標題}
source: {原始URL}
date: {YYYY-MM-DD}
tags: [{自動判斷的tags，用逗號分隔，不加引號}]
---

## 摘要
{2-3句話的重點摘要}

## 重點
- 重點1
- 重點2
- 重點3
（視內容多寡列出3-7個重點）

## 原文節錄
{最重要的原文段落，保留原文語言}

規則：
- title 不要加引號
- tags 格式範例：[學習, AI, 效率, 程式設計]
- 若內容是中文就用繁體中文整理，英文就用英文整理
- 摘要和重點用繁體中文
- 原文節錄保留原始語言`;

function buildUserMessage(scraped, note) {
  const today = new Date().toISOString().slice(0, 10);
  const authorLine = scraped.author ? `\n作者：${scraped.author}` : '';
  const dateLine = scraped.published ? `\n發布日期：${scraped.published}` : '';
  const noteLine = note ? `\n\n使用者補充說明：${note}` : '';
  return (
    `請整理以下內容：\n\n` +
    `URL：${scraped.url}\n` +
    `日期：${today}${authorLine}${dateLine}${noteLine}\n\n` +
    `---\n${scraped.content.slice(0, 8000)}\n---`
  );
}

function extractTitle(markdown, fallback) {
  for (const line of markdown.split('\n')) {
    if (line.startsWith('title:')) return line.replace('title:', '').trim();
  }
  return fallback;
}

async function processWithClaude(scraped, note) {
  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const model = process.env.AI_MODEL || 'claude-sonnet-4-6';

  const message = await client.messages.create({
    model,
    max_tokens: 2000,
    system: SYSTEM_PROMPT,
    messages: [{ role: 'user', content: buildUserMessage(scraped, note) }],
  });

  const markdown = message.content[0].text.trim();
  return { markdown, title: extractTitle(markdown, scraped.title || 'untitled'), provider: 'claude', model };
}

async function processWithOllama(scraped, note) {
  const baseUrl = process.env.OLLAMA_BASE_URL || 'http://localhost:11434';
  const model = process.env.AI_MODEL || 'qwen2.5';

  const response = await fetch(`${baseUrl}/v1/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      max_tokens: 2000,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: buildUserMessage(scraped, note) },
      ],
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Ollama API 錯誤 ${response.status}：${text}`);
  }

  const data = await response.json();
  const markdown = data.choices[0].message.content.trim();
  return { markdown, title: extractTitle(markdown, scraped.title || 'untitled'), provider: 'ollama', model };
}

/** 主要 AI 整理入口 */
export async function process(scraped, note = '') {
  const provider = (process.env.AI_PROVIDER || 'claude').toLowerCase();
  return provider === 'ollama'
    ? processWithOllama(scraped, note)
    : processWithClaude(scraped, note);
}

export function currentProviderInfo() {
  const provider = (process.env.AI_PROVIDER || 'claude').toLowerCase();
  const defaultModel = provider === 'ollama' ? 'qwen2.5' : 'claude-sonnet-4-6';
  return { provider, model: process.env.AI_MODEL || defaultModel };
}
