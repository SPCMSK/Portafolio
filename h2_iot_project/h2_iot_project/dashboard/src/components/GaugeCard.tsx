import React, { useId } from 'react';
import type { AlertStatus } from './KpiCard';

interface GaugeCardProps {
  label: string;
  value: number;
  unit: string;
  min?: number;
  max?: number;
  color?: 'cyan' | 'emerald' | 'amber' | 'red' | 'purple';
  decimals?: number;
  status?: AlertStatus;
}

const COLOR_MAP = {
  cyan: { stroke: '#06b6d4', trail: 'rgba(6, 182, 212, 0.15)' },
  emerald: { stroke: '#10b981', trail: 'rgba(16, 185, 129, 0.15)' },
  amber: { stroke: '#f59e0b', trail: 'rgba(245, 158, 11, 0.15)' },
  red: { stroke: '#ef4444', trail: 'rgba(239, 68, 68, 0.15)' },
  purple: { stroke: '#8b5cf6', trail: 'rgba(139, 92, 246, 0.15)' },
};

export const GaugeCard: React.FC<GaugeCardProps> = ({
  label,
  value,
  unit,
  min = 0,
  max = 100,
  color = 'cyan',
  decimals = 1,
  status = 'normal',
}) => {
  const safeValue = isNaN(value) ? 0 : value;
  const percentage = Math.min(Math.max((safeValue - min) / (max - min), 0), 1);
  const strokeColor = COLOR_MAP[color].stroke;
  const trailColor = COLOR_MAP[color].trail;
  
  const cx = 60;
  const cy = 60;
  const radius = 46;
  const strokeWidth = 8;
  const circumference = 2 * Math.PI * radius;
  
  // Ángulo del arco (260 grados para dejar un hueco abajo)
  const arcAngle = 260;
  const arcLength = (arcAngle / 360) * circumference;
  const gapLength = circumference - arcLength;
  
  // Longitud de la barra de progreso
  const progressLength = arcLength * percentage;
  // Rotación inicial para que el gap quede centrado abajo
  const rotateAngle = 90 + (360 - arcAngle) / 2;

  // ID único para gradientes y filtros
  const uniqueId = useId().replace(/:/g, '');

  // Generar ticks (marcas)
  const renderTicks = () => {
    const ticks = [];
    const numTicks = 9; 
    for (let i = 0; i < numTicks; i++) {
      const currentAngle = rotateAngle + (i / (numTicks - 1)) * arcAngle;
      const angleRad = (currentAngle * Math.PI) / 180;
      const r1 = radius - 14;
      const r2 = radius - 10;
      
      const x1 = cx + r1 * Math.cos(angleRad);
      const y1 = cy + r1 * Math.sin(angleRad);
      const x2 = cx + r2 * Math.cos(angleRad);
      const y2 = cy + r2 * Math.sin(angleRad);
      
      ticks.push(
        <line 
          key={i} 
          x1={x1} y1={y1} x2={x2} y2={y2} 
          stroke="rgba(255,255,255,0.15)" 
          strokeWidth="1.5" 
          strokeLinecap="round" 
        />
      );
    }
    return ticks;
  };

  return (
    <div className={`glass-card flex flex-col items-center px-4 pt-5 pb-6 relative overflow-hidden group transition-all duration-300 hover:shadow-lg hover:-translate-y-0.5 border ${
      status === 'danger' ? 'border-red-500/50 shadow-[0_0_15px_rgba(239,68,68,0.2)]' : 
      status === 'warning' ? 'border-amber-500/50 shadow-[0_0_15px_rgba(245,158,11,0.2)]' : 
      'border-transparent hover:border-white/10'
    }`}>
      
      {/* Título Arriba */}
      <div className="w-full text-center mb-4 z-10">
        <span className="text-xs font-bold text-slate-300 uppercase tracking-widest block leading-tight px-2">
          {label}
        </span>
      </div>

      <div className="relative w-40 h-40 flex items-center justify-center">
        {/* SVG Gauge */}
        <svg viewBox="0 0 120 120" className="absolute top-0 left-0 w-full h-full drop-shadow-xl">
          <defs>
            <linearGradient id={`grad-${uniqueId}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={strokeColor} stopOpacity="0.8" />
              <stop offset="100%" stopColor={strokeColor} stopOpacity="1" />
            </linearGradient>
            <filter id={`glow-${uniqueId}`} x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
              <feMerge>
                <feMergeNode in="coloredBlur"/>
                <feMergeNode in="SourceGraphic"/>
              </feMerge>
            </filter>
          </defs>
          
          {/* Ticks de escala */}
          {renderTicks()}

          {/* Grupo rotado para alinear el gap abajo */}
          <g transform={`rotate(${rotateAngle}, ${cx}, ${cy})`}>
            {/* Background Arc */}
            <circle
              cx={cx} cy={cy} r={radius}
              stroke={trailColor} 
              strokeWidth={strokeWidth} 
              fill="transparent"
              strokeDasharray={`${arcLength} ${gapLength}`}
              strokeLinecap="round"
            />
            
            {/* Progress Arc */}
            <circle
              cx={cx} cy={cy} r={radius}
              stroke={`url(#grad-${uniqueId})`} 
              strokeWidth={strokeWidth} 
              fill="transparent"
              strokeDasharray={`${progressLength > 0 ? progressLength : 0.001} ${circumference}`}
              strokeLinecap="round"
              className="transition-all duration-1000 ease-out"
              filter={`url(#glow-${uniqueId})`}
            />
          </g>
        </svg>

        {/* Texto central de valor */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pt-2">
          <span className="text-3xl font-black text-white tracking-tighter drop-shadow-md leading-none" style={{ textShadow: `0 0 10px ${strokeColor}40` }}>
            {safeValue.toFixed(decimals)}
          </span>
          <span className="text-xs font-bold text-slate-300 uppercase tracking-widest mt-1">
            {unit}
          </span>
        </div>

        {/* Etiquetas Mínimo y Máximo */}
        <div className="absolute bottom-2 left-4 text-xs font-semibold text-slate-400 bg-[#050b14]/50 px-1.5 rounded">{min}</div>
        <div className="absolute bottom-2 right-4 text-xs font-semibold text-slate-400 bg-[#050b14]/50 px-1.5 rounded">{max}</div>
      </div>
    </div>
  );
};
