import { useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    if (!showIOSGuide) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowIOSGuide(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showIOSGuide]);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        aria-label="Install Klippio app"
        className="min-h-[40px] px-3.5 py-2 rounded-full bg-m3-primary-container text-m3-on-primary-container text-xs font-bold inline-flex items-center gap-2 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-4 h-4 shrink-0" strokeWidth={2} />
        <span className="hidden sm:inline">Install app</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          aria-label="Install Klippio on iOS"
          className="min-h-[40px] px-3.5 py-2 rounded-full bg-m3-primary-container text-m3-on-primary-container text-xs font-bold inline-flex items-center gap-2 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-4 h-4 shrink-0" strokeWidth={2} />
          <span className="hidden sm:inline">Install app</span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowIOSGuide(false);
            }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[1px] p-4"
          >
            <div className="w-full max-w-sm rounded-[28px] bg-m3-sheet p-6 shadow-2xl">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img
                    src="/pwa-192x192.png?v=2"
                    alt=""
                    className="w-11 h-11 rounded-2xl object-cover shrink-0 shadow-xs"
                  />
                  <h2 id="ios-install-title" className="font-headline text-lg text-m3-on-surface">
                    Install Klippio
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close install instructions"
                  className="w-9 h-9 rounded-full flex items-center justify-center bg-m3-surface-container text-m3-on-surface-variant hover:bg-m3-surface-high cursor-pointer"
                >
                  <X className="w-4 h-4" strokeWidth={2} />
                </button>
              </div>
              <ol className="mt-4 space-y-2.5 text-xs leading-relaxed text-m3-on-surface-variant">
                <li className="flex items-start gap-2.5">
                  <span className="font-bold text-m3-on-surface">1.</span>
                  <span>
                    Tap the <Share className="inline w-3.5 h-3.5 mx-0.5 text-m3-primary" strokeWidth={2} />{' '}
                    <strong className="text-m3-on-surface">Share</strong> button in Safari&apos;s toolbar.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-bold text-m3-on-surface">2.</span>
                  <span>
                    Scroll down and tap <strong className="text-m3-on-surface">Add to Home Screen</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-bold text-m3-on-surface">3.</span>
                  <span>
                    Tap <strong className="text-m3-on-surface">Add</strong> to launch Klippio as a standalone app.
                  </span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-6 w-full min-h-[42px] rounded-full bg-m3-primary text-m3-on-primary text-xs font-bold hover:opacity-90 transition-opacity cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
