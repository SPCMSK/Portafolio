import { useState } from 'react';
import { ShieldAlert, Droplets, Zap, Activity, Gauge, Wind, Battery } from 'lucide-react';
import { useMqtt } from './hooks/useMqtt';
import { Header } from './components/Header';
import type { TabId } from './components/Header';
import { GaugeCard } from './components/GaugeCard';
import { KpiCard } from './components/KpiCard';
import type { AlertStatus } from './components/KpiCard';
import { StatusPanel } from './components/StatusPanel';
import { H2SensorCard } from './components/H2SensorCard';
import { TrendChart } from './components/TrendChart';
import { PlantDiagram } from './components/PlantDiagram';

function App() {
  const { electrolyzer, h2sensor, gatewayStatus, electrolyzerHistory, h2sensorHistory, connected, lastUpdate } = useMqtt();
  const [activeTab, setActiveTab] = useState<TabId>('overview');

  let h2Status: AlertStatus = 'offline';
  if (h2sensor) {
    if (h2sensor.h2_concentration_ppm >= 10 || h2sensor.relay_status === 1) h2Status = 'danger';
    else if (h2sensor.h2_concentration_ppm >= 3) h2Status = 'warning';
    else h2Status = 'normal';
  }

  let prodStatus: AlertStatus = 'offline';
  if (electrolyzer) {
    if (electrolyzer.h2_production_rate < 10 || electrolyzer.status?.alarm) prodStatus = 'danger'; // Crítico
    else if (electrolyzer.h2_production_rate < 22) prodStatus = 'warning'; // Subóptimo/Advertencia
    else prodStatus = 'normal'; // Ideal
  }

  const isGatewayOnline = gatewayStatus?.gateway === 'online' || (lastUpdate ? (new Date().getTime() - lastUpdate.getTime() < 10000) : false);

  return (
    <div className="min-h-screen flex flex-col bg-[#050b14]">
      <Header 
        activeTab={activeTab} 
        onTabChange={setActiveTab}
        mqttConnected={connected}
        gatewayConnected={isGatewayOnline}
      />
      
      {/* Utilizamos el ancho completo (w-full) para esparcir los componentes hacia la derecha */}
      <main className="flex-1 overflow-y-auto px-8 pt-8 pb-12 custom-scrollbar">
        <div className="w-full mx-auto flex flex-col gap-5">

          {/* =========================================
              Pestaña 1: VISTA GENERAL
             ========================================= */}
          {activeTab === 'overview' && (
            <>
              {/* Fila 2: KPIs Principales (Con buen margen "gap-6") */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <KpiCard title="Producción H₂" value={electrolyzer?.h2_production_rate || 0} unit="Nm³/h" icon={<Activity size={24} />} status={prodStatus} />
                <KpiCard title="Presión Tanque" value={electrolyzer?.tank_pressure || 0} unit="bar" icon={<Gauge size={24} />} status={electrolyzer ? (electrolyzer.tank_pressure > 40 ? 'danger' : electrolyzer.tank_pressure > 35 ? 'warning' : 'normal') : 'offline'} />
                <KpiCard title="Sensor H₂ Aire" value={h2sensor?.h2_concentration_ppm || 0} unit="ppm" icon={<Wind size={24} />} status={h2Status} />
                <KpiCard title="Voltaje Celda" value={electrolyzer?.electrolysis_voltage || 0} unit="V" icon={<Battery size={24} />} status={electrolyzer ? 'normal' : 'offline'} />
              </div>

              {/* Fila 3: Diagrama y Status Panel */}
              <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">
                <div className="lg:col-span-3">
                  <PlantDiagram electrolyzer={electrolyzer} h2sensor={h2sensor} h2Status={h2Status} prodStatus={prodStatus} />
                </div>
                <div className="lg:col-span-1 h-full">
                  <StatusPanel electrolyzer={electrolyzer} />
                </div>
              </div>

              {/* Fila 4: Gráfico de Tendencias en el Overview */}
              <div className="w-full">
                <TrendChart electrolyzerHistory={electrolyzerHistory} h2sensorHistory={h2sensorHistory} height="h-[22rem]" />
              </div>
            </>
          )}

          {/* =========================================
              Pestaña 2: DETALLE ELECTROLIZADOR
             ========================================= */}
          {activeTab === 'electrolyzer' && (
            <div className="flex flex-col gap-5">
              
              {/* Sección: Presiones y Seguridad */}
              <div className="glass-card p-6 border-l-4 border-l-red-500">
                <h3 className="text-lg font-black text-white mb-6 uppercase tracking-wider flex items-center gap-2">
                  <ShieldAlert size={24} className="text-red-500 drop-shadow-[0_0_8px_rgba(239,68,68,0.8)]" /> 
                  <span className="opacity-90">Presiones y Seguridad</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                  <GaugeCard label="Presión Tanque" value={electrolyzer?.tank_pressure || 0} unit="bar" max={50} color="emerald" />
                  <GaugeCard label="Presión Interna" value={electrolyzer?.internal_pressure || 0} unit="bar" max={50} color="emerald" />
                  <GaugeCard label="Detección Fugas H₂" value={electrolyzer?.h2_leak_detection || 0} unit="ppm" max={20} color="red" />
                  <GaugeCard label="Punto de Rocío" value={electrolyzer?.dew_point || 0} unit="°C" max={50} color="cyan" />
                </div>
              </div>

              {/* Sección: Sistema de Fluidos y Temperaturas */}
              <div className="glass-card p-6 border-l-4 border-l-cyan-500">
                <h3 className="text-lg font-black text-white mb-6 uppercase tracking-wider flex items-center gap-2">
                  <Droplets size={24} className="text-cyan-500 drop-shadow-[0_0_8px_rgba(6,182,212,0.8)]" /> 
                  <span className="opacity-90">Sistema de Fluidos y Temperaturas</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-5">
                  <GaugeCard label="Temp. Entrada Agua" value={electrolyzer?.inlet_water_temp || 0} unit="°C" max={100} color="cyan" />
                  <GaugeCard label="Temp. Salida Agua" value={electrolyzer?.outlet_water_temp || 0} unit="°C" max={100} color="amber" />
                  <GaugeCard label="Caudal Agua" value={electrolyzer?.water_flow_rate || 0} unit="L/min" max={50} color="cyan" />
                  <GaugeCard label="Nivel Tanque Agua" value={electrolyzer?.water_tank_level || 0} unit="%" max={100} color="cyan" />
                  <GaugeCard label="Nivel Separador Gas" value={electrolyzer?.gas_separator_level || 0} unit="%" max={100} color="emerald" />
                </div>
              </div>

              {/* Sección: Sistema Eléctrico y Producción */}
              <div className="glass-card p-6 border-l-4 border-l-purple-500">
                <h3 className="text-lg font-black text-white mb-6 uppercase tracking-wider flex items-center gap-2">
                  <Zap size={24} className="text-purple-500 drop-shadow-[0_0_8px_rgba(168,85,247,0.8)]" /> 
                  <span className="opacity-90">Sistema Eléctrico y Producción</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                  <GaugeCard label="Corriente Celda" value={electrolyzer?.electrolysis_current || 0} unit="A" max={1000} color="purple" />
                  <GaugeCard label="Voltaje Celda" value={electrolyzer?.electrolysis_voltage || 0} unit="V" max={300} color="purple" />
                  <GaugeCard label="Producción H₂" value={electrolyzer?.h2_production_rate || 0} unit="Nm³/h" max={50} color="cyan" />
                </div>
              </div>

            </div>
          )}

          {/* =========================================
              Pestaña 3: SENSOR H2 Y TENDENCIAS
             ========================================= */}
          {activeTab === 'sensor' && (
            <div className="flex flex-col gap-5">
              {/* Tarjeta del Sensor Principal */}
              <div className="w-full flex justify-center">
                <div className="w-full md:w-2/3 lg:w-1/2 xl:w-[40%]">
                  <H2SensorCard data={h2sensor} status={h2Status} />
                </div>
              </div>
              
              {/* Gráficos Separados */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mt-4">
                <TrendChart 
                  electrolyzerHistory={electrolyzerHistory} 
                  h2sensorHistory={h2sensorHistory} 
                  metric="production" 
                  title="Tendencia: Producción H₂" 
                  titleColor="#00d4ff"
                  height="h-[400px]" 
                />
                <TrendChart 
                  electrolyzerHistory={electrolyzerHistory} 
                  h2sensorHistory={h2sensorHistory} 
                  metric="pressure" 
                  title="Tendencia: Presión del Tanque" 
                  titleColor="#10b981"
                  height="h-[400px]" 
                />
                <TrendChart 
                  electrolyzerHistory={electrolyzerHistory} 
                  h2sensorHistory={h2sensorHistory} 
                  metric="concentration" 
                  title="Tendencia: Concentración H₂ en Aire" 
                  titleColor="#f59e0b"
                  height="h-[400px]" 
                />
                <TrendChart 
                  electrolyzerHistory={electrolyzerHistory} 
                  h2sensorHistory={h2sensorHistory} 
                  metric="voltage" 
                  title="Tendencia: Voltaje de Celda" 
                  titleColor="#8b5cf6"
                  height="h-[400px]" 
                />
              </div>
            </div>
          )}

        </div>
      </main>
    </div>
  );
}

export default App;
