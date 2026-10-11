import type { NextConfig } from 'next';

// Todas las imágenes del sistema son locales (apps/web/public): no hace falta autorizar hosts remotos.
const nextConfig: NextConfig = {
  experimental: {
    optimizePackageImports: ['lucide-react', 'recharts'],
  },
};

export default nextConfig;
