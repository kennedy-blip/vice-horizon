// viceCityPbrWorld.glsl — VICE-HORIZON: OPEN WORLD WebGL2 PBR Fragment Shader
// 60 FPS Golden-Magenta Sunset / Neon Midnight Sky, Schlick Fresnel Wet-Asphalt Reflections,
// Gerstner Ocean Waves, Volumetric Headlights, Underglow Neon & Art-Deco Building Glow
#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vNormal;
in vec3 vColor;
in vec2 vUv;
in float vMaterialId; // 0: Road/Asphalt, 1: Building, 2: Ocean, 3: Vehicle, 4: Foliage/Prop, 5: Neon/Emissive

uniform vec3 uCameraPos;
uniform float uTime;
uniform float uTimeOfDay;     // 0.0 (Midnight) -> 0.5 (Noon) -> 0.78 (Golden Sunset)
uniform float uRainIntensity; // 0.0 (Clear) -> 1.0 (Neon Rainstorm)
uniform float uEcoMode;       // 0.0 (Full PBR) -> 1.0 (Eco-Glass 60 FPS)
uniform vec3 uHeadlightPos;
uniform vec3 uHeadlightDir;
uniform vec3 uUnderglowColor;
uniform float uSirenFlash;    // -1..1 red/blue police strobe

out vec4 fragColor;

float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
}

float schlickFresnel(float cosTheta, float F0) {
    return F0 + (1.0 - F0) * pow(clamp(1.0 - cosTheta, 0.0, 1.0), 5.0);
}

vec3 computeSkyColor(vec3 dir, float tod) {
    float sunsetFactor = exp(-pow((tod - 0.78) * 6.0, 2.0));
    float dayFactor = smoothstep(0.22, 0.45, tod) * (1.0 - smoothstep(0.68, 0.88, tod));
    float nightFactor = 1.0 - max(dayFactor, sunsetFactor);

    vec3 horizonNight = vec3(0.11, 0.04, 0.20);
    vec3 zenithNight  = vec3(0.02, 0.01, 0.06);

    vec3 horizonSunset = vec3(1.00, 0.32, 0.52);
    vec3 zenithSunset  = vec3(0.16, 0.06, 0.28);

    vec3 horizonDay = vec3(0.55, 0.86, 0.98);
    vec3 zenithDay  = vec3(0.14, 0.48, 0.88);

    vec3 horizon = horizonNight * nightFactor + horizonSunset * sunsetFactor + horizonDay * dayFactor;
    vec3 zenith  = zenithNight  * nightFactor + zenithSunset  * sunsetFactor + zenithDay  * dayFactor;

    float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
    return mix(horizon, zenith, pow(h, 0.65));
}

void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(uCameraPos - vWorldPos);
    vec3 sunDir = normalize(vec3(0.65, sin(uTimeOfDay * 6.28318 - 1.57) * 0.6 + 0.22, -0.55));

    float NdotL = max(dot(N, sunDir), 0.0);
    float NdotV = max(dot(N, V), 0.001);

    vec3 skyCol = computeSkyColor(reflect(-V, N), uTimeOfDay);
    vec3 sunColor = mix(vec3(1.0, 0.42, 0.35), vec3(1.0, 0.94, 0.84), smoothstep(0.25, 0.5, uTimeOfDay));
    vec3 ambient = mix(vec3(0.14, 0.08, 0.24), vec3(0.32, 0.36, 0.45), smoothstep(0.25, 0.5, uTimeOfDay));

    vec3 baseColor = vColor;
    vec3 finalCol = baseColor * (ambient + sunColor * NdotL * 0.92);

    // Material 0: Wet Asphalt with Schlick Fresnel Puddle Reflections & Neon Mirroring
    if (vMaterialId < 0.5) {
        float puddleNoise = sin(vWorldPos.x * 0.14) * cos(vWorldPos.z * 0.14) * 0.5 + 0.5;
        float wetness = clamp(0.32 + uRainIntensity * 0.65 + puddleNoise * 0.25, 0.0, 1.0);
        float F = schlickFresnel(NdotV, 0.04 + wetness * 0.22);

        // Simulated neon hotel reflection streaks along wet boulevards
        float neonBand = sin(vWorldPos.z * 0.18 + uTime * 0.4) * 0.5 + 0.5;
        vec3 neonRefl = mix(vec3(1.0, 0.16, 0.52), vec3(0.0, 0.94, 1.0), neonBand);
        vec3 roadRefl = mix(skyCol, neonRefl, 0.48 * wetness);

        finalCol = mix(finalCol, roadRefl, F * wetness * (1.0 - uEcoMode * 0.55));

        // Volumetric Headlight Cone on Asphalt
        vec3 toFrag = vWorldPos - uHeadlightPos;
        float dist = length(toFrag);
        if (dist < 42.0) {
            float cone = max(dot(normalize(toFrag), normalize(uHeadlightDir)), 0.0);
            float beam = pow(cone, 6.0) * (1.0 - dist / 42.0);
            finalCol += vec3(1.0, 0.96, 0.85) * beam * 0.72;
        }

        // Chassis Underglow Pool
        float underDist = length(vWorldPos.xz - uHeadlightPos.xz);
        if (underDist < 5.5) {
            finalCol += uUnderglowColor * (1.0 - underDist / 5.5) * 0.65;
        }
    }
    // Material 1: Art-Deco & Downtown Skyscrapers with Procedural Lit Windows
    else if (vMaterialId < 1.5) {
        vec2 winGrid = fract(vec2(vWorldPos.x + vWorldPos.z, vWorldPos.y) * 0.35);
        float isWindow = step(0.18, winGrid.x) * step(winGrid.x, 0.82) * step(0.22, winGrid.y) * step(winGrid.y, 0.78);
        float cellRand = hash21(floor(vec2(vWorldPos.x + vWorldPos.z, vWorldPos.y) * 0.35));
        float lit = step(0.42, cellRand) * isWindow;
        vec3 winColor = mix(vec3(1.0, 0.82, 0.48), vec3(0.0, 0.92, 1.0), step(0.75, cellRand));
        finalCol += winColor * lit * 0.55;
    }
    // Material 2: Gerstner Tropical Bay Ocean Water
    else if (vMaterialId < 2.5) {
        float waveSpec = pow(max(dot(reflect(-sunDir, N), V), 0.0), 48.0);
        float F = schlickFresnel(NdotV, 0.03);
        vec3 deepWater = vec3(0.02, 0.14, 0.24);
        vec3 shallowFoam = vec3(0.0, 0.82, 0.92);
        vec3 waterBase = mix(deepWater, shallowFoam, clamp(sin(vWorldPos.x * 0.1 + uTime) * 0.3 + 0.3, 0.0, 1.0));
        finalCol = mix(waterBase, skyCol, F * 0.78) + sunColor * waveSpec * 1.1;
    }
    // Material 3: Glossy Clearcoat Vehicle Body
    else if (vMaterialId < 3.5) {
        float F = schlickFresnel(NdotV, 0.08);
        vec3 H = normalize(sunDir + V);
        float spec = pow(max(dot(N, H), 0.0), 64.0);
        finalCol = mix(finalCol, skyCol, F * 0.42) + sunColor * spec * 0.85;
    }
    // Material 5: Pure Emissive Neon Signs & Taillights
    else if (vMaterialId > 4.5) {
        finalCol = baseColor * 1.65;
    }

    // Police Red/Blue Strobe Reflection across nearby surfaces
    if (abs(uSirenFlash) > 0.05) {
        float strobeDist = length(vWorldPos.xz - uHeadlightPos.xz);
        if (strobeDist < 36.0) {
            vec3 sirenCol = uSirenFlash > 0.0 ? vec3(1.0, 0.08, 0.22) : vec3(0.06, 0.42, 1.0);
            finalCol += sirenCol * (1.0 - strobeDist / 36.0) * abs(uSirenFlash) * 0.45;
        }
    }

    // Distance Atmospheric Haze (Golden-Magenta Sunset / Coastal Fog)
    float camDist = length(uCameraPos - vWorldPos);
    float fogDensity = 0.0022 + uRainIntensity * 0.0018;
    float fogFactor = 1.0 - exp(-pow(camDist * fogDensity, 1.45));
    vec3 fogCol = computeSkyColor(vec3(0.0, 0.05, 1.0), uTimeOfDay);
    finalCol = mix(finalCol, fogCol, clamp(fogFactor, 0.0, 0.88));

    // Filmic ACES-like tone curve
    finalCol = (finalCol * (2.51 * finalCol + 0.03)) / (finalCol * (2.43 * finalCol + 0.59) + 0.14);
    fragColor = vec4(clamp(finalCol, 0.0, 1.0), 1.0);
}
