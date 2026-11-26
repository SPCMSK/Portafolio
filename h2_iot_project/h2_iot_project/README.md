# 🚀 Guía de Instalación y Despliegue: Ecosistema IoT Planta Piloto Hidrógeno Verde

Este documento explica todo lo necesario para que cualquier persona pueda ejecutar el proyecto desde cero en su computadora.

El proyecto se compone de dos partes principales:
1. **Backend (Python)**: Simuladores Modbus, Gateway MQTT y Script de Almacenamiento MySQL.
2. **Frontend (React)**: Dashboard interactivo para la visualización de datos.

---

## 🛠️ Requisitos Previos Generales

Antes de empezar, debes instalar el siguiente software base en tu computadora:

1. **Python (3.10 o superior)**: Para correr el backend.
2. **Node.js (LTS - 18.x o superior)**: Para instalar y correr el Dashboard de React.
3. **Servidor MySQL (XAMPP o MySQL Server)**: Para la base de datos donde se almacenan los datos.
4. **Mosquitto MQTT Broker**: El intermediario de mensajes. [Descargar aquí](https://mosquitto.org/download/).

---

## ⚙️ Paso 1: Configurar la Base de Datos MySQL

1. Abre tu gestor de base de datos MySQL (por ejemplo, phpMyAdmin si usas XAMPP, o MySQL Workbench).
2. Crea una base de datos vacía llamada `h2_plant`.
3. *(Las tablas se crearán automáticamente gracias al script de inicialización del proyecto, o puedes importar el archivo `.sql` si lo incluiste).*

---

## 🐍 Paso 2: Instalación del Backend (Python)

Toda la lógica de adquisición y procesamiento de datos está en Python.

1. Abre una terminal (Símbolo del sistema o PowerShell).
2. Navega hasta la carpeta principal del proyecto (donde está el archivo `requirements.txt`).
3. (Opcional pero recomendado) Crea un entorno virtual:
   ```bash
   python -m venv venv
   # En Windows:
   .\venv\Scripts\activate
   # En Mac/Linux:
   source venv/bin/activate
   ```
4. **Instala las dependencias necesarias** ejecutando:
   ```bash
   pip install -r requirements.txt
   ```
   *Esto instalará `pymodbus`, `paho-mqtt`, `mysql-connector-python` y `python-dotenv`.*

5. Configura el archivo `.env` en la raíz del proyecto para que coincida con tus credenciales de MySQL (usuario, contraseña, etc.).

---

## 🌐 Paso 3: Instalación del Frontend (Dashboard React)

El dashboard requiere la instalación de las dependencias de Node.js (librerías, iconos, gráficos).

1. Abre otra terminal.
2. Navega hasta la carpeta del dashboard:
   ```bash
   cd dashboard
   ```
3. **Instala todas las dependencias del frontend** leyendo el `package.json`:
   ```bash
   npm install
   ```
   *Esto descargará React, TailwindCSS, Vite, Recharts (gráficos), Lucide-React (iconos) y MQTT.js automáticamente en la carpeta `node_modules`.*

---

## 🏃 Paso 4: Arrancar el Ecosistema Completo

Puedes iniciar cada componente manualmente en distintas terminales, o usar el script de inicio automatizado si estás en Windows.

### Opción A: Usar el Script Automático (Recomendado en Windows)
En la carpeta principal del proyecto, simplemente haz doble clic en el archivo:
📄 `iniciar_proyecto.bat`

Este archivo abrirá automáticamente 5 consolas ejecutando:
1. Broker Mosquitto local.
2. Simuladores de equipos (Modbus).
3. Gateway de comunicación (Modbus a MQTT).
4. Storage (MQTT a MySQL).
5. Servidor de desarrollo de React (`npm run dev`).

### Opción B: Arranque Manual
Si prefieres hacerlo a mano o estás en Linux/Mac, abre terminales separadas y ejecuta:

**Terminal 1 (Broker MQTT):**
```bash
mosquitto -v
```

**Terminal 2 (Simuladores):**
```bash
python python/modbus_electrolyzer.py
python python/modbus_h2sensor.py
```

**Terminal 3 (Gateway):**
```bash
python python/gateway.py
```

**Terminal 4 (Base de Datos):**
```bash
python python/storage.py
```

**Terminal 5 (Dashboard):**
```bash
cd dashboard
npm run dev
```

---

## 📊 Paso 5: Ver el Dashboard

Una vez que todo esté corriendo, abre tu navegador web y visita:
👉 **http://localhost:5173**

¡Verás el Dashboard en tiempo real recibiendo los datos de la planta! Para simular estados de alarma o cambiar datos, utiliza el script `control_panel.py`.
