'use client'

import { useCallback, useEffect, useState } from 'react'
import localFont from 'next/font/local'
import {
    adminCreateSurvey,
    adminGetSurveyResults,
    adminListSurveys,
    adminSetActiveSurvey,
    adminUpdateSurvey,
    supabase,
    type Survey,
    type SurveyOption,
    type SurveyResults,
} from '@/lib/supabase'
import { randomId } from '@/utils/randomId'

const QUESTION_LIMIT = 300
const LABEL_LIMIT = 160
const MAX_OPTIONS = 12

const proximaNovaBold = localFont({
    src: '../../../../public/fonts/proximanova_bold.otf',
})

const emptyResults: SurveyResults = {
    option_counts: [],
    dismissed: 0,
    other_count: 0,
    other: [],
}

function blankOptions(): SurveyOption[] {
    return [
        { id: randomId(), label: '' },
        { id: randomId(), label: '' },
    ]
}

export default function AdminSurveysPage() {
    const [surveys, setSurveys] = useState<Survey[]>([])
    const [selectedId, setSelectedId] = useState<string | null>(null)
    const [results, setResults] = useState<SurveyResults>(emptyResults)
    const [editingId, setEditingId] = useState<string | null>(null)
    const [question, setQuestion] = useState('')
    const [options, setOptions] = useState<SurveyOption[]>(blankOptions)
    const [allowOther, setAllowOther] = useState(true)
    const [editCounts, setEditCounts] = useState<Record<string, number>>({})
    const [isLoading, setIsLoading] = useState(true)
    const [isSaving, setIsSaving] = useState(false)
    const [pendingId, setPendingId] = useState<string | null>(null)
    const [error, setError] = useState<string | null>(null)
    const [notice, setNotice] = useState<string | null>(null)

    const loadSurveys = useCallback(async () => {
        try {
            const rows = await adminListSurveys()
            setSurveys(rows)
            setSelectedId((current) => {
                if (current && rows.some((row) => row.id === current)) return current
                return rows.find((row) => row.is_active)?.id ?? rows[0]?.id ?? null
            })
            setError(null)
        } catch (err) {
            console.error('Error loading surveys:', err)
            setError('Could not load surveys.')
        } finally {
            setIsLoading(false)
        }
    }, [])

    const loadResults = useCallback(async (id: string) => {
        try {
            setResults(await adminGetSurveyResults(id))
        } catch (err) {
            console.error('Error loading survey results:', err)
            setError('Could not load results.')
        }
    }, [])

    useEffect(() => {
        void loadSurveys()
    }, [loadSurveys])

    useEffect(() => {
        if (!selectedId) return
        void loadResults(selectedId)
        const channel = supabase
            .channel(`admin-surveys-${randomId()}`)
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'survey_responses' },
                () => {
                    void loadResults(selectedId)
                }
            )
            .subscribe()
        return () => {
            void supabase.removeChannel(channel)
        }
    }, [loadResults, selectedId])

    const selected = surveys.find((item) => item.id === selectedId) ?? null
    const editing = surveys.find((item) => item.id === editingId) ?? null
    const trimmedQuestion = question.trim()

    const resetForm = () => {
        setEditingId(null)
        setQuestion('')
        setOptions(blankOptions())
        setAllowOther(true)
        setEditCounts({})
    }

    const startEdit = (survey: Survey) => {
        setEditingId(survey.id)
        setSelectedId(survey.id)
        setQuestion(survey.question)
        setOptions(survey.options.map((option) => ({ ...option })))
        setAllowOther(survey.allow_other)
        setNotice(null)
        setError(null)
        void adminGetSurveyResults(survey.id)
            .then((next) => {
                setResults(next)
                setEditCounts(
                    Object.fromEntries(
                        next.option_counts.map((row) => [row.option_id, row.count])
                    )
                )
            })
            .catch((err) => {
                console.error('Error loading answers before edit:', err)
            })
    }

    const updateOption = (id: string, label: string) => {
        setOptions((current) =>
            current.map((option) =>
                option.id === id ? { ...option, label: label.slice(0, LABEL_LIMIT) } : option
            )
        )
    }

    const moveOption = (index: number, direction: -1 | 1) => {
        const next = index + direction
        if (next < 0 || next >= options.length) return
        setOptions((current) => {
            const copy = [...current]
            const [item] = copy.splice(index, 1)
            copy.splice(next, 0, item)
            return copy
        })
    }

    const removeOption = async (option: SurveyOption) => {
        let count = editCounts[option.id] ?? 0
        if (editingId) {
            try {
                const next = await adminGetSurveyResults(editingId)
                count =
                    next.option_counts.find((row) => row.option_id === option.id)?.count ??
                    0
                setResults(next)
                setEditCounts(
                    Object.fromEntries(
                        next.option_counts.map((row) => [row.option_id, row.count])
                    )
                )
            } catch (err) {
                console.error('Error checking answers before remove:', err)
            }
        }
        if (count > 0) {
            const noun = count === 1 ? 'answer' : 'answers'
            const label = option.label.trim() || 'This option'
            const confirmed = window.confirm(
                `${label} already has ${count} ${noun}. Those answers stay in the results as removed. Remove it anyway?`
            )
            if (!confirmed) return
        }
        setOptions((current) => current.filter((item) => item.id !== option.id))
    }

    const save = async (event: React.FormEvent) => {
        event.preventDefault()
        const nextOptions = options.map((option) => ({
            ...option,
            label: option.label.trim(),
        }))
        if (!trimmedQuestion || trimmedQuestion.length > QUESTION_LIMIT) {
            setError('Write a question first.')
            return
        }
        if (nextOptions.length < 1 || nextOptions.some((option) => option.label.length === 0)) {
            setError('Every option needs a label.')
            return
        }
        setIsSaving(true)
        setError(null)
        setNotice(null)
        try {
            const input = {
                question: trimmedQuestion,
                options: nextOptions,
                allowOther,
            }
            if (editingId) {
                await adminUpdateSurvey(editingId, input)
                setNotice('Saved.')
            } else {
                await adminCreateSurvey(input)
                resetForm()
                setNotice('Survey created. Set it active when you want players to see it.')
            }
            await loadSurveys()
        } catch (err) {
            console.error('Error saving survey:', err)
            setError('Could not save this survey.')
        } finally {
            setIsSaving(false)
        }
    }

    const setActive = async (id: string | null) => {
        setPendingId(id ?? 'clear')
        setError(null)
        try {
            await adminSetActiveSurvey(id)
            await loadSurveys()
        } catch (err) {
            console.error('Error changing the active survey:', err)
            setError('Could not change the active survey.')
        } finally {
            setPendingId(null)
        }
    }

    return (
        <div className='mx-auto flex w-full max-w-6xl flex-col gap-6'>
            <div>
                <h1 className={`${proximaNovaBold.className} text-2xl uppercase`}>
                    Surveys
                </h1>
                <p className='mt-1 text-sm text-zinc-500'>
                    One survey can be live. Players see it after the Classic or Visual daily, then never again.
                </p>
            </div>
            <div className='grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]'>
                <form
                    onSubmit={save}
                    className='space-y-4 rounded-lg bg-white p-4 shadow-sm sm:p-6 dark:bg-zinc-900'
                >
                    <h2 className='text-sm text-gray-600 dark:text-zinc-400'>
                        {editing ? 'Editing survey' : 'New survey'}
                    </h2>
                    {editing?.is_active ? (
                        <p className='text-sm text-zinc-500'>
                            This survey is live. Players who already answered or closed it will not see it again.
                        </p>
                    ) : null}
                    <label className='block'>
                        <span className='mb-2 block text-sm text-gray-600 dark:text-zinc-400'>
                            Question
                        </span>
                        <textarea
                            value={question}
                            onChange={(event) =>
                                setQuestion(event.target.value.slice(0, QUESTION_LIMIT))
                            }
                            rows={3}
                            placeholder='Which game mode would you like to see next?'
                            className='w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-base focus:border-transparent focus:ring-2 focus:ring-black focus:outline-none dark:border-zinc-600 dark:bg-zinc-800 dark:focus:ring-zinc-300'
                        />
                        <span className='mt-1 block text-right text-xs text-gray-500 dark:text-zinc-400'>
                            {question.length}/{QUESTION_LIMIT}
                        </span>
                    </label>
                    <div className='space-y-2'>
                        <span className='block text-sm text-gray-600 dark:text-zinc-400'>
                            Options
                        </span>
                        {options.map((option, index) => (
                            <div key={option.id} className='flex items-center gap-2'>
                                <input
                                    value={option.label}
                                    onChange={(event) => updateOption(option.id, event.target.value)}
                                    placeholder={`Option ${index + 1}`}
                                    className='min-w-0 flex-1 rounded-md border border-gray-300 bg-white px-3 py-2 text-base dark:border-zinc-600 dark:bg-zinc-800'
                                />
                                <button
                                    type='button'
                                    onClick={() => moveOption(index, -1)}
                                    disabled={index === 0}
                                    className='cursor-pointer rounded-full bg-gray-100 px-2 py-1 text-xs disabled:cursor-not-allowed disabled:opacity-40 dark:bg-zinc-800'
                                    aria-label='Move option up'
                                >
                                    Up
                                </button>
                                <button
                                    type='button'
                                    onClick={() => moveOption(index, 1)}
                                    disabled={index === options.length - 1}
                                    className='cursor-pointer rounded-full bg-gray-100 px-2 py-1 text-xs disabled:cursor-not-allowed disabled:opacity-40 dark:bg-zinc-800'
                                    aria-label='Move option down'
                                >
                                    Down
                                </button>
                                <button
                                    type='button'
                                    onClick={() => void removeOption(option)}
                                    disabled={options.length <= 1}
                                    className='cursor-pointer rounded-full bg-gray-100 px-2 py-1 text-xs disabled:cursor-not-allowed disabled:opacity-40 dark:bg-zinc-800'
                                    aria-label='Remove option'
                                >
                                    Remove
                                </button>
                            </div>
                        ))}
                        <button
                            type='button'
                            onClick={() =>
                                setOptions((current) =>
                                    current.length >= MAX_OPTIONS
                                        ? current
                                        : [...current, { id: randomId(), label: '' }]
                                )
                            }
                            disabled={options.length >= MAX_OPTIONS}
                            className='cursor-pointer rounded-full bg-gray-100 px-3 py-1 text-sm disabled:cursor-not-allowed disabled:opacity-40 dark:bg-zinc-800'
                        >
                            Add option
                        </button>
                    </div>
                    <label className='flex items-center gap-2 text-sm'>
                        <input
                            type='checkbox'
                            checked={allowOther}
                            onChange={(event) => setAllowOther(event.target.checked)}
                        />
                        Allow an “Other” answer
                    </label>
                    {error && <p className='text-sm text-red-600'>{error}</p>}
                    {notice && <p className='text-sm text-zinc-500'>{notice}</p>}
                    <div className='flex flex-wrap gap-2'>
                        <button
                            type='submit'
                            disabled={isSaving || trimmedQuestion.length === 0}
                            className='cursor-pointer rounded-full bg-pink-500 px-4 py-2 font-medium text-white transition-colors hover:bg-pink-600 disabled:cursor-not-allowed disabled:bg-pink-400'
                        >
                            {isSaving
                                ? 'Saving...'
                                : editingId
                                  ? 'Save changes'
                                  : 'Create survey'}
                        </button>
                        {editingId ? (
                            <button
                                type='button'
                                onClick={resetForm}
                                className='cursor-pointer rounded-full bg-gray-200 px-4 py-2 text-sm text-gray-700 transition-colors hover:bg-gray-300 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-600'
                            >
                                Cancel
                            </button>
                        ) : null}
                    </div>
                </form>

                <div className='space-y-4'>
                    <section className='rounded-lg bg-white p-4 shadow-sm sm:p-6 dark:bg-zinc-900'>
                        <h2 className='text-sm text-gray-600 dark:text-zinc-400'>Surveys</h2>
                        {isLoading ? (
                            <p className='mt-3 text-sm text-gray-500 dark:text-zinc-400'>Loading...</p>
                        ) : surveys.length === 0 ? (
                            <p className='mt-3 text-sm text-gray-500 dark:text-zinc-400'>
                                Nothing created yet.
                            </p>
                        ) : (
                            <ul className='mt-3 space-y-3'>
                                {surveys.map((item) => (
                                    <li
                                        key={item.id}
                                        className='border-t border-gray-100 pt-3 first:border-t-0 first:pt-0 dark:border-zinc-800'
                                    >
                                        <button
                                            type='button'
                                            onClick={() => setSelectedId(item.id)}
                                            className={`w-full cursor-pointer text-left text-sm leading-relaxed break-words ${
                                                item.id === selectedId ? 'font-medium' : ''
                                            }`}
                                        >
                                            {item.question}
                                        </button>
                                        <div className='mt-2 flex flex-wrap items-center gap-2'>
                                            {item.is_active ? (
                                                <span className='rounded-full bg-pink-500 px-2 py-0.5 text-xs text-white'>
                                                    Active
                                                </span>
                                            ) : null}
                                            <button
                                                type='button'
                                                onClick={() => startEdit(item)}
                                                className='cursor-pointer rounded-full bg-gray-100 px-3 py-1 text-xs transition-colors hover:bg-gray-200 dark:bg-zinc-800 dark:hover:bg-zinc-700'
                                            >
                                                Edit
                                            </button>
                                            {item.is_active ? (
                                                <button
                                                    type='button'
                                                    onClick={() => void setActive(null)}
                                                    disabled={pendingId === 'clear'}
                                                    className='cursor-pointer rounded-full bg-gray-100 px-3 py-1 text-xs transition-colors hover:bg-gray-200 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-zinc-800 dark:hover:bg-zinc-700'
                                                >
                                                    {pendingId === 'clear' ? 'Clearing...' : 'Deactivate'}
                                                </button>
                                            ) : (
                                                <button
                                                    type='button'
                                                    onClick={() => void setActive(item.id)}
                                                    disabled={pendingId === item.id}
                                                    className='cursor-pointer rounded-full bg-gray-100 px-3 py-1 text-xs transition-colors hover:bg-gray-200 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-zinc-800 dark:hover:bg-zinc-700'
                                                >
                                                    {pendingId === item.id ? 'Publishing...' : 'Set active'}
                                                </button>
                                            )}
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>
                    <ResultsPanel survey={selected} results={results} loading={isLoading} />
                </div>
            </div>
        </div>
    )
}

function ResultsPanel({
    survey,
    results,
    loading,
}: {
    survey: Survey | null
    results: SurveyResults
    loading: boolean
}) {
    if (loading && !survey) {
        return (
            <section className='rounded-lg bg-white p-4 shadow-sm sm:p-6 dark:bg-zinc-900'>
                <h2 className='text-sm text-gray-600 dark:text-zinc-400'>Results</h2>
                <p className='mt-3 text-sm text-gray-500 dark:text-zinc-400'>Loading...</p>
            </section>
        )
    }
    if (!survey) {
        return (
            <section className='rounded-lg bg-white p-4 shadow-sm sm:p-6 dark:bg-zinc-900'>
                <h2 className='text-sm text-gray-600 dark:text-zinc-400'>Results</h2>
                <p className='mt-3 text-sm text-gray-500 dark:text-zinc-400'>
                    Select a survey to see its answers.
                </p>
            </section>
        )
    }

    const known = new Set(survey.options.map((option) => option.id))
    const countFor = (id: string) =>
        results.option_counts.find((row) => row.option_id === id)?.count ?? 0
    const removed = results.option_counts.filter((row) => !known.has(row.option_id))
    const rows = [
        ...survey.options.map((option) => ({
            key: option.id,
            label: option.label,
            count: countFor(option.id),
        })),
        ...removed.map((row) => ({
            key: row.option_id,
            label: '(removed)',
            count: row.count,
        })),
        ...(survey.allow_other || results.other_count > 0
            ? [{ key: 'other', label: 'Other', count: results.other_count }]
            : []),
    ]
    const total =
        rows.reduce((sum, row) => sum + row.count, 0) + results.dismissed

    return (
        <section className='rounded-lg bg-white p-4 shadow-sm sm:p-6 dark:bg-zinc-900'>
            <h2 className='text-sm text-gray-600 dark:text-zinc-400'>Results</h2>
            <p className='mt-1 text-sm leading-relaxed break-words'>{survey.question}</p>
            <p className='mt-2 text-xs text-gray-500 dark:text-zinc-400'>
                {total} {total === 1 ? 'response' : 'responses'}
                {results.dismissed > 0 ? `, ${results.dismissed} closed without answering` : ''}
            </p>
            <ul className='mt-4 space-y-3'>
                {rows.map((row) => {
                    const percent = total === 0 ? 0 : Math.round((row.count / total) * 100)
                    return (
                        <li key={row.key}>
                            <div className='flex items-baseline justify-between gap-3 text-sm'>
                                <span className='break-words'>{row.label}</span>
                                <span className='shrink-0 text-xs text-gray-500 dark:text-zinc-400'>
                                    {row.count} · {percent}%
                                </span>
                            </div>
                            <div className='mt-1 h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-zinc-800'>
                                <div
                                    className='h-full rounded-full bg-pink-500'
                                    style={{ width: `${percent}%` }}
                                />
                            </div>
                        </li>
                    )
                })}
            </ul>
            {results.other.length > 0 ? (
                <div className='mt-4'>
                    <h3 className='text-xs tracking-wide text-zinc-400 uppercase'>Other answers</h3>
                    <ul className='mt-2 space-y-2'>
                        {results.other.map((entry) => (
                            <li
                                key={`${entry.created_at}-${entry.text}`}
                                className='text-sm leading-relaxed break-words'
                            >
                                {entry.text}
                            </li>
                        ))}
                    </ul>
                </div>
            ) : null}
        </section>
    )
}
