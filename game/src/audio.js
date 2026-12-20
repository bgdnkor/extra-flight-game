/**
 * Offline WebAudio procedural sound engine for SKYLANCER: Aether Run v2.
 * Synthesizes jet turbine/afterburner roar, thunder, stall horn, lock tone,
 * cannon/flak bursts, ring chime, and touchdown tire chirp using pure WebAudio oscillators.
 */

export function createAudioEngine() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let muted = false;

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function playTone(freqStart, freqEnd, duration, type = 'sawtooth', gainPeak = 0.08) {
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, freqEnd), now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function updateEngineHum(active, speed, boosting) {
    if (muted || !active || !ctx) {
      if (engineGain && ctx) engineGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08);
      return;
    }
    if (!engineOsc) {
      engineOsc = ctx.createOscillator();
      engineGain = ctx.createGain();
      engineOsc.type = 'triangle';
      engineOsc.frequency.value = 72;
      engineGain.gain.value = 0.0001;
      engineOsc.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
    }
    const targetFreq = 64 + (speed / 840) * 86 + (boosting ? 38 : 0);
    const targetGain = boosting ? 0.058 : 0.028;
    engineOsc.frequency.setTargetAtTime(targetFreq, ctx.currentTime, 0.08);
    engineGain.gain.setTargetAtTime(targetGain, ctx.currentTime, 0.08);
  }

  return {
    unlock() { ensureContext(); },
    isMuted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (muted && engineGain && ctx) engineGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.04);
      return muted;
    },
    updateEngineHum,
    playCannon() { playTone(460, 120, 0.075, 'square', 0.05); },
    playMissile() { playTone(320, 880, 0.28, 'sawtooth', 0.07); },
    playRingChime() {
      playTone(587, 880, 0.16, 'sine', 0.09);
      setTimeout(() => playTone(880, 1174, 0.22, 'triangle', 0.08), 75);
    },
    playExplosion() { playTone(150, 34, 0.34, 'sawtooth', 0.11); },
    playThunder() { playTone(82, 28, 0.72, 'sawtooth', 0.09); },
    playStallHorn() { playTone(880, 840, 0.14, 'square', 0.05); },
    playLockTone() { playTone(1240, 1240, 0.06, 'sine', 0.04); },
    playTouchdownChirp() { playTone(920, 340, 0.11, 'triangle', 0.07); },
    playHit() { playTone(220, 75, 0.16, 'square', 0.08); },
    playUiClick() { playTone(620, 780, 0.06, 'sine', 0.05); },
  };
}
