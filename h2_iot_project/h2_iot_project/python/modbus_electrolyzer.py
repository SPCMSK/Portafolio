"""
Simulador Modbus TCP/IP - Electrolizador de Hidrógeno Verde
============================================================
Simula los registros Modbus del electrolizador según la tabla de anexos.
Servidor Modbus TCP en localhost:5020

Registros Holding (40001-40038):
  40001 - Tank Pressure          (Value * 0.01)
  40002 - Internal Pressure      (Value * 0.01)
  40003 - Output Pressure        (Value * 0.01)
  40004 - Inlet Water Temp       (Value * 0.01)
  40005 - Outlet Water Temp      (Value * 0.01)
  40006 - Circulating Water P.   (Value * 0.01)
  40007 - Water Flow Rate        (Value * 0.01)
  40008 - Cooling Water Pressure (Value * 0.01)
  40009 - Water Quality Det.     (Value * 0.01)
  40010 - Water Tank Temp        (Value * 0.1)
  40011 - Water Tank Level       (Value * 0.1)
  40012 - Gas Separator Level    (Value * 0.1)
  40013 - Water Seal Level       (Value * 0.1)
  40014 - H2 Leak Detection     (Value * 0.1)
  40015 - H2 Permeation Det.    (Value * 0.1)
  40016 - Dew Point Monitoring   (Value * 0.1)
  40017 - O2 Content Monitoring  (Value * 0.1)
  40018 - Reserved
  40019 - Electrolysis Voltage   (Value * 0.1)
  40020 - Total Electrolysis I   (Value * 0.1)
  40021 - H2 Production Rate    (Value * 0.1)
  40022 - Cylinder A Op. Time
  40023 - Cylinder B Op. Time
  40024 - Cumulative Time (Hrs)
  40025 - Cumulative Time (Min)
  40026-40036 - Reserved
  40037 - Status Word (bits)
  40038 - Control Word (R/W bits)
"""

import logging
import threading
import time
import random
import math

from pymodbus.server import StartTcpServer
from pymodbus.datastore import (
    ModbusSlaveContext,
    ModbusServerContext,
    ModbusSequentialDataBlock,
)

# ─── Configuración ──────────────────────────────────────────────
HOST = "127.0.0.1"
PORT = 5020
UPDATE_INTERVAL = 2  # segundos entre actualizaciones de valores

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [ELECTROLYZER-SIM] %(levelname)s: %(message)s",
)
log = logging.getLogger(__name__)


class ElectrolyzerSimulator:
    """Genera valores simulados realistas para un electrolizador PEM."""

    def __init__(self):
        self.time_start = time.time()
        self.cycle = 0
        # Estado inicial: Normal Electrolysis (bit8 del reg 40037)
        self.operating_phase = "normal"

    def get_registers(self, scenario: int = 2) -> list[int]:
        """
        Retorna 38 valores enteros.
        scenario: 1=Óptimo, 2=Normal, 3=Advertencia, 4=Emergencia
        """
        self.cycle += 1
        t = time.time() - self.time_start

        def wave(base: float, amp: float, period: float = 60.0, noise: float = 0.5) -> float:
            return base + amp * math.sin(2 * math.pi * t / period) + random.gauss(0, noise)

        # ─── Modificadores de Escenario ───
        if scenario == 1: # Óptimo
            tp_base, tp_amp = 2900, 50      # Presión muy estable
            h2_base, h2_amp = 350, 10       # Alta producción
            leak_base = 0                   # Sin fugas (0 ppm)
            self.operating_phase = "normal"
        elif scenario == 3: # Advertencia
            tp_base, tp_amp = 3800, 300     # Presión alta (38 bar)
            h2_base, h2_amp = 200, 50       # Producción errática
            leak_base = 40                  # Fuga detectada (4.0 ppm)
            self.operating_phase = "tracking"
        elif scenario == 4: # Emergencia
            tp_base, tp_amp = 4800, 100     # Presión crítica (48 bar)
            h2_base, h2_amp = 50, 20        # Producción colapsa
            leak_base = 150                 # Fuga masiva (15.0 ppm)
            self.operating_phase = "alarm"
        else: # 2 = Normal
            tp_base, tp_amp = 3000, 200     # ~30.00 bar
            h2_base, h2_amp = 250, 30       # ~25.0 Nm3/h
            leak_base = 5                   # ~0.5 ppm
            # Cambio aleatorio sutil en normal
            if self.cycle % 30 == 0:
                self.operating_phase = random.choice(["normal", "normal", "tracking", "standby"])

        # ── Registros con factor ×0.01 (40001-40009) ──
        tank_pressure = int(max(0, wave(tp_base, tp_amp, 120, 30)))
        internal_pressure = int(max(0, wave(tp_base - 500, tp_amp, 90, 20)))
        output_pressure = int(max(0, wave(tp_base + 200, 100, 150, 15)))
        inlet_water_temp = int(max(0, wave(2200, 100, 300, 10)))
        outlet_water_temp = int(max(0, wave(3500 + (1000 if scenario == 4 else 0), 200, 180, 15)))
        circ_water_pressure = int(max(0, wave(500, 50, 60, 5)))
        water_flow_rate = int(max(0, wave(1500, 200, 90, 20)))  # Reducido a 15 L/min (circulación normal)
        cooling_water_pressure = int(max(0, wave(400, 30, 120, 5)))
        water_quality = int(max(0, wave(1000, 100, 600, 10)))

        # ── Registros con factor ×0.1 (40010-40017) ──
        water_tank_temp = int(max(0, wave(250, 20, 200, 3)))
        water_tank_level = int(max(0, min(1000, wave(750, 50, 300, 5))))
        gas_separator_level = int(max(0, min(1000, wave(600, 40, 180, 5))))
        water_seal_level = int(max(0, min(1000, wave(800, 30, 240, 3))))
        h2_leak_detection = int(max(0, wave(leak_base, 10, 120, 2)))
        h2_permeation = int(max(0, wave(50 + (100 if scenario > 2 else 0), 15, 180, 3)))
        dew_point = int(max(0, wave(200, 30, 300, 5)))
        o2_content = int(max(0, wave(5 + (50 if scenario == 4 else 0), 2, 240, 1)))

        reserved_18 = 0

        # ── Registros con factor ×0.1 (40019-40021) ──
        # Realismo: Para 25 Nm3/h se requieren ~110-120 kW. Con 200V, la corriente sería ~600A.
        volts_base = 2000 if scenario < 4 else 500  # 200.0 V
        current_base = 6000 if scenario < 4 else 0   # 600.0 A
        electrolysis_voltage = int(max(0, wave(volts_base, 20, 60, 5)))
        electrolysis_current = int(max(0, wave(current_base, 200, 90, 30)))
        h2_production_rate = int(max(0, wave(h2_base, h2_amp, 120, 5)))

        # ── Tiempos de operación (40022-40025) ──
        elapsed_hours = int((t / 3600))
        elapsed_minutes = int((t % 3600) / 60)
        cyl_a_time = elapsed_hours
        cyl_b_time = max(0, elapsed_hours - 1)
        cumulative_hours = elapsed_hours
        cumulative_minutes = elapsed_minutes

        # ── Reservados (40026-40036) ──
        reserved = [0] * 11

        phases = {
            "normal": (1 << 8),
            "tracking": (1 << 9),
            "standby": (1 << 13),
            "shutdown": (1 << 14),
            "alarm": (1 << 2) | (1 << 14) # Alarm + Shutdown
        }
        
        status_word = phases.get(self.operating_phase, (1 << 8))
        status_word |= (1 << 15)

        control_word = (1 << 8)

        registers = [
            tank_pressure,           # 40001
            internal_pressure,       # 40002
            output_pressure,         # 40003
            inlet_water_temp,        # 40004
            outlet_water_temp,       # 40005
            circ_water_pressure,     # 40006
            water_flow_rate,         # 40007
            cooling_water_pressure,  # 40008
            water_quality,           # 40009
            water_tank_temp,         # 40010
            water_tank_level,        # 40011
            gas_separator_level,     # 40012
            water_seal_level,        # 40013
            h2_leak_detection,       # 40014
            h2_permeation,           # 40015
            dew_point,               # 40016
            o2_content,              # 40017
            reserved_18,             # 40018
            electrolysis_voltage,    # 40019
            electrolysis_current,    # 40020
            h2_production_rate,      # 40021
            cyl_a_time,             # 40022
            cyl_b_time,             # 40023
            cumulative_hours,        # 40024
            cumulative_minutes,      # 40025
            *reserved,               # 40026-40036
            status_word,             # 40037
            control_word,            # 40038
        ]

        return [max(0, min(65535, int(v))) for v in registers]


def update_registers(context: ModbusServerContext, simulator: ElectrolyzerSimulator):
    """Hilo que actualiza los registros del servidor Modbus periódicamente."""
    while True:
        try:
            # Leer escenario del registro 40050 (dirección 49)
            # 0 o 2 = Normal, 1 = Óptimo, 3 = Advertencia, 4 = Emergencia
            scenario_vals = context[1].getValues(3, 49, 1)
            scenario = scenario_vals[0] if scenario_vals else 2
            if scenario == 0: scenario = 2

            values = simulator.get_registers(scenario=scenario)
            
            context[1].setValues(3, 0, values)
            log.info(
                f"SCN: {scenario} | P.Tanque: {values[0]*0.01:.2f} bar | "
                f"Prod: {values[20]*0.1:.1f} Nm³/h | Fuga: {values[13]*0.1:.1f} ppm | "
                f"Fase: {simulator.operating_phase}"
            )
        except Exception as e:
            log.error(f"Error actualizando registros: {e}")
        time.sleep(UPDATE_INTERVAL)


def main():
    """Punto de entrada principal."""
    log.info("=" * 60)
    log.info("SIMULADOR MODBUS - ELECTROLIZADOR DE HIDRÓGENO")
    log.info(f"Servidor Modbus TCP en {HOST}:{PORT}")
    log.info(f"38 holding registers (40001-40038)")
    log.info(f"Intervalo de actualización: {UPDATE_INTERVAL}s")
    log.info("=" * 60)

    # Crear bloque de datos: inicializados en 0
    store = ModbusSlaveContext(
        hr=ModbusSequentialDataBlock(0, [0] * 70),  # 70 registros para cubrir addr 49
        ir=ModbusSequentialDataBlock(0, [0] * 10),
        di=ModbusSequentialDataBlock(0, [0] * 10),
        co=ModbusSequentialDataBlock(0, [0] * 10),
    )
    context = ModbusServerContext(slaves={1: store}, single=False)

    simulator = ElectrolyzerSimulator()

    # Hilo de actualización de valores
    updater = threading.Thread(target=update_registers, args=(context, simulator), daemon=True)
    updater.start()

    # Iniciar servidor Modbus TCP (bloqueante)
    log.info("Servidor Modbus iniciado. Presiona Ctrl+C para detener.")
    StartTcpServer(context=context, address=(HOST, PORT))


if __name__ == "__main__":
    main()
