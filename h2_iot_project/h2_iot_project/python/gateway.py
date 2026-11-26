"""
Gateway / Intermediario: Modbus TCP → MQTT
============================================
Lee periódicamente los registros de ambos simuladores Modbus
(Electrolizador y Medidor H₂) y publica los datos en el broker MQTT
en formato JSON.

Tópicos MQTT:
  h2plant/electrolyzer  → Datos del electrolizador
  h2plant/h2sensor      → Datos del medidor de H₂
  h2plant/status        → Estado general del gateway

Seguridad:
  - Conexión MQTT con credenciales (usuario/contraseña)
  - Reconexión automática con backoff exponencial
  - Validación de datos antes de publicar
"""

import json
import logging
import os
import time
from datetime import datetime, timezone

from pymodbus.client import ModbusTcpClient
import paho.mqtt.client as mqtt

# ─── Configuración ──────────────────────────────────────────────
# Modbus
ELECTROLYZER_HOST = os.getenv("ELECTROLYZER_HOST", "127.0.0.1")
ELECTROLYZER_PORT = int(os.getenv("ELECTROLYZER_PORT", "5020"))
H2SENSOR_HOST = os.getenv("H2SENSOR_HOST", "127.0.0.1")
H2SENSOR_PORT = int(os.getenv("H2SENSOR_PORT", "5021"))

# MQTT
MQTT_BROKER = os.getenv("MQTT_BROKER", "127.0.0.1")
MQTT_PORT = int(os.getenv("MQTT_PORT", "1883"))
MQTT_USER = os.getenv("MQTT_USER", "")
MQTT_PASS = os.getenv("MQTT_PASS", "")

# Intervalo de lectura
READ_INTERVAL = int(os.getenv("READ_INTERVAL", "3"))

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [GATEWAY] %(levelname)s: %(message)s",
)
log = logging.getLogger(__name__)


# ─── Nombres de registros del Electrolizador ────────────────────
ELECTROLYZER_REGISTERS = {
    0: ("tank_pressure", 0.01, "bar"),
    1: ("internal_pressure", 0.01, "bar"),
    2: ("output_pressure", 0.01, "bar"),
    3: ("inlet_water_temp", 0.01, "°C"),
    4: ("outlet_water_temp", 0.01, "°C"),
    5: ("circulating_water_pressure", 0.01, "bar"),
    6: ("water_flow_rate", 0.01, "L/min"),
    7: ("cooling_water_pressure", 0.01, "bar"),
    8: ("water_quality", 0.01, "MΩ·cm"),
    9: ("water_tank_temp", 0.1, "°C"),
    10: ("water_tank_level", 0.1, "%"),
    11: ("gas_separator_level", 0.1, "%"),
    12: ("water_seal_level", 0.1, "%"),
    13: ("h2_leak_detection", 0.1, "ppm"),
    14: ("h2_permeation_detection", 0.1, "%"),
    15: ("dew_point", 0.1, "°C"),
    16: ("o2_content", 0.1, "%"),
    18: ("electrolysis_voltage", 0.1, "V"),
    19: ("electrolysis_current", 0.1, "A"),
    20: ("h2_production_rate", 0.1, "Nm³/h"),
    21: ("cylinder_a_time", 1, "h"),
    22: ("cylinder_b_time", 1, "h"),
    23: ("cumulative_hours", 1, "h"),
    24: ("cumulative_minutes", 1, "min"),
}


def decode_electrolyzer_status(raw_value: int) -> dict:
    """Decodifica el word de status del electrolizador (registro 40037)."""
    return {
        "normal_electrolysis": bool(raw_value & (1 << 8)),
        "tracking_electrolysis": bool(raw_value & (1 << 9)),
        "emptying_phase": bool(raw_value & (1 << 10)),
        "water_replenishment": bool(raw_value & (1 << 11)),
        "water_replacement": bool(raw_value & (1 << 12)),
        "standby_phase": bool(raw_value & (1 << 13)),
        "shutdown_phase": bool(raw_value & (1 << 14)),
        "cylinder_a_operating": bool(raw_value & (1 << 15)),
        "cylinder_b_operating": bool(raw_value & (1 << 0)),
        "pre_alarm": bool(raw_value & (1 << 1)),
        "alarm": bool(raw_value & (1 << 2)),
    }


def decode_electrolyzer_control(raw_value: int) -> dict:
    """Decodifica el word de control del electrolizador (registro 40038)."""
    return {
        "start": bool(raw_value & (1 << 8)),
        "stop": bool(raw_value & (1 << 9)),
        "shutdown": bool(raw_value & (1 << 10)),
        "mute": bool(raw_value & (1 << 11)),
        "reset": bool(raw_value & (1 << 12)),
    }


def read_electrolyzer(client: ModbusTcpClient) -> dict | None:
    """Lee todos los registros del electrolizador via Modbus."""
    try:
        result = client.read_holding_registers(address=0, count=38, slave=1)
        if result.isError():
            log.error(f"Error leyendo electrolizador: {result}")
            return None

        regs = result.registers
        data = {"timestamp": datetime.now(timezone.utc).isoformat()}

        # Decodificar registros con factor de escala
        for addr, (name, factor, unit) in ELECTROLYZER_REGISTERS.items():
            if addr < len(regs):
                data[name] = round(regs[addr] * factor, 2)

        # Decodificar status y control words
        if len(regs) > 36:
            data["status"] = decode_electrolyzer_status(regs[36])
        if len(regs) > 37:
            data["control"] = decode_electrolyzer_control(regs[37])

        return data
    except Exception as e:
        log.error(f"Excepción leyendo electrolizador: {e}")
        return None


def read_h2sensor(client: ModbusTcpClient) -> dict | None:
    """Lee los registros del medidor de H₂ via Modbus."""
    try:
        # Leer registro 40001 (concentración)
        result_conc = client.read_holding_registers(address=0, count=1, slave=1)
        if result_conc.isError():
            log.error(f"Error leyendo concentración H₂: {result_conc}")
            return None

        # Leer registros de configuración 40053-40057
        result_config = client.read_holding_registers(address=52, count=5, slave=1)

        # Leer registros 40065-40069
        result_relay = client.read_holding_registers(address=64, count=6, slave=1)

        data = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "h2_concentration_ppm": result_conc.registers[0],
        }

        if not result_config.isError():
            data["gas_upper_limit"] = result_config.registers[0]     # 40053
            data["gas_lower_limit"] = result_config.registers[1]     # 40054
            data["gas_alarm_upper"] = result_config.registers[2]     # 40055
            data["gas_alarm_lower"] = result_config.registers[3]     # 40056
            data["gas_calibration"] = result_config.registers[4]     # 40057

        if not result_relay.isError():
            data["backlight_duration"] = result_relay.registers[0]   # 40065
            data["relay_status"] = result_relay.registers[1]         # 40066
            data["relay_association"] = result_relay.registers[2]    # 40067
            if len(result_relay.registers) > 4:
                data["gas_hysteresis"] = result_relay.registers[4]   # 40069

        # Calcular alarmas
        conc = data["h2_concentration_ppm"]
        upper = data.get("gas_upper_limit", 1000)
        lower = data.get("gas_lower_limit", 0)
        data["alarm_high"] = conc >= upper
        data["alarm_low"] = conc <= lower if lower > 0 else False

        return data
    except Exception as e:
        log.error(f"Excepción leyendo sensor H₂: {e}")
        return None


# ─── Callbacks MQTT ─────────────────────────────────────────────
def on_connect(client, userdata, flags, reason_code, properties=None):
    if reason_code == 0:
        log.info("✅ Conectado al broker MQTT")
        # Publicar estado online
        client.publish("h2plant/status", json.dumps({
            "gateway": "online",
            "timestamp": datetime.now(timezone.utc).isoformat()
        }), retain=True)
    else:
        log.error(f"❌ Error conectando al broker MQTT: {reason_code}")


def on_disconnect(client, userdata, flags, reason_code, properties=None):
    log.warning(f"Desconectado del broker MQTT (código: {reason_code})")


def main():
    """Punto de entrada principal del gateway."""
    log.info("=" * 60)
    log.info("GATEWAY IoT - Modbus TCP → MQTT")
    log.info(f"Electrolizador: {ELECTROLYZER_HOST}:{ELECTROLYZER_PORT}")
    log.info(f"Sensor H₂:     {H2SENSOR_HOST}:{H2SENSOR_PORT}")
    log.info(f"Broker MQTT:    {MQTT_BROKER}:{MQTT_PORT}")
    log.info(f"Intervalo:      {READ_INTERVAL}s")
    log.info("=" * 60)

    # ── Configurar cliente MQTT ──
    mqtt_client = mqtt.Client(
        client_id="h2plant-gateway",
        callback_api_version=mqtt.CallbackAPIVersion.VERSION2,
    )
    mqtt_client.on_connect = on_connect
    mqtt_client.on_disconnect = on_disconnect

    # Credenciales (si se configuran)
    if MQTT_USER:
        mqtt_client.username_pw_set(MQTT_USER, MQTT_PASS)

    # Last Will and Testament (mensaje de desconexión automática)
    mqtt_client.will_set("h2plant/status", json.dumps({
        "gateway": "offline",
        "timestamp": datetime.now(timezone.utc).isoformat()
    }), retain=True)

    # Conectar al broker
    try:
        mqtt_client.connect(MQTT_BROKER, MQTT_PORT, keepalive=60)
        mqtt_client.loop_start()
    except Exception as e:
        log.error(f"No se pudo conectar al broker MQTT: {e}")
        log.info("Asegúrate de que Mosquitto esté corriendo en el puerto 1883")
        return

    # ── Configurar clientes Modbus ──
    electrolyzer_client = ModbusTcpClient(
        host=ELECTROLYZER_HOST, port=ELECTROLYZER_PORT, timeout=5
    )
    h2sensor_client = ModbusTcpClient(
        host=H2SENSOR_HOST, port=H2SENSOR_PORT, timeout=5
    )

    log.info("Iniciando ciclo de lectura...")

    try:
        while True:
            # ── Leer Electrolizador ──
            if electrolyzer_client.connect():
                data = read_electrolyzer(electrolyzer_client)
                if data:
                    payload = json.dumps(data)
                    mqtt_client.publish("h2plant/electrolyzer", payload)
                    log.info(
                        f"📤 Electrolizador → MQTT | "
                        f"P={data.get('tank_pressure', 'N/A')} bar | "
                        f"V={data.get('electrolysis_voltage', 'N/A')} V | "
                        f"H₂={data.get('h2_production_rate', 'N/A')} Nm³/h"
                    )
                electrolyzer_client.close()
            else:
                log.warning("⚠️ No se pudo conectar al electrolizador Modbus")

            # ── Leer Sensor H₂ ──
            if h2sensor_client.connect():
                data = read_h2sensor(h2sensor_client)
                if data:
                    payload = json.dumps(data)
                    mqtt_client.publish("h2plant/h2sensor", payload)
                    log.info(
                        f"📤 Sensor H₂ → MQTT | "
                        f"Concentración: {data.get('h2_concentration_ppm', 'N/A')} ppm | "
                        f"Alarma: {'⚠️ SÍ' if data.get('alarm_high') else 'No'}"
                    )
                h2sensor_client.close()
            else:
                log.warning("⚠️ No se pudo conectar al sensor H₂ Modbus")

            time.sleep(READ_INTERVAL)

    except KeyboardInterrupt:
        log.info("Gateway detenido por el usuario")
    finally:
        electrolyzer_client.close()
        h2sensor_client.close()
        mqtt_client.publish("h2plant/status", json.dumps({
            "gateway": "offline",
            "timestamp": datetime.now(timezone.utc).isoformat()
        }), retain=True)
        mqtt_client.loop_stop()
        mqtt_client.disconnect()
        log.info("Gateway desconectado correctamente")


if __name__ == "__main__":
    main()
