import { useRef, type PointerEvent as ReactPointerEvent } from 'react';

interface TouchControlsProps {
  onMove: (x: number, y: number) => void;
  onInteract: (pressed: boolean) => void;
  onSecondary: () => void;
  onHold: (pressed: boolean) => void;
}

function PressButton({ label, onPress }: { label: string; onPress: (pressed: boolean) => void }) {
  const press = (e: ReactPointerEvent<HTMLButtonElement>, pressed: boolean) => {
    e.preventDefault();
    e.stopPropagation();
    if (pressed) e.currentTarget.setPointerCapture(e.pointerId);
    onPress(pressed);
  };
  return (
    <button
      className="touch-button"
      type="button"
      onPointerDown={(e) => press(e, true)}
      onPointerUp={(e) => press(e, false)}
      onPointerCancel={(e) => press(e, false)}
      onLostPointerCapture={() => onPress(false)}
    >
      {label}
    </button>
  );
}

export function TouchControls({ onMove, onInteract, onSecondary, onHold }: TouchControlsProps) {
  const pointer = useRef<number | null>(null);
  const updateMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointer.current !== e.pointerId) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const limit = rect.width * 0.34;
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    const distance = Math.hypot(dx, dy);
    const scale = distance > limit ? limit / distance : 1;
    const knob = e.currentTarget.querySelector('span');
    if (knob) knob.style.transform = `translate(${dx * scale}px, ${dy * scale}px)`;
    onMove(dx * scale / limit, -dy * scale / limit);
  };
  const stopMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointer.current !== e.pointerId) return;
    pointer.current = null;
    const knob = e.currentTarget.querySelector('span');
    if (knob) knob.style.transform = '';
    onMove(0, 0);
  };

  return (
    <div className="touch-controls" aria-label="Dokunmatik kontroller">
      <div
        className="touch-stick"
        role="application"
        aria-label="Yürüme yönü"
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          pointer.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateMove(e);
        }}
        onPointerMove={updateMove}
        onPointerUp={stopMove}
        onPointerCancel={stopMove}
        onLostPointerCapture={(e) => {
          pointer.current = null;
          e.currentTarget.querySelector('span')?.style.removeProperty('transform');
          onMove(0, 0);
        }}
      >
        <span />
      </div>
      <div className="touch-actions">
        <PressButton label="Etkileş" onPress={onInteract} />
        <PressButton label="F" onPress={(pressed) => { if (pressed) onSecondary(); }} />
        <PressButton label="Tut / soy" onPress={onHold} />
      </div>
    </div>
  );
}
