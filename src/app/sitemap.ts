import { MetadataRoute } from 'next'
import { isEncoreModeEnabled } from '@/lib/music'

export default function sitemap(): MetadataRoute.Sitemap {
    const baseUrl = 'https://idolguessr.fun'

    return [
        {
            url: baseUrl,
            lastModified: new Date(),
        },
        {
            url: `${baseUrl}/visual`,
            lastModified: new Date(),
        },
        {
            url: `${baseUrl}/visual/infinite`,
            lastModified: new Date(),
        },
        {
            url: `${baseUrl}/hangul`,
            lastModified: new Date(),
        },
        {
            url: `${baseUrl}/classic`,
            lastModified: new Date(),
        },
        {
            url: `${baseUrl}/classic/infinite`,
            lastModified: new Date(),
        },
        ...(isEncoreModeEnabled()
            ? [
                  {
                      url: `${baseUrl}/encore`,
                      lastModified: new Date(),
                  },
                  {
                      url: `${baseUrl}/encore/top-100`,
                      lastModified: new Date(),
                  },
              ]
            : []),
        {
            url: `${baseUrl}/challenge`,
            lastModified: new Date(),
        },
        {
            url: `${baseUrl}/duels`,
            lastModified: new Date(),
        },
        {
            url: `${baseUrl}/leaderboard`,
            lastModified: new Date(),
        },
        {
            url: `${baseUrl}/profile`,
            lastModified: new Date(),
        },
    ]
}
