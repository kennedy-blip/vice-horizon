"""
api/vice_world_api.py — Vercel Python 3.12 Serverless Function
Provides A* GPS routing, 5-Star Police Interception, Stunt Parabola Verification,
Pacejka/Gerstner/Rotor physics verification, and Offline Sync Leaderboard endpoints.
"""

from __future__ import annotations

import json
import time
from http.server import BaseHTTPRequestHandler
from urllib.parse import parse_qs, urlparse

from python_vice.city_traffic_astar import (
    ViceRoadGraph,
    compute_police_intercept_vector,
    verify_stunt_jump_parabola,
)
from python_vice.vehicle_dynamics_solver import (
    solve_gerstner_boat_buoyancy,
    solve_helicopter_rotor_lift,
    solve_pacejka_drift_step,
)

ROAD_GRAPH = ViceRoadGraph(grid_size=9, spacing=80.0)


class handler(BaseHTTPRequestHandler):
    def _send_json(self, payload: dict, status: int = 200) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self) -> None:
        self._send_json({"ok": True}, 200)

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        params = parse_qs(parsed.query)
        action = params.get("action", ["health"])[0]

        if action == "gps":
            sx = float(params.get("sx", ["0"])[0])
            sz = float(params.get("sz", ["0"])[0])
            gx = float(params.get("gx", ["160"])[0])
            gz = float(params.get("gz", ["-160"])[0])
            route = ROAD_GRAPH.astar_route((sx, sz), (gx, gz))
            self._send_json({"engine": "python-3.12-astar", "route": route})
            return

        if action == "stunt":
            speed = float(params.get("speed", ["145"])[0])
            angle = float(params.get("angle", ["24"])[0])
            gravity = float(params.get("gravity", ["9.81"])[0])
            result = verify_stunt_jump_parabola(speed, angle, gravity)
            self._send_json({"engine": "python-3.12-ballistics", "stunt": result})
            return

        self._send_json(
            {
                "service": "VICE-HORIZON: OPEN WORLD Python 3.12 API",
                "status": "ONLINE",
                "timestamp": int(time.time()),
                "districts": 4,
                "road_nodes": len(ROAD_GRAPH.nodes),
            }
        )

    def do_POST(self) -> None:
        length = int(self.headers.get("Content-Length", "0"))
        raw = self.rfile.read(length) if length > 0 else b"{}"
        try:
            data = json.loads(raw.decode("utf-8"))
        except json.JSONDecodeError:
            self._send_json({"error": "Invalid JSON payload"}, 400)
            return

        action = data.get("action", "sync")

        if action == "police_intercept":
            res = compute_police_intercept_vector(
                tuple(data.get("player_pos", [0.0, 0.0])),
                tuple(data.get("player_vel", [0.0, 0.0])),
                tuple(data.get("unit_pos", [40.0, 40.0])),
                int(data.get("wanted_stars", 2)),
            )
            self._send_json({"engine": "python-3.12-pursuit", "intercept": res})
            return

        if action == "physics_benchmark":
            t0 = time.perf_counter()
            drift = solve_pacejka_drift_step(1520.0, 2.75, 0.48, 6.2, 0.32, True)
            boat = solve_gerstner_boat_buoyancy(180.0, 45.0, time.time() % 100.0, 0.1)
            heli = solve_helicopter_rotor_lift(0.68)
            elapsed_ms = (time.perf_counter() - t0) * 1000.0
            self._send_json(
                {
                    "engine": "python-3.12-dynamics",
                    "elapsed_ms": round(elapsed_ms, 3),
                    "drift": drift,
                    "boat": boat,
                    "helicopter": heli,
                }
            )
            return

        self._send_json(
            {
                "status": "SYNCED",
                "received_items": len(data.get("queue", [])),
                "server_time": int(time.time()),
            }
        )
