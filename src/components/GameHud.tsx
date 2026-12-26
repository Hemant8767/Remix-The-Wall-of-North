import React, { useState } from 'react';
import {
  Activity,
  Backpack,
  BookOpen,
  Brain,
  Camera,
  Cloud,
  CloudRain,
  Compass,
  DoorOpen,
  Eye,
  EyeOff,
  Hammer,
  Keyboard,
  Moon,
  Navigation,
  Orbit,
  PawPrint,
  Pickaxe,
  RotateCw,
  ScrollText,
  Shield,
  SlidersHorizontal,
  Smartphone,
  Snowflake,
  Sparkles,
  Sun,
  Sunset,
  Trash2,
  Utensils,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import { gameAudio, type AudioMixSettings } from '../game/audio';
import {
  computeCompassBearing,
  computeHeadingDegrees,
  normalizeRelativeAngle,
} from '../game/mapMarkerRules';
import { needsHighTierReleaseWarning } from '../game/petSystem';
import type { HudSnapshot, ModalTab, PetCommand, SkillId } from '../game/types';
import { QuickHotbar } from './QuickHotbar';

const COMPASS_CARDINALS: ReadonlyArray<{ label: string; deg: number; major: boolean }> = [
  { label: 'N', deg: 0, major: true },
  { label: 'NE', deg: 45, major: false },
  { label: 'E', deg: 90, major: true },
  { label: 'SE', deg: 135, major: false },
  { label: 'S', deg: 180, major: true },
  { label: 'SW', deg: 225, major: false },
  { label: 'W', deg: 270, major: true },
  { label: 'NW', deg: 315, major: false },
];

interface GameHudProps {
  hud: HudSnapshot;
  hudHidden: boolean;
  muted: boolean;
  toast: string | null;
  minimapRef: React.RefObject<HTMLCanvasElement | null>;
  onSwitchHero: () => void;
  onToggleHorse: () => void;
  onCycleAtmosphere: () => void;
  onToggleCamera: () => void;
  onToggleFreeLook: () => void;
  onExitLocation: () => void;
  onToggleMute: () => void;
  onToggleHud: () => void;
  onOpenModal: (tab: ModalTab) => void;
  onTriggerInteract: () => void;
  onPlaceBuild: () => void;
  onEatFood: () => void;
  onToggleSprint: () => void;
  onCycleMinimapZoom: () => void;
  onMine: () => void;
  onRemovePlacedBlock?: () => void;
  onSelectHotbarSlot: (index: number) => void;
  onSwapHands: () => void;
  onTriggerOffHand: () => void;
  onTriggerBothHands: () => void;
  onOpenMilestoneOffer: () => void;
  onCastSkill: () => void;
  onUseSkill: (skillId: SkillId) => void;
  inputMode?: 'auto' | 'touch' | 'desktop';
  showTouchControls?: boolean;
  hudIdle?: boolean;
  onCycleInputMode?: () => void;
  mobileOrientation?: 'portrait' | 'landscape';
  onToggleMobileOrientation?: () => void;
  onHudActivity?: () => void;
  onTogglePerfProfiler?: (enabled: boolean) => void;
  onPetCompanion?: (petId: string) => void;
  onCommandPets?: (cmd: PetCommand, petId?: string) => void;
  onReleasePet?: (petId: string) => void;
  onDodge?: () => void;
  onBlockHoldChange?: (held: boolean) => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  hudHidden,
  muted,
  toast,
  minimapRef,
  onSwitchHero: _onSwitchHero,
  onToggleHorse,
  onCycleAtmosphere,
  onToggleCamera,
  onToggleFreeLook,
  onExitLocation,
  onToggleMute,
  onToggleHud,
  onOpenModal,
  onTriggerInteract,
  onPlaceBuild,
  onEatFood,
  onToggleSprint,
  onCycleMinimapZoom,
  onMine,
  onRemovePlacedBlock,
  onSelectHotbarSlot,
  onSwapHands,
  onTriggerOffHand,
  onTriggerBothHands,
  onOpenMilestoneOffer,
  onCastSkill,
  onUseSkill,
  inputMode = 'auto',
  showTouchControls = false,
  hudIdle = false,
  onCycleInputMode,
  mobileOrientation = 'portrait',
  onToggleMobileOrientation,
  onHudActivity,
  onTogglePerfProfiler,
  onPetCompanion,
  onCommandPets,
  onReleasePet,
  onDodge,
  onBlockHoldChange,
}) => {
  const [showPerfStats, setShowPerfStats] = useState(false);
  const [showAudioMixer, setShowAudioMixer] = useState(false);
  const [showPetPanel, setShowPetPanel] = useState(false);
  const [confirmReleaseId, setConfirmReleaseId] = useState<string | null>(null);
  const [audioMix, setAudioMix] = useState<AudioMixSettings>(() => gameAudio.getAudioMix());
  void _onSwitchHero;
  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const hungerPct = Math.max(0, Math.min(100, (hud.hunger / Math.max(1, hud.maxHunger)) * 100));
  const oxygenPct = Math.max(0, Math.min(100, (hud.oxygen / Math.max(1, hud.maxOxygen)) * 100));
  const xpPct = Math.max(0, Math.min(100, (hud.xp / Math.max(1, hud.xpToNext)) * 100));
  const foodCount =
    (hud.itemCounts.cookedMeat ?? 0) +
    (hud.itemCounts.bread ?? 0) +
    (hud.itemCounts.berry ?? 0) +
    (hud.itemCounts.pumpkin ?? 0) +
    (hud.itemCounts.rawMeat ?? 0);

  const AtmoIcon = hud.atmoIcon === 'day' ? Sun : hud.atmoIcon === 'dusk' ? Sunset : Moon;
  const WeatherIcon =
    hud.weather.kind === 'snowstorm' || hud.weather.kind === 'snowfall'
      ? Snowflake
      : hud.weather.kind === 'thunderstorm'
        ? Zap
        : hud.weather.kind === 'rain'
          ? CloudRain
          : hud.weather.kind === 'sandstorm' || hud.weather.kind === 'breeze'
            ? Wind
            : hud.weather.kind === 'overcast'
              ? Cloud
              : Sun;
  const isStormActive =
    hud.locationMode === 'world' &&
    (hud.weather.kind === 'snowstorm' || hud.weather.kind === 'sandstorm' || hud.weather.kind === 'thunderstorm');
  const bossPct =
    hud.activeDungeon && hud.activeDungeon.bossMaxHp > 0
      ? Math.max(0, Math.min(100, (hud.activeDungeon.bossHp / hud.activeDungeon.bossMaxHp) * 100))
      : 0;
  const headingDeg = computeHeadingDegrees(hud.playerYaw);
  const waypointBearing = hud.activeWaypoint
    ? computeCompassBearing(hud.playerX, hud.playerZ, hud.activeWaypoint.x, hud.activeWaypoint.z)
    : null;
  const waypointRelDeg = waypointBearing ? normalizeRelativeAngle(waypointBearing.deg, headingDeg) : null;
  const waypointCompassPct =
    waypointRelDeg !== null ? Math.max(5, Math.min(95, 50 + (waypointRelDeg / 90) * 50)) : 50;
  const waypointOffAxis = waypointRelDeg !== null && Math.abs(waypointRelDeg) > 90;
  const combat = hud.combat;
  const isLowHp = hud.hp > 0 && hpPct <= 30;
  const isCriticalHp = hud.hp > 0 && hpPct <= 15;
  const staminaPct = combat
    ? Math.max(0, Math.min(100, (combat.stamina / Math.max(1, combat.maxStamina)) * 100))
    : 100;
  const showCombatStrip = Boolean(
    combat &&
      (staminaPct < 99 ||
        combat.fatigued ||
        combat.dodgeActive ||
        combat.dodgeCooldownSec > 0 ||
        combat.blockActive ||
        combat.comboCount >= 2),
  );
  const comboTierMeta =
    combat?.comboTier === 'mythic'
      ? { label: 'MYTHIC CHAIN', border: 'border-yellow-300/80', text: 'text-yellow-200', bar: 'bg-yellow-300' }
      : combat?.comboTier === 'blazing'
        ? { label: 'BLAZING', border: 'border-rose-400/75', text: 'text-rose-200', bar: 'bg-rose-400' }
        : combat?.comboTier === 'heating'
          ? { label: 'HEATED', border: 'border-orange-400/70', text: 'text-orange-200', bar: 'bg-orange-400' }
          : { label: 'CHAIN', border: 'border-amber-400/60', text: 'text-amber-200', bar: 'bg-amber-400' };
  const flashBackground =
    combat && combat.lastOutcome && combat.outcomeFlashStrength > 0
      ? combat.lastOutcome === 'parry'
        ? 'radial-gradient(circle at 50% 50%, rgba(250, 204, 21, 0.14) 28%, rgba(245, 158, 11, 0.36) 72%, rgba(180, 83, 9, 0.52) 100%)'
        : combat.lastOutcome === 'dodged'
          ? 'radial-gradient(circle at 50% 50%, rgba(56, 189, 248, 0.08) 34%, rgba(14, 165, 233, 0.28) 78%, rgba(7, 89, 133, 0.44) 100%)'
          : combat.lastOutcome === 'blocked'
            ? 'radial-gradient(circle at 50% 50%, rgba(226, 232, 240, 0.08) 36%, rgba(148, 163, 184, 0.26) 80%, rgba(51, 65, 85, 0.42) 100%)'
            : 'radial-gradient(circle at 50% 50%, rgba(220, 38, 38, 0.06) 34%, rgba(185, 28, 28, 0.34) 76%, rgba(69, 10, 10, 0.62) 100%)'
      : null;

  if (hudHidden) {
    return (
      <div
        className="fixed z-20 flex items-center gap-2"
        style={{
          top: 'max(0.75rem, env(safe-area-inset-top))',
          right: 'max(0.75rem, env(safe-area-inset-right))',
        }}
      >
        <button
          type="button"
          onClick={onToggleHud}
          className="hud-panel px-3 py-2 rounded-xl text-xs font-semibold text-stone-200 hover:text-amber-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>Show HUD (V)</span>
        </button>
      </div>
    );
  }

  return (
    <div
      onPointerDown={onHudActivity}
      className={`fixed inset-0 pointer-events-none flex flex-col justify-between safe-hud-root z-10 ${
        hudIdle ? 'hud-idle-dim' : ''
      }`}
    >
      {isLowHp && (
        <div
          aria-hidden="true"
          data-testid="low-hp-vignette"
          className={`fixed inset-0 pointer-events-none ${
            isCriticalHp ? 'combat-low-hp-vignette-critical' : 'combat-low-hp-vignette'
          }`}
          style={{
            background: isCriticalHp
              ? 'radial-gradient(circle at 50% 50%, rgba(127, 29, 29, 0) 36%, rgba(185, 28, 28, 0.34) 78%, rgba(69, 10, 10, 0.68) 100%)'
              : 'radial-gradient(circle at 50% 50%, rgba(127, 29, 29, 0) 44%, rgba(153, 27, 27, 0.22) 80%, rgba(69, 10, 10, 0.48) 100%)',
          }}
        />
      )}
      {flashBackground && combat && (
        <div
          aria-hidden="true"
          data-testid="combat-outcome-flash"
          data-outcome={combat.lastOutcome ?? ''}
          className="fixed inset-0 pointer-events-none transition-opacity duration-150 ease-out"
          style={{
            background: flashBackground,
            opacity: Math.min(1, combat.outcomeFlashStrength * 1.05),
          }}
        />
      )}
      {combat && combat.comboCount >= 2 && (
        <div
          key={combat.comboCount}
          data-testid="combat-combo-badge"
          className={`combat-combo-badge hud-panel fixed right-3 sm:right-5 top-[34%] sm:top-[42%] -translate-y-1/2 pointer-events-none px-3 py-2 rounded-xl flex flex-col items-end gap-0.5 border ${comboTierMeta.border}`}
        >
          <div className="flex items-baseline gap-1.5 leading-none">
            <span className={`font-numeric text-2xl sm:text-3xl font-extrabold ${comboTierMeta.text}`}>
              {combat.comboCount}×
            </span>
            <span className="text-[10px] font-bold tracking-wider uppercase text-stone-200">
              {comboTierMeta.label}
            </span>
          </div>
          {combat.comboBonusPct > 0 && (
            <span className="font-numeric text-[10px] font-semibold text-amber-300">
              +{combat.comboBonusPct}% DMG
            </span>
          )}
          <span className="w-24 h-1 bg-stone-800/90 rounded-full overflow-hidden mt-0.5">
            <span
              className={`block h-full transition-[width] duration-200 ease-linear ${comboTierMeta.bar}`}
              style={{
                width: `${Math.max(0, Math.min(100, (combat.comboTimerSec / Math.max(0.1, combat.comboWindowSec)) * 100))}%`,
              }}
            />
          </span>
        </div>
      )}
      {hud.isUnderwater && (
        <div
          aria-hidden="true"
          data-testid="underwater-tint"
          className="fixed inset-0 pointer-events-none transition-opacity duration-300"
          style={{
            background:
              'radial-gradient(circle at 50% 45%, rgba(8, 145, 178, 0.14) 25%, rgba(14, 116, 144, 0.28) 72%, rgba(8, 51, 68, 0.48) 100%)',
          }}
        />
      )}
      {isStormActive && (
        <div
          aria-hidden="true"
          data-testid="weather-storm-vignette"
          className="fixed inset-0 pointer-events-none transition-opacity duration-500"
          style={{
            opacity: Math.min(0.85, Math.max(0.25, hud.weather.intensity * 0.78)),
            background:
              hud.weather.kind === 'snowstorm'
                ? 'radial-gradient(circle at 50% 48%, rgba(219, 234, 254, 0) 48%, rgba(186, 230, 253, 0.28) 82%, rgba(224, 242, 254, 0.52) 100%)'
                : 'radial-gradient(circle at 50% 48%, rgba(251, 191, 36, 0) 48%, rgba(217, 119, 6, 0.25) 82%, rgba(180, 83, 9, 0.45) 100%)',
          }}
        />
      )}
      {/* Top Row */}
      <div className="flex flex-wrap items-start justify-between gap-1.5 sm:flex-nowrap sm:gap-2">
        {/* Left: Hero & Vitals */}
        <div className="order-1 sm:order-none flex flex-col gap-1.5 shrink-0">
          <div className="hud-panel hud-vitals-card rounded-2xl p-2.5 sm:p-3.5 w-[172px] sm:w-72 pointer-events-auto">
          <div className="flex items-center justify-between gap-1.5 mb-2">
            <div className="min-w-0">
              <div className="font-display text-sm sm:text-base font-bold text-amber-200 truncate">
                Moksh
              </div>
              <div className="text-[10px] sm:text-[11px] text-stone-400 truncate">
                Wall of North
              </div>
            </div>
          </div>

          <div className="space-y-1.5 text-[11px]">
            <div>
              <div className="flex justify-between text-stone-300 mb-0.5 gap-1">
                <span>Health</span>
                <span className="font-numeric whitespace-nowrap">
                  {hud.hp}/{hud.maxHp}
                </span>
              </div>
              <div className="h-1.5 bg-stone-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-[width] duration-200"
                  style={{ width: `${hpPct}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-stone-300 mb-0.5 gap-1">
                <span className={hud.hunger <= 20 ? 'text-rose-300 font-semibold' : 'text-orange-200'}>
                  {hud.hunger <= 0 ? 'Starving!' : 'Hunger'}
                </span>
                <span className="font-numeric whitespace-nowrap">
                  {Math.round(hud.hunger)}/{hud.maxHunger}
                </span>
              </div>
              <div className="h-1.5 bg-stone-800 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-[width] duration-200 ${
                    hud.hunger <= 20 ? 'bg-rose-500' : 'bg-orange-400'
                  }`}
                  style={{ width: `${hungerPct}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between items-center text-stone-300 mb-0.5 gap-1">
                <span className="text-sky-200 font-semibold font-numeric whitespace-nowrap">
                  <span className="sm:hidden">Lv. {hud.level}</span>
                  <span className="hidden sm:inline">Level {hud.level}</span>
                </span>
                <span className="font-numeric text-[10px] sm:text-[11px] text-stone-300 whitespace-nowrap">
                  {hud.xp}/{hud.xpToNext}
                  <span className="hidden sm:inline"> XP</span>
                </span>
              </div>
              <div className="h-1.5 bg-stone-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-sky-400 transition-[width] duration-200"
                  style={{ width: `${xpPct}%` }}
                />
              </div>
            </div>

            {(hud.isUnderwater || hud.oxygen < hud.maxOxygen) && (
              <div data-testid="hud-oxygen">
                <div className="flex justify-between text-stone-300 mb-0.5 gap-1">
                  <span className={hud.oxygen <= 25 ? 'text-rose-300 font-semibold' : 'text-cyan-200 font-semibold'}>
                    {hud.oxygen <= 0 ? 'Drowning!' : 'Oxygen'}
                  </span>
                  <span className="font-numeric whitespace-nowrap">
                    {Math.round(hud.oxygen)}/{hud.maxOxygen}
                  </span>
                </div>
                <div className="h-1.5 bg-stone-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-[width] duration-150 ${
                      hud.oxygen <= 25 ? 'bg-rose-400' : 'bg-cyan-400'
                    }`}
                    style={{ width: `${oxygenPct}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {hud.tamedPets.length > 0 && (
            <div className="mt-2 pt-1.5 border-t border-stone-800/80 space-y-1.5">
              <button
                type="button"
                data-testid="hud-pack-toggle"
                onClick={() => setShowPetPanel((v) => !v)}
                className="w-full flex items-center justify-between gap-1.5 text-[10px] text-emerald-200 hover:text-emerald-100 cursor-pointer"
              >
                <span className="flex items-center gap-1.5 min-w-0">
                  <PawPrint className="w-3 h-3 text-emerald-400 shrink-0" />
                  <span className="truncate">
                    Pack ({hud.tamedPets.length}/3): {hud.tamedPets.map((p) => p.name).join(', ')}
                  </span>
                </span>
                <span className="text-[9px] text-stone-400 shrink-0">{showPetPanel ? 'Hide' : 'Manage'}</span>
              </button>
              {showPetPanel && (
                <div data-testid="hud-pack-panel" className="space-y-1.5 pt-1">
                  <div className="grid grid-cols-4 gap-1">
                    {(['follow', 'stay', 'attack', 'recall'] as const).map((cmd) => (
                      <button
                        key={cmd}
                        type="button"
                        onClick={() => onCommandPets?.(cmd)}
                        className="px-1 py-1 rounded bg-stone-900/90 hover:bg-stone-800 border border-stone-700/80 text-[9px] font-semibold text-amber-200 capitalize cursor-pointer"
                      >
                        {cmd === 'recall' ? 'Whistle' : cmd}
                      </button>
                    ))}
                  </div>
                  <div className="space-y-1 max-h-36 overflow-y-auto pr-0.5">
                    {hud.tamedPets.map((p) => {
                      const highWarn = needsHighTierReleaseWarning(p);
                      const isConfirming = confirmReleaseId === p.id;
                      return (
                        <div
                          key={p.id}
                          className="px-1.5 py-1 rounded bg-stone-950/90 border border-stone-800 text-[9px] space-y-1"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-semibold text-stone-100 truncate">
                              {p.name}{' '}
                              <span className="text-amber-300 font-numeric">T{p.dangerTier ?? 1}</span>
                            </span>
                            <span className="text-stone-400 font-numeric whitespace-nowrap">
                              Bond {p.bond ?? 20} · {p.command ?? 'follow'}
                            </span>
                          </div>
                          {isConfirming ? (
                            <div className="flex items-center justify-between gap-1">
                              <span className={highWarn ? 'text-rose-300 font-semibold' : 'text-amber-200'}>
                                {highWarn ? 'High-tier/bond! Release?' : 'Release to wild?'}
                              </span>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onReleasePet?.(p.id);
                                    setConfirmReleaseId(null);
                                  }}
                                  className="px-1.5 py-0.5 rounded bg-rose-600/90 hover:bg-rose-500 text-white font-semibold cursor-pointer"
                                >
                                  Yes
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmReleaseId(null)}
                                  className="px-1.5 py-0.5 rounded bg-stone-800 hover:bg-stone-700 text-stone-200 cursor-pointer"
                                >
                                  No
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => onPetCompanion?.(p.id)}
                                className="flex-1 py-0.5 rounded bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-500/40 text-emerald-200 font-semibold cursor-pointer"
                              >
                                Pet
                              </button>
                              <button
                                type="button"
                                onClick={() => onCommandPets?.(p.command === 'stay' ? 'follow' : 'stay', p.id)}
                                className="flex-1 py-0.5 rounded bg-stone-900 hover:bg-stone-800 border border-stone-700 text-stone-200 cursor-pointer"
                              >
                                {p.command === 'stay' ? 'Follow' : 'Stay'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmReleaseId(p.id)}
                                className="px-1.5 py-0.5 rounded bg-rose-950/70 hover:bg-rose-900 border border-rose-500/40 text-rose-200 cursor-pointer"
                              >
                                Release
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="mt-2 pt-2 border-t border-stone-800 flex items-center justify-between gap-2 text-[10px] sm:text-[11px] text-stone-300">
            <div className="flex flex-wrap items-center gap-x-1.5 sm:gap-x-2 gap-y-0.5 font-numeric">
              <span className="whitespace-nowrap">
                Coins <b className="text-amber-300">{hud.coins}</b>
              </span>
              <span aria-hidden="true">·</span>
              <span className="whitespace-nowrap">
                Wood <b className="text-emerald-300">{hud.itemCounts.wood ?? 0}</b>
              </span>
              <span aria-hidden="true">·</span>
              <span className="whitespace-nowrap">
                Iron <b className="text-stone-200">{hud.itemCounts.iron ?? 0}</b>
              </span>
            </div>
            {hud.locationMode === 'world' && (
              <button
                type="button"
                onClick={onToggleHorse}
                className="px-2 py-0.5 rounded bg-stone-800 hover:bg-stone-700 text-amber-200 border border-amber-500/30 text-[10px] font-semibold cursor-pointer whitespace-nowrap shrink-0"
              >
                {hud.horsePromptMode === 'dismount'
                  ? 'Dismount'
                  : hud.horsePromptMode === 'mount'
                    ? 'Mount'
                    : 'Whistle'}
              </button>
            )}
          </div>
          </div>
          <div className="hud-panel hud-mobile-zone-pill px-2.5 py-1 rounded-xl text-[10px] font-semibold text-amber-200 truncate w-[166px] sm:hidden">
            {hud.zoneName}
          </div>
          {hud.weather.kind !== 'clear' && (
            <div
              data-testid="hud-weather-mobile"
              className={`hud-panel hud-mobile-zone-pill px-2.5 py-1 rounded-xl text-[10px] font-semibold flex items-center gap-1.5 w-[166px] sm:hidden truncate ${
                hud.weather.kind === 'snowstorm' || hud.weather.kind === 'snowfall'
                  ? 'text-sky-200 border-sky-400/45'
                  : hud.weather.kind === 'sandstorm'
                    ? 'text-amber-200 border-amber-400/45'
                    : 'text-stone-200'
              }`}
            >
              <WeatherIcon className="w-3 h-3 shrink-0" />
              <span className="truncate">{hud.weather.label}</span>
            </div>
          )}
          {waypointBearing && (
            <div
              data-testid="hud-waypoint-mobile"
              className="hud-panel hud-mobile-zone-pill px-2.5 py-1 rounded-xl text-[10px] font-semibold font-numeric text-cyan-200 border-cyan-400/45 flex items-center gap-1.5 w-[166px] sm:hidden truncate"
            >
              <Navigation className="w-3 h-3 text-cyan-300 shrink-0" />
              <span className="truncate">
                {waypointBearing.cardinal} · {Math.round(waypointBearing.distance)}m
              </span>
            </div>
          )}
        </div>

        {/* Center: PUBG-Style Compass Bar, Zone, Biome, Weather, Dungeon Boss Bar & Active Quest */}
        <div className="hud-center-wrap hidden sm:flex flex-col items-center gap-1.5 max-w-md text-center">
          <div
            data-testid="hud-compass-bar"
            aria-label={`Compass heading ${Math.round(headingDeg)} degrees`}
            className="relative w-[248px] md:w-[310px] h-9 rounded-xl overflow-hidden bg-stone-950/85 backdrop-blur-md border border-stone-700/80 shadow-lg select-none pointer-events-none"
          >
            {/* Subtle center hairline */}
            <div
              aria-hidden="true"
              className="absolute top-0 left-1/2 -translate-x-1/2 w-[1.5px] h-2 bg-amber-300/95"
            />
            {COMPASS_CARDINALS.map((c) => {
              const rel = normalizeRelativeAngle(c.deg, headingDeg);
              if (Math.abs(rel) > 92) return null;
              const pct = 50 + (rel / 90) * 44;
              return (
                <span
                  key={c.label}
                  className={`absolute top-[34%] -translate-x-1/2 -translate-y-1/2 font-numeric leading-none ${
                    c.label === 'N'
                      ? 'text-[10px] font-bold text-rose-300'
                      : c.major
                        ? 'text-[10px] font-semibold text-stone-100'
                        : 'text-[8.5px] font-medium text-stone-400'
                  }`}
                  style={{ left: `${pct}%` }}
                >
                  {c.label}
                </span>
              );
            })}
            <span className="absolute left-1/2 bottom-[2px] -translate-x-1/2 text-[8.5px] font-numeric font-semibold text-amber-200/90 leading-none">
              {String(Math.round(headingDeg) % 360).padStart(3, '0')}°
            </span>
            {waypointBearing && (
              <div
                data-testid="hud-compass-waypoint"
                className="absolute bottom-[2px] -translate-x-1/2 flex items-center gap-0.5 px-1.5 py-[1px] rounded bg-cyan-950/95 border border-cyan-400/75 text-[8.5px] font-bold font-numeric text-cyan-200 shadow-sm leading-none"
                style={{ left: `${Math.max(12, Math.min(88, waypointCompassPct))}%` }}
              >
                <span
                  aria-hidden="true"
                  className={`w-1.5 h-1.5 rotate-45 inline-block ${
                    waypointOffAxis ? 'bg-cyan-300/65' : 'bg-cyan-300'
                  }`}
                />
                <span>{Math.round(waypointBearing.distance)}m</span>
              </div>
            )}
          </div>
          <div className="hud-panel px-3 py-1 rounded-xl text-xs font-semibold text-amber-200 truncate max-w-full">
            {hud.zoneName}
          </div>
          <div className="hud-center-subpill text-[10px] text-stone-300 bg-stone-950/85 px-2.5 py-0.5 rounded-lg border border-stone-800/80 truncate max-w-full">
            {hud.isUnderwater
              ? `Underwater (${hud.waterDepthBlocks} blk deep) · Space Swim Up · ${hud.biomeName}`
              : hud.isUnderground
                ? `Underground (Y:${hud.playerBlockY}) · ${hud.biomeName}`
                : hud.biomeName}
          </div>
          <div
            data-testid="hud-weather"
            className={`px-2.5 py-0.5 rounded-lg border text-[10px] font-semibold font-numeric flex items-center gap-1.5 max-w-full truncate ${
              hud.weather.kind === 'snowstorm'
                ? 'bg-sky-950/90 border-sky-400/55 text-sky-100'
                : hud.weather.kind === 'snowfall'
                  ? 'bg-slate-900/90 border-sky-400/40 text-sky-200'
                  : hud.weather.kind === 'sandstorm'
                    ? 'bg-amber-950/90 border-amber-400/50 text-amber-100'
                    : hud.weather.kind === 'thunderstorm'
                      ? 'bg-slate-900/95 border-indigo-400/55 text-indigo-100'
                      : hud.weather.kind === 'rain'
                        ? 'bg-slate-900/90 border-blue-400/40 text-blue-200'
                        : 'bg-stone-950/80 border-stone-800/80 text-stone-300'
            }`}
          >
            <WeatherIcon className="w-3 h-3 shrink-0" />
            <span
              data-testid="hud-season"
              className={
                hud.weather.season === 'spring'
                  ? 'text-pink-200'
                  : hud.weather.season === 'summer'
                    ? 'text-amber-200'
                    : hud.weather.season === 'autumn'
                      ? 'text-orange-300'
                      : 'text-sky-200'
              }
            >
              {hud.weather.seasonLabel} · Day {hud.weather.dayOfSeason}/{hud.weather.daysPerSeason}
            </span>
            <span aria-hidden="true">·</span>
            <span>{hud.weather.label}</span>
            {hud.weather.kind !== 'clear' && hud.weather.kind !== 'breeze' && (
              <>
                <span aria-hidden="true">·</span>
                <span>{hud.weather.ambientHint}</span>
              </>
            )}
          </div>

          {hud.activeDungeon ? (
            <div className="hud-panel px-3 py-1.5 rounded-xl w-52 sm:w-80 border-rose-500/40 pointer-events-auto">
              <div className="flex items-center justify-between gap-2 text-[10px] font-semibold mb-1">
                <span
                  className={`truncate ${
                    hud.activeDungeon.rank === 'god'
                      ? 'text-yellow-200'
                      : hud.activeDungeon.rank === 'legendary'
                        ? 'text-amber-300'
                        : hud.activeDungeon.rank === 'epic'
                          ? 'text-purple-300'
                          : hud.activeDungeon.rank === 'rare'
                            ? 'text-sky-300'
                            : 'text-cyan-200'
                  }`}
                >
                  {hud.activeDungeon.rarityLabel}
                </span>
                <span className="text-stone-400 font-numeric shrink-0">{hud.activeDungeon.findRateLabel}</span>
              </div>
              <div className="flex items-center justify-between text-[10px] font-semibold text-rose-200 mb-1">
                <span className="truncate">{hud.activeDungeon.bossName}</span>
                <span className="font-numeric shrink-0">
                  {hud.activeDungeon.cleared
                    ? 'Cleared'
                    : `${hud.activeDungeon.bossHp}/${hud.activeDungeon.bossMaxHp}`}
                </span>
              </div>
              <div className="h-1.5 bg-stone-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-rose-500 transition-[width] duration-200"
                  style={{ width: `${bossPct}%` }}
                />
              </div>
              <div className="text-[10px] text-stone-400 mt-1 font-numeric">
                {hud.activeDungeon.cleared
                  ? 'Claim chest at altar & exit portal'
                  : `Guardians left: ${hud.activeDungeon.monstersRemaining}`}
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onOpenModal('quests')}
              className="hud-panel px-3 py-1.5 rounded-xl text-[11px] text-stone-200 pointer-events-auto cursor-pointer hover:border-amber-400/50 transition-colors hidden sm:block max-w-full truncate"
            >
              <span className="text-amber-400 font-semibold">Quest:</span> {hud.activeQuestTitle}
            </button>
          )}
        </div>

        {/* Right: Controls & Always-Visible Right-Side Minimap */}
        <div className="contents sm:flex sm:flex-col sm:items-end sm:gap-2 sm:pointer-events-none sm:min-w-0">
          <div className="order-3 w-full hud-top-actions flex flex-nowrap overflow-x-auto justify-start gap-1.5 pt-0.5 pointer-events-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [&>button]:shrink-0 [&>button]:min-h-[36px] sm:order-none sm:w-auto sm:pt-0 sm:overflow-visible sm:flex-wrap sm:justify-end sm:gap-1.5 sm:[&>button]:min-h-0">
            <button
              type="button"
              onClick={onToggleSprint}
              title="Toggle Run / Sprint mode (or hold Shift)"
              className={`hud-panel px-2.5 py-1.5 rounded-xl text-[11px] font-semibold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                hud.sprintActive
                  ? 'text-amber-200 border-amber-400/60 bg-amber-950/60'
                  : 'text-stone-200 hover:bg-stone-800'
              }`}
            >
              <Zap className={`w-3.5 h-3.5 ${hud.sprintActive ? 'text-amber-300' : 'text-stone-400'}`} />
              <span className="hidden sm:inline">{hud.sprintActive ? 'Running' : 'Run (Shift)'}</span>
            </button>
            <button
              type="button"
              onClick={onEatFood}
              title="Eat cooked steak, bread, or berries (R)"
              className="hud-panel px-2.5 py-1.5 rounded-xl text-[11px] font-semibold text-orange-200 hover:bg-stone-800 transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
            >
              <Utensils className="w-3.5 h-3.5 text-orange-300" />
              <span className="hidden sm:inline">Eat ({foodCount})</span>
            </button>
            <button
              type="button"
              onClick={onCycleAtmosphere}
              className="hud-panel px-2.5 py-1.5 rounded-xl text-[11px] font-semibold text-amber-200 hover:bg-stone-800 transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
            >
              <AtmoIcon className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">{hud.atmoName}</span>
            </button>
            <button
              type="button"
              data-testid="hud-camera-mode-toggle"
              data-camera-mode={hud.cameraMode}
              onClick={onToggleCamera}
              title="Cycle Camera Angle: Back → Front → First-Person (F5 / F)"
              className={`hud-panel px-2.5 py-1.5 rounded-xl text-[11px] font-semibold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                hud.cameraMode === 'fpp' || hud.cameraMode === 'front'
                  ? 'text-sky-200 border-sky-400/50 bg-sky-950/60'
                  : 'text-stone-200 hover:bg-stone-800'
              }`}
            >
              <Camera className="w-3.5 h-3.5 text-sky-300" />
              <span className="hidden sm:inline">
                {hud.cameraMode === 'fpp'
                  ? 'FPP (F5)'
                  : hud.cameraMode === 'front'
                    ? 'Front (F5)'
                    : 'Back (F5)'}
              </span>
            </button>
            <button
              type="button"
              onClick={onToggleFreeLook}
              title="Toggle 360° Free Mouse Look (L) — Move mouse freely to look 360°, Esc to release"
              className={`hud-panel px-2.5 py-1.5 rounded-xl text-[11px] font-semibold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                hud.freeLook360
                  ? 'text-emerald-200 border-emerald-400/60 bg-emerald-950/65'
                  : 'text-stone-200 hover:bg-stone-800'
              }`}
            >
              <Orbit className="w-3.5 h-3.5 text-emerald-300" />
              <span className="hidden sm:inline">{hud.freeLook360 ? '360° ON (L)' : '360° (L)'}</span>
            </button>
            <button
              type="button"
              onClick={onMine}
              title="Mine any solid block, ore vein, stone, or wood within reach (G)"
              className="hud-panel px-2.5 py-1.5 rounded-xl text-[11px] font-semibold text-cyan-200 hover:bg-stone-800 transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
            >
              <Pickaxe className="w-3.5 h-3.5 text-cyan-300" />
              <span className="hidden sm:inline">Mine (G)</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenModal('crafting')}
              className="hud-panel px-2.5 py-1.5 rounded-xl text-[11px] font-semibold text-amber-100 hover:bg-stone-800 transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5 text-emerald-300" />
              <span className="hidden sm:inline">Craft (C)</span>
            </button>
            <button
              type="button"
              onClick={onPlaceBuild}
              title="Place selected building kit (B)"
              className="hud-panel px-2.5 py-1.5 rounded-xl text-[11px] font-semibold text-amber-200 hover:bg-stone-800 transition-colors cursor-pointer hidden sm:flex items-center gap-1.5 whitespace-nowrap"
            >
              <Hammer className="w-3.5 h-3.5 text-amber-300" />
              <span className="hidden md:inline">Build (B)</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenModal('skills')}
              className="hud-panel px-2.5 py-1.5 rounded-xl text-[11px] font-semibold text-amber-200 hover:bg-stone-800 transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span className="hidden sm:inline">
                Skills (K){hud.ownedCastSkills.length > 0 ? ` · ${hud.ownedCastSkills.length}` : ''}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onOpenModal('inventory')}
              className="hud-panel px-2.5 py-1.5 rounded-xl text-[11px] font-semibold text-amber-100 hover:bg-stone-800 transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
            >
              <Backpack className="w-3.5 h-3.5 text-amber-300" />
              <span className="hidden sm:inline">Bag (I)</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenModal('quests')}
              className="hud-panel px-2.5 py-1.5 rounded-xl text-[11px] font-semibold text-stone-200 hover:bg-stone-800 transition-colors cursor-pointer hidden md:flex items-center gap-1.5 whitespace-nowrap"
            >
              <ScrollText className="w-3.5 h-3.5" />
              <span>Quests</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenModal('ai')}
              className="hud-panel px-2.5 py-1.5 rounded-xl text-[11px] font-semibold text-sky-300 hover:bg-stone-800 transition-colors cursor-pointer hidden md:flex items-center gap-1.5 whitespace-nowrap"
            >
              <Brain className="w-3.5 h-3.5" />
              <span>Villagers</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenModal('map')}
              className="hud-panel px-2.5 py-1.5 rounded-xl text-[11px] font-semibold text-emerald-300 hover:bg-stone-800 transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
            >
              <Compass className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Map (M)</span>
            </button>
            {showTouchControls && onToggleMobileOrientation && (
              <button
                type="button"
                data-testid="hud-orientation-toggle"
                onClick={onToggleMobileOrientation}
                title={
                  mobileOrientation === 'landscape'
                    ? 'Switch back to Vertical (Portrait) play'
                    : 'Rotate screen into horizontal PUBG-style mode'
                }
                aria-label={
                  mobileOrientation === 'landscape'
                    ? 'Switch to Portrait Mode'
                    : 'Switch to PUBG Landscape Mode'
                }
                className={`hud-panel px-2 py-1.5 rounded-xl text-[10px] sm:text-[11px] font-semibold transition-colors cursor-pointer flex items-center gap-1 whitespace-nowrap ${
                  mobileOrientation === 'landscape'
                    ? 'text-amber-200 border-amber-400/60 bg-amber-950/60'
                    : 'text-stone-200 hover:text-amber-200'
                }`}
              >
                <RotateCw className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>{mobileOrientation === 'landscape' ? 'Vertical' : 'PUBG'}</span>
              </button>
            )}
            {onCycleInputMode && (
              <button
                type="button"
                data-testid="hud-input-mode-toggle"
                data-input-mode={inputMode}
                aria-label={`Control Mode: ${inputMode === 'auto' ? 'Auto' : inputMode === 'touch' ? 'Touch' : 'Keys'}`}
                onClick={onCycleInputMode}
                title="Switch Control Mode: Auto / Touch / Keys"
                className="hud-panel px-2 py-1.5 rounded-xl text-[10px] sm:text-[11px] font-semibold text-stone-200 hover:text-amber-200 transition-colors cursor-pointer flex items-center gap-1 whitespace-nowrap"
              >
                {inputMode === 'touch' ? (
                  <Smartphone className="w-3.5 h-3.5 text-amber-300" />
                ) : (
                  <Keyboard className="w-3.5 h-3.5 text-sky-300" />
                )}
                <span className="hidden md:inline">
                  {inputMode === 'auto' ? 'Auto' : inputMode === 'touch' ? 'Touch' : 'Keys'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                const next = !showPerfStats;
                setShowPerfStats(next);
                onTogglePerfProfiler?.(next);
              }}
              aria-label="Toggle FPS telemetry"
              title="Toggle 1s Performance Profiler (also logs [Perf 1s] to Console)"
              data-testid="hud-perf-toggle"
              className={`hud-panel p-1.5 rounded-xl transition-colors cursor-pointer ${
                showPerfStats ? 'text-emerald-300 border-emerald-400/50 bg-emerald-950/50' : 'text-stone-400 hover:text-amber-200'
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setShowAudioMixer((v) => !v)}
              aria-label="Audio mixer"
              aria-expanded={showAudioMixer}
              title="Audio Mixer (Music, Weather, SFX, Voice)"
              data-testid="hud-audio-mixer-toggle"
              className={`hud-panel p-1.5 rounded-xl transition-colors cursor-pointer ${
                showAudioMixer ? 'text-amber-300 border-amber-400/50 bg-amber-950/50' : 'text-stone-400 hover:text-amber-200'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="hud-panel p-1.5 rounded-xl text-stone-300 hover:text-amber-200 transition-colors cursor-pointer"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={onToggleHud}
              aria-label="Hide HUD"
              title="Cinema Mode (V)"
              className="hud-panel p-1.5 rounded-xl text-stone-300 hover:text-amber-200 transition-colors cursor-pointer hidden sm:flex"
            >
              <EyeOff className="w-3.5 h-3.5" />
            </button>
          </div>
          {showAudioMixer && (
            <div
              data-testid="hud-audio-mixer-panel"
              className="fixed right-2.5 top-[148px] z-30 sm:static hud-panel pointer-events-auto w-56 p-3 rounded-2xl bg-stone-950/85 backdrop-blur-md border border-amber-500/35 space-y-2.5 text-[11px] text-stone-200 shadow-xl"
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-amber-200">Audio Mixer</span>
                <button
                  type="button"
                  onClick={() => setAudioMix(gameAudio.resetAudioMix())}
                  className="text-[10px] text-stone-400 hover:text-amber-200 cursor-pointer"
                >
                  Reset
                </button>
              </div>
              {([
                { key: 'music', label: 'Music' },
                { key: 'weather', label: 'Weather' },
                { key: 'sfx', label: 'SFX' },
                { key: 'voice', label: 'Voice' },
              ] as const).map(({ key, label }) => {
                const pct = Math.round(audioMix[key] * 100);
                return (
                  <label key={key} className="block space-y-1">
                    <span className="flex items-center justify-between text-[10px] text-stone-300">
                      <span>{label}</span>
                      <span className="font-numeric text-amber-300">{pct}%</span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={pct}
                      aria-label={`${label} volume`}
                      onChange={(e) => {
                        const next = Number(e.target.value) / 100;
                        setAudioMix(gameAudio.setAudioMix({ [key]: next }));
                      }}
                      className="w-full h-1.5 accent-amber-400 bg-stone-800 rounded-lg cursor-pointer"
                    />
                  </label>
                );
              })}
            </div>
          )}

          <div className="order-2 sm:order-none flex flex-col items-end gap-1.5 sm:gap-2 pointer-events-none">
          <div className="hud-panel p-1.5 rounded-2xl flex flex-col items-center pointer-events-auto">
            <button
              type="button"
              onClick={() => onOpenModal('map')}
              aria-label="Open World Map"
              title="Click or press M to open World Map"
              className="cursor-pointer rounded-xl overflow-hidden hover:ring-1 hover:ring-emerald-400/60 transition-all block"
            >
              <canvas
                ref={minimapRef}
                width={132}
                height={132}
                data-testid="hud-minimap"
                className="hud-minimap-canvas w-[82px] h-[82px] sm:w-[132px] sm:h-[132px] rounded-xl bg-stone-950 block"
              />
            </button>
            <div className="w-full flex items-center justify-between gap-1 px-1 mt-1 text-[9px] text-stone-400 font-numeric">
              <span className="text-amber-300 truncate" data-testid="minimap-coords">
                ({Math.round(hud.playerX)}, {Math.round(hud.playerZ)})
              </span>
              <button
                type="button"
                onClick={onCycleMinimapZoom}
                aria-label="Cycle minimap range"
                title="Click to zoom minimap range"
                className="px-1.5 py-0.5 rounded bg-stone-800/90 hover:bg-stone-700 text-emerald-300 border border-emerald-500/30 text-[9px] font-numeric cursor-pointer shrink-0"
              >
                {hud.minimapSpanMeters}m
              </button>
            </div>
          </div>
          </div>
          {showPerfStats && hud.perfStats && (
            <div
              data-testid="hud-perf-readout"
              className="order-4 w-full sm:order-none sm:w-auto hud-panel px-2.5 py-1.5 rounded-lg text-[10px] font-numeric text-emerald-300 leading-snug text-right pointer-events-none max-w-[360px] ml-auto"
            >
              <div className="flex flex-wrap justify-end gap-x-1.5">
                <span>{hud.perfStats.fps} FPS</span>
                <span>· worst {hud.perfStats.worstFrameMs}ms</span>
                <span>· {hud.perfStats.drawCalls} calls</span>
                <span>· {(hud.perfStats.triangles / 1000).toFixed(1)}k tris</span>
                <span>· geo {hud.perfStats.geometries}</span>
                <span>· tex {hud.perfStats.textures}</span>
              </div>
              <div className="text-amber-200/90 flex flex-wrap justify-end gap-x-1.5">
                <span>render {hud.perfStats.renderAvgMs}/{hud.perfStats.renderMaxMs}ms</span>
                {hud.perfStats.topPhases.length > 0 ? (
                  hud.perfStats.topPhases.map((p) => (
                    <span key={p.name}>
                      · {p.name} {p.avgMs}/{p.maxMs}ms
                    </span>
                  ))
                ) : (
                  <span>· sampling 1s…</span>
                )}
              </div>
              <div className="text-stone-400">
                Q:{hud.perfStats.chunkQueue} · C:{hud.perfStats.loadedChunks} · FX:{hud.perfStats.particles}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Floating Region Discovery Banner */}
      {hud.regionBanner && (
        <div
          data-testid="region-discovery-banner"
          className="fixed top-16 left-1/2 -translate-x-1/2 z-30 pointer-events-none px-5 py-2.5 rounded-2xl bg-stone-950/85 border border-stone-700/80 shadow-xl text-center"
        >
          <div
            className="text-[10px] font-semibold uppercase tracking-[0.2em]"
            style={{ color: hud.regionBanner.accentHex }}
          >
            Realm Discovered
          </div>
          <div className="font-display text-base font-bold text-stone-100 leading-tight mt-0.5">
            {hud.regionBanner.name}
          </div>
          <div className="text-[11px] text-stone-300 mt-0.5">{hud.regionBanner.subtitle}</div>
        </div>
      )}

      {/* Bottom Prompts, Quick Hotbar & Desktop Keybind Legend */}
      <div
        className={`hud-bottom-stack flex flex-col items-center gap-1.5 transition-[margin] duration-200 ${
          showTouchControls ? 'mb-[168px] sm:mb-1' : 'mb-1'
        }`}
      >
        <div className="flex items-center justify-center gap-2 flex-wrap">
          {hud.activeVessel && (
            <div
              data-testid="active-vessel-badge"
              title="Shipboard rations & water — refills at ports, dockmasters, or coastal shipwreck salvage"
              className="hud-panel pointer-events-none px-3 py-1.5 rounded-xl text-xs font-semibold text-sky-200 border-sky-400/50 flex items-center gap-2 font-numeric"
            >
              <span>{hud.activeVessel.name}</span>
              <span className="text-sky-300">{hud.activeVessel.speedKnots.toFixed(1)} kn</span>
              {typeof hud.activeVessel.supplies === 'number' && (
                <span
                  data-testid="active-vessel-supplies"
                  className={hud.activeVessel.supplies < 25 ? 'text-amber-300' : 'text-emerald-300'}
                >
                  Sup {Math.round(hud.activeVessel.supplies)}%
                </span>
              )}
            </div>
          )}
          {hud.interactLabel && (
            <button
              type="button"
              onClick={onTriggerInteract}
              className="hud-panel pointer-events-auto px-4 py-1.5 rounded-xl text-xs font-semibold text-amber-200 border-amber-400/50 cursor-pointer"
            >
              {hud.interactLabel}
            </button>
          )}
          {hud.ownedCastSkills.slice(0, 4).map((sk) => {
            const isActive = sk.skillId === hud.selectedActiveSkillId;
            return (
              <button
                key={sk.skillId}
                type="button"
                data-testid={isActive ? 'hud-cast-skill' : `hud-use-skill-${sk.skillId}`}
                disabled={sk.cooldownRemaining > 0}
                onClick={() => (isActive ? onCastSkill() : onUseSkill(sk.skillId))}
                title={isActive ? `Use ${sk.castName} (U)` : `Use ${sk.castName}`}
                className={`hud-panel pointer-events-auto px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  sk.cooldownRemaining > 0
                    ? 'text-stone-400 border-stone-700 bg-stone-900/80 cursor-not-allowed'
                    : sk.tier === 'god' || sk.tier === 'legendary'
                      ? 'text-yellow-200 border-yellow-400/60 bg-amber-950/80 hover:bg-amber-900/85 cursor-pointer'
                      : sk.tier === 'epic' || sk.tier === 'hidden'
                        ? 'text-purple-200 border-purple-400/60 bg-purple-950/80 hover:bg-purple-900/85 cursor-pointer'
                        : 'text-sky-200 border-sky-400/55 bg-sky-950/80 hover:bg-sky-900/85 cursor-pointer'
                } ${isActive ? 'ring-1 ring-amber-300/60' : ''}`}
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {sk.castName}
                  {isActive ? ' (U)' : ''}
                  {sk.cooldownRemaining > 0 ? ` · ${sk.cooldownRemaining.toFixed(1)}s` : ''}
                </span>
              </button>
            );
          })}
          {hud.pendingMilestoneOffer && (
            <button
              type="button"
              data-testid="hud-milestone-claim"
              onClick={onOpenMilestoneOffer}
              className="hud-panel pointer-events-auto px-4 py-1.5 rounded-xl text-xs font-bold text-amber-200 border-amber-400/60 bg-amber-950/75 hover:bg-amber-900/80 cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>Claim Lv. {hud.pendingMilestoneOffer.milestoneLevel} Skill (3 Choices)</span>
            </button>
          )}
          {hud.locationMode !== 'world' && (
            <button
              type="button"
              onClick={onExitLocation}
              className="hud-panel pointer-events-auto px-3.5 py-1.5 rounded-xl text-xs font-semibold text-emerald-200 border-emerald-400/50 bg-emerald-950/70 hover:bg-emerald-900/75 cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
            >
              <DoorOpen className="w-3.5 h-3.5" />
              <span>
                {hud.locationMode === 'interior'
                  ? 'Step Outside'
                  : hud.locationMode === 'cave'
                    ? 'Leave Cave'
                    : 'Leave Gate'}
              </span>
            </button>
          )}
        </div>

        {toast && (
          <div className="hud-panel px-4 py-1.5 rounded-xl text-xs sm:text-sm font-medium text-amber-100 max-w-md text-center">
            {toast}
          </div>
        )}

        {(hud.targetBlock || hud.targetMob || hud.activeTaming) && (
          <div className="flex items-center justify-center gap-2 flex-wrap pointer-events-none">
            {hud.activeTaming && (
              <div
                data-testid="active-taming-bar"
                className={`hud-panel px-2.5 py-1 rounded-lg text-[10px] sm:text-[11px] flex items-center gap-2 ${
                  hud.activeTaming.dangerTier >= 4
                    ? 'border-rose-500/60'
                    : hud.activeTaming.dangerTier >= 3
                      ? 'border-amber-500/60'
                      : 'border-emerald-500/50'
                }`}
              >
                <PawPrint className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                <span className="font-semibold text-amber-100 truncate max-w-[120px]">
                  {hud.activeTaming.targetLabel}
                </span>
                <span
                  className={`font-numeric whitespace-nowrap ${
                    hud.activeTaming.dangerTier >= 4
                      ? 'text-rose-300'
                      : hud.activeTaming.dangerTier >= 3
                        ? 'text-amber-300'
                        : 'text-emerald-300'
                  }`}
                >
                  T{hud.activeTaming.dangerTier} · {hud.activeTaming.riskLabel}
                </span>
                <span className="w-16 h-1.5 bg-stone-800 rounded-full overflow-hidden inline-block">
                  <span
                    className="block h-full bg-emerald-400 transition-[width] duration-150"
                    style={{
                      width: `${Math.max(0, Math.min(100, (hud.activeTaming.trust / Math.max(1, hud.activeTaming.maxTrust)) * 100))}%`,
                    }}
                  />
                </span>
                <span className="font-numeric text-stone-200 whitespace-nowrap">
                  {hud.activeTaming.trust}%
                  {hud.activeTaming.staggered ? ' · STG' : hud.activeTaming.aggroResisting ? ' · CALM' : ''}
                </span>
              </div>
            )}
            {hud.targetBlock && (
              <div
                data-testid="target-block-strength"
                className={`hud-panel px-2.5 py-1 rounded-lg text-[10px] sm:text-[11px] flex items-center gap-2 ${
                  hud.targetBlock.isPlaced ? 'border-cyan-400/50' : 'border-amber-500/35'
                }`}
              >
                <span className="font-semibold text-amber-200 truncate max-w-[140px]">
                  {hud.targetBlock.label}
                </span>
                {hud.targetBlock.isPlaced && (
                  <span className="px-1.5 py-0.5 rounded bg-cyan-950/80 border border-cyan-400/40 text-cyan-200 text-[9px] font-semibold">
                    Placed
                  </span>
                )}
                <span className="font-numeric text-stone-300 whitespace-nowrap">
                  {hud.targetBlock.breakable
                    ? `Str ${hud.targetBlock.hp}/${hud.targetBlock.maxHits}`
                    : 'Unbreakable'}
                </span>
                {hud.targetBlock.breakable && (
                  <span className="w-12 h-1.5 bg-stone-800 rounded-full overflow-hidden inline-block">
                    <span
                      className={`block h-full transition-[width] duration-150 ${
                        hud.targetBlock.isPlaced ? 'bg-cyan-400' : 'bg-amber-400'
                      }`}
                      style={{
                        width: `${Math.max(0, Math.min(100, (hud.targetBlock.hp / Math.max(1, hud.targetBlock.maxHits)) * 100))}%`,
                      }}
                    />
                  </span>
                )}
                {hud.targetBlock.isPlaced && onRemovePlacedBlock && (
                  <button
                    type="button"
                    data-testid="hud-remove-placed-btn"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onRemovePlacedBlock();
                    }}
                    title="Remove & salvage placed block (P / Delete / Shift+RMB)"
                    className="pointer-events-auto inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-cyan-900/75 hover:bg-cyan-800/85 border border-cyan-300/50 text-cyan-100 text-[9px] font-semibold cursor-pointer whitespace-nowrap"
                  >
                    <Trash2 className="w-2.5 h-2.5" />
                    <span>P Remove</span>
                  </button>
                )}
              </div>
            )}
            {hud.targetMob && (
              <div
                data-testid="target-mob-hp"
                className={`hud-panel px-2.5 py-1 rounded-lg text-[10px] sm:text-[11px] flex items-center gap-2 ${
                  hud.targetMob.hostile ? 'border-rose-500/45' : 'border-emerald-500/45'
                }`}
              >
                <span
                  className={`font-semibold truncate max-w-[130px] ${
                    hud.targetMob.hostile ? 'text-rose-200' : 'text-emerald-200'
                  }`}
                >
                  {hud.targetMob.name}
                </span>
                <span className="font-numeric text-stone-200 whitespace-nowrap">
                  {Math.max(0, Math.round(hud.targetMob.hp))}/{hud.targetMob.maxHp} HP
                </span>
                <span className="w-12 h-1.5 bg-stone-800 rounded-full overflow-hidden inline-block">
                  <span
                    className={`block h-full transition-[width] duration-150 ${
                      hud.targetMob.hostile ? 'bg-rose-500' : 'bg-emerald-500'
                    }`}
                    style={{
                      width: `${Math.max(0, Math.min(100, (hud.targetMob.hp / Math.max(1, hud.targetMob.maxHp)) * 100))}%`,
                    }}
                  />
                </span>
              </div>
            )}
          </div>
        )}

        {showCombatStrip && combat && (
          <div
            data-testid="combat-stance-strip"
            className="hud-panel px-2.5 py-1 rounded-xl flex items-center gap-2 text-[10px] pointer-events-auto"
          >
            <div className="flex items-center gap-1.5">
              <span className="text-[9px] uppercase tracking-wider font-semibold text-stone-300">
                {combat.fatigued ? 'Tired' : 'Stam'}
              </span>
              <span className="w-16 sm:w-20 h-1.5 bg-stone-800 rounded-full overflow-hidden inline-block">
                <span
                  className={`block h-full transition-[width] duration-100 ${
                    combat.fatigued
                      ? 'bg-rose-400'
                      : staminaPct < 30
                        ? 'bg-amber-400'
                        : 'bg-sky-400'
                  }`}
                  style={{ width: `${staminaPct}%` }}
                />
              </span>
            </div>
            <button
              type="button"
              data-testid="hud-dodge-pill"
              onClick={() => onDodge?.()}
              className={`px-2 py-0.5 rounded-md border font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                combat.dodgeIFrameActive
                  ? 'border-sky-300 bg-sky-500/30 text-sky-100'
                  : combat.dodgeCooldownSec > 0
                    ? 'border-stone-700 bg-stone-900/70 text-stone-400'
                    : 'border-sky-400/45 bg-sky-950/50 text-sky-200 hover:bg-sky-900/60'
              }`}
              title="Dodge Roll (J or Double-Tap Shift)"
            >
              {combat.dodgeIFrameActive
                ? 'IFRAME'
                : combat.dodgeCooldownSec > 0
                  ? `Dodge ${combat.dodgeCooldownSec.toFixed(1)}s`
                  : 'Dodge (J)'}
            </button>
            <button
              type="button"
              data-testid="hud-guard-pill"
              onPointerDown={() => onBlockHoldChange?.(true)}
              onPointerUp={() => onBlockHoldChange?.(false)}
              onPointerLeave={() => onBlockHoldChange?.(false)}
              onPointerCancel={() => onBlockHoldChange?.(false)}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                combat.parryWindowActive
                  ? 'border-yellow-300 bg-amber-500/35 text-yellow-100'
                  : combat.blockActive
                    ? 'border-slate-300 bg-slate-600/40 text-slate-100'
                    : 'border-amber-400/35 bg-stone-900/60 text-stone-200 hover:bg-stone-800/70'
              }`}
              title="Hold N to Guard — timed press triggers Perfect Parry!"
            >
              <Shield className="w-3 h-3 shrink-0" />
              <span>
                {combat.parryWindowActive
                  ? 'PARRY!'
                  : combat.blockActive
                    ? 'GUARD'
                    : 'Guard (N)'}
              </span>
            </button>
          </div>
        )}

        <QuickHotbar
          hero={hud.hero}
          hotbarSlots={hud.hotbarSlots}
          selectedHotbarIndex={hud.selectedHotbarIndex}
          offHandItem={hud.offHandItem}
          itemCounts={hud.itemCounts}
          playerBlockY={hud.playerBlockY}
          isUnderground={hud.isUnderground}
          onSelectSlot={onSelectHotbarSlot}
          onSwapHands={onSwapHands}
          onTriggerOffHand={onTriggerOffHand}
          onTriggerBothHands={onTriggerBothHands}
        />

        {hud.cameraMode !== 'front' && (() => {
          const reticleMode = hud.targetMob?.hostile
            ? 'hostile'
            : hud.targetBlock?.isPlaced
              ? 'placed'
              : hud.targetBlock?.breakable
                ? 'mine'
                : 'neutral';
          const tacticalTicks = hud.cameraMode === 'fpp' || hud.freeLook360;
          const dotColor =
            reticleMode === 'hostile'
              ? 'bg-rose-400'
              : reticleMode === 'placed'
                ? 'bg-cyan-300'
                : reticleMode === 'mine'
                  ? 'bg-amber-300'
                  : 'bg-amber-100/85';
          const ringColor =
            reticleMode === 'hostile'
              ? 'border-rose-400/90'
              : reticleMode === 'placed'
                ? 'border-cyan-300/85'
                : reticleMode === 'mine'
                  ? 'border-amber-300/80'
                  : 'border-amber-100/35';
          return (
            <div
              aria-hidden="true"
              data-testid="aim-reticle"
              data-reticle-mode={reticleMode}
              className="pointer-events-none fixed inset-0 flex items-center justify-center z-10"
            >
              <div
                className={`relative flex items-center justify-center ${
                  tacticalTicks ? 'w-5 h-5 opacity-85' : reticleMode === 'neutral' ? 'w-3 h-3 opacity-60' : 'w-4 h-4 opacity-90'
                }`}
              >
                {reticleMode !== 'neutral' && (
                  <span className={`absolute inset-0 rounded-full border ${ringColor}`} />
                )}
                {tacticalTicks && (
                  <>
                    <span className={`absolute left-1/2 -top-0.5 -translate-x-1/2 w-[1.5px] h-1.5 ${dotColor}`} />
                    <span className={`absolute left-1/2 -bottom-0.5 -translate-x-1/2 w-[1.5px] h-1.5 ${dotColor}`} />
                    <span className={`absolute top-1/2 -left-0.5 -translate-y-1/2 h-[1.5px] w-1.5 ${dotColor}`} />
                    <span className={`absolute top-1/2 -right-0.5 -translate-y-1/2 h-[1.5px] w-1.5 ${dotColor}`} />
                  </>
                )}
                <span
                  className={`w-[5px] h-[5px] rounded-full ${dotColor} shadow-[0_0_0_1.5px_rgba(12,10,9,0.82)]`}
                />
              </div>
            </div>
          );
        })()}

        {!showTouchControls && (
          <div className="hud-panel px-3.5 py-1 rounded-xl text-[11px] text-stone-300/90 hidden sm:block">
            WASD Move · Shift Sprint · 2×Shift/J Dodge · N Guard/Parry · U Skill · Space Jump · E Interact · H Mount · LMB Attack/Mine · F5 Camera · L 360°
          </div>
        )}
      </div>
    </div>
  );
};
