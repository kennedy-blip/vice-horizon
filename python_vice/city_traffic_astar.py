"""
city_traffic_astar.py — A* Street GPS Navigation, 5-Star Police Interception & Stunt Parabola Verifier.
Python 3.12 backend module synchronized with src/lib/engines/wantedAiMissionDirector.js.
"""

from __future__ import annotations

import heapq
import math
from dataclasses import dataclass
from typing import Dict, List, Tuple


@dataclass(frozen=True)
class RoadNode:
    node_id: str
    x: float
    z: float
    district: str


class ViceRoadGraph:
    """Grid-based Vice-Bay boulevard & highway street graph for A* GPS routing."""

    def __init__(self, grid_size: int = 9, spacing: float = 80.0) -> None:
        self.grid_size = grid_size
        self.spacing = spacing
        self.nodes: Dict[str, RoadNode] = {}
        self.adjacency: Dict[str, List[Tuple[str, float]]] = {}
        self._build_city_grid()

    def _classify_district(self, x: float, z: float) -> str:
        if x > 140.0:
            return "Starlight Marina & Tropical Bay"
        if z < -140.0:
            return "Vice International Airport"
        if x < -100.0:
            return "Downtown Vice Financial District"
        return "Ocean Neon Boulevard"

    def _build_city_grid(self) -> None:
        half = (self.grid_size - 1) / 2.0
        for gx in range(self.grid_size):
            for gz in range(self.grid_size):
                nid = f"N_{gx}_{gz}"
                wx = (gx - half) * self.spacing
                wz = (gz - half) * self.spacing
                self.nodes[nid] = RoadNode(nid, wx, wz, self._classify_district(wx, wz))
                self.adjacency[nid] = []

        for gx in range(self.grid_size):
            for gz in range(self.grid_size):
                nid = f"N_{gx}_{gz}"
                for dx, dz in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, nz = gx + dx, gz + dz
                    if 0 <= nx < self.grid_size and 0 <= nz < self.grid_size:
                        neighbor = f"N_{nx}_{nz}"
                        self.adjacency[nid].append((neighbor, self.spacing))

    def nearest_node(self, x: float, z: float) -> str:
        best_id = "N_4_4"
        best_dist = float("inf")
        for nid, node in self.nodes.items():
            d = (node.x - x) ** 2 + (node.z - z) ** 2
            if d < best_dist:
                best_dist = d
                best_id = nid
        return best_id

    def astar_route(self, start_xz: Tuple[float, float], goal_xz: Tuple[float, float]) -> Dict[str, object]:
        start_id = self.nearest_node(*start_xz)
        goal_id = self.nearest_node(*goal_xz)
        goal_node = self.nodes[goal_id]

        open_heap: List[Tuple[float, str]] = [(0.0, start_id)]
        came_from: Dict[str, str] = {}
        g_score: Dict[str, float] = {start_id: 0.0}

        while open_heap:
            _, current = heapq.heappop(open_heap)
            if current == goal_id:
                break
            for neighbor, cost in self.adjacency[current]:
                tentative_g = g_score[current] + cost
                if tentative_g < g_score.get(neighbor, float("inf")):
                    came_from[neighbor] = current
                    g_score[neighbor] = tentative_g
                    n_node = self.nodes[neighbor]
                    h = math.hypot(goal_node.x - n_node.x, goal_node.z - n_node.z)
                    heapq.heappush(open_heap, (tentative_g + h, neighbor))

        path_ids: List[str] = []
        curr = goal_id
        while curr in came_from:
            path_ids.append(curr)
            curr = came_from[curr]
        path_ids.append(start_id)
        path_ids.reverse()

        waypoints = [
            {
                "id": nid,
                "x": round(self.nodes[nid].x, 2),
                "z": round(self.nodes[nid].z, 2),
                "district": self.nodes[nid].district,
            }
            for nid in path_ids
        ]

        return {
            "start_node": start_id,
            "goal_node": goal_id,
            "total_distance_m": round(g_score.get(goal_id, 0.0), 2),
            "waypoints": waypoints,
        }


def compute_police_intercept_vector(
    player_pos: Tuple[float, float],
    player_vel: Tuple[float, float],
    unit_pos: Tuple[float, float],
    wanted_stars: int,
) -> Dict[str, object]:
    """
    Computes 1-to-5 Star police interception heading, PIT maneuver impulse,
    and spike-strip roadblock projection along the player's heading vector.
    """
    px, pz = player_pos
    vx, vz = player_vel
    ux, uz = unit_pos

    lead_time = 0.65 + 0.25 * min(max(wanted_stars, 1), 5)
    target_x = px + vx * lead_time
    target_z = pz + vz * lead_time

    dx = target_x - ux
    dz = target_z - uz
    dist = max(math.hypot(dx, dz), 0.001)

    tactic = "FOLLOW_SIREN"
    pit_impulse = 0.0
    if wanted_stars >= 2 and dist < 14.0:
        tactic = "PIT_MANEUVER"
        pit_impulse = 4200.0 * min(wanted_stars, 4)
    elif wanted_stars >= 3 and dist > 45.0:
        tactic = "ROADBLOCK_SPIKE_STRIP"

    return {
        "heading_x": round(dx / dist, 4),
        "heading_z": round(dz / dist, 4),
        "distance_m": round(dist, 2),
        "tactic": tactic,
        "pit_impulse_ns": round(pit_impulse, 1),
        "roadblock_pos": [round(px + vx * 3.5, 2), round(pz + vz * 3.5, 2)],
    }


def verify_stunt_jump_parabola(
    launch_speed_mph: float,
    ramp_angle_deg: float,
    gravity_m_s2: float = 9.81,
) -> Dict[str, float]:
    """
    Verifies ballistic stunt jump range d = (v0^2 * sin(2*theta)) / g
    and computes cash bonus for Vice-Horizon leaderboards.
    """
    v0_ms = max(launch_speed_mph, 0.0) * 0.44704
    theta_rad = math.radians(max(min(ramp_angle_deg, 75.0), 5.0))
    g = max(gravity_m_s2, 1.0)

    distance_m = (v0_ms ** 2) * math.sin(2.0 * theta_rad) / g
    peak_height_m = (v0_ms ** 2) * (math.sin(theta_rad) ** 2) / (2.0 * g)
    airtime_s = (2.0 * v0_ms * math.sin(theta_rad)) / g
    cash_bonus = round(distance_m * 18.5 + (500.0 if launch_speed_mph >= 140.0 else 0.0), 0)

    return {
        "launch_speed_mph": round(launch_speed_mph, 2),
        "distance_m": round(distance_m, 2),
        "peak_height_m": round(peak_height_m, 2),
        "airtime_s": round(airtime_s, 2),
        "cash_bonus": cash_bonus,
    }
