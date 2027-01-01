import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useBackStep } from '../phone/bridge.js';
import { FIELD, LABEL } from '../components/ui.jsx';

const SHEET_BELOW = 640; // Narrower windows get a sheet from the bottom instead of a list at the field.
const GAP = 6;
const EDGE = 8;

// Where the field is that was pressed, or null for a sheet.
const placeOf = (element) =>
  window.innerWidth < SHEET_BELOW ? null : element.getBoundingClientRect();

// Below the field, else above it, else wherever all of it can be seen.
function topFor(height, field) {
  const below = field.bottom + GAP;
  const above = field.top - GAP - height;
  const lowest = window.innerHeight - EDGE - height;
  if (below <= lowest) return below;
  return Math.max(EDGE, above >= EDGE ? above : lowest);
}

// Above everything else on the page. Escape, the phone's back button and a press beside it close it.
function Popup({ label, place, onClose, children }) {
  const dialog = useRef(null);
  const close = useRef(onClose);
  useBackStep(true, onClose);
  useEffect(() => {
    close.current = onClose;
  }, [onClose]);

  // Before the effects of what is inside, which scroll and focus there.
  useLayoutEffect(() => {
    const element = dialog.current;
    const before = document.activeElement;
    const width = window.innerWidth;
    if (element.showModal) element.showModal();
    else element.setAttribute('open', '');
    if (place) {
      const { offsetHeight, offsetWidth } = element;
      element.style.top = `${topFor(offsetHeight, place)}px`;
      element.style.left = `${Math.min(place.left, window.innerWidth - EDGE - offsetWidth)}px`;
    }
    // Otherwise it would stay behind when its field moves. A phone's keyboard changes only the height.
    const onResize = () => window.innerWidth !== width && close.current();
    const onScroll = () => place && close.current();
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onScroll);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onScroll);
      before?.focus?.({ preventScroll: true });
    };
  }, [place]);

  return (
    <dialog
      ref={dialog}
      aria-label={label}
      onClose={onClose}
      onClick={(event) => event.target === dialog.current && onClose()}
      style={place ? { minWidth: place.width } : undefined}
      className={`flex-col overflow-hidden border border-line bg-popup text-paper open:flex ${
        place
          ? 'fixed m-0 max-h-[calc(100dvh-1rem)] animate-pop rounded-2xl shadow-[0_24px_60px_-16px_rgb(5_12_38/0.9)] backdrop:bg-transparent'
          : 'mx-auto mt-auto mb-0 max-h-[80dvh] w-full max-w-lg animate-pop rounded-t-3xl pb-(--space-bottom) backdrop:bg-deep/75'
      }`}
    >
      {!place && <p className="px-5 pt-5 pb-1 text-xl font-extrabold">{label}</p>}
      <div className="flex min-h-0 flex-col p-3">{children}</div>
    </dialog>
  );
}

/**
 * A field that opens a popup. `children` gets a function that closes it, and `text` is the chosen
 * value, or empty.
 */
export function PopupField({
  label,
  hideLabel = false,
  text,
  placeholder,
  icon: Icon = ChevronDown,
  disabled = false,
  className = '',
  children,
}) {
  const button = useRef(null);
  const [open, setOpen] = useState(null);
  const close = () => setOpen(null);
  return (
    <div className={`${LABEL} min-w-0 ${className}`}>
      {!hideLabel && (
        <span aria-hidden="true" onClick={() => button.current.focus()}>
          {label}
        </span>
      )}
      <button
        ref={button}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open !== null}
        aria-label={`${label}: ${text || 'not chosen'}`}
        onClick={() => setOpen({ place: placeOf(button.current) })}
        className={`${FIELD} flex items-center gap-3 text-left text-base transition disabled:opacity-50 aria-expanded:border-star`}
      >
        <span className={`min-w-0 flex-1 truncate ${text ? '' : 'text-muted/80'}`}>
          {text || placeholder}
        </span>
        <Icon aria-hidden="true" className="size-4.5 shrink-0 text-muted" strokeWidth={2.5} />
      </button>
      {open && (
        <Popup label={label} place={open.place} onClose={close}>
          {children(close)}
        </Popup>
      )}
    </div>
  );
}
