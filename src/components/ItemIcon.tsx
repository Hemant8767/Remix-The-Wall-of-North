import React from 'react';
import type { ItemId } from '../game/types';

interface ItemIconProps {
  id: ItemId;
  className?: string;
}

export const ItemIcon: React.FC<ItemIconProps> = ({ id, className = 'w-8 h-8' }) => {
  switch (id) {
    case 'weapon':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <path d="M27 5L31 9L15 25L11 21L27 5Z" fill="#CBD5E1" stroke="#64748B" strokeWidth="1.5" />
          <path d="M27 5L31 9L24 16L22 14L27 5Z" fill="#F8FAFC" />
          <path d="M9 19L17 27" stroke="#D97706" strokeWidth="3" strokeLinecap="round" />
          <path d="M12 24L7 29" stroke="#78350F" strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="6.5" cy="29.5" r="2" fill="#F59E0B" />
        </svg>
      );
    case 'ironGreatsword':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <path d="M29 4L32 7L14 25L11 22L29 4Z" fill="#E2E8F0" stroke="#475569" strokeWidth="1.6" />
          <path d="M29 4L32 7L19 20L17 18L29 4Z" fill="#FFFFFF" opacity="0.7" />
          <path d="M8 18L18 28" stroke="#94A3B8" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M12 24L6 30" stroke="#451A03" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="6" cy="30" r="2.2" fill="#E2E8F0" />
        </svg>
      );
    case 'runeblade':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <path d="M29 4L32 7L14 25L11 22L29 4Z" fill="#7C3AED" stroke="#DDD6FE" strokeWidth="1.5" />
          <path d="M26 9L16 19" stroke="#38BDF8" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M8 18L18 28" stroke="#F59E0B" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M12 24L6 30" stroke="#1E1B4B" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="13" cy="23" r="2.1" fill="#38BDF8" />
        </svg>
      );
    case 'starterPickaxe':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <path d="M9 29L24 14" stroke="#78350F" strokeWidth="3.4" strokeLinecap="round" />
          <path d="M12 8C19 7 26 11 29 19L25 20C22 14 17 12 12 12L12 8Z" fill="#78716C" stroke="#D6D3D1" strokeWidth="1.4" />
        </svg>
      );
    case 'ironPickaxe':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <path d="M8 29L24 13" stroke="#92400E" strokeWidth="3.4" strokeLinecap="round" />
          <path d="M11 7C19 6 27 11 30 20L25.5 21C22.5 14 17 11.5 11 11.5L11 7Z" fill="#CBD5E1" stroke="#475569" strokeWidth="1.5" />
          <path d="M16 9.5C21 10 25 13 27 17" stroke="#F8FAFC" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'mythrilPickaxe':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <path d="M8 29L24 13" stroke="#7C2D12" strokeWidth="3.4" strokeLinecap="round" />
          <path d="M11 7C19 6 27 11 30 20L25.5 21C22.5 14 17 11.5 11 11.5L11 7Z" fill="#06B6D4" stroke="#CFFAFE" strokeWidth="1.6" />
          <circle cx="24" cy="13" r="2" fill="#FDE047" />
        </svg>
      );
    case 'wardenShield':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <path
            d="M18 4L29 8.5V17.5C29 24.5 24 29.5 18 32C12 29.5 7 24.5 7 17.5V8.5L18 4Z"
            fill="#475569"
            stroke="#CBD5E1"
            strokeWidth="2"
          />
          <path d="M18 8V27M11 15H25" stroke="#F59E0B" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case 'tonic':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <rect x="14" y="4" width="8" height="4" rx="1" fill="#92400E" />
          <rect x="15" y="8" width="6" height="4" fill="#CBD5E1" />
          <path d="M15 12L9 19V28C9 30.2 10.8 32 13 32H23C25.2 32 27 30.2 27 28V19L21 12H15Z" fill="#991B1B" stroke="#FCA5A5" strokeWidth="1.6" />
          <path d="M10.5 21H25.5V28C25.5 29.4 24.4 30.5 23 30.5H13C11.6 30.5 10.5 29.4 10.5 28V21Z" fill="#EF4444" />
          <circle cx="15" cy="24" r="1.5" fill="#FECACA" />
        </svg>
      );
    case 'elixir':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <rect x="15" y="4" width="6" height="4" rx="1" fill="#F59E0B" />
          <path d="M15 8H21V13L27 21C28.5 23 28 29 24 31H12C8 29 7.5 23 9 21L15 13V8Z" fill="#1D4ED8" stroke="#93C5FD" strokeWidth="1.6" />
          <path d="M10 23H26C25.5 27 24 29.5 22 30H14C12 29.5 10.5 27 10 23Z" fill="#38BDF8" />
          <circle cx="17" cy="20" r="1.5" fill="#E0F2FE" />
          <circle cx="20" cy="25" r="1.2" fill="#E0F2FE" />
        </svg>
      );
    case 'berry':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <path d="M18 6C21 6 24 8 24 11C21 11 18 9 18 6Z" fill="#22C55E" />
          <path d="M18 6C15 7 12 9 12 12C15 12 18 10 18 6Z" fill="#16A34A" />
          <circle cx="13" cy="20" r="5.5" fill="#E11D48" stroke="#FDA4AF" strokeWidth="1.2" />
          <circle cx="23" cy="20" r="5.5" fill="#BE123C" stroke="#FDA4AF" strokeWidth="1.2" />
          <circle cx="18" cy="26" r="5.5" fill="#F43F5E" stroke="#FECDD3" strokeWidth="1.2" />
          <circle cx="16.5" cy="24" r="1.3" fill="#FFF1F2" />
        </svg>
      );
    case 'candy':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <path d="M6 10L11 13L9 17L4 14L6 10Z" fill="#FBBF24" />
          <path d="M30 26L25 23L27 19L32 22L30 26Z" fill="#FBBF24" />
          <circle cx="18" cy="18" r="8.5" fill="#F59E0B" stroke="#FEF3C7" strokeWidth="1.6" />
          <path d="M13 15C15 12 20 12 22 15C24 18 21 23 17 22C14 21 14 17 17 16.5" stroke="#FEF3C7" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'wheat':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <path d="M11 31L26 7" stroke="#CA8A04" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M15 31L22 10" stroke="#EAB308" strokeWidth="2.2" strokeLinecap="round" />
          <ellipse cx="22" cy="11" rx="2.5" ry="4" transform="rotate(-35 22 11)" fill="#FACC15" />
          <ellipse cx="18" cy="16" rx="2.5" ry="4" transform="rotate(-35 18 16)" fill="#FDE047" />
          <ellipse cx="26" cy="15" rx="2.5" ry="4" transform="rotate(35 26 15)" fill="#EAB308" />
          <ellipse cx="22" cy="20" rx="2.5" ry="4" transform="rotate(35 22 20)" fill="#FACC15" />
          <path d="M11 24H19" stroke="#B45309" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'pumpkin':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <path d="M18 5C19 7 20 8 20 10H16C16 8 17 6 18 5Z" fill="#15803D" />
          <ellipse cx="12" cy="21" rx="6.5" ry="9.5" fill="#C2410C" />
          <ellipse cx="24" cy="21" rx="6.5" ry="9.5" fill="#C2410C" />
          <ellipse cx="18" cy="21" rx="6.5" ry="10" fill="#EA580C" stroke="#FDBA74" strokeWidth="1.2" />
          <path d="M15 14C14 18 14 24 15 28" stroke="#9A3412" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'wood':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="18" width="20" height="8" rx="2" fill="#78350F" stroke="#451A03" strokeWidth="1.4" />
          <rect x="10" y="10" width="20" height="8" rx="2" fill="#92400E" stroke="#451A03" strokeWidth="1.4" />
          <ellipse cx="29" cy="14" rx="2.6" ry="4" fill="#FDE68A" stroke="#78350F" strokeWidth="1.3" />
          <ellipse cx="25" cy="22" rx="2.6" ry="4" fill="#FDE68A" stroke="#78350F" strokeWidth="1.3" />
        </svg>
      );
    case 'stone':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <polygon points="8,12 18,6 28,12 28,24 18,30 8,24" fill="#78716C" stroke="#D6D3D1" strokeWidth="1.5" />
          <polygon points="8,12 18,17 28,12 18,6" fill="#A8A29E" />
          <polygon points="18,17 28,12 28,24 18,30" fill="#57534E" />
        </svg>
      );
    case 'grass':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <polygon points="8,12 18,6 28,12 28,24 18,30 8,24" fill="#7C4D2B" stroke="#D6D3D1" strokeWidth="1.4" />
          <polygon points="8,12 18,17 28,12 18,6" fill="#4ADE80" />
          <polygon points="8,12 18,17 18,21 8,16" fill="#22C55E" />
          <polygon points="18,17 28,12 28,16 18,21" fill="#16A34A" />
          <polygon points="18,21 28,16 28,24 18,30" fill="#5C361C" />
        </svg>
      );
    case 'dirt':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <polygon points="8,12 18,6 28,12 28,24 18,30 8,24" fill="#7C4D2B" stroke="#C29B78" strokeWidth="1.4" />
          <polygon points="8,12 18,17 28,12 18,6" fill="#9A6338" />
          <polygon points="18,17 28,12 28,24 18,30" fill="#5C361C" />
          <circle cx="13" cy="20" r="1.2" fill="#432410" />
          <circle cx="22" cy="22" r="1.3" fill="#432410" />
        </svg>
      );
    case 'iron':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <polygon points="6,22 14,13 30,13 24,22" fill="#CBD5E1" stroke="#475569" strokeWidth="1.4" />
          <polygon points="6,22 24,22 24,27 6,27" fill="#94A3B8" stroke="#475569" strokeWidth="1.4" />
          <polygon points="24,22 30,13 30,18 24,27" fill="#64748B" stroke="#475569" strokeWidth="1.4" />
          <path d="M14 16H24" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'herb':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <path d="M18 30V12" stroke="#15803D" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M18 22C11 22 7 17 8 11C14 11 18 15 18 22Z" fill="#22C55E" stroke="#86EFAC" strokeWidth="1.2" />
          <path d="M18 19C25 19 29 14 28 8C22 8 18 12 18 19Z" fill="#16A34A" stroke="#86EFAC" strokeWidth="1.2" />
          <circle cx="18" cy="10" r="2.6" fill="#F43F5E" />
        </svg>
      );
    case 'crystal':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <polygon points="18,4 27,14 22,31 14,31 9,14" fill="#0284C7" stroke="#BAE6FD" strokeWidth="1.6" />
          <polygon points="18,4 27,14 18,19 9,14" fill="#38BDF8" />
          <polygon points="18,19 27,14 22,31 18,31" fill="#0369A1" />
        </svg>
      );
    case 'hide':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <path d="M10 8H26L28 14L25 28H11L8 14L10 8Z" fill="#92400E" stroke="#D97706" strokeWidth="1.5" />
          <path d="M13 13H23M13 19H21" stroke="#FDE68A" strokeWidth="1.4" strokeLinecap="round" opacity="0.6" />
        </svg>
      );
    case 'signet':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <circle cx="18" cy="20" r="9" stroke="#F59E0B" strokeWidth="3.5" />
          <rect x="13" y="7" width="10" height="7" rx="1.5" fill="#DC2626" stroke="#FDE68A" strokeWidth="1.4" />
        </svg>
      );
    case 'dungeonKey':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <circle cx="12" cy="14" r="5.5" stroke="#A855F7" strokeWidth="3" fill="#1E1B4B" />
          <path d="M16 17L29 29M25 25L29 21M22 28L26 24" stroke="#E9D5FF" strokeWidth="2.8" strokeLinecap="round" />
        </svg>
      );
    case 'campfireKit':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <path d="M18 6C22 12 25 16 23 22C21 25 15 25 13 22C11 17 15 11 18 6Z" fill="#F97316" />
          <path d="M18 12C20 15 21 18 19.5 21C18.5 22.5 17 22.5 16.5 21C15.5 18 17 15 18 12Z" fill="#FDE047" />
          <rect x="7" y="24" width="22" height="5" rx="2" fill="#78350F" stroke="#451A03" strokeWidth="1.2" />
        </svg>
      );
    case 'torchKit':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <rect x="15.5" y="15" width="5" height="16" rx="1" fill="#78350F" />
          <rect x="13" y="13" width="10" height="4" rx="1" fill="#334155" />
          <path d="M18 4C21 7 22 10 20 13H16C14 10 15 7 18 4Z" fill="#F97316" />
          <circle cx="18" cy="10" r="2" fill="#FEF08A" />
        </svg>
      );
    case 'cabinKit':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <polygon points="18,5 32,16 4,16" fill="#9A3412" stroke="#FDBA74" strokeWidth="1.2" />
          <rect x="7" y="16" width="22" height="14" fill="#78350F" stroke="#D6D3D1" strokeWidth="1.2" />
          <rect x="15" y="21" width="6" height="9" fill="#451A03" />
          <rect x="9.5" y="19" width="4" height="4" fill="#FDE68A" />
          <rect x="22.5" y="19" width="4" height="4" fill="#FDE68A" />
        </svg>
      );
    case 'watchtowerKit':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <polygon points="18,4 28,12 8,12" fill="#7F1D1D" />
          <rect x="10" y="12" width="16" height="19" fill="#64748B" stroke="#CBD5E1" strokeWidth="1.2" />
          <rect x="16" y="16" width="4" height="5" fill="#FBBF24" />
          <rect x="15" y="24" width="6" height="7" fill="#1E293B" />
        </svg>
      );
    case 'shrineKit':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <rect x="7" y="26" width="22" height="5" rx="1" fill="#64748B" />
          <rect x="10" y="11" width="4" height="15" fill="#94A3B8" />
          <rect x="22" y="11" width="4" height="15" fill="#94A3B8" />
          <rect x="7" y="7" width="22" height="4" rx="1" fill="#F59E0B" />
          <polygon points="18,14 21,19 18,24 15,19" fill="#38BDF8" />
        </svg>
      );
    case 'dragonblade':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <path d="M29 4L32 7L14 25L11 22L29 4Z" fill="#F59E0B" stroke="#FEF08A" strokeWidth="1.6" />
          <path d="M27 8L15 20" stroke="#DC2626" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M8 18L18 28" stroke="#991B1B" strokeWidth="3.4" strokeLinecap="round" />
          <path d="M12 24L6 30" stroke="#1C1917" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="13" cy="23" r="2.3" fill="#FEF08A" />
        </svg>
      );
    case 'mythrilPlate':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <path
            d="M11 7L18 5L25 7L29 13L25 17V29H11V17L7 13L11 7Z"
            fill="#0EA5E9"
            stroke="#BAE6FD"
            strokeWidth="1.7"
          />
          <path d="M18 8V26M13 15H23" stroke="#E0F2FE" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'rawMeat':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <ellipse cx="18" cy="19" rx="11" ry="8" fill="#DC2626" stroke="#FCA5A5" strokeWidth="1.6" />
          <ellipse cx="16" cy="18" rx="6" ry="4" fill="#EF4444" />
          <circle cx="22" cy="19" r="2.6" fill="#FEF3C7" />
        </svg>
      );
    case 'cookedMeat':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <ellipse cx="18" cy="19" rx="11" ry="8" fill="#7C2D12" stroke="#FDBA74" strokeWidth="1.6" />
          <path d="M12 16L16 22M18 15L22 21" stroke="#451A03" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="23" cy="19" r="2.3" fill="#FEF3C7" />
        </svg>
      );
    case 'bread':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <path d="M7 22C7 14 12 10 18 10C24 10 29 14 29 22V25C29 27 27 28 25 28H11C9 28 7 27 7 25V22Z" fill="#D97706" stroke="#FDE68A" strokeWidth="1.5" />
          <path d="M13 14L15 19M19 13L21 18M24 15L25 19" stroke="#FEF3C7" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'bone':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <path d="M11 25L25 11" stroke="#F5F5F4" strokeWidth="5" strokeLinecap="round" />
          <circle cx="10" cy="23" r="3.2" fill="#E7E5E4" />
          <circle cx="13" cy="26" r="3.2" fill="#E7E5E4" />
          <circle cx="23" cy="10" r="3.2" fill="#E7E5E4" />
          <circle cx="26" cy="13" r="3.2" fill="#E7E5E4" />
        </svg>
      );
    case 'coal':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <polygon points="10,12 20,7 28,14 26,26 14,29 8,21" fill="#1C1917" stroke="#57534E" strokeWidth="1.6" />
          <polygon points="12,13 20,9 24,15 16,18" fill="#44403C" />
        </svg>
      );
    case 'goldOre':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <polygon points="7,22 14,12 29,12 23,22" fill="#FBBF24" stroke="#92400E" strokeWidth="1.4" />
          <polygon points="7,22 23,22 23,27 7,27" fill="#D97706" stroke="#92400E" strokeWidth="1.4" />
          <polygon points="23,22 29,12 29,18 23,27" fill="#B45309" stroke="#92400E" strokeWidth="1.4" />
        </svg>
      );
    case 'mythril':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <polygon points="18,4 28,14 24,30 12,30 8,14" fill="#06B6D4" stroke="#CFFAFE" strokeWidth="1.6" />
          <polygon points="18,4 28,14 18,20 8,14" fill="#67E8F9" />
          <polygon points="18,20 28,14 24,30 18,30" fill="#0891B2" />
        </svg>
      );
    case 'bridgeKit':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <path d="M4 22C11 16 25 16 32 22" stroke="#92400E" strokeWidth="4" strokeLinecap="round" />
          <path d="M5 18C12 12 24 12 31 18" stroke="#D97706" strokeWidth="1.6" strokeLinecap="round" />
          <rect x="9" y="21" width="3" height="9" fill="#57534E" />
          <rect x="24" y="21" width="3" height="9" fill="#57534E" />
        </svg>
      );
  }
};
