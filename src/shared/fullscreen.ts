type FullscreenDocument = Document & {
  webkitFullscreenElement?: Element | null;
  mozFullScreenElement?: Element | null;
  msFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
  mozCancelFullScreen?: () => Promise<void> | void;
  msExitFullscreen?: () => Promise<void> | void;
};

type FullscreenElement = HTMLElement & {
  webkitRequestFullscreen?: (options?: FullscreenOptions) => Promise<void> | void;
  mozRequestFullScreen?: () => Promise<void> | void;
  msRequestFullscreen?: () => Promise<void> | void;
};

type OrientationWithLock = ScreenOrientation & {
  lock?: (
    orientation: 'landscape' | 'landscape-primary' | 'portrait' | 'any'
  ) => Promise<void>;
  unlock?: () => void;
};

export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: fullscreen)').matches ||
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

export function isFullscreenActive(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as FullscreenDocument;
  return Boolean(
    doc.fullscreenElement ||
      doc.webkitFullscreenElement ||
      doc.mozFullScreenElement ||
      doc.msFullscreenElement ||
      isStandalonePwa()
  );
}

export function isBrowserFullscreenSupported(): boolean {
  if (typeof document === 'undefined') return false;
  const el = document.documentElement as FullscreenElement;
  return Boolean(
    el.requestFullscreen ||
      el.webkitRequestFullscreen ||
      el.mozRequestFullScreen ||
      el.msRequestFullscreen
  );
}

export function isAndroidDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /android/i.test(navigator.userAgent);
}

export function isIOSDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

async function lockLandscapeIfPossible(): Promise<void> {
  try {
    const orientation = screen.orientation as OrientationWithLock | undefined;
    if (!orientation?.lock) return;
    try {
      await orientation.lock('landscape-primary');
    } catch {
      await orientation.lock('landscape');
    }
  } catch {
    // Some browsers/WebViews disallow orientation lock — ignore gracefully.
  }
}

function unlockOrientationIfPossible(): void {
  try {
    const orientation = screen.orientation as OrientationWithLock | undefined;
    orientation?.unlock?.();
  } catch {
    // ignore
  }
}

/**
 * Attempts to enter immersive fullscreen (hiding Android Chrome's address bar
 * and navigation bar via navigationUI: 'hide') and lock landscape orientation.
 * Returns true if browser fullscreen succeeded, false otherwise.
 */
export async function enterFullscreen(lockLandscape = true): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  if (isFullscreenActive()) {
    if (lockLandscape) {
      await lockLandscapeIfPossible();
    }
    return true;
  }

  const el = document.documentElement as FullscreenElement;
  try {
    if (el.requestFullscreen) {
      await el.requestFullscreen({ navigationUI: 'hide' });
    } else if (el.webkitRequestFullscreen) {
      await el.webkitRequestFullscreen();
    } else if (el.mozRequestFullScreen) {
      await el.mozRequestFullScreen();
    } else if (el.msRequestFullscreen) {
      await el.msRequestFullscreen();
    } else {
      return false;
    }

    if (lockLandscape) {
      await lockLandscapeIfPossible();
    }
    // Nudge mobile browser viewport calculation after Chrome collapses the bar
    window.setTimeout(() => window.scrollTo(0, 1), 80);
    window.setTimeout(() => window.dispatchEvent(new Event('resize')), 180);
    return isFullscreenActive();
  } catch {
    return false;
  }
}

export async function exitFullscreen(): Promise<void> {
  if (typeof document === 'undefined') return;
  const doc = document as FullscreenDocument;
  unlockOrientationIfPossible();
  try {
    if (doc.fullscreenElement && doc.exitFullscreen) {
      await doc.exitFullscreen();
    } else if (doc.webkitFullscreenElement && doc.webkitExitFullscreen) {
      await doc.webkitExitFullscreen();
    } else if (doc.mozFullScreenElement && doc.mozCancelFullScreen) {
      await doc.mozCancelFullScreen();
    } else if (doc.msFullscreenElement && doc.msExitFullscreen) {
      await doc.msExitFullscreen();
    }
  } catch {
    // ignore
  }
}

export async function toggleFullscreen(lockLandscape = true): Promise<boolean> {
  if (isFullscreenActive() && !isStandalonePwa()) {
    await exitFullscreen();
    return false;
  }
  return enterFullscreen(lockLandscape);
}

export function onFullscreenChange(cb: (active: boolean) => void): () => void {
  const handle = () => cb(isFullscreenActive());
  document.addEventListener('fullscreenchange', handle);
  document.addEventListener('webkitfullscreenchange', handle);
  document.addEventListener('mozfullscreenchange', handle);
  document.addEventListener('MSFullscreenChange', handle);
  window.addEventListener('orientationchange', handle);
  return () => {
    document.removeEventListener('fullscreenchange', handle);
    document.removeEventListener('webkitfullscreenchange', handle);
    document.removeEventListener('mozfullscreenchange', handle);
    document.removeEventListener('MSFullscreenChange', handle);
    window.removeEventListener('orientationchange', handle);
  };
}
