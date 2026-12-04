import { DEFAULT_KNOWLEDGE_BASE, KnowledgeItem } from '../data/defaultKnowledgeBase';

export type KnowledgeSourceType = 'builtin' | 'static-file' | 'file' | 'url';

export interface KnowledgeStoreState {
  items: KnowledgeItem[];
  sourceType: KnowledgeSourceType;
  sourceLabel: string;
  sourceUrl?: string;
  updatedAt: string;
}

const STORAGE_KEY = 'fju_im_knowledge_store_v1';

/**
 * 驗證並將未知資料轉換為標準 KnowledgeItem 陣列
 */
export function validateAndNormalizeItems(raw: unknown): KnowledgeItem[] {
  if (!Array.isArray(raw)) {
    throw new Error('資料格式錯誤：最外層必須為問答陣列（JSON Array）或標準 CSV 表格。');
  }

  const normalized: KnowledgeItem[] = [];
  const seenIds = new Set<string>();

  raw.forEach((entry, index) => {
    if (!entry || typeof entry !== 'object') return;
    const obj = entry as Record<string, unknown>;

    const question = String(obj.question ?? obj['問題'] ?? obj['題目'] ?? '').trim();
    const answer = String(obj.answer ?? obj['解答'] ?? obj['回答'] ?? obj['答案'] ?? '').trim();

    if (!question || !answer) return;

    const category = String(obj.category ?? obj['分類'] ?? obj['類別'] ?? '其他常見問題').trim() || '其他常見問題';
    const rawKeywords = obj.keywords ?? obj['關鍵字'] ?? obj['標籤'] ?? '';

    let keywords: string[] = [];
    if (Array.isArray(rawKeywords)) {
      keywords = rawKeywords.map((k) => String(k).trim()).filter(Boolean);
    } else if (typeof rawKeywords === 'string') {
      keywords = rawKeywords
        .split(/[,，、;|｜]/)
        .map((k) => k.trim())
        .filter(Boolean);
    }

    let id = String(obj.id ?? obj['編號'] ?? `qa-${index + 1}`).trim() || `qa-${index + 1}`;
    while (seenIds.has(id)) {
      id = `${id}-${index + 1}`;
    }
    seenIds.add(id);

    const sourceLabel = String(obj.sourceLabel ?? obj['來源名稱'] ?? obj['來源'] ?? '').trim() || undefined;
    const rawUrl = String(obj.sourceUrl ?? obj['來源網址'] ?? obj['參考連結'] ?? '').trim();
    const sourceUrl = rawUrl && isSafeHttpUrl(rawUrl) ? rawUrl : undefined;

    normalized.push({
      id,
      category,
      question,
      answer,
      keywords,
      sourceLabel,
      sourceUrl,
    });
  });

  if (normalized.length === 0) {
    throw new Error('找不到任何有效的問答項目。請確認每筆資料皆包含「question（問題）」與「answer（解答）」欄位。');
  }

  return normalized;
}

export function isSafeHttpUrl(urlStr: string): boolean {
  try {
    const parsed = new URL(urlStr);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * 解析標準 RFC-4180 CSV（支援雙引號跳脫與多行儲存格，相容 Excel 與 Google 試算表匯出）
 */
export function parseCsvText(csvText: string): Record<string, string>[] {
  const cleanText = csvText.replace(/^\uFEFF/, ''); // 去除 UTF-8 BOM
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;

  for (let i = 0; i < cleanText.length; i++) {
    const char = cleanText[i];
    const nextChar = cleanText[i + 1];

    if (inQuotes) {
      if (char === '"' && nextChar === '"') {
        currentCell += '"';
        i++;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        currentCell += char;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
      } else if (char === ',') {
        currentRow.push(currentCell);
        currentCell = '';
      } else if (char === '\r' && nextChar === '\n') {
        currentRow.push(currentCell);
        rows.push(currentRow);
        currentRow = [];
        currentCell = '';
        i++;
      } else if (char === '\n' || char === '\r') {
        currentRow.push(currentCell);
        rows.push(currentRow);
        currentRow = [];
        currentCell = '';
      } else {
        currentCell += char;
      }
    }
  }

  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell);
    rows.push(currentRow);
  }

  const nonEmptyRows = rows.filter((r) => r.some((cell) => cell.trim() !== ''));
  if (nonEmptyRows.length < 2) {
    throw new Error('CSV 檔案至少需要包含標題列與一筆問答資料。');
  }

  const headers = nonEmptyRows[0].map((h) => h.trim());
  const records: Record<string, string>[] = [];

  for (let i = 1; i < nonEmptyRows.length; i++) {
    const row = nonEmptyRows[i];
    const record: Record<string, string> = {};
    headers.forEach((header, idx) => {
      if (header) {
        record[header] = (row[idx] ?? '').trim();
      }
    });
    records.push(record);
  }

  return records;
}

/**
 * 自動判斷 JSON 或 CSV 文本並解析為 KnowledgeItem[]
 */
export function parseKnowledgeText(text: string, fileNameHint?: string): KnowledgeItem[] {
  const trimmed = text.replace(/^\uFEFF/, '').trim();
  if (!trimmed) {
    throw new Error('內容為空白，無法匯入知識庫。');
  }

  const looksLikeJson =
    trimmed.startsWith('[') ||
    trimmed.startsWith('{') ||
    fileNameHint?.toLowerCase().endsWith('.json');

  if (looksLikeJson) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      throw new Error('JSON 語法解析失敗，請檢查檔案括號、引號或逗號格式。');
    }

    // 若外層包在 { items: [...] } 物件內也相容讀取
    if (parsed && !Array.isArray(parsed) && typeof parsed === 'object' && Array.isArray((parsed as Record<string, unknown>).items)) {
      return validateAndNormalizeItems((parsed as Record<string, unknown>).items);
    }
    return validateAndNormalizeItems(parsed);
  }

  // 視為 CSV 解析
  const records = parseCsvText(trimmed);
  return validateAndNormalizeItems(records);
}

/**
 * 將外部 Google 試算表分享網址自動協助提醒或轉為 CSV 匯出格式
 */
function normalizeExternalUrl(rawUrl: string): string {
  const url = rawUrl.trim();
  if (!isSafeHttpUrl(url)) {
    throw new Error('請輸入以 https:// 或 http:// 開頭的有效網址。');
  }

  // 若使用者貼上一般 Google Sheets 檢視連結 (/edit)，嘗試轉成公開 CSV 匯出網址
  const sheetMatch = url.match(/^https:\/\/docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9-_]+)\/edit/);
  if (sheetMatch) {
    const sheetId = sheetMatch[1];
    const gidMatch = url.match(/gid=(\d+)/);
    const gid = gidMatch ? gidMatch[1] : '0';
    return `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv&gid=${gid}`;
  }

  return url;
}

export async function fetchKnowledgeFromUrl(rawUrl: string): Promise<{ items: KnowledgeItem[]; resolvedUrl: string }> {
  const resolvedUrl = normalizeExternalUrl(rawUrl);

  let response: Response;
  try {
    response = await fetch(resolvedUrl, { cache: 'no-store' });
  } catch {
    throw new Error(
      '無法連線至該外部連結，可能是網站未開放跨網域存取（CORS）或網路中斷。若使用 Google 試算表，請透過「檔案 → 共用 → 發佈到網路 → 選擇 CSV 格式」取得公開連結。'
    );
  }

  if (!response.ok) {
    throw new Error(`外部連結回傳錯誤狀態（HTTP ${response.status}），請確認連結權限已設為公開可檢視。`);
  }

  const text = await response.text();
  if (text.trim().toLowerCase().startsWith('<!doctype html') || text.trim().toLowerCase().startsWith('<html')) {
    throw new Error(
      '此連結回傳的是網頁 HTML 而非 JSON 或 CSV 資料。若使用 Google 試算表，請選擇「發佈到網路 → 逗號分隔值 (.csv)」連結。'
    );
  }

  const items = parseKnowledgeText(text, resolvedUrl);
  return { items, resolvedUrl };
}

export function mergeKnowledgeItems(existing: KnowledgeItem[], incoming: KnowledgeItem[]): KnowledgeItem[] {
  const map = new Map<string, KnowledgeItem>();
  for (const item of existing) {
    map.set(item.question.trim(), item);
  }
  for (const item of incoming) {
    map.set(item.question.trim(), item);
  }
  return Array.from(map.values());
}

export function saveKnowledgeStore(state: KnowledgeStoreState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn('無法寫入 localStorage 知識庫快取：', err);
  }
}

export function loadSavedKnowledgeStore(): KnowledgeStoreState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as KnowledgeStoreState;
    if (!parsed || !Array.isArray(parsed.items) || parsed.items.length === 0) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearSavedKnowledgeStore(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

export async function loadInitialKnowledgeStore(): Promise<KnowledgeStoreState> {
  // 1. 若網址帶有 ?kb=<url> 參數，自動同步該外部連結
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const urlParam = params.get('kb');
    if (urlParam && isSafeHttpUrl(urlParam)) {
      try {
        const { items, resolvedUrl } = await fetchKnowledgeFromUrl(urlParam);
        const state: KnowledgeStoreState = {
          items,
          sourceType: 'url',
          sourceLabel: '網址參數同步知識庫',
          sourceUrl: resolvedUrl,
          updatedAt: new Date().toISOString(),
        };
        saveKnowledgeStore(state);
        return state;
      } catch (err) {
        console.warn('網址參數知識庫同步失敗，改用本機備援：', err);
      }
    }
  }

  // 2. 讀取使用者先前已匯入並儲存在瀏覽器的自訂知識庫
  const saved = loadSavedKnowledgeStore();
  if (saved) {
    return saved;
  }

  // 3. 嘗試載入專案靜態資料檔 public/knowledge-base.json（方便直接在 GitHub 修改）
  try {
    const res = await fetch('./knowledge-base.json', { cache: 'no-cache' });
    if (res.ok) {
      const json = await res.json();
      const items = validateAndNormalizeItems(json);
      return {
        items,
        sourceType: 'static-file',
        sourceLabel: '輔大資管官方內建知識庫',
        updatedAt: new Date().toISOString(),
      };
    }
  } catch {
    // 若靜態檔案讀取失敗，退回內建打包資料
  }

  // 4. 內建打包資料保底，確保任何環境 100% 可用
  return {
    items: DEFAULT_KNOWLEDGE_BASE,
    sourceType: 'builtin',
    sourceLabel: '輔大資管官方內建知識庫',
    updatedAt: new Date().toISOString(),
  };
}

export function exportKnowledgeAsJson(items: KnowledgeItem[]): string {
  return JSON.stringify(items, null, 2);
}

function escapeCsvField(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function exportKnowledgeAsCsv(items: KnowledgeItem[]): string {
  const headers = ['id', 'category', 'question', 'answer', 'keywords', 'sourceLabel', 'sourceUrl'];
  const lines = [headers.join(',')];

  for (const item of items) {
    const row = [
      item.id,
      item.category,
      item.question,
      item.answer,
      item.keywords.join('、'),
      item.sourceLabel || '',
      item.sourceUrl || '',
    ].map((cell) => escapeCsvField(cell));
    lines.push(row.join(','));
  }

  // 加上 UTF-8 BOM，讓 Windows Excel 直接雙擊開啟不會出現中文亂碼
  return '\uFEFF' + lines.join('\r\n');
}

export function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
