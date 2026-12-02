// Bundles the renderer scripts (they import trystero from node_modules).
import { build } from 'esbuild'

await build({
  entryPoints: {
    main: 'src/renderer/main.js',
    viewer: 'src/renderer/viewer.js'
  },
  outdir: 'src/renderer/dist',
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: 'chrome130',
  minify: process.env.NODE_ENV === 'production',
  sourcemap: process.env.NODE_ENV !== 'production',
  logLevel: 'info'
})
