<script>
	import { createEventDispatcher, onMount } from 'svelte';
	import { getVaultTelemetryCounts, exportCompleteViceVaultJson } from '$lib/db/indexedDbViceVault.js';

	const dispatch = createEventDispatcher();

	let counts = {};
	let pyStatus = 'Checking Python 3.12 API...';
	let exportSuccess = false;

	const STACK_METRICS = [
		{ lang: 'Svelte 4 (Pure JS)', share: '46%', status: 'ACTIVE · 60 FPS' },
		{ lang: 'Pure ES2024 JavaScript', share: '28%', status: '0.0% TypeScript' },
		{ lang: 'Python 3.12 (Vercel)', share: '13%', status: 'A* + Pacejka Mirror' },
		{ lang: 'Native Android Kotlin', share: '7%', status: '200 Hz IMU + Haptics' },
		{ lang: 'GLSL ES 3.00 Shaders', share: '3%', status: 'Fresnel + Gerstner' },
		{ lang: 'Vice-Glass CSS', share: '3%', status: '4 Themes + Eco-Glass' }
	];

	onMount(async () => {
		counts = await getVaultTelemetryCounts();
		try {
			const res = await fetch('/api/vice_world_api?action=health');
			if (res.ok) {
				const data = await res.json();
				pyStatus = `ONLINE (${data.road_nodes || 81} A* Nodes)`;
			} else {
				pyStatus = 'LOCAL ES2024 MIRROR ACTIVE (Offline-First)';
			}
		} catch {
			pyStatus = 'LOCAL ES2024 MIRROR ACTIVE (Offline-First)';
		}
	});

	async function exportProfileJson() {
		const jsonStr = await exportCompleteViceVaultJson();
		const blob = new Blob([jsonStr], { type: 'application/json' });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = 'vice-horizon-complete-vault.json';
		document.body.appendChild(a);
		a.click();
		a.remove();
		URL.revokeObjectURL(url);
		exportSuccess = true;
	}
</script>

<div class="vh-modal-backdrop" role="presentation" on:click|self={() => dispatch('close')}>
	<div class="vh-glass-strong vh-modal-card" role="dialog" aria-label="Polyglot Runtime Inspector">
		<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
			<div>
				<div style="font-size:16px; font-weight:900; color:var(--vh-magenta);">⚡ POLYGLOT INSPECTOR (ADMIN)</div>
				<div style="font-size:11px; color:var(--vh-muted);">Champion Stack A · 0.0% TypeScript · IndexedDB 5-Store Vault</div>
			</div>
			<button class="vh-btn" on:click={() => dispatch('close')}>✕</button>
		</div>

		<div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:14px;">
			{#each STACK_METRICS as m}
				<div class="vh-glass" style="padding:10px; border-radius:10px;">
					<div style="font-size:12px; font-weight:800;">{m.lang} <span style="color:var(--vh-cyan);">({m.share})</span></div>
					<div style="font-size:10px; color:var(--vh-muted);">{m.status}</div>
				</div>
			{/each}
		</div>

		<div class="vh-glass" style="padding:10px; border-radius:10px; margin-bottom:14px; font-size:11px;">
			<div><strong>Python 3.12 API:</strong> <span style="color:var(--vh-green);">{pyStatus}</span></div>
			<div style="margin-top:6px; display:flex; flex-wrap:wrap; gap:8px; color:var(--vh-muted);">
				{#each Object.entries(counts) as [store, count]}
					<span>{store}: <strong style="color:var(--vh-text);">{count}</strong></span>
				{/each}
			</div>
		</div>

		<button class="vh-btn vh-btn-primary" style="width:100%;" on:click={exportProfileJson}>
			{exportSuccess ? '✅ Exported Complete Vice Vault (JSON)' : '💾 Export Complete Vice Profile, Garage & Replays (JSON)'}
		</button>
	</div>
</div>
