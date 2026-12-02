<script>
	import { onMount, onDestroy, createEventDispatcher } from 'svelte';
	import { spring } from 'svelte/motion';
	import { OpenWorldViceEngine } from '$lib/engines/openWorldViceEngine.js';
	import { VEHICLE_CATALOG } from '$lib/engines/gtaVehicleRagdollPhysics.js';
	import { computeAStarGpsRoute } from '$lib/engines/wantedAiMissionDirector.js';

	export let engine = null;
	export let cash = 250000;
	export let radioStationName = 'VICE SYNTH 86.5 FM';
	export let touchInput = { throttle: false, reverse: false, steer: 0, handbrake: false, nitro: false };
	export let ecoMode = false;
	export let showMobileHud = false;

	const dispatch = createEventDispatcher();

	let canvasEl;
	let radarCanvas;
	let rafId = null;
	let lastTime = 0;
	let pointerLocked = false;

	const keys = {};
	const speedSpring = spring(0, { stiffness: 0.16, damping: 0.72 });

	let hud = {
		x: -6,
		y: 0,
		z: 14,
		yaw: Math.PI,
		district: 'Ocean Neon Boulevard',
		inVehicle: false,
		vehicle: null,
		nearestVehicle: null,
		speedMph: 0,
		gear: 1,
		slipAngleDeg: 0,
		nitro: 100,
		driftScore: 0,
		wantedStars: 0,
		slowMo: false
	};

	$: if (engine) {
		engine.ecoMode = ecoMode;
	}

	function handleKeyDown(e) {
		if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
		const code = e.code;
		keys[code] = true;

		if (code === 'KeyF' || code === 'Enter') {
			triggerEnterExit();
		} else if (code === 'KeyV' && engine) {
			engine.cameraMode = (engine.cameraMode + 1) % 5;
		} else if (code === 'KeyR') {
			dispatch('openRadio');
		} else if (code === 'KeyP') {
			dispatch('openPhone');
		} else if (code === 'KeyH') {
			if (engine) engine.sirenOn = !engine.sirenOn;
			dispatch('horn');
		}
	}

	function handleKeyUp(e) {
		keys[e.code] = false;
	}

	function handleMouseMove(e) {
		if (e.buttons === 1 && engine) {
			engine.cameraOrbitYaw -= e.movementX * 0.005;
		}
	}

	export function triggerEnterExit() {
		if (!engine) return;
		const res = engine.toggleEnterExitVehicle();
		dispatch('vehicleToggle', res);
	}

	function handleRadarClick(e) {
		if (!radarCanvas || !engine) return;
		const rect = radarCanvas.getBoundingClientRect();
		const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
		const nz = ((e.clientY - rect.top) / rect.height) * 2 - 1;
		const goalX = engine.player.x + nx * 160;
		const goalZ = engine.player.z + nz * 160;
		engine.gpsRoute = computeAStarGpsRoute(engine.player.x, engine.player.z, goalX, goalZ);
	}

	function drawRadar(ctx) {
		if (!ctx || !engine) return;
		const w = radarCanvas.width;
		const h = radarCanvas.height;
		const cx = w / 2;
		const cy = h / 2;
		const scale = 0.42;

		ctx.clearRect(0, 0, w, h);
		ctx.fillStyle = '#0d091d';
		ctx.fillRect(0, 0, w, h);

		ctx.save();
		ctx.translate(cx, cy);
		ctx.rotate(-engine.player.yaw);

		// Ocean Bay on right side
		ctx.fillStyle = 'rgba(0, 180, 220, 0.25)';
		ctx.fillRect((140 - engine.player.x) * scale, -200, 180, 400);

		// Boulevard Grid Lines
		ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
		ctx.lineWidth = 2;
		for (let g = -240; g <= 240; g += 80) {
			const gx = (g - engine.player.x) * scale;
			const gz = (g - engine.player.z) * scale;
			ctx.beginPath();
			ctx.moveTo(gx, -200);
			ctx.lineTo(gx, 200);
			ctx.stroke();
			ctx.beginPath();
			ctx.moveTo(-200, gz);
			ctx.lineTo(200, gz);
			ctx.stroke();
		}

		// Purple A* GPS Route Line
		if (engine.gpsRoute && engine.gpsRoute.length > 1) {
			ctx.strokeStyle = '#c026d3';
			ctx.lineWidth = 3.5;
			ctx.beginPath();
			engine.gpsRoute.forEach((pt, idx) => {
				const rx = (pt.x - engine.player.x) * scale;
				const rz = (pt.z - engine.player.z) * scale;
				if (idx === 0) ctx.moveTo(rx, rz);
				else ctx.lineTo(rx, rz);
			});
			ctx.stroke();
		}

		// Enterable Vehicles (Cyan Blips)
		ctx.fillStyle = '#00f0ff';
		for (const v of engine.vehicles) {
			const vx = (v.x - engine.player.x) * scale;
			const vz = (v.z - engine.player.z) * scale;
			ctx.fillRect(vx - 2.5, vz - 2.5, 5, 5);
		}

		// Police Units (Flashing Red/Blue Blips)
		for (const pd of engine.policeUnits) {
			const px = (pd.x - engine.player.x) * scale;
			const pz = (pd.z - engine.player.z) * scale;
			ctx.fillStyle = Math.sin(pd.sirenPhase) > 0 ? '#ef4444' : '#38bdf8';
			ctx.beginPath();
			ctx.arc(px, pz, 4, 0, Math.PI * 2);
			ctx.fill();
		}

		ctx.restore();

		// Player Center Arrow
		ctx.fillStyle = '#ff2a85';
		ctx.beginPath();
		ctx.moveTo(cx, cy - 7);
		ctx.lineTo(cx - 5, cy + 5);
		ctx.lineTo(cx + 5, cy + 5);
		ctx.closePath();
		ctx.fill();
	}

	onMount(() => {
		engine = new OpenWorldViceEngine(canvasEl);
		dispatch('engineReady', engine);

		const radarCtx = radarCanvas?.getContext('2d');
		lastTime = performance.now();

		const loop = (now) => {
			const dt = (now - lastTime) / 1000;
			lastTime = now;

			// Poll Gamepad if connected
			let gpSteer = 0;
			let gpThrottle = false;
			let gpBrake = false;
			if (navigator.getGamepads) {
				const gp = navigator.getGamepads()[0];
				if (gp) {
					gpSteer = Math.abs(gp.axes[0]) > 0.12 ? gp.axes[0] : 0;
					gpThrottle = gp.buttons[7]?.pressed || false;
					gpBrake = gp.buttons[6]?.pressed || false;
				}
			}

			const steerKey = (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) - (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0);
			const input = {
				throttle: Boolean(keys['KeyW'] || keys['ArrowUp'] || touchInput.throttle || gpThrottle),
				reverse: Boolean(keys['KeyS'] || keys['ArrowDown'] || touchInput.reverse || gpBrake),
				brake: Boolean(keys['KeyS'] || keys['ArrowDown'] || touchInput.reverse),
				steer: Math.max(-1, Math.min(1, steerKey + (touchInput.steer || 0) + gpSteer)),
				handbrake: Boolean(keys['Space'] || touchInput.handbrake),
				nitro: Boolean(keys['ShiftLeft'] || keys['ShiftRight'] || touchInput.nitro)
			};

			hud = engine.step(input, dt);
			speedSpring.set(hud.speedMph);
			engine.render();
			drawRadar(radarCtx);
			dispatch('telemetry', hud);

			rafId = requestAnimationFrame(loop);
		};

		rafId = requestAnimationFrame(loop);
		window.addEventListener('keydown', handleKeyDown);
		window.addEventListener('keyup', handleKeyUp);

		return () => {
			cancelAnimationFrame(rafId);
			window.removeEventListener('keydown', handleKeyDown);
			window.removeEventListener('keyup', handleKeyUp);
		};
	});

	$: nearSpec = hud.nearestVehicle ? VEHICLE_CATALOG[hud.nearestVehicle.type] : null;
	$: activeSpec = hud.vehicle ? VEHICLE_CATALOG[hud.vehicle.type] : null;
</script>

<div class="vh-world-stage" on:mousemove={handleMouseMove} role="application" aria-label="Vice-Horizon 3D Open World">
	<canvas bind:this={canvasEl} class="vh-webgl-canvas"></canvas>

	<!-- Top-Right Iconic GTA HUD: Cash, 1-to-5 Wanted Stars & Radio Pill -->
	<div class="vh-gta-topright">
		<div class="vh-cash-display">${cash.toLocaleString()}</div>
		<div class="vh-wanted-stars" aria-label="Wanted Level">
			{#each [1, 2, 3, 4, 5] as star}
				<span class={star <= hud.wantedStars ? 'vh-star-active' : 'vh-star-inactive'}>★</span>
			{/each}
		</div>
		<button class="vh-glass vh-radio-pill" on:click={() => dispatch('openRadio')}>
			<span>📻</span>
			<span>{radioStationName}</span>
		</button>
		<div class="vh-district-tag">{hud.district}</div>
	</div>

	<!-- Bottom-Left Circular 3D GPS Radar Minimap (Click to Set Purple A* Route) -->
	<div class="vh-radar-container" on:click={handleRadarClick} role="button" tabindex="0" on:keydown={() => {}} title="Click anywhere on radar to set Purple A* GPS Route">
		<canvas bind:this={radarCanvas} width="160" height="160" class="vh-radar-canvas"></canvas>
		<div class="vh-radar-bars">
			<div class="vh-stat-bar" title="Health"><div class="vh-stat-fill" style="width: 100%; background: var(--vh-green);"></div></div>
			<div class="vh-stat-bar" title="Armor"><div class="vh-stat-fill" style="width: 85%; background: var(--vh-blue);"></div></div>
			<div class="vh-stat-bar" title="Nitrous / Stamina"><div class="vh-stat-fill" style="width: {hud.nitro}%; background: var(--vh-gold);"></div></div>
		</div>
	</div>

	<!-- Cinematic Slow-Mo Stunt Jump Banner -->
	{#if hud.stuntBanner}
		<div class="vh-glass-strong vh-stunt-banner">
			<div style="font-size:11px; font-weight:800; color:var(--vh-gold); letter-spacing:0.14em;">🔥 MEGA STUNT JUMP (0.35x SLOW-MO)</div>
			<div style="font-size:24px; font-weight:900; color:#fff;">{hud.stuntBanner.distanceM}m · {hud.stuntBanner.speedMph} MPH</div>
			<div style="font-size:12px; font-weight:800; color:var(--vh-green);">+${hud.stuntBanner.bonus.toLocaleString()} STUNT BONUS</div>
		</div>
	{/if}

	<!-- Bottom-Center One-Tap Enter / Exit Vehicle Prompt -->
	{#if !hud.inVehicle && nearSpec}
		<button class="vh-context-prompt" on:click={triggerEnterExit}>
			Press F or Tap {nearSpec.emoji} to Enter {nearSpec.name}
		</button>
	{:else if hud.inVehicle && activeSpec}
		<button class="vh-context-prompt" on:click={triggerEnterExit}>
			Press F or Tap 🚪 to Exit {activeSpec.name}
		</button>
	{/if}

	<!-- Bottom-Right Speedometer & Drift Telemetry (Desktop Mode) -->
	{#if !showMobileHud}
		<div class="vh-glass vh-speedo-hud">
			<div class="vh-speed-value">{Math.round($speedSpring)} <span style="font-size:13px;">MPH</span></div>
			<div class="vh-speed-meta">
				{hud.inVehicle ? `GEAR ${hud.gear} · DRIFT ${hud.slipAngleDeg}°` : 'ON FOOT · WASD + F'}
			</div>
			{#if hud.driftScore > 0}
				<div style="font-size:11px; color: var(--vh-gold); font-weight:800; margin-top:2px;">
					DRIFT PTS: {hud.driftScore.toLocaleString()}
				</div>
			{/if}
		</div>
	{/if}
</div>

<style>
	.vh-world-stage {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		overflow: hidden;
	}
	.vh-webgl-canvas {
		width: 100%;
		height: 100%;
		display: block;
		cursor: grab;
	}
	.vh-webgl-canvas:active {
		cursor: grabbing;
	}
	.vh-district-tag {
		font-size: 11px;
		font-weight: 700;
		color: var(--vh-muted);
		text-shadow: 0 1px 6px rgba(0, 0, 0, 0.9);
		letter-spacing: 0.04em;
	}
	.vh-stunt-banner {
		position: absolute;
		top: 90px;
		left: 50%;
		transform: translateX(-50%);
		z-index: 38;
		padding: 12px 24px;
		text-align: center;
		border-color: var(--vh-gold);
		box-shadow: 0 0 32px rgba(245, 158, 11, 0.45);
		pointer-events: none;
	}
</style>
