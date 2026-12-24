export interface PlayerProfile {
  callsign: string;
  avatarUrl: string | null;
}

const PROFILE_STORAGE_KEY = 'blockops_profile_v1';

export function loadProfile(fallbackCallsign = 'Soldier'): PlayerProfile {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) {
      return { callsign: fallbackCallsign, avatarUrl: null };
    }
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    const callsign =
      typeof parsed.callsign === 'string' && parsed.callsign.trim()
        ? parsed.callsign.trim().slice(0, 18)
        : fallbackCallsign;
    const avatarUrl =
      typeof parsed.avatarUrl === 'string' &&
      /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(parsed.avatarUrl) &&
      parsed.avatarUrl.length <= 8192
        ? parsed.avatarUrl
        : null;
    return { callsign, avatarUrl };
  } catch {
    return { callsign: fallbackCallsign, avatarUrl: null };
  }
}

export function saveProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Center-crops an uploaded image to 64x64 JPEG data URL (< 6 KB) so it fits
 * cleanly inside WebSocket state broadcasts and renders crisply on voxel heads.
 */
export function resizeAvatarFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file (PNG, JPG, or WebP).'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid or corrupted image file.'));
      img.onload = () => {
        const size = 64;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas not supported.'));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

        let dataUrl = canvas.toDataURL('image/jpeg', 0.72);
        if (dataUrl.length > 7800) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.5);
        }
        if (dataUrl.length > 8192) {
          reject(new Error('Avatar image is too large even after compression.'));
          return;
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
