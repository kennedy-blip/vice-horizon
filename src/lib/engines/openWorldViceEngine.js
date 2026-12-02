/**
 * openWorldViceEngine.js — 60 FPS WebGL2 3D Vice-Horizon Coastal Metropolis Engine
 * Renders Ocean Neon Boulevard, Downtown Skyscrapers, Starlight Marina Ocean, Vice Airport,
 * 35+ AI Traffic Vehicles, Pedestrians, Destructible Hydrants, Stunt Ramps & Seamless Enter/Exit.
 */

import viceFragmentShader from '../../shaders/viceCityPbrWorld.glsl';
import { VEHICLE_CATALOG, stepVehiclePhysics, sampleGerstnerWaveHeight } from './gtaVehicleRagdollPhysics.js';
import { classifyDistrict, updatePolicePursuitUnits } from './wantedAiMissionDirector.js';

const VERTEX_SHADER_SRC = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;

uniform mat4 uViewProj;
uniform mat4 uModel;
uniform vec3 uColor;
uniform float uMaterialId;
uniform float uTime;

out vec3 vWorldPos;
out vec3 vNormal;
out vec3 vColor;
out vec2 vUv;
out float vMaterialId;

void main() {
    vec4 world = uModel * vec4(aPos, 1.0);
    if (uMaterialId > 1.5 && uMaterialId < 2.5) {
        world.y += 0.42 * sin(0.08 * world.x + 0.05 * world.z - 1.35 * uTime)
                 + 0.24 * sin(-0.05 * world.x + 0.11 * world.z - 1.85 * uTime);
    }
    vWorldPos = world.xyz;
    vNormal = mat3(uModel) * aNormal;
    vColor = uColor;
    vUv = aPos.xz * 0.5 + 0.5;
    vMaterialId = uMaterialId;
    gl_Position = uViewProj * world;
}
`;

function mat4Identity() {
	return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
}

function mat4Perspective(fovRad, aspect, near, far) {
	const f = 1.0 / Math.tan(fovRad / 2);
	const nf = 1 / (near - far);
	return new Float32Array([
		f / aspect, 0, 0, 0,
		0, f, 0, 0,
		0, 0, (far + near) * nf, -1,
		0, 0, 2 * far * near * nf, 0
	]);
}

function mat4LookAt(eye, center, up) {
	let zx = eye[0] - center[0];
	let zy = eye[1] - center[1];
	let zz = eye[2] - center[2];
	let len = Math.hypot(zx, zy, zz) || 1;
	zx /= len; zy /= len; zz /= len;

	let xx = up[1] * zz - up[2] * zy;
	let xy = up[2] * zx - up[0] * zz;
	let xz = up[0] * zy - up[1] * zx;
	len = Math.hypot(xx, xy, xz) || 1;
	xx /= len; xy /= len; xz /= len;

	const yx = zy * xz - zz * xy;
	const yy = zz * xx - zx * xz;
	const yz = zx * xy - zy * xx;

	return new Float32Array([
		xx, yx, zx, 0,
		xy, yy, zy, 0,
		xz, yz, zz, 0,
		-(xx * eye[0] + xy * eye[1] + xz * eye[2]),
		-(yx * eye[0] + yy * eye[1] + yz * eye[2]),
		-(zx * eye[0] + zy * eye[1] + zz * eye[2]),
		1
	]);
}

function mat4Multiply(a, b) {
	const out = new Float32Array(16);
	for (let i = 0; i < 4; i++) {
		for (let j = 0; j < 4; j++) {
			out[j * 4 + i] =
				a[0 * 4 + i] * b[j * 4 + 0] +
				a[1 * 4 + i] * b[j * 4 + 1] +
				a[2 * 4 + i] * b[j * 4 + 2] +
				a[3 * 4 + i] * b[j * 4 + 3];
		}
	}
	return out;
}

function mat4TRS(x, y, z, yaw, sx, sy, sz, pitch = 0, roll = 0) {
	const cy = Math.cos(yaw), syaw = Math.sin(yaw);
	const cp = Math.cos(pitch), sp = Math.sin(pitch);
	const cr = Math.cos(roll), sr = Math.sin(roll);

	return new Float32Array([
		(cy * cr + syaw * sp * sr) * sx, (cp * sr) * sx, (-syaw * cr + cy * sp * sr) * sx, 0,
		(-cy * sr + syaw * sp * cr) * sy, (cp * cr) * sy, (syaw * sr + cy * sp * cr) * sy, 0,
		(syaw * cp) * sz, (-sp) * sz, (cy * cp) * sz, 0,
		x, y, z, 1
	]);
}

function createBoxGeometry(gl) {
	const positions = new Float32Array([
		// Front
		-0.5, -0.5, 0.5,  0.5, -0.5, 0.5,  0.5, 0.5, 0.5,  -0.5, -0.5, 0.5,  0.5, 0.5, 0.5,  -0.5, 0.5, 0.5,
		// Back
		0.5, -0.5, -0.5, -0.5, -0.5, -0.5, -0.5, 0.5, -0.5,  0.5, -0.5, -0.5, -0.5, 0.5, -0.5,  0.5, 0.5, -0.5,
		// Top
		-0.5, 0.5, 0.5,   0.5, 0.5, 0.5,   0.5, 0.5, -0.5,  -0.5, 0.5, 0.5,   0.5, 0.5, -0.5, -0.5, 0.5, -0.5,
		// Bottom
		-0.5, -0.5, -0.5, 0.5, -0.5, -0.5, 0.5, -0.5, 0.5,  -0.5, -0.5, -0.5, 0.5, -0.5, 0.5, -0.5, -0.5, 0.5,
		// Right
		0.5, -0.5, 0.5,   0.5, -0.5, -0.5, 0.5, 0.5, -0.5,   0.5, -0.5, 0.5,  0.5, 0.5, -0.5,  0.5, 0.5, 0.5,
		// Left
		-0.5, -0.5, -0.5, -0.5, -0.5, 0.5, -0.5, 0.5, 0.5,  -0.5, -0.5, -0.5, -0.5, 0.5, 0.5, -0.5, 0.5, -0.5
	]);

	const normals = new Float32Array([
		0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1,
		0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1,
		0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0,
		0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0,
		1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0,
		-1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0
	]);

	const vao = gl.createVertexArray();
	gl.bindVertexArray(vao);

	const posBuf = gl.createBuffer();
	gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
	gl.bufferData(gl.ARRAY_BUFFER, positions, gl.STATIC_DRAW);
	gl.enableVertexAttribArray(0);
	gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

	const normBuf = gl.createBuffer();
	gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
	gl.bufferData(gl.ARRAY_BUFFER, normals, gl.STATIC_DRAW);
	gl.enableVertexAttribArray(1);
	gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);

	gl.bindVertexArray(null);
	return { vao, count: 36 };
}

export class OpenWorldViceEngine {
	constructor(canvas) {
		this.canvas = canvas;
		this.gl = canvas.getContext('webgl2', { antialias: true, powerPreference: 'high-performance' });
		this.program = null;
		this.box = null;
		this.uniforms = {};
		this.timeSec = 0;

		// World & Director Mode State
		this.timeOfDay = 0.78; // Golden Vice Sunset
		this.rainIntensity = 0.28;
		this.ecoMode = false;
		this.cameraMode = 0; // 0: 3rd Close, 1: 3rd Far, 2: Hood POV, 3: Top-Down GTA, 4: Cinematic
		this.cameraOrbitYaw = 0;
		this.worldMods = {
			lowGravity: false,
			infiniteNitro: false,
			trafficChaos: false,
			godMode: false,
			neverWanted: false
		};

		// Player State (Starts on Ocean Boulevard next to Valkyrie V10)
		this.player = {
			x: -6,
			y: 0,
			z: 14,
			yaw: Math.PI,
			vx: 0,
			vz: 0,
			health: 100,
			armor: 100,
			stamina: 100,
			inVehicleId: null,
			walkCycle: 0
		};

		// Entities
		this.vehicles = [];
		this.aiTraffic = [];
		this.policeUnits = [];
		this.buildings = [];
		this.palms = [];
		this.hydrants = [];
		this.streetlamps = [];
		this.pedestrians = [];
		this.skidmarks = [];
		this.particles = [];
		this.stuntRamps = [];
		this.policeHeli = { active: false, x: 0, y: 34, z: 0, angle: 0 };
		this.wantedStars = 0;
		this.sirenOn = false;
		this.driftScore = 0;
		this.lastStuntBanner = null;
		this.gpsRoute = [];
		this.activeMission = null;

		this._buildWorldScene();
		if (this.gl) {
			this._initWebGL();
		}
	}

	_initWebGL() {
		const gl = this.gl;
		const compile = (type, src) => {
			const sh = gl.createShader(type);
			gl.shaderSource(sh, src);
			gl.compileShader(sh);
			if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
				console.error('Shader compile error:', gl.getShaderInfoLog(sh));
			}
			return sh;
		};

		const vs = compile(gl.VERTEX_SHADER, VERTEX_SHADER_SRC);
		const fs = compile(gl.FRAGMENT_SHADER, viceFragmentShader);
		const prog = gl.createProgram();
		gl.attachShader(prog, vs);
		gl.attachShader(prog, fs);
		gl.linkProgram(prog);
		this.program = prog;

		const names = [
			'uViewProj', 'uModel', 'uColor', 'uMaterialId', 'uTime',
			'uCameraPos', 'uTimeOfDay', 'uRainIntensity', 'uEcoMode',
			'uHeadlightPos', 'uHeadlightDir', 'uUnderglowColor', 'uSirenFlash'
		];
		for (const n of names) {
			this.uniforms[n] = gl.getUniformLocation(prog, n);
		}
		this.box = createBoxGeometry(gl);
		gl.enable(gl.DEPTH_TEST);
		gl.enable(gl.CULL_FACE);
	}

	_buildWorldScene() {
		// 6 Enterable Hero Vehicles placed across Ocean Blvd, Marina & Airport
		const spawnList = [
			{ id: 'v_valkyrie', type: 'valkyrie_v10', x: 0, y: 0, z: 10, yaw: Math.PI },
			{ id: 'v_stallion', type: 'stallion_500', x: -16, y: 0, z: -18, yaw: 0 },
			{ id: 'v_police', type: 'vice_pd', x: 18, y: 0, z: -38, yaw: Math.PI * 0.5 },
			{ id: 'v_katana', type: 'katana_1000r', x: 10, y: 0, z: 16, yaw: Math.PI },
			{ id: 'v_boat', type: 'marina_jet_42', x: 185, y: 0.4, z: 25, yaw: 0 },
			{ id: 'v_chopper', type: 'horizon_chopper', x: -60, y: 0.6, z: -160, yaw: 0 }
		];

		for (const item of spawnList) {
			const spec = VEHICLE_CATALOG[item.type];
			this.vehicles.push({
				...item,
				vx: 0, vy: 0, vz: 0,
				pitch: 0, roll: 0,
				speedMph: 0, slipAngleDeg: 0, gear: 1,
				nitro: 100, turboStage: 1,
				color: [...spec.color],
				underglow: [...spec.underglow],
				drifting: false,
				rotorAngle: 0
			});
		}

		// Art-Deco Neon Hotels (Ocean Boulevard) & Downtown Skyscrapers
		const neonPalette = [
			[1.0, 0.16, 0.52],
			[0.0, 0.94, 1.0],
			[0.98, 0.65, 0.1],
			[0.68, 0.25, 1.0]
		];

		for (let i = -5; i <= 5; i++) {
			const z = i * 44;
			// Ocean Boulevard West Art-Deco Hotels
			const h1 = 18 + Math.abs(Math.sin(i * 1.7)) * 22;
			this.buildings.push({
				x: -36, z, w: 22, h: h1, d: 28,
				color: [0.16, 0.12, 0.26],
				neon: neonPalette[Math.abs(i) % neonPalette.length]
			});
			// Downtown Skyscrapers further West
			const h2 = 38 + Math.abs(Math.cos(i * 2.1)) * 52;
			this.buildings.push({
				x: -115, z: z + 12, w: 30, h: h2, d: 30,
				color: [0.11, 0.15, 0.28],
				neon: neonPalette[(Math.abs(i) + 1) % neonPalette.length]
			});
			// Palm Trees lining Ocean Boulevard
			this.palms.push({ x: -16, z: z + 10 });
			this.palms.push({ x: 24, z: z - 8 });
			// Destructible Fire Hydrants
			this.hydrants.push({ x: -14, z: z + 2, broken: false, geyserTime: 0 });
			// Destructible Neon Streetlamps
			this.streetlamps.push({ x: -13, z: z - 12, knocked: false, fallAngle: 0 });
			this.streetlamps.push({ x: 13, z: z + 12, knocked: false, fallAngle: 0 });
		}

		// Strolling Neon Sidewalk Pedestrians
		const pedColors = [
			[1.0, 0.35, 0.65], [0.1, 0.9, 0.95], [0.98, 0.85, 0.25], [0.75, 0.45, 1.0]
		];
		for (let i = 0; i < 24; i++) {
			const side = i % 2 === 0 ? -17.5 : 17.5;
			this.pedestrians.push({
				x: side,
				z: -200 + i * 17,
				dir: i % 3 === 0 ? 1 : -1,
				speed: 2.2 + (i % 4) * 0.4,
				color: pedColors[i % pedColors.length],
				diving: 0
			});
		}

		// Mega Stunt Ramps
		this.stuntRamps.push(
			{ kind: 'mega_ramp', x: 0, z: -72, yaw: Math.PI, w: 9, h: 4.2, d: 18 },
			{ kind: 'mega_ramp', x: -50, z: -210, yaw: 0, w: 12, h: 5.5, d: 22 },
			{ kind: 'mega_ramp', x: 185, z: -20, yaw: Math.PI, w: 10, h: 3.5, d: 16 }
		);

		// 36 AI City Traffic Vehicles
		const trafficColors = [
			[0.95, 0.22, 0.36], [0.18, 0.82, 0.96], [0.98, 0.8, 0.18],
			[0.88, 0.9, 0.95], [0.58, 0.28, 0.95], [0.18, 0.86, 0.56]
		];
		for (let i = 0; i < 36; i++) {
			const lane = i % 2 === 0 ? -6 : 6;
			const zPos = -240 + i * 14;
			this.aiTraffic.push({
				x: lane + (i % 3 === 0 ? -80 : 0),
				z: zPos,
				yaw: lane < 0 ? 0 : Math.PI,
				speed: 14 + (i % 5) * 3.5,
				color: trafficColors[i % trafficColors.length]
			});
		}
	}

	getCurrentVehicle() {
		if (!this.player.inVehicleId) return null;
		return this.vehicles.find((v) => v.id === this.player.inVehicleId) || null;
	}

	getNearestVehicle(maxDist = 9.5) {
		let best = null;
		let bestD = maxDist;
		for (const v of this.vehicles) {
			const d = Math.hypot(v.x - this.player.x, v.z - this.player.z);
			if (d < bestD) {
				bestD = d;
				best = v;
			}
		}
		return best;
	}

	toggleEnterExitVehicle() {
		if (this.player.inVehicleId) {
			const veh = this.getCurrentVehicle();
			if (veh) {
				this.player.x = veh.x - Math.cos(veh.yaw) * 3.4;
				this.player.z = veh.z + Math.sin(veh.yaw) * 3.4;
				this.player.y = 0;
				this.player.yaw = veh.yaw;
			}
			this.player.inVehicleId = null;
			this.sirenOn = false;
			return { action: 'exited', vehicle: veh };
		}

		const near = this.getNearestVehicle(11.0);
		if (near) {
			this.player.inVehicleId = near.id;
			return { action: 'entered', vehicle: near };
		}
		return { action: 'none', vehicle: null };
	}

	spawnVehicleInFront(typeId) {
		const spec = VEHICLE_CATALOG[typeId] || VEHICLE_CATALOG.valkyrie_v10;
		const veh = this.getCurrentVehicle();
		const baseX = veh ? veh.x : this.player.x;
		const baseZ = veh ? veh.z : this.player.z;
		const baseYaw = veh ? veh.yaw : this.player.yaw;

		const spawned = {
			id: `v_spawn_${Date.now()}`,
			type: typeId,
			x: baseX + Math.sin(baseYaw) * 9,
			y: spec.category === 'helicopter' ? 0.6 : 0,
			z: baseZ + Math.cos(baseYaw) * 9,
			yaw: baseYaw,
			vx: 0, vy: 0, vz: 0,
			pitch: 0, roll: 0,
			speedMph: 0, slipAngleDeg: 0, gear: 1,
			nitro: 100, turboStage: 2,
			color: [...spec.color],
			underglow: [...spec.underglow],
			drifting: false,
			rotorAngle: 0
		};
		this.vehicles.push(spawned);
		return spawned;
	}

	spawnRampInFront() {
		const veh = this.getCurrentVehicle();
		const bx = veh ? veh.x : this.player.x;
		const bz = veh ? veh.z : this.player.z;
		const byaw = veh ? veh.yaw : this.player.yaw;
		const ramp = {
			kind: 'mega_ramp',
			x: bx + Math.sin(byaw) * 24,
			z: bz + Math.cos(byaw) * 24,
			yaw: byaw,
			w: 10,
			h: 4.5,
			d: 18
		};
		this.stuntRamps.push(ramp);
		return ramp;
	}

	step(input, rawDt) {
		const dt = Math.min(0.05, Math.max(0.001, rawDt));
		const activeVeh = this.getCurrentVehicle();
		const slowMo = activeVeh && activeVeh.y > 2.2 && VEHICLE_CATALOG[activeVeh.type]?.category !== 'helicopter';
		const simDt = slowMo ? dt * 0.35 : dt;
		this.timeSec += simDt;

		if (activeVeh) {
			stepVehiclePhysics(activeVeh, input, simDt, {
				...this.worldMods,
				timeSec: this.timeSec
			});
			this.player.x = activeVeh.x;
			this.player.y = activeVeh.y;
			this.player.z = activeVeh.z;
			this.player.yaw = activeVeh.yaw;

			if (activeVeh.drifting) {
				this.driftScore += Math.round(activeVeh.slipAngleDeg * simDt * 18);
				// Emit tire smoke & persistent rubber skidmark
				if (Math.random() < 0.65) {
					this.particles.push({
						x: activeVeh.x - Math.sin(activeVeh.yaw) * 1.8 + (Math.random() - 0.5) * 1.4,
						y: 0.35,
						z: activeVeh.z - Math.cos(activeVeh.yaw) * 1.8 + (Math.random() - 0.5) * 1.4,
						vx: (Math.random() - 0.5) * 2.5,
						vy: 1.8 + Math.random() * 1.5,
						vz: (Math.random() - 0.5) * 2.5,
						size: 0.65,
						life: 0.65,
						color: [0.85, 0.88, 0.94]
					});
					this.skidmarks.push({
						x: activeVeh.x - Math.sin(activeVeh.yaw) * 1.5,
						z: activeVeh.z - Math.cos(activeVeh.yaw) * 1.5,
						yaw: activeVeh.yaw
					});
					if (this.skidmarks.length > 140) this.skidmarks.shift();
				}
			}

			// Emit Blue Twin-Flame Nitrous Particles
			if (input.nitro && (activeVeh.nitro > 0 || this.worldMods.infiniteNitro)) {
				this.particles.push({
					x: activeVeh.x - Math.sin(activeVeh.yaw) * 2.4,
					y: activeVeh.y + 0.45,
					z: activeVeh.z - Math.cos(activeVeh.yaw) * 2.4,
					vx: -Math.sin(activeVeh.yaw) * 8 + (Math.random() - 0.5),
					vy: 0.5,
					vz: -Math.cos(activeVeh.yaw) * 8 + (Math.random() - 0.5),
					size: 0.55,
					life: 0.28,
					color: [0.0, 0.92, 1.0]
				});
			}

			// Check Stunt Ramp Launch
			for (const ramp of this.stuntRamps) {
				const d = Math.hypot(activeVeh.x - ramp.x, activeVeh.z - ramp.z);
				if (d < 8.5 && activeVeh.y < 1.2 && activeVeh.speedMph > 45) {
					activeVeh.vy = Math.min(24, activeVeh.speedMph * 0.14);
					const distM = Math.round(((activeVeh.speedMph * 0.447) ** 2 * Math.sin(0.84)) / (this.worldMods.lowGravity ? 3.43 : 9.81));
					this.lastStuntBanner = {
						distanceM: distM,
						speedMph: Math.round(activeVeh.speedMph),
						bonus: Math.round(distM * 18.5),
						ttl: 3.6
					};
				}
			}

			// Check Destructible Streetlamps (sparks flying!)
			for (const lamp of this.streetlamps) {
				if (!lamp.knocked && Math.hypot(activeVeh.x - lamp.x, activeVeh.z - lamp.z) < 2.8) {
					lamp.knocked = true;
					for (let s = 0; s < 8; s++) {
						this.particles.push({
							x: lamp.x, y: 1.5, z: lamp.z,
							vx: (Math.random() - 0.5) * 12,
							vy: 3 + Math.random() * 6,
							vz: (Math.random() - 0.5) * 12,
							size: 0.28,
							life: 0.55,
							color: [1.0, 0.72, 0.15]
						});
					}
				}
			}

			// Check Destructible Fire Hydrants
			for (const hyd of this.hydrants) {
				if (!hyd.broken && Math.hypot(activeVeh.x - hyd.x, activeVeh.z - hyd.z) < 3.2) {
					hyd.broken = true;
					hyd.geyserTime = 12.0;
					activeVeh.vy = Math.max(activeVeh.vy, 6.5);
					if (!this.worldMods.neverWanted && this.wantedStars < 1) {
						this.wantedStars = 1;
					}
				}
			}
		} else {
			// On-Foot 3rd-Person Locomotion
			const moveFwd = (input.throttle ? 1 : 0) - (input.reverse ? 1 : 0);
			this.player.yaw -= input.steer * 2.6 * simDt;
			const speed = input.nitro ? 14.5 : 7.8;
			this.player.vx = Math.sin(this.player.yaw) * moveFwd * speed;
			this.player.vz = Math.cos(this.player.yaw) * moveFwd * speed;
			this.player.x += this.player.vx * simDt;
			this.player.z += this.player.vz * simDt;
			if (Math.abs(moveFwd) > 0.1) this.player.walkCycle += simDt * 10;
		}

		// Update AI Traffic
		const trafficMult = this.worldMods.trafficChaos ? 2.1 : 1.0;
		for (const car of this.aiTraffic) {
			car.z += (car.yaw === 0 ? 1 : -1) * car.speed * trafficMult * simDt;
			if (car.z > 260) car.z = -260;
			if (car.z < -260) car.z = 260;
		}

		// Update Hydrant Geysers & Knocked Streetlamps
		for (const hyd of this.hydrants) {
			if (hyd.geyserTime > 0) hyd.geyserTime = Math.max(0, hyd.geyserTime - simDt);
		}
		for (const lamp of this.streetlamps) {
			if (lamp.knocked && lamp.fallAngle < 1.45) {
				lamp.fallAngle = Math.min(1.45, lamp.fallAngle + simDt * 3.8);
			}
		}

		// Update Pedestrians (dive out of the way of speeding cars)
		for (const ped of this.pedestrians) {
			const distToPlayer = Math.hypot(ped.x - this.player.x, ped.z - this.player.z);
			if (distToPlayer < 9.5 && activeVeh && activeVeh.speedMph > 20) {
				ped.diving = 0.8;
				ped.x += (ped.x >= this.player.x ? 1 : -1) * 8.5 * simDt;
			} else {
				ped.z += ped.dir * ped.speed * simDt;
				if (ped.z > 220) ped.z = -220;
				if (ped.z < -220) ped.z = 220;
				if (ped.diving > 0) ped.diving = Math.max(0, ped.diving - simDt);
			}
		}

		// Update Particles (Tire Smoke, Nitro Flames, Sparks)
		for (let i = this.particles.length - 1; i >= 0; i--) {
			const pt = this.particles[i];
			pt.x += pt.vx * simDt;
			pt.y += pt.vy * simDt;
			pt.z += pt.vz * simDt;
			pt.size += simDt * 0.6;
			pt.life -= simDt;
			if (pt.life <= 0) this.particles.splice(i, 1);
		}

		// 4-to-5 Star Overhead Police Helicopter with Searchlight
		if (!this.worldMods.neverWanted && this.wantedStars >= 4) {
			this.policeHeli.active = true;
			this.policeHeli.angle += simDt * 0.75;
			this.policeHeli.x = this.player.x + Math.cos(this.policeHeli.angle) * 24;
			this.policeHeli.z = this.player.z + Math.sin(this.policeHeli.angle) * 24;
		} else {
			this.policeHeli.active = false;
		}

		if (this.lastStuntBanner) {
			this.lastStuntBanner.ttl -= dt;
			if (this.lastStuntBanner.ttl <= 0) this.lastStuntBanner = null;
		}

		// Update Police Pursuit AI
		if (!this.worldMods.neverWanted && this.wantedStars > 0) {
			updatePolicePursuitUnits(this.policeUnits, this.player, this.wantedStars, simDt);
		} else if (this.wantedStars === 0 && this.policeUnits.length > 0) {
			this.policeUnits = [];
		}

		return {
			x: this.player.x,
			y: this.player.y,
			z: this.player.z,
			yaw: this.player.yaw,
			district: classifyDistrict(this.player.x, this.player.z),
			inVehicle: Boolean(activeVeh),
			vehicle: activeVeh,
			nearestVehicle: activeVeh ? null : this.getNearestVehicle(11.0),
			speedMph: activeVeh ? Math.round(activeVeh.speedMph) : Math.round(Math.hypot(this.player.vx, this.player.vz) * 2.237),
			gear: activeVeh ? activeVeh.gear : 1,
			slipAngleDeg: activeVeh ? Math.round(activeVeh.slipAngleDeg) : 0,
			nitro: activeVeh ? Math.round(activeVeh.nitro) : 100,
			driftScore: this.driftScore,
			wantedStars: this.wantedStars,
			stuntBanner: this.lastStuntBanner,
			slowMo
		};
	}

	render() {
		const gl = this.gl;
		if (!gl || !this.program) return;

		const dpr = this.ecoMode ? 1 : Math.min(window.devicePixelRatio || 1, 2);
		const width = Math.floor(this.canvas.clientWidth * dpr);
		const height = Math.floor(this.canvas.clientHeight * dpr);
		if (this.canvas.width !== width || this.canvas.height !== height) {
			this.canvas.width = width;
			this.canvas.height = height;
		}

		gl.viewport(0, 0, width, height);

		// Sky clear color based on Time of Day
		const sunset = Math.exp(-Math.pow((this.timeOfDay - 0.78) * 5.5, 2));
		const day = Math.max(0, Math.sin(this.timeOfDay * Math.PI));
		gl.clearColor(
			0.05 + sunset * 0.42 + day * 0.12,
			0.03 + sunset * 0.14 + day * 0.34,
			0.12 + sunset * 0.22 + day * 0.52,
			1.0
		);
		gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

		gl.useProgram(this.program);
		gl.bindVertexArray(this.box.vao);

		const activeVeh = this.getCurrentVehicle();
		const targetX = this.player.x;
		const targetY = this.player.y + (activeVeh ? 1.8 : 1.6);
		const targetZ = this.player.z;
		const camYaw = this.player.yaw + this.cameraOrbitYaw;

		let camDist = 11.5;
		let camHeight = 4.6;
		if (this.cameraMode === 1) { camDist = 18.0; camHeight = 7.2; }
		else if (this.cameraMode === 2) { camDist = -0.8; camHeight = 1.7; }
		else if (this.cameraMode === 3) { camDist = 2.5; camHeight = 42.0; }
		else if (this.cameraMode === 4) { camDist = 14.0; camHeight = 3.2; }

		const eye = [
			targetX - Math.sin(camYaw) * camDist,
			targetY + camHeight,
			targetZ - Math.cos(camYaw) * camDist
		];
		const lookTarget = this.cameraMode === 2
			? [targetX + Math.sin(camYaw) * 20, targetY + 0.5, targetZ + Math.cos(camYaw) * 20]
			: [targetX, targetY, targetZ];

		const proj = mat4Perspective((62 * Math.PI) / 180, width / Math.max(1, height), 0.5, 520.0);
		const view = mat4LookAt(eye, lookTarget, [0, 1, 0]);
		const viewProj = mat4Multiply(proj, view);

		gl.uniformMatrix4fv(this.uniforms.uViewProj, false, viewProj);
		gl.uniform3fv(this.uniforms.uCameraPos, eye);
		gl.uniform1f(this.uniforms.uTime, this.timeSec);
		gl.uniform1f(this.uniforms.uTimeOfDay, this.timeOfDay);
		gl.uniform1f(this.uniforms.uRainIntensity, this.rainIntensity);
		gl.uniform1f(this.uniforms.uEcoMode, this.ecoMode ? 1.0 : 0.0);
		gl.uniform3fv(this.uniforms.uHeadlightPos, [targetX, targetY, targetZ]);
		gl.uniform3fv(this.uniforms.uHeadlightDir, [Math.sin(this.player.yaw), -0.18, Math.cos(this.player.yaw)]);
		gl.uniform3fv(this.uniforms.uUnderglowColor, activeVeh ? activeVeh.underglow : [0.0, 0.94, 1.0]);
		const sirenFlash = (this.sirenOn || this.wantedStars > 0) ? Math.sin(this.timeSec * 14.0) : 0.0;
		gl.uniform1f(this.uniforms.uSirenFlash, sirenFlash);

		const drawBox = (x, y, z, yaw, sx, sy, sz, color, matId, pitch = 0, roll = 0) => {
			gl.uniformMatrix4fv(this.uniforms.uModel, false, mat4TRS(x, y, z, yaw, sx, sy, sz, pitch, roll));
			gl.uniform3fv(this.uniforms.uColor, color);
			gl.uniform1f(this.uniforms.uMaterialId, matId);
			gl.drawArrays(gl.TRIANGLES, 0, this.box.count);
		};

		// 1. Wet Asphalt City Ground & Boulevards
		drawBox(-40, -0.5, 0, 0, 320, 1.0, 560, [0.09, 0.09, 0.13], 0.0);
		// Beachfront Boardwalk Sand
		drawBox(95, -0.45, 0, 0, 70, 1.0, 560, [0.76, 0.64, 0.46], 4.0);
		// Starlight Marina Tropical Ocean (Gerstner Wave Vertex Displacement)
		drawBox(240, -0.6, 0, 0, 240, 1.0, 620, [0.02, 0.32, 0.48], 2.0);
		// Road Center Neon Lane Stripes
		for (let z = -220; z <= 220; z += 18) {
			drawBox(0, 0.02, z, 0, 0.4, 0.05, 8.0, [0.98, 0.72, 0.12], 5.0);
		}

		// 2. Art-Deco Hotels & Downtown Skyscrapers + Neon Rooftop Trim
		for (const b of this.buildings) {
			drawBox(b.x, b.h * 0.5, b.z, 0, b.w, b.h, b.d, b.color, 1.0);
			drawBox(b.x, b.h + 0.5, b.z, 0, b.w + 0.8, 0.9, b.d + 0.8, b.neon, 5.0);
		}

		// 3. Palm Trees
		for (const p of this.palms) {
			drawBox(p.x, 4.5, p.z, 0, 0.65, 9.0, 0.65, [0.36, 0.24, 0.16], 4.0);
			const sway = Math.sin(this.timeSec * 1.8 + p.z * 0.1) * 0.12;
			drawBox(p.x, 9.2, p.z, sway, 5.2, 0.5, 1.4, [0.08, 0.58, 0.34], 4.0);
			drawBox(p.x, 9.2, p.z, sway + Math.PI * 0.5, 5.2, 0.5, 1.4, [0.08, 0.58, 0.34], 4.0);
		}

		// 4. Destructible Fire Hydrants & Water Geysers
		for (const hyd of this.hydrants) {
			if (!hyd.broken) {
				drawBox(hyd.x, 0.6, hyd.z, 0, 0.55, 1.2, 0.55, [0.95, 0.15, 0.2], 3.0);
			} else if (hyd.geyserTime > 0) {
				const h = 7.5 + Math.sin(this.timeSec * 22) * 1.5;
				drawBox(hyd.x, h * 0.5, hyd.z, 0, 0.7, h, 0.7, [0.35, 0.92, 1.0], 5.0);
			}
		}

		// 5. Mega Stunt Ramps
		for (const r of this.stuntRamps) {
			drawBox(r.x, r.h * 0.35, r.z, r.yaw, r.w, r.h * 0.6, r.d, [0.96, 0.58, 0.08], 3.0, -0.24, 0);
			drawBox(r.x, r.h * 0.68, r.z, r.yaw, r.w + 0.4, 0.3, r.d, [1.0, 0.16, 0.52], 5.0, -0.24, 0);
		}

		// 6. All Enterable Hero Vehicles
		for (const v of this.vehicles) {
			const spec = VEHICLE_CATALOG[v.type] || VEHICLE_CATALOG.valkyrie_v10;
			// Chassis
			drawBox(v.x, v.y + spec.height * 0.45, v.z, v.yaw, spec.width, spec.height * 0.55, spec.length, v.color, 3.0, v.pitch, v.roll);
			// Cabin / Windshield
			drawBox(v.x, v.y + spec.height * 0.85, v.z, v.yaw, spec.width * 0.82, spec.height * 0.42, spec.length * 0.52, [0.08, 0.12, 0.22], 3.0, v.pitch, v.roll);
			// Glowing Taillight Strip
			const tailX = v.x - Math.sin(v.yaw) * (spec.length * 0.51);
			const tailZ = v.z - Math.cos(v.yaw) * (spec.length * 0.51);
			drawBox(tailX, v.y + spec.height * 0.48, tailZ, v.yaw, spec.width * 0.88, 0.22, 0.15, [1.0, 0.08, 0.22], 5.0);
			// Helicopter Spinning Rotor
			if (spec.category === 'helicopter') {
				drawBox(v.x, v.y + spec.height + 0.35, v.z, v.rotorAngle || this.timeSec * 12, 10.5, 0.14, 0.45, [0.85, 0.9, 1.0], 3.0);
			}
		}

		// 7. AI City Traffic
		for (const car of this.aiTraffic) {
			drawBox(car.x, 0.65, car.z, car.yaw, 2.0, 1.1, 4.4, car.color, 3.0);
		}

		// 8. Police Pursuit Units with Flashing Roof Lightbars
		for (const pd of this.policeUnits) {
			drawBox(pd.x, 0.72, pd.z, pd.yaw, 2.1, 1.25, 4.8, [0.95, 0.97, 1.0], 3.0);
			const strobe = Math.sin(pd.sirenPhase) > 0 ? [1.0, 0.1, 0.2] : [0.1, 0.45, 1.0];
			drawBox(pd.x, 1.55, pd.z, pd.yaw, 1.3, 0.26, 0.45, strobe, 5.0);
		}

		// 9. On-Foot 3rd-Person Player Character (visible when outside vehicle)
		if (!this.player.inVehicleId) {
			const bob = Math.abs(Math.sin(this.player.walkCycle)) * 0.14;
			drawBox(this.player.x, 0.95 + bob, this.player.z, this.player.yaw, 0.72, 1.15, 0.45, [1.0, 0.22, 0.58], 3.0);
			drawBox(this.player.x, 1.78 + bob, this.player.z, this.player.yaw, 0.46, 0.46, 0.46, [0.96, 0.78, 0.64], 3.0);
		}

		// 10. Persistent Rubber Skidmarks on Wet Asphalt
		for (const sk of this.skidmarks) {
			drawBox(sk.x, 0.03, sk.z, sk.yaw, 1.5, 0.04, 1.2, [0.02, 0.02, 0.03], 4.0);
		}

		// 11. Destructible Streetlamps
		for (const lamp of this.streetlamps) {
			drawBox(lamp.x, 3.6, lamp.z, 0, 0.32, 7.2, 0.32, [0.22, 0.24, 0.32], 3.0, lamp.fallAngle, 0);
			if (!lamp.knocked) {
				drawBox(lamp.x, 7.2, lamp.z, 0, 0.9, 0.3, 0.9, [1.0, 0.85, 0.45], 5.0);
			}
		}

		// 12. Sidewalk Pedestrians
		for (const ped of this.pedestrians) {
			const tilt = ped.diving > 0 ? 1.1 : 0;
			drawBox(ped.x, 0.85, ped.z, 0, 0.55, 1.1, 0.4, ped.color, 3.0, tilt, 0);
			drawBox(ped.x, 1.62, ped.z, 0, 0.38, 0.38, 0.38, [0.94, 0.76, 0.62], 3.0, tilt, 0);
		}

		// 13. Glowing 3D Purple A* GPS Road Chevrons
		if (this.gpsRoute && this.gpsRoute.length > 1) {
			for (const wp of this.gpsRoute) {
				drawBox(wp.x, 0.14, wp.z, this.timeSec * 2.0, 2.6, 0.18, 2.6, [0.82, 0.18, 0.98], 5.0);
			}
		}

		// 14. Tire Smoke, Nitrous Flames & Lamp Spark Particles
		for (const pt of this.particles) {
			drawBox(pt.x, pt.y, pt.z, this.timeSec * 3, pt.size, pt.size, pt.size, pt.color, 5.0);
		}

		// 15. 4-to-5 Star Overhead Police Chopper + Volumetric Searchlight Pool
		if (this.policeHeli.active) {
			drawBox(this.policeHeli.x, this.policeHeli.y, this.policeHeli.z, this.policeHeli.angle, 2.4, 2.0, 7.2, [0.08, 0.1, 0.18], 3.0);
			drawBox(this.policeHeli.x, this.policeHeli.y + 1.3, this.policeHeli.z, this.timeSec * 18, 10.0, 0.15, 0.4, [0.9, 0.95, 1.0], 3.0);
			// Searchlight pool on the street below the player
			drawBox(this.player.x, 0.08, this.player.z, 0, 10.5, 0.1, 10.5, [0.9, 0.96, 1.0], 5.0);
		}
	}
}
