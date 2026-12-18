'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import {
    getActiveSurvey,
    respondToSurvey,
    type ActiveSurvey,
    type SurveySource,
} from '@/lib/supabase'
import { hasSeenSurvey, markSurveySeen } from '@/utils/surveyStorage'

const OPEN_DELAY_MS = 280

export function usePostGameSurvey(finished: boolean, source: SurveySource) {
    const [survey, setSurvey] = useState<ActiveSurvey | null>(null)
    const [open, setOpen] = useState(false)
    const surveyRef = useRef<ActiveSurvey | null>(null)
    const pendingOpen = useRef(false)
    const settled = useRef(false)
    const handled = useRef(false)
    const continuation = useRef<(() => void) | null>(null)
    const timer = useRef<number | null>(null)
    const afterTimer = useRef<number | null>(null)

    const runContinuation = useCallback(() => {
        const next = continuation.current
        continuation.current = null
        next?.()
    }, [])

    const queueOpen = useCallback(() => {
        if (handled.current || timer.current != null || !surveyRef.current) return
        timer.current = window.setTimeout(() => {
            timer.current = null
            if (!handled.current && surveyRef.current) setOpen(true)
        }, OPEN_DELAY_MS)
    }, [])

    useEffect(() => {
        if (!finished) return
        let cancel = false
        settled.current = false
        getActiveSurvey()
            .then((active) => {
                if (cancel) return
                settled.current = true
                if (handled.current || !active || hasSeenSurvey(active.id)) {
                    if (pendingOpen.current) runContinuation()
                    return
                }
                surveyRef.current = active
                setSurvey(active)
                if (pendingOpen.current) queueOpen()
            })
            .catch((error) => {
                console.error('get_active_survey', error)
                if (cancel) return
                settled.current = true
                if (pendingOpen.current) runContinuation()
            })
        return () => {
            cancel = true
        }
    }, [finished, queueOpen, runContinuation])

    useEffect(() => {
        return () => {
            if (timer.current != null) window.clearTimeout(timer.current)
            if (afterTimer.current != null) window.clearTimeout(afterTimer.current)
        }
    }, [])

    const onResultModalClosed = useCallback(
        (next?: () => void) => {
            pendingOpen.current = true
            if (next) continuation.current = next
            if (surveyRef.current && !handled.current) {
                queueOpen()
                return
            }
            if (settled.current || handled.current) runContinuation()
        },
        [queueOpen, runContinuation]
    )

    const finish = useCallback(
        (answer: { optionId: string | null; otherText: string | null }) => {
            const current = surveyRef.current
            if (!current || handled.current) return Promise.resolve(false)
            handled.current = true
            markSurveySeen(current.id)
            return respondToSurvey(current.id, source, answer)
                .then(() => true)
                .catch((error) => {
                    console.error('respond_to_survey', error)
                    return false
                })
        },
        [source]
    )

    const dismiss = useCallback(() => {
        setOpen(false)
        void finish({ optionId: null, otherText: null })
        if (afterTimer.current != null) window.clearTimeout(afterTimer.current)
        afterTimer.current = window.setTimeout(() => {
            afterTimer.current = null
            runContinuation()
        }, OPEN_DELAY_MS)
    }, [finish, runContinuation])

    const submit = useCallback(
        (answer: { optionId: string | null; otherText: string | null }) => finish(answer),
        [finish]
    )

    const close = useCallback(() => setOpen(false), [])

    return { survey, open, onResultModalClosed, dismiss, submit, close }
}
