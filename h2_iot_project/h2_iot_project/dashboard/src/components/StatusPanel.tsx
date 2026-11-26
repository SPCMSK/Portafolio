import React from 'react';
import type { ElectrolyzerData } from '../hooks/useMqtt';

interface StatusPanelProps {
  electrolyzer: ElectrolyzerData | null;
}

export const StatusPanel: React.FC<StatusPanelProps> = ({ electrolyzer }) => {
  let phase = 'standby';
  if (electrolyzer?.status) {
    if (electrolyzer.status.alarm) phase = 'alarm';
    else if (electrolyzer.status.shutdown_phase) phase = 'shutdown';
    else if (electrolyzer.status.tracking_electrolysis) phase = 'tracking';
    else if (electrolyzer.status.normal_electrolysis) phase = 'normal';
  }

  const phases = [
    { id: 'normal', label: 'Electrólisis Normal' },
    { id: 'tracking', label: 'Seguimiento Activo' },
    { id: 'standby', label: 'Modo Espera (Standby)' },
    { id: 'shutdown', label: 'Parada de Planta' },
    { id: 'alarm', label: 'Alarma de Sistema' },
  ];

  return (
    <div className="glass-card p-6 h-full flex flex-col min-h-[350px]">
      <div className="flex items-center gap-3 mb-6 border-b border-white/5 pb-4">
        <div className="w-2 h-2 rounded-sm bg-purple shadow-[0_0_8px_#8b5cf6]"></div>
        <h2 className="text-sm font-bold text-text-secondary uppercase tracking-widest">
          Estado Lógico PLC
        </h2>
      </div>

      <div className="flex flex-col gap-4 flex-grow justify-center">
        {phases.map((p) => {
          const isActive = phase === p.id;
          
          let colorClass = 'bg-bg-primary border-white/5 text-slate-500 opacity-60';
          let dotClass = 'bg-slate-600';
          let glowClass = '';

          if (isActive) {
            if (p.id === 'normal' || p.id === 'tracking') {
              colorClass = 'bg-emerald/10 border-emerald/50 text-emerald opacity-100';
              dotClass = 'bg-emerald shadow-[0_0_10px_#10b981]';
              glowClass = 'shadow-[0_0_20px_rgba(16,185,129,0.15)]';
            } else if (p.id === 'alarm') {
              colorClass = 'bg-red/10 border-red/50 text-red animate-pulse opacity-100';
              dotClass = 'bg-red shadow-[0_0_10px_#ef4444]';
              glowClass = 'shadow-[0_0_20px_rgba(239,68,68,0.2)]';
            } else {
              colorClass = 'bg-amber/10 border-amber/50 text-amber opacity-100';
              dotClass = 'bg-amber shadow-[0_0_10px_#f59e0b]';
              glowClass = 'shadow-[0_0_20px_rgba(245,158,11,0.15)]';
            }
          }

          return (
            <div 
              key={p.id} 
              className={`flex items-center gap-4 p-4 rounded-xl border transition-all duration-300 ${colorClass} ${glowClass}`}
            >
              <div className={`w-3 h-3 rounded-full shrink-0 ${dotClass}`}></div>
              <span className="text-[13px] font-bold tracking-widest uppercase">
                {p.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
