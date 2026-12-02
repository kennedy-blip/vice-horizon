"""
vehicle_dynamics_solver.py — Pacejka Drift Physics, Weight Transfer,
Gerstner Ocean Wave Buoyancy & Helicopter Rotor Aerodynamics.
Python 3.12 backend solver synchronized with src/lib/engines/gtaVehicleRagdollPhysics.js.
"""

from __future__ import annotations

import math
from typing import Dict


def solve_pacejka_drift_step(
    mass_kg: float,
    wheelbase_m: float,
    cog_height_m: float,
    longitudinal_accel_ms2: float,
    slip_angle_rad: float,
    handbrake: bool = False,
) -> Dict[str, float]:
    """
    4-Wheel Weight Transfer & Pacejka Magic Formula lateral tire force:
      Fz_front/rear = 0.5 * m * g -/+ (h_CoG / L) * m * a_x
      Fy(alpha) = D * sin(C * atan(B * alpha))
    """
    g = 9.81
    weight_transfer = (cog_height_m / max(wheelbase_m, 1.5)) * mass_kg * longitudinal_accel_ms2
    fz_front = max(0.5 * mass_kg * g - weight_transfer, 250.0)
    fz_rear = max(0.5 * mass_kg * g + weight_transfer, 250.0)

    B = 7.2 if not handbrake else 4.1
    C = 1.65
    mu_peak = 1.18 if not handbrake else 0.62
    D = mu_peak * fz_rear

    fy_lateral = D * math.sin(C * math.atan(B * slip_angle_rad))
    drift_score_rate = abs(math.degrees(slip_angle_rad)) * (12.0 if handbrake else 6.5)

    return {
        "fz_front_n": round(fz_front, 2),
        "fz_rear_n": round(fz_rear, 2),
        "fy_lateral_n": round(fy_lateral, 2),
        "drift_score_rate": round(drift_score_rate, 2),
    }


def solve_gerstner_boat_buoyancy(
    x: float,
    z: float,
    time_s: float,
    boat_y: float,
    hull_mass_kg: float = 2400.0,
) -> Dict[str, float]:
    """
    Evaluates multi-wave Gerstner ocean heightfield H(x, z, t) = sum(Ai * sin(ki . x - wi * t))
    and Archimedes upward buoyancy force for the Marina Jet 42 Speedboat.
    """
    waves = (
        (0.42, 0.08, 0.05, 1.35),
        (0.24, -0.05, 0.11, 1.85),
        (0.15, 0.13, -0.07, 2.40),
    )
    wave_height = 0.0
    slope_x = 0.0
    slope_z = 0.0
    for amp, kx, kz, omega in waves:
        phase = kx * x + kz * z - omega * time_s
        wave_height += amp * math.sin(phase)
        slope_x += amp * kx * math.cos(phase)
        slope_z += amp * kz * math.cos(phase)

    submersion = max(wave_height - boat_y, 0.0)
    rho_seawater = 1025.0
    displaced_vol = min(submersion * 4.8, 8.5)
    buoyancy_force = rho_seawater * displaced_vol * 9.81
    net_vertical_accel = (buoyancy_force - hull_mass_kg * 9.81) / max(hull_mass_kg, 500.0)

    return {
        "wave_height_m": round(wave_height, 3),
        "pitch_slope": round(slope_z, 4),
        "roll_slope": round(slope_x, 4),
        "buoyancy_force_n": round(buoyancy_force, 2),
        "net_vertical_accel_ms2": round(net_vertical_accel, 3),
    }


def solve_helicopter_rotor_lift(
    collective_0_to_1: float,
    rotor_radius_m: float = 5.4,
    rotor_omega_rad_s: float = 34.0,
    air_density_kg_m3: float = 1.225,
    chopper_mass_kg: float = 2850.0,
) -> Dict[str, float]:
    """
    Helicopter collective rotor thrust:
      T_rotor = C_T * rho * A * (Omega * R)^2
    """
    c_t = 0.0045 + 0.0115 * max(min(collective_0_to_1, 1.0), 0.0)
    disk_area = math.pi * (rotor_radius_m ** 2)
    tip_speed = rotor_omega_rad_s * rotor_radius_m
    thrust_n = c_t * air_density_kg_m3 * disk_area * (tip_speed ** 2)
    weight_n = chopper_mass_kg * 9.81
    vertical_accel = (thrust_n - weight_n) / max(chopper_mass_kg, 500.0)

    return {
        "rotor_thrust_n": round(thrust_n, 2),
        "weight_n": round(weight_n, 2),
        "vertical_accel_ms2": round(vertical_accel, 3),
        "hover_ratio": round(thrust_n / max(weight_n, 1.0), 3),
    }
