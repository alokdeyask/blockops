import React from 'react';
import { MAP_LABELS, MapId } from '../shared/types';

interface MapPreviewThumbProps {
  mapId: MapId;
  className?: string;
}

/**
 * Lightweight SVG architectural thumbnail for each of the 8 voxel arenas —
 * renders instantaneously with zero network delay or missing image paths.
 */
export const MapPreviewThumb: React.FC<MapPreviewThumbProps> = ({
  mapId,
  className = 'h-16 w-full',
}) => {
  const meta = MAP_LABELS[mapId];
  return (
    <svg
      viewBox="0 0 120 56"
      preserveAspectRatio="xMidYMid slice"
      className={`rounded-lg border border-white/10 ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`sky_${mapId}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={meta.skyAccent} />
          <stop offset="100%" stopColor={meta.groundAccent} stopOpacity="0.45" />
        </linearGradient>
      </defs>
      <rect width="120" height="56" fill={`url(#sky_${mapId})`} />
      <rect x="0" y="38" width="120" height="18" fill={meta.groundAccent} fillOpacity="0.35" />

      {mapId === 'crossfire' && (
        <>
          <rect x="6" y="10" width="28" height="30" fill="#c9ad73" />
          <rect x="8" y="16" width="6" height="6" fill="#fde68a" />
          <rect x="20" y="16" width="6" height="6" fill="#1e293b" />
          <rect x="86" y="8" width="28" height="32" fill="#9e3a2b" />
          <rect x="92" y="15" width="6" height="6" fill="#1e293b" />
          <rect x="102" y="15" width="6" height="6" fill="#fde68a" />
          <polygon points="34,40 86,40 74,56 46,56" fill="#353a42" />
          <line x1="60" y1="42" x2="60" y2="54" stroke="#e5e7eb" strokeWidth="2" strokeDasharray="3,3" />
          <rect x="46" y="32" width="22" height="9" fill="#facc15" />
          <rect x="49" y="34" width="14" height="3.5" fill="#93c5fd" />
        </>
      )}
      {mapId === 'estate' && (
        <>
          <polygon points="0,38 120,26 120,56 0,56" fill="#3f7f29" />
          <rect x="34" y="12" width="52" height="20" fill="#5a3b22" />
          <polygon points="28,13 60,4 92,13" fill="#3b2615" />
          <rect x="74" y="5" width="7" height="12" fill="#64748b" />
          <rect x="44" y="18" width="6" height="6" fill="#fde68a" />
          <rect x="64" y="18" width="6" height="6" fill="#fde68a" />
          <polygon points="10,38 18,16 26,38" fill="#234d17" />
          <polygon points="96,36 104,14 112,36" fill="#234d17" />
          <rect x="0" y="44" width="120" height="12" fill="#0284c7" />
        </>
      )}
      {mapId === 'wasteland' && (
        <>
          <rect x="0" y="30" width="120" height="26" fill="#d4a72c" />
          <rect x="0" y="34" width="120" height="4" fill="#b8881e" />
          <rect x="38" y="26" width="44" height="14" fill="#64748b" />
          <rect x="48" y="31" width="24" height="9" fill="#0f172a" />
          <rect x="12" y="28" width="14" height="8" fill="#eab308" />
          <rect x="94" y="26" width="18" height="10" fill="#9e3a2b" />
          <circle cx="96" cy="11" r="6" fill="#fef08a" fillOpacity="0.85" />
        </>
      )}
      {mapId === 'overgrown' && (
        <>
          <rect x="0" y="32" width="120" height="10" fill="#4b7f36" />
          <rect x="0" y="42" width="120" height="14" fill="#0284c7" />
          <path d="M 28,44 Q 60,20 92,44" fill="#6b7280" stroke="#467032" strokeWidth="3" />
          <rect x="8" y="16" width="26" height="18" fill="#9e3a2b" />
          <rect x="8" y="14" width="28" height="5" fill="#2d631e" />
          <rect x="86" y="20" width="26" height="14" fill="#e2e8f0" />
          <rect x="92" y="28" width="10" height="6" fill="#dc2626" />
        </>
      )}
      {mapId === 'quarry' && (
        <>
          <polygon points="0,18 32,18 46,36 74,36 88,18 120,18 120,56 0,56" fill="#686d73" />
          <polygon points="0,28 24,28 38,44 82,44 96,28 120,28 120,56 0,56" fill="#4c5056" />
          <rect x="18" y="20" width="84" height="3.5" fill="#334155" />
          <rect x="44" y="34" width="24" height="10" fill="#facc15" />
          <rect x="46" y="41" width="6" height="5" fill="#0f172a" />
          <rect x="60" y="41" width="6" height="5" fill="#0f172a" />
          <rect x="90" y="10" width="24" height="12" fill="#586370" />
        </>
      )}
      {mapId === 'magma' && (
        <>
          <rect x="14" y="20" width="22" height="18" fill="#1f1b1a" />
          <rect x="84" y="20" width="22" height="18" fill="#1f1b1a" />
          <rect x="44" y="26" width="32" height="12" fill="#3b3230" />
          <rect x="0" y="42" width="120" height="6" fill="#f97316" />
          <rect x="57" y="16" width="6" height="10" fill="#fbbf24" />
        </>
      )}
      {mapId === 'snowbunker' && (
        <>
          <rect x="28" y="20" width="64" height="18" fill="#64748b" />
          <rect x="28" y="17" width="64" height="4" fill="#e2e8f0" />
          <rect x="52" y="28" width="16" height="10" fill="#0f172a" />
          <rect x="10" y="28" width="14" height="10" fill="#475569" />
          <rect x="96" y="28" width="14" height="10" fill="#475569" />
          <rect x="58" y="22" width="4" height="4" fill="#22d3ee" />
        </>
      )}
      {mapId === 'rooftops' && (
        <>
          <rect x="12" y="12" width="26" height="32" fill="#0f172a" />
          <rect x="12" y="12" width="26" height="2.5" fill="#22d3ee" />
          <rect x="82" y="12" width="26" height="32" fill="#0f172a" />
          <rect x="82" y="12" width="26" height="2.5" fill="#e879f9" />
          <rect x="38" y="22" width="44" height="3" fill="#475569" />
          <rect x="50" y="34" width="20" height="10" fill="#1e1b4b" />
          <rect x="58" y="30" width="4" height="4" fill="#22d3ee" />
        </>
      )}
      {mapId === 'desert' && (
        <>
          <rect x="24" y="16" width="8" height="22" fill="#c9ad73" />
          <rect x="56" y="16" width="8" height="22" fill="#c9ad73" />
          <rect x="88" y="16" width="8" height="22" fill="#c9ad73" />
          <rect x="20" y="12" width="80" height="5" fill="#dfc48a" />
          <circle cx="96" cy="10" r="6" fill="#fde68a" fillOpacity="0.85" />
        </>
      )}
      {mapId === 'cargo' && (
        <>
          <rect x="10" y="22" width="32" height="16" fill="#dc2626" />
          <rect x="10" y="11" width="24" height="11" fill="#2563eb" />
          <rect x="48" y="24" width="28" height="14" fill="#1d4ed8" />
          <rect x="82" y="20" width="28" height="18" fill="#b91c1c" />
          <line x1="18" y1="22" x2="18" y2="38" stroke="#7f1d1d" strokeWidth="1.5" />
          <line x1="26" y1="22" x2="26" y2="38" stroke="#7f1d1d" strokeWidth="1.5" />
        </>
      )}
      {mapId === 'outpost' && (
        <>
          <rect x="14" y="20" width="26" height="18" fill="#64748b" />
          <rect x="80" y="16" width="22" height="22" fill="#78350f" />
          <rect x="46" y="28" width="28" height="10" fill="#475569" />
          <rect x="58" y="22" width="4" height="6" fill="#fbbf24" />
        </>
      )}
      {mapId === 'canyon' && (
        <>
          <rect x="14" y="18" width="20" height="20" fill="#b09156" />
          <rect x="86" y="18" width="20" height="20" fill="#b09156" />
          <rect x="34" y="22" width="52" height="4" fill="#c9ad73" />
          <rect x="48" y="28" width="24" height="10" fill="#a1824a" />
        </>
      )}
      {mapId === 'frost' && (
        <>
          <rect x="20" y="22" width="26" height="16" fill="#94a3b8" />
          <rect x="20" y="19" width="26" height="3" fill="#e2e8f0" />
          <rect x="74" y="22" width="26" height="16" fill="#94a3b8" />
          <rect x="74" y="19" width="26" height="3" fill="#e2e8f0" />
          <rect x="48" y="26" width="24" height="12" fill="#38bdf8" />
        </>
      )}
      {mapId === 'town' && (
        <>
          <rect x="10" y="18" width="28" height="20" fill="#9e3a2b" />
          <rect x="8" y="15" width="32" height="4" fill="#c76238" />
          <rect x="82" y="18" width="28" height="20" fill="#dfd1b8" />
          <rect x="80" y="15" width="32" height="4" fill="#b8552f" />
          <rect x="38" y="34" width="44" height="6" fill="#353a42" />
          <rect x="52" y="28" width="16" height="7" fill="#e5b214" />
          <rect x="18" y="24" width="5" height="5" fill="#fde68a" />
          <rect x="94" y="24" width="5" height="5" fill="#fde68a" />
        </>
      )}
      {mapId === 'nukeblock' && (
        <>
          <rect x="8" y="16" width="28" height="22" fill="#528fb3" />
          <rect x="6" y="13" width="32" height="4" fill="#4e3422" />
          <rect x="84" y="16" width="28" height="22" fill="#dfd1b8" />
          <rect x="82" y="13" width="32" height="4" fill="#b8552f" />
          <rect x="42" y="26" width="24" height="12" fill="#facc15" />
          <rect x="45" y="28" width="18" height="4" fill="#93c5fd" />
          <rect x="70" y="30" width="12" height="8" fill="#dc2626" />
        </>
      )}
      {mapId === 'containers' && (
        <>
          <rect x="8" y="22" width="28" height="16" fill="#166534" />
          <rect x="8" y="11" width="22" height="11" fill="#eab308" />
          <rect x="42" y="24" width="28" height="14" fill="#dc2626" />
          <rect x="76" y="20" width="34" height="18" fill="#2563eb" />
          <rect x="82" y="10" width="24" height="10" fill="#15803d" />
        </>
      )}
      {mapId === 'rustoutpost' && (
        <>
          <rect x="50" y="8" width="20" height="30" fill="none" stroke="#474e59" strokeWidth="3" />
          <rect x="46" y="20" width="28" height="4" fill="#6b4432" />
          <rect x="48" y="10" width="24" height="3" fill="#6b4432" />
          <rect x="10" y="28" width="22" height="10" fill="#5a6472" />
          <rect x="88" y="28" width="22" height="10" fill="#5a6472" />
          <circle cx="94" cy="11" r="6" fill="#ffd499" fillOpacity="0.85" />
        </>
      )}
      {mapId === 'terminal' && (
        <>
          <rect x="8" y="14" width="46" height="24" fill="#e2e8f0" />
          <rect x="44" y="14" width="12" height="24" fill="#93c5fd" fillOpacity="0.8" />
          <rect x="64" y="24" width="44" height="12" fill="#f8fafc" />
          <rect x="72" y="27" width="26" height="4" fill="#38bdf8" />
          <rect x="80" y="17" width="8" height="7" fill="#cbd5e1" />
        </>
      )}
      {mapId === 'range' && (
        <>
          <rect x="48" y="12" width="24" height="26" fill="none" stroke="#78350f" strokeWidth="3" />
          <rect x="46" y="18" width="28" height="4" fill="#9e7444" />
          <rect x="16" y="24" width="12" height="14" fill="#a16207" />
          <rect x="19" y="27" width="6" height="6" fill="#ef4444" />
          <rect x="92" y="24" width="12" height="14" fill="#a16207" />
          <rect x="95" y="27" width="6" height="6" fill="#ef4444" />
        </>
      )}
      {mapId === 'raidvilla' && (
        <>
          <rect x="10" y="16" width="32" height="22" fill="#ebeae4" />
          <rect x="8" y="13" width="36" height="4" fill="#b8552f" />
          <rect x="78" y="16" width="32" height="22" fill="#ebeae4" />
          <rect x="76" y="13" width="36" height="4" fill="#b8552f" />
          <rect x="44" y="34" width="32" height="7" fill="#0ea5e9" />
          <rect x="54" y="26" width="12" height="6" fill="#dc2626" />
        </>
      )}
      {mapId === 'crashalley' && (
        <>
          <rect x="10" y="18" width="24" height="20" fill="#c9ad73" />
          <rect x="86" y="18" width="24" height="20" fill="#9e3a2b" />
          <rect x="42" y="26" width="32" height="10" fill="#474e59" />
          <rect x="70" y="24" width="12" height="4" fill="#474e59" />
          <line x1="36" y1="22" x2="72" y2="22" stroke="#1e293b" strokeWidth="2.5" />
          <circle cx="54" cy="29" r="3" fill="#f97316" />
        </>
      )}
      {mapId === 'highrise' && (
        <>
          <rect x="8" y="14" width="30" height="24" fill="#4f5866" />
          <rect x="34" y="18" width="4" height="16" fill="#93c5fd" />
          <rect x="82" y="14" width="30" height="24" fill="#4f5866" />
          <rect x="82" y="18" width="4" height="16" fill="#93c5fd" />
          <rect x="46" y="34" width="28" height="4" fill="#facc15" />
          <rect x="88" y="8" width="28" height="3" fill="#eab308" />
        </>
      )}
      {mapId === 'hijacked' && (
        <>
          <rect x="0" y="34" width="120" height="22" fill="#0284c7" />
          <rect x="14" y="28" width="92" height="10" fill="#f8fafc" />
          <rect x="26" y="18" width="22" height="10" fill="#ebeae4" />
          <rect x="72" y="18" width="22" height="10" fill="#ebeae4" />
          <rect x="52" y="26" width="16" height="4" fill="#38bdf8" />
          <rect x="34" y="8" width="3" height="10" fill="#f8fafc" />
        </>
      )}
    </svg>
  );
};
