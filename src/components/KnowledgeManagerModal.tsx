import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Link2,
  Upload,
  Download,
  RotateCcw,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Database,
  FileSpreadsheet,
  FileJson,
} from 'lucide-react';
import { cn } from '../lib/utils';
import { KnowledgeItem } from '../data/defaultKnowledgeBase';
import {
  KnowledgeStoreState,
  fetchKnowledgeFromUrl,
  parseKnowledgeText,
  mergeKnowledgeItems,
  exportKnowledgeAsJson,
  exportKnowledgeAsCsv,
  triggerFileDownload,
} from '../services/knowledgeStore';

interface KnowledgeManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  store: KnowledgeStoreState;
  onUpdateStore: (nextStore: KnowledgeStoreState) => void;
  onResetStore: () => Promise<void>;
}

type ManagerTab = 'url' | 'file' | 'template';
type ImportMode = 'replace' | 'merge';

export default function KnowledgeManagerModal({
  isOpen,
  onClose,
  store,
  onUpdateStore,
  onResetStore,
}: KnowledgeManagerModalProps) {
  const [activeTab, setActiveTab] = useState<ManagerTab>('url');
  const [importMode, setImportMode] = useState<ImportMode>('replace');
  const [externalUrl, setExternalUrl] = useState(store.sourceUrl || '');
  const [isSyncing, setIsSyncing] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const applyImportedItems = (
    incoming: KnowledgeItem[],
    sourceType: 'file' | 'url',
    sourceLabel: string,
    sourceUrl?: string
  ) => {
    const nextItems =
      importMode === 'merge' ? mergeKnowledgeItems(store.items, incoming) : incoming;

    onUpdateStore({
      items: nextItems,
      sourceType,
      sourceLabel,
      sourceUrl,
      updatedAt: new Date().toISOString(),
    });

    const modeDesc =
      importMode === 'merge'
        ? `已合併匯入 ${incoming.length} 題，目前知識庫共 ${nextItems.length} 題。`
        : `已成功載入 ${nextItems.length} 題問答資料，並自動儲存於瀏覽器。`;

    setFeedback({ type: 'success', message: modeDesc });
  };

  const handleSyncUrl = async (targetUrl?: string) => {
    const urlToUse = (targetUrl ?? externalUrl).trim();
    if (!urlToUse) {
      setFeedback({ type: 'error', message: '請先輸入外部 JSON 或 CSV 公開連結網址。' });
      return;
    }

    setIsSyncing(true);
    setFeedback(null);
    try {
      const { items, resolvedUrl } = await fetchKnowledgeFromUrl(urlToUse);
      setExternalUrl(resolvedUrl);
      applyImportedItems(items, 'url', '外部連結同步知識庫', resolvedUrl);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '同步失敗，請確認連結是否正確且可公開存取。';
      setFeedback({ type: 'error', message: msg });
    } finally {
      setIsSyncing(false);
    }
  };

  const handleFileSelected = async (file: File | null) => {
    if (!file) return;
    setFeedback(null);

    try {
      const text = await file.text();
      const items = parseKnowledgeText(text, file.name);
      applyImportedItems(items, 'file', `本機檔案：${file.name}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '檔案解析失敗，請確認格式符合 JSON 或 CSV 範本。';
      setFeedback({ type: 'error', message: msg });
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleReset = async () => {
    setIsSyncing(true);
    setFeedback(null);
    try {
      await onResetStore();
      setExternalUrl('');
      setFeedback({ type: 'success', message: '已還原為輔大資管官方內建預設知識庫。' });
    } finally {
      setIsSyncing(false);
    }
  };

  const handleDownloadJson = () => {
    const content = exportKnowledgeAsJson(store.items);
    triggerFileDownload(content, 'fju-im-knowledge-base.json', 'application/json;charset=utf-8');
  };

  const handleDownloadCsv = () => {
    const content = exportKnowledgeAsCsv(store.items);
    triggerFileDownload(content, 'fju-im-knowledge-base.csv', 'text/csv;charset=utf-8');
  };

  const formattedTime = (() => {
    try {
      return new Date(store.updatedAt).toLocaleString('zh-TW', {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  })();

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.97, opacity: 0, y: 8 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.97, opacity: 0, y: 8 }}
            transition={{ duration: 0.18 }}
            className="bg-white rounded-2xl max-w-xl w-full shadow-xl border border-border-color overflow-hidden max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="bg-primary-blue text-white px-6 py-5 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <Database size={20} className="text-accent-gold shrink-0" />
                <div>
                  <h2 className="text-base font-semibold tracking-wide">知識庫管理與更新</h2>
                  <p className="text-xs text-white/75 mt-0.5">
                    免 API Key 純前端檢索 · 支援 JSON／CSV 檔案與外部連結同步
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="關閉視窗"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors focus-visible:outline-2 focus-visible:outline-white"
              >
                <X size={18} />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 space-y-5 overflow-y-auto">
              {/* Current Knowledge Base Status (Clean Unboxed Metadata) */}
              <div className="pb-4 border-b border-border-color flex flex-wrap items-center justify-between gap-2 text-xs text-text-muted">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-medium text-text-dark">{store.sourceLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">共 {store.items.length} 題問答</span>
                  {formattedTime && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">更新於 {formattedTime}</span>
                    </>
                  )}
                </div>
                {store.sourceType === 'url' && store.sourceUrl && (
                  <button
                    type="button"
                    disabled={isSyncing}
                    onClick={() => handleSyncUrl(store.sourceUrl)}
                    className="inline-flex items-center gap-1.5 text-primary-blue font-medium hover:underline disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <RefreshCw size={12} className={isSyncing ? 'animate-spin' : ''} />
                    重新同步
                  </button>
                )}
              </div>

              {/* Segmented Tabs */}
              <div className="grid grid-cols-3 gap-1 p-1 bg-bg-subtle rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('url');
                    setFeedback(null);
                  }}
                  className={cn(
                    'min-h-[40px] px-3 py-2 rounded-lg text-xs font-medium transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap',
                    activeTab === 'url'
                      ? 'bg-white text-primary-blue shadow-xs'
                      : 'text-text-muted hover:text-text-dark'
                  )}
                >
                  <Link2 size={14} />
                  外部連結同步
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('file');
                    setFeedback(null);
                  }}
                  className={cn(
                    'min-h-[40px] px-3 py-2 rounded-lg text-xs font-medium transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap',
                    activeTab === 'file'
                      ? 'bg-white text-primary-blue shadow-xs'
                      : 'text-text-muted hover:text-text-dark'
                  )}
                >
                  <Upload size={14} />
                  檔案匯入
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('template');
                    setFeedback(null);
                  }}
                  className={cn(
                    'min-h-[40px] px-3 py-2 rounded-lg text-xs font-medium transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap',
                    activeTab === 'template'
                      ? 'bg-white text-primary-blue shadow-xs'
                      : 'text-text-muted hover:text-text-dark'
                  )}
                >
                  <Download size={14} />
                  範本與還原
                </button>
              </div>

              {/* Import Mode Selector (shown for url & file tabs) */}
              {activeTab !== 'template' && (
                <div className="flex items-center justify-between text-xs">
                  <span className="text-text-muted font-medium">匯入方式</span>
                  <div className="inline-flex items-center gap-1 p-0.5 bg-bg-subtle rounded-lg">
                    <button
                      type="button"
                      onClick={() => setImportMode('replace')}
                      className={cn(
                        'px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap',
                        importMode === 'replace'
                          ? 'bg-white text-text-dark shadow-xs'
                          : 'text-text-muted hover:text-text-dark'
                      )}
                    >
                      取代現有資料
                    </button>
                    <button
                      type="button"
                      onClick={() => setImportMode('merge')}
                      className={cn(
                        'px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap',
                        importMode === 'merge'
                          ? 'bg-white text-text-dark shadow-xs'
                          : 'text-text-muted hover:text-text-dark'
                      )}
                    >
                      合併新增問答
                    </button>
                  </div>
                </div>
              )}

              {/* Tab 1: External URL */}
              {activeTab === 'url' && (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label htmlFor="kb-external-url" className="block text-xs font-medium text-text-dark">
                      公開 JSON 或 Google 試算表 CSV 連結
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="kb-external-url"
                        type="url"
                        value={externalUrl}
                        onChange={(e) => setExternalUrl(e.target.value)}
                        placeholder="https://docs.google.com/spreadsheets/.../pub?output=csv"
                        className="flex-1 min-h-[42px] px-3.5 py-2 bg-bg-canvas border border-border-color rounded-xl text-xs font-mono text-text-dark focus:outline-none focus:ring-2 focus:ring-primary-blue/20 focus:border-primary-blue"
                      />
                      <button
                        type="button"
                        disabled={isSyncing}
                        onClick={() => handleSyncUrl()}
                        className="min-h-[42px] px-4 py-2 bg-primary-blue hover:bg-primary-blue-hover text-white rounded-xl text-xs font-medium transition-colors disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        <RefreshCw size={14} className={isSyncing ? 'animate-spin' : ''} />
                        {isSyncing ? '同步中...' : '同步載入'}
                      </button>
                    </div>
                  </div>

                  <div className="rounded-xl bg-bg-canvas border border-border-color p-4 text-xs text-text-muted space-y-2 leading-relaxed">
                    <p className="font-semibold text-text-dark">如何使用 Google 試算表免寫程式維護問答？</p>
                    <ol className="list-decimal list-inside space-y-1">
                      <li>先至「範本與還原」下載 CSV 範本並匯入 Google 試算表編輯問答內容。</li>
                      <li>在試算表上方點選「檔案 → 共用 → 發佈到網路」，格式選擇「逗號分隔值 (.csv)」。</li>
                      <li>複製公開連結貼到上方並按「同步載入」即可即時更新（也可直接將網址參數加上 <code className="font-mono text-text-dark">?kb=公開連結</code> 分享給學生）。</li>
                    </ol>
                  </div>
                </div>
              )}

              {/* Tab 2: File Upload */}
              {activeTab === 'file' && (
                <div className="space-y-4">
                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const dropped = e.dataTransfer.files?.[0] || null;
                      handleFileSelected(dropped);
                    }}
                    className="rounded-xl border border-dashed border-slate-300 bg-bg-canvas p-6 text-center space-y-3"
                  >
                    <div className="mx-auto w-10 h-10 rounded-full bg-white border border-border-color flex items-center justify-center text-primary-blue">
                      <Upload size={18} />
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-text-dark">
                        拖曳檔案至此，或點擊選擇知識庫檔案
                      </p>
                      <p className="text-xs text-text-muted">
                        支援 .json 與 .csv（欄位需包含 question／問題 與 answer／解答）
                      </p>
                    </div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".json,.csv,application/json,text/csv"
                      onChange={(e) => handleFileSelected(e.target.files?.[0] || null)}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="min-h-[40px] px-4 py-2 bg-primary-blue hover:bg-primary-blue-hover text-white rounded-xl text-xs font-medium transition-colors"
                    >
                      選擇本機檔案
                    </button>
                  </div>

                  <p className="text-xs text-text-muted leading-relaxed">
                    匯入的資料僅保存在您的瀏覽器中；若要讓所有 GitHub Pages 訪客永久看到更新後的內容，請將編輯好的 JSON 覆蓋專案中的 <code className="font-mono text-text-dark">public/knowledge-base.json</code> 並推送至 GitHub。
                  </p>
                </div>
              )}

              {/* Tab 3: Templates & Reset */}
              {activeTab === 'template' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={handleDownloadCsv}
                      className="min-h-[44px] flex items-center gap-3 p-4 rounded-xl border border-border-color bg-bg-canvas hover:bg-bg-subtle transition-colors text-left"
                    >
                      <FileSpreadsheet size={20} className="text-primary-blue shrink-0" />
                      <div>
                        <div className="text-xs font-semibold text-text-dark">下載 CSV 範本</div>
                        <div className="text-[11px] text-text-muted mt-0.5">可用 Excel 或 Google 試算表直接編輯</div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={handleDownloadJson}
                      className="min-h-[44px] flex items-center gap-3 p-4 rounded-xl border border-border-color bg-bg-canvas hover:bg-bg-subtle transition-colors text-left"
                    >
                      <FileJson size={20} className="text-primary-blue shrink-0" />
                      <div>
                        <div className="text-xs font-semibold text-text-dark">下載 JSON 範本</div>
                        <div className="text-[11px] text-text-muted mt-0.5">可直接覆蓋 GitHub 靜態知識庫檔案</div>
                      </div>
                    </button>
                  </div>

                  <div className="pt-3 border-t border-border-color flex items-center justify-between gap-4">
                    <div className="text-xs text-text-muted">
                      清除瀏覽器內的自訂匯入資料，重新載入系統內建的官方輔大資管問答集。
                    </div>
                    <button
                      type="button"
                      disabled={isSyncing}
                      onClick={handleReset}
                      className="min-h-[40px] px-4 py-2 border border-border-color hover:bg-bg-subtle text-text-dark rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                    >
                      <RotateCcw size={14} />
                      還原預設資料
                    </button>
                  </div>
                </div>
              )}

              {/* Status Feedback Alert (Icon + Text, never hue-only) */}
              {feedback && (
                <div
                  role="status"
                  className={cn(
                    'rounded-xl border p-3.5 text-xs flex items-start gap-2.5 leading-relaxed',
                    feedback.type === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-red-50 border-red-200 text-red-900'
                  )}
                >
                  {feedback.type === 'success' ? (
                    <CheckCircle2 size={16} className="text-emerald-700 mt-0.5 shrink-0" />
                  ) : (
                    <AlertCircle size={16} className="text-red-700 mt-0.5 shrink-0" />
                  )}
                  <span>{feedback.message}</span>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
