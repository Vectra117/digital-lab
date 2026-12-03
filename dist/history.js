/* MIT. Recorded simulator checkpoints for real input edges on the scope.
 * record() MUST run after the corresponding main simulator solve(). It stores
 * post-solve state, so replay at an event instant includes that event's Q.
 * Call record() after ordinary simulation ticks as well as user-input changes:
 * these checkpoints bound replay cost for continuously clocked circuits.
 */
(function (root) {
  'use strict';
  const copy = value => JSON.parse(JSON.stringify(value));
  class LabHistory {
    constructor(simulator) {
      if (!simulator || typeof simulator.exportState !== 'function' || typeof simulator.waveform !== 'function') {
        throw new TypeError('LabHistory requires a DigitalSim-compatible simulator');
      }
      this.sim = simulator;
      this.records = [];
      this.limit = 100;
    }
    get size() { return this.records.length; }
    reset() { this.records = []; }
    record(snapshot, time) {
      const at = Number(time ?? snapshot?.time);
      if (!Number.isFinite(at) || at < 0) throw new RangeError('History time must be finite and nonnegative');
      const savedState = this.sim.exportState();
      if (!Number.isFinite(savedState.lastTime) || Math.abs(savedState.lastTime - at) > 1e-7) {
        throw new Error('Call history.record(snapshot,time) immediately after sim.solve at the same time');
      }
      const last = this.records.at(-1);
      if (last && at < last.time - 1e-10) this.reset();
      const entry = {time:at, snapshot:copy({...snapshot,time:at}), state:copy(savedState)};
      // The latest post-solve state at the same simulated instant is the state
      // the hardware model presents at that instant. A zero-duration manual
      // pulse cannot be given a fabricated pulse width by the history layer.
      if (this.records.length && this.records.at(-1).time === at) this.records[this.records.length-1] = entry;
      else this.records.push(entry);
      if (this.records.length > this.limit) this.records.splice(0, this.records.length-this.limit);
    }
    waveform(snapshot, endpoints, times) {
      if (typeof endpoints === 'string') endpoints = [endpoints];
      endpoints = Array.from(endpoints || []);
      times = Array.from(times || []);
      let previous = -Infinity;
      for (const time of times) {
        if (!Number.isFinite(time) || time < 0 || time < previous) {
          throw new RangeError('History waveform times must be finite, nonnegative and ascending');
        }
        previous = time;
      }
      const base = times[0] ?? Number(snapshot?.time ?? 0);
      const span = times.length > 1 ? times.at(-1)-base : 0;
      const values = {}, analog = {}, warnings = new Set();
      for (const e of endpoints) { values[e] = Array(times.length).fill('X'); analog[e] = Array(times.length).fill(null); }
      if (!times.length) return {times,values,analog,span,base,warnings:[]};
      if (!this.records.length) {
        const predicted = this.sim.waveform(snapshot,endpoints,times);
        return {...predicted,span,base};
      }
      const entries = this.records.slice();
      // Use the current main state for forward prediction even if the caller
      // did not record its most recent ordinary clock tick. No ledger entry or
      // main simulation state is mutated here.
      const current = this.sim.exportState(), currentTime = Number(current.lastTime);
      if (Number.isFinite(currentTime) && currentTime >= 0 && currentTime >= entries.at(-1).time) {
        const latest = {time:currentTime,snapshot:copy({...snapshot,time:currentTime}),state:copy(current)};
        if (currentTime === entries.at(-1).time) entries[entries.length-1] = latest;
        else entries.push(latest);
      }
      const create = this.sim.createSimulator || root.DigitalSim?.createSimulator;
      if (typeof create !== 'function') throw new Error('DigitalSim.createSimulator is required for isolated history replay');
      let entryIndex = -1, sampleIndex = 0;
      while (sampleIndex < times.length) {
        const at = times[sampleIndex];
        while (entryIndex+1 < entries.length && entries[entryIndex+1].time <= at) entryIndex++;
        let end = sampleIndex+1;
        const nextEvent = entries[entryIndex+1]?.time ?? Infinity;
        while (end < times.length && times[end] < nextEvent) end++;
        if (entryIndex < 0) {
          warnings.add('屏幕左侧早于保留的真实历史，未知区段显示为X；未补造手动输入。');
        } else {
          const entry = entries[entryIndex], replay = create();
          replay.importState(copy(entry.state));
          const segment = replay.waveform(entry.snapshot,endpoints,times.slice(sampleIndex,end));
          for (const e of endpoints) for (let i=sampleIndex;i<end;i++) {
            values[e][i] = segment.values[e]?.[i-sampleIndex] ?? 'X';
            analog[e][i] = segment.analog[e]?.[i-sampleIndex] ?? null;
          }
          (segment.warnings || []).forEach(w => warnings.add(w));
        }
        sampleIndex = end;
      }
      return {times,values,analog,span,base,warnings:[...warnings]};
    }
  }
  root.LabHistory = LabHistory;
  if (typeof module !== 'undefined' && module.exports) module.exports = LabHistory;
})(typeof window !== 'undefined' ? window : globalThis);
