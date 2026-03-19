/**
 * lib/obsidian.js
 * 存入 Obsidian vault + 用 obsidian:// URI scheme 開啟筆記
 */

import { writeFileSync, mkdirSync } from 'fs';
import { join, basename } from 'path';
import { execSync } from 'child_process';

/** 從 markdown 檔名安全的標題 */
export function makeFilename(title) {
  const today = new Date().toISOString().slice(0, 10);
  const safe = title
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, '_')
    .trim()
    .slice(0, 60);
  return `${today}_${safe}.md`;
}

/**
 * 將 markdown 寫入 vault/Clippings/
 * @returns {string} 完整檔案路徑
 */
export function save(vaultPath, markdown, filename) {
  const clippingsDir = join(vaultPath, 'Clippings');
  mkdirSync(clippingsDir, { recursive: true });
  const filepath = join(clippingsDir, filename);
  writeFileSync(filepath, markdown, 'utf-8');
  return filepath;
}

/**
 * 用 obsidian:// URI scheme 開啟筆記
 * 需要 Obsidian app 已安裝，不需要任何額外 CLI 工具
 * 若 Obsidian 未安裝或開啟失敗，靜默略過
 */
export function openInObsidian(vaultPath, filepath) {
  try {
    const vaultName = basename(vaultPath);
    // 取得相對於 vault 的路徑（去掉 vault 根目錄前綴）
    const relativePath = filepath
      .replace(vaultPath, '')
      .replace(/^[\\/]/, '')        // 去掉開頭斜線
      .replace(/\\/g, '/');         // Windows 反斜線 → 正斜線

    const uri = `obsidian://open?vault=${encodeURIComponent(vaultName)}&file=${encodeURIComponent(relativePath)}`;

    const platform = process.platform;
    if (platform === 'darwin') {
      execSync(`open "${uri}"`, { stdio: 'ignore' });
    } else if (platform === 'win32') {
      execSync(`start "" "${uri}"`, { stdio: 'ignore', shell: true });
    } else {
      execSync(`xdg-open "${uri}"`, { stdio: 'ignore' });
    }
  } catch {
    // 開啟失敗不影響主流程，靜默略過
  }
}
