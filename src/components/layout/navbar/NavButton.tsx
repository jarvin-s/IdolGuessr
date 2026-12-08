import type { ComponentProps } from 'react'

export const navButtonClass =
    'cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-600'

export default function NavButton({
    className = '',
    type = 'button',
    ...props
}: ComponentProps<'button'>) {
    return (
        <button
            type={type}
            className={`${navButtonClass} ${className}`}
            {...props}
        />
    )
}
