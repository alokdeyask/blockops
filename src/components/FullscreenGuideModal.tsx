import React from 'react';
import { Download, Maximize2, X } from 'lucide-react';

interface FullscreenGuideModalProps {
  open: boolean;
  isIOS: boolean;
  isInstallable: boolean;
  onInstall: () => void;
  onRetryFullscreen: () => void;
  onClose: () => void;
}

export const FullscreenGuideModal: React.FC<FullscreenGuideModalProps> = ({
  open,
  isIOS,
  isInstallable,
  onInstall,
  onRetryFullscreen,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-sm rounded-2xl border border-amber-400/40 bg-[#0f1623] p-5 text-left shadow-2xl">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold text-white">
              FULL SCREEN WITHOUT ADDRESS BAR
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Best experience on Android &amp; iPhone browsers
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-[#090d16] text-slate-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-2.5 text-xs text-slate-200">
          {isIOS ? (
            <div className="rounded-xl border border-white/10 bg-[#090d16] p-3 leading-relaxed">
              iPhone Safari hides fullscreen mode inside tabs. To play full screen with no address bar:
              <ol className="mt-2 list-decimal space-y-1 pl-4 text-amber-200">
                <li>Tap the <strong>Share</strong> button in Safari.</li>
                <li>Tap <strong>Add to Home Screen</strong>.</li>
                <li>Open <strong>BlockOps</strong> from your Home Screen.</li>
              </ol>
            </div>
          ) : (
            <div className="rounded-xl border border-white/10 bg-[#090d16] p-3 leading-relaxed">
              Some phone browsers keep the address bar inside tabs or previews. For permanent full screen with no address bar:
              <ol className="mt-2 list-decimal space-y-1 pl-4 text-cyan-200">
                <li>Tap the <strong>Install App</strong> button below (if shown), or</li>
                <li>Open Chrome menu (<strong>⋮</strong>) &rarr; <strong>Install app / Add to Home screen</strong>.</li>
                <li>Launch <strong>BlockOps</strong> from your phone home screen.</li>
              </ol>
            </div>
          )}
        </div>

        <div className="mt-4 flex gap-2">
          {isInstallable && (
            <button
              type="button"
              onClick={async () => {
                await onInstall();
                onClose();
              }}
              className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-amber-500 text-xs font-bold text-slate-950 hover:bg-amber-400"
            >
              <Download className="h-4 w-4" />
              <span>Install App</span>
            </button>
          )}
          {!isIOS && (
            <button
              type="button"
              onClick={async () => {
                await onRetryFullscreen();
              }}
              className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg border border-cyan-400/50 bg-cyan-500/15 text-xs font-bold text-cyan-200"
            >
              <Maximize2 className="h-4 w-4" />
              <span>Try Full Screen</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-lg border border-white/15 bg-[#090d16] px-4 text-xs font-semibold text-slate-200"
          >
            OK
          </button>
        </div>
      </div>
    </div>
  );
};
