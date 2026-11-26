import React from 'react';
import type { ElectrolyzerData, H2SensorData } from '../hooks/useMqtt';
import type { AlertStatus } from './KpiCard';

interface PlantDiagramProps {
  electrolyzer: ElectrolyzerData | null;
  h2sensor: H2SensorData | null;
  h2Status: AlertStatus;
  prodStatus: AlertStatus;
}

export const PlantDiagram: React.FC<PlantDiagramProps> = ({ electrolyzer, h2sensor, h2Status, prodStatus }) => {
  // Estados para animaciones y colores
  const isElectrolyzing = electrolyzer?.operatingPhase === 'normal' || electrolyzer?.operatingPhase === 'tracking';
  const isAlarm = prodStatus === 'danger';

  const h2Prod = electrolyzer?.h2ProductionRate || 0;
  
  // Constantes de diseño SVG
  const BOX_W = 180;
  const BOX_H = 140;
  const GAP_X = 80;
  const START_X = 20;
  const CY = 100; // Eje Y central para alineación perfecta

  return (
    <div className="glass-card p-8 h-full flex flex-col min-h-[350px]">
      <div className="flex items-center gap-3 mb-8">
        <div className="w-2 h-2 rounded-full bg-cyan shadow-[0_0_8px_#06b6d4]"></div>
        <h2 className="text-sm font-bold text-text-secondary uppercase tracking-widest">
          Diagrama de Proceso
        </h2>
      </div>

      <div className="relative w-full flex-grow overflow-x-auto overflow-y-hidden custom-scrollbar flex items-center justify-center">
        {/* SVG Viewport adaptativo con más altura para que no se corte el venteo */}
        <svg viewBox="0 0 1060 260" className="w-full h-full" preserveAspectRatio="xMidYMid meet">
          <defs>
            <linearGradient id="waterFlow" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#3b82f6" />
              <stop offset="100%" stopColor="#06b6d4" />
            </linearGradient>
            <linearGradient id="h2Flow" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#10b981" />
              <stop offset="100%" stopColor="#f59e0b" />
            </linearGradient>
            
            {/* Filtros de Resplandor */}
            <filter id="glow-cyan" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="8" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
            <filter id="glow-red" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="12" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
          </defs>

          {/* ================= TUBERÍAS (LÍNEAS RECTAS PERFECTAS) ================= */}
          
          {/* Tubería Agua -> Electrolizador */}
          <line 
            x1={START_X + BOX_W} y1={CY} 
            x2={START_X + BOX_W + GAP_X} y2={CY} 
            stroke="url(#waterFlow)" strokeWidth="6" 
            strokeDasharray="12,8" 
            className="animate-[dash_2s_linear_infinite]" 
          />
          
          {/* Tubería Electrolizador -> Tanque */}
          <line 
            x1={START_X + BOX_W*2 + GAP_X} y1={CY} 
            x2={START_X + BOX_W*2 + GAP_X*2} y2={CY} 
            stroke="url(#h2Flow)" strokeWidth={isElectrolyzing ? "8" : "4"} 
            strokeDasharray="15,10" 
            className={isElectrolyzing ? "animate-[dash_1s_linear_infinite]" : "opacity-30"} 
          />
          <text x={START_X + BOX_W*2 + GAP_X + 25} y={CY - 15} fill="#10b981" className="text-xs font-bold font-mono">H₂ Gas</text>

          {/* Tubería Tanque -> Sensor */}
          <line 
            x1={START_X + BOX_W*3 + GAP_X*2} y1={CY} 
            x2={START_X + BOX_W*3 + GAP_X*3} y2={CY} 
            stroke="#f59e0b" strokeWidth="4" 
            strokeDasharray="8,6" 
            className={h2Prod > 0 ? "animate-[dash_3s_linear_infinite]" : "opacity-30"} 
          />

          {/* Venteo O2 (Tubería recta hacia abajo) */}
          <path 
            d={`M ${START_X + BOX_W + GAP_X + BOX_W/2} ${CY + BOX_H/2} v 40`}
            stroke="#8b5cf6" strokeWidth="4" strokeDasharray="6,4" fill="none"
            className="animate-[dash_4s_linear_infinite]" 
          />

          {/* ================= CAJAS (TAMAÑO UNIFORME) ================= */}

          {/* 1. Suministro de Agua */}
          <g transform={`translate(${START_X}, ${CY - BOX_H/2})`}>
            <rect width={BOX_W} height={BOX_H} rx="12" fill="#0f172a" stroke="#3b82f6" strokeWidth="2" />
            <text x={BOX_W/2} y="40" fill="#60a5fa" textAnchor="middle" className="text-sm font-bold">💧 Suministro</text>
            <text x={BOX_W/2} y="60" fill="#60a5fa" textAnchor="middle" className="text-sm font-bold">de Agua</text>
            
            <text x={BOX_W/2} y="100" fill="#e2e8f0" textAnchor="middle" className="text-[13px] font-mono">
              {(electrolyzer?.water_flow_rate || 0).toFixed(1)} L/min
            </text>
            <text x={BOX_W/2} y="120" fill="#e2e8f0" textAnchor="middle" className="text-[13px] font-mono">
              {(electrolyzer?.inlet_water_temp || 0).toFixed(1)} °C
            </text>
          </g>

          {/* 2. Electrolizador */}
          <g transform={`translate(${START_X + BOX_W + GAP_X}, ${CY - BOX_H/2})`}>
            <rect 
              width={BOX_W} height={BOX_H} rx="12" 
              fill="#0f172a" 
              stroke={isAlarm ? "#ef4444" : "#06b6d4"} 
              strokeWidth={isElectrolyzing ? "3" : "2"}
              filter={isElectrolyzing ? "url(#glow-cyan)" : (isAlarm ? "url(#glow-red)" : "")}
            />
            <text x={BOX_W/2} y="35" fill={isAlarm ? "#ef4444" : "#22d3ee"} textAnchor="middle" className="text-base font-black">ELECTROLIZADOR</text>
            <text x={BOX_W/2} y="55" fill="#cbd5e1" textAnchor="middle" className="text-[11px] uppercase tracking-wider">PEM Electrolyzer</text>
            
            <text x="20" y="85" fill="#e2e8f0" className="text-[13px]">⚡ Volts:</text>
            <text x="160" y="85" fill="#38bdf8" textAnchor="end" className="text-[13px] font-mono font-bold">{(electrolyzer?.electrolysis_voltage || 0).toFixed(1)} V</text>
            
            <text x="20" y="105" fill="#e2e8f0" className="text-[13px]">🌡️ Temp:</text>
            <text x="160" y="105" fill="#fb923c" textAnchor="end" className="text-[13px] font-mono font-bold">{(electrolyzer?.outlet_water_temp || 0).toFixed(1)} °C</text>

            <text x="20" y="125" fill="#e2e8f0" className="text-[13px]">💨 Prod:</text>
            <text x="160" y="125" fill="#10b981" textAnchor="end" className="text-[13px] font-mono font-bold">{(electrolyzer?.h2_production_rate || 0).toFixed(1)} Nm³/h</text>
          </g>

          {/* 3. Venteo O2 */}
          <g transform={`translate(${START_X + BOX_W + GAP_X + BOX_W/2 - 60}, ${CY + BOX_H/2 + 40})`}>
            <rect width="120" height="30" rx="15" fill="#0f172a" stroke="#8b5cf6" strokeWidth="1" />
            <text x="60" y="20" fill="#a78bfa" textAnchor="middle" className="text-[12px] font-mono">O₂ Venteo: {(electrolyzer?.o2_content || 0).toFixed(1)}%</text>
          </g>

          {/* 4. Tanque H2 */}
          <g transform={`translate(${START_X + BOX_W*2 + GAP_X*2}, ${CY - BOX_H/2})`}>
            <rect width={BOX_W} height={BOX_H} rx="12" fill="#0f172a" stroke="#10b981" strokeWidth="2" />
            <text x={BOX_W/2} y="35" fill="#34d399" textAnchor="middle" className="text-base font-black">TANQUE H₂</text>
            
            {/* Barra de nivel */}
            <rect x="25" y="55" width={BOX_W - 50} height="16" rx="8" fill="#1e293b" />
            <rect x="25" y="55" width={Math.min((BOX_W - 50), ((BOX_W - 50) * (electrolyzer?.gas_separator_level || 0) / 100))} height="16" rx="8" fill="#10b981" />
            <text x={BOX_W/2} y="67" fill="#ffffff" textAnchor="middle" className="text-[11px] font-bold font-mono">
              {(electrolyzer?.gas_separator_level || 0).toFixed(1)}%
            </text>

            <text x="25" y="95" fill="#e2e8f0" className="text-[13px]">Presión:</text>
            <text x="155" y="95" fill="#34d399" textAnchor="end" className="text-[13px] font-mono font-bold">{(electrolyzer?.tank_pressure || 0).toFixed(1)} bar</text>

            <text x="25" y="120" fill="#e2e8f0" className="text-[13px]">Pureza:</text>
            <text x="155" y="120" fill="#38bdf8" textAnchor="end" className="text-[13px] font-mono font-bold">
              {electrolyzer ? (99.99 - (electrolyzer.h2_permeation_detection / 100)).toFixed(2) : '0.00'}%
            </text>
          </g>

          {/* 5. Sensor de Aire */}
          <g transform={`translate(${START_X + BOX_W*3 + GAP_X*3}, ${CY - BOX_H/2})`}>
            <rect 
              width={BOX_W} height={BOX_H} rx="12" 
              fill="#0f172a" 
              stroke={h2Status === 'danger' ? "#ef4444" : (h2Status === 'warning' ? "#f59e0b" : "#10b981")} 
              strokeWidth={h2Status === 'danger' ? "3" : "2"} 
              filter={h2Status === 'danger' ? "url(#glow-red)" : ""}
            />
            <text x={BOX_W/2} y="35" fill={h2Status === 'danger' ? "#ef4444" : (h2Status === 'warning' ? "#fbbf24" : "#10b981")} textAnchor="middle" className="text-base font-black">SENSOR H₂</text>
            <text x={BOX_W/2} y="55" fill="#cbd5e1" textAnchor="middle" className="text-[11px] uppercase tracking-wider">Monitor Ambiente</text>
            
            <text x={BOX_W/2} y="95" fill={h2Status === 'danger' ? "#ef4444" : (h2Status === 'warning' ? "#fbbf24" : "#34d399")} textAnchor="middle" className="text-4xl font-black font-mono">
              {h2sensor?.h2_concentration_ppm || 0}
            </text>
            <text x={BOX_W/2} y="115" fill="#e2e8f0" textAnchor="middle" className="text-[12px] font-bold">ppm H₂</text>

            <circle cx="25" cy="125" r="5" fill={h2sensor?.relay_status === 1 ? "#10b981" : (h2Status === 'danger' ? "#ef4444" : "#f59e0b")} />
            <text x="40" y="129" fill="#e2e8f0" className="text-[11px] uppercase font-bold">Relé {h2sensor?.relay_status === 1 ? "CERRADO" : "ABIERTO"}</text>
          </g>

        </svg>
      </div>
    </div>
  );
};
