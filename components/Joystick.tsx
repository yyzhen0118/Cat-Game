import React, { useRef, useState, useEffect, useCallback } from 'react';
import { JoystickOutput } from '../types';

interface JoystickProps {
  side: 'left' | 'right';
  onInput: (output: JoystickOutput) => void;
  className?: string;
}

const Joystick: React.FC<JoystickProps> = ({ side, onInput, className }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(false);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [pointerId, setPointerId] = useState<number | null>(null);

  const maxRadius = 40;

  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    if (pointerId !== null) return; // Already tracking a pointer
    
    // Only accept left/right half touches roughly based on side if needed, 
    // but the component placement handles strictly via CSS usually.
    // Here we just claim the pointer.
    e.currentTarget.setPointerCapture(e.pointerId);
    setPointerId(e.pointerId);
    setActive(true);
    updatePosition(e.clientX, e.clientY);
  }, [pointerId]);

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (e.pointerId !== pointerId) return;
    updatePosition(e.clientX, e.clientY);
  }, [pointerId]);

  const handlePointerUp = useCallback((e: React.PointerEvent) => {
    if (e.pointerId !== pointerId) return;
    setActive(false);
    setPos({ x: 0, y: 0 });
    setPointerId(null);
    onInput({ x: 0, y: 0, angle: 0, active: false });
  }, [pointerId, onInput]);

  const updatePosition = (clientX: number, clientY: number) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    const dx = clientX - centerX;
    const dy = clientY - centerY;
    const distance = Math.sqrt(dx * dx + dy * dy);
    const angle = Math.atan2(dy, dx);

    let clampedDist = distance;
    if (distance > maxRadius) {
      clampedDist = maxRadius;
    }

    const x = Math.cos(angle) * clampedDist;
    const y = Math.sin(angle) * clampedDist;

    setPos({ x, y });

    // Normalize output -1 to 1
    onInput({
      x: x / maxRadius,
      y: y / maxRadius,
      angle,
      active: true
    });
  };

  return (
    <div
      ref={containerRef}
      className={`absolute bottom-8 w-32 h-32 rounded-full bg-white/20 backdrop-blur-sm border-2 border-white/30 touch-none select-none flex items-center justify-center ${side === 'left' ? 'left-8' : 'right-8'} ${className}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      {/* Stick */}
      <div
        className="w-12 h-12 rounded-full bg-white shadow-lg pointer-events-none absolute transition-transform duration-75"
        style={{
          transform: `translate(${pos.x}px, ${pos.y}px)`,
          boxShadow: active ? '0 0 15px rgba(255, 255, 255, 0.6)' : 'none'
        }}
      />
      {/* Icon/Label */}
      <div className="absolute opacity-30 pointer-events-none text-white font-bold text-xs uppercase">
        {side === 'left' ? 'Move' : 'Skill'}
      </div>
    </div>
  );
};

export default Joystick;