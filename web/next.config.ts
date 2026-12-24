import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const nextConfig: NextConfig = {
  devIndicators: false,
  // The shared activity screens are TypeScript source, compiled here.
  transpilePackages: ['@kalantar-bahai/activity-ui'],
  agentRules: false, // or `next dev` writes an AGENTS.md here
};

export default createNextIntlPlugin('./src/i18n/request.ts')(nextConfig);
