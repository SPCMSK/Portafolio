# Matías Izaurieta Fernández

Estudiante de último año de Ingeniería Civil Electrónica en la PUCV, en Viña del Mar. Acá voy dejando los proyectos de hardware y firmware que he hecho. Casi todos tienen que ver con audio y síntesis modular, que fue por donde me metí a la electrónica, pero también hay cosas de IoT y sistemas embebidos de la universidad.

Lo que más me gusta es diseñar PCB y hacer que un microcontrolador converse con sensores y periféricos. Estoy buscando práctica profesional para enero y febrero de 2027.

## Proyectos en este repo

### [Austral VCO](Austral%20VCO/)

Oscilador controlado por voltaje (VCO) analógico en formato Eurorack, basado en el CEM3340. Hice el esquemático y la PCB en KiCad, con un suboscilador aparte. En la carpeta están los archivos de KiCad, los PDF del esquemático y del ruteo, renders de la placa y el paquete de fabricación (BOM, posiciones y netlist).

### [Narcotic VCO](Narcotic%20VCO/)

Segundo VCO, esta vez con el SSI2130, que viene en montaje superficial. Esquemático y PCB en KiCad, más el PDF del esquemático, la capa superior y vistas 3D en `Documentacion/`.

### [SPC-8SEQ](SPC-8SEQ/)

Secuenciador MIDI de 8 pasos con un ESP32-S3. Lee los botones a través de un multiplexor CD74HC4067, tiene 4 encoders, una pantalla OLED por I2C y LEDs NeoPixel. El firmware está en C++ (Arduino) y el equipo aparece como dispositivo USB-MIDI, sincronizado con el clock del DAW. Un núcleo se encarga del MIDI y del secuenciador, y el otro de la interfaz. La PCB la hice en Eagle.

### [DroneSafe](Dronsafe/)

Proyecto final de Sistemas Embebidos I, junto a Omar Chávez. Es un módulo para drones de menos de 500 g que funciona aparte del controlador de vuelo: detecta caída libre combinando una IMU MPU-6050 y un barómetro BMP-280, suelta un paracaídas con un servo y envía telemetría y GPS a una estación base por ESP-NOW. La base (ESP32-S3 con OLED) tiene un botón para forzar el despliegue a mano. En la carpeta están el informe y los esquemáticos. El informe también cuenta los problemas que fuimos encontrando y cómo los resolvimos, como el brownout al mover el servo o una soldadura fría en la antena.

### [Monitoreo IoT para planta de hidrógeno verde](h2_iot_project/h2_iot_project/)

Proyecto grupal del optativo de IoT (nota 6,8). Me encargué de la parte técnica. Arma la cadena completa de datos:

- simuladores en Python de un electrolizador y un sensor de H₂ por Modbus TCP;
- un gateway que lee esos equipos y publica la telemetría en un broker MQTT (Mosquitto);
- un servicio que guarda las lecturas en MySQL;
- un dashboard en React + Vite que recibe los datos en tiempo real por WebSockets.

## Otras cosas que no están en el repo

**Tesis (LabSens, PUCV).** Estoy desarrollando un módulo Eurorack que mide la frecuencia de un VCO y le corrige la afinación en lazo cerrado con un controlador PI en un STM32. Ahora estoy probando la lectura de voltaje con el ADC: un ESP32-S3 genera voltajes de prueba con un DAC MCP4725 y se comunica con el STM32 por UART, y después reviso el error de medición con los datos guardados en CSV.

**Nodos DMX/Art-Net con ESP32.** Nodos que reciben Art-Net por WiFi y controlan luces DMX. Los uso para iluminación en eventos.

**Sitios web.** [taller-zero.cl](https://taller-zero.cl), de Taller Zero, un colectivo que graba sets de techno en talleres y espacios de trabajo, donde también veo el audio y las luces. Y [impcore.cl](https://www.impcore.cl). Los dos están hechos en Next.js y Tailwind, con apoyo de herramientas de IA.

## Con qué trabajo

- PCB: KiCad (lo que más uso), Eagle y algo de Fusion 360
- Microcontroladores: STM32, ESP32 / ESP32-S3, Arduino
- Comunicaciones: I2C, SPI, UART, USB-MIDI, ESP-NOW, Modbus TCP, MQTT, WebSockets, DMX y Art-Net
- Laboratorio: osciloscopio, multímetro, montaje de ensayos y registro de datos
- Programación: C/C++, y Python a nivel básico
- Simulación: Simulink, PSIM, Multisim
- Documentación: LaTeX

## Contacto

- Correo: izaurietamatiasignacio@gmail.com
- LinkedIn: [Matías Izaurieta Fernández](https://www.linkedin.com/in/mat%C3%ADas-izaurieta-fern%C3%A1ndez-b90501199)
