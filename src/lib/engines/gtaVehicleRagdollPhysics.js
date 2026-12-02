/**
 * gtaVehicleRagdollPhysics.js — Multi-Vehicle Arcade-Sim Physics Engine
 * Pure ES2024 JS mirror of python_vice/vehicle_dynamics_solver.py
 * Supports: Supercars, Drift Muscle, Police Cruisers, Street Bikes, Speedboats, Helicopters
 */

export const VEHICLE_CATALOG = {
	valkyrie_v10: {
		id: 'valkyrie_v10',
		name: 'Valkyrie V10 Supercar',
		category: 'car',
		emoji: '🏎️',
		topSpeedMph: 235,
		accel: 46,
		brake: 62,
		massKg: 1480,
		wheelbaseM: 2.72,
		cogHeightM: 0.44,
		grip: 1.24,
		driftFactor: 0.72,
		color: [1.0, 0.16, 0.52],
		underglow: [0.0, 0.94, 1.0],
		length: 4.6,
		width: 2.05,
		height: 1.22
	},
	stallion_500: {
		id: 'stallion_500',
		name: 'Stallion 500 Drift Muscle',
		category: 'car',
		emoji: '🚗',
		topSpeedMph: 196,
		accel: 42,
		brake: 52,
		massKg: 1690,
		wheelbaseM: 2.86,
		cogHeightM: 0.52,
		grip: 0.96,
		driftFactor: 1.15,
		color: [0.96, 0.62, 0.04],
		underglow: [1.0, 0.25, 0.08],
		length: 4.85,
		width: 2.12,
		height: 1.36
	},
	vice_pd: {
		id: 'vice_pd',
		name: 'Vice PD Interceptor',
		category: 'police',
		emoji: '🚓',
		topSpeedMph: 205,
		accel: 44,
		brake: 58,
		massKg: 1820,
		wheelbaseM: 2.95,
		cogHeightM: 0.54,
		grip: 1.12,
		driftFactor: 0.85,
		color: [0.95, 0.97, 1.0],
		underglow: [0.06, 0.45, 1.0],
		length: 4.95,
		width: 2.08,
		height: 1.46
	},
	katana_1000r: {
		id: 'katana_1000r',
		name: 'Katana 1000R Neon Bike',
		category: 'bike',
		emoji: '🏍️',
		topSpeedMph: 218,
		accel: 54,
		brake: 65,
		massKg: 210,
		wheelbaseM: 1.44,
		cogHeightM: 0.58,
		grip: 1.3,
		driftFactor: 0.55,
		color: [0.0, 0.94, 1.0],
		underglow: [1.0, 0.16, 0.52],
		length: 2.2,
		width: 0.82,
		height: 1.15
	},
	marina_jet_42: {
		id: 'marina_jet_42',
		name: 'Marina Jet 42 Speedboat',
		category: 'boat',
		emoji: '🚤',
		topSpeedMph: 118,
		accel: 34,
		brake: 28,
		massKg: 2400,
		wheelbaseM: 6.2,
		cogHeightM: 0.65,
		grip: 0.7,
		driftFactor: 0.9,
		color: [0.98, 0.98, 1.0],
		underglow: [0.0, 0.95, 0.88],
		length: 7.4,
		width: 2.55,
		height: 1.45
	},
	horizon_chopper: {
		id: 'horizon_chopper',
		name: 'Horizon Executive Chopper',
		category: 'helicopter',
		emoji: '🚁',
		topSpeedMph: 168,
		accel: 32,
		brake: 25,
		massKg: 2850,
		wheelbaseM: 7.5,
		cogHeightM: 1.2,
		grip: 0.8,
		driftFactor: 0.4,
		color: [0.12, 0.14, 0.24],
		underglow: [1.0, 0.16, 0.52],
		length: 8.6,
		width: 2.6,
		height: 3.1
	}
};

export function sampleGerstnerWaveHeight(x, z, timeSec) {
	const w1 = 0.42 * Math.sin(0.08 * x + 0.05 * z - 1.35 * timeSec);
	const w2 = 0.24 * Math.sin(-0.05 * x + 0.11 * z - 1.85 * timeSec);
	const w3 = 0.15 * Math.sin(0.13 * x - 0.07 * z - 2.4 * timeSec);
	return w1 + w2 + w3;
}

export function stepVehiclePhysics(vehicle, input, dt, worldMods = {}) {
	const spec = VEHICLE_CATALOG[vehicle.type] || VEHICLE_CATALOG.valkyrie_v10;
	const gravity = worldMods.lowGravity ? 3.43 : 9.81;
	const turboMult = 1 + (vehicle.turboStage || 1) * 0.12;
	const nitroActive = input.nitro && (vehicle.nitro > 0 || worldMods.infiniteNitro);
	const nitroBoost = nitroActive ? 1.48 : 1.0;

	if (nitroActive && !worldMods.infiniteNitro) {
		vehicle.nitro = Math.max(0, vehicle.nitro - dt * 24);
	} else {
		vehicle.nitro = Math.min(100, vehicle.nitro + dt * 7.5);
	}

	// Helicopter Rotor Flight Physics
	if (spec.category === 'helicopter') {
		const collective = input.handbrake ? 0.92 : input.brake ? 0.22 : 0.54;
		const rotorThrust = (0.0045 + 0.0115 * collective) * 1.225 * Math.PI * 29.16 * (34 * 5.4) ** 2;
		const vertAccel = (rotorThrust - spec.massKg * gravity) / spec.massKg;
		vehicle.vy = (vehicle.vy || 0) + vertAccel * dt;
		vehicle.vy *= Math.pow(0.28, dt);
		vehicle.y = Math.max(0.6, vehicle.y + vehicle.vy * dt);

		const fwd = (input.throttle ? 1 : 0) - (input.reverse ? 1 : 0);
		vehicle.yaw -= input.steer * 1.65 * dt;
		const sinY = Math.sin(vehicle.yaw);
		const cosY = Math.cos(vehicle.yaw);
		vehicle.vx += sinY * fwd * spec.accel * nitroBoost * dt;
		vehicle.vz += cosY * fwd * spec.accel * nitroBoost * dt;
		vehicle.vx *= Math.pow(0.45, dt);
		vehicle.vz *= Math.pow(0.45, dt);

		vehicle.x += vehicle.vx * dt;
		vehicle.z += vehicle.vz * dt;
		vehicle.pitch = fwd * 0.22;
		vehicle.roll = -input.steer * 0.28;
		vehicle.rotorAngle = ((vehicle.rotorAngle || 0) + dt * 24) % (Math.PI * 2);
		vehicle.speedMph = Math.hypot(vehicle.vx, vehicle.vz) * 2.237;
		vehicle.slipAngleDeg = 0;
		return vehicle;
	}

	// Speedboat Archimedes Gerstner Buoyancy
	if (spec.category === 'boat') {
		const waveH = sampleGerstnerWaveHeight(vehicle.x, vehicle.z, worldMods.timeSec || 0);
		vehicle.y = waveH + 0.35;
		const fwd = (input.throttle ? 1 : 0) - (input.reverse ? 0.5 : 0);
		vehicle.yaw -= input.steer * 1.85 * dt * Math.min(1, 0.35 + Math.hypot(vehicle.vx, vehicle.vz) * 0.04);
		const sinY = Math.sin(vehicle.yaw);
		const cosY = Math.cos(vehicle.yaw);
		vehicle.vx += sinY * fwd * spec.accel * nitroBoost * dt;
		vehicle.vz += cosY * fwd * spec.accel * nitroBoost * dt;
		vehicle.vx *= Math.pow(0.32, dt);
		vehicle.vz *= Math.pow(0.32, dt);
		vehicle.x += vehicle.vx * dt;
		vehicle.z += vehicle.vz * dt;
		vehicle.pitch = Math.sin((worldMods.timeSec || 0) * 2.2) * 0.08 + fwd * 0.06;
		vehicle.roll = -input.steer * 0.16;
		vehicle.speedMph = Math.hypot(vehicle.vx, vehicle.vz) * 2.237;
		vehicle.slipAngleDeg = Math.abs(input.steer) * 14;
		return vehicle;
	}

	// Ground Vehicles: 4-Wheel Weight Transfer + Pacejka Drift Model
	const sinY = Math.sin(vehicle.yaw);
	const cosY = Math.cos(vehicle.yaw);

	const forwardSpeed = vehicle.vx * sinY + vehicle.vz * cosY;
	const lateralSpeed = vehicle.vx * cosY - vehicle.vz * sinY;

	let driveForce = 0;
	if (input.throttle) driveForce += spec.accel * turboMult * nitroBoost;
	if (input.reverse) driveForce -= spec.brake * 0.72;

	const maxMs = (spec.topSpeedMph * turboMult * (nitroActive ? 1.18 : 1.0)) / 2.237;
	let nextForward = forwardSpeed + driveForce * dt;
	nextForward = Math.max(-maxMs * 0.35, Math.min(maxMs, nextForward));
	nextForward *= Math.pow(0.76, dt);

	// Steering & Handbrake Drift
	const speedFactor = Math.min(1, Math.abs(nextForward) / 8.0);
	const steerRate = (input.handbrake ? 2.95 : 2.15) * (nextForward >= -0.5 ? 1 : -1);
	vehicle.yaw -= input.steer * steerRate * speedFactor * dt;

	const slipAngle = Math.atan2(lateralSpeed, Math.abs(nextForward) + 1.5);
	const gripCoeff = input.handbrake ? 0.36 : 0.88 * spec.grip;
	const nextLateral = lateralSpeed * Math.pow(1 - Math.min(0.95, gripCoeff), dt * 6.5);

	const nSin = Math.sin(vehicle.yaw);
	const nCos = Math.cos(vehicle.yaw);
	vehicle.vx = nSin * nextForward + nCos * nextLateral;
	vehicle.vz = nCos * nextForward - nSin * nextLateral;

	// Vertical jump / gravity physics
	vehicle.vy = (vehicle.vy || 0) - gravity * dt;
	vehicle.y = (vehicle.y || 0) + vehicle.vy * dt;
	if (vehicle.y <= 0) {
		vehicle.y = 0;
		vehicle.vy = 0;
		vehicle.airtime = 0;
	} else {
		vehicle.airtime = (vehicle.airtime || 0) + dt;
	}

	vehicle.x += vehicle.vx * dt;
	vehicle.z += vehicle.vz * dt;
	vehicle.speedMph = Math.hypot(vehicle.vx, vehicle.vz) * 2.237;
	vehicle.slipAngleDeg = Math.min(68, Math.abs((slipAngle * 180) / Math.PI));
	vehicle.gear = Math.min(7, Math.max(1, Math.ceil(vehicle.speedMph / 34)));
	vehicle.drifting = vehicle.speedMph > 22 && (vehicle.slipAngleDeg > 11 || input.handbrake);
	vehicle.roll = -input.steer * 0.08 * speedFactor;
	vehicle.pitch = (input.throttle ? -0.03 : input.reverse ? 0.04 : 0);

	return vehicle;
}
