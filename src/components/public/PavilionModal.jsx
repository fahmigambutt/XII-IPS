import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

/**
 * Accessible native <dialog> using `closedby="any"` + fallback backdrop coordinate check
 * and CSS `overscroll-behavior: contain` (no root overflow mutation that would disturb ScrollTrigger pins).
 */
export default function PavilionModal({ open, onClose, title, subtitle = '', children, maxWidthClass = 'max-w-lg' }) {
  const dialogRef = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;

    if (open) {
      if (!dialog.open) {
        try {
          dialog.showModal();
        } catch {
          dialog.setAttribute('open', '');
        }
      }
    } else if (dialog.open) {
      dialog.close();
    }

    const handleClose = () => {
      onClose?.();
    };
    dialog.addEventListener('close', handleClose);

    // Fallback for browsers without declarative <dialog closedby="any"> support (e.g. Safari)
    const handleBackdropClick = (event) => {
      if ('closedBy' in HTMLDialogElement.prototype) return;
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!inside) dialog.close();
    };
    dialog.addEventListener('click', handleBackdropClick);

    return () => {
      dialog.removeEventListener('close', handleClose);
      dialog.removeEventListener('click', handleBackdropClick);
    };
  }, [open, onClose]);

  return (
    <dialog
      ref={dialogRef}
      data-lenis-prevent
      {...{ closedby: 'any' }}
      aria-labelledby={titleId}
      className={`pavilion-dialog ${maxWidthClass} p-0 text-[#F4EFEA]`}
    >
      <div className="p-6 md:p-7 flex flex-col gap-5 max-h-[86dvh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 border-b border-[#D6B98C]/20 pb-4">
          <div>
            {subtitle && (
              <p className="text-[10px] tracking-[0.32em] uppercase text-[#D6B98C] mb-1">
                {subtitle}
              </p>
            )}
            <h3 id={titleId} className="font-display text-lg md:text-xl tracking-wider text-[#F4EFEA]">
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Tutup dialog"
            className="w-9 h-9 rounded-full border border-[#D6B98C]/30 grid place-items-center text-[#D6B98C] hover:bg-[#D6B98C]/15 transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div>{children}</div>
      </div>
    </dialog>
  );
}
