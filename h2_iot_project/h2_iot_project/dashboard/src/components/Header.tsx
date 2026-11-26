import React, { useState, useEffect } from 'react';
export type TabId = 'overview' | 'electrolyzer' | 'sensor';

interface HeaderProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  mqttConnected: boolean;
  gatewayConnected: boolean;
}

export const Header: React.FC<HeaderProps> = ({ activeTab, onTabChange, mqttConnected, gatewayConnected }) => {
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const tabs: { id: TabId; label: string; icon: string }[] = [
    { id: 'overview', label: 'Vista General', icon: '📊' },
    { id: 'electrolyzer', label: 'Detalle Electrolizador', icon: '⚡' },
    { id: 'sensor', label: 'Sensor H₂ y Tendencias', icon: '🚨' }
  ];

  return (
    <header className="flex flex-col md:flex-row justify-between items-center py-4 px-8 bg-[#0b1121] border-b border-white/5 shadow-md">

      {/* Sección Izquierda: Logo y Título */}
      <div className="flex items-center gap-4 shrink-0">
        <div className="w-12 h-12 bg-gradient-to-br from-cyan to-blue-600 rounded-xl flex items-center justify-center shadow-[0_0_15px_rgba(6,182,212,0.5)]">
          <span className="text-white font-black text-2xl tracking-tighter">H₂</span>
        </div>
        <div>
          <h1 className="text-2xl font-black text-white tracking-tight leading-none">NEXUS Green Energy</h1>
          <p className="text-sm font-bold text-cyan uppercase tracking-widest mt-1">Planta Piloto Hidrógeno</p>
        </div>
      </div>

      {/* Sección Central: Navbar integrado */}
      <nav className="flex gap-4 mt-4 md:mt-0 flex-grow justify-center">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={`flex items-center gap-2 py-3 px-4 rounded-lg transition-all duration-300 ${isActive
                  ? 'bg-cyan/10 border border-cyan/30 text-cyan font-bold shadow-[0_0_15px_rgba(6,182,212,0.15)]'
                  : 'border border-transparent text-slate-200 hover:text-white hover:bg-white/5 font-medium'
                }`}
            >
              <span className="text-lg">{tab.icon}</span>
              <span className="text-sm uppercase tracking-wider">{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Sección Derecha: Estado de Red y Reloj */}
      <div className="flex flex-col gap-2 shrink-0 items-end">
        <div className="flex items-center gap-3">
          {/* Status Pills */}
          <div className="flex items-center gap-2 bg-black/40 px-3 py-1.5 rounded-full border border-white/5">
            <span className={`w-2 h-2 rounded-full ${mqttConnected ? 'bg-emerald shadow-[0_0_8px_#10b981]' : 'bg-red animate-pulse'}`}></span>
            <span className="text-xs font-bold text-slate-300">MQTT</span>
          </div>
          <div className="flex items-center gap-2 bg-black/40 px-3 py-1.5 rounded-full border border-white/5">
            <span className={`w-2 h-2 rounded-full ${gatewayConnected ? 'bg-cyan shadow-[0_0_8px_#06b6d4]' : 'bg-red animate-pulse'}`}></span>
            <span className="text-xs font-bold text-slate-300">Gateway</span>
          </div>
        </div>
        <div className="text-xs font-mono text-slate-300 hidden xl:block">
          {time.toLocaleDateString('es-ES', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })} • {time.toLocaleTimeString('es-ES')}
        </div>
      </div>

    </header>
  );
};
