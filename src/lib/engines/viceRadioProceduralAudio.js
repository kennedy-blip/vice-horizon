/**
 * viceRadioProceduralAudio.js — 100% Offline Procedural Web Audio Synthesizer
 * 5 Selectable Vice-FM Radio Stations + Real-time V10/V8 Engine, Siren & Tire Screech Audio
 */

export const RADIO_STATIONS = [
	{ id: 'vice_synth', name: 'VICE SYNTH 86.5 FM', icon: '🌴', genre: 'Miami Synthwave', bpm: 112, color: '#FF2A85' },
	{ id: 'leonida_bass', name: 'LEONIDA BASS 94.2 FM', icon: '🔊', genre: '808 Coastal Trap', bpm: 136, color: '#F59E0B' },
	{ id: 'skyline_club', name: 'SKYLINE CLUB 101.9 FM', icon: '⚡', genre: 'Electro-House', bpm: 126, color: '#00F0FF' },
	{ id: 'pd_scanner', name: 'VICE PD DISPATCH', icon: '🚓', genre: 'Live Police Scanner', bpm: 95, color: '#38BDF8' },
	{ id: 'radio_off', name: 'RADIO OFF', icon: '🔇', genre: 'Engine & City Ambience', bpm: 0, color: '#94A3B8' }
];

export class ViceAudioEngine {
	constructor() {
		this.ctx = null;
		this.masterGain = null;
		this.radioGain = null;
		this.sfxGain = null;
		this.engineOsc = null;
		this.engineGain = null;
		this.sirenOsc = null;
		this.sirenGain = null;
		this.stationId = 'vice_synth';
		this.stepTimer = null;
		this.stepIndex = 0;
		this.muted = false;
		this.radioVolume = 0.42;
		this.sfxVolume = 0.55;
	}

	init() {
		if (this.ctx || typeof window === 'undefined') return;
		const AudioCtx = window.AudioContext || window.webkitAudioContext;
		if (!AudioCtx) return;

		this.ctx = new AudioCtx();
		this.masterGain = this.ctx.createGain();
		this.masterGain.gain.value = 0.75;
		this.masterGain.connect(this.ctx.destination);

		this.radioGain = this.ctx.createGain();
		this.radioGain.gain.value = this.radioVolume;
		this.radioGain.connect(this.masterGain);

		this.sfxGain = this.ctx.createGain();
		this.sfxGain.gain.value = this.sfxVolume;
		this.sfxGain.connect(this.masterGain);

		// Continuous Engine Synthesizer
		this.engineOsc = this.ctx.createOscillator();
		this.engineOsc.type = 'sawtooth';
		this.engineOsc.frequency.value = 65;
		const engineFilter = this.ctx.createBiquadFilter();
		engineFilter.type = 'lowpass';
		engineFilter.frequency.value = 340;
		this.engineGain = this.ctx.createGain();
		this.engineGain.gain.value = 0.0;
		this.engineOsc.connect(engineFilter);
		engineFilter.connect(this.engineGain);
		this.engineGain.connect(this.sfxGain);
		this.engineOsc.start();

		// Police Siren Oscillator
		this.sirenOsc = this.ctx.createOscillator();
		this.sirenOsc.type = 'triangle';
		this.sirenOsc.frequency.value = 680;
		this.sirenGain = this.ctx.createGain();
		this.sirenGain.gain.value = 0.0;
		this.sirenOsc.connect(this.sirenGain);
		this.sirenGain.connect(this.sfxGain);
		this.sirenOsc.start();

		this.setStation(this.stationId);
	}

	resume() {
		if (!this.ctx) this.init();
		if (this.ctx && this.ctx.state === 'suspended') {
			this.ctx.resume().catch(() => {});
		}
	}

	setVolumes(radioVol, sfxVol) {
		this.radioVolume = radioVol;
		this.sfxVolume = sfxVol;
		if (this.radioGain) this.radioGain.gain.value = this.muted ? 0 : radioVol;
		if (this.sfxGain) this.sfxGain.gain.value = this.muted ? 0 : sfxVol;
	}

	setStation(stationId) {
		this.stationId = stationId;
		if (this.stepTimer) {
			clearInterval(this.stepTimer);
			this.stepTimer = null;
		}
		if (!this.ctx || stationId === 'radio_off') return;

		const station = RADIO_STATIONS.find((s) => s.id === stationId) || RADIO_STATIONS[0];
		const stepMs = Math.max(110, Math.round((60000 / (station.bpm || 112)) / 2));

		this.stepTimer = setInterval(() => {
			if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
			this._triggerRadioStep(stationId, this.stepIndex++);
		}, stepMs);
	}

	_triggerRadioStep(stationId, step) {
		const now = this.ctx.currentTime;
		const osc = this.ctx.createOscillator();
		const gain = this.ctx.createGain();

		if (stationId === 'vice_synth') {
			const arp = [110, 130.81, 164.81, 196, 220, 196, 164.81, 146.83];
			osc.type = step % 4 === 0 ? 'sawtooth' : 'triangle';
			osc.frequency.setValueAtTime(arp[step % arp.length] * (step % 16 < 8 ? 1 : 1.12), now);
			gain.gain.setValueAtTime(0.11, now);
			gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
		} else if (stationId === 'leonida_bass') {
			const notes = [55, 55, 65.41, 49, 55, 73.42, 65.41, 49];
			osc.type = 'sine';
			osc.frequency.setValueAtTime(notes[step % notes.length], now);
			gain.gain.setValueAtTime(step % 2 === 0 ? 0.22 : 0.08, now);
			gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
		} else if (stationId === 'skyline_club') {
			const house = [146.83, 174.61, 220, 261.63, 220, 174.61];
			osc.type = 'square';
			osc.frequency.setValueAtTime(house[step % house.length], now);
			gain.gain.setValueAtTime(0.07, now);
			gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
		} else if (stationId === 'pd_scanner') {
			if (step % 6 !== 0) return;
			osc.type = 'sine';
			osc.frequency.setValueAtTime(step % 12 === 0 ? 1050 : 840, now);
			gain.gain.setValueAtTime(0.06, now);
			gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
		}

		osc.connect(gain);
		gain.connect(this.radioGain);
		osc.start(now);
		osc.stop(now + 0.24);
	}

	updateVehicleTelemetry(inVehicle, speedMph, sirenOn, timeSec) {
		if (!this.ctx || this.ctx.state !== 'running') return;
		const now = this.ctx.currentTime;
		if (this.engineOsc && this.engineGain) {
			const targetFreq = 58 + Math.min(240, speedMph * 1.15);
			this.engineOsc.frequency.setTargetAtTime(targetFreq, now, 0.06);
			this.engineGain.gain.setTargetAtTime(inVehicle ? 0.08 + Math.min(0.1, speedMph / 1200) : 0.0, now, 0.08);
		}
		if (this.sirenOsc && this.sirenGain) {
			if (sirenOn) {
				const wail = 660 + Math.sin(timeSec * 5.2) * 260;
				this.sirenOsc.frequency.setTargetAtTime(wail, now, 0.04);
				this.sirenGain.gain.setTargetAtTime(0.08, now, 0.05);
			} else {
				this.sirenGain.gain.setTargetAtTime(0.0, now, 0.05);
			}
		}
	}

	playHorn() {
		this.resume();
		if (!this.ctx) return;
		const now = this.ctx.currentTime;
		for (const freq of [340, 425]) {
			const osc = this.ctx.createOscillator();
			const g = this.ctx.createGain();
			osc.type = 'sawtooth';
			osc.frequency.setValueAtTime(freq, now);
			g.gain.setValueAtTime(0.12, now);
			g.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
			osc.connect(g);
			g.connect(this.sfxGain);
			osc.start(now);
			osc.stop(now + 0.36);
		}
	}

	destroy() {
		if (this.stepTimer) clearInterval(this.stepTimer);
		if (this.ctx) this.ctx.close().catch(() => {});
	}
}
