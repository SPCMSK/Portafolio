import React from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  ReferenceLine,
} from 'recharts';
import type { ElectrolyzerData, H2SensorData } from '../hooks/useMqtt';

interface TrendChartProps {
  electrolyzerHistory: ElectrolyzerData[];
  h2sensorHistory: H2SensorData[];
  metric?: 'all' | 'production' | 'pressure' | 'voltage' | 'concentration';
  title?: string;
  titleColor?: string;
  height?: string;
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload) return null;
  return (
    <div className="bg-bg-secondary/95 backdrop-blur-md border border-border-glass rounded-xl p-3 shadow-xl">
      <p className="text-xs text-slate-300 mb-2 font-medium">{label}</p>
      {payload.map((entry: any, idx: number) => (
        <div key={idx} className="flex items-center gap-2 text-xs mb-1">
          <div className="w-2 h-2 rounded-full" style={{ background: entry.color }} />
          <span className="text-slate-300">{entry.name}:</span>
          <span className="font-semibold text-white">
            {typeof entry.value === 'number' ? entry.value.toFixed(1) : entry.value}
          </span>
        </div>
      ))}
    </div>
  );
};

export const TrendChart: React.FC<TrendChartProps> = ({
  electrolyzerHistory,
  h2sensorHistory,
  metric = 'all',
  title = 'Tendencias en Tiempo Real',
  titleColor = '#a855f7',
  height = 'h-48'
}) => {
  // Merge data by index for chart
  const chartData = electrolyzerHistory.map((e, i) => {
    const h = h2sensorHistory[i];
    const time = new Date(e.timestamp).toLocaleTimeString('es-CL', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false // Forzar formato 24h para ahorrar espacio horizontal
    });
    return {
      time,
      h2_production: e.h2_production_rate,
      tank_pressure: e.tank_pressure,
      voltage: e.electrolysis_voltage,
      h2_concentration: h ? h.h2_concentration_ppm : 0,
    };
  });

  if (electrolyzerHistory.length === 0) {
    return (
      <div className={`glass-card p-6 flex items-center justify-center ${height}`}>
        <div className="text-center text-slate-400">
          <div className="text-3xl mb-2 animate-[spin-slow_3s_linear_infinite] inline-block" style={{ animation: 'spin-slow 3s linear infinite' }}>📊</div>
          <p className="text-sm">Recopilando datos...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="glass-card p-6 animate-[slide-up_0.4s_ease-out] flex flex-col h-full">
      <h3 className="text-base font-semibold text-white uppercase tracking-wider mb-6 flex items-center gap-2">
        <span className="w-2 h-2 rounded-full shadow-lg" style={{ background: titleColor, boxShadow: `0 0 8px ${titleColor}` }} />
        {title}
      </h3>
      <div className={`w-full ${height}`}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 10, right: metric === 'all' ? 0 : 15, left: -10, bottom: 20 }}>
            <defs>
              <linearGradient id="gradH2Prod" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#00d4ff" stopOpacity={0.3} />
                <stop offset="100%" stopColor="#00d4ff" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="gradPressure" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#10b981" stopOpacity={0.3} />
                <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="gradH2Conc" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f59e0b" stopOpacity={0.3} />
                <stop offset="100%" stopColor="#f59e0b" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="gradVoltage" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.3} />
                <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis
              dataKey="time"
              tick={{ fontSize: 10 }}
              interval="preserveStartEnd"
              minTickGap={20}
              tickCount={6}
              angle={-35}
              textAnchor="end"
              height={30}
            />
            {metric === 'all' && <YAxis yAxisId="left" tick={{ fontSize: 10, fill: '#8b5cf6' }} width={35} stroke="#8b5cf6" />}
            {metric === 'all' && <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10 }} width={35} />}
            {metric !== 'all' && <YAxis tick={{ fontSize: 10 }} width={35} />}
            <Tooltip content={<CustomTooltip />} />
            
            {metric === 'concentration' && (
              <ReferenceLine y={10} stroke="#ef4444" strokeDasharray="3 3" label={{ position: 'top', value: 'ALARMA (10 ppm)', fill: '#ef4444', fontSize: 10, fontWeight: 'bold' }} />
            )}

            {(metric === 'all' || metric === 'production') && (
              <Area yAxisId={metric === 'all' ? 'right' : undefined} type="monotone" dataKey="h2_production" name="Producción H₂ (Nm³/h)" stroke="#00d4ff" fill="url(#gradH2Prod)" strokeWidth={2} dot={false} activeDot={{ r: 4, strokeWidth: 0 }} />
            )}
            {(metric === 'all' || metric === 'pressure') && (
              <Area yAxisId={metric === 'all' ? 'right' : undefined} type="monotone" dataKey="tank_pressure" name="Presión Tanque (bar)" stroke="#10b981" fill="url(#gradPressure)" strokeWidth={2} dot={false} activeDot={{ r: 4, strokeWidth: 0 }} />
            )}
            {(metric === 'all' || metric === 'concentration') && (
              <Area yAxisId={metric === 'all' ? 'right' : undefined} type="monotone" dataKey="h2_concentration" name="Concentración H₂ (ppm)" stroke="#f59e0b" fill="url(#gradH2Conc)" strokeWidth={2} dot={false} activeDot={{ r: 4, strokeWidth: 0 }} />
            )}
            {(metric === 'all' || metric === 'voltage') && (
              <Area yAxisId={metric === 'all' ? 'left' : undefined} type="monotone" dataKey="voltage" name="Voltaje (V)" stroke="#8b5cf6" fill="url(#gradVoltage)" strokeWidth={1.5} dot={false} activeDot={{ r: 4, strokeWidth: 0 }} />
            )}
          </AreaChart>
        </ResponsiveContainer>
      </div>
      
      {metric === 'all' && (
        <div className="flex items-center justify-center gap-5 mt-4">
          <LegendItem color="#00d4ff" label="Producción H₂" />
          <LegendItem color="#10b981" label="Presión" />
          <LegendItem color="#f59e0b" label="Concentración H₂" />
          <LegendItem color="#8b5cf6" label="Voltaje" />
        </div>
      )}
    </div>
  );
};

const LegendItem: React.FC<{ color: string; label: string }> = ({ color, label }) => (
  <div className="flex items-center gap-1.5">
    <div className="w-2.5 h-2.5 rounded-full" style={{ background: color, boxShadow: `0 0 6px ${color}55` }} />
    <span className="text-xs font-semibold text-slate-300 tracking-wide">{label}</span>
  </div>
);
