import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

/**
 * Custom raw GLSL shader loader plugin for Vite (Pure ES2024 JS)
 */
function glslRawLoader() {
	return {
		name: 'vice-glsl-raw-loader',
		transform(src, id) {
			if (id.endsWith('.glsl') || id.endsWith('.vert') || id.endsWith('.frag')) {
				return {
					code: `export default ${JSON.stringify(src)};`,
					map: null
				};
			}
		}
	};
}

export default defineConfig({
	plugins: [glslRawLoader(), sveltekit()],
	server: {
		host: '0.0.0.0',
		port: 5173,
		strictPort: false,
		allowedHosts: true
	},
	preview: {
		host: '0.0.0.0',
		port: 4173,
		allowedHosts: true
	},
	assetsInclude: ['**/*.apk']
});
