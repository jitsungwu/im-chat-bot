import { KnowledgeItem } from '../data/defaultKnowledgeBase';

export interface SearchMatch {
  item: KnowledgeItem;
  score: number;
}

export interface SearchResult {
  matched: boolean;
  topMatch: KnowledgeItem | null;
  confidence: number;
  relatedItems: KnowledgeItem[];
}

// 輔大資管領域常見口語與同義詞對照表
const SYNONYM_GROUPS: string[][] = [
  ['程式', '寫程式', 'coding', 'code', '程式碼', '開發', '軟體', 'java', 'python', 'c++'],
  ['沒基礎', '零基礎', '不會寫程式', '沒寫過', '新手', '文組', '社會組', '一類組', '自然組', '選組'],
  ['數學', '微積分', '統計', '數a', '數b', '數乙', '計算', '邏輯'],
  ['資工', '資訊工程', '資科', '企管', '企業管理', '差別', '差異', '比較', '不同'],
  ['招生', '入學', '學測', '分科', '繁星', '申請', '簡章', '級分', '分數', '名額', '考'],
  ['備審', '學習歷程', '面試', '自傳', '讀書計畫', '審查', '懶人包', '自我介紹'],
  ['課程', '課表', '必修', '選修', '學什麼', '教什麼', '學程', '微學程'],
  ['畢業學分', '128學分', '學分', '通識', '全人', '修業規則'],
  ['機測', '程式檢定', '上機考', 'apcs', 'pc2', '抵免'],
  ['英文門檻', '英語門檻', '多益', 'toeic', 'ielts', '雅思', '托福', '英檢', '全英語', 'emi'],
  ['擋修', '先修', '重修', '延畢', '系統分析'],
  ['師資', '專任教師', '教授', '老師', '系主任', '研究領域', '專長', '師資陣容'],
  ['ai', '人工智慧', '機器學習', '大數據', '數據', '資料分析', '生成式ai', '雲端'],
  ['專題', '畢業專題', '實作', '作品', '師徒制'],
  ['競賽', '比賽', '獲獎', '得獎', 'innoserve', '資服競賽', '黑客松'],
  ['證照', 'aws', '雲端證照', '考證照', '證照登錄'],
  ['實習', '產業實習', '大四實習', '企業實習', '廠商', '公司', '預聘', '轉正', '萬里雲', 'cloudmile'],
  ['出路', '就業', '工作', '職涯', '職業', '職位', '薪水', '薪資', '工程師', 'pm', '顧問', '發展'],
  ['研究所', '碩士', '升學', '推甄', '深造', '五年一貫', '預研生', '碩專班', '在職專班'],
  ['筆電', '筆記型電腦', '電腦', 'mac', 'macbook', 'windows', '規格'],
  ['社團', '系學會', '活動', '系隊', '生活', '交通', '捷運', '輔大站'],
  ['交換', '出國', '交換學生', '留學', '姊妹校', '雙聯', '國際', '3+2', '4+1'],
  ['獎學金', '助學金', '補助', '清寒', '工讀', '學費', '學海築夢', '論文補助'],
  ['聯絡', '電話', '信箱', 'email', 'mail', '地址', '系辦', '辦公室', '時間', '傳真', '在哪', 'lm306'],
  ['設備', '硬體', '實驗室', '機房', 'gpu', '利瑪竇', 'vr', '樹莓派'],
  ['特色', '優勢', '優點', '評價', '好嗎', '首創', 'aacsb', '認證', '教育目標', '核心能力'],
  ['雙主修', '輔系', '跨領域', '跨院', '自主學習'],
  ['轉系', '轉學', '轉學考', '寒轉', '暑轉'],
];

// 常見中文停用詞（避免無意義虛詞拉高誤判分數）
const STOP_WORDS = [
  '請問', '想問', '想要', '了解', '一下', '關於', '輔大', '輔仁大學', '資管', '資管系', '資訊管理',
  '什麼', '怎麼', '如何', '為什麼', '哪些', '哪裡', '是否', '可以', '會不會', '有沒有', '是不是',
  '的話', '我們', '你們', '他們', '這個', '那個', '這些', '那些', '嗎', '呢', '吧', '啊', '喔', '哦',
  '的', '了', '在', '是', '有', '和', '與', '及', '或', '也', '都', '很', '非常', '嗎', '？', '?',
];

// 簡易常見簡體轉正體字表，提升輸入容錯率
const SIMPLIFIED_TO_TRADITIONAL: Record<string, string> = {
  '资': '資', '讯': '訊', '学': '學', '课': '課', '实': '實', '习': '習',
  '专': '專', '题': '題', '毕': '畢', '业': '業', '计': '計', '算': '算',
  '机': '機', '数': '數', '据': '據', '网': '網', '络': '絡', '云': '雲',
  '联': '聯', '电': '電', '话': '話', '邮': '郵', '历': '歷', '试': '試',
  '奖': '獎', '国': '國', '际': '際', '换': '換', '双': '雙', '辅': '輔',
  '设': '設', '备': '備', '认': '認', '证': '證', '术': '術', '开': '開',
  '发': '發', '软': '軟',
};

export function normalizeText(raw: string): string {
  let text = raw
    .trim()
    .toLowerCase()
    // 全形英數轉半形
    .replace(/[\uff01-\uff5e]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    // 常見簡體字轉換
    .replace(/./g, (ch) => SIMPLIFIED_TO_TRADITIONAL[ch] || ch);

  // 移除標點符號，保留中文字、英文字母、數字與空白
  text = text.replace(/[^\u4e00-\u9fff0-9a-z\s]/g, ' ').replace(/\s+/g, ' ').trim();
  return text;
}

function stripStopWords(normalized: string): string {
  let result = normalized;
  for (const sw of STOP_WORDS) {
    result = result.split(sw).join(' ');
  }
  return result.replace(/\s+/g, ' ').trim();
}

function extractTokens(text: string): { words: string[]; bigrams: string[] } {
  const cleaned = stripStopWords(text);
  const words = new Set<string>();
  const bigrams = new Set<string>();

  // 英文/數字詞彙
  const alphaNumMatches = cleaned.match(/[a-z0-9]+/g) || [];
  for (const token of alphaNumMatches) {
    if (token.length >= 2) words.add(token);
  }

  // 中文連續片段與雙字元切詞 (Bi-gram)
  const zhSegments = cleaned.match(/[\u4e00-\u9fff]+/g) || [];
  for (const seg of zhSegments) {
    if (seg.length >= 2) {
      words.add(seg);
      for (let i = 0; i < seg.length - 1; i++) {
        bigrams.add(seg.slice(i, i + 2));
      }
    } else if (seg.length === 1) {
      words.add(seg);
    }
  }

  return {
    words: Array.from(words),
    bigrams: Array.from(bigrams),
  };
}

function expandSynonyms(rawNormalized: string, words: string[]): string[] {
  const expanded = new Set<string>();
  const probeList = [rawNormalized, ...words];

  for (const group of SYNONYM_GROUPS) {
    const matchedInGroup = group.some((term) =>
      probeList.some((p) => p.includes(term) || term.includes(p) && p.length >= 2)
    );
    if (matchedInGroup) {
      for (const term of group) {
        expanded.add(term);
      }
    }
  }

  return Array.from(expanded);
}

function scoreItem(
  rawQuery: string,
  normQuery: string,
  cleanedQuery: string,
  words: string[],
  bigrams: string[],
  synonyms: string[],
  item: KnowledgeItem
): number {
  const normQuestion = normalizeText(item.question);
  const normCategory = normalizeText(item.category);
  const normAnswer = normalizeText(item.answer);
  const normKeywords = item.keywords.map((k) => normalizeText(k)).filter(Boolean);

  // 1. 完全相符（例如點擊推薦問題或目錄項目）
  if (rawQuery.trim() === item.question.trim() || (normQuery.length >= 4 && normQuery === normQuestion)) {
    return 100;
  }

  let score = 0;

  // 2. 清理後查詢直接包含在標題或關鍵字內
  if (cleanedQuery.length >= 2) {
    if (normQuestion.includes(cleanedQuery)) score += 32;
    if (normCategory.includes(cleanedQuery)) score += 16;
  }

  // 3. 關鍵字精準與子字串比對（最高權重來源）
  let keywordHits = 0;
  for (const kw of normKeywords) {
    if (!kw) continue;
    if (normQuery.includes(kw)) {
      score += kw.length >= 3 ? 26 : 20;
      keywordHits++;
    } else if (cleanedQuery.length >= 2 && kw.includes(cleanedQuery)) {
      score += 18;
      keywordHits++;
    }
  }

  // 4. 分詞比對標題與內文
  for (const w of words) {
    if (w.length < 2) continue;
    if (normQuestion.includes(w)) score += 12;
    if (normCategory.includes(w)) score += 6;
    if (normAnswer.includes(w)) score += 4;
  }

  // 5. 中文雙字詞（Bi-gram）覆蓋率比對
  let bigramQuestionHits = 0;
  let bigramAnswerHits = 0;
  for (const bg of bigrams) {
    if (normQuestion.includes(bg)) bigramQuestionHits++;
    else if (normKeywords.some((kw) => kw.includes(bg))) bigramQuestionHits += 0.8;
    else if (normAnswer.includes(bg)) bigramAnswerHits++;
  }

  if (bigrams.length > 0) {
    score += (bigramQuestionHits / bigrams.length) * 24;
    score += Math.min(bigramAnswerHits, 6) * 2.2;
  }

  // 6. 領域同義詞擴展加分
  let synonymHits = 0;
  for (const syn of synonyms) {
    if (normKeywords.some((kw) => kw === syn || kw.includes(syn))) {
      synonymHits += 1.4;
    } else if (normQuestion.includes(syn)) {
      synonymHits += 1;
    }
  }
  score += Math.min(synonymHits * 5.5, 22);

  // 若無任何實質關鍵字、詞彙或同義詞命中，抑制低雜訊分數
  if (keywordHits === 0 && bigramQuestionHits === 0 && synonymHits === 0 && score < 12) {
    score *= 0.5;
  }

  return Math.round(score * 10) / 10;
}

const MATCH_THRESHOLD = 16;

export function searchKnowledgeBase(
  query: string,
  items: KnowledgeItem[],
  maxRelated: number = 3
): SearchResult {
  const normQuery = normalizeText(query);
  if (!normQuery || items.length === 0) {
    return {
      matched: false,
      topMatch: null,
      confidence: 0,
      relatedItems: items.slice(0, maxRelated),
    };
  }

  const cleanedQuery = stripStopWords(normQuery);
  const { words, bigrams } = extractTokens(normQuery);
  const synonyms = expandSynonyms(normQuery, words);

  const ranked: SearchMatch[] = items
    .map((item) => ({
      item,
      score: scoreItem(query, normQuery, cleanedQuery, words, bigrams, synonyms, item),
    }))
    .sort((a, b) => b.score - a.score);

  const best = ranked[0];

  if (best && best.score >= MATCH_THRESHOLD) {
    // 優先取同分類或高相關度的延伸問題作為推薦
    const relatedCandidates = ranked
      .slice(1)
      .filter((r) => r.score >= 6 || r.item.category === best.item.category)
      .sort((a, b) => {
        const aBoost = a.item.category === best.item.category ? 6 : 0;
        const bBoost = b.item.category === best.item.category ? 6 : 0;
        return b.score + bBoost - (a.score + aBoost);
      })
      .slice(0, maxRelated)
      .map((r) => r.item);

    return {
      matched: true,
      topMatch: best.item,
      confidence: Math.min(100, Math.round(best.score)),
      relatedItems: relatedCandidates,
    };
  }

  // 未命中：挑出最相近的 3–4 個候選問題；若完全無關則推薦熱門核心問題
  const nearMatches = ranked
    .filter((r) => r.score >= 4)
    .slice(0, 4)
    .map((r) => r.item);

  const fallbackSuggestions =
    nearMatches.length >= 2
      ? nearMatches
      : items.slice(0, 4);

  return {
    matched: false,
    topMatch: null,
    confidence: best ? Math.round(best.score) : 0,
    relatedItems: fallbackSuggestions,
  };
}

export function getAutocompleteSuggestions(
  query: string,
  items: KnowledgeItem[],
  limit: number = 4
): KnowledgeItem[] {
  const normQuery = normalizeText(query);
  if (normQuery.length < 1 || items.length === 0) return [];

  const cleanedQuery = stripStopWords(normQuery) || normQuery;
  const { words, bigrams } = extractTokens(normQuery);
  const synonyms = expandSynonyms(normQuery, words);

  return items
    .map((item) => ({
      item,
      score: scoreItem(query, normQuery, cleanedQuery, words, bigrams, synonyms, item),
    }))
    .filter((m) => m.score >= 8)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((m) => m.item);
}
