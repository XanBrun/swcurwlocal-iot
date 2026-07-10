/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface FileNode {
  name: string;
  type: 'file' | 'dir';
  path: string;
  content?: string;
  children?: FileNode[];
}

export interface ESP32Node {
  id: string;
  name: string;
  status: 'online' | 'offline';
  type: 'sensor' | 'actuator' | 'gateway';
  sensorType: string;
  lastValue: string;
  unit: string;
  lastSeen: string;
  ip: string;
  mac: string;
}

export interface DockerContainer {
  name: string;
  image: string;
  status: 'running' | 'stopped' | 'restarting';
  port: string;
  cpu: number;
  ram: number;
  uptime: string;
  category: 'core' | 'database' | 'monitoring' | 'security' | 'ai';
}

export interface Alarm {
  id: string;
  name: string;
  severity: 'critical' | 'warning';
  timestamp: string;
  description: string;
  acknowledged: boolean;
}

export interface MQTTMessage {
  id: string;
  topic: string;
  payload: string;
  timestamp: string;
}

export interface SimulationState {
  piCpu: number;
  piRam: number;
  piTemp: number;
  isOnline: boolean;
  sdWearLevel: number; // 0-100% health
  esp32Nodes: ESP32Node[];
  dockerContainers: DockerContainer[];
  alarms: Alarm[];
  mqttMessages: MQTTMessage[];
  remotesConnected: number; // wireguard count
  aiInferenceState: {
    model: string;
    status: 'idle' | 'running' | 'completed';
    lastPrompt: string;
    lastResult: string;
    fps: number;
    detectedObjects: string[];
  };
}

export interface BookChapter {
  id: string;
  title: string;
  iconName: string;
  sections: {
    title: string;
    content: string;
  }[];
}
