import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import {fileURLToPath} from 'node:url'

const here=p=>fileURLToPath(new URL(p,import.meta.url))
export default defineConfig({
  base:'./',
  plugins:[react(),tailwindcss()],
  // `product` is the real app. The prototype runs its modules, never a copy.
  resolve:{alias:{'@':here('./src'),product:here('../app')},dedupe:['react','react-dom']},
  server:{fs:{allow:[here('..')]}},
  build:{outDir:'dist',target:'es2022',chunkSizeWarningLimit:2000,modulePreload:false,assetsInlineLimit:0}
})
