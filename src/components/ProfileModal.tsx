import React, { useRef, useState } from 'react';
import { Camera, Trash2, User, X } from 'lucide-react';
import { ProgressionData } from '../shared/progression';
import { PlayerProfile, resizeAvatarFile } from '../shared/profile';

interface ProfileModalProps {
  open: boolean;
  profile: PlayerProfile;
  authEmail?: string;
  progression: ProgressionData;
  onSave: (next: PlayerProfile) => void;
  onClose: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  open,
  profile,
  authEmail,
  progression,
  onSave,
  onClose,
}) => {
  const [callsign, setCallsign] = useState(profile.callsign);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(profile.avatarUrl);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      const resized = await resizeAvatarFile(file);
      setAvatarUrl(resized);
    } catch (err) {
      setError((err as Error)?.message || 'Failed to process avatar.');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = callsign.trim().slice(0, 18);
    if (clean.length < 2) {
      setError('Callsign must be at least 2 characters.');
      return;
    }
    onSave({ callsign: clean, avatarUrl });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#0f1623] p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
          <div>
            <h2 className="font-display text-lg font-bold text-white">SOLDIER PROFILE</h2>
            {authEmail && <p className="text-[11px] text-slate-400">{authEmail}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/10 bg-[#090d16] p-1.5 text-slate-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Avatar Upload & Preview */}
          <div className="flex items-center gap-4 rounded-xl border border-white/10 bg-[#090d16] p-3">
            <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 border-amber-400/60 bg-[#111827]">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt="Player Avatar"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-slate-500">
                  <User className="h-8 w-8" />
                </div>
              )}
            </div>

            <div className="flex-1 space-y-1.5">
              <p className="text-xs font-semibold text-white">In-Game Character Face</p>
              <p className="text-[11px] text-slate-400">
                Your uploaded avatar appears directly on your soldier&apos;s face in multiplayer!
              </p>
              <div className="flex flex-wrap gap-2 pt-0.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-60"
                >
                  <Camera className="h-3.5 w-3.5" />
                  <span>{busy ? 'Processing...' : avatarUrl ? 'Change Photo' : 'Upload Photo'}</span>
                </button>
                {avatarUrl && (
                  <button
                    type="button"
                    onClick={() => setAvatarUrl(null)}
                    className="flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/15 px-2.5 py-1 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/25"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Remove</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Callsign */}
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-300">
              Soldier Callsign
            </label>
            <input
              type="text"
              value={callsign}
              onChange={(e) => setCallsign(e.target.value)}
              minLength={2}
              maxLength={18}
              required
              className="w-full rounded-lg border border-white/15 bg-[#090d16] px-3 py-2 text-sm text-white outline-none focus:border-amber-400"
            />
          </div>

          {/* Career Stats */}
          <div className="grid grid-cols-3 gap-2 rounded-xl border border-white/10 bg-[#090d16] p-2.5 text-center">
            <div>
              <p className="text-[10px] uppercase text-slate-400">Level</p>
              <p className="font-mono-num text-sm font-bold text-amber-400">{progression.level}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase text-slate-400">Kills</p>
              <p className="font-mono-num text-sm font-bold text-white">{progression.totalKills}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase text-slate-400">Wins</p>
              <p className="font-mono-num text-sm font-bold text-emerald-400">{progression.totalWins}</p>
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/15 px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-amber-500 px-5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
            >
              Save Profile
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
