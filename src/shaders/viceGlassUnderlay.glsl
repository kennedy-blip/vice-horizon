#version 300 es
// viceGlassUnderlay.glsl — Ambient Vice Neon Specular Glass Underlay Shader
precision mediump float;

in vec2 vUv;
uniform float uTime;
uniform vec2 uPointer;
uniform vec3 uAccentA;
uniform vec3 uAccentB;

out vec4 fragColor;

void main() {
    vec2 uv = vUv;
    float waveA = sin(uv.x * 5.0 + uTime * 0.6) * cos(uv.y * 4.0 - uTime * 0.4);
    float waveB = sin((uv.x + uv.y) * 6.0 - uTime * 0.8);
    float pointerGlow = exp(-length(uv - uPointer) * 4.2);

    vec3 col = mix(uAccentA, uAccentB, 0.5 + 0.5 * waveA);
    col += vec3(1.0, 0.85, 0.95) * pointerGlow * 0.28;
    col *= 0.14 + 0.08 * waveB;

    fragColor = vec4(col, 0.35);
}
