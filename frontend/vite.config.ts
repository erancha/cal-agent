import react from '@vitejs/plugin-react'
import { defineConfig, type ServerOptions } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// The agent's origin and the folder to build into differ per card agent, so they come from the
// environment rather than this file, which every card agent shares byte for byte.
function required(name: string, what: string): string {
  const value = process.env[name]
  if (value === undefined || value === '') throw new Error(`${name} is not set; set it to ${what}`)
  return value
}

const PAGE_FOLDER = 'the folder the server serves the page from'

// The development server sends the API to the agent running on this machine.
function devServer(): ServerOptions {
  const agent = required('AGENT_ORIGIN', "the agent's edge, http://localhost:<EDGE_HOST_PORT>")
  return { proxy: { '/api': agent } }
}

export default defineConfig(({ command }) => ({
  plugins: [react(), viteSingleFile()],
  server: command === 'serve' ? devServer() : undefined,
  build: {
    outDir: command === 'build' ? required('PAGE_OUT_DIR', PAGE_FOLDER) : undefined,
    emptyOutDir: true,
    rollupOptions: { input: 'statements.html' },
  },
}))
