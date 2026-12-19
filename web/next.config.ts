import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const nextConfig: NextConfig = {
  devIndicators: false,
  agentRules: false, // or `next dev` writes an AGENTS.md here
};

export default createNextIntlPlugin('./src/i18n/request.ts')(nextConfig);
