import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from "@tailwindcss/vite";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // In api mode the page calls /api on Vite's own address, and Vite passes the call to the ASP.NET backend.
    // Page and API then share one origin, so the refresh cookie works without CORS. Start the backend with
    // the "http" launch profile: the "https" one redirects to port 7023, and the proxy does not follow that.
    proxy: {
      '/api': 'http://localhost:5207',
    },
  },
  // The tests check the API modules against the mock handlers, so they must not take api mode from a local .env.
  test: {
    env: { VITE_API_MODE: 'mock' },
  },
})