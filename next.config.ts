import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
    images: {
        remotePatterns: [
            {
                protocol: 'https',
                hostname: 'elbiqmbschvswaahfxib.supabase.co',
            },
            {
                protocol: 'https',
                hostname: 'cmxamdnyfovgoikbxunk.supabase.co',
            },
            {
                protocol: 'https',
                hostname: 'lh3.googleusercontent.com',
            },
            {
                protocol: 'https',
                hostname: 'images.idolguessr.fun',
            },
            {
                protocol: 'https',
                hostname: 'images-dev.idolguessr.fun',
            },
        ],
    },
}

export default nextConfig
