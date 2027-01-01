import { useEffect, useRef } from 'react';
import { useBackStep } from '../phone/bridge.js';

// A window above the page. Escape and the phone's back button close it.
export function Dialog({ label, onClose, className = '', children }) {
  const dialog = useRef(null);
  useBackStep(true, onClose);

  useEffect(() => {
    const element = dialog.current;
    if (element.showModal) element.showModal();
    else element.setAttribute('open', '');
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-label={label}
      onClose={onClose}
      className={`m-auto rounded-2xl bg-popup p-5 text-paper backdrop:bg-deep/85 ${className}`}
    >
      {children}
    </dialog>
  );
}
