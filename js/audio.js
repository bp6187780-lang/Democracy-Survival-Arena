/* ============================================================
   AUDIO ENGINE — Web Audio API procedural sounds
   ============================================================ */

const Audio = (() => {
  let ctx = null;
  let muted = false;

  function getCtx() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function playTone(freq, type, duration, gain = 0.15, delay = 0) {
    if (muted) return;
    try {
      const c = getCtx();
      const osc = c.createOscillator();
      const gainNode = c.createGain();
      osc.connect(gainNode);
      gainNode.connect(c.destination);
      osc.type = type;
      osc.frequency.setValueAtTime(freq, c.currentTime + delay);
      gainNode.gain.setValueAtTime(0, c.currentTime + delay);
      gainNode.gain.linearRampToValueAtTime(gain, c.currentTime + delay + 0.02);
      gainNode.gain.exponentialRampToValueAtTime(0.001, c.currentTime + delay + duration);
      osc.start(c.currentTime + delay);
      osc.stop(c.currentTime + delay + duration);
    } catch (e) {}
  }

  function playNoise(duration, gain = 0.05, delay = 0) {
    if (muted) return;
    try {
      const c = getCtx();
      const bufferSize = c.sampleRate * duration;
      const buffer = c.createBuffer(1, bufferSize, c.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
      const source = c.createBufferSource();
      source.buffer = buffer;
      const gainNode = c.createGain();
      const filter = c.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 800;
      source.connect(filter);
      filter.connect(gainNode);
      gainNode.connect(c.destination);
      gainNode.gain.setValueAtTime(gain, c.currentTime + delay);
      gainNode.gain.exponentialRampToValueAtTime(0.001, c.currentTime + delay + duration);
      source.start(c.currentTime + delay);
      source.stop(c.currentTime + delay + duration);
    } catch (e) {}
  }

  return {
    toggleMute() { muted = !muted; return muted; },
    isMuted() { return muted; },

    diceRoll() {
      for (let i = 0; i < 6; i++) {
        playNoise(0.06, 0.08, i * 0.08);
        playTone(200 + Math.random() * 300, 'square', 0.05, 0.04, i * 0.08);
      }
    },

    move() {
      playTone(440, 'sine', 0.15, 0.1);
      playTone(550, 'sine', 0.1, 0.06, 0.1);
    },

    land() {
      playTone(330, 'triangle', 0.2, 0.12);
      playTone(440, 'triangle', 0.15, 0.08, 0.12);
    },

    safeLand() {
      playTone(523, 'sine', 0.2, 0.1);
      playTone(659, 'sine', 0.18, 0.09, 0.12);
      playTone(784, 'sine', 0.15, 0.08, 0.24);
    },

    eliminate() {
      playTone(300, 'sawtooth', 0.1, 0.12);
      playTone(200, 'sawtooth', 0.15, 0.12, 0.12);
      playTone(100, 'sawtooth', 0.25, 0.1, 0.26);
    },

    win() {
      const melody = [523, 659, 784, 1047];
      melody.forEach((f, i) => {
        playTone(f, 'sine', 0.3, 0.14, i * 0.15);
        playTone(f * 1.5, 'triangle', 0.2, 0.07, i * 0.15 + 0.05);
      });
      playTone(1047, 'sine', 0.6, 0.18, 0.65);
    },

    click() {
      playTone(600, 'square', 0.06, 0.05);
    },

    restart() {
      playTone(200, 'sawtooth', 0.08, 0.1);
      playTone(150, 'sawtooth', 0.12, 0.1, 0.1);
    }
  };
})();
