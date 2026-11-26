"""
Servicio de Almacenamiento: MQTT → MySQL
==========================================
Se suscribe al broker MQTT y almacena los datos recibidos
en una base de datos MySQL.

Tópicos suscritos:
  h2plant/electrolyzer  → Tabla electrolyzer_data
  h2plant/h2sensor      → Tabla h2sensor_data
  h2plant/status        → Tabla gateway_status (log)

Seguridad:
  - Credenciales de BD vía variables de entorno
  - Sentencias preparadas (SQL injection prevention)
  - Reconexión automática a BD y MQTT
"""

import json
import logging
import os
import time
from datetime import datetime, timezone

import mysql.connector
from mysql.connector import Error as MySQLError
import paho.mqtt.client as mqtt

# ─── Configuración ──────────────────────────────────────────────
MQTT_BROKER = os.getenv("MQTT_BROKER", "127.0.0.1")
MQTT_PORT = int(os.getenv("MQTT_PORT", "1883"))
MQTT_USER = os.getenv("MQTT_USER", "")
MQTT_PASS = os.getenv("MQTT_PASS", "")

DB_HOST = os.getenv("DB_HOST", "127.0.0.1")
DB_PORT = int(os.getenv("DB_PORT", "3306"))
DB_USER = os.getenv("DB_USER", "root")
DB_PASS = os.getenv("DB_PASS", "")  # Definir DB_PASS en .env o variable de entorno
DB_NAME = os.getenv("DB_NAME", "iot_h2plant")

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [STORAGE] %(levelname)s: %(message)s",
)
log = logging.getLogger(__name__)


# ─── SQL para crear la base de datos y tablas ───────────────────
INIT_SQL = """
CREATE DATABASE IF NOT EXISTS {db_name};
USE {db_name};

CREATE TABLE IF NOT EXISTS electrolyzer_data (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    timestamp_utc DATETIME(3) NOT NULL,
    received_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3),
    tank_pressure DECIMAL(8,2),
    internal_pressure DECIMAL(8,2),
    output_pressure DECIMAL(8,2),
    inlet_water_temp DECIMAL(8,2),
    outlet_water_temp DECIMAL(8,2),
    circulating_water_pressure DECIMAL(8,2),
    water_flow_rate DECIMAL(8,2),
    cooling_water_pressure DECIMAL(8,2),
    water_quality DECIMAL(8,2),
    water_tank_temp DECIMAL(8,2),
    water_tank_level DECIMAL(8,2),
    gas_separator_level DECIMAL(8,2),
    water_seal_level DECIMAL(8,2),
    h2_leak_detection DECIMAL(8,2),
    h2_permeation_detection DECIMAL(8,2),
    dew_point DECIMAL(8,2),
    o2_content DECIMAL(8,2),
    electrolysis_voltage DECIMAL(8,2),
    electrolysis_current DECIMAL(8,2),
    h2_production_rate DECIMAL(8,2),
    cylinder_a_time INT,
    cylinder_b_time INT,
    cumulative_hours INT,
    cumulative_minutes INT,
    status_normal BOOLEAN DEFAULT FALSE,
    status_tracking BOOLEAN DEFAULT FALSE,
    status_standby BOOLEAN DEFAULT FALSE,
    status_shutdown BOOLEAN DEFAULT FALSE,
    status_alarm BOOLEAN DEFAULT FALSE,
    INDEX idx_timestamp (timestamp_utc),
    INDEX idx_received (received_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS h2sensor_data (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    timestamp_utc DATETIME(3) NOT NULL,
    received_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3),
    h2_concentration_ppm INT,
    gas_upper_limit INT,
    gas_lower_limit INT,
    gas_alarm_upper INT,
    gas_alarm_lower INT,
    gas_calibration INT,
    relay_status TINYINT,
    relay_association TINYINT,
    gas_hysteresis INT,
    alarm_high BOOLEAN DEFAULT FALSE,
    alarm_low BOOLEAN DEFAULT FALSE,
    INDEX idx_timestamp (timestamp_utc),
    INDEX idx_concentration (h2_concentration_ppm)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS gateway_status (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    timestamp_utc DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3),
    status VARCHAR(20),
    raw_message TEXT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
"""


class StorageService:
    """Servicio que conecta MQTT y MySQL para almacenar datos IoT."""

    def __init__(self):
        self.db_conn = None
        self.mqtt_client = None
        self.records_saved = 0

    def connect_db(self) -> bool:
        """Conectar a MySQL y crear tablas si no existen."""
        try:
            # Primero conectar sin base de datos para crearla
            self.db_conn = mysql.connector.connect(
                host=DB_HOST,
                port=DB_PORT,
                user=DB_USER,
                password=DB_PASS,
            )
            cursor = self.db_conn.cursor()

            # Ejecutar cada sentencia por separado
            for statement in INIT_SQL.format(db_name=DB_NAME).split(";"):
                stmt = statement.strip()
                if stmt:
                    cursor.execute(stmt)

            self.db_conn.commit()
            cursor.close()

            # Reconectar usando la base de datos
            self.db_conn.close()
            self.db_conn = mysql.connector.connect(
                host=DB_HOST,
                port=DB_PORT,
                user=DB_USER,
                password=DB_PASS,
                database=DB_NAME,
                autocommit=True,
            )
            log.info(f"✅ Conectado a MySQL ({DB_HOST}:{DB_PORT}/{DB_NAME})")
            return True
        except MySQLError as e:
            log.error(f"❌ Error conectando a MySQL: {e}")
            return False

    def ensure_db_connection(self):
        """Verifica y reconecta a la BD si es necesario."""
        try:
            if self.db_conn is None or not self.db_conn.is_connected():
                log.warning("Reconectando a MySQL...")
                self.connect_db()
        except Exception:
            self.connect_db()

    def save_electrolyzer(self, data: dict):
        """Guarda datos del electrolizador en MySQL."""
        self.ensure_db_connection()
        try:
            cursor = self.db_conn.cursor()
            status = data.get("status", {})

            sql = """
            INSERT INTO electrolyzer_data (
                timestamp_utc, tank_pressure, internal_pressure, output_pressure,
                inlet_water_temp, outlet_water_temp, circulating_water_pressure,
                water_flow_rate, cooling_water_pressure, water_quality,
                water_tank_temp, water_tank_level, gas_separator_level,
                water_seal_level, h2_leak_detection, h2_permeation_detection,
                dew_point, o2_content, electrolysis_voltage, electrolysis_current,
                h2_production_rate, cylinder_a_time, cylinder_b_time,
                cumulative_hours, cumulative_minutes,
                status_normal, status_tracking, status_standby,
                status_shutdown, status_alarm
            ) VALUES (
                %s, %s, %s, %s, %s, %s, %s, %s, %s, %s,
                %s, %s, %s, %s, %s, %s, %s, %s, %s, %s,
                %s, %s, %s, %s, %s, %s, %s, %s, %s, %s
            )
            """
            values = (
                data.get("timestamp", datetime.now(timezone.utc).isoformat()),
                data.get("tank_pressure"),
                data.get("internal_pressure"),
                data.get("output_pressure"),
                data.get("inlet_water_temp"),
                data.get("outlet_water_temp"),
                data.get("circulating_water_pressure"),
                data.get("water_flow_rate"),
                data.get("cooling_water_pressure"),
                data.get("water_quality"),
                data.get("water_tank_temp"),
                data.get("water_tank_level"),
                data.get("gas_separator_level"),
                data.get("water_seal_level"),
                data.get("h2_leak_detection"),
                data.get("h2_permeation_detection"),
                data.get("dew_point"),
                data.get("o2_content"),
                data.get("electrolysis_voltage"),
                data.get("electrolysis_current"),
                data.get("h2_production_rate"),
                data.get("cylinder_a_time"),
                data.get("cylinder_b_time"),
                data.get("cumulative_hours"),
                data.get("cumulative_minutes"),
                status.get("normal_electrolysis", False),
                status.get("tracking_electrolysis", False),
                status.get("standby_phase", False),
                status.get("shutdown_phase", False),
                status.get("alarm", False),
            )
            cursor.execute(sql, values)
            cursor.close()
            self.records_saved += 1
            log.info(f"💾 Electrolizador guardado (total: {self.records_saved})")
        except MySQLError as e:
            log.error(f"Error guardando datos del electrolizador: {e}")

    def save_h2sensor(self, data: dict):
        """Guarda datos del sensor H₂ en MySQL."""
        self.ensure_db_connection()
        try:
            cursor = self.db_conn.cursor()
            sql = """
            INSERT INTO h2sensor_data (
                timestamp_utc, h2_concentration_ppm, gas_upper_limit,
                gas_lower_limit, gas_alarm_upper, gas_alarm_lower,
                gas_calibration, relay_status, relay_association,
                gas_hysteresis, alarm_high, alarm_low
            ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """
            values = (
                data.get("timestamp", datetime.now(timezone.utc).isoformat()),
                data.get("h2_concentration_ppm"),
                data.get("gas_upper_limit"),
                data.get("gas_lower_limit"),
                data.get("gas_alarm_upper"),
                data.get("gas_alarm_lower"),
                data.get("gas_calibration"),
                data.get("relay_status"),
                data.get("relay_association"),
                data.get("gas_hysteresis"),
                data.get("alarm_high", False),
                data.get("alarm_low", False),
            )
            cursor.execute(sql, values)
            cursor.close()
            self.records_saved += 1
            log.info(f"💾 Sensor H₂ guardado (total: {self.records_saved})")
        except MySQLError as e:
            log.error(f"Error guardando datos del sensor H₂: {e}")

    def save_status(self, data: dict, raw: str):
        """Guarda estado del gateway."""
        self.ensure_db_connection()
        try:
            cursor = self.db_conn.cursor()
            cursor.execute(
                "INSERT INTO gateway_status (status, raw_message) VALUES (%s, %s)",
                (data.get("gateway", "unknown"), raw),
            )
            cursor.close()
        except MySQLError as e:
            log.error(f"Error guardando status: {e}")


# ─── Instancia global del servicio ──────────────────────────────
service = StorageService()


def on_connect(client, userdata, flags, reason_code, properties=None):
    if reason_code == 0:
        log.info("✅ Conectado al broker MQTT")
        client.subscribe("h2plant/#")
        log.info("📡 Suscrito a h2plant/#")
    else:
        log.error(f"❌ Error conectando al broker: {reason_code}")


def on_message(client, userdata, msg):
    """Callback cuando llega un mensaje MQTT."""
    try:
        payload = msg.payload.decode("utf-8")
        data = json.loads(payload)

        if msg.topic == "h2plant/electrolyzer":
            service.save_electrolyzer(data)
        elif msg.topic == "h2plant/h2sensor":
            service.save_h2sensor(data)
        elif msg.topic == "h2plant/status":
            service.save_status(data, payload)
        else:
            log.debug(f"Tópico desconocido: {msg.topic}")
    except json.JSONDecodeError as e:
        log.error(f"Error parseando JSON de {msg.topic}: {e}")
    except Exception as e:
        log.error(f"Error procesando mensaje de {msg.topic}: {e}")


def main():
    log.info("=" * 60)
    log.info("SERVICIO DE ALMACENAMIENTO - MQTT → MySQL")
    log.info(f"Broker MQTT: {MQTT_BROKER}:{MQTT_PORT}")
    log.info(f"MySQL:       {DB_HOST}:{DB_PORT}/{DB_NAME}")
    log.info("=" * 60)

    # Conectar a MySQL
    if not service.connect_db():
        log.error("No se pudo conectar a MySQL. Verifica la configuración.")
        log.info(f"  DB_HOST={DB_HOST}, DB_PORT={DB_PORT}")
        log.info(f"  DB_USER={DB_USER}, DB_NAME={DB_NAME}")
        log.info("  Asegúrate de que MySQL Server esté corriendo.")
        return

    # Configurar cliente MQTT
    mqtt_client = mqtt.Client(
        client_id="h2plant-storage",
        callback_api_version=mqtt.CallbackAPIVersion.VERSION2,
    )
    mqtt_client.on_connect = on_connect
    mqtt_client.on_message = on_message

    if MQTT_USER:
        mqtt_client.username_pw_set(MQTT_USER, MQTT_PASS)

    try:
        mqtt_client.connect(MQTT_BROKER, MQTT_PORT, keepalive=60)
        log.info("Esperando datos del broker MQTT...")
        mqtt_client.loop_forever()
    except KeyboardInterrupt:
        log.info("Servicio detenido por el usuario")
    except Exception as e:
        log.error(f"Error: {e}")
    finally:
        if service.db_conn and service.db_conn.is_connected():
            service.db_conn.close()
        mqtt_client.disconnect()
        log.info(f"Total de registros guardados: {service.records_saved}")


if __name__ == "__main__":
    main()
