/**
 * directorReplayWorldEditor.js — Rockstar-Style Director Mode,
 * Weather/Time Presets, Stunt Ramp Spawner, 60 Hz Action Cam Replay & VICE-SEED Codec
 */

export const TIME_PRESETS = [
	{ id: 'sunset', label: 'Golden Vice Sunset (18:45)', tod: 0.78, icon: '🌅' },
	{ id: 'midnight', label: 'Neon Midnight (00:00)', tod: 0.04, icon: '🌃' },
	{ id: 'noon', label: 'Tropical High Noon (12:00)', tod: 0.5, icon: '☀️' },
	{ id: 'dawn', label: 'Miami Dawn (06:15)', tod: 0.25, icon: '🌴' }
];

export const WEATHER_PRESETS = [
	{ id: 'clear', label: 'Clear Tropical Sun', rain: 0.0, icon: '☀️' },
	{ id: 'rain', label: 'Neon Rainstorm', rain: 0.92, icon: '🌧️' },
	{ id: 'fog', label: 'Coastal Pink Fog', rain: 0.38, icon: '🌫️' },
	{ id: 'storm', label: 'Thunderstorm', rain: 1.0, icon: '⛈️' }
];

export class DirectorReplayController {
	constructor() {
		this.frames = [];
		this.maxFrames = 600; // 10 seconds at 60 Hz
		this.isRecording = true;
		this.isReplaying = false;
		this.replayIndex = 0;
	}

	recordFrame(snapshot) {
		if (!this.isRecording || this.isReplaying) return;
		this.frames.push({
			t: Date.now(),
			x: snapshot.x,
			y: snapshot.y,
			z: snapshot.z,
			yaw: snapshot.yaw,
			speedMph: snapshot.speedMph,
			inVehicle: snapshot.inVehicle
		});
		if (this.frames.length > this.maxFrames) {
			this.frames.shift();
		}
	}

	getReplayFrame(index) {
		if (this.frames.length === 0) return null;
		const clamped = Math.max(0, Math.min(this.frames.length - 1, index));
		return this.frames[clamped];
	}
}

export function encodeViceStuntSeed(props, worldSettings) {
	const payload = {
		v: 1,
		tod: Number((worldSettings.timeOfDay ?? 0.78).toFixed(2)),
		rain: Number((worldSettings.rainIntensity ?? 0.25).toFixed(2)),
		props: (props || []).slice(0, 24).map((p) => [
			p.kind,
			Math.round(p.x),
			Math.round(p.z),
			Math.round((p.yaw || 0) * 100)
		])
	};
	const encoded = typeof btoa !== 'undefined' ? btoa(JSON.stringify(payload)) : JSON.stringify(payload);
	return `VICE-SEED://${encoded}`;
}

export function decodeViceStuntSeed(seedStr) {
	try {
		const raw = seedStr.replace(/^VICE-SEED:\/\//, '');
		const json = typeof atob !== 'undefined' ? atob(raw) : raw;
		return JSON.parse(json);
	} catch {
		return null;
	}
}
