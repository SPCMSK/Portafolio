@echo off
echo ========================================================
echo   Iniciando Ecosistema IoT - Planta Hidrogeno Verde
echo ========================================================
echo.

REM Guardar la ruta base del proyecto (donde esta este .bat)
set "BASE=%~dp0"

echo Verificando e instalando dependencias de Python (pymodbus, mqtt, etc)...
pip install -r "%BASE%requirements.txt" -q

echo [0/7] Iniciando Broker MQTT (Mosquitto)...
start "Broker MQTT" cmd /k "title Broker MQTT && cd /d ""C:\Program Files\mosquitto"" && mosquitto -c ""%BASE%mosquitto.conf"" -v"

echo Esperando 2 segundos a que el Broker inicie...
timeout /t 2 /nobreak > NUL

echo [1/7] Iniciando Simulador Modbus: Electrolizador...
start "Simulador Electrolizador" cmd /k "title Simulador Electrolizador && cd /d ""%BASE%python"" && python modbus_electrolyzer.py"

echo [2/7] Iniciando Simulador Modbus: Sensor H2...
start "Simulador Sensor H2" cmd /k "title Simulador Sensor H2 && cd /d ""%BASE%python"" && python modbus_h2sensor.py"

echo Esperando 3 segundos a que los simuladores inicien...
timeout /t 3 /nobreak > NUL

echo [3/7] Iniciando Gateway (Modbus - MQTT)...
start "Gateway" cmd /k "title Gateway Modbus-MQTT && cd /d ""%BASE%python"" && python gateway.py"

echo [4/7] Iniciando Servicio Storage (MQTT - MySQL)...
start "Storage MySQL" cmd /k "title Storage MQTT-MySQL && cd /d ""%BASE%python"" && python storage.py"

echo [5/7] Verificando dependencias del Dashboard...
if not exist "%BASE%dashboard\node_modules\" (
    echo Es la primera vez que ejecutas el proyecto.
    echo Instalando librerias de Node.js, esto puede tardar unos minutos...
    cd /d "%BASE%dashboard"
    call npm install
)

echo [6/7] Iniciando Dashboard Web (React)...
start "Dashboard Web" cmd /k "title Dashboard Web React && cd /d ""%BASE%dashboard"" && npm run dev"

echo [7/7] Abriendo Panel de Control Interactivo...
start "Panel de Control" cmd /k "title Panel de Control Maestro && cd /d ""%BASE%python"" && python control_panel.py"

echo.
echo ========================================================
echo  Todos los servicios se estan abriendo en nuevas ventanas.
echo  Espera unos segundos y luego abre tu navegador en:
echo  http://localhost:5173
echo.
echo  Vuelve a la ventana "Panel de Control Maestro" para 
echo  forzar eventos y anomalias en la simulacion.
echo ========================================================
pause
