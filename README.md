# 🌴 VICE-HORIZON: OPEN WORLD

60 FPS WebGL2 3D Neon-Sunset Coastal Metropolis Open-World Action & Driving Sandbox engineered with **Champion Stack A (0.0% TypeScript)**:

- **Svelte 4 (Pure JS)** — Full-bleed GTA-style HUD, Circular 3D GPS Radar Minimap, Vice Customs Garage, VicePhone OS, Vice-FM Radio Wheel, Director Mode, Mobile APK Touch HUD, APK Download Hub, and Polyglot Inspector.
- **Pure ES2024 JavaScript** — 60 FPS WebGL2 3D open-world city renderer, multi-vehicle physics (Supercars, Drift Muscle, Police Cruisers, Street Bikes, Gerstner Speedboats, Helicopters), A* GPS pathfinder, 5-star police pursuit AI, procedural Web Audio FM radio, and 5-store IndexedDB vault.
- **Python 3.12 (Vercel Serverless)** — `api/vice_world_api.py`, `python_vice/city_traffic_astar.py`, and `python_vice/vehicle_dynamics_solver.py`.
- **Native Android Kotlin (Capacitor)** — `ViceGyroControllerPlugin.kt` (200 Hz IMU) and `ViceTactileHapticPlugin.kt` (waveform haptics).
- **GLSL ES 3.00** — `viceCityPbrWorld.glsl` (sunset/24h sky, Schlick Fresnel wet-asphalt reflections, Gerstner ocean waves, volumetric headlights, police strobe reflections) and `viceGlassUnderlay.glsl`.
- **CSS** — `src/app.css` (Vice-Glass HUD, 4 visual themes, and Eco-Glass 60 FPS mobile mode).

## Controls
- `W A S D` / Arrow Keys: Walk, Drive, Boat, or Fly
- `F` or `Enter`: Enter / Exit any nearby Vehicle (Car, Bike, Boat, Helicopter)
- `Spacebar`: Handbrake Drift (car) / Jump (on foot) / Collective Lift (helicopter)
- `Left Shift`: Nitrous Boost / Sprint
- `V`: Cycle 5 Camera Modes
- `R`: Open Vice-FM Radio Wheel | `P`: Open VicePhone | `H`: Horn / Police Siren
- Click anywhere on the Circular GPS Radar Minimap to set a Purple A* GPS Route.

## Quick Start
```bash
npm install
npm run dev
```
