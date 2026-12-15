import { Suspense } from 'react'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Outlet } from 'react-router'

// The real route table, so a Cookbook path added without the Mealie gate is caught.
const mealieState = { connected: true, hasShoppingList: true, loading: false, refresh: () => {} }
vi.mock('../lib/mealie-context', () => ({ useMealie: () => mealieState }))
vi.mock('../lib/api', async (orig) => ({
  ...(await orig<typeof import('../lib/api')>()),
  useHousehold: () => ({ household: { timezone: 'UTC', weekStart: 'sunday', settings: {} } }),
}))
vi.mock('./KioskLayout', () => ({
  KioskLayout: () => (
    <Suspense fallback={null}>
      <Outlet />
    </Suspense>
  ),
}))
vi.mock('./Meals', () => ({ Meals: () => <div>meals-home</div> }))
vi.mock('./Cookbook', () => ({ Cookbook: () => <div>cookbook-home</div> }))
vi.mock('./CookbookBrowse', () => ({ CookbookBrowse: () => <div>cookbook-browse</div> }))
vi.mock('./ToTry', () => ({ ToTry: () => <div>to-try</div> }))

import { KioskRoutes } from './routes'

const at = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <KioskRoutes />
    </MemoryRouter>,
  )

const COOKBOOK = [
  ['/meals/cookbook', 'cookbook-home'],
  ['/meals/cookbook/browse?set=recipes', 'cookbook-browse'],
  ['/meals/cookbook/to-try', 'to-try'],
] as const

describe('Cookbook routes behind Mealie', () => {
  beforeEach(() => {
    mealieState.connected = true
    mealieState.loading = false
  })

  it.each(COOKBOOK)('%s sends you to Meals while Mealie is connected', async (path, screenText) => {
    at(path)
    expect(await screen.findByText('meals-home')).toBeTruthy()
    expect(screen.queryByText(screenText)).toBeNull()
  })

  it.each(COOKBOOK)('%s opens the Cookbook without Mealie', async (path, screenText) => {
    mealieState.connected = false
    at(path)
    expect(await screen.findByText(screenText)).toBeTruthy()
  })
})
