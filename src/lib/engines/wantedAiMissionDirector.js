/**
 * wantedAiMissionDirector.js — A* Street GPS Pathfinder, 1-to-5 Star Police Pursuit AI
 * & 6 Open-World VicePhone Heist / Race Contracts.
 * Synchronized ES2024 JS mirror of python_vice/city_traffic_astar.py.
 */

export const HEIST_CONTRACTS = [
	{
		id: 'ocean_drift',
		title: 'Ocean Drive Midnight Drift',
		icon: '🏁',
		reward: 25000,
		district: 'Ocean Neon Boulevard',
		targetX: 0,
		targetZ: -160,
		wantedGain: 1,
		description: 'Outrun rival neon street racers along wet Ocean Boulevard checkpoints.'
	},
	{
		id: 'bank_van',
		title: 'Armored Bank Van Intercept',
		icon: '💼',
		reward: 65000,
		district: 'Downtown Vice Financial District',
		targetX: -160,
		targetZ: 0,
		wantedGain: 3,
		description: 'Intercept the armored security transport downtown and escape to the Marina.'
	},
	{
		id: 'marina_drop',
		title: 'Starlight Bay Speedboat Drop',
		icon: '🚤',
		reward: 42000,
		district: 'Starlight Marina & Tropical Bay',
		targetX: 220,
		targetZ: 80,
		wantedGain: 2,
		description: 'Pilot the Marina Jet 42 across Gerstner ocean waves to collect offshore drops.'
	},
	{
		id: 'vip_chopper',
		title: 'Skyscraper VIP Extraction',
		icon: '🚁',
		reward: 85000,
		district: 'Downtown Helipad',
		targetX: -120,
		targetZ: -120,
		wantedGain: 2,
		description: 'Fly the Horizon Executive Chopper to the rooftop pad and extract the VIP.'
	},
	{
		id: 'most_wanted',
		title: '5-Star Most Wanted Survival',
		icon: '🚓',
		reward: 120000,
		district: 'Citywide Lockdown',
		targetX: 80,
		targetZ: -80,
		wantedGain: 5,
		description: 'Survive full SWAT roadblocks and police choppers, then clear heat at Vice Customs.'
	},
	{
		id: 'stunt_tour',
		title: 'Mega Stunt Jump Tour',
		icon: '🔥',
		reward: 50000,
		district: 'Vice International Airport',
		targetX: -40,
		targetZ: -240,
		wantedGain: 1,
		description: 'Hit mega airport & harbor stunt ramps at 140+ MPH in cinematic slow-motion.'
	}
];

export function classifyDistrict(x, z) {
	if (x > 140) return 'Starlight Marina & Tropical Bay';
	if (z < -140) return 'Vice International Airport';
	if (x < -100) return 'Downtown Vice Financial District';
	return 'Ocean Neon Boulevard';
}

/**
 * Pure ES2024 A* Street GPS Pathfinder matching python_vice/city_traffic_astar.py
 */
export function computeAStarGpsRoute(startX, startZ, goalX, goalZ, gridSize = 9, spacing = 80) {
	const half = (gridSize - 1) / 2;
	const toGrid = (val) => Math.max(0, Math.min(gridSize - 1, Math.round(val / spacing + half)));
	const toWorld = (idx) => (idx - half) * spacing;

	const sx = toGrid(startX);
	const sz = toGrid(startZ);
	const gx = toGrid(goalX);
	const gz = toGrid(goalZ);

	const key = (x, z) => `${x}_${z}`;
	const open = [{ x: sx, z: sz, f: 0 }];
	const gScore = new Map([[key(sx, sz), 0]]);
	const cameFrom = new Map();

	const dirs = [
		[1, 0],
		[-1, 0],
		[0, 1],
		[0, -1]
	];

	while (open.length > 0) {
		open.sort((a, b) => a.f - b.f);
		const curr = open.shift();
		if (curr.x === gx && curr.z === gz) break;

		const cKey = key(curr.x, curr.z);
		for (const [dx, dz] of dirs) {
			const nx = curr.x + dx;
			const nz = curr.z + dz;
			if (nx < 0 || nx >= gridSize || nz < 0 || nz >= gridSize) continue;
			const nKey = key(nx, nz);
			const tentativeG = (gScore.get(cKey) ?? Infinity) + spacing;
			if (tentativeG < (gScore.get(nKey) ?? Infinity)) {
				cameFrom.set(nKey, curr);
				gScore.set(nKey, tentativeG);
				const h = Math.hypot(gx - nx, gz - nz) * spacing;
				open.push({ x: nx, z: nz, f: tentativeG + h });
			}
		}
	}

	const path = [];
	let curKey = key(gx, gz);
	let curNode = { x: gx, z: gz };
	while (cameFrom.has(curKey)) {
		path.push({ x: toWorld(curNode.x), z: toWorld(curNode.z) });
		curNode = cameFrom.get(curKey);
		curKey = key(curNode.x, curNode.z);
	}
	path.push({ x: startX, z: startZ });
	path.reverse();
	path.push({ x: goalX, z: goalZ });
	return path;
}

export function updatePolicePursuitUnits(policeUnits, player, wantedStars, dt) {
	if (wantedStars <= 0) return;
	const desiredCount = Math.min(6, wantedStars + 1);

	while (policeUnits.length < desiredCount) {
		const angle = Math.random() * Math.PI * 2;
		const dist = 55 + Math.random() * 35;
		policeUnits.push({
			id: `pd_${Date.now()}_${policeUnits.length}`,
			x: player.x + Math.cos(angle) * dist,
			y: 0,
			z: player.z + Math.sin(angle) * dist,
			vx: 0,
			vz: 0,
			yaw: 0,
			sirenPhase: Math.random() * 6.28
		});
	}

	for (const unit of policeUnits) {
		const dx = player.x - unit.x;
		const dz = player.z - unit.z;
		const dist = Math.max(0.1, Math.hypot(dx, dz));
		const maxSpeed = 28 + wantedStars * 5.5;
		unit.yaw = Math.atan2(dx, dz);
		unit.vx = (dx / dist) * maxSpeed;
		unit.vz = (dz / dist) * maxSpeed;

		if (dist > 7.5) {
			unit.x += unit.vx * dt;
			unit.z += unit.vz * dt;
		}
		unit.sirenPhase += dt * 11;
	}
}
