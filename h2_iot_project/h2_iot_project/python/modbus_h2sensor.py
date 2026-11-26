"""
Simulador Modbus TCP/IP - Medidor de Concentración de Hidrógeno en Aire
========================================================================
Simula los registros Modbus del medidor de gas H₂ según la tabla de anexos.
Servidor Modbus TCP en localhost:5021

Rangos reales según norma de seguridad industrial:
  - Normal:      0 - 1 ppm (operación limpia, sin fugas)
  - Advertencia: 3 - 9 ppm (acumulación anormal, revisar sellos)
  - Alarma:      >= 10 ppm (fuga activa, evacuar zona)

Registros Holding:
  40001 (addr 0)  - Gas Concentration Value (H2, 0-2000 ppm, Read-only)
  40053 (addr 52) - Gas Upper Limit (R/W, default 10)
  40054 (addr 53) - Gas Lower Limit (R/W, default 0)
  40055 (addr 54) - Gas Limit / Alarm Upper (R/W, default 10)
  40056 (addr 55) - Gas Lower Limit Alarm (R/W, default 0)
  40057 (addr 56) - Gas Calibration Value (R/W, default 0)
  40065 (addr 64) - Backlight Duration (R/W, 0=constant on)
  40066 (addr 65) - Relay Status (R/W, 0=open, 1=closed)
  40067 (addr 66) - Relay Association (R/W, 0-4)
  40069 (addr 68) - Gas Hysteresis (R/W, default 0)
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
PORT = 5021
UPDATE_INTERVAL = 2  # segundos entre actualizaciones

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [H2-SENSOR-SIM] %(levelname)s: %(message)s",
)
log = logging.getLogger(__name__)


class H2SensorSimulator:
    """
    Simula un medidor de concentración de H₂ en aire.
    El valor de concentración fluctúa de forma realista:
    - Valor base alrededor de 50-150 ppm (operación normal)
    - Picos ocasionales que simulan fugas detectadas
    - Ruido gaussiano para realismo
    """

    def __init__(self):
        self.time_start = time.time()
        self.base_concentration = 0.5  # ppm base
        self.spike_active = False
        self.spike_value = 0.0
        self.cycle = 0

    def get_concentration(self, scenario: int = 2) -> int:
        """Retorna concentración de H₂ en ppm como entero (sin factor de escala)."""
        self.cycle += 1
        t = time.time() - self.time_start

        # Comportamiento según el escenario (0 a 1 ppm es normal)
        if scenario == 1: # Óptimo
            base = 0.3
            self.spike_active = False
            self.spike_value = 0
        elif scenario == 3: # Advertencia
            base = 4.0 # Pequeña acumulación anormal
        elif scenario == 4: # Emergencia
            base = 15.0 # Por encima del límite de alarma (10)
        else: # Normal
            base = 0.5
            
            # Picos ocasionales solo en normal (fugas repentinas)
            if not self.spike_active and self.cycle % 50 == 0 and random.random() < 0.1:
                self.spike_active = True
                self.spike_value = random.uniform(8, 25)
                log.warning(f"⚠️ PICO DE H₂ DETECTADO (FUGA): ~{self.spike_value:.0f} ppm")

        value = base + 0.3 * math.sin(2 * math.pi * t / 300) + random.gauss(0, 0.2)

        if scenario == 2 and self.spike_active:
            value += self.spike_value
            self.spike_value *= 0.85
            if self.spike_value < 1.0:
                self.spike_active = False
                log.info("Fuga de H₂ disipada")

        return max(0, min(2000, int(round(value))))


def update_registers(context: ModbusServerContext, simulator: H2SensorSimulator):
    """Hilo que actualiza los registros del sensor periódicamente."""
    while True:
        try:
            # Leer escenario del registro 40050 (dirección 49)
            scenario_vals = context[1].getValues(3, 49, 1)
            scenario = scenario_vals[0] if scenario_vals else 2
            if scenario == 0: scenario = 2

            concentration = simulator.get_concentration(scenario=scenario)

            # Actualizar registro 40001 (dirección 0)
            context[1].setValues(3, 0, [concentration])

            # Leer los límites actuales para verificar alarmas
            upper_limit = context[1].getValues(3, 52, 1)[0]  # 40053
            lower_limit = context[1].getValues(3, 53, 1)[0]  # 40054

            # Determinar estado del relé basado en concentración vs límites
            relay_assoc = context[1].getValues(3, 66, 1)[0]  # 40067
            if relay_assoc in (1, 2):  # Asociado a límite superior
                relay_status = 1 if concentration >= upper_limit else 0
                context[1].setValues(3, 65, [relay_status])  # 40066
            elif relay_assoc in (3, 4):  # Asociado a límite inferior
                relay_status = 1 if concentration <= lower_limit else 0
                context[1].setValues(3, 65, [relay_status])

            # Estado de alarma
            alarm_str = ""
            if concentration >= upper_limit:
                alarm_str = " | ⚠️ ALARMA: SOBRE LÍMITE SUPERIOR"
            elif concentration <= lower_limit and lower_limit > 0:
                alarm_str = " | ⚠️ ALARMA: BAJO LÍMITE INFERIOR"

            log.info(
                f"Concentración H₂: {concentration} ppm | "
                f"Límites: [{lower_limit}-{upper_limit}] ppm | "
                f"Relé: {'CERRADO' if context[1].getValues(3, 65, 1)[0] else 'ABIERTO'}"
                f"{alarm_str}"
            )

        except Exception as e:
            log.error(f"Error actualizando registros: {e}")

        time.sleep(UPDATE_INTERVAL)


def main():
    """Punto de entrada principal."""
    log.info("=" * 60)
    log.info("SIMULADOR MODBUS - MEDIDOR DE H₂ EN AIRE")
    log.info(f"Servidor Modbus TCP en {HOST}:{PORT}")
    log.info(f"Intervalo de actualización: {UPDATE_INTERVAL}s")
    log.info("=" * 60)

    # Crear bloque de datos con 70 registros (para cubrir hasta addr 69)
    # Inicializar con valores por defecto de fábrica
    initial_values = [0] * 70

    # Valores por defecto según la tabla de anexos
    initial_values[0] = 0       # 40001 - Gas concentration (se actualizará)
    initial_values[52] = 10     # 40053 - Gas upper limit (default 10)
    initial_values[53] = 0      # 40054 - Gas lower limit (default 0)
    initial_values[54] = 10     # 40055 - Gas Limit / alarm upper (default 10)
    initial_values[55] = 0      # 40056 - Gas lower limit alarm (default 0)
    initial_values[56] = 0      # 40057 - Gas calibration value (default 0)
    initial_values[64] = 0      # 40065 - Backlight duration (0 = constant on)
    initial_values[65] = 0      # 40066 - Relay status (0 = open)
    initial_values[66] = 1      # 40067 - Relay association (1 = upper limit)
    initial_values[68] = 0      # 40069 - Gas hysteresis (default 0)

    store = ModbusSlaveContext(
        hr=ModbusSequentialDataBlock(0, initial_values),
        ir=ModbusSequentialDataBlock(0, [0] * 10),
        di=ModbusSequentialDataBlock(0, [0] * 10),
        co=ModbusSequentialDataBlock(0, [0] * 10),
    )
    context = ModbusServerContext(slaves={1: store}, single=False)

    simulator = H2SensorSimulator()

    # Hilo de actualización
    updater = threading.Thread(target=update_registers, args=(context, simulator), daemon=True)
    updater.start()

    log.info("Servidor Modbus iniciado. Presiona Ctrl+C para detener.")
    StartTcpServer(context=context, address=(HOST, PORT))


if __name__ == "__main__":
    main()
