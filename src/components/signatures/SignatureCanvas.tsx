import React, { useRef, useEffect, useState, useCallback } from 'react';

interface SignatureCanvasProps {
  onSignatureChange: (dataUrl: string | null) => void;
  width?: number;
  height?: number;
  clientPalette?: boolean;
}

export const SignatureCanvas: React.FC<SignatureCanvasProps> = ({
  onSignatureChange,
  width = 500,
  height = 150,
  clientPalette = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [isEmpty, setIsEmpty] = useState(true);
  const lastPos = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = clientPalette ? '#0c0a09' : '#1e293b';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  }, [clientPalette]);

  const getPos = (e: React.MouseEvent | React.TouchEvent, canvas: HTMLCanvasElement) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    if ('touches' in e) {
      const t = e.touches[0];
      return { x: (t.clientX - rect.left) * scaleX, y: (t.clientY - rect.top) * scaleY };
    }
    return { x: (e.clientX - rect.left) * scaleX, y: (e.clientY - rect.top) * scaleY };
  };

  const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    setIsDrawing(true);
    lastPos.current = getPos(e, canvas);
  };

  const draw = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const pos = getPos(e, canvas);
    if (lastPos.current) {
      ctx.beginPath();
      ctx.moveTo(lastPos.current.x, lastPos.current.y);
      ctx.lineTo(pos.x, pos.y);
      ctx.stroke();
    }
    lastPos.current = pos;
    if (isEmpty) {
      setIsEmpty(false);
      onSignatureChange(canvas.toDataURL('image/png'));
    }
  }, [isDrawing, isEmpty, onSignatureChange]);

  const stopDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    if (!isDrawing) return;
    setIsDrawing(false);
    lastPos.current = null;
    const canvas = canvasRef.current;
    if (canvas && !isEmpty) {
      onSignatureChange(canvas.toDataURL('image/png'));
    }
  };

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    draw(e);
    const canvas = canvasRef.current;
    if (!canvas || isEmpty) return;
    onSignatureChange(canvas.toDataURL('image/png'));
  }, [draw, isEmpty, onSignatureChange]);

  const clear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    setIsEmpty(true);
    onSignatureChange(null);
  };

  return (
    <div className={clientPalette ? 'signature-canvas--client' : undefined}>
      <div
        style={{
          border: `2px solid ${clientPalette ? 'var(--color-stone-border)' : '#e2e8f0'}`,
          borderRadius: clientPalette ? 'var(--radius-inputs)' : '8px',
          overflow: 'hidden',
          background: '#fff',
          cursor: 'crosshair',
          touchAction: 'none',
          userSelect: 'none'
        }}
      >
        <canvas
          ref={canvasRef}
          width={width}
          height={height}
          role="img"
          aria-label="Signature drawing area. Draw your signature using a mouse, touch, or stylus."
          style={{ display: 'block', width: '100%', height: `${height}px` }}
          onMouseDown={startDrawing}
          onMouseMove={handleMouseMove}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={stopDrawing}
        />
      </div>
      <div style={{ marginTop: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span role="status" aria-live="polite" style={{ fontSize: '13px', color: clientPalette ? 'var(--color-warm-gray)' : '#64748b' }}>
          {isEmpty ? 'Draw your signature above' : '✓ Signature drawn'}
        </span>
        <button
          type="button"
          onClick={clear}
          style={{
            background: 'none',
            border: `1px solid ${clientPalette ? 'var(--color-stone-border)' : '#e2e8f0'}`,
            borderRadius: clientPalette ? 'var(--radius-buttons)' : '6px',
            padding: '4px 10px',
            fontSize: '13px',
            color: clientPalette ? 'var(--color-ink-black)' : '#64748b',
            cursor: 'pointer'
          }}
        >
          Clear
        </button>
      </div>
    </div>
  );
};
