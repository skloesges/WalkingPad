// Simuliertes Laufband für index.html?demo – ersetzt navigator.bluetooth, sendet nichts an echte Geräte.
'use strict';
(() => {
  const sim = window.sim = { speed: 0, goal: 0, control: false, ignoreStops: 0, rejectStart: false, startMode: '', lock: null, unlocked: false, unlocks: [], pauseOnly: false, writes: [] };
  const chars = {};
  class Char extends EventTarget {
    constructor(id) { super(); this.id = id; }
    async startNotifications() { return this; }
    async readValue() { return new DataView(new Uint8Array([100, 0, 88, 2, 10, 0]).buffer); } // 1,0 bis 6,0
    emit(bytes) { this.value = new DataView(new Uint8Array(bytes).buffer); this.dispatchEvent(new Event('characteristicvaluechanged')); }
    async writeValueWithResponse(b) {
      if (sim.writing) throw new Error('GATT operation already in progress.');
      sim.writing = true; await new Promise(r => setTimeout(r, 40)); sim.writing = false;
      if (typeof this.id === 'string') { sim.unlocks.push([...b]); if (String([...b]) === String(sim.lock)) sim.unlocked = true; return; }
      sim.writes.push([...b]);
      const op = b[0]; let res = 1;
      if (sim.lock && !sim.unlocked) res = 5;
      else if (op === 0) sim.control = true;
      else if (op === 1) { sim.control = false; sim.wasReset = true; }
      else if (!sim.control) res = 5;
      else if (op === 7) { if (sim.rejectStart || sim.startMode === 'speed') res = 2; else if (sim.startMode === 'reset' && !sim.wasReset) res = 4; else sim.remoteStart(); }
      else if (op === 8 && sim.pauseOnly && b[1] === 1) res = 4;
      else if (op === 8) { if (sim.ignoreStops > 0) sim.ignoreStops--; else sim.halt(); }
      else if (op === 2) { if (sim.speed > 0) { sim.goal = (b[1] + b[2] * 256) / 100; status(5, b[1], b[2]); } else if (sim.startMode === 'speed') sim.remoteStart(); else res = 4; }
      setTimeout(() => this.emit([0x80, op, res]), 60);
    }
  }
  const status = (...b) => setTimeout(() => chars[0x2ADA].emit(b), 30);
  sim.halt = () => { clearTimeout(sim.count); sim.goal = 0; status(2, 1); };
  sim.remoteStart = () => { sim.count = setTimeout(() => { sim.goal = 1; sim.speed = 0.5; status(4); }, 3000); };
  sim.remoteSpeed = v => { sim.goal = v; status(5, Math.round(v * 100) & 255, Math.round(v * 100) >> 8); };
  for (const id of [0x2AD9, 0x2ADA, 0x2ACD, 0x2AD4, 0x2ACC, 'd18d2c10-c44c-11e8-a355-529269fb1459']) chars[id] = new Char(id);

  const device = new EventTarget();
  device.name = 'DEMO';
  let on = false;
  device.gatt = {
    async connect() { on = true; sim.control = sim.unlocked = false; return { getPrimaryService: async () => ({ getCharacteristic: async id => chars[id] }) }; },
    disconnect() { if (on) { on = false; device.dispatchEvent(new Event('gattserverdisconnected')); } }
  };
  setInterval(() => {
    const d = sim.goal - sim.speed;
    sim.speed = Math.abs(d) < 0.5 ? sim.goal : Math.round((sim.speed + Math.sign(d) * 0.5) * 100) / 100;
    if (on) { const n = Math.round(sim.speed * 100); chars[0x2ACD].emit([0, 0, n & 255, n >> 8]); }
  }, 500);
  Object.defineProperty(navigator, 'bluetooth', { value: { requestDevice: async () => device }, configurable: true });
  msg('DEMO: simuliertes Laufband, kein echtes Gerät.');
})();
