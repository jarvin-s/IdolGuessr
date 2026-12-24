import { useEffect, useState } from 'react'
import { getActiveAnnouncement, supabase, type Announcement } from '@/lib/supabase'

let sharedChannel: ReturnType<typeof supabase.channel> | null = null
let sharedSubscribers = 0

export function useLiveAnnouncement(): Announcement | null {
    const [announcement, setAnnouncement] = useState<Announcement | null>(null)

    useEffect(() => {
        let cancelled = false
        let request = 0

        const load = async () => {
            const current = ++request
            try {
                const next = await getActiveAnnouncement()
                if (!cancelled && current === request) setAnnouncement(next)
            } catch (err) {
                console.error('Error loading announcement:', err)
                if (!cancelled && current === request) setAnnouncement(null)
            }
        }

        load()

        const { data: auth } = supabase.auth.onAuthStateChange(() => {
            void load()
        })
        
        sharedSubscribers++
        if (!sharedChannel) {
            sharedChannel = supabase
                .channel('live-announcements-shared')
                .on('postgres_changes', { event: '*', schema: 'public', table: 'announcements' }, () => {
                    load()
                })
                .subscribe((status, err) => {
                    if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
                        console.error('Announcement realtime status:', status, err ?? '')
                    }
                })
        }

        return () => {
            cancelled = true
            auth.subscription.unsubscribe()
            sharedSubscribers--
            if (sharedSubscribers === 0 && sharedChannel) {
                void supabase.removeChannel(sharedChannel)
                sharedChannel = null
            }
        }
    }, [])

    return announcement
}
