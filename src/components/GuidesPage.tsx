import { useMemo, useState } from 'react';
import { BookOpen, Check, ChevronDown, Copy, Search } from 'lucide-react';
import { COMMON_SAC_CODES, FAQ_ITEMS } from '../data/indiaTaxData';
import { GUIDE_CARDS, type GuideCategory } from '../data/guidesData';

interface GuidesPageProps {
  onNotify: (text: string, tone?: 'success' | 'info' | 'tax' | 'amber') => void;
}

const CATEGORIES: GuideCategory[] = ['All', 'GST Rules', 'TDS', 'Exports & LUT', 'SAC Codes', 'FAQ'];

export function GuidesPage({ onNotify }: GuidesPageProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<GuideCategory>('All');
  const [openFaq, setOpenFaq] = useState<number>(0);
  const [copiedSac, setCopiedSac] = useState<string>('');

  const q = query.trim().toLowerCase();

  const filteredGuides = useMemo(() => {
    if (category === 'SAC Codes' || category === 'FAQ') return [];
    return GUIDE_CARDS.filter((g) => {
      const catMatch = category === 'All' || g.category === category;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        g.title.toLowerCase().includes(q) ||
        g.summary.toLowerCase().includes(q) ||
        g.keyTakeaways.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [category, q]);

  const filteredSacs = useMemo(() => {
    if (category !== 'All' && category !== 'SAC Codes') return [];
    return COMMON_SAC_CODES.filter((s) => {
      if (!q) return true;
      return s.code.includes(q) || s.label.toLowerCase().includes(q);
    });
  }, [category, q]);

  const filteredFaqs = useMemo(() => {
    if (category !== 'All' && category !== 'FAQ') return [];
    return FAQ_ITEMS.filter((f) => {
      if (!q) return true;
      return f.question.toLowerCase().includes(q) || f.answer.toLowerCase().includes(q);
    });
  }, [category, q]);

  const handleCopySac = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // Fallback ignored if clipboard blocked
    }
    setCopiedSac(code);
    onNotify(`Copied SAC code ${code}`, 'success');
    window.setTimeout(() => setCopiedSac(''), 1800);
  };

  return (
    <section className="no-print mx-auto max-w-[1400px] px-4 py-10 sm:px-6 lg:px-8 lg:py-12 animate-page-enter space-y-10">
      {/* Header & Search */}
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#0F5132]/20 bg-[#0F5132]/[0.07] px-3 py-1 font-ledger text-[10.5px] font-semibold uppercase tracking-wider text-[#0F5132] mb-2.5">
            <BookOpen className="h-3.5 w-3.5" />
            GST &amp; TDS Reference Library
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-medium text-[#0B131E]">
            Guides, Rules &amp; SAC Code Lookup
          </h1>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Clear, scannable playbooks on CGST/SGST vs IGST, Section 194J/194C TDS, zero-rated LUT exports, and Indian freelance SAC codes.
          </p>
        </div>

        <div className="relative w-full lg:w-80">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            id="guides-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search 194J, LUT, 998314..."
            className="td-input pl-10 py-2.5 rounded-full bg-white shadow-2xs"
          />
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((cat) => {
          const active = category === cat;
          return (
            <button
              key={cat}
              type="button"
              id={`guide-filter-${cat.toLowerCase().replace(/[^a-z0-9]/g, '-')}`}
              onClick={() => setCategory(cat)}
              className={`btn-press rounded-full px-4 py-1.5 text-xs font-semibold border cursor-pointer ${
                active
                  ? 'bg-[#0B131E] text-white border-[#0B131E] shadow-xs'
                  : 'bg-white text-slate-700 border-slate-900/[0.09] hover:border-slate-900/25'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Guide Cards */}
      {filteredGuides.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredGuides.map((guide) => {
            const accentClass =
              guide.accent === 'amber'
                ? 'bg-[#FFFBEB] text-[#B45309] border-[#B45309]/25'
                : guide.accent === 'obsidian'
                  ? 'bg-[#0B131E] text-[#F6F5F0] border-[#0B131E]'
                  : 'bg-[#0F5132]/[0.08] text-[#0F5132] border-[#0F5132]/20';
            return (
              <article key={guide.id} className="surface-card rounded-2xl p-6 flex flex-col justify-between gap-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className={`rounded-full border px-2.5 py-0.5 font-ledger text-[9.5px] font-semibold ${accentClass}`}>
                      {guide.badge}
                    </span>
                    <span className="font-ledger text-[9.5px] uppercase tracking-wider text-slate-400">
                      {guide.category}
                    </span>
                  </div>
                  <h2 className="mt-3.5 font-editorial text-xl font-medium text-[#0B131E] leading-snug">
                    {guide.title}
                  </h2>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">{guide.summary}</p>
                  <ul className="mt-4 space-y-2 text-xs text-slate-700">
                    {guide.keyTakeaways.map((point) => (
                      <li key={point} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#0F5132] shrink-0" />
                        <span className="leading-relaxed">{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {guide.example && (
                  <div className="rounded-xl border border-slate-900/[0.07] bg-[#FBFaf7] p-3 text-[11px]">
                    <div className="font-ledger text-[9px] uppercase tracking-wider text-slate-500 mb-1.5">
                      {guide.example.label}
                    </div>
                    <div className="space-y-1">
                      {guide.example.lines.map((line) => (
                        <div key={line.left} className="flex items-center justify-between gap-2">
                          <span className="text-slate-600">{line.left}</span>
                          <span className={`font-ledger font-semibold ${line.highlight ? 'text-[#0F5132]' : 'text-[#0B131E]'}`}>
                            {line.right}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Interactive SAC Code Table */}
      {filteredSacs.length > 0 && (
        <div className="surface-card rounded-2xl overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-900/[0.07] px-6 py-4 bg-[#FBFaf7]">
            <div>
              <h2 className="font-editorial text-xl font-medium text-[#0B131E]">
                Common Freelance HSN / SAC Codes
              </h2>
              <p className="text-xs text-slate-500">Click any code to copy it straight to your clipboard.</p>
            </div>
            <span className="font-ledger text-[10px] font-semibold uppercase tracking-wider text-[#0F5132]">
              Standard GST Rate: 18%
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 divide-y sm:divide-y-0 sm:gap-px bg-slate-100">
            {filteredSacs.map((sac) => {
              const isCopied = copiedSac === sac.code;
              return (
                <button
                  key={sac.code}
                  type="button"
                  onClick={() => handleCopySac(sac.code)}
                  className="bg-white px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#FBFaf7] transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="font-ledger text-sm font-bold text-[#0F5132]">{sac.code}</div>
                    <div className="text-xs text-slate-600 truncate">{sac.label}</div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="rounded bg-[#F6F5F0] px-1.5 py-0.5 font-ledger text-[10px] font-semibold text-slate-600">
                      {sac.defaultGst}%
                    </span>
                    {isCopied ? (
                      <Check className="h-3.5 w-3.5 text-[#16A34A]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 text-slate-400" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* FAQ Accordion */}
      {filteredFaqs.length > 0 && (
        <div className="max-w-4xl">
          <h2 className="font-editorial text-2xl font-medium text-[#0B131E] mb-4">
            Frequently Asked Questions
          </h2>
          <div className="surface-card rounded-2xl divide-y divide-slate-900/[0.07] overflow-hidden">
            {filteredFaqs.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.question}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-4 px-6 py-4 text-left text-sm font-semibold text-[#0B131E] hover:bg-[#FBFaf7] cursor-pointer"
                  >
                    <span>{item.question}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-slate-500 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-[#0F5132]' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-4 text-xs leading-relaxed text-slate-600 animate-fade-in">
                      {item.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {filteredGuides.length === 0 && filteredSacs.length === 0 && filteredFaqs.length === 0 && (
        <div className="surface-card rounded-2xl p-10 text-center">
          <p className="text-sm font-semibold text-[#0B131E]">No guides matched “{query}”.</p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setCategory('All');
            }}
            className="mt-3 text-xs font-semibold text-[#0F5132] hover:underline cursor-pointer"
          >
            Reset filters
          </button>
        </div>
      )}
    </section>
  );
}
