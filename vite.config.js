import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // đường dẫn tương đối: đặt thư mục dist ở đâu cũng chạy được
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
});
