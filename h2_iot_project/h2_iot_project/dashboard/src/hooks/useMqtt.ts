import { useState, useEffect, useCallback, useRef } from 'react';
import mqtt from 'mqtt';
import type { MqttClient } from 'mqtt';

// ─── Types ─────────────────────────────────────────────────────

export interface ElectrolyzerStatus {
  normal_electrolysis: boolean;
  tracking_electrolysis: boolean;
  emptying_phase: boolean;
  water_replenishment: boolean;
  water_replacement: boolean;
  standby_phase: boolean;
  shutdown_phase: boolean;
  cylinder_a_operating: boolean;
  cylinder_b_operating: boolean;
  pre_alarm: boolean;
  alarm: boolean;
}

export interface ElectrolyzerControl {
  start: boolean;
  stop: boolean;
  shutdown: boolean;
  mute: boolean;
  reset: boolean;
}

export interface ElectrolyzerData {
  timestamp: string;
  tank_pressure: number;
  internal_pressure: number;
  output_pressure: number;
  inlet_water_temp: number;
  outlet_water_temp: number;
  circulating_water_pressure: number;
  water_flow_rate: number;
  cooling_water_pressure: number;
  water_quality: number;
  water_tank_temp: number;
  water_tank_level: number;
  gas_separator_level: number;
  water_seal_level: number;
  h2_leak_detection: number;
  h2_permeation_detection: number;
  dew_point: number;
  o2_content: number;
  electrolysis_voltage: number;
  electrolysis_current: number;
  h2_production_rate: number;
  cylinder_a_time: number;
  cylinder_b_time: number;
  cumulative_hours: number;
  cumulative_minutes: number;
  status: ElectrolyzerStatus;
  control: ElectrolyzerControl;
}

export interface H2SensorData {
  timestamp: string;
  h2_concentration_ppm: number;
  gas_upper_limit: number;
  gas_lower_limit: number;
  gas_alarm_upper: number;
  gas_alarm_lower: number;
  gas_calibration: number;
  backlight_duration: number;
  relay_status: number;
  relay_association: number;
  gas_hysteresis: number;
  alarm_high: boolean;
  alarm_low: boolean;
}

export interface GatewayStatus {
  gateway: 'online' | 'offline';
  timestamp: string;
}

export interface MqttState {
  connected: boolean;
  electrolyzer: ElectrolyzerData | null;
  h2sensor: H2SensorData | null;
  gatewayStatus: GatewayStatus | null;
  electrolyzerHistory: ElectrolyzerData[];
  h2sensorHistory: H2SensorData[];
  lastUpdate: Date | null;
  error: string | null;
}

const MAX_HISTORY = 60; // Últimos 60 puntos de datos

const MQTT_URL = import.meta.env.VITE_MQTT_URL || 'ws://localhost:9001';

export function useMqtt(): MqttState {
  const [state, setState] = useState<MqttState>({
    connected: false,
    electrolyzer: null,
    h2sensor: null,
    gatewayStatus: null,
    electrolyzerHistory: [],
    h2sensorHistory: [],
    lastUpdate: null,
    error: null,
  });

  const clientRef = useRef<MqttClient | null>(null);

  const handleMessage = useCallback((topic: string, message: Buffer) => {
    try {
      const data = JSON.parse(message.toString());

      setState((prev) => {
        const newState = { ...prev, lastUpdate: new Date(), error: null };

        if (topic === 'h2plant/electrolyzer') {
          newState.electrolyzer = data as ElectrolyzerData;
          newState.electrolyzerHistory = [
            ...prev.electrolyzerHistory.slice(-(MAX_HISTORY - 1)),
            data as ElectrolyzerData,
          ];
        } else if (topic === 'h2plant/h2sensor') {
          newState.h2sensor = data as H2SensorData;
          newState.h2sensorHistory = [
            ...prev.h2sensorHistory.slice(-(MAX_HISTORY - 1)),
            data as H2SensorData,
          ];
        } else if (topic === 'h2plant/status') {
          newState.gatewayStatus = data as GatewayStatus;
        }

        return newState;
      });
    } catch {
      console.error('Error parsing MQTT message:', topic);
    }
  }, []);

  useEffect(() => {
    const client = mqtt.connect(MQTT_URL, {
      clientId: `h2plant-dashboard-${Math.random().toString(16).slice(2, 8)}`,
      clean: true,
      reconnectPeriod: 3000,
      connectTimeout: 10000,
    });

    clientRef.current = client;

    client.on('connect', () => {
      console.log('✅ Conectado al broker MQTT');
      setState((prev) => ({ ...prev, connected: true, error: null }));
      client.subscribe('h2plant/#', (err) => {
        if (err) console.error('Error suscribiendo:', err);
        else console.log('📡 Suscrito a h2plant/#');
      });
    });

    client.on('message', handleMessage);

    client.on('error', (err) => {
      console.error('MQTT error:', err);
      setState((prev) => ({ ...prev, error: err.message }));
    });

    client.on('close', () => {
      setState((prev) => ({ ...prev, connected: false }));
    });

    client.on('reconnect', () => {
      console.log('🔄 Reconectando al broker MQTT...');
    });

    return () => {
      client.end(true);
    };
  }, [handleMessage]);

  return state;
}
