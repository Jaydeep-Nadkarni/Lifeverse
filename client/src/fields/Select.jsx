import { Check, Search } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { FIELD } from '../components/ui.jsx';
import { PopupField } from './Popup.jsx';

const SEARCH_FROM = 12;

function Options({ label, options, value, onChoose }) {
  const list = useRef(null);
  const [search, setSearch] = useState('');
  const isLong = options.length > SEARCH_FROM;
  const words = search.trim().toLowerCase().replaceAll('_', ' ');
  const shown = words
    ? options.filter((option) => option.label.toLowerCase().includes(words))
    : options;

  useEffect(() => {
    const chosen = list.current.querySelector('[aria-selected="true"]') ?? list.current.firstChild;
    chosen?.scrollIntoView?.({ block: 'center' });
    if (!isLong) chosen?.focus();
  }, [isLong]);

  function move(event) {
    const all = [...list.current.children];
    const at = all.indexOf(document.activeElement);
    const next = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: all.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    all[Math.min(all.length - 1, Math.max(0, next))]?.focus();
  }

  return (
    <div onKeyDown={move} className="flex min-h-0 flex-col gap-2">
      {isLong && (
        <label className="relative block shrink-0">
          <Search
            aria-hidden="true"
            className="absolute inset-y-0 left-4 my-auto size-4.5 text-muted"
          />
          <input
            autoFocus
            aria-label="Search"
            placeholder="Search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return;
              event.preventDefault(); // Not the form around it.
              if (words && shown.length > 0) onChoose(shown[0].value);
            }}
            className={`${FIELD} pl-11`}
          />
        </label>
      )}
      <div
        ref={list}
        role="listbox"
        aria-label={label}
        className="flex min-h-0 flex-col gap-0.5 overflow-y-auto overscroll-contain sm:max-h-80"
      >
        {shown.map((option) => {
          const isChosen = option.value === value;
          return (
            <button
              key={option.value ?? ''}
              type="button"
              role="option"
              aria-selected={isChosen}
              onClick={() => onChoose(option.value)}
              className={`flex min-h-11 shrink-0 items-center gap-3 rounded-xl px-3.5 py-2 text-left font-semibold transition ${
                isChosen ? 'bg-star/15 text-star' : 'hover:bg-raised focus-visible:bg-raised'
              }`}
            >
              <span className="min-w-0 flex-1">{option.label}</span>
              {isChosen && <Check aria-hidden="true" className="size-4.5" strokeWidth={3} />}
            </button>
          );
        })}
      </div>
      {shown.length === 0 && <p className="px-3.5 py-2 font-semibold text-muted">Nothing found.</p>}
    </div>
  );
}

// `options` are { value, label }. Long lists can be searched.
export function Select({ options, value, onChange, placeholder = 'Choose', ...field }) {
  return (
    <PopupField
      {...field}
      placeholder={placeholder}
      text={options.find((option) => option.value === value)?.label}
    >
      {(close) => (
        <Options
          label={field.label}
          options={options}
          value={value}
          onChoose={(next) => {
            if (next !== value) onChange(next);
            close();
          }}
        />
      )}
    </PopupField>
  );
}
