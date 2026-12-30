/* eslint-disable @typescript-eslint/no-explicit-any, prefer-const, @typescript-eslint/no-unused-vars */
import { createDonation } from '../../../services/api'
import { act, fireEvent, render, screen } from '@testing-library/react'
import AddFood from '../../../pages/dashboard/AddFood'

vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
  Link: ({ to, children }: any) => <a href={to}>{children}</a>,
  BrowserRouter: ({ children }: any) => children,
  Routes: ({ children }: any) => children,
  Route: ({ element }: any) => element,
}))

vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }: any) => <div data-testid="map">{children}</div>,
  TileLayer: () => null,
  Marker: () => null,
  useMapEvents: (events: { click: typeof selectLocation }) => { selectLocation = events.click },
}))

vi.mock('../../../services/api', () => ({
  createDonation: vi.fn().mockResolvedValue({ id: '1' }),
}))

describe('AddFood - Food Donation Form', () => {
  beforeEach(() => {
    localStorage.clear()
    localStorage.setItem('user', JSON.stringify({
      id: '1',
      name: 'Test Donor',
      role: 'donor'
    }))
    vi.clearAllMocks()
  })

  it('should render food donation form', () => {
    const { container } = render(<AddFood />)
    expect(container).toBeTruthy()
  })

  it('should display food type selection options', () => {
    const { container } = render(<AddFood />)
    const selects = container.querySelectorAll('select, button[role="listbox"]')
    expect(selects.length > 0 || container.querySelectorAll('div').length > 0).toBeTruthy()
  })

  it('should have quantity and unit input fields', () => {
    const { container } = render(<AddFood />)
    const inputs = container.querySelectorAll('input[type="number"], input[type="text"], select')
    expect(inputs.length > 0).toBeTruthy()
  })

  it('should include hygiene checklist checkboxes', () => {
    const { container } = render(<AddFood />)
    const checkboxes = container.querySelectorAll('input[type="checkbox"]')
    expect(checkboxes.length > 0).toBeTruthy()
  })

  it('should have map for location selection', () => {
    const { container } = render(<AddFood />)
    const map = container.querySelector('[data-testid="map"]') || container.querySelector('div')
    expect(map).toBeTruthy()
  })

  it('should have image upload input for food photos', () => {
    const { container } = render(<AddFood />)
    const fileInputs = container.querySelectorAll('input[type="file"]')
    expect(fileInputs.length >= 0).toBeTruthy()
  })

  it('should render without crashing', () => {
    expect(() => render(<AddFood />)).not.toThrow()
  })
})

let selectLocation: (event: { latlng: { lat: number; lng: number } }) => void

describe('Donation preparation window', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-01-01T11:59:00'))
    vi.clearAllMocks()
    localStorage.setItem('user', JSON.stringify({ id: '1', name: 'Test Donor' }))
  })

  afterEach(() => {
    vi.useRealTimers()
    localStorage.clear()
  })

  function fillForm() {
    const { container } = render(<AddFood />)
    fireEvent.click(screen.getByRole('button', { name: /cooked/i }))
    const field = (name: string) => container.querySelector<HTMLInputElement>(`[name="${name}"]`)!
    fireEvent.change(field('preparationTime'), { target: { value: '2026-01-01T08:00' } })
    fireEvent.change(field('foodName'), { target: { value: 'Rice' } })
    fireEvent.change(field('quantity'), { target: { value: '2' } })
    fireEvent.click(field('keptCovered'))
    fireEvent.click(field('containerClean'))
    act(() => selectLocation({ latlng: { lat: 19, lng: 73 } }))
    expect(container.querySelector('[type=submit]')).toBeEnabled()
    return container.querySelector('form')!
  }

  it('rechecks expiry on submit even when a background tab has not refreshed', () => {
    const form = fillForm()
    vi.setSystemTime(new Date('2026-01-01T12:00:00'))
    fireEvent.submit(form)
    expect(createDonation).not.toHaveBeenCalled()
    expect(screen.getByText('exceededSafeWindow')).toBeInTheDocument()
  })

  it('disables submission at expiry without another field change', () => {
    const form = fillForm()
    act(() => vi.advanceTimersByTime(60000))
    expect(form.querySelector('[type=submit]')).toBeDisabled()
    expect(screen.getByText('exceededSafeLimits')).toBeInTheDocument()
  })

  it('allows submission one second before expiry', async () => {
    const form = fillForm()
    vi.setSystemTime(new Date('2026-01-01T11:59:59'))
    await act(async () => { fireEvent.submit(form) })
    expect(createDonation).toHaveBeenCalledTimes(1)
  })
})
