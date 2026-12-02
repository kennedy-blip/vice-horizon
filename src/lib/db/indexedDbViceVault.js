/**
 * indexedDbViceVault.js — Offline-First 5-Store IndexedDB Vault
 * Database: vice_horizon_open_world_db_v1
 * Stores: player_profile, vice_customs_garage, director_stunt_maps, action_cam_replays, offline_sync_queue
 */

const DB_NAME = 'vice_horizon_open_world_db_v1';
const DB_VERSION = 1;

const STORES = [
	'player_profile',
	'vice_customs_garage',
	'director_stunt_maps',
	'action_cam_replays',
	'offline_sync_queue'
];

export const DEFAULT_PROFILE = {
	id: 'primary',
	cash: 250000,
	respectXp: 1200,
	completedMissions: [],
	longestStuntM: 0,
	highestDriftScore: 0,
	updatedAt: Date.now()
};

function openVaultDb() {
	return new Promise((resolve, reject) => {
		if (typeof indexedDB === 'undefined') {
			resolve(null);
			return;
		}
		const req = indexedDB.open(DB_NAME, DB_VERSION);
		req.onupgradeneeded = (event) => {
			const db = event.target.result;
			for (const store of STORES) {
				if (!db.objectStoreNames.contains(store)) {
					db.createObjectStore(store, { keyPath: 'id' });
				}
			}
		};
		req.onsuccess = () => resolve(req.result);
		req.onerror = () => reject(req.error);
	});
}

export async function saveRecord(storeName, record) {
	const db = await openVaultDb();
	if (!db) return record;
	return new Promise((resolve, reject) => {
		const tx = db.transaction(storeName, 'readwrite');
		const store = tx.objectStore(storeName);
		const item = { ...record, id: record.id || `${storeName}_${Date.now()}` };
		const req = store.put(item);
		req.onsuccess = () => resolve(item);
		req.onerror = () => reject(req.error);
	});
}

export async function getAllRecords(storeName) {
	const db = await openVaultDb();
	if (!db) return [];
	return new Promise((resolve, reject) => {
		const tx = db.transaction(storeName, 'readonly');
		const store = tx.objectStore(storeName);
		const req = store.getAll();
		req.onsuccess = () => resolve(req.result || []);
		req.onerror = () => reject(req.error);
	});
}

export async function loadPlayerProfile() {
	try {
		const all = await getAllRecords('player_profile');
		const found = all.find((p) => p.id === 'primary');
		if (found) return found;
		await saveRecord('player_profile', DEFAULT_PROFILE);
		return { ...DEFAULT_PROFILE };
	} catch {
		return { ...DEFAULT_PROFILE };
	}
}

export async function savePlayerProfile(profile) {
	try {
		return await saveRecord('player_profile', { ...profile, id: 'primary', updatedAt: Date.now() });
	} catch {
		return profile;
	}
}

export async function queueOfflineSync(type, payload) {
	try {
		return await saveRecord('offline_sync_queue', {
			id: `sync_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
			type,
			payload,
			status: 'PENDING_SYNC',
			createdAt: Date.now()
		});
	} catch {
		return null;
	}
}

export async function exportCompleteViceVaultJson() {
	const dump = {
		exportedAt: new Date().toISOString(),
		database: DB_NAME,
		stores: {}
	};
	for (const store of STORES) {
		try {
			dump.stores[store] = await getAllRecords(store);
		} catch {
			dump.stores[store] = [];
		}
	}
	return JSON.stringify(dump, null, 2);
}

export async function getVaultTelemetryCounts() {
	const counts = {};
	for (const store of STORES) {
		try {
			const rows = await getAllRecords(store);
			counts[store] = rows.length;
		} catch {
			counts[store] = 0;
		}
	}
	return counts;
}
