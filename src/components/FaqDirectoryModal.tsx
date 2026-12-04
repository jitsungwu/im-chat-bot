import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Search, ChevronRight, BookOpen } from 'lucide-react';
import { cn } from '../lib/utils';
import { KnowledgeItem } from '../data/defaultKnowledgeBase';
import { normalizeText } from '../services/knowledgeSearch';

interface FaqDirectoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  items: KnowledgeItem[];
  initialCategory?: string;
  onSelectQuestion: (question: string) => void;
}

export default function FaqDirectoryModal({
  isOpen,
  onClose,
  items,
  initialCategory = '全部',
  onSelectQuestion,
}: FaqDirectoryModalProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategory);
  const [filterQuery, setFilterQuery] = useState('');

  React.useEffect(() => {
    if (isOpen) {
      setSelectedCategory(initialCategory || '全部');
      setFilterQuery('');
    }
  }, [isOpen, initialCategory]);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(items.map((item) => item.category)));
    return ['全部', ...unique];
  }, [items]);

  const filteredItems = useMemo(() => {
    const normFilter = normalizeText(filterQuery);
    return items.filter((item) => {
      const categoryMatch = selectedCategory === '全部' || item.category === selectedCategory;
      if (!categoryMatch) return false;
      if (!normFilter) return true;
      const haystack = normalizeText(
        `${item.question} ${item.category} ${item.keywords.join(' ')} ${item.answer}`
      );
      return haystack.includes(normFilter);
    });
  }, [items, selectedCategory, filterQuery]);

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
            className="bg-white rounded-2xl max-w-2xl w-full shadow-xl border border-border-color overflow-hidden max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-6 py-5 border-b border-border-color flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <BookOpen size={18} className="text-primary-blue shrink-0" />
                <div>
                  <h2 className="text-base font-semibold text-text-dark">輔大資管常見問題目錄</h2>
                  <p className="text-xs text-text-muted mt-0.5 tabular-nums">
                    點選任一問題立即在對話視窗查看詳細官方解答（共 {items.length} 題）
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="關閉目錄"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-text-muted hover:text-text-dark hover:bg-bg-subtle transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {/* Search & Category Filter */}
            <div className="px-6 py-4 border-b border-border-color space-y-3 bg-bg-canvas shrink-0">
              <div className="relative">
                <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted" />
                <input
                  type="text"
                  value={filterQuery}
                  onChange={(e) => setFilterQuery(e.target.value)}
                  placeholder="快速篩選關鍵字，例如：實習、程式、學測、獎學金..."
                  className="w-full min-h-[42px] pl-10 pr-4 py-2 bg-white border border-border-color rounded-xl text-sm text-text-dark focus:outline-none focus:ring-2 focus:ring-primary-blue/20 focus:border-primary-blue"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide pb-0.5">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={cn(
                      'min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0',
                      selectedCategory === cat
                        ? 'bg-primary-blue text-white'
                        : 'bg-white border border-border-color text-text-muted hover:text-text-dark'
                    )}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Question List */}
            <div className="flex-1 overflow-y-auto divide-y divide-border-color">
              {filteredItems.length === 0 ? (
                <div className="py-12 px-6 text-center text-sm text-text-muted">
                  找不到包含「{filterQuery}」的常見問題，建議直接於對話框提問或洽詢系辦公室。
                </div>
              ) : (
                filteredItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectQuestion(item.question);
                      onClose();
                    }}
                    className="w-full px-6 py-4 text-left hover:bg-bg-canvas transition-colors flex items-center justify-between gap-4 group"
                  >
                    <div className="min-w-0">
                      <div className="text-xs text-text-muted mb-1">{item.category}</div>
                      <div className="text-sm font-medium text-text-dark group-hover:text-primary-blue transition-colors">
                        {item.question}
                      </div>
                    </div>
                    <ChevronRight
                      size={16}
                      className="text-text-muted group-hover:text-primary-blue shrink-0 transition-transform group-hover:translate-x-0.5"
                    />
                  </button>
                ))
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
