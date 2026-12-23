import Script from 'next/script'

export default function MonetizedLayout({
    children,
}: Readonly<{
    children: React.ReactNode
}>) {
    return (
        <>
            {children}
            <Script
                async
                src='https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-3110655702437586'
                crossOrigin='anonymous'
                strategy='afterInteractive'
            />
        </>
    )
}
