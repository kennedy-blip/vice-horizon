<script>
	import { createEventDispatcher } from 'svelte';
	import { HEIST_CONTRACTS, computeAStarGpsRoute } from '$lib/engines/wantedAiMissionDirector.js';
	import { VEHICLE_CATALOG } from '$lib/engines/gtaVehicleRagdollPhysics.js';
	import { queueOfflineSync } from '$lib/db/indexedDbViceVault.js';

	export let engine = null;
	export let activeMissionId = null;

	const dispatch = createEventDispatcher();
	let phoneToast = '';

	function launchContract(contract) {
		if (!engine) return;
		engine.activeMission = contract;
		engine.gpsRoute = computeAStarGpsRoute(engine.player.x, engine.player.z, contract.targetX, contract.targetZ);
		if (!engine.worldMods.neverWanted) {
			engine.wantedStars = Math.max(engine.wantedStars, contract.wantedGain);
		}
		activeMissionId = contract.id;
		phoneToast = `GPS Route Locked → ${contract.title} (+$${contract.reward.toLocaleString()})`;
		dispatch('startMission', contract);
		queueOfflineSync('MISSION_STARTED', { id: contract.id, reward: contract.reward });
	}

	function completeActiveContract() {
		if (!engine || !engine.activeMission) return;
		const reward = engine.activeMission.reward;
		dispatch('completeMission', { id: engine.activeMission.id, reward });
		phoneToast = `CONTRACT COMPLETE! +$${reward.toLocaleString()} wired to account.`;
		engine.activeMission = null;
		activeMissionId = null;
	}

	function deliverVehicle(typeId) {
		if (!engine) return;
		const v = engine.spawnVehicleInFront(typeId);
		phoneToast = `Delivered ${VEHICLE_CATALOG[typeId]?.name} right in front of you!`;
		dispatch('vehicleDelivered', v);
	}
</script>

<div class="vh-glass-strong vh-floating-drawer">
	<div style="display:flex; justify-content:space-between; align-items:center;">
		<div>
			<div style="font-size:15px; font-weight:900; color:var(--vh-cyan);">📱 VICEPHONE OS</div>
			<div style="font-size:11px; color:var(--vh-muted);">Heist Contracts & 1-Tap Vehicle Delivery</div>
		</div>
		<button class="vh-btn" on:click={() => dispatch('close')}>✕</button>
	</div>

	{#if phoneToast}
		<div style="padding:8px 10px; border-radius:10px; background:rgba(255,42,133,0.18); font-size:11px; font-weight:700; color:#fff;">
			{phoneToast}
		</div>
	{/if}

	<div>
		<div style="font-size:11px; font-weight:800; margin-bottom:6px; color:var(--vh-muted);">1-TAP INSTANT VEHICLE DELIVERY</div>
		<div style="display:grid; grid-template-columns:repeat(3,1fr); gap:6px;">
			{#each Object.values(VEHICLE_CATALOG) as veh}
				<button class="vh-btn" style="font-size:11px; padding:7px 6px;" on:click={() => deliverVehicle(veh.id)}>
					{veh.emoji} {veh.name.split(' ')[0]}
				</button>
			{/each}
		</div>
	</div>

	<div>
		<div style="font-size:11px; font-weight:800; margin-bottom:6px; color:var(--vh-muted);">OPEN-WORLD HEIST CONTRACTS</div>
		<div style="display:flex; flex-direction:column; gap:8px;">
			{#each HEIST_CONTRACTS as c}
				<div class="vh-glass" style="padding:10px; border-radius:12px;">
					<div style="display:flex; justify-content:space-between; align-items:center; font-size:12px; font-weight:800;">
						<span>{c.icon} {c.title}</span>
						<span style="color:var(--vh-green);">${c.reward.toLocaleString()}</span>
					</div>
					<div style="font-size:11px; color:var(--vh-muted); margin:4px 0 8px;">{c.description}</div>
					{#if activeMissionId === c.id}
						<button class="vh-btn vh-btn-primary" style="width:100%;" on:click={completeActiveContract}>
							✅ Claim Heist Payout (+${c.reward.toLocaleString()})
						</button>
					{:else}
						<button class="vh-btn" style="width:100%;" on:click={() => launchContract(c)}>
							📍 Launch Contract ({c.wantedGain}★ Heat)
						</button>
					{/if}
				</div>
			{/each}
		</div>
	</div>
</div>
