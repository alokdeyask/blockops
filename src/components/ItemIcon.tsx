import React from 'react';
import { SupplyDropType, WeaponId } from '../shared/types';

export type ItemIconId = WeaponId | SupplyDropType;

interface ItemIconProps {
  id: ItemIconId;
  className?: string;
}

/**
 * Crisp, zero-latency inline vector icons for every gun, medkit, shield cell,
 * and ammo crate — guarantees exact item visuals across world indicators,
 * pickup toasts, loadout slots, and offline PWA mode.
 */
export const ItemIcon: React.FC<ItemIconProps> = ({ id, className = 'h-6 w-6' }) => {
  switch (id) {
    case 'health':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-label="Medkit">
          <rect x="4" y="8" width="24" height="19" rx="3" fill="#f8fafc" stroke="#10b981" strokeWidth="2.5" />
          <path d="M11 8V6a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v2" stroke="#10b981" strokeWidth="2.5" strokeLinecap="round" />
          <rect x="14" y="12.5" width="4" height="10" rx="0.8" fill="#10b981" />
          <rect x="11" y="15.5" width="10" height="4" rx="0.8" fill="#10b981" />
        </svg>
      );
    case 'shield':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-label="Shield Cell">
          <path
            d="M16 3L5 7.5V15c0 7.2 4.8 12.2 11 14 6.2-1.8 11-6.8 11-14V7.5L16 3Z"
            fill="#0e7490"
            stroke="#22d3ee"
            strokeWidth="2.2"
          />
          <path
            d="M16 8l-6 2.5v4.3c0 4.2 2.7 7.1 6 8.3 3.3-1.2 6-4.1 6-8.3v-4.3L16 8Z"
            fill="#22d3ee"
            fillOpacity="0.45"
          />
          <path d="M17.2 10.5L13 16h3.2l-1.4 5.5L19 16h-3.2l1.4-5.5Z" fill="#ecfeff" />
        </svg>
      );
    case 'ammo':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-label="Ammo Crate">
          <rect x="4" y="11" width="24" height="16" rx="2.5" fill="#78350f" stroke="#f59e0b" strokeWidth="2.2" />
          <rect x="7" y="14" width="18" height="10" rx="1" fill="#451a03" />
          <rect x="10" y="15.5" width="2.8" height="7" rx="1" fill="#fbbf24" />
          <rect x="14.6" y="15.5" width="2.8" height="7" rx="1" fill="#fbbf24" />
          <rect x="19.2" y="15.5" width="2.8" height="7" rx="1" fill="#fbbf24" />
          <path d="M11 11V8a1.5 1.5 0 0 1 1.5-1.5h7A1.5 1.5 0 0 1 21 8v3" stroke="#f59e0b" strokeWidth="2" />
        </svg>
      );
    case 'weapon':
    case 'm4a1':
      return (
        <svg viewBox="0 0 40 24" fill="none" className={className} aria-label="M4A1 Tactical">
          <rect x="2" y="9" width="7" height="5" rx="1" fill="#475569" stroke="#e2e8f0" strokeWidth="1" />
          <rect x="9" y="8" width="16" height="6" rx="1" fill="#334155" stroke="#f59e0b" strokeWidth="1" />
          <rect x="15" y="5.5" width="5" height="2.5" rx="0.5" fill="#f59e0b" />
          <rect x="25" y="9.5" width="12" height="2.8" rx="0.5" fill="#cbd5e1" />
          <path d="M17 14L19 21H22L20.5 14" fill="#64748b" />
          <path d="M11.5 14L10.2 19.5H13L13.8 14" fill="#1e293b" stroke="#94a3b8" strokeWidth="0.8" />
        </svg>
      );
    case 'ak47':
      return (
        <svg viewBox="0 0 40 24" fill="none" className={className} aria-label="AK-47 Heavy">
          <path d="M2 10L9 8.5V14L2.5 15.5Z" fill="#92400e" stroke="#f59e0b" strokeWidth="0.8" />
          <rect x="9" y="8.2" width="15" height="5.5" rx="0.8" fill="#334155" stroke="#cbd5e1" strokeWidth="0.9" />
          <rect x="24" y="8.8" width="6" height="4.2" rx="0.6" fill="#b45309" />
          <rect x="30" y="9.6" width="8" height="2.5" fill="#cbd5e1" />
          <path d="M18.5 13.5C19.5 16.5 21 19 22.5 21.5L25 20.5C23.5 18 22.2 16 21.5 13.5Z" fill="#78350f" stroke="#f59e0b" strokeWidth="0.8" />
          <path d="M11.5 13.7L10 19.2H12.8L13.7 13.7" fill="#451a03" />
        </svg>
      );
    case 'mp5':
      return (
        <svg viewBox="0 0 40 24" fill="none" className={className} aria-label="MP5 SMG">
          <rect x="4" y="9" width="7" height="4.2" rx="0.8" fill="#475569" stroke="#cbd5e1" strokeWidth="0.8" />
          <rect x="11" y="7.5" width="15" height="6.2" rx="1" fill="#1e293b" stroke="#38bdf8" strokeWidth="1" />
          <rect x="26" y="9.2" width="7" height="2.8" fill="#94a3b8" />
          <path d="M20 13.7L21.5 20.5H24L22.5 13.7" fill="#334155" stroke="#38bdf8" strokeWidth="0.8" />
          <path d="M13 13.7L12 18.8H14.5L15.2 13.7" fill="#0f172a" />
        </svg>
      );
    case 'awp':
      return (
        <svg viewBox="0 0 40 24" fill="none" className={className} aria-label="AWP Sniper">
          <rect x="1.5" y="9.5" width="22" height="5" rx="1" fill="#15803d" stroke="#86efac" strokeWidth="0.9" />
          <rect x="12" y="5" width="11" height="3.2" rx="1" fill="#0f172a" stroke="#e2e8f0" strokeWidth="0.9" />
          <rect x="15" y="8" width="1.6" height="2" fill="#e2e8f0" />
          <rect x="19" y="8" width="1.6" height="2" fill="#e2e8f0" />
          <rect x="23.5" y="10.2" width="15" height="2.3" fill="#cbd5e1" />
          <rect x="37" y="9.6" width="2" height="3.5" fill="#94a3b8" />
          <rect x="14.5" y="14.5" width="4" height="4.5" rx="0.6" fill="#1e293b" />
        </svg>
      );
    case 'shotgun':
      return (
        <svg viewBox="0 0 40 24" fill="none" className={className} aria-label="M870 Breacher">
          <path d="M2 12L9.5 9.5V14.5L3 16.8Z" fill="#7c2d12" stroke="#fb923c" strokeWidth="0.9" />
          <rect x="9.5" y="8.8" width="12" height="5.2" rx="0.8" fill="#334155" stroke="#e2e8f0" strokeWidth="0.9" />
          <rect x="21.5" y="9.2" width="16" height="2.3" fill="#cbd5e1" />
          <rect x="21.5" y="12.2" width="13" height="2" fill="#64748b" />
          <rect x="24" y="11.8" width="6.5" height="3.4" rx="0.7" fill="#9a3412" stroke="#fb923c" strokeWidth="0.8" />
        </svg>
      );
    case 'pistol':
      return (
        <svg viewBox="0 0 40 24" fill="none" className={className} aria-label="G18 Tactical">
          <rect x="10" y="6.5" width="19" height="5.2" rx="1" fill="#334155" stroke="#e2e8f0" strokeWidth="1" />
          <rect x="10" y="11.7" width="14" height="2.5" rx="0.5" fill="#64748b" />
          <path d="M11 14L8.8 21H14L15.6 14Z" fill="#1e293b" stroke="#94a3b8" strokeWidth="0.9" />
          <rect x="25.5" y="5" width="2.2" height="1.6" fill="#f59e0b" />
        </svg>
      );
    case 'scarh':
      return (
        <svg viewBox="0 0 40 24" fill="none" className={className} aria-label="SCAR-H Tactical">
          <rect x="2" y="9" width="8" height="5.5" rx="0.8" fill="#c29b61" stroke="#fde68a" strokeWidth="0.9" />
          <rect x="10" y="7.8" width="16" height="6.2" rx="0.8" fill="#a8844c" stroke="#fef3c7" strokeWidth="0.9" />
          <rect x="15" y="5.5" width="6" height="2.4" rx="0.5" fill="#1e293b" />
          <rect x="26" y="9.4" width="12" height="2.6" fill="#cbd5e1" />
          <rect x="18" y="14" width="4" height="6.2" rx="0.6" fill="#785a2e" />
          <path d="M12.5 14L11.2 19.5H14L14.8 14" fill="#1e293b" />
        </svg>
      );
    case 'vector':
      return (
        <svg viewBox="0 0 40 24" fill="none" className={className} aria-label="KRISS Vector SMG">
          <rect x="5" y="9" width="6" height="4" rx="0.6" fill="#334155" stroke="#cbd5e1" strokeWidth="0.8" />
          <rect x="11" y="7.5" width="16" height="7" rx="0.8" fill="#c29b61" stroke="#f59e0b" strokeWidth="0.9" />
          <rect x="18" y="14.5" width="5" height="4" rx="0.5" fill="#1e293b" />
          <path d="M21 14.5L23.5 21H26L23.8 14.5Z" fill="#475569" stroke="#cbd5e1" strokeWidth="0.7" />
          <rect x="27" y="9.2" width="6" height="2.6" fill="#94a3b8" />
          <path d="M13 14.5L11.8 19.5H14.5L15.4 14.5" fill="#1e293b" />
        </svg>
      );
    case 'm249':
      return (
        <svg viewBox="0 0 40 24" fill="none" className={className} aria-label="M249 SAW LMG">
          <rect x="1.5" y="9.2" width="7" height="5.2" rx="0.8" fill="#334155" stroke="#cbd5e1" strokeWidth="0.8" />
          <rect x="8.5" y="7.5" width="18" height="6.8" rx="0.8" fill="#3f6212" stroke="#bef264" strokeWidth="0.9" />
          <rect x="26.5" y="9.4" width="12" height="2.8" fill="#cbd5e1" />
          <rect x="16" y="14.3" width="7.8" height="6.8" rx="1" fill="#4d7c0f" stroke="#facc15" strokeWidth="0.9" />
          <path d="M31 12.2L29 19M31 12.2L33 19" stroke="#94a3b8" strokeWidth="1.2" strokeLinecap="round" />
          <rect x="13" y="5.6" width="5" height="2" rx="0.5" fill="#1e293b" />
        </svg>
      );
    case 'deagle':
      return (
        <svg viewBox="0 0 40 24" fill="none" className={className} aria-label="Desert Eagle .50">
          <rect x="9" y="5.5" width="22" height="6.2" rx="0.8" fill="#cbd5e1" stroke="#f8fafc" strokeWidth="1" />
          <rect x="11" y="11.7" width="16" height="2.8" rx="0.4" fill="#64748b" />
          <path d="M10.5 14.5L8 21.5H14.5L16.2 14.5Z" fill="#0f172a" stroke="#94a3b8" strokeWidth="0.9" />
          <rect x="28" y="4.2" width="2.4" height="1.6" fill="#f59e0b" />
        </svg>
      );
    case 'm16':
      return (
        <svg viewBox="0 0 40 24" fill="none" className={className} aria-label="M16A4 Burst">
          <rect x="2" y="9" width="7" height="5" rx="0.8" fill="#1e293b" stroke="#cbd5e1" strokeWidth="0.9" />
          <rect x="9" y="8" width="17" height="5.5" rx="0.8" fill="#334155" stroke="#94a3b8" strokeWidth="0.9" />
          <rect x="13" y="5" width="9" height="3" rx="0.6" fill="#0f172a" stroke="#f59e0b" strokeWidth="0.8" />
          <rect x="26" y="9.4" width="12.5" height="2.4" fill="#cbd5e1" />
          <path d="M18 13.5L20 20.5H22.6L21 13.5" fill="#475569" />
          <path d="M12 13.5L10.6 19.5H13.4L14.2 13.5" fill="#0f172a" />
        </svg>
      );
    case 'famas':
      return (
        <svg viewBox="0 0 40 24" fill="none" className={className} aria-label="FAMAS G2">
          <rect x="5" y="8" width="21" height="6.2" rx="0.9" fill="#1e293b" stroke="#cbd5e1" strokeWidth="0.9" />
          <rect x="10" y="4.8" width="13" height="3.2" rx="0.6" fill="#0f172a" stroke="#f59e0b" strokeWidth="0.8" />
          <rect x="26" y="9.5" width="11" height="2.6" fill="#94a3b8" />
          <rect x="9.5" y="14.2" width="4.2" height="6.5" rx="0.5" fill="#475569" />
          <path d="M18.5 14.2L17.4 19.5H20.2L20.8 14.2" fill="#0f172a" />
        </svg>
      );
    case 'aug':
      return (
        <svg viewBox="0 0 40 24" fill="none" className={className} aria-label="AUG A3 Optic">
          <rect x="4" y="8.2" width="22" height="6" rx="0.9" fill="#2b4f2f" stroke="#86efac" strokeWidth="0.9" />
          <rect x="13" y="4.6" width="10" height="3.2" rx="1" fill="#1e293b" stroke="#4ade80" strokeWidth="0.8" />
          <rect x="26" y="9.6" width="11.5" height="2.4" fill="#cbd5e1" />
          <rect x="9.5" y="14.2" width="4" height="6.2" rx="0.6" fill="#14532d" />
          <path d="M19 14.2L18 19.5H20.6L21.4 14.2" fill="#1e293b" />
        </svg>
      );
    case 'hk416':
      return (
        <svg viewBox="0 0 40 24" fill="none" className={className} aria-label="HK416 Ops">
          <rect x="2.5" y="9" width="7" height="5" rx="0.8" fill="#1e293b" stroke="#cbd5e1" strokeWidth="0.8" />
          <rect x="9.5" y="8" width="17" height="5.8" rx="0.8" fill="#475569" stroke="#38bdf8" strokeWidth="0.9" />
          <rect x="14.5" y="5.4" width="5.5" height="2.6" rx="0.5" fill="#0f172a" stroke="#22c55e" strokeWidth="0.8" />
          <rect x="26.5" y="9.3" width="11" height="2.8" fill="#e2e8f0" />
          <path d="M18 13.8L19.8 20.6H22.4L20.8 13.8" fill="#64748b" />
          <path d="M12 13.8L10.8 19.5H13.5L14.2 13.8" fill="#0f172a" />
        </svg>
      );
    case 'grau':
      return (
        <svg viewBox="0 0 40 24" fill="none" className={className} aria-label="Grau 5.56">
          <rect x="3" y="9.2" width="6.5" height="4.8" rx="0.8" fill="#b8945e" stroke="#fde68a" strokeWidth="0.8" />
          <rect x="9.5" y="8.2" width="16.5" height="5.6" rx="0.8" fill="#9c7a49" stroke="#e2e8f0" strokeWidth="0.9" />
          <rect x="26" y="9.4" width="11.5" height="2.4" fill="#cbd5e1" />
          <path d="M18 13.8L19.6 20.4H22.2L20.8 13.8" fill="#64748b" />
          <path d="M12 13.8L10.8 19.5H13.5L14.2 13.8" fill="#1e293b" />
        </svg>
      );
    case 'p90':
      return (
        <svg viewBox="0 0 40 24" fill="none" className={className} aria-label="FN P90">
          <rect x="6" y="8" width="24" height="7" rx="1.6" fill="#1e293b" stroke="#94a3b8" strokeWidth="0.9" />
          <rect x="10" y="6" width="18" height="2.6" rx="0.6" fill="#67e8f9" fillOpacity="0.4" stroke="#facc15" strokeWidth="0.8" />
          <rect x="30" y="10" width="5" height="2.6" fill="#cbd5e1" />
          <rect x="14" y="12" width="6" height="2.5" rx="0.5" fill="#0f172a" />
          <path d="M10.5 15L9.5 19.5H13L14 15" fill="#0f172a" />
        </svg>
      );
    case 'mp7':
      return (
        <svg viewBox="0 0 40 24" fill="none" className={className} aria-label="MP7 Laser SMG">
          <rect x="6" y="9.5" width="5" height="3.2" fill="#475569" />
          <rect x="11" y="7.5" width="15" height="6.2" rx="0.9" fill="#334155" stroke="#22c55e" strokeWidth="0.9" />
          <rect x="26" y="9.2" width="7.5" height="2.5" fill="#cbd5e1" />
          <rect x="15" y="5.2" width="5" height="2.3" rx="0.5" fill="#0f172a" />
          <rect x="16.5" y="13.7" width="3.5" height="7" rx="0.5" fill="#0f172a" />
          <rect x="22.5" y="13.7" width="2.4" height="4.8" rx="0.5" fill="#64748b" />
        </svg>
      );
    case 'uzi':
      return (
        <svg viewBox="0 0 40 24" fill="none" className={className} aria-label="Mini UZI">
          <rect x="10" y="7.5" width="15" height="6.2" rx="0.8" fill="#1e293b" stroke="#cbd5e1" strokeWidth="0.9" />
          <rect x="25" y="9.3" width="7" height="2.4" fill="#94a3b8" />
          <rect x="15.5" y="13.7" width="4" height="7.4" rx="0.4" fill="#334155" stroke="#f59e0b" strokeWidth="0.8" />
          <rect x="21.5" y="13.7" width="3" height="3.8" rx="0.4" fill="#0f172a" />
        </svg>
      );
    case 'bizon':
      return (
        <svg viewBox="0 0 40 24" fill="none" className={className} aria-label="PP-19 Bizon">
          <rect x="4" y="9.2" width="6" height="4" rx="0.7" fill="#334155" />
          <rect x="10" y="7.8" width="16" height="5.5" rx="0.8" fill="#1e293b" stroke="#94a3b8" strokeWidth="0.9" />
          <rect x="16" y="13.4" width="13.5" height="4.2" rx="2" fill="#475569" stroke="#f59e0b" strokeWidth="0.8" />
          <rect x="26" y="9.2" width="9" height="2.5" fill="#cbd5e1" />
          <path d="M12 13.3L10.8 19.6H13.5L14.2 13.3" fill="#0f172a" />
        </svg>
      );
    case 'spas12':
      return (
        <svg viewBox="0 0 40 24" fill="none" className={className} aria-label="SPAS-12 Combat">
          <rect x="2.5" y="8.5" width="8" height="3.6" rx="0.6" fill="#334155" stroke="#cbd5e1" strokeWidth="0.8" />
          <rect x="10.5" y="8" width="13" height="5.5" rx="0.8" fill="#1e293b" stroke="#f8fafc" strokeWidth="0.9" />
          <rect x="23.5" y="8.5" width="14" height="3.2" fill="#64748b" />
          <rect x="23.5" y="12" width="11" height="2.4" fill="#0f172a" />
          <path d="M11 13.5L9.8 19.6H12.5L13.2 13.5" fill="#0f172a" />
        </svg>
      );
    case 'aa12':
      return (
        <svg viewBox="0 0 40 24" fill="none" className={className} aria-label="AA-12 Auto Drum">
          <rect x="3" y="8" width="23" height="6.4" rx="0.8" fill="#1e293b" stroke="#fb923c" strokeWidth="0.9" />
          <rect x="26" y="9.2" width="10" height="3.4" fill="#94a3b8" />
          <circle cx="21" cy="17.2" r="4.6" fill="#334155" stroke="#fb923c" strokeWidth="0.9" />
          <path d="M12.5 14.4L11.5 19.8H14L14.8 14.4" fill="#0f172a" />
        </svg>
      );
    case 'doublebarrel':
      return (
        <svg viewBox="0 0 40 24" fill="none" className={className} aria-label="725 Double Barrel">
          <path d="M2 12L10 9.6V14.8L3 17.2Z" fill="#7c2d12" stroke="#fbbf24" strokeWidth="0.8" />
          <rect x="10" y="9" width="8" height="4.8" rx="0.6" fill="#94a3b8" stroke="#f8fafc" strokeWidth="0.8" />
          <rect x="18" y="8.8" width="19" height="2.3" fill="#475569" />
          <rect x="18" y="11.2" width="19" height="2.3" fill="#334155" />
        </svg>
      );
    case 'kar98k':
      return (
        <svg viewBox="0 0 40 24" fill="none" className={className} aria-label="Kar98k Marksman">
          <rect x="1.5" y="10" width="24" height="4.2" rx="0.9" fill="#7a4419" stroke="#fde68a" strokeWidth="0.8" />
          <rect x="13" y="5.5" width="10" height="3" rx="0.9" fill="#0f172a" stroke="#e2e8f0" strokeWidth="0.8" />
          <rect x="25.5" y="10.4" width="13" height="2.1" fill="#cbd5e1" />
        </svg>
      );
    case 'barrett':
      return (
        <svg viewBox="0 0 40 24" fill="none" className={className} aria-label="Barrett .50 Cal">
          <rect x="1.5" y="9" width="21" height="5.5" rx="0.8" fill="#1e293b" stroke="#f8fafc" strokeWidth="0.9" />
          <rect x="10" y="4.5" width="12" height="3.4" rx="1" fill="#0f172a" stroke="#38bdf8" strokeWidth="0.9" />
          <rect x="22.5" y="9.8" width="14" height="2.8" fill="#cbd5e1" />
          <rect x="35.5" y="8.6" width="3.5" height="5.2" rx="0.5" fill="#94a3b8" />
          <rect x="13.5" y="14.5" width="5.2" height="5.2" rx="0.5" fill="#334155" />
        </svg>
      );
    case 'sks':
      return (
        <svg viewBox="0 0 40 24" fill="none" className={className} aria-label="SKS Tactical DMR">
          <rect x="2" y="9.8" width="22" height="4.4" rx="0.8" fill="#854d0e" stroke="#fbbf24" strokeWidth="0.8" />
          <rect x="12" y="5.8" width="9" height="2.8" rx="0.8" fill="#1e293b" stroke="#e2e8f0" strokeWidth="0.8" />
          <rect x="24" y="10.2" width="13.5" height="2.2" fill="#cbd5e1" />
          <path d="M18 14.2L19.4 19.2H22L20.8 14.2" fill="#334155" />
        </svg>
      );
    case 'pkm':
      return (
        <svg viewBox="0 0 40 24" fill="none" className={className} aria-label="PKM Heavy LMG">
          <path d="M2 10L9 9V14.5L2.5 16Z" fill="#7a4419" />
          <rect x="9" y="7.5" width="18" height="6.8" rx="0.8" fill="#3f5a20" stroke="#bef264" strokeWidth="0.9" />
          <rect x="27" y="9.4" width="11.5" height="2.8" fill="#cbd5e1" />
          <rect x="16.5" y="14.3" width="8.5" height="7" rx="0.8" fill="#365314" stroke="#facc15" strokeWidth="0.9" />
          <path d="M31 12.2L29 19M31 12.2L33 19" stroke="#cbd5e1" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      );
    case 'rpd':
      return (
        <svg viewBox="0 0 40 24" fill="none" className={className} aria-label="RPD Drum LMG">
          <path d="M2 10L9 9V14.2L2.5 15.8Z" fill="#854d0e" />
          <rect x="9" y="8" width="17" height="6" rx="0.8" fill="#334155" stroke="#cbd5e1" strokeWidth="0.9" />
          <rect x="26" y="9.4" width="11.5" height="2.5" fill="#94a3b8" />
          <circle cx="19" cy="17.2" r="4.3" fill="#3f6212" stroke="#facc15" strokeWidth="0.9" />
        </svg>
      );
    case 'rpg7':
      return (
        <svg viewBox="0 0 40 24" fill="none" className={className} aria-label="RPG-7 Launcher">
          <rect x="3" y="9.8" width="24" height="4.8" rx="1" fill="#364d2b" stroke="#86efac" strokeWidth="0.9" />
          <rect x="12" y="9.2" width="10" height="6" rx="0.6" fill="#7a4419" />
          <path d="M27 10L32 7.5L38.5 12.2L32 16.8L27 14.2Z" fill="#4d7c0f" stroke="#facc15" strokeWidth="0.9" />
          <rect x="14" y="15.2" width="2.8" height="5.2" rx="0.4" fill="#5c3a21" />
          <rect x="20.5" y="15.2" width="2.8" height="4.5" rx="0.4" fill="#5c3a21" />
        </svg>
      );
    case 'crossbow':
      return (
        <svg viewBox="0 0 40 24" fill="none" className={className} aria-label="Tactical Crossbow">
          <rect x="4" y="10.2" width="28" height="3.8" rx="0.8" fill="#1e293b" stroke="#4ade80" strokeWidth="0.9" />
          <path d="M26 4L30 12L26 20" stroke="#94a3b8" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <line x1="26" y1="4.5" x2="18" y2="12" stroke="#e2e8f0" strokeWidth="1" />
          <line x1="26" y1="19.5" x2="18" y2="12" stroke="#e2e8f0" strokeWidth="1" />
          <path d="M32 12L37.5 10V14Z" fill="#22ff66" />
        </svg>
      );
    case 'glock18':
      return (
        <svg viewBox="0 0 40 24" fill="none" className={className} aria-label="Glock 18 Auto">
          <rect x="10" y="6" width="19" height="5" rx="0.8" fill="#1e293b" stroke="#38bdf8" strokeWidth="1" />
          <rect x="10" y="11" width="14" height="2.4" fill="#475569" />
          <path d="M11 13.4L8.2 22H13.4L15.4 13.4Z" fill="#0f172a" stroke="#38bdf8" strokeWidth="0.9" />
          <rect x="25.5" y="4.5" width="2.2" height="1.5" fill="#f59e0b" />
        </svg>
      );
    case 'magnum':
      return (
        <svg viewBox="0 0 40 24" fill="none" className={className} aria-label=".357 Magnum">
          <rect x="11" y="6.8" width="22" height="4.4" rx="0.6" fill="#d4dce6" stroke="#f8fafc" strokeWidth="0.9" />
          <rect x="12.5" y="10.8" width="7" height="4.8" rx="1" fill="#64748b" stroke="#e2e8f0" strokeWidth="0.8" />
          <path d="M11 14L7.8 21.2H12.8L14.5 14Z" fill="#522c12" stroke="#fbbf24" strokeWidth="0.8" />
        </svg>
      );
    case 'plasma':
      return (
        <svg viewBox="0 0 40 24" fill="none" className={className} aria-label="X-9 Plasma Pulse">
          <rect x="3" y="8.5" width="9" height="5.8" rx="1.2" fill="#1e293b" stroke="#22d3ee" strokeWidth="1" />
          <rect x="12" y="7" width="17" height="8" rx="1.5" fill="#0f172a" stroke="#22d3ee" strokeWidth="1.2" />
          <rect x="15" y="9.5" width="12" height="3" rx="1" fill="#22d3ee" />
          <rect x="29" y="9" width="8.5" height="4" rx="1" fill="#0891b2" stroke="#a5f3fc" strokeWidth="0.9" />
          <path d="M14 15L12.5 20H15.8L16.8 15" fill="#164e63" stroke="#22d3ee" strokeWidth="0.8" />
        </svg>
      );
  }
};

export function supplyDropLabel(type: SupplyDropType, weaponName?: string): string {
  if (type === 'health') return 'MEDKIT +90 HP';
  if (type === 'shield') return 'SHIELD +65';
  if (type === 'ammo') return 'FULL AMMO CRATE';
  return weaponName ? `${weaponName.toUpperCase()}` : 'WEAPON DROP';
}
