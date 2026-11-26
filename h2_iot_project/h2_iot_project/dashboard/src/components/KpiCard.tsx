import React from 'react';

export type AlertStatus = 'normal' | 'warning' | 'danger' | 'offline';

interface KpiCardProps {
  title: string;
  value: string | number;
  unit: string;
  icon: React.ReactNode;
  status?: AlertStatus;
}

export const KpiCard: React.FC<KpiCardProps> = ({
  title,
  value,
  unit,
  icon,
  status = 'normal',
}) => {
  // Configuración de Estilo Semántico (Enterprise Design)
  const statusConfig = {
    normal: { accent: 'bg-emerald', text: 'text-emerald', breathe: '' },
    warning: { accent: 'bg-amber', text: 'text-amber', breathe: 'animate-breathe-amber' },
    danger: { accent: 'bg-red animate-pulse', text: 'text-red', breathe: 'animate-breathe-red' },
    offline: { accent: 'bg-slate-500', text: 'text-slate-400', breathe: '' }
  };

  const config = statusConfig[status];

  return (
    <div className={`glass-card py-6 pr-6 pl-8 flex flex-col justify-between relative overflow-hidden transition-all duration-300 min-h-[140px] border-transparent ${config.breathe}`}>

      {/* Barra lateral semántica en lugar de borde CSS para que no sea sobrescrita por .glass-card */}
      <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${config.accent}`}></div>

      {/* Semáforo Top Right */}
      <div className="absolute top-4 right-4 flex items-center gap-1.5 bg-black/40 px-2 py-1 rounded-full border border-white/5">
        <span className={`w-2.5 h-2.5 rounded-full ${status === 'normal' ? 'bg-emerald shadow-[0_0_8px_#10b981]' : 'bg-slate-700'}`}></span>
        <span className={`w-2.5 h-2.5 rounded-full ${status === 'warning' ? 'bg-amber shadow-[0_0_8px_#f59e0b]' : 'bg-slate-700'}`}></span>
        <span className={`w-2.5 h-2.5 rounded-full ${status === 'danger' ? 'bg-red shadow-[0_0_8px_#ef4444]' : 'bg-slate-700'}`}></span>
      </div>

      <div className="flex flex-col items-center justify-center flex-grow pt-2">
        <div className={`w-12 h-12 rounded-xl flex items-center justify-center bg-black/40 border border-white/10 shrink-0 mb-3 ${config.text}`}>
          {icon}
        </div>
        <h3 className="text-xs font-bold text-slate-200 uppercase tracking-wider leading-snug text-center px-4">
          {title}
        </h3>
        <div className="flex items-baseline justify-center gap-1.5 mt-3 w-full">
          <span className="text-5xl font-black tracking-tight text-white drop-shadow-sm">
            {typeof value === 'number' ? value.toFixed(1) : value}
          </span>
          <span className="text-sm font-semibold text-slate-300">{unit}</span>
        </div>
      </div>
    </div>
  );
};
