<script>
	import { createEventDispatcher } from 'svelte';
	import { RADIO_STATIONS } from '$lib/engines/viceRadioProceduralAudio.js';

	export let currentStationId = 'vice_synth';
	export let radioVolume = 0.42;
	export let sfxVolume = 0.55;

	const dispatch = createEventDispatcher();

	function pickStation(id) {
		currentStationId = id;
		dispatch('selectStation', id);
	}

	function updateMixer() {
		dispatch('volumeChange', { radioVolume, sfxVolume });
	}
</script>

<div class="vh-modal-backdrop" role="presentation" on:click|self={() => dispatch('close')}>
	<div class="vh-glass-strong vh-modal-card" style="max-width:440px; text-align:center;" role="dialog" aria-label="Vice-FM Radio Wheel">
		<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
			<div style="font-size:16px; font-weight:900; color:var(--vh-cyan);">📻 VICE-FM RADIO WHEEL</div>
			<button class="vh-btn" on:click={() => dispatch('close')}>✕</button>
		</div>

		<div style="display:grid; grid-template-columns:repeat(2,1fr); gap:10px; margin-bottom:16px;">
			{#each RADIO_STATIONS as st}
				<button
					class="vh-glass"
					style="padding:12px; cursor:pointer; text-align:left; border-color:{currentStationId === st.id ? st.color : 'var(--vh-border)'}; box-shadow:{currentStationId === st.id ? `0 0 18px ${st.color}55` : 'none'};"
					on:click={() => pickStation(st.id)}
				>
					<div style="font-size:18px;">{st.icon}</div>
					<div style="font-size:12px; font-weight:800; color:var(--vh-text); margin-top:4px;">{st.name}</div>
					<div style="font-size:10px; color:var(--vh-muted);">{st.genre}</div>
				</button>
			{/each}
		</div>

		<div class="vh-glass" style="padding:12px; text-align:left; display:flex; flex-direction:column; gap:10px;">
			<label for="vh-radio-vol" style="font-size:11px; font-weight:700; display:flex; justify-content:space-between;">
				<span>FM Radio Synth Volume</span>
				<span>{Math.round(radioVolume * 100)}%</span>
			</label>
			<input id="vh-radio-vol" type="range" min="0" max="1" step="0.05" bind:value={radioVolume} on:input={updateMixer} />

			<label for="vh-sfx-vol" style="font-size:11px; font-weight:700; display:flex; justify-content:space-between;">
				<span>V10 Engine & Siren 3D Audio</span>
				<span>{Math.round(sfxVolume * 100)}%</span>
			</label>
			<input id="vh-sfx-vol" type="range" min="0" max="1" step="0.05" bind:value={sfxVolume} on:input={updateMixer} />
		</div>
	</div>
</div>
