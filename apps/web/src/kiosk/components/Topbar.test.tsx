import { act, render } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { Topbar } from './Topbar'

vi.mock('../../lib/api', () => ({
  useHousehold: () => ({ household: { timezone: 'America/Los_Angeles' } }),
  useWeather: () => null,
}))
vi.mock('./CaptureBar', () => ({ CaptureBar: () => null }))

afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

it('updates the clock only at minute boundaries, including household midnight', () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-01-02T07:59:15.500Z'))
  const format = vi.spyOn(Date.prototype, 'toLocaleTimeString')
  const { container, unmount } = render(<Topbar />)
  expect(container.querySelector('.tb-time')).toHaveTextContent('11:59')
  expect(container.querySelector('.tb-date')).toHaveTextContent('January 1')
  format.mockClear()
  act(() => { vi.advanceTimersByTime(44_499) })
  expect(format).not.toHaveBeenCalled()
  act(() => { vi.advanceTimersByTime(1) })
  expect(container.querySelector('.tb-time')).toHaveTextContent('12:00')
  expect(container.querySelector('.tb-date')).toHaveTextContent('January 2')
  act(() => { vi.advanceTimersByTime(60_000) })
  expect(container.querySelector('.tb-time')).toHaveTextContent('12:01')
  expect(format).toHaveBeenCalledTimes(2)
  unmount()
  expect(vi.getTimerCount()).toBe(0)
})
