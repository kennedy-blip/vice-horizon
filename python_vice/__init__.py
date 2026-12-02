"""
python_vice — Vice-Horizon: Open World Python 3.12 Simulation & Pathfinding Package.
Paired with a 100% synchronized ES2024 JS mirror for locked 60 FPS online & offline play.
"""

from .city_traffic_astar import (
    ViceRoadGraph,
    compute_police_intercept_vector,
    verify_stunt_jump_parabola,
)
from .vehicle_dynamics_solver import (
    solve_pacejka_drift_step,
    solve_gerstner_boat_buoyancy,
    solve_helicopter_rotor_lift,
)

__all__ = [
    "ViceRoadGraph",
    "compute_police_intercept_vector",
    "verify_stunt_jump_parabola",
    "solve_pacejka_drift_step",
    "solve_gerstner_boat_buoyancy",
    "solve_helicopter_rotor_lift",
]
