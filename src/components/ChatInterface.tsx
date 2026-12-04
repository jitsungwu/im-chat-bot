import React, { useState, useRef, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Send,
  BookOpen,
  Database,
  ExternalLink,
  Menu,
  X,
  ChevronRight,
  RotateCcw,
  Search,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { cn } from '../lib/utils';
import { DEFAULT_KNOWLEDGE_BASE, KnowledgeItem } from '../data/defaultKnowledgeBase';
import { searchKnowledgeBase, getAutocompleteSuggestions } from '../services/knowledgeSearch';
import {
  KnowledgeStoreState,
  loadInitialKnowledgeStore,
  saveKnowledgeStore,
  clearSavedKnowledgeStore,
} from '../services/knowledgeStore';
import DepartmentContactCard from './DepartmentContactCard';
import KnowledgeManagerModal from './KnowledgeManagerModal';
import FaqDirectoryModal from './FaqDirectoryModal';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  category?: string;
  sourceLabel?: string;
  sourceUrl?: string;
  relatedQuestions?: string[];
  showContactCard?: boolean;
  isWelcome?: boolean;
}

const STARTER_QUESTIONS = [
  '輔大資管有哪些核心特色與優勢？',
  '資管系跟資工系、企管系有什麼差別？',
  '高中沒寫過程式，非專科背景可以念輔大資管嗎？',
  '大四產業實習是怎麼進行的？有哪些合作企業與工作內容？',
];

function createWelcomeMessage(items: KnowledgeItem[]): ChatMessage {
  const availableStarters = STARTER_QUESTIONS.filter((q) =>
    items.some((item) => item.question === q)
  );
  const starterList =
    availableStarters.length > 0
      ? availableStarters
      : items.slice(0, 4).map((item) => item.question);

  return {
    id: 'welcome',
    role: 'assistant',
    content:
      '您好！歡迎來到輔仁大學資訊管理學系高中生問答諮詢系統。您可以直接輸入想詢問的關鍵字或問題，也可以點選下方常見主題立即查看官方資訊。',
    timestamp: new Date(),
    relatedQuestions: starterList,
    isWelcome: true,
  };
}

export default function ChatInterface() {
  const [store, setStore] = useState<KnowledgeStoreState>({
    items: DEFAULT_KNOWLEDGE_BASE,
    sourceType: 'builtin',
    sourceLabel: '輔大資管官方內建知識庫',
    updatedAt: new Date().toISOString(),
  });
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    createWelcomeMessage(DEFAULT_KNOWLEDGE_BASE),
  ]);
  const [input, setInput] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isManagerOpen, setIsManagerOpen] = useState(false);
  const [isDirectoryOpen, setIsDirectoryOpen] = useState(false);
  const [directoryCategory, setDirectoryCategory] = useState<string>('全部');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // 初始化載入知識庫（網址參數 → localStorage → public/knowledge-base.json → 內建保底）
  useEffect(() => {
    let active = true;
    loadInitialKnowledgeStore().then((loaded) => {
      if (!active) return;
      setStore(loaded);
      setMessages((prev) =>
        prev.length === 1 && prev[0].isWelcome ? [createWelcomeMessage(loaded.items)] : prev
      );
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // 動態彙整知識庫所有分類與題數
  const categoryStats = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of store.items) {
      counts.set(item.category, (counts.get(item.category) || 0) + 1);
    }
    return Array.from(counts.entries()).map(([name, count]) => ({ name, count }));
  }, [store.items]);

  // 即時輸入聯想建議
  const autocompleteItems = useMemo(() => {
    if (!input.trim()) return [];
    return getAutocompleteSuggestions(input, store.items, 4);
  }, [input, store.items]);

  const handleAskQuestion = (rawQuery: string) => {
    const query = rawQuery.trim();
    if (!query) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: query,
      timestamp: new Date(),
    };

    const result = searchKnowledgeBase(query, store.items, 3);
    let replyMsg: ChatMessage;

    if (result.matched && result.topMatch) {
      replyMsg = {
        id: `a-${Date.now() + 1}`,
        role: 'assistant',
        content: `### ${result.topMatch.question}\n\n${result.topMatch.answer}`,
        timestamp: new Date(),
        category: result.topMatch.category,
        sourceLabel: result.topMatch.sourceLabel || store.sourceLabel,
        sourceUrl: result.topMatch.sourceUrl,
        relatedQuestions: result.relatedItems.map((item) => item.question),
      };
    } else {
      replyMsg = {
        id: `a-${Date.now() + 1}`,
        role: 'assistant',
        content:
          '目前的內建知識庫尚未收錄這項具體資訊，為避免提供不準確的內容，建議您先參考下方最相關的常見問題，或直接透過以下聯絡方式洽詢輔大資管系辦公室。',
        timestamp: new Date(),
        category: '未找到完全相符項目',
        relatedQuestions: result.relatedItems.map((item) => item.question),
        showContactCard: true,
      };
    }

    setMessages((prev) => [...prev, userMsg, replyMsg]);
    setInput('');
    setShowSuggestions(false);
    setIsMobileSidebarOpen(false);
  };

  const handleCategoryBrowse = (categoryName: string) => {
    const matchingItems = store.items.filter((item) => item.category === categoryName);
    if (matchingItems.length === 0) return;

    const userMsg: ChatMessage = {
      id: `u-cat-${Date.now()}`,
      role: 'user',
      content: `我想了解「${categoryName}」相關問題`,
      timestamp: new Date(),
    };

    const replyMsg: ChatMessage = {
      id: `a-cat-${Date.now() + 1}`,
      role: 'assistant',
      content: `以下是關於 **${categoryName}** 的常見問題（共 ${matchingItems.length} 題），請直接點選想查看的項目：`,
      timestamp: new Date(),
      category: categoryName,
      sourceLabel: store.sourceLabel,
      relatedQuestions: matchingItems.map((item) => item.question),
    };

    setMessages((prev) => [...prev, userMsg, replyMsg]);
    setIsMobileSidebarOpen(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleAskQuestion(input);
  };

  const handleUpdateStore = (nextStore: KnowledgeStoreState) => {
    setStore(nextStore);
    saveKnowledgeStore(nextStore);
  };

  const handleResetStore = async () => {
    clearSavedKnowledgeStore();
    const fresh = await loadInitialKnowledgeStore();
    setStore(fresh);
  };

  const handleClearChat = () => {
    setMessages([createWelcomeMessage(store.items)]);
  };

  const openDirectoryForCategory = (category: string) => {
    setDirectoryCategory(category);
    setIsDirectoryOpen(true);
    setIsMobileSidebarOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="border-b border-white/15 pb-5">
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-bold tracking-wide text-white leading-snug">
            輔仁大學資訊管理學系
          </h1>
          <button
            type="button"
            onClick={() => setIsMobileSidebarOpen(false)}
            aria-label="關閉側邊欄"
            className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-white/80 hover:bg-white/10"
          >
            <X size={18} />
          </button>
        </div>
        <p className="text-xs text-white/70 mt-1">高中生問答諮詢系統</p>
      </div>

      {/* Category Navigation */}
      <nav aria-label="問題分類導覽" className="mt-6 flex-1 overflow-y-auto space-y-6">
        <div>
          <h2 className="text-xs font-medium text-white/60 mb-2.5 px-2">問題分類</h2>
          <ul className="space-y-1">
            {categoryStats.map((cat) => (
              <li key={cat.name}>
                <button
                  type="button"
                  onClick={() => handleCategoryBrowse(cat.name)}
                  className="w-full min-h-[42px] px-3 py-2 rounded-lg text-sm text-white/90 hover:text-white hover:bg-white/10 transition-colors flex items-center justify-between gap-2 text-left"
                >
                  <span className="truncate">{cat.name}</span>
                  <span className="text-xs text-white/55 font-mono tabular-nums shrink-0">
                    {cat.count}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </nav>

      {/* Bottom Utility Actions */}
      <div className="mt-auto pt-5 border-t border-white/15 space-y-2">
        <button
          type="button"
          onClick={() => openDirectoryForCategory('全部')}
          className="w-full min-h-[42px] px-3 py-2 rounded-lg text-sm text-white/90 hover:text-white hover:bg-white/10 transition-colors flex items-center gap-2.5"
        >
          <BookOpen size={15} className="text-accent-gold shrink-0" />
          <span className="whitespace-nowrap">瀏覽全部問答目錄</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setIsManagerOpen(true);
            setIsMobileSidebarOpen(false);
          }}
          className="w-full min-h-[42px] px-3 py-2 rounded-lg text-sm text-white/90 hover:text-white hover:bg-white/10 transition-colors flex items-center gap-2.5"
        >
          <Database size={15} className="text-accent-gold shrink-0" />
          <span className="whitespace-nowrap">知識庫管理與匯入</span>
        </button>

        <a
          href="https://www.im.fju.edu.tw/"
          target="_blank"
          rel="noopener noreferrer"
          className="w-full min-h-[42px] px-3 py-2 rounded-lg text-sm text-white/80 hover:text-white hover:bg-white/10 transition-colors flex items-center gap-2.5"
        >
          <ExternalLink size={15} className="text-white/70 shrink-0" />
          <span className="whitespace-nowrap">輔大資管官方網站</span>
        </a>

        <div className="pt-3 px-2 text-[11px] text-white/60 leading-relaxed tabular-nums">
          <span>內建知識庫共 {store.items.length} 題</span>
          <span aria-hidden="true"> · </span>
          <span>免 API Key 即時檢索</span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen bg-bg-canvas overflow-hidden">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-[280px] bg-primary-blue text-white p-6 flex-col shrink-0">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      <AnimatePresence>
        {isMobileSidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-40 lg:hidden bg-slate-900/50"
            onClick={() => setIsMobileSidebarOpen(false)}
          >
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.2 }}
              className="w-[280px] max-w-[82vw] h-full bg-primary-blue text-white p-6"
              onClick={(e) => e.stopPropagation()}
            >
              {sidebarContent}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content Workspace */}
      <div className="flex-1 flex flex-col bg-bg-surface overflow-hidden min-w-0">
        {/* Clean Single-Row Top Bar */}
        <header className="h-16 border-b border-border-color px-4 sm:px-8 flex items-center justify-between gap-4 shrink-0 bg-white">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setIsMobileSidebarOpen(true)}
              aria-label="開啟分類選單"
              className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-text-dark hover:bg-bg-subtle transition-colors shrink-0"
            >
              <Menu size={20} />
            </button>
            <span className="text-sm sm:text-base font-semibold text-primary-blue whitespace-nowrap truncate">
              輔大資管線上問答諮詢
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => openDirectoryForCategory('全部')}
              className="min-h-[40px] px-3 sm:px-3.5 py-2 rounded-lg text-xs font-medium text-text-dark hover:bg-bg-subtle transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <BookOpen size={14} className="text-primary-blue" />
              <span>常見問題目錄</span>
            </button>

            <button
              type="button"
              onClick={() => setIsManagerOpen(true)}
              className="min-h-[40px] px-3 sm:px-4 py-2 rounded-lg border border-border-color bg-white hover:bg-bg-canvas text-xs font-medium text-text-dark transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Database size={14} className="text-primary-blue" />
              <span className="hidden sm:inline">知識庫管理</span>
              <span className="sm:hidden">知識庫</span>
            </button>

            {messages.length > 1 && (
              <button
                type="button"
                onClick={handleClearChat}
                title="重新開始對話"
                aria-label="重新開始對話"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-text-muted hover:text-text-dark hover:bg-bg-subtle transition-colors shrink-0"
              >
                <RotateCcw size={15} />
              </button>
            )}
          </div>
        </header>

        {/* Chat Stream */}
        <main className="flex-1 overflow-y-auto px-4 sm:px-8 py-6 sm:py-8 bg-bg-canvas">
          <div className="max-w-3xl mx-auto space-y-6">
            <AnimatePresence initial={false}>
              {messages.map((msg) => (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18 }}
                  className={cn(
                    'flex flex-col',
                    msg.role === 'user' ? 'items-end' : 'items-start'
                  )}
                >
                  <div
                    className={cn(
                      'rounded-2xl text-[15px] leading-relaxed',
                      msg.role === 'user'
                        ? 'max-w-[85%] sm:max-w-[75%] px-5 py-3.5 bg-primary-blue text-white rounded-br-sm'
                        : 'w-full px-5 sm:px-6 py-5 bg-white text-text-dark border border-border-color rounded-bl-sm'
                    )}
                  >
                    {/* Quiet Unboxed Metadata Line */}
                    {msg.role === 'assistant' && (msg.category || msg.sourceLabel) && (
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-text-muted mb-3 pb-2.5 border-b border-border-color">
                        {msg.category && (
                          <span className="font-medium text-primary-blue">{msg.category}</span>
                        )}
                        {msg.category && msg.sourceLabel && <span aria-hidden="true">·</span>}
                        {msg.sourceLabel && (
                          msg.sourceUrl ? (
                            <a
                              href={msg.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 hover:text-primary-blue hover:underline"
                            >
                              {msg.sourceLabel}
                              <ExternalLink size={11} />
                            </a>
                          ) : (
                            <span>{msg.sourceLabel}</span>
                          )
                        )}
                      </div>
                    )}

                    {/* Message Body */}
                    <div className={cn('markdown-body', msg.role === 'user' && 'prose-invert')}>
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {msg.content}
                      </ReactMarkdown>
                    </div>

                    {/* Interactive Follow-Up / Starter / Nearest Related Questions */}
                    {msg.role === 'assistant' &&
                      msg.relatedQuestions &&
                      msg.relatedQuestions.length > 0 && (
                        <div className="mt-4 pt-4 border-t border-border-color space-y-2">
                          <div className="text-xs font-medium text-text-muted">
                            {msg.isWelcome
                              ? '熱門入門問題'
                              : msg.showContactCard
                                ? '您可能想了解以下相關問題'
                                : '相關延伸問題'}
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {msg.relatedQuestions.map((questionText) => (
                              <button
                                key={questionText}
                                type="button"
                                onClick={() => handleAskQuestion(questionText)}
                                className="min-h-[42px] px-3.5 py-2.5 rounded-xl border border-border-color bg-bg-canvas hover:bg-bg-subtle hover:border-primary-blue/40 text-left text-xs font-medium text-text-dark hover:text-primary-blue transition-colors flex items-center justify-between gap-2 group"
                              >
                                <span className="line-clamp-2">{questionText}</span>
                                <ChevronRight
                                  size={14}
                                  className="text-text-muted group-hover:text-primary-blue shrink-0 transition-transform group-hover:translate-x-0.5"
                                />
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                    {/* Department Contact Card on Fallback */}
                    {msg.showContactCard && <DepartmentContactCard />}
                  </div>

                  {/* Quiet Timestamp */}
                  <div className="text-[11px] mt-1.5 px-1 text-text-muted tabular-nums">
                    {msg.timestamp.toLocaleTimeString('zh-TW', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>

            <div ref={messagesEndRef} />
          </div>
        </main>

        {/* Bottom Input Area with Instant Autocomplete */}
        <footer className="px-4 sm:px-8 py-4 sm:py-5 border-t border-border-color bg-white shrink-0">
          <div className="max-w-3xl mx-auto relative">
            {/* Instant Autocomplete Popover */}
            <AnimatePresence>
              {showSuggestions && autocompleteItems.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  transition={{ duration: 0.12 }}
                  className="absolute bottom-full left-0 right-0 mb-2 bg-white rounded-xl border border-border-color shadow-lg overflow-hidden z-20"
                >
                  <div className="px-3.5 py-2 border-b border-border-color text-[11px] font-medium text-text-muted bg-bg-canvas">
                    知識庫快速聯想（點選直接查看解答）
                  </div>
                  <ul className="divide-y divide-border-color">
                    {autocompleteItems.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            handleAskQuestion(item.question);
                          }}
                          className="w-full min-h-[42px] px-4 py-2.5 text-left hover:bg-bg-canvas transition-colors flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Search size={13} className="text-text-muted shrink-0" />
                            <span className="text-sm text-text-dark truncate">{item.question}</span>
                          </div>
                          <span className="text-xs text-text-muted whitespace-nowrap shrink-0">
                            {item.category}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </motion.div>
              )}
            </AnimatePresence>

            <form onSubmit={handleSubmit} className="flex gap-2.5 sm:gap-3">
              <input
                ref={inputRef}
                type="text"
                value={input}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => setTimeout(() => setShowSuggestions(false), 120)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setShowSuggestions(false);
                }}
                onChange={(e) => {
                  setInput(e.target.value);
                  setShowSuggestions(true);
                }}
                placeholder="輸入想問的問題，例如：沒寫過程式可以念嗎？大四實習？聯絡電話？"
                className="flex-1 min-h-[48px] px-4 sm:px-5 bg-bg-canvas border border-border-color rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-blue/20 focus:border-primary-blue transition-colors text-sm text-text-dark"
              />
              <button
                type="submit"
                disabled={!input.trim()}
                className={cn(
                  'min-h-[48px] px-4 sm:px-6 rounded-xl font-medium text-sm transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0',
                  input.trim()
                    ? 'bg-primary-blue hover:bg-primary-blue-hover text-white'
                    : 'bg-bg-subtle text-text-muted cursor-not-allowed'
                )}
              >
                <Send size={16} />
                <span className="hidden sm:inline">查詢解答</span>
              </button>
            </form>

            <p className="text-[11px] text-center text-text-muted mt-3">
              © 2026 天主教輔仁大學資訊管理學系 · 高中生問答諮詢系統
            </p>
          </div>
        </footer>
      </div>

      {/* Knowledge Base Management Modal */}
      <KnowledgeManagerModal
        isOpen={isManagerOpen}
        onClose={() => setIsManagerOpen(false)}
        store={store}
        onUpdateStore={handleUpdateStore}
        onResetStore={handleResetStore}
      />

      {/* Full FAQ Directory Modal */}
      <FaqDirectoryModal
        isOpen={isDirectoryOpen}
        onClose={() => setIsDirectoryOpen(false)}
        items={store.items}
        initialCategory={directoryCategory}
        onSelectQuestion={handleAskQuestion}
      />
    </div>
  );
}
