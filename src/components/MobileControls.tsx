import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Box, MessageSquare, Shield, Swords, Trash2, Wind } from 'lucide-react';
import {
  computeJoystickVector,
  mapClientToLocal,
  mapScreenDeltaToLocal,
} from '../game/traversalPhysics';

interface MobileControlsProps {
  visible: boolean;
  rotatedLandscape?: boolean;
  isUnderwater: boolean;
  canDive: boolean;
  mounted: boolean;
  horsePromptMode: 'mount' | 'dismount' | 'whistle';
  showMountButton: boolean;
  interactLabel: string | null;
  onMoveVector: (x: number, z: number, sprinting: boolean) => void;
  onToggleHorse: () => void;
  onInteract: () => void;
  onAttack: () => void;
  onAttackHoldChange: (held: boolean) => void;
  onJump: () => void;
  holdingPlaceable?: boolean;
  onPlace?: () => void;
  canRemovePlacedBlock?: boolean;
  onRemovePlacedBlock?: () => void;
  onSwimUpChange: (held: boolean) => void;
  onSwimDownChange: (held: boolean) => void;
  onDodge?: () => void;
  onBlockHoldChange?: (held: boolean) => void;
}

const MAX_RADIUS = 46;

export const MobileControls: React.FC<MobileControlsProps> = ({
  visible,
  rotatedLandscape = false,
  isUnderwater,
  canDive,
  mounted,
  horsePromptMode,
  showMountButton,
  interactLabel,
  onMoveVector,
  onToggleHorse,
  onInteract,
  onAttack,
  onAttackHoldChange,
  onJump,
  holdingPlaceable = false,
  onPlace,
  canRemovePlacedBlock = false,
  onRemovePlacedBlock,
  onSwimUpChange,
  onSwimDownChange,
  onDodge,
  onBlockHoldChange,
}) => {
  const zoneRef = useRef<HTMLDivElement | null>(null);
  const baseRef = useRef<HTMLDivElement | null>(null);
  const knobRef = useRef<HTMLDivElement | null>(null);
  const touchIdRef = useRef<number | null>(null);
  const originRef = useRef({ x: 0, y: 0 });
  const attackTouchIdRef = useRef<number | null>(null);
  const blockTouchIdRef = useRef<number | null>(null);
  const swimUpTouchIdRef = useRef<number | null>(null);
  const swimDownTouchIdRef = useRef<number | null>(null);
  const lastTouchTapRef = useRef<Record<string, number>>({});
  const [joyActive, setJoyActive] = useState(false);
  const [joySprint, setJoySprint] = useState(false);

  const onMoveVectorRef = useRef(onMoveVector);
  onMoveVectorRef.current = onMoveVector;
  const onAttackHoldRef = useRef(onAttackHoldChange);
  onAttackHoldRef.current = onAttackHoldChange;
  const onBlockHoldRef = useRef(onBlockHoldChange);
  onBlockHoldRef.current = onBlockHoldChange;
  const onSwimUpRef = useRef(onSwimUpChange);
  onSwimUpRef.current = onSwimUpChange;
  const onSwimDownRef = useRef(onSwimDownChange);
  onSwimDownRef.current = onSwimDownChange;

  const fireOncePerGesture = (key: string, fn: () => void, fromTouch: boolean) => {
    const now = performance.now();
    if (fromTouch) {
      lastTouchTapRef.current[key] = now;
      fn();
      return;
    }
    const lastTouch = lastTouchTapRef.current[key] ?? -1000;
    if (now - lastTouch < 420) return;
    fn();
  };

  const resetAll = useCallback(() => {
    touchIdRef.current = null;
    attackTouchIdRef.current = null;
    blockTouchIdRef.current = null;
    swimUpTouchIdRef.current = null;
    swimDownTouchIdRef.current = null;
    setJoyActive(false);
    setJoySprint(false);
    onMoveVectorRef.current(0, 0, false);
    onAttackHoldRef.current(false);
    onBlockHoldRef.current?.(false);
    onSwimUpRef.current(false);
    onSwimDownRef.current(false);
    if (baseRef.current) {
      baseRef.current.style.left = '';
      baseRef.current.style.top = '';
    }
    if (knobRef.current) {
      knobRef.current.style.transform = 'translate(0px, 0px)';
    }
  }, []);

  useEffect(() => {
    if (!visible) {
      resetAll();
      return;
    }
    const onVisibility = () => {
      if (document.hidden) resetAll();
    };
    window.addEventListener('blur', resetAll);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('blur', resetAll);
      document.removeEventListener('visibilitychange', onVisibility);
      resetAll();
    };
  }, [visible, resetAll]);

  const resetStick = useCallback(() => {
    touchIdRef.current = null;
    setJoyActive(false);
    setJoySprint(false);
    onMoveVectorRef.current(0, 0, false);
    if (baseRef.current) {
      baseRef.current.style.left = '';
      baseRef.current.style.top = '';
    }
    if (knobRef.current) {
      knobRef.current.style.transform = 'translate(0px, 0px)';
    }
  }, []);

  const handleZoneTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (touchIdRef.current !== null || !zoneRef.current) return;
    const t = e.changedTouches[0];
    if (!t) return;
    touchIdRef.current = t.identifier;
    const rect = zoneRef.current.getBoundingClientRect();
    const ox = t.clientX;
    const oy = t.clientY;
    originRef.current = { x: ox, y: oy };
    const localPt = mapClientToLocal(ox, oy, rect, rotatedLandscape);
    setJoyActive(true);
    setJoySprint(false);
    if (baseRef.current) {
      baseRef.current.style.left = `${localPt.x - 56}px`;
      baseRef.current.style.top = `${localPt.y - 56}px`;
    }
    if (knobRef.current) {
      knobRef.current.style.transform = 'translate(0px, 0px)';
    }
  };

  const handleZoneTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier !== touchIdRef.current) continue;
      const mapped = mapScreenDeltaToLocal(
        t.clientX - originRef.current.x,
        t.clientY - originRef.current.y,
        rotatedLandscape,
      );
      const vec = computeJoystickVector(mapped.dx, mapped.dy, MAX_RADIUS);
      if (knobRef.current) {
        knobRef.current.style.transform = `translate(${vec.knobX}px, ${vec.knobY}px)`;
      }
      setJoySprint((prev) => (prev === vec.sprinting ? prev : vec.sprinting));
      onMoveVectorRef.current(vec.x, vec.z, vec.sprinting);
    }
  };

  const handleZoneTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === touchIdRef.current) {
        resetStick();
        return;
      }
    }
    if (e.touches.length === 0) resetStick();
  };

  const releaseAttack = () => {
    attackTouchIdRef.current = null;
    onAttackHoldRef.current(false);
  };

  const handleAttackStart = (e: React.TouchEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const t = e.changedTouches[0];
    if (t) attackTouchIdRef.current = t.identifier;
    onAttack();
    onAttackHoldRef.current(true);
  };

  const handleAttackEnd = (e: React.TouchEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (attackTouchIdRef.current === null) {
      onAttackHoldRef.current(false);
      return;
    }
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === attackTouchIdRef.current) {
        releaseAttack();
        return;
      }
    }
    if (e.touches.length === 0) releaseAttack();
  };

  const releaseBlock = () => {
    blockTouchIdRef.current = null;
    onBlockHoldRef.current?.(false);
  };

  const handleBlockStart = (e: React.TouchEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const t = e.changedTouches[0];
    if (t) blockTouchIdRef.current = t.identifier;
    onBlockHoldRef.current?.(true);
  };

  const handleBlockEnd = (e: React.TouchEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (blockTouchIdRef.current === null) {
      onBlockHoldRef.current?.(false);
      return;
    }
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === blockTouchIdRef.current) {
        releaseBlock();
        return;
      }
    }
    if (e.touches.length === 0) releaseBlock();
  };

  const handleSwimUpStart = (e: React.TouchEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const t = e.changedTouches[0];
    if (t) swimUpTouchIdRef.current = t.identifier;
    onSwimUpRef.current(true);
    onJump();
  };

  const handleSwimUpEnd = (e: React.TouchEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === swimUpTouchIdRef.current) {
        swimUpTouchIdRef.current = null;
        onSwimUpRef.current(false);
        return;
      }
    }
    if (e.touches.length === 0) {
      swimUpTouchIdRef.current = null;
      onSwimUpRef.current(false);
    }
  };

  const handleSwimDownStart = (e: React.TouchEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const t = e.changedTouches[0];
    if (t) swimDownTouchIdRef.current = t.identifier;
    onSwimDownRef.current(true);
  };

  const handleSwimDownEnd = (e: React.TouchEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === swimDownTouchIdRef.current) {
        swimDownTouchIdRef.current = null;
        onSwimDownRef.current(false);
        return;
      }
    }
    if (e.touches.length === 0) {
      swimDownTouchIdRef.current = null;
      onSwimDownRef.current(false);
    }
  };

  if (!visible) return null;

  const showSwimControls = isUnderwater || canDive;

  return (
    <>
      {/* Floating / Dynamic Virtual Joystick zone on lower-left half */}
      <div
        ref={zoneRef}
        data-joystick-zone="true"
        data-testid="mobile-joystick-zone"
        onTouchStart={handleZoneTouchStart}
        onTouchMove={handleZoneTouchMove}
        onTouchEnd={handleZoneTouchEnd}
        onTouchCancel={resetStick}
        aria-label="Movement Joystick Area"
        className="fixed left-0 bottom-0 w-[44vw] max-w-[260px] h-[44dvh] max-h-[260px] z-20 touch-none"
        style={{
          paddingLeft: 'max(0.75rem, env(safe-area-inset-left))',
          paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
        }}
      >
        <div
          ref={baseRef}
          data-sprint={joySprint ? 'true' : 'false'}
          data-testid="mobile-joystick-base"
          className={`touch-joystick-base absolute w-28 h-28 rounded-full pointer-events-none transition-opacity duration-150 ${
            joyActive ? 'opacity-95' : 'opacity-55 left-4 bottom-5'
          }`}
          style={
            !joyActive
              ? {
                  left: 'max(1rem, env(safe-area-inset-left))',
                  bottom: 'max(1.25rem, env(safe-area-inset-bottom))',
                }
              : undefined
          }
        >
          {/* Outer subtle sprint ring indicator */}
          <div
            aria-hidden="true"
            className={`absolute inset-2 rounded-full border border-dashed transition-colors ${
              joySprint ? 'border-amber-300/90' : 'border-amber-200/25'
            }`}
          />
          <div
            ref={knobRef}
            className="touch-joystick-knob absolute left-1/2 top-1/2 w-11 h-11 -ml-[22px] -mt-[22px] rounded-full pointer-events-none"
          />
          {joySprint && (
            <span className="absolute -top-5 left-1/2 -translate-x-1/2 text-[9px] font-bold uppercase tracking-wider text-amber-200 drop-shadow whitespace-nowrap">
              Sprint
            </span>
          )}
        </div>
      </div>

      {/* Right-side Thumb-Arc Action Controls */}
      <div
        data-touch-controls="true"
        data-testid="mobile-thumb-arc"
        className="fixed z-20 pointer-events-none select-none"
        style={{
          right: 'max(0.75rem, env(safe-area-inset-right))',
          bottom: 'max(1.1rem, env(safe-area-inset-bottom))',
        }}
      >
        <div className="relative w-[186px] h-[206px]">
          {/* Contextual Interact button (only shown when in range of NPC/chest/gate/resource) */}
          {interactLabel && (
            <button
              type="button"
              data-testid="mobile-interact-btn"
              onTouchStart={(e) => e.stopPropagation()}
              onClick={onInteract}
              className={`hud-panel pointer-events-auto absolute px-3 h-10 rounded-2xl text-sky-100 font-semibold text-[11px] flex items-center gap-1.5 active:scale-95 transition-transform border-sky-400/55 whitespace-nowrap shadow-lg ${
                showSwimControls ? 'right-[4px] bottom-[228px]' : 'right-[64px] bottom-[152px]'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5 shrink-0 text-sky-300" />
              <span className="max-w-[92px] truncate">{interactLabel}</span>
            </button>
          )}

          {/* Contextual Mount / Dismount button (only shown for Great Gama or when mounted) */}
          {showMountButton && (
            <button
              type="button"
              data-testid="mobile-mount-btn"
              onTouchStart={(e) => e.stopPropagation()}
              onClick={onToggleHorse}
              aria-label={mounted ? 'Dismount Horse' : 'Mount or Whistle Horse'}
              className="hud-panel pointer-events-auto absolute right-[6px] top-[2px] w-12 h-12 rounded-full text-amber-200 font-bold text-[10px] flex flex-col items-center justify-center active:scale-95 transition-transform border-amber-400/45"
            >
              <span className="text-xs leading-none">H</span>
              <span className="text-[9px] font-semibold">
                {horsePromptMode === 'dismount' ? 'Off' : horsePromptMode === 'mount' ? 'Ride' : 'Call'}
              </span>
            </button>
          )}

          {/* Swim Up / Down vertical pair when submerged */}
          {showSwimControls ? (
            <>
              <button
                type="button"
                data-testid="mobile-swim-up-btn"
                onTouchStart={handleSwimUpStart}
                onTouchEnd={handleSwimUpEnd}
                onTouchCancel={handleSwimUpEnd}
                onMouseDown={() => onSwimUpRef.current(true)}
                onMouseUp={() => onSwimUpRef.current(false)}
                onMouseLeave={() => onSwimUpRef.current(false)}
                aria-label="Swim Up"
                className="hud-panel pointer-events-auto absolute right-[94px] bottom-[70px] w-13 h-13 rounded-full text-cyan-100 font-semibold text-[9px] flex flex-col items-center justify-center active:scale-95 transition-transform border-cyan-300/60 bg-cyan-950/65"
              >
                <ArrowUp className="w-5 h-5" />
                <span>Up</span>
              </button>
              <button
                type="button"
                data-testid="mobile-swim-down-btn"
                onTouchStart={handleSwimDownStart}
                onTouchEnd={handleSwimDownEnd}
                onTouchCancel={handleSwimDownEnd}
                onMouseDown={() => onSwimDownRef.current(true)}
                onMouseUp={() => onSwimDownRef.current(false)}
                onMouseLeave={() => onSwimDownRef.current(false)}
                aria-label="Swim Down"
                className="hud-panel pointer-events-auto absolute right-[98px] bottom-[6px] w-13 h-13 rounded-full text-cyan-100 font-semibold text-[9px] flex flex-col items-center justify-center active:scale-95 transition-transform border-cyan-300/60 bg-cyan-950/65"
              >
                <ArrowDown className="w-5 h-5" />
                <span>Dive</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              data-testid="mobile-jump-btn"
              onTouchStart={(e) => {
                e.stopPropagation();
                fireOncePerGesture('jump', onJump, true);
              }}
              onClick={() => fireOncePerGesture('jump', onJump, false)}
              aria-label="Jump"
              className="hud-panel pointer-events-auto absolute right-[94px] bottom-[12px] w-14 h-14 rounded-full text-sky-100 font-semibold text-[10px] flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-transform border-sky-300/50"
            >
              <ArrowUp className="w-5 h-5" />
              <span>Jump</span>
            </button>
          )}

          {/* Dodge Roll & Hold Guard/Parry Buttons (land combat parity) */}
          {!showSwimControls && onDodge && (
            <button
              type="button"
              data-testid="mobile-dodge-btn"
              onTouchStart={(e) => {
                e.stopPropagation();
                fireOncePerGesture('dodge', onDodge, true);
              }}
              onClick={() => fireOncePerGesture('dodge', onDodge, false)}
              aria-label="Dodge Roll"
              className="hud-panel pointer-events-auto absolute right-[84px] bottom-[80px] w-12 h-12 rounded-full text-sky-200 border-sky-300/55 font-semibold text-[9px] flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-transform shadow-md"
            >
              <Wind className="w-4 h-4 text-sky-300" />
              <span>Roll</span>
            </button>
          )}
          {!showSwimControls && onBlockHoldChange && (
            <button
              type="button"
              data-testid="mobile-guard-btn"
              onTouchStart={handleBlockStart}
              onTouchEnd={handleBlockEnd}
              onTouchCancel={releaseBlock}
              onMouseDown={() => onBlockHoldRef.current?.(true)}
              onMouseUp={releaseBlock}
              onMouseLeave={releaseBlock}
              aria-label="Hold to Guard or Parry"
              className="hud-panel pointer-events-auto absolute right-[140px] bottom-[82px] w-12 h-12 rounded-full text-amber-100 border-amber-300/50 font-semibold text-[9px] flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-transform shadow-md"
            >
              <Shield className="w-4 h-4 text-amber-300" />
              <span>Guard</span>
            </button>
          )}

          {/* Contextual Remove / Salvage Placed Block button (shown only when aiming at a player-placed block) */}
          {canRemovePlacedBlock && onRemovePlacedBlock && (
            <button
              type="button"
              data-testid="mobile-remove-btn"
              onTouchStart={(e) => {
                e.stopPropagation();
                fireOncePerGesture('remove', onRemovePlacedBlock, true);
              }}
              onClick={() => fireOncePerGesture('remove', onRemovePlacedBlock, false)}
              aria-label="Remove Placed Block"
              className="hud-panel pointer-events-auto absolute right-[156px] bottom-[14px] w-[54px] h-[46px] rounded-2xl text-cyan-100 border-cyan-300/75 bg-cyan-950/80 font-semibold text-[9px] flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-transform shadow-lg"
            >
              <Trash2 className="w-3.5 h-3.5 text-cyan-300" />
              <span>Remove</span>
            </button>
          )}

          {/* Dedicated Place Block / Torch Button (avoids conflicting with Strike/Mine or Swim controls) */}
          {onPlace && (
            <button
              type="button"
              data-testid="mobile-place-btn"
              onTouchStart={(e) => {
                e.stopPropagation();
                fireOncePerGesture('place', onPlace, true);
              }}
              onClick={() => fireOncePerGesture('place', onPlace, false)}
              aria-label="Place Block or Torch"
              className={`hud-panel pointer-events-auto absolute right-[16px] bottom-[94px] w-[52px] h-[52px] rounded-full font-semibold text-[9px] flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-transform ${
                holdingPlaceable
                  ? 'text-amber-100 border-amber-300/80 shadow-[0_0_12px_rgba(251,191,36,0.35)]'
                  : 'text-sky-100/85 border-sky-300/40'
              }`}
            >
              <Box className="w-4 h-4" />
              <span>Place</span>
            </button>
          )}

          {/* Large Primary Strike / Mine Button (supports press-and-hold repeat with touchcancel safety) */}
          <button
            type="button"
            data-testid="mobile-attack-btn"
            onTouchStart={handleAttackStart}
            onTouchEnd={handleAttackEnd}
            onTouchCancel={releaseAttack}
            onMouseDown={() => {
              onAttack();
              onAttackHoldRef.current(true);
            }}
            onMouseUp={releaseAttack}
            onMouseLeave={releaseAttack}
            aria-label="Strike or Mine"
            className="pointer-events-auto absolute right-[4px] bottom-[6px] w-[78px] h-[78px] rounded-full bg-gradient-to-br from-amber-500/95 to-red-700/95 text-white font-bold text-[11px] tracking-wide shadow-xl active:scale-95 transition-transform border-2 border-amber-200/60 flex flex-col items-center justify-center gap-0.5"
          >
            <Swords className="w-6 h-6" />
            <span>Strike</span>
          </button>
        </div>
      </div>
    </>
  );
};
