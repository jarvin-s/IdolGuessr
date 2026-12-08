export default function MaskIcon({
    src,
    size = 24,
}: {
    src: string
    size?: number
}) {
    return (
        <span
            aria-hidden
            className='inline-block bg-current mask-contain mask-center mask-no-repeat'
            style={{
                width: size,
                height: size,
                maskImage: `url(${src})`,
                WebkitMaskImage: `url(${src})`,
            }}
        />
    )
}
