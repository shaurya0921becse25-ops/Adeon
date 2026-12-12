/** @vitest-environment jsdom */
import React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import MapStyleSelector from '../../src/modules/itinerary/components/TripWorkspace/MapStyleSelector.jsx'

afterEach(cleanup)

describe('MapStyleSelector', () => {
  it('opens the available map views and selects Liberty', () => {
    const onSelectStyle = vi.fn()
    render(<MapStyleSelector activeStyle="positron" onSelectStyle={onSelectStyle} />)

    const toggle = screen.getByRole('button', {
      name: 'Choose map view. Current view: Positron',
    })
    expect(toggle.getAttribute('aria-expanded')).toBe('false')

    fireEvent.click(toggle)
    expect(screen.getByRole('group', { name: 'Map views' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Liberty' }))

    expect(onSelectStyle).toHaveBeenCalledWith('liberty')
    expect(screen.queryByRole('group', { name: 'Map views' })).toBeNull()
  })

  it('offers the 3D view', () => {
    const onSelectStyle = vi.fn()
    render(<MapStyleSelector activeStyle="positron" onSelectStyle={onSelectStyle} />)

    fireEvent.click(screen.getByRole('button', {
      name: 'Choose map view. Current view: Positron',
    }))
    fireEvent.click(screen.getByRole('button', { name: '3D' }))

    expect(onSelectStyle).toHaveBeenCalledWith('3d')
  })
})
