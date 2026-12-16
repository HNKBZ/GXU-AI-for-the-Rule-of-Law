import { defineConfig, loadEnv } from 'vite'
import uni from '@dcloudio/vite-plugin-uni'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, __dirname, '')
  return {
    plugins: [uni()],
    // 兼容较旧的手机系统。
    build: { target: 'es2015' },
    esbuild: { target: 'es2015' },
    server: {
      host: '127.0.0.1',
      port: 5174,
      strictPort: true,
      proxy: { '/api': env.API_TARGET || 'http://127.0.0.1:3000' },
    },
  }
})
