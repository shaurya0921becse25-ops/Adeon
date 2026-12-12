/** @vitest-environment jsdom */
import React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import TransportTab from '../../src/modules/itinerary/components/TripWorkspace/TransportTab.jsx'

afterEach(cleanup)

describe('TransportTab', () => {
  const booking = {
    id: 'transport-1',
    type: 'bus',
    status: 'confirmed',
    title: 'Dorsoduro and the train north',
    from: 'Calalzo di Cadore',
    to: "Cortina d'Ampezzo bus station",
    departureDate: '2027-09-06T18:10:00.000Z',
    arrivalDate: '2027-09-06T18:55:00.000Z',
    confirmationCode: 'BUS-123',
    price: 10.5,
    currency: 'EUR',
    notes: 'Pay on board with cash, 3.50 each.',
    travelers: ['Demo User', 'Lena Brandt', 'Jonas Weber'],
  }

  it('renders transport details in the card layout and derives times from stored dates', () => {
    render(
      <TransportTab
        store={{ trip: { currency: 'EUR' }, transports: [booking], expenses: [] }}
        createBooking={vi.fn()}
        deleteBooking={vi.fn()}
        createExpense={vi.fn()}
      />
    )

    expect(screen.getByText('Date')).toBeTruthy()
    expect(screen.getByText('Mon, Sep 6')).toBeTruthy()
    expect(screen.getByText('18:10 → 18:55')).toBeTruthy()
    expect(screen.getByText('Calalzo di Cadore')).toBeTruthy()
    expect(screen.getByText("Cortina d'Ampezzo bus station")).toBeTruthy()
    expect(screen.getByText('Pay on board with cash, 3.50 each.')).toBeTruthy()
    expect(screen.getByText('Lena Brandt')).toBeTruthy()
  })

  it('opens the edit dialog with date-derived departure and arrival times', () => {
    render(
      <TransportTab
        store={{ trip: { currency: 'EUR' }, transports: [booking], expenses: [] }}
        createBooking={vi.fn()}
        deleteBooking={vi.fn()}
        createExpense={vi.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: 'Edit' }))

    expect(screen.getByRole('dialog', { name: 'Edit transport' })).toBeTruthy()
    expect(screen.getAllByDisplayValue('2027-09-06')).toHaveLength(2)
    expect(screen.getByDisplayValue('18:10')).toBeTruthy()
    expect(screen.getByDisplayValue('18:55')).toBeTruthy()
  })
})
