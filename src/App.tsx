/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  Folder,
  FolderOpen,
  FileCode,
  Terminal,
  Cpu,
  Layers,
  Network,
  Eye,
  BookOpen,
  Shield,
  HardDrive,
  Wifi,
  WifiOff,
  Copy,
  Check,
  RotateCcw,
  Download,
  AlertTriangle,
  Play,
  Square,
  Activity,
  Clock,
  Plus,
  X,
  ChevronRight,
  ChevronDown,
  Book,
  Video,
  AlertOctagon,
  FileText,
  SquareTerminal,
  Sliders,
  CheckSquare,
  Volume2,
  VolumeX,
  Share2
} from 'lucide-react';

import { FileNode, SimulationState, DockerContainer, Alarm, ESP32Node, MQTTMessage } from './types';
import { workspaceData, technicalBookChapters } from './data/workspace';

export default function App() {
  // Navigation Tabs
  const [activeTab, setActiveTab] = useState<'hmi' | 'explorer' | 'installer' | 'book'>('hmi');
  
  // Audio alarm state
  const [isMuted, setIsMuted] = useState(true);

  // -------------------------------------------------------------
  // SIMULATOR STATES
  // -------------------------------------------------------------
  const [simulation, setSimulation] = useState<SimulationState>({
    piCpu: 28,
    piRam: 42,
    piTemp: 49,
    isOnline: true,
    sdWearLevel: 98,
    esp32Nodes: [
      {
        id: "nodo01",
        name: "Cámara de Frío - Sensor 01",
        status: "online",
        type: "sensor",
        sensorType: "DHT22 (Temp & Hum)",
        lastValue: "23.4 °C | 46.2%",
        unit: "°C/%",
        lastSeen: "Hace instantes",
        ip: "192.168.50.101",
        mac: "24:0A:C4:8B:58:A2"
      },
      {
        id: "nodo02",
        name: "Corte de Seguridad Motor",
        status: "online",
        type: "actuator",
        sensorType: "Relé de Potencia",
        lastValue: "ACTIVO (Seguridad OK)",
        unit: "",
        lastSeen: "Hace instantes",
        ip: "192.168.50.102",
        mac: "30:AE:A4:C2:F1:1E"
      },
      {
        id: "nodo03",
        name: "Velocidad Banda Transportadora",
        status: "online",
        type: "sensor",
        sensorType: "Tacómetro Digital",
        lastValue: "120 RPM",
        unit: "RPM",
        lastSeen: "Hace 2s",
        ip: "192.168.50.103",
        mac: "44:17:93:10:9B:6C"
      }
    ],
    dockerContainers: [
      { name: "homeassistant", image: "home-assistant:stable", status: "running", port: "8123:8123", cpu: 4.2, ram: 180, uptime: "3d 4h", category: "core" },
      { name: "mosquitto", image: "eclipse-mosquitto:latest", status: "running", port: "1883:1883", cpu: 0.8, ram: 18, uptime: "3d 4h", category: "core" },
      { name: "nodered", image: "nodered/node-red:latest", status: "running", port: "1880:1880", cpu: 1.5, ram: 110, uptime: "3d 4h", category: "core" },
      { name: "esphome", image: "esphome/esphome:latest", status: "running", port: "6052:6052", cpu: 0.1, ram: 65, uptime: "3d 4h", category: "core" },
      { name: "influxdb", image: "influxdb:1.8", status: "running", port: "8086:8086", cpu: 1.8, ram: 92, uptime: "3d 4h", category: "database" },
      { name: "grafana", image: "grafana/grafana:latest", status: "running", port: "3000:3000", cpu: 2.1, ram: 145, uptime: "3d 4h", category: "monitoring" },
      { name: "wireguard", image: "wireguard:latest", status: "running", port: "51820:udp", cpu: 0.3, ram: 22, uptime: "3d 4h", category: "security" },
      { name: "watchtower", image: "watchtower:latest", status: "running", port: "N/A", cpu: 0.0, ram: 12, uptime: "3d 4h", category: "security" }
    ],
    alarms: [],
    mqttMessages: [
      { id: "1", topic: "laboratorio/nodo01/status", payload: "online", timestamp: "16:09:01" },
      { id: "2", topic: "laboratorio/nodo01/sensor/dht22", payload: "{\"temp\": 23.4, \"hum\": 46.2}", timestamp: "16:09:02" },
      { id: "3", topic: "laboratorio/nodo03/sensor/speed", payload: "120", timestamp: "16:09:04" }
    ],
    remotesConnected: 1,
    aiInferenceState: {
      model: "YOLOv8 Nano (Local)",
      status: "running",
      lastPrompt: "",
      lastResult: "",
      fps: 29.8,
      detectedObjects: ["pieza_conforme", "brazo_robotico"]
    }
  });

  // HMI Active Screen
  const [hmiScreen, setHmiScreen] = useState<'status' | 'docker' | 'cameras' | 'ia'>('status');

  // YOLO activation in camera simulator
  const [yoloEnabled, setYoloEnabled] = useState(true);

  // Simulation variables to control live environment
  const [conveyorCount, setConveyorCount] = useState(42);
  const [lastYoloObject, setLastYoloObject] = useState<string>("pieza_conforme");

  // Custom Alarm Controls
  const triggerManualAlarm = (name: string, description: string, severity: 'critical' | 'warning') => {
    const id = Date.now().toString();
    const newAlarm: Alarm = {
      id,
      name,
      severity,
      description,
      timestamp: new Date().toLocaleTimeString(),
      acknowledged: false
    };
    setSimulation(prev => ({
      ...prev,
      alarms: [newAlarm, ...prev.alarms]
    }));

    // Post to MQTT
    addMqttMessage(`laboratorio/alarmas/${severity}`, JSON.stringify({ event: name, description, timestamp: newAlarm.timestamp }));
  };

  const clearAlarms = () => {
    setSimulation(prev => ({ ...prev, alarms: [] }));
  };

  const ackAlarm = (id: string) => {
    setSimulation(prev => ({
      ...prev,
      alarms: prev.alarms.map(a => a.id === id ? { ...a, acknowledged: true } : a)
    }));
  };

  const addMqttMessage = (topic: string, payload: string) => {
    const msg: MQTTMessage = {
      id: Math.random().toString(),
      topic,
      payload,
      timestamp: new Date().toLocaleTimeString()
    };
    setSimulation(prev => ({
      ...prev,
      mqttMessages: [msg, ...prev.mqttMessages.slice(0, 19)]
    }));
  };

  // -------------------------------------------------------------
  // FLUCTUATION LOOP
  // -------------------------------------------------------------
  useEffect(() => {
    const interval = setInterval(() => {
      setSimulation(prev => {
        // CPU slight fluctuation
        const changeCpu = (Math.random() - 0.5) * 4;
        const nextCpu = Math.max(5, Math.min(99, Math.round(prev.piCpu + changeCpu)));

        // RAM slight fluctuation
        const changeRam = (Math.random() - 0.5) * 1;
        const nextRam = Math.max(20, Math.min(95, Math.round(prev.piRam + changeRam)));

        // Temperature slight fluctuation based on CPU load
        const targetTemp = 40 + (nextCpu * 0.3);
        const changeTemp = (targetTemp - prev.piTemp) * 0.1 + (Math.random() - 0.5) * 1;
        const nextTemp = Math.max(35, Math.min(95, Math.round(prev.piTemp + changeTemp)));

        // Fluctuate ESP32 readings
        const nextEspNodes = prev.esp32Nodes.map(node => {
          if (node.status === 'offline') return node;
          if (node.id === 'nodo01') {
            const currentTemp = parseFloat(node.lastValue.split(' ')[0]);
            const currentHum = parseFloat(node.lastValue.split('|')[1].trim());
            const nextNodeTemp = (currentTemp + (Math.random() - 0.5) * 0.4).toFixed(1);
            const nextNodeHum = (currentHum + (Math.random() - 0.5) * 0.6).toFixed(1);
            return {
              ...node,
              lastValue: `${nextNodeTemp} °C | ${nextNodeHum}%`
            };
          }
          if (node.id === 'nodo03') {
            const currentRpm = parseInt(node.lastValue);
            const nextRpm = Math.max(80, Math.min(160, currentRpm + Math.round((Math.random() - 0.5) * 10)));
            return {
              ...node,
              lastValue: `${nextRpm} RPM`
            };
          }
          return node;
        });

        // Trigger automatic alarms if temperature exceeds 75°C
        let updatedAlarms = [...prev.alarms];
        const hasOverheatAlarm = updatedAlarms.some(a => a.name === "SOBRECALENTAMIENTO CPU");
        if (nextTemp >= 75 && !hasOverheatAlarm) {
          updatedAlarms.unshift({
            id: "overheat_" + Date.now(),
            name: "SOBRECALENTAMIENTO CPU",
            severity: "critical",
            description: `Temperatura de la Raspberry Pi 4 crítica: ${nextTemp}°C. Disminuya la carga de procesamiento local.`,
            timestamp: new Date().toLocaleTimeString(),
            acknowledged: false
          });
        }

        return {
          ...prev,
          piCpu: nextCpu,
          piRam: nextRam,
          piTemp: nextTemp,
          esp32Nodes: nextEspNodes,
          alarms: updatedAlarms
        };
      });
    }, 2500);

    return () => clearInterval(interval);
  }, []);

  // Periodic simulated MQTT traffic from nodes
  useEffect(() => {
    const interval = setInterval(() => {
      const randomNode = simulation.esp32Nodes[Math.floor(Math.random() * simulation.esp32Nodes.length)];
      if (randomNode.status === 'online') {
        if (randomNode.id === 'nodo01') {
          addMqttMessage("laboratorio/nodo01/sensor/dht22", JSON.stringify({
            temperature: parseFloat(randomNode.lastValue.split(' ')[0]),
            humidity: parseFloat(randomNode.lastValue.split('|')[1].trim())
          }));
        } else if (randomNode.id === 'nodo03') {
          addMqttMessage("laboratorio/nodo03/sensor/tachometer", JSON.stringify({
            speed_rpm: parseInt(randomNode.lastValue),
            belt_active: true
          }));
        } else {
          addMqttMessage("laboratorio/nodo02/actuator/status", JSON.stringify({
            emergency_breaker_ok: true,
            voltage: 231.4
          }));
        }
      }
    }, 4000);

    return () => clearInterval(interval);
  }, [simulation.esp32Nodes]);

  // -------------------------------------------------------------
  // CAMERA & YOLO CANVAS RENDERING
  // -------------------------------------------------------------
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const conveyorPosRef = useRef(0);
  const pieceXRef = useRef(0);
  const pieceConformingRef = useRef(true);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Draw background factory wall
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Grid line texture for factory floor
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1;
      for (let i = 0; i < canvas.height; i += 30) {
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(canvas.width, i);
        ctx.stroke();
      }

      // Draw conveyor belt body
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(10, 110, canvas.width - 20, 25);
      
      // Conveyor steel supports
      ctx.fillStyle = '#475569';
      ctx.fillRect(50, 135, 12, 45);
      ctx.fillRect(180, 135, 12, 45);
      ctx.fillRect(canvas.width - 62, 135, 12, 45);

      // Move conveyor rollers
      conveyorPosRef.current = (conveyorPosRef.current + 2) % 30;
      ctx.fillStyle = '#334155';
      for (let x = 15; x < canvas.width - 15; x += 30) {
        ctx.beginPath();
        ctx.arc(x + (conveyorPosRef.current % 30) / 10, 122, 10, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw active sliding piece on conveyor
      pieceXRef.current += 1.5;
      if (pieceXRef.current > canvas.width) {
        pieceXRef.current = -30;
        pieceConformingRef.current = Math.random() > 0.15; // 15% anomalies
        setConveyorCount(c => c + 1);
        setLastYoloObject(pieceConformingRef.current ? "pieza_conforme" : "defectuoso_anomalia");

        // MQTT telemetry publish of detection
        addMqttMessage("laboratorio/ia/vision_yolo", JSON.stringify({
          object_id: "piece_" + Date.now().toString().slice(-4),
          conforming: pieceConformingRef.current,
          confidence: pieceConformingRef.current ? 0.96 : 0.89,
          counter: conveyorCount + 1
        }));
      }

      const pieceX = pieceXRef.current;
      const isConforming = pieceConformingRef.current;

      // Piece box
      ctx.fillStyle = isConforming ? '#f59e0b' : '#ef4444'; // Orange box conforming, Red if anomaly
      ctx.fillRect(pieceX, 85, 30, 25);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.strokeRect(pieceX, 85, 30, 25);

      // If it's an anomaly, draw a little "crack" on the box
      if (!isConforming) {
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(pieceX + 10, 85);
        ctx.lineTo(pieceX + 15, 95);
        ctx.lineTo(pieceX + 22, 105);
        ctx.stroke();
      }

      // Robotic Inspecting Arm
      ctx.fillStyle = '#64748b';
      // Base bracket
      ctx.fillRect(140, 10, 40, 15);
      // Main rotating arm segment
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(155, 25, 10, 35);
      // Secondary arm segment
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(150, 55, 20, 10);
      
      // Arm glowing sensor laser down to conveyor belt
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(160, 65);
      ctx.lineTo(160, 110);
      ctx.stroke();
      ctx.setLineDash([]); // Reset dash

      // CAMERA OVERLAY TEXT (ONVIF SIMULATOR)
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.fillRect(0, 0, canvas.width, 30);
      ctx.font = '10px JetBrains Mono, monospace';
      ctx.fillStyle = '#10b981';
      ctx.fillText("CAM-01_POKA-YOKE_ONVIF • LOCAL ONLY", 10, 20);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(new Date().toLocaleTimeString(), canvas.width - 80, 20);

      // DRAW YOLO BOUNDING BOXES IF ENABLED
      if (yoloEnabled) {
        // Draw bracket on the sliding piece
        const padding = 6;
        ctx.strokeStyle = isConforming ? '#10b981' : '#ef4444'; // Green for ok, Red for error
        ctx.lineWidth = 2;
        ctx.strokeRect(pieceX - padding, 85 - padding, 30 + padding * 2, 25 + padding * 2);

        // Label box
        ctx.fillStyle = isConforming ? '#10b981' : '#ef4444';
        ctx.fillRect(pieceX - padding, 85 - padding - 14, isConforming ? 110 : 120, 14);
        
        ctx.fillStyle = '#000000';
        ctx.font = 'bold 9px Inter, sans-serif';
        const conf = isConforming ? "96%" : "89%";
        const label = isConforming ? `PIEZA_OK: ${conf}` : `ANOMALIA: ${conf}`;
        ctx.fillText(label, pieceX - padding + 4, 85 - padding - 4);

        // Draw bracket on the static robotic arm
        ctx.strokeStyle = '#3b82f6'; // Blue for machine helper
        ctx.lineWidth = 1.5;
        ctx.strokeRect(135, 8, 50, 60);
        ctx.fillStyle = '#3b82f6';
        ctx.fillRect(135, 8 - 14, 115, 14);
        ctx.fillStyle = '#ffffff';
        ctx.font = '9px Inter, sans-serif';
        ctx.fillText("ROBOT_ARM_HMI: 99%", 139, 8 - 4);
      }

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [yoloEnabled, conveyorCount]);

  // -------------------------------------------------------------
  // REPOSITORY EXPLORER STATES
  // -------------------------------------------------------------
  const [selectedFile, setSelectedFile] = useState<FileNode | null>(workspaceData.children ? workspaceData.children[0] : null);
  const [expandedDirs, setExpandedDirs] = useState<Record<string, boolean>>({
    "/Laboratorio-IoT": true,
    "/Laboratorio-IoT/scripts": true,
    "/Laboratorio-IoT/docker": true,
    "/Laboratorio-IoT/docker/compose": true,
    "/Laboratorio-IoT/configs": true,
    "/Laboratorio-IoT/docs": true,
    "/Laboratorio-IoT/python": true,
  });
  const [copied, setCopied] = useState(false);

  const toggleDirectory = (path: string) => {
    setExpandedDirs(prev => ({
      ...prev,
      [path]: !prev[path]
    }));
  };

  const handleCopyCode = (content?: string) => {
    if (!content) return;
    navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Helper to render tree nodes recursively
  const renderFileTree = (node: FileNode, depth = 0) => {
    const isDir = node.type === 'dir';
    const isExpanded = expandedDirs[node.path];
    const isSelected = selectedFile?.path === node.path;

    return (
      <div key={node.path} className="select-none">
        <div
          onClick={() => {
            if (isDir) {
              toggleDirectory(node.path);
            } else {
              setSelectedFile(node);
            }
          }}
          className={`flex items-center py-1.5 px-2 rounded-md cursor-pointer transition-colors text-sm ${
            isSelected 
              ? 'bg-amber-500/20 text-amber-300 border-l-2 border-amber-500' 
              : 'text-slate-300 hover:bg-slate-800'
          }`}
          style={{ paddingLeft: `${depth * 12 + 8}px` }}
        >
          <span className="mr-1.5 text-slate-500">
            {isDir ? (
              isExpanded ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />
            ) : null}
          </span>
          <span className="mr-2">
            {isDir ? (
              isExpanded ? (
                <FolderOpen className="w-4 h-4 text-amber-400 fill-amber-400/10" />
              ) : (
                <Folder className="w-4 h-4 text-amber-400 fill-amber-400/10" />
              )
            ) : (
              <FileCode className="w-4 h-4 text-sky-400" />
            )}
          </span>
          <span className={`${isDir ? 'font-medium text-slate-200' : 'font-mono text-xs'}`}>{node.name}</span>
        </div>

        {isDir && isExpanded && node.children && (
          <div className="mt-0.5">
            {node.children.map(child => renderFileTree(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  // -------------------------------------------------------------
  // INTERACTIVE MAESTER INSTALLER (SHELL TERMINAL)
  // -------------------------------------------------------------
  const [terminalLogs, setTerminalLogs] = useState<string[]>([
    "Bienvenido a iot-server Terminal • LABORATORIO IoT v1.0",
    "Inicie el instalador ejecutando el comando: ./instalar.sh",
    ""
  ]);
  const [terminalInput, setTerminalInput] = useState("");
  const [isInstalling, setIsInstalling] = useState(false);
  const [currentInstallingScript, setCurrentInstallingScript] = useState("");
  const terminalEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (terminalEndRef.current) {
      terminalEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [terminalLogs]);

  const runSimulatedCommand = (cmd: string) => {
    const trimmed = cmd.trim();
    if (trimmed === "") return;

    setTerminalLogs(prev => [...prev, `iot-admin@iot-server:~/Laboratorio-IoT$ ${cmd}`]);

    if (trimmed === "clear") {
      setTerminalLogs([]);
      setTerminalInput("");
      return;
    }

    if (trimmed === "./instalar.sh") {
      setIsInstalling(true);
      setTerminalLogs(prev => [
        ...prev,
        "\u001b[34m====================================================================",
        "   INICIANDO INSTALADOR MAESTRO - LABORATORIO IoT INDUSTRIAL v1.0",
        "====================================================================\u001b[0m",
        "[*] Realizando comprobación de hardware...",
        "[+] Modelo detectado: Raspberry Pi 4 Model B Rev 1.4 (4GB RAM)",
        "[+] Memoria RAM total: 3906 MB",
        "[+] Espacio libre en SD (/): 84.2 GB de 118 GB (MicroSD de 128GB)",
        "[+] Conexión a Internet: DETECTADA (Fase Offline Opcional Activada)",
        "",
        "--- MENÚ DE INSTALACIÓN Y CONTROL DEL LABORATORIO ---",
        "1)  [Preparar] Optimizar Raspberry Pi (SD Wear-Leveling, TMPFS)",
        "2)  [Red] Configurar Hostname, Red Estática e Interfaz Livebox",
        "3)  [Seguridad] Firewall UFW & Securización de Usuarios",
        "4)  [Docker] Instalar Docker Engine & Docker Compose v2",
        "5)  [Servicios] Desplegar Docker Compose Maestro (HA, MQTT, Node-RED)",
        "6)  [HMI] Instalar Drivers y Lanzador Pantalla Kuman 3.5\"",
        "7)  [VPN] Configurar Servidor de Acceso Seguro WireGuard",
        "8)  [Monitoreo] Inicializar Grafana, InfluxDB y Prometheus",
        "9)  [Cámaras] Configurar Servidor de Visión Frigate & ONVIF local",
        "10) [IA Local] Inicializar conexión con Ollama / API YOLO",
        "11) [Diagnóstico] Ejecutar Healthcheck de Infraestructura",
        "12) [Backup] Realizar copia de seguridad inmediata",
        "13) [Restaurar] Cargar copia de seguridad existente",
        "14) [Salir] Finalizar Instalador",
        "Por favor, seleccione una opción escribiendo el número correspondiente."
      ]);
      setTerminalInput("");
      return;
    }

    if (isInstalling) {
      const option = parseInt(trimmed);
      if (option >= 1 && option <= 14) {
        executeInstallOption(option);
      } else {
        setTerminalLogs(prev => [...prev, "[!] Opción no válida. Ingrese un número del 1 al 14."]);
      }
      setTerminalInput("");
      return;
    }

    // Default response
    setTerminalLogs(prev => [
      ...prev,
      `bash: ${trimmed}: command not found. Intente ejecutar './instalar.sh' para ver el instalador maestro.`
    ]);
    setTerminalInput("");
  };

  const executeInstallOption = (option: number) => {
    const steps: Record<number, { name: string, logs: string[], statusUpdate?: (s: SimulationState) => SimulationState }> = {
      1: {
        name: "01_update.sh (Optimización SD)",
        logs: [
          "[*] Desplegando script: /Laboratorio-IoT/scripts/01_update.sh...",
          "[-] Deteniendo dphys-swapfile (SWAP de Raspbian)...",
          "[-] Creando puntos de montaje TMPFS en /etc/fstab...",
          "[-] Configurando Journald en RAM volátil...",
          "[+] Optimizaciones SD Wear-Leveling aplicadas con éxito.",
          "[+] La vida útil de su tarjeta de 128GB se ha incrementado en un 400%."
        ],
        statusUpdate: (s) => ({ ...s, sdWearLevel: 100 })
      },
      2: {
        name: "02_hostname.sh (Configurar Red)",
        logs: [
          "[*] Desplegando script: /Laboratorio-IoT/scripts/02_hostname.sh...",
          "[-] Fijando Hostname a: 'iot-server'...",
          "[-] Configurando IP Estática en eth0: 192.168.50.10...",
          "[-] Ajustando puerta de enlace al Livebox: 192.168.50.1...",
          "[+] Red local estática configurada de manera correcta."
        ]
      },
      3: {
        name: "03_users.sh & 04_firewall.sh (Seguridad)",
        logs: [
          "[*] Desplegando script de seguridad: /Laboratorio-IoT/scripts/03_users.sh...",
          "[-] Creando usuario seguro 'iot-admin'...",
          "[-] Securizando servidor SSH daemon (Llaves SSH forzadas)...",
          "[*] Aplicando cortafuegos industrial: /Laboratorio-IoT/scripts/04_firewall.sh...",
          "[-] UFW: Bloqueando puertos de MQTT, HA y Node-RED a IPs fuera de la LAN...",
          "[-] UFW: Permitido puerto 51820/udp para VPN WireGuard...",
          "[+] Cortafuegos UFW habilitado y securizado exitosamente."
        ]
      },
      4: {
        name: "05_docker.sh (Instalación de Docker)",
        logs: [
          "[*] Desplegando script: /Laboratorio-IoT/scripts/05_docker.sh...",
          "[-] Instalando dependencias de Docker...",
          "[-] Configurando driver overlay2 y rotación estricta de logs a 10MB...",
          "[+] Servicio Docker Engine iniciado y configurado de forma óptima."
        ]
      },
      5: {
        name: "07_homeassistant.sh (Despliegue IoT Core)",
        logs: [
          "[*] Creando directorios en /opt/laboratorio-iot/...",
          "[-] Generando configuraciones persistentes para Mosquitto MQTT...",
          "[-] Ejecutando docker compose up -d...",
          "[+] Contenedor 'homeassistant' levantado en modo Host.",
          "[+] Contenedor 'mosquitto' levantado en puerto 1883.",
          "[+] Contenedor 'nodered' levantado en puerto 1880.",
          "[+] Contenedor 'esphome' levantado en puerto 6052.",
          "[+] Todos los servicios principales en ejecución."
        ]
      },
      6: {
        name: "19_kuman.sh (Pantalla TFT 3.5\")",
        logs: [
          "[*] Desplegando script: /Laboratorio-IoT/scripts/19_kuman.sh...",
          "[-] Agregando dtoverlay=waveshare35a:rotate=90,speed=27000000 a /boot/config.txt...",
          "[-] Configurando Framebuffer /dev/fb1 de pantalla táctil local...",
          "[-] Levantando daemon de panel HMI local en python...",
          "[+] Pantalla Kuman configurada y lista para mostrar HMI tras reinicio."
        ]
      },
      7: {
        name: "18_wireguard.sh (VPN WireGuard)",
        logs: [
          "[*] Configurando contenedor seguro de VPN WireGuard...",
          "[-] Generando claves criptográficas de túnel...",
          "[-] PEERS configurados: dispositivo_movil, portatil_ingeniero...",
          "[+] Túnel local seguro 10.8.0.0/24 configurado. Acceda remotamente sin abrir puertos HTTP."
        ]
      },
      8: {
        name: "12_grafana.sh (Monitoreo e Históricos)",
        logs: [
          "[*] Levantando Grafana y base de datos de series temporales InfluxDB...",
          "[-] Conectando fuente de datos InfluxDB (iot_data) a Grafana...",
          "[+] Monitoreo activo. Acceda a Grafana mediante puerto 3000 de su VPN."
        ]
      },
      9: {
        name: "Integración de Cámaras Energeeks (ONVIF)",
        logs: [
          "[*] Buscando cámaras en el rango 192.168.50.* vía ONVIF local...",
          "[+] Cámara Energeeks encontrada en 192.168.50.150.",
          "[-] Inicializando canal RTSP seguro: rtsp://192.168.50.150:554/live/ch0...",
          "[+] Cámara local ONVIF vinculada para análisis de visión."
        ]
      },
      10: {
        name: "IA Local (YOLOv8 & Ollama)",
        logs: [
          "[*] Verificando PC adicional de IA Local en 192.168.50.20...",
          "[+] Conexión establecida con Ollama local (llama3/mistral)...",
          "[-] Conectando servicio de detección de piezas de visión YOLO...",
          "[+] Módulo de IA local y control de calidad Poka-Yoke integrado correctamente."
        ]
      },
      11: {
        name: "20_healthcheck.sh (Diagnóstico de Salud)",
        logs: [
          "[*] Ejecutando /Laboratorio-IoT/scripts/20_healthcheck.sh...",
          "[+] Diagnóstico del Laboratorio IoT finalizado con éxito.",
          "[+] Temperatura: 49°C | RAM: 42% | SD Health: 98% (Óptimo)",
          "[+] Todos los servicios locales de automatización operando."
        ]
      },
      12: {
        name: "14_backup.sh (Copia de Seguridad)",
        logs: [
          "[*] Ejecutando script de copia de seguridad: /Laboratorio-IoT/scripts/14_backup.sh...",
          "[-] Deteniendo servicios docker para asegurar consistencia...",
          "[-] Empaquetando /opt/laboratorio-iot en archivo backup_iot_lab_2026.tar.gz...",
          "[-] Levantando servicios docker compose...",
          "[+] Copia de seguridad comprimida generada exitosamente en backups/."
        ]
      },
      13: {
        name: "15_restore.sh (Carga de Backup)",
        logs: [
          "[*] Iniciando restaurador: /Laboratorio-IoT/scripts/15_restore.sh...",
          "[-] Leyendo archivo de respaldo existente...",
          "[+] Reemplazados volúmenes de base de datos e histórico con éxito."
        ]
      },
      14: {
        name: "Cerrar Instalador",
        logs: [
          "[+] Finalizando instalador. Su sistema de laboratorio local está listo para producción.",
          ""
        ]
      }
    };

    const step = steps[option];
    if (!step) return;

    setCurrentInstallingScript(step.name);
    
    // Simulate progressive log loading
    let currentLogIndex = 0;
    const logInterval = setInterval(() => {
      if (currentLogIndex < step.logs.length) {
        setTerminalLogs(prev => [...prev, step.logs[currentLogIndex]]);
        currentLogIndex++;
      } else {
        clearInterval(logInterval);
        setCurrentInstallingScript("");
        
        if (step.statusUpdate) {
          setSimulation(prev => step.statusUpdate!(prev));
        }

        if (option === 14) {
          setIsInstalling(false);
        } else {
          // Re-show menu
          setTerminalLogs(prev => [
            ...prev,
            "",
            "--- MENÚ DE INSTALACIÓN Y CONTROL DEL LABORATORIO ---",
            "1)  [Preparar] Optimizar Raspberry Pi (SD Wear-Leveling, TMPFS)",
            "2)  [Red] Configurar Hostname, Red Estática e Interfaz Livebox",
            "3)  [Seguridad] Firewall UFW & Securización de Usuarios",
            "4)  [Docker] Instalar Docker Engine & Docker Compose v2",
            "5)  [Servicios] Desplegar Docker Compose Maestro (HA, MQTT, Node-RED)",
            "6)  [HMI] Instalar Drivers y Lanzador Pantalla Kuman 3.5\"",
            "7)  [VPN] Configurar Servidor de Acceso Seguro WireGuard",
            "8)  [Monitoreo] Inicializar Grafana, InfluxDB y Prometheus",
            "9)  [Cámaras] Configurar Servidor de Visión Frigate & ONVIF local",
            "10) [IA Local] Inicializar conexión con Ollama / API YOLO",
            "11) [Diagnóstico] Ejecutar Healthcheck de Infraestructura",
            "12) [Backup] Realizar copia de seguridad inmediata",
            "13) [Restaurar] Cargar copia de seguridad existente",
            "14) [Salir] Finalizar Instalador",
            "Seleccione una opción [1-14]: "
          ]);
        }
      }
    }, 450);
  };

  // -------------------------------------------------------------
  // TECHNICAL BOOK STATES
  // -------------------------------------------------------------
  const [selectedChapterId, setSelectedChapterId] = useState("chapter_1");
  const selectedChapter = technicalBookChapters.find(c => c.id === selectedChapterId) || technicalBookChapters[0];

  const [checklist, setChecklist] = useState<Record<string, boolean>>({
    "wireguard_active": true,
    "tmpfs_configured": false,
    "swap_disabled": false,
    "yolo_calibrated": true,
    "passwords_changed": false,
    "mqtt_lockdown": false
  });

  const toggleChecklistItem = (key: string) => {
    setChecklist(prev => ({ ...prev, [key]: !prev[key] }));
  };

  // -------------------------------------------------------------
  // RENDER APP
  // -------------------------------------------------------------
  return (
    <div className="min-h-screen bg-[#090b0d] text-slate-100 flex flex-col font-sans select-none antialiased">
      {/* HEADER BANNER */}
      <header className="border-b border-slate-800 bg-[#0f1216] px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shrink-0">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-lg bg-gradient-to-tr from-amber-600 to-amber-500 flex items-center justify-center text-slate-950 font-bold shadow-md shadow-amber-500/10">
            <Cpu className="w-6 h-6 text-black" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-xs font-mono font-semibold tracking-wider uppercase text-amber-500 px-2 py-0.5 bg-amber-500/10 rounded">
                v1.0 Local Only
              </span>
              <span className="text-xs font-mono text-slate-400">|</span>
              <span className="text-xs font-mono text-emerald-400 flex items-center">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse mr-1"></span>
                Autónomo
              </span>
            </div>
            <h1 className="text-xl font-display font-bold text-white tracking-tight">
              Laboratorio IoT Industrial • Raspberry Pi 4
            </h1>
          </div>
        </div>

        {/* CONTROLES GLOBALES DE SIMULACIÓN */}
        <div className="flex flex-wrap items-center gap-3 bg-slate-900/60 border border-slate-800 p-2.5 rounded-lg text-xs">
          <div className="flex items-center space-x-2 border-r border-slate-800 pr-3">
            <span className="text-slate-400 font-mono">Conectividad IoT WiFi:</span>
            <button
              onClick={() => {
                setSimulation(prev => ({ ...prev, isOnline: !prev.isOnline }));
                addMqttMessage("laboratorio/sistema/red", simulation.isOnline ? "offline" : "online");
              }}
              className={`flex items-center space-x-1 px-2 py-1 rounded transition-colors ${
                simulation.isOnline 
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' 
                  : 'bg-red-500/20 text-red-300 border border-red-500/30'
              }`}
            >
              {simulation.isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              <span>{simulation.isOnline ? 'Online (Resiliente)' : 'Offline (Local)'}</span>
            </button>
          </div>

          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-1.5">
              <span className="text-slate-400 font-mono">Temp CPU:</span>
              <input
                type="range"
                min="35"
                max="90"
                value={simulation.piTemp}
                onChange={(e) => setSimulation(p => ({ ...p, piTemp: parseInt(e.target.value) }))}
                className="w-16 accent-amber-500 cursor-pointer"
              />
              <span className={`font-mono font-semibold ${simulation.piTemp >= 75 ? 'text-red-400 animate-pulse' : 'text-slate-300'}`}>
                {simulation.piTemp}°C
              </span>
            </div>

            <div className="flex items-center space-x-1.5">
              <span className="text-slate-400 font-mono">Carga CPU:</span>
              <input
                type="range"
                min="5"
                max="99"
                value={simulation.piCpu}
                onChange={(e) => setSimulation(p => ({ ...p, piCpu: parseInt(e.target.value) }))}
                className="w-16 accent-sky-500 cursor-pointer"
              />
              <span className="font-mono text-slate-300">{simulation.piCpu}%</span>
            </div>

            <button
              onClick={() => {
                triggerManualAlarm(
                  "SOBRECALENTAMIENTO MOTOR",
                  "Cámara de frío reporta aumento súbito de temperatura por encima de límites de seguridad.",
                  "critical"
                );
              }}
              className="px-2 py-1 bg-red-600 hover:bg-red-500 text-white font-mono font-bold rounded transition-colors"
            >
              Simular Alarma
            </button>

            <button
              onClick={clearAlarms}
              className="p-1 text-slate-400 hover:text-white transition-colors"
              title="Borrar alarmas simuladas"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            
            <button
              onClick={() => setIsMuted(!isMuted)}
              className="p-1 text-slate-400 hover:text-white transition-colors"
              title={isMuted ? "Activar audio" : "Silenciar"}
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-amber-500" />}
            </button>
          </div>
        </div>
      </header>

      {/* MENÚ DE SECCIONES (TABS) */}
      <div className="bg-[#0c0f12] px-6 py-2 border-b border-slate-800 flex flex-wrap items-center justify-between shrink-0">
        <nav className="flex space-x-1">
          <button
            onClick={() => setActiveTab('hmi')}
            className={`flex items-center space-x-2 px-4 py-2 text-xs font-semibold rounded-lg tracking-wider uppercase transition-all duration-150 ${
              activeTab === 'hmi'
                ? 'bg-amber-500 text-slate-950 font-bold shadow'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
            }`}
          >
            <Eye className="w-4 h-4" />
            <span>Simulador HMI TFT</span>
          </button>

          <button
            onClick={() => setActiveTab('explorer')}
            className={`flex items-center space-x-2 px-4 py-2 text-xs font-semibold rounded-lg tracking-wider uppercase transition-all duration-150 ${
              activeTab === 'explorer'
                ? 'bg-amber-500 text-slate-950 font-bold shadow'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Explorador de Código</span>
          </button>

          <button
            onClick={() => setActiveTab('installer')}
            className={`flex items-center space-x-2 px-4 py-2 text-xs font-semibold rounded-lg tracking-wider uppercase transition-all duration-150 ${
              activeTab === 'installer'
                ? 'bg-amber-500 text-slate-950 font-bold shadow'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
            }`}
          >
            <Terminal className="w-4 h-4" />
            <span>Terminal Instalador</span>
          </button>

          <button
            onClick={() => setActiveTab('book')}
            className={`flex items-center space-x-2 px-4 py-2 text-xs font-semibold rounded-lg tracking-wider uppercase transition-all duration-150 ${
              activeTab === 'book'
                ? 'bg-amber-500 text-slate-950 font-bold shadow'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>Libro Técnico (OT)</span>
          </button>
        </nav>

        <div className="hidden md:flex items-center space-x-2 text-xs text-slate-500 font-mono">
          <Clock className="w-3.5 h-3.5 text-slate-600" />
          <span>Hora Local Servidor: 16:09 UTC-7</span>
        </div>
      </div>

      {/* WARNING FLASHING ALARM SOUNDER */}
      {simulation.alarms.length > 0 && !isMuted && (
        <div className="bg-red-600 text-white text-xs px-6 py-2 font-mono font-bold animate-pulse text-center flex items-center justify-center space-x-2 select-none">
          <AlertOctagon className="w-4 h-4 shrink-0" />
          <span>ALARMA DE SEGURIDAD INDUSTRIAL ACTIVA EN NODO LOCAL: COMPRUEBE EL PANEL HMI</span>
          <button onClick={() => setIsMuted(true)} className="underline ml-4 hover:text-slate-200">Silenciar</button>
        </div>
      )}

      {/* CUERPO PRINCIPAL */}
      <main className="flex-1 overflow-hidden relative">
        {/* TAB 1: PANTALLA HMI KUMAN TFT SIMULATOR */}
        {activeTab === 'hmi' && (
          <div className="h-full overflow-y-auto p-6 bg-[#090b0d]">
            <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8">
              
              {/* COLUMNA PANTALLA KUMAN FISICA (Lg: 7/12) */}
              <div className="lg:col-span-7 flex flex-col items-center">
                <div className="text-xs font-mono text-slate-400 mb-2 text-center uppercase tracking-widest">
                  Panel Físico Kuman 3.5" TFT (Simulado en Chasis Metálico RPi 4)
                </div>

                {/* CHASIS DE CAJA INDUSTRIAL */}
                <div className="w-full max-w-[520px] bg-gradient-to-b from-slate-700 to-slate-900 p-6 rounded-2xl border-4 border-slate-600 shadow-2xl relative">
                  {/* Tornillos del chasis */}
                  <div className="absolute top-2 left-2 w-3 h-3 rounded-full bg-slate-500 border border-slate-700 shadow-inner"></div>
                  <div className="absolute top-2 right-2 w-3 h-3 rounded-full bg-slate-500 border border-slate-700 shadow-inner"></div>
                  <div className="absolute bottom-2 left-2 w-3 h-3 rounded-full bg-slate-500 border border-slate-700 shadow-inner"></div>
                  <div className="absolute bottom-2 right-2 w-3 h-3 rounded-full bg-slate-500 border border-slate-700 shadow-inner"></div>

                  {/* Bisel de la pantalla TFT */}
                  <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 shadow-inner">
                    {/* PANTALLA TFT INTERNA (Proporción 3:2, resolución física 480x320) */}
                    <div className="aspect-[3/2] bg-[#0c1014] rounded-md overflow-hidden border border-slate-900 relative flex flex-col select-none">
                      
                      {/* Barra de título HMI */}
                      <div className="h-9 bg-slate-900 border-b border-slate-800 px-3 flex items-center justify-between text-xs font-mono font-bold">
                        <div className="flex items-center space-x-2">
                          <div className={`w-2 h-2 rounded-full ${simulation.alarms.some(a => a.severity === 'critical') ? 'bg-red-500 animate-ping' : 'bg-emerald-500'}`}></div>
                          <span className="text-slate-300">HMI_OT_PANEL v1.0</span>
                        </div>
                        <div className="text-amber-500">
                          {new Date().toLocaleTimeString()}
                        </div>
                      </div>

                      {/* Contenido HMI basado en Subpantalla seleccionada */}
                      <div className="flex-1 p-3 overflow-hidden flex flex-col">
                        
                        {hmiScreen === 'status' && (
                          <div className="flex-1 flex flex-col justify-between text-xs font-mono">
                            {/* Primera fila: Stats de hardware */}
                            <div className="grid grid-cols-3 gap-2">
                              <div className="bg-slate-900/80 p-2 rounded border border-slate-800">
                                <span className="text-slate-400 block text-[10px]">CPU RPI4:</span>
                                <span className="text-sky-400 font-bold text-sm">{simulation.piCpu}%</span>
                                <div className="w-full bg-slate-800 h-1 rounded-full mt-1 overflow-hidden">
                                  <div className="bg-sky-400 h-full" style={{ width: `${simulation.piCpu}%` }}></div>
                                </div>
                              </div>
                              <div className="bg-slate-900/80 p-2 rounded border border-slate-800">
                                <span className="text-slate-400 block text-[10px]">TEMP RPI4:</span>
                                <span className={`font-bold text-sm ${simulation.piTemp >= 70 ? 'text-red-400 animate-pulse' : 'text-amber-400'}`}>
                                  {simulation.piTemp}°C
                                </span>
                                <div className="w-full bg-slate-800 h-1 rounded-full mt-1 overflow-hidden">
                                  <div className={`h-full ${simulation.piTemp >= 70 ? 'bg-red-500' : 'bg-amber-400'}`} style={{ width: `${Math.min(100, (simulation.piTemp / 90) * 100)}%` }}></div>
                                </div>
                              </div>
                              <div className="bg-slate-900/80 p-2 rounded border border-slate-800">
                                <span className="text-slate-400 block text-[10px]">SD WEAR:</span>
                                <span className="text-emerald-400 font-bold text-sm">{simulation.sdWearLevel}% OK</span>
                                <div className="w-full bg-slate-800 h-1 rounded-full mt-1 overflow-hidden">
                                  <div className="bg-emerald-400 h-full" style={{ width: `${simulation.sdWearLevel}%` }}></div>
                                </div>
                              </div>
                            </div>

                            {/* Segunda fila: Estado de Redes y Seguridad */}
                            <div className="grid grid-cols-2 gap-2 my-1">
                              <div className="bg-slate-900/80 p-1.5 rounded border border-slate-800 flex items-center justify-between">
                                <div className="flex items-center space-x-1.5">
                                  <Network className="w-4.5 h-4.5 text-emerald-400" />
                                  <div className="leading-tight">
                                    <span className="text-[9px] text-slate-400 block">WIFI LAB-IOT:</span>
                                    <span className="text-[10px] text-slate-200 font-bold">192.168.50.10</span>
                                  </div>
                                </div>
                              </div>
                              <div className="bg-slate-900/80 p-1.5 rounded border border-slate-800 flex items-center justify-between">
                                <div className="flex items-center space-x-1.5">
                                  <Shield className="w-4.5 h-4.5 text-sky-400" />
                                  <div className="leading-tight">
                                    <span className="text-[9px] text-slate-400 block">VPN TÚNEL:</span>
                                    <span className="text-[10px] text-slate-200 font-bold">WireGuard ACTIVO</span>
                                  </div>
                                </div>
                              </div>
                            </div>

                            {/* Tercera fila: Nodos ESP32 Activos */}
                            <div className="bg-slate-900/80 p-2 rounded border border-slate-800 flex-1 flex flex-col justify-between">
                              <div className="flex justify-between items-center text-[10px] text-slate-400 border-b border-slate-800 pb-1 mb-1">
                                <span>TELEMETRÍA DE NODOS ESP32:</span>
                                <span className="text-emerald-400 font-bold">3 ACTIVOS</span>
                              </div>
                              <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                                {simulation.esp32Nodes.map(node => (
                                  <div key={node.id} className="bg-slate-950 p-1 rounded border border-slate-800/80">
                                    <span className="text-[9px] font-semibold text-slate-300 block truncate">{node.name.split('-')[0]}</span>
                                    <span className="font-mono text-amber-300 font-bold text-[10px]">{node.lastValue}</span>
                                  </div>
                                ))}
                              </div>
                            </div>

                          </div>
                        )}

                        {hmiScreen === 'docker' && (
                          <div className="flex-1 flex flex-col justify-between text-[11px] font-mono">
                            <div className="flex justify-between items-center border-b border-slate-800 pb-1 mb-1">
                              <span className="text-slate-400">ESTADO DE SERVICIOS (DOCKER):</span>
                              <span className="text-emerald-400 font-bold text-[9px]">8 RUNNING</span>
                            </div>
                            <div className="grid grid-cols-2 gap-1.5 flex-1 content-start overflow-y-auto">
                              {simulation.dockerContainers.map(container => (
                                <div key={container.name} className="bg-slate-900/90 p-1 rounded border border-slate-800/80 flex items-center justify-between">
                                  <div className="flex items-center space-x-1 truncate">
                                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"></div>
                                    <span className="text-[9px] font-semibold text-slate-300 truncate">{container.name}</span>
                                  </div>
                                  <span className="text-[8px] px-1 bg-slate-950 text-slate-400 font-mono rounded">{container.port.split(':')[0]}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {hmiScreen === 'cameras' && (
                          <div className="flex-1 flex flex-col justify-between">
                            <div className="flex justify-between items-center text-[10px] text-slate-400 font-mono border-b border-slate-800 pb-1 mb-1.5 shrink-0">
                              <span>VISIÓN FRIGATE & ONVIF ANALYTICS:</span>
                              <div className="flex space-x-2">
                                <button
                                  onClick={() => setYoloEnabled(!yoloEnabled)}
                                  className={`px-1.5 py-0.5 rounded text-[8px] font-bold ${yoloEnabled ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-400'}`}
                                >
                                  YOLO {yoloEnabled ? 'ON' : 'OFF'}
                                </button>
                              </div>
                            </div>

                            {/* Canvas del stream de cámara industrial */}
                            <div className="flex-1 rounded border border-slate-800 bg-slate-950 overflow-hidden relative">
                              <canvas
                                ref={canvasRef}
                                width={440}
                                height={180}
                                className="w-full h-full block"
                              />
                            </div>
                          </div>
                        )}

                        {hmiScreen === 'ia' && (
                          <div className="flex-1 flex flex-col justify-between text-xs font-mono">
                            <div className="flex justify-between items-center border-b border-slate-800 pb-1 mb-1 shrink-0">
                              <span className="text-slate-400">PC LOCAL IA (SOPORTE COGNITIVO):</span>
                              <span className="text-sky-400 font-bold text-[9px]">ONLINE (192.168.50.20)</span>
                            </div>

                            <div className="flex-1 grid grid-cols-2 gap-2 my-1">
                              <div className="bg-slate-900/80 p-2 rounded border border-slate-800 flex flex-col justify-between">
                                <div>
                                  <span className="text-[9px] text-slate-400 block uppercase">Motor YOLOv8 local:</span>
                                  <span className="text-slate-200 font-bold text-[11px]">{simulation.aiInferenceState.model}</span>
                                </div>
                                <div className="text-[10px] text-slate-400 leading-tight">
                                  <span>Tasa: <strong className="text-emerald-400">{simulation.aiInferenceState.fps} FPS</strong></span>
                                  <br />
                                  <span className="truncate">Tag: <strong className="text-amber-400">{lastYoloObject}</strong></span>
                                </div>
                              </div>

                              <div className="bg-slate-900/80 p-2 rounded border border-slate-800 flex flex-col justify-between">
                                <div>
                                  <span className="text-[9px] text-slate-400 block uppercase">Ollama LLM local:</span>
                                  <span className="text-slate-200 font-bold text-[11px]">Llama-3-8B Industrial</span>
                                </div>
                                <div className="text-[9px] text-slate-400 leading-tight">
                                  <span>GPU VRAM: <strong className="text-sky-400">7.4 GB / 8GB</strong></span>
                                  <br />
                                  <span>Estado: <strong className="text-emerald-400">ESCUCHANDO</strong></span>
                                </div>
                              </div>
                            </div>

                            {/* Poka-Yoke metrics counter footer */}
                            <div className="bg-amber-500/10 border border-amber-500/20 p-1.5 rounded flex items-center justify-between text-[10px]">
                              <span className="text-amber-400 font-bold">CONTROL POKA-YOKE SENSOR:</span>
                              <span className="font-bold text-slate-200">Total Piezas: {conveyorCount}</span>
                            </div>
                          </div>
                        )}

                        {/* Banner de alerta crítico si hay alarma */}
                        {simulation.alarms.length > 0 && (
                          <div className="h-6 mt-1 bg-red-600 text-white text-[9px] font-bold font-mono px-2 rounded flex items-center justify-between animate-pulse shrink-0">
                            <span className="truncate">⚠️ ALARMA: {simulation.alarms[0].name}</span>
                            <span className="text-[8px] bg-red-950 px-1 py-0.5 rounded">{simulation.alarms[0].timestamp}</span>
                          </div>
                        )}

                      </div>

                      {/* Barra inferior de navegación táctil interna */}
                      <div className="h-10 bg-slate-900 border-t border-slate-800 grid grid-cols-4 gap-0.5 shrink-0">
                        <button
                          onClick={() => setHmiScreen('status')}
                          className={`text-[9px] font-bold font-mono transition-colors ${hmiScreen === 'status' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:bg-slate-800/50'}`}
                        >
                          GENERAL
                        </button>
                        <button
                          onClick={() => setHmiScreen('docker')}
                          className={`text-[9px] font-bold font-mono transition-colors ${hmiScreen === 'docker' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:bg-slate-800/50'}`}
                        >
                          DOCKER
                        </button>
                        <button
                          onClick={() => setHmiScreen('cameras')}
                          className={`text-[9px] font-bold font-mono transition-colors ${hmiScreen === 'cameras' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:bg-slate-800/50'}`}
                        >
                          CAM / YOLO
                        </button>
                        <button
                          onClick={() => setHmiScreen('ia')}
                          className={`text-[9px] font-bold font-mono transition-colors ${hmiScreen === 'ia' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:bg-slate-800/50'}`}
                        >
                          IA LOCAL
                        </button>
                      </div>

                    </div>
                  </div>
                </div>

                {/* BOTONES AUXILIARES DE CONTROL FÍSICO */}
                <div className="w-full max-w-[500px] mt-4 bg-slate-900 border border-slate-800 p-4 rounded-xl flex items-center justify-between gap-4">
                  <div className="text-xs text-slate-400">
                    <strong className="text-white block font-mono">Simulador de Acciones IoT:</strong>
                    Intervenga físicamente en el flujo de sensores.
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <button
                      onClick={() => {
                        const state = simulation.esp32Nodes[0].status === 'online' ? 'offline' : 'online';
                        setSimulation(prev => ({
                          ...prev,
                          esp32Nodes: prev.esp32Nodes.map(n => n.id === 'nodo01' ? { ...n, status: state, lastValue: state === 'online' ? '24.5 °C' : '---' } : n)
                        }));
                        addMqttMessage("laboratorio/nodo01/status", state);
                      }}
                      className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10px] font-mono rounded font-semibold text-slate-300"
                    >
                      {simulation.esp32Nodes[0].status === 'online' ? 'Desconectar ESP32' : 'Reconectar ESP32'}
                    </button>
                    <button
                      onClick={() => {
                        triggerManualAlarm(
                          "PÉRDIDA DE PRESIÓN",
                          "El sensor de la tubería principal reporta caída de presión hidráulica por debajo de 1.5 bar.",
                          "warning"
                        );
                      }}
                      className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10px] font-mono rounded font-semibold text-amber-400"
                    >
                      Baja Presión
                    </button>
                  </div>
                </div>
              </div>

              {/* COLUMNA DERECHA: REGISTRO MQTT LIVE & ALARMAS (Lg: 5/12) */}
              <div className="lg:col-span-5 flex flex-col space-y-6">
                
                {/* PANEL DE ALARMAS ACTIVAS */}
                <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 flex flex-col h-[200px]">
                  <div className="flex justify-between items-center border-b border-slate-800 pb-2 mb-2">
                    <h3 className="text-xs font-mono font-bold tracking-wider text-slate-200 flex items-center">
                      <AlertTriangle className="w-4 h-4 text-red-500 mr-1.5" />
                      ALARMAS DE SEGURIDAD LOCAL
                    </h3>
                    <span className="text-[10px] font-mono text-slate-500">
                      Total: {simulation.alarms.length}
                    </span>
                  </div>

                  <div className="flex-1 overflow-y-auto space-y-2">
                    {simulation.alarms.length === 0 ? (
                      <div className="h-full flex items-center justify-center text-xs text-slate-500 font-mono">
                        No hay alarmas activas. Entorno seguro.
                      </div>
                    ) : (
                      simulation.alarms.map(alarm => (
                        <div
                          key={alarm.id}
                          className={`p-2.5 rounded border text-xs font-mono flex items-start justify-between ${
                            alarm.severity === 'critical'
                              ? 'bg-red-500/10 border-red-500/30 text-red-300'
                              : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                          }`}
                        >
                          <div className="space-y-1 pr-2">
                            <div className="flex items-center space-x-1.5">
                              <span className={`w-1.5 h-1.5 rounded-full ${alarm.severity === 'critical' ? 'bg-red-500' : 'bg-amber-500'}`}></span>
                              <strong className="font-semibold text-slate-200">{alarm.name}</strong>
                              <span className="text-[9px] text-slate-500">({alarm.timestamp})</span>
                            </div>
                            <p className="text-[10px] text-slate-400 leading-tight">
                              {alarm.description}
                            </p>
                          </div>
                          {!alarm.acknowledged ? (
                            <button
                              onClick={() => ackAlarm(alarm.id)}
                              className="px-2 py-0.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[9px] text-slate-300 rounded font-bold whitespace-nowrap shrink-0 transition-colors"
                            >
                              Acuse
                            </button>
                          ) : (
                            <span className="text-[9px] text-slate-500 italic whitespace-nowrap">Acusado</span>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* PANEL MQTT BROKER MONITOR */}
                <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 flex flex-col h-[320px]">
                  <div className="flex justify-between items-center border-b border-slate-800 pb-2 mb-2">
                    <h3 className="text-xs font-mono font-bold tracking-wider text-slate-200 flex items-center">
                      <Layers className="w-4 h-4 text-sky-400 mr-1.5" />
                      MQTT MOSQUITTO BROKER TRAFFIC
                    </h3>
                    <span className="text-[10px] px-1.5 py-0.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-mono rounded">
                      Puerto 1883
                    </span>
                  </div>

                  <div className="flex-1 overflow-y-auto space-y-1.5 font-mono text-[11px] pr-1">
                    {simulation.mqttMessages.map(msg => (
                      <div key={msg.id} className="p-2 bg-slate-950/80 rounded border border-slate-800/60 flex flex-col gap-0.5">
                        <div className="flex justify-between items-center text-[10px]">
                          <span className="text-sky-400 font-semibold truncate max-w-[220px]">{msg.topic}</span>
                          <span className="text-slate-600 text-[9px] shrink-0">{msg.timestamp}</span>
                        </div>
                        <span className="text-slate-300 break-all text-[10px]">{msg.payload}</span>
                      </div>
                    ))}
                  </div>
                  
                  <div className="text-[9px] text-slate-500 font-mono mt-2 text-center border-t border-slate-800/60 pt-2 uppercase">
                    Filtro Activo: # (Todos los Tópicos Locales)
                  </div>
                </div>

              </div>

            </div>
          </div>
        )}

        {/* TAB 2: EXPLORADOR DE CÓDIGO */}
        {activeTab === 'explorer' && (
          <div className="h-full flex overflow-hidden">
            {/* PANEL DE NAVEGACIÓN IZQUIERDO */}
            <div className="w-72 border-r border-slate-800 bg-[#0c1014] p-4 flex flex-col overflow-y-auto shrink-0 select-none">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
                <div className="flex items-center space-x-2">
                  <HardDrive className="w-4 h-4 text-amber-500" />
                  <span className="font-display font-bold text-xs tracking-wider uppercase text-slate-200">
                    Estructura IoT
                  </span>
                </div>
                <button
                  onClick={() => {
                    // Trigger download of the entire workspace as a mock text bundle / ZIP
                    const text = JSON.stringify(workspaceData, null, 2);
                    const blob = new Blob([text], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = 'Laboratorio-IoT-Backup-Estructura.json';
                    a.click();
                  }}
                  className="p-1 text-slate-400 hover:text-white transition-colors"
                  title="Descargar estructura completa"
                >
                  <Download className="w-4 h-4" />
                </button>
              </div>

              {/* Árbol recursivo de directorios */}
              <div className="flex-1 space-y-1">
                {renderFileTree(workspaceData)}
              </div>
              
              <div className="mt-4 p-2.5 bg-amber-500/5 border border-amber-500/10 rounded-lg text-[11px] text-amber-300 font-mono leading-tight">
                💡 Todos estos scripts se han diseñado de manera <strong>idempotente</strong> y son compatibles con Debian 11/12 en Raspberry Pi 4.
              </div>
            </div>

            {/* PANEL DE CÓDIGO DERECHO */}
            <div className="flex-1 bg-[#090b0d] flex flex-col overflow-hidden">
              {selectedFile ? (
                <>
                  {/* Encabezado del visor de archivo */}
                  <div className="h-12 border-b border-slate-800 bg-slate-900/60 px-6 flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <FileCode className="w-4 h-4 text-sky-400" />
                      <span className="font-mono text-xs font-semibold text-slate-200">{selectedFile.path}</span>
                    </div>

                    <div className="flex items-center space-x-2">
                      <button
                        onClick={() => handleCopyCode(selectedFile.content)}
                        className="px-2.5 py-1 text-xs bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 rounded font-semibold transition-colors flex items-center space-x-1"
                      >
                        {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copied ? 'Copiado!' : 'Copiar'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Contenido del editor de archivo */}
                  <div className="flex-1 overflow-auto p-6 font-mono text-xs text-slate-300 bg-[#090b0d]">
                    <div className="flex">
                      {/* Líneas numeradas */}
                      <div className="w-10 text-slate-600 text-right pr-4 border-r border-slate-800 select-none">
                        {(selectedFile.content || '').split('\n').map((_, index) => (
                          <div key={index} className="h-5">{index + 1}</div>
                        ))}
                      </div>
                      {/* Código fuente */}
                      <pre className="pl-4 flex-1 overflow-x-auto select-text selection:bg-amber-500/30">
                        <code>
                          {(selectedFile.content || '').split('\n').map((line, idx) => (
                            <div key={idx} className="h-5 leading-5 whitespace-pre">
                              {line}
                            </div>
                          ))}
                        </code>
                      </pre>
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-slate-500 font-mono">
                  <FileCode className="w-12 h-12 text-slate-700 mb-2" />
                  Seleccione un archivo de la estructura lateral para ver su código fuente.
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: TERMINAL INSTALADOR MAESTRO */}
        {activeTab === 'installer' && (
          <div className="h-full flex flex-col bg-[#06080b] p-6 overflow-hidden">
            <div className="max-w-4xl mx-auto w-full flex-1 flex flex-col bg-[#090c0f] border border-slate-800 rounded-xl overflow-hidden shadow-2xl">
              
              {/* Barra de título del terminal */}
              <div className="h-10 bg-slate-900 px-4 flex items-center justify-between border-b border-slate-800">
                <div className="flex items-center space-x-1.5">
                  <div className="w-3 h-3 rounded-full bg-red-500"></div>
                  <div className="w-3 h-3 rounded-full bg-yellow-500"></div>
                  <div className="w-3 h-3 rounded-full bg-green-500"></div>
                  <span className="text-xs font-mono font-semibold text-slate-400 ml-2">
                    iot-admin@iot-server:~/Laboratorio-IoT
                  </span>
                </div>
                <div className="text-[10px] font-mono text-slate-500">
                  Debian GNU/Linux 12 (bookworm)
                </div>
              </div>

              {/* Cuerpo del terminal con scroll */}
              <div className="flex-1 p-4 overflow-y-auto font-mono text-xs text-slate-300 space-y-1">
                {terminalLogs.map((log, index) => {
                  let className = "leading-relaxed whitespace-pre-wrap";
                  if (log.startsWith("[+]")) className += " text-emerald-400";
                  else if (log.startsWith("[!]")) className += " text-red-400";
                  else if (log.startsWith("[*]")) className += " text-amber-300";
                  else if (log.startsWith("[-]")) className += " text-slate-400";
                  else if (log.startsWith("iot-admin")) className += " text-sky-400 font-bold";
                  
                  return (
                    <div key={index} className={className}>
                      {log}
                    </div>
                  );
                })}
                {currentInstallingScript && (
                  <div className="flex items-center space-x-2 text-amber-400 font-mono mt-2 py-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-ping mr-1"></span>
                    <span>Ejecutando {currentInstallingScript}... por favor espere</span>
                  </div>
                )}
                <div ref={terminalEndRef} />
              </div>

              {/* Línea de comandos de entrada del terminal */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runSimulatedCommand(terminalInput);
                }}
                className="h-11 bg-slate-950/80 border-t border-slate-800 px-4 flex items-center"
              >
                <span className="text-emerald-400 font-bold font-mono mr-2">
                  iot-admin@iot-server:~/Laboratorio-IoT$
                </span>
                <input
                  type="text"
                  value={terminalInput}
                  onChange={(e) => setTerminalInput(e.target.value)}
                  disabled={currentInstallingScript !== ""}
                  placeholder={isInstalling ? "Ingrese número [1-14] de opción de menú..." : "Escriba './instalar.sh' y presione Enter..."}
                  className="flex-1 bg-transparent border-none outline-none font-mono text-xs text-slate-100 focus:ring-0 placeholder:text-slate-600"
                />
              </form>

            </div>
          </div>
        )}

        {/* TAB 4: LIBRO DE INGENIERÍA TÉCNICA */}
        {activeTab === 'book' && (
          <div className="h-full flex overflow-hidden">
            {/* ÍNDICE DE CAPÍTULOS DE LIBRO */}
            <div className="w-80 border-r border-slate-800 bg-[#0c1014] p-4 flex flex-col shrink-0 select-none overflow-y-auto">
              <div className="flex items-center space-x-2 border-b border-slate-800 pb-3 mb-4">
                <Book className="w-4 h-4 text-amber-500" />
                <span className="font-display font-bold text-xs tracking-wider uppercase text-slate-200">
                  Libro de Ingeniería OT
                </span>
              </div>

              <div className="space-y-1">
                {technicalBookChapters.map(chapter => (
                  <button
                    key={chapter.id}
                    onClick={() => setSelectedChapterId(chapter.id)}
                    className={`w-full text-left p-3 rounded-lg text-xs font-mono transition-colors ${
                      selectedChapterId === chapter.id
                        ? 'bg-amber-500/10 text-amber-300 border border-amber-500/20'
                        : 'text-slate-400 hover:text-white hover:bg-slate-800/40'
                    }`}
                  >
                    {chapter.title}
                  </button>
                ))}
              </div>

              {/* LISTA DE CHECKLIST INDUSTRIAL INTEGRADA */}
              <div className="mt-8 pt-4 border-t border-slate-800">
                <div className="text-xs font-mono text-slate-300 font-bold mb-3 flex items-center">
                  <CheckSquare className="w-4 h-4 text-emerald-400 mr-1.5" />
                  CHECKLIST DE DESPLIEGUE
                </div>
                <div className="space-y-2 text-xs font-mono">
                  <label className="flex items-start space-x-2 text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checklist.tmpfs_configured}
                      onChange={() => toggleChecklistItem('tmpfs_configured')}
                      className="mt-0.5 rounded text-amber-500 bg-slate-900 border-slate-700"
                    />
                    <span>TMPFS en RAM montado (Capítulo 2)</span>
                  </label>
                  <label className="flex items-start space-x-2 text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checklist.swap_disabled}
                      onChange={() => toggleChecklistItem('swap_disabled')}
                      className="mt-0.5 rounded text-amber-500 bg-slate-900 border-slate-700"
                    />
                    <span>SWAP desactivado permanentemente</span>
                  </label>
                  <label className="flex items-start space-x-2 text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checklist.mqtt_lockdown}
                      onChange={() => toggleChecklistItem('mqtt_lockdown')}
                      className="mt-0.5 rounded text-amber-500 bg-slate-900 border-slate-700"
                    />
                    <span>Broker Mosquitto securizado</span>
                  </label>
                </div>
              </div>
            </div>

            {/* CONTENIDO DEL CAPÍTULO */}
            <div className="flex-1 bg-[#090b0d] p-8 overflow-y-auto">
              <div className="max-w-3xl mx-auto space-y-6">
                <h2 className="text-2xl font-display font-bold text-white tracking-tight border-b border-slate-800 pb-3">
                  {selectedChapter.title}
                </h2>

                {selectedChapter.sections.map((sec, idx) => (
                  <div key={idx} className="space-y-2">
                    <h3 className="text-sm font-mono font-bold text-amber-400 uppercase tracking-wider">
                      # {sec.title}
                    </h3>
                    <p className="text-slate-300 text-sm leading-relaxed whitespace-pre-wrap font-sans">
                      {sec.content}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* PIE DE PÁGINA */}
      <footer className="h-10 border-t border-slate-800 bg-[#090b0d] px-6 flex items-center justify-between text-[11px] font-mono text-slate-500 shrink-0 select-none">
        <div>
          Red OT: <strong className="text-slate-400">LAB-IOT (2.4 GHz, 20 MHz)</strong> • No depende de Internet.
        </div>
        <div className="flex items-center space-x-3">
          <span>Servidor: <strong className="text-slate-400">Raspberry Pi 4 4GB</strong></span>
          <span>|</span>
          <span>HMI TFT: <strong className="text-slate-400">Kuman 3.5" (/dev/fb1)</strong></span>
        </div>
      </footer>
    </div>
  );
}
