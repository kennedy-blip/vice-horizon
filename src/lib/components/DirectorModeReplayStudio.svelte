<script>
	import { createEventDispatcher } from 'svelte';
	import { TIME_PRESETS, WEATHER_PRESETS, encodeViceStuntSeed } from '$lib/engines/directorReplayWorldEditor.js';
	import { saveRecord } from '$lib/db/indexedDbViceVault.js';

	export let engine = null;
	export let role = 'runner';

	const dispatch = createEventDispatcher();
	let seedCode = '';
	let directorMsg = '';

	function setTimePreset(tod, label) {
		if (!engine) return;
		engine.timeOfDay = tod;
		directorMsg = `Time of Day → ${label}`;
	}

	function setWeatherPreset(rain, label) {
		if (!engine) return;
		engine.rainIntensity = rain;
		directorMsg = `Weather → ${label}`;
	}

	function toggleMod(key, label) {
		if (!engine) return;
		engine.worldMods[key] = !engine.worldMods[key];
		directorMsg = `${label}: ${engine.worldMods[key] ? 'ON' : 'OFF'}`;
	}

	function spawnMegaRamp() {
		if (!engine) return;
		engine.spawnRampInFront();
		directorMsg = 'Mega Stunt Ramp dropped ahead!';
	}

	async function exportStuntSeed() {
		if (!engine) return;
		seedCode = encodeViceStuntSeed(engine.stuntRamps, {
			timeOfDay: engine.timeOfDay,
			rainIntensity: engine.rainIntensity
		});
		await saveRecord('director_stunt_maps', {
			id: `map_${Date.now()}`,
			seed: seedCode,
			rampCount: engine.stuntRamps.length,
			createdAt: Date.now()
		});
		directorMsg = 'Stunt Map saved to IndexedDB & VICE-SEED generated!';
	}
</script>

<div class="vh-glass-strong vh-floating-drawer">
	<div style="display:flex; justify-content:space-between; align-items:center;">
		<div>
			<div style="font-size:15px; font-weight:900; color:var(--vh-gold);">🎬 DIRECTOR MODE</div>
			<div style="font-size:11px; color:var(--vh-muted);">Live Weather, Time, Cheats & Stunt Spawner</div>
		</div>
		<button class="vh-btn" on:click={() => dispatch('close')}>✕</button>
	</div>

	{#if directorMsg}
		<div style="padding:8px 10px; border-radius:10px; background:rgba(245,158,11,0.18); font-size:11px; font-weight:700; color:var(--vh-gold);">
			{directorMsg}
		</div>
	{/if}

	<div>
		<div style="font-size:11px; font-weight:800; margin-bottom:6px; color:var(--vh-muted);">TIME OF DAY</div>
		<div style="display:grid; grid-template-columns:1fr 1fr; gap:6px;">
			{#each TIME_PRESETS as tp}
				<button class="vh-btn" style="font-size:11px;" on:click={() => setTimePreset(tp.tod, tp.label)}>
					{tp.icon} {tp.label.split(' (')[0]}
				</button>
			{/each}
		</div>
	</div>

	<div>
		<div style="font-size:11px; font-weight:800; margin-bottom:6px; color:var(--vh-muted);">DYNAMIC WEATHER</div>
		<div style="display:grid; grid-template-columns:1fr 1fr; gap:6px;">
			{#each WEATHER_PRESETS as wp}
				<button class="vh-btn" style="font-size:11px;" on:click={() => setWeatherPreset(wp.rain, wp.label)}>
					{wp.icon} {wp.label}
				</button>
			{/each}
		</div>
	</div>

	<div>
		<div style="font-size:11px; font-weight:800; margin-bottom:6px; color:var(--vh-muted);">WORLD FUN MODIFIERS</div>
		<div style="display:grid; grid-template-columns:1fr 1fr; gap:6px;">
			<button class="vh-btn" on:click={() => toggleMod('lowGravity', 'Low Gravity 0.35g')}>🪐 Low Gravity</button>
			<button class="vh-btn" on:click={() => toggleMod('infiniteNitro', 'Infinite Nitrous')}>🔥 Infinite Nitro</button>
			<button class="vh-btn" on:click={() => toggleMod('trafficChaos', 'Traffic Chaos')}>🚨 Traffic Chaos</button>
			<button class="vh-btn" on:click={() => toggleMod('neverWanted', 'Never Wanted')} disabled={role === 'runner'}>
				🛡️ Never Wanted {role === 'runner' ? '(Admin)' : ''}
			</button>
		</div>
	</div>

	<div style="display:flex; gap:6px;">
		<button class="vh-btn vh-btn-primary" style="flex:1;" on:click={spawnMegaRamp}>📐 Drop Mega Ramp</button>
		<button class="vh-btn" style="flex:1;" on:click={exportStuntSeed}>🔗 Export Seed</button>
	</div>

	{#if seedCode}
		<div class="vh-glass" style="padding:8px; font-family:var(--vh-mono); font-size:10px; word-break:break-all; color:var(--vh-cyan);">
			{seedCode}
		</div>
	{/if}
</div>
