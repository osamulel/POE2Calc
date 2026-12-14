const origin = process.env.API_ORIGIN || 'http://127.0.0.1:3001'
export default {
  ...(process.env.POE_STANDALONE === '1' ? { output: 'standalone' } : {}),
  devIndicators: false,
  poweredByHeader: false,
  experimental: { cpus: 2 },
  webpack(config) {
    config.resolve.extensionAlias = { ...config.resolve.extensionAlias, '.js': ['.ts', '.tsx', '.js'] }
    return config
  },
  async rewrites() {
    return [{ source: '/api/:path*', destination: origin + '/api/:path*' }]
  },
}
