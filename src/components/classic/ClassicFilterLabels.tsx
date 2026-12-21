export default function ClassicFilterLabels({
    groupLabel,
    genLabel,
}: {
    groupLabel: string
    genLabel: string | null
}) {
    return (
        <div className='mt-1 flex flex-wrap items-center justify-center gap-2'>
            <p className='bg-pink-300 px-2 py-0.5 text-sm font-bold text-pink-600'>
                {groupLabel}
            </p>
            {genLabel ? (
                <p className='bg-pink-600 px-2 py-0.5 text-sm font-bold text-white'>
                    {genLabel}
                </p>
            ) : null}
        </div>
    )
}
