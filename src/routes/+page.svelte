<script>
	import { onMount, onDestroy } from 'svelte';
	import ViceCityWorldCanvas from '$lib/components/ViceCityWorldCanvas.svelte';
	import VehiclePhysicsGarageHud from '$lib/components/VehiclePhysicsGarageHud.svelte';
	import HeistMissionPhoneHud from '$lib/components/HeistMissionPhoneHud.svelte';
	import ViceRadioAudioWheel from '$lib/components/ViceRadioAudioWheel.svelte';
	import DirectorModeReplayStudio from '$lib/components/DirectorModeReplayStudio.svelte';
	import MobileViceTouchHud from '$lib/components/MobileViceTouchHud.svelte';
	import ApkDownloadModal from '$lib/components/ApkDownloadModal.svelte';
	import PolyglotInspectorModal from '$lib/components/PolyglotInspectorModal.svelte';

	import { ViceAudioEngine, RADIO_STATIONS } from '$lib/engines/viceRadioProceduralAudio.js';
	import { VEHICLE_CATALOG } from '$lib/engines/gtaVehicleRagdollPhysics.js';
	import { loadPlayerProfile, savePlayerProfile } from '$lib/db/indexedDbViceVault.js';

	const THEMES = [
		{ id: 'vice-sunset', label: '🌅 Sunset' },
		{ id: 'miami-day', label: '☀️ Day' },
		{ id: 'midnight-oled', label: '🌃 OLED' },
		{ id: 'eco-glass', label: '⚡ Eco 60' }
	];

	const ROLES = [
		{ id: 'runner', label: 'Street Runner' },
		{ id: 'kingpin', label: 'Vice Kingpin' },
		{ id: 'architect', label: 'World Architect' }
	];

	let theme = 'vice-sunset';
	let role = 'runner';
	let mobilePreview = false;
	let activePanel = null; // null | 'garage' | 'phone' | 'radio' | 'director' | 'apk' | 'inspector'

	let engine = null;
	let audio = null;
	let profile = { cash: 250000, respectXp: 1200, completedMissions: [] };
	let currentStationId = 'vice_synth';
	let radioVolume = 0.42;
	let sfxVolume = 0.55;
	let activeMissionId = null;

	let touchInput = { throttle: false, reverse: false, steer: 0, handbrake: false, nitro: false };
	let liveHud = { inVehicle: false, vehicle: null, speedMph: 0, wantedStars: 0 };

	let sensorStatus = {
		gyro: 'SIMULATOR ACTIVE',
		gamepad: 'STANDBY',
		haptics: 'ACTIVE'
	};

	$: currentStation = RADIO_STATIONS.find((s) => s.id === currentStationId) || RADIO_STATIONS[0];
	$: vehicleCategory = liveHud.vehicle ? (VEHICLE_CATALOG[liveHud.vehicle.type]?.category || 'car') : 'car';

	function togglePanel(panel) {
		activePanel = activePanel === panel ? null : panel;
		if (audio) audio.resume();
	}

	function cycleTheme() {
		const idx = THEMES.findIndex((t) => t.id === theme);
		theme = THEMES[(idx + 1) % THEMES.length].id;
	}

	function cycleRole() {
		const idx = ROLES.findIndex((r) => r.id === role);
		role = ROLES[(idx + 1) % ROLES.length].id;
	}

	function handleSelectStation(e) {
		currentStationId = e.detail;
		if (audio) {
			audio.resume();
			audio.setStation(currentStationId);
		}
	}

	function handleVolumeChange(e) {
		radioVolume = e.detail.radioVolume;
		sfxVolume = e.detail.sfxVolume;
		if (audio) audio.setVolumes(radioVolume, sfxVolume);
	}

	function handleTelemetry(e) {
		liveHud = e.detail;
		if (audio && engine) {
			audio.updateVehicleTelemetry(
				liveHud.inVehicle,
				liveHud.speedMph,
				engine.sirenOn || liveHud.wantedStars > 0,
				engine.timeSec
			);
		}
	}

	async function handleSpendCash(e) {
		profile = { ...profile, cash: Math.max(0, profile.cash - e.detail) };
		await savePlayerProfile(profile);
	}

	async function handleCompleteMission(e) {
		const { id, reward } = e.detail;
		const completed = profile.completedMissions.includes(id)
			? profile.completedMissions
			: [...profile.completedMissions, id];
		profile = {
			...profile,
			cash: profile.cash + reward,
			respectXp: profile.respectXp + 500,
			completedMissions: completed
		};
		await savePlayerProfile(profile);
	}

	onMount(async () => {
		profile = await loadPlayerProfile();
		audio = new ViceAudioEngine();

		if (typeof window !== 'undefined') {
			window.addEventListener('gamepadconnected', () => {
				sensorStatus = { ...sensorStatus, gamepad: 'ACTIVE' };
			});
			if ('DeviceOrientationEvent' in window) {
				sensorStatus = { ...sensorStatus, gyro: 'ACTIVE' };
			}
			if (navigator.storage?.persist) {
				navigator.storage.persist().catch(() => {});
			}
		}
	});

	onDestroy(() => {
		if (audio) audio.destroy();
	});
</script>

<div class="vh-app-shell" data-theme={theme}>
	<div class="vh-viewport-frame" class:mobile-preview={mobilePreview}>
		<!-- Full-Bleed 60 FPS 3D Open World -->
		<ViceCityWorldCanvas
			bind:engine
			cash={profile.cash}
			radioStationName={currentStation.name}
			{touchInput}
			ecoMode={theme === 'eco-glass'}
			showMobileHud={mobilePreview}
			on:telemetry={handleTelemetry}
			on:openRadio={() => togglePanel('radio')}
			on:openPhone={() => togglePanel('phone')}
			on:horn={() => audio?.playHorn()}
			on:vehicleToggle={() => {
				audio?.resume();
				if (navigator.vibrate) navigator.vibrate(35);
			}}
		/>

		<!-- Slim Non-Intrusive Top Control Bar -->
		<header class="vh-top-bar">
			<div class="vh-top-cluster">
				<span class="vh-glass vh-pill vh-brand-badge">🌴 VICE-HORIZON</span>
				<button class="vh-glass vh-pill" on:click={() => (mobilePreview = !mobilePreview)}>
					{mobilePreview ? '📱 Mobile APK' : '🖥️ Desktop GTA'}
				</button>
				<button class="vh-glass vh-pill" on:click={cycleTheme}>
					{THEMES.find((t) => t.id === theme)?.label}
				</button>
				<button class="vh-glass vh-pill" on:click={cycleRole}>
					👑 {ROLES.find((r) => r.id === role)?.label}
				</button>
			</div>

			<div class="vh-top-cluster">
				<span class="vh-glass vh-pill" style="cursor:default; font-size:10px; color:var(--vh-cyan);">
					IMU: {sensorStatus.gyro}
				</span>
				<button class="vh-glass vh-pill active" on:click={() => togglePanel('apk')}>
					📲 .APK
				</button>
			</div>
		</header>

		<!-- Auto-Switching Mobile Touch HUD -->
		{#if mobilePreview}
			<MobileViceTouchHud
				inVehicle={liveHud.inVehicle}
				{vehicleCategory}
				bind:touchInput
			/>
		{/if}

		<!-- Floating Module Overlays -->
		{#if activePanel === 'garage'}
			<VehiclePhysicsGarageHud
				{engine}
				cash={profile.cash}
				{role}
				on:spendCash={handleSpendCash}
				on:close={() => (activePanel = null)}
			/>
		{:else if activePanel === 'phone'}
			<HeistMissionPhoneHud
				{engine}
				bind:activeMissionId
				on:completeMission={handleCompleteMission}
				on:close={() => (activePanel = null)}
			/>
		{:else if activePanel === 'radio'}
			<ViceRadioAudioWheel
				{currentStationId}
				{radioVolume}
				{sfxVolume}
				on:selectStation={handleSelectStation}
				on:volumeChange={handleVolumeChange}
				on:close={() => (activePanel = null)}
			/>
		{:else if activePanel === 'director'}
			<DirectorModeReplayStudio
				{engine}
				{role}
				on:close={() => (activePanel = null)}
			/>
		{:else if activePanel === 'apk'}
			<ApkDownloadModal on:close={() => (activePanel = null)} />
		{:else if activePanel === 'inspector'}
			<PolyglotInspectorModal on:close={() => (activePanel = null)} />
		{/if}

		<!-- Sleek Bottom Module Dock -->
		<nav class="vh-glass-strong vh-bottom-dock" aria-label="Open-World Modules">
			<button class="vh-dock-btn" class:active={activePanel === null} on:click={() => (activePanel = null)}>
				<span>🌴</span><span class="vh-dock-label">Open World</span>
			</button>
			<button class="vh-dock-btn" class:active={activePanel === 'garage'} on:click={() => togglePanel('garage')}>
				<span>🔧</span><span class="vh-dock-label">Vice Customs</span>
			</button>
			<button class="vh-dock-btn" class:active={activePanel === 'phone'} on:click={() => togglePanel('phone')}>
				<span>📱</span><span class="vh-dock-label">VicePhone</span>
			</button>
			<button class="vh-dock-btn" class:active={activePanel === 'radio'} on:click={() => togglePanel('radio')}>
				<span>📻</span><span class="vh-dock-label">Vice-FM</span>
			</button>
			<button class="vh-dock-btn" class:active={activePanel === 'director'} on:click={() => togglePanel('director')}>
				<span>🎬</span><span class="vh-dock-label">Director</span>
			</button>
			{#if role === 'architect'}
				<button class="vh-dock-btn" class:active={activePanel === 'inspector'} on:click={() => togglePanel('inspector')}>
					<span>⚡</span><span class="vh-dock-label">Inspector</span>
				</button>
			{/if}
		</nav>
	</div>
</div>
