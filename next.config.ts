import type { NextConfig } from 'next';

// NEXT_DIST_DIR permite rodar um segundo `next dev` na mesma pasta (ex.: outra porta). Em produção fica `.next`.
const config: NextConfig = { output: 'standalone', distDir: process.env.NEXT_DIST_DIR || '.next' };
export default config;
