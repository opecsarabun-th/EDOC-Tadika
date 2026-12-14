import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig({
  // base แบบ relative ทำให้ deploy ได้ทั้ง https://<user>.github.io/<repo>/ และโดเมนของตัวเอง
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    // คัดลอก src/assets ไปที่ dist/src/assets เพื่อให้ path รูปที่ถูกอ้างด้วยสตริง (เช่นรูปเริ่มต้นของข่าว/กิจกรรม) ใช้งานได้หลัง build
    {
      name: 'copy-unbundled-src-assets',
      apply: 'build',
      closeBundle(error?: Error): void {
        if (error) return;
        const distDir = path.resolve(__dirname, 'dist');
        const srcAssets = path.resolve(__dirname, 'src/assets');
        if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
          fs.cpSync(srcAssets, path.resolve(distDir, 'src/assets'), {recursive: true, force: true});
        }
        // GitHub Pages: ปิดการประมวลผล Jekyll
        fs.writeFileSync(path.resolve(distDir, '.nojekyll'), '');
      },
    },
  ],
  resolve: {
    alias: {'@': path.resolve(__dirname, '.')},
  },
});
