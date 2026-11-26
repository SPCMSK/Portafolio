import React from 'react';
import type { H2SensorData } from '../hooks/useMqtt';
import type { AlertStatus } from './KpiCard';

interface H2SensorCardProps {
  data: H2SensorData | null;
  status: AlertStatus;
}

export const H2SensorCard: React.FC<H2SensorCardProps> = ({ data, status }) => {
  if (!data) {
    return (
      <div className="glass-card p-10 flex items-center justify-center h-full min-h-[300px]">
        <div className="text-center text-slate-300">
          <div className="text-5xl mb-4 animate-[float_3s_ease-in-out_infinite]">📡</div>
          <p className="text-base">Esperando datos del sensor H₂...</p>
        </div>
      </div>
    );
  }

  const concentration = data.h2_concentration_ppm;
  // Escala visual: 0-20 ppm (Normal: 0-1, Advertencia: 3+, Alarma: 10+)
  const upperLimit = 20;
  const percentage = Math.min(100, (concentration / upperLimit) * 100);

  // Colores sincronizados con el KPI (App.tsx manda el estado 'status')
  let barColor = '#10b981'; // Emerald
  let glowColor = 'rgba(16,185,129,0.15)'; // Resplandor mucho más sutil

  if (status === 'danger') {
    barColor = '#ef4444';
    glowColor = 'rgba(239,68,68,0.2)';
  } else if (status === 'warning') {
    barColor = '#f59e0b';
    glowColor = 'rgba(245,158,11,0.15)';
  }

  return (
    <div className="glass-card p-8 animate-[slide-up_0.4s_ease-out] flex flex-col justify-between min-h-[360px]">
      <h3 className="text-base font-semibold text-white uppercase tracking-wider mb-6 flex items-center gap-3">
        <span className={`w-2 h-2 rounded-full ${status === 'danger' ? 'bg-red-500 shadow-[0_0_8px_#ef4444]' : status === 'warning' ? 'bg-amber-500 shadow-[0_0_8px_#f59e0b]' : 'bg-emerald-500 shadow-[0_0_8px_#10b981]'}`} />
        Medidor de H₂ en Aire
      </h3>

      {/* Main concentration display */}
      <div className="text-center mb-8 mt-2">
        <div className="relative inline-flex items-center justify-center">
          {/* Outer glow ring - Reducido */}
          <div
            className="absolute w-28 h-28 rounded-full transition-all duration-700"
            style={{
              background: `radial-gradient(circle, ${glowColor} 0%, transparent 60%)`,
            }}
          />
          {/* Concentration value */}
          <div className="relative z-10 flex flex-col items-center">
            <span className="text-6xl font-black tracking-tight transition-colors duration-500 drop-shadow-md"
              style={{ color: barColor }}
            >
              {concentration}
            </span>
            <span className="text-base font-medium text-slate-200 mt-2 tracking-wide">ppm H₂</span>
          </div>
        </div>
      </div>

      {/* Progress bar */}
      <div className="mb-8">
        <div className="flex justify-between text-xs text-slate-300 font-medium mb-2 px-1">
          <span>0 ppm</span>
          <span className={status === 'danger' ? 'text-red-400 font-bold animate-[pulse-glow_1s_ease-in-out_infinite]' : 'text-slate-100 font-semibold'}>
            {status === 'danger' ? '⚠️ ALARMA' : status === 'warning' ? '⚡ PRECAUCIÓN' : '✅ NORMAL'}
          </span>
          <span>{upperLimit} ppm</span>
        </div>
        <div className="w-full h-4 rounded-full bg-white/10 overflow-hidden shadow-inner">
          <div
            className="h-full rounded-full transition-all duration-700 ease-out"
            style={{
              width: `${percentage}%`,
              background: `linear-gradient(90deg, ${barColor}88, ${barColor})`,
              boxShadow: `0 0 10px ${glowColor}`,
            }}
          />
        </div>
      </div>

      {/* Details grid - con más espacio */}
      <div className="grid grid-cols-2 gap-4">
        <DetailItem label="Límite Superior" value={`${data.gas_upper_limit} ppm`} />
        <DetailItem label="Límite Inferior" value={`${data.gas_lower_limit} ppm`} />
        <DetailItem
          label="Relé"
          value={data.relay_status === 1 ? 'CERRADO (Actuado)' : 'ABIERTO'}
          highlight={data.relay_status === 1}
        />
        <DetailItem
          label="Alarma Alta"
          value={status === 'danger' ? 'ACTIVA' : 'Normal'}
          highlight={status === 'danger'}
          danger={status === 'danger'}
        />
      </div>
    </div>
  );
};

// Sub-component
const DetailItem: React.FC<{
  label: string;
  value: string;
  highlight?: boolean;
  danger?: boolean;
}> = ({ label, value, highlight = false, danger = false }) => (
  <div className={`
    px-4 py-3 rounded-xl transition-all duration-300
    ${highlight 
      ? danger 
        ? 'bg-red-500/10 border border-red-500/30' 
        : 'bg-cyan-500/10 border border-cyan-500/30' 
      : 'bg-white/5 border border-white/5'
    }
  `}>
    <div className="text-xs text-slate-300 font-medium mb-1">{label}</div>
    <div className={`text-base font-bold ${
      danger ? 'text-red-400' : highlight ? 'text-cyan-400' : 'text-white'
    }`}>
      {value}
    </div>
  </div>
);
