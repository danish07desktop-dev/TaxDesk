import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Search, X } from 'lucide-react';

interface SelectMenuItem {
  value: string;
  label: string;
  code?: string;
  description?: string;
  badge?: string;
}

interface SelectMenuProps {
  items: SelectMenuItem[];
  value: string;
  onChange: (value: string) => void;
  label?: string;
  placeholder?: string;
  searchable?: boolean;
  showCode?: boolean;
  badgePosition?: 'left' | 'right';
  allowCustom?: boolean;
}

export function SelectMenu({
  items,
  value,
  onChange,
  label,
  placeholder = 'Select an option',
  searchable = false,
  showCode = false,
  badgePosition = 'right',
  allowCustom = false,
}: SelectMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [triggerRect, setTriggerRect] = useState<DOMRect | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLUListElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const filteredItems = useCallback(() => {
    if (!search) return items;
    const q = search.toLowerCase();
    return items.filter(
      (i) =>
        i.label.toLowerCase().includes(q) ||
        i.code?.toLowerCase().includes(q) ||
        i.description?.toLowerCase().includes(q)
    );
  }, [items, search]);

  const filtered = filteredItems();

  const close = useCallback(() => {
    setIsOpen(false);
    setSearch('');
    setHighlightedIndex(-1);
  }, []);

  useEffect(() => {
    if (triggerRef.current) {
      setTriggerRect(triggerRef.current.getBoundingClientRect());
    }
  }, [isOpen]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (triggerRef.current && !triggerRef.current.contains(e.target as Node)) {
        if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
          close();
        }
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [close, popoverRef]);

  useEffect(() => {
    if (!isOpen || highlightedIndex < 0 || highlightedIndex >= filtered.length) return;
    const el = popoverRef.current?.querySelector(`[data-index="${highlightedIndex}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [isOpen, highlightedIndex, filtered.length, popoverRef]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (!isOpen) {
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
          e.preventDefault();
          setIsOpen(true);
          setHighlightedIndex(0);
        }
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setHighlightedIndex((i) => (i <= 0 ? filtered.length - 1 : i - 1));
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setHighlightedIndex((i) => (i >= filtered.length - 1 ? 0 : i + 1));
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        const item = filtered[highlightedIndex];
        if (item) {
          onChange(item.value);
          close();
        } else if (search && allowCustom) {
          onChange(search);
          close();
        }
        return;
      }
    },
    [isOpen, filtered, highlightedIndex, onChange, close, search, allowCustom]
  );

  const handleItemSelect = useCallback(
    (item: SelectMenuItem) => {
      onChange(item.value);
      close();
    },
    [onChange, close]
  );

  const currentItem = items.find((i) => i.value === value);
  const chevronClass = isOpen ? 'rotate-180' : '';

  // Compute popover width: max(triggerWidth, 320px) up to 400px
  const triggerWidth = triggerRef.current ? triggerRef.current.getBoundingClientRect().width : 0;

  const triggerElement = (
    <button
      ref={triggerRef}
      type="button"
      onClick={() => setIsOpen(!isOpen)}
      aria-haspopup="listbox"
      aria-expanded={isOpen}
      className="relative inline-flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 text-sm whitespace-nowrap shrink-0 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B3B2E]/30 transition-colors cursor-pointer h-11 min-h-[44px]"
    >
      <span className="flex-1 truncate">
        {currentItem ? (
          <>
            {showCode && currentItem.code ? (
              <span className="flex items-center gap-1">
                <span className="font-tech tabular-nums text-sm text-slate-600">
                  {currentItem.code}
                </span>
                {currentItem.label}
              </span>
            ) : (
              currentItem.label
            )}
          </>
        ) : (
          placeholder
        )}
      </span>
      <span className="ml-2 text-slate-400 transition-transform duration-200 shrink-0">
        <ChevronDown className={`h-4 w-4 ${chevronClass}`} />
      </span>
    </button>
  );

  const popoverContent = (
    <ul
      ref={popoverRef}
      role="listbox"
      className="absolute z-50 mt-1.5 rounded-xl border border-slate-200 bg-white shadow-xl ring-1 ring-black/5 overflow-hidden max-h-72 overflow-y-auto overflow-x-hidden"
      style={{
        top: triggerRect ? triggerRect.bottom + window.scrollY + 6 : 0,
        left: triggerRect ? triggerRect.left + window.scrollX : 0,
        minWidth: Math.max(triggerWidth, 320),
        maxWidth: Math.min(Math.max(triggerWidth, 320), 400),
        width: Math.min(Math.max(triggerWidth, 320), 400),
      }}
    >
      {searchable && (
        <div className="px-3 py-2 border-b border-slate-100 bg-[#F8FAFC]">
          <div className="relative">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -mt-2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search..."
              className="w-full pl-9 pr-3 py-1.5 text-sm text-slate-700 bg-transparent outline-none focus:ring-0"
              autoFocus
            />
          </div>
        </div>
      )}
      {filtered.map((item, i) => {
        const isHighlighted = highlightedIndex === i;
        const isSelected = item.value === value;
        return (
          <li
            key={item.value}
            data-index={i}
            role="option"
            aria-selected={isSelected}
            onClick={() => handleItemSelect(item)}
            onMouseEnter={() => setHighlightedIndex(i)}
            className={`relative cursor-pointer select-none px-3 py-2 text-sm transition-colors ${isSelected ? 'bg-[#E6F2EC] text-[#0B3B2E] font-semibold' : 'text-slate-700 hover:bg-[#F4FAF6] hover:text-[#0B3B2E]'}`}
          >
            <div className="flex items-center gap-2.5 px-3 py-2 text-sm">
              {item.badge && (
                <span className={`shrink-0 text-xs font-medium border rounded-md px-1.5 py-0.5 ${
                  badgePosition === 'left'
                    ? isSelected
                      ? 'text-white bg-[#0B3B2E] border-[#0B3B2E]'
                      : 'text-slate-600 border-slate-200 bg-white'
                    : isSelected
                      ? 'text-white bg-[#0B3B2E] border-[#0B3B2E]'
                      : 'text-slate-600 border-slate-200 bg-white'
                }`}>
                  {item.badge}
                </span>
              )}
              {showCode && item.code && (
                <span className="shrink-0 font-tech tabular-nums text-xs text-slate-500">
                  {item.code}
                </span>
              )}
              <span className="min-w-0 truncate">{item.label}</span>
              {item.description && (
                <span className="shrink-0 text-[10px] text-slate-400 truncate max-w-[120px] title={item.description}">
                  {item.description}
                </span>
              )}
              {isSelected && (
                <span className="shrink-0 text-[#0B3B2E] font-semibold">✓</span>
              )}
            </div>
            {isHighlighted && !isSelected && (
              <div className="absolute inset-0 rounded-xl bg-[#CFE5DA]/20 pointer-events-none" />
            )}
          </li>
        )
      })}
      {filtered.length === 0 && searchable && (
        <li className="px-3 py-2 text-sm text-slate-500">
          No matches found
        </li>
      )}
      {allowCustom && search && filtered.every((i) => i.value !== search) && (
        <li
          role="option"
          onClick={() => handleItemSelect({ value: search, label: search })}
          onMouseEnter={() => setHighlightedIndex(filtered.length)}
          className="cursor-pointer select-none px-3 py-2 text-sm transition-colors text-[#0B3B2E] font-medium hover:bg-[#E6F2EC]"
        >
          <span className="flex items-center gap-2">
            <X className="h-3.5 w-3.5" />
            <span>Create new:</span>
            <span className="font-tech tabular-nums text-sm">“{search}”</span>
          </span>
        </li>
      )}
    </ul>
  );

  return (
    <div className="relative w-full" ref={containerRef}>
      {label && (
        <label className="td-label">{label}</label>
      )}
      <div className="relative inline-flex w-full shrink-0" onKeyDown={handleKeyDown}>
        {triggerElement}
        {isOpen && triggerRect && createPortal(popoverContent, document.body)}
      </div>
    </div>
  );
}
