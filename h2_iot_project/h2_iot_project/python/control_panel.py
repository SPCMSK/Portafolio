import time
from pymodbus.client import ModbusTcpClient

def write_scenario(scenario: int):
    # Conectar al Electrolizador
    try:
        client_e = ModbusTcpClient('127.0.0.1', port=5020)
        if client_e.connect():
            # Escribir en el registro 40050 (dirección 49)
            client_e.write_register(49, scenario, slave=1)
            client_e.close()
            print(f"✅ Electrolizador notificado (Escenario {scenario})")
        else:
            print("❌ No se pudo conectar al Electrolizador.")
    except Exception as e:
        print(f"❌ Error Electrolizador: {e}")

    # Conectar al Sensor H2
    try:
        client_h = ModbusTcpClient('127.0.0.1', port=5021)
        if client_h.connect():
            # Escribir en el registro 40050 (dirección 49)
            client_h.write_register(49, scenario, slave=1)
            client_h.close()
            print(f"✅ Sensor H2 notificado (Escenario {scenario})")
        else:
            print("❌ No se pudo conectar al Sensor H2.")
    except Exception as e:
        print(f"❌ Error Sensor H2: {e}")

def main():
    print("="*60)
    print(" 🕹️ PANEL DE CONTROL MAESTRO - SIMULADOR IoT ")
    print("="*60)
    print("Este panel envía comandos Modbus para forzar escenarios.")
    print("\nOpciones:")
    print(" [1] ESTADO ÓPTIMO   : Eficiencia máxima, ~0.3 ppm H2, temp. estable.")
    print(" [2] ESTADO NORMAL   : Fluctuación estándar ~0.5 ppm (Por defecto).")
    print(" [3] ADVERTENCIA     : Presión subiendo, H2 ~4 ppm (acumulación).")
    print(" [4] EMERGENCIA      : Fuga de H2 ~15 ppm, presión crítica, shutdown.")
    print(" [q] SALIR")
    print("="*60)

    while True:
        try:
            choice = input("\nSelecciona un escenario (1-4) o 'q' para salir: ").strip().lower()
            if choice == 'q':
                break
            
            if choice in ['1', '2', '3', '4']:
                scenario = int(choice)
                print(f"\nEnviando comando de Escenario {scenario} a la planta...")
                write_scenario(scenario)
            else:
                print("Entrada inválida. Usa 1, 2, 3 o 4.")
                
        except KeyboardInterrupt:
            break

    print("Saliendo del Panel de Control.")

if __name__ == "__main__":
    main()
