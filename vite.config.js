import { resolve } from 'node:path';
import { defineConfig } from 'vite';

const page = p => resolve(import.meta.dirname, p);

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        home: page('index.html'),
        services: page('services.html'),
        book: page('book.html'),
        booking: page('booking.html'),
        admin: page('admin/index.html'),
      },
    },
  },
});
