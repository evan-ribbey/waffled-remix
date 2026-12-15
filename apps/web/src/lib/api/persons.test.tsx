import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { setSession } from './client'
import { emitHouseholdChanged, personsApi, useHousehold } from './persons'

describe('household and roster reads', () => {
  it('shares concurrent reads only until they settle', async () => {
    await Promise.all([personsApi.household(), personsApi.household(), personsApi.persons(), personsApi.persons()])
    expect(fetch).toHaveBeenCalledTimes(2)
    await Promise.all([personsApi.household(), personsApi.persons()])
    expect(fetch).toHaveBeenCalledTimes(4)
  })

  it('retries after a shared failure', async () => {
    vi.mocked(fetch).mockRejectedValueOnce(new Error('offline'))
    const results = await Promise.allSettled([personsApi.household(), personsApi.household()])
    expect(results.map((r) => r.status)).toEqual(['rejected', 'rejected'])
    await personsApi.household()
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('starts a fresh roster read after an edit even if an earlier one is still pending', async () => {
    let finish!: (response: Response) => void
    vi.mocked(fetch).mockReturnValueOnce(new Promise<Response>((resolve) => { finish = resolve }))
    const stale = personsApi.persons()
    await personsApi.updatePerson('p1', { name: 'New' })
    const fresh = personsApi.persons()
    finish(Response.json({ persons: [] }))
    await Promise.all([stale, fresh])
    expect(fetch).toHaveBeenCalledTimes(3)
  })

  it('never shares reads between profiles', async () => {
    setSession('first', 'refresh')
    const first = [personsApi.household(), personsApi.persons()]
    setSession('second', 'refresh')
    await Promise.all([...first, personsApi.household(), personsApi.persons()])
    expect(fetch).toHaveBeenCalledTimes(4)
  })

  it('shares a fresh read after settings change and ignores a late pre-edit response', async () => {
    let finish!: (response: Response) => void
    const stale = new Promise<Response>((resolve) => { finish = resolve })
    const reply = (name: string) => Response.json({ household: { name } })
    vi.mocked(fetch).mockReturnValueOnce(stale).mockResolvedValueOnce(reply('New'))
    const a = renderHook(useHousehold)
    const b = renderHook(useHousehold)
    await act(async () => { emitHouseholdChanged() })
    expect(fetch).toHaveBeenCalledTimes(2)
    await act(async () => { finish(reply('Old')) })
    expect(a.result.current.household?.name).toBe('New')
    expect(b.result.current.household?.name).toBe('New')
  })
})
