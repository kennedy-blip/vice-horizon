<script>
	import { createEventDispatcher } from 'svelte';
	import { VEHICLE_CATALOG } from '$lib/engines/gtaVehicleRagdollPhysics.js';
	import { saveRecord } from '$lib/db/indexedDbViceVault.js';

	export let engine = null;
	export let cash = 250000;
	export let role = 'runner';

	const dispatch = createEventDispatcher();

	const PAINTS = [
		{ name: 'Vice Hot Pink', rgb: [1.0, 0.16, 0.52], hex: '#FF2A85' },
		{ name: 'Miami Cyan', rgb: [0.0, 0.94, 1.0], hex: '#00F0FF' },
		{ name: 'Sunset Gold', rgb: [0.96, 0.62, 0.04], hex: '#F59E0B' },
		{ name: 'Matte Obsidian', rgb: [0.1, 0.1, 0.14], hex: '#181824' },
		{ name: 'Ultraviolet', rgb: [0.58, 0.2, 0.98], hex: '#9333EA' },
		{ name: 'Mirror Chrome', rgb: [0.92, 0.96, 1.0], hex: '#E2E8F0' }
	];

	const UNDERGLOWS = [
		{ name: 'Cyan Pulse', rgb: [0.0, 0.94, 1.0], hex: '#00F0FF' },
		{ name: 'Vice Magenta', rgb: [1.0, 0.16, 0.52], hex: '#FF2A85' },
		{ name: 'Toxic Lime', rgb: [0.22, 0.96, 0.42], hex: '#38F56B' },
		{ name: 'Amber Gold', rgb: [1.0, 0.65, 0.08], hex: '#FFA614' }
	];

	let statusMsg = '';

	function getTargetVehicle() {
		if (!engine) return null;
		return engine.getCurrentVehicle() || engine.vehicles[0] || null;
	}

	async function applyPaint(paint) {
		const v = getTargetVehicle();
		if (!v) return;
		v.color = [...paint.rgb];
		statusMsg = `Painted ${VEHICLE_CATALOG[v.type]?.name} → ${paint.name}`;
		await saveRecord('vice_customs_garage', {
			id: v.id,
			type: v.type,
			paint: paint.name,
			turboStage: v.turboStage,
			updatedAt: Date.now()
		});
	}

	function applyUnderglow(glow) {
		const v = getTargetVehicle();
		if (!v) return;
		v.underglow = [...glow.rgb];
		statusMsg = `Underglow Neon → ${glow.name}`;
	}

	function upgradeTurbo(stage) {
		const v = getTargetVehicle();
		if (!v) return;
		const cost = role === 'runner' ? stage * 2500 : 0;
		if (cash < cost) {
			statusMsg = 'Insufficient cash for Turbo Stage!';
			return;
		}
		v.turboStage = stage;
		if (cost > 0) dispatch('spendCash', cost);
		statusMsg = `Installed Stage-${stage} Twin-Turbo!`;
	}

	function resprayAndClearHeat() {
		if (!engine) return;
		const cost = role === 'runner' ? 500 : 0;
		if (cost > 0 && cash < cost) return;
		engine.wantedStars = 0;
		engine.policeUnits = [];
		if (cost > 0) dispatch('spendCash', cost);
		statusMsg = 'Pay-N-Spray Complete! Wanted Stars Cleared.';
	}
</script>

<div class="vh-glass-strong vh-floating-drawer">
	<div style="display:flex; justify-content:space-between; align-items:center;">
		<div>
			<div style="font-size:15px; font-weight:900; color:var(--vh-magenta);">🔧 VICE CUSTOMS GARAGE</div>
			<div style="font-size:11px; color:var(--vh-muted);">Live Paint, Neon Underglow & Pacejka Tuning</div>
		</div>
		<button class="vh-btn" on:click={() => dispatch('close')}>✕</button>
	</div>

	{#if statusMsg}
		<div style="padding:8px 10px; border-radius:10px; background:rgba(0,240,255,0.14); font-size:11px; font-weight:700; color:var(--vh-cyan);">
			{statusMsg}
		</div>
	{/if}

	<div>
		<div style="font-size:11px; font-weight:800; margin-bottom:6px; color:var(--vh-muted);">PAINT & CLEARCOAT FINISH</div>
		<div style="display:grid; grid-template-columns:repeat(3,1fr); gap:6px;">
			{#each PAINTS as p}
				<button class="vh-btn" style="display:flex; align-items:center; gap:6px; font-size:11px;" on:click={() => applyPaint(p)}>
					<span style="width:12px; height:12px; border-radius:50%; background:{p.hex}; display:inline-block;"></span>
					<span>{p.name.split(' ')[0]}</span>
				</button>
			{/each}
		</div>
	</div>

	<div>
		<div style="font-size:11px; font-weight:800; margin-bottom:6px; color:var(--vh-muted);">360° UNDERGLOW NEON KIT</div>
		<div style="display:grid; grid-template-columns:repeat(2,1fr); gap:6px;">
			{#each UNDERGLOWS as g}
				<button class="vh-btn" style="display:flex; align-items:center; gap:6px;" on:click={() => applyUnderglow(g)}>
					<span style="width:10px; height:10px; border-radius:50%; background:{g.hex}; box-shadow:0 0 8px {g.hex};"></span>
					<span>{g.name}</span>
				</button>
			{/each}
		</div>
	</div>

	<div>
		<div style="font-size:11px; font-weight:800; margin-bottom:6px; color:var(--vh-muted);">STAGE 1–4 TWIN-TURBO UPGRADE</div>
		<div style="display:grid; grid-template-columns:repeat(4,1fr); gap:6px;">
			{#each [1, 2, 3, 4] as st}
				<button class="vh-btn" on:click={() => upgradeTurbo(st)}>STG {st}</button>
			{/each}
		</div>
	</div>

	<button class="vh-btn vh-btn-primary" on:click={resprayAndClearHeat}>
		✨ Instant Repair & Pay-N-Spray ({role === 'runner' ? '$500' : 'FREE VIP'}) — Clear Wanted Stars
	</button>
</div>
