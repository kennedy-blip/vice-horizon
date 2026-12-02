<script>
	import { createEventDispatcher } from 'svelte';

	export let inVehicle = false;
	export let vehicleCategory = 'car';
	export let touchInput = { throttle: false, reverse: false, steer: 0, handbrake: false, nitro: false };

	const dispatch = createEventDispatcher();

	function setKey(prop, val) {
		touchInput = { ...touchInput, [prop]: val };
		dispatch('inputChange', touchInput);
	}
</script>

<div class="vh-mobile-hud">
	<!-- Left Steering / Movement Cluster -->
	<div class="vh-touch-cluster">
		<button
			class="vh-touch-pad"
			on:pointerdown={() => setKey('steer', -1)}
			on:pointerup={() => setKey('steer', 0)}
			on:pointerleave={() => setKey('steer', 0)}
		>◀</button>
		<button
			class="vh-touch-pad"
			on:pointerdown={() => setKey('steer', 1)}
			on:pointerup={() => setKey('steer', 0)}
			on:pointerleave={() => setKey('steer', 0)}
		>▶</button>
	</div>

	<!-- Right Pedals / Flight / On-Foot Cluster -->
	<div class="vh-touch-cluster">
		<button
			class="vh-touch-pad accent-amber"
			on:pointerdown={() => setKey('nitro', true)}
			on:pointerup={() => setKey('nitro', false)}
			on:pointerleave={() => setKey('nitro', false)}
		>{inVehicle ? '🔥 NOS' : '🏃'}</button>

		<button
			class="vh-touch-pad accent-pink"
			on:pointerdown={() => setKey('handbrake', true)}
			on:pointerup={() => setKey('handbrake', false)}
			on:pointerleave={() => setKey('handbrake', false)}
		>{vehicleCategory === 'helicopter' ? '⬆ LIFT' : inVehicle ? 'DRIFT' : 'JUMP'}</button>

		<button
			class="vh-touch-pad accent-red"
			on:pointerdown={() => setKey('reverse', true)}
			on:pointerup={() => setKey('reverse', false)}
			on:pointerleave={() => setKey('reverse', false)}
		>{inVehicle ? 'REV' : '▼'}</button>

		<button
			class="vh-touch-pad accent-cyan"
			on:pointerdown={() => setKey('throttle', true)}
			on:pointerup={() => setKey('throttle', false)}
			on:pointerleave={() => setKey('throttle', false)}
		>{inVehicle ? 'GAS' : '▲'}</button>
	</div>
</div>

<style>
	.vh-mobile-hud {
		position: absolute;
		bottom: 136px;
		left: 12px;
		right: 12px;
		z-index: 36;
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
		pointer-events: none;
	}
	.vh-touch-cluster {
		display: flex;
		gap: 8px;
		pointer-events: auto;
	}
	.vh-touch-pad {
		width: 54px;
		height: 54px;
		border-radius: 50%;
		border: 1px solid rgba(255, 255, 255, 0.28);
		background: rgba(14, 10, 28, 0.72);
		color: #fff;
		font-size: 11px;
		font-weight: 900;
		cursor: pointer;
		touch-action: none;
	}
	.vh-touch-pad:active {
		transform: scale(0.92);
	}
	.accent-cyan { border-color: var(--vh-cyan); color: var(--vh-cyan); }
	.accent-pink { border-color: var(--vh-magenta); color: var(--vh-magenta); }
	.accent-amber { border-color: var(--vh-gold); color: var(--vh-gold); }
	.accent-red { border-color: var(--vh-danger); color: var(--vh-danger); }
</style>
