import React, { useEffect, useRef, useState } from 'react'
import { Check, Layers } from 'lucide-react'

const MAP_VIEWS = [
  { id: 'positron', label: 'Positron' },
  { id: 'bright', label: 'Bright' },
  { id: 'liberty', label: 'Liberty' },
  { id: 'dark', label: 'Dark' },
  { id: 'fiord', label: 'Fiord' },
  { id: '3d', label: '3D' },
  { id: 'satellite', label: 'Satellite' },
]

export default function MapStyleSelector({ activeStyle, onSelectStyle }) {
  const [isOpen, setIsOpen] = useState(false)
  const controlRef = useRef(null)
  const selectedView = MAP_VIEWS.find((view) => view.id === activeStyle) || MAP_VIEWS[0]

  useEffect(() => {
    if (!isOpen) return undefined

    const handlePointerDown = (event) => {
      if (!controlRef.current?.contains(event.target)) setIsOpen(false)
    }
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false)
        controlRef.current?.querySelector('button')?.focus()
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  return (
    <div
      ref={controlRef}
      className="satellite-control"
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        className={`satellite-button ${isOpen ? 'active' : ''}`}
        onClick={() => setIsOpen((open) => !open)}
        aria-label={`Choose map view. Current view: ${selectedView.label}`}
        aria-expanded={isOpen}
        title={`Map view: ${selectedView.label}`}
      >
        <Layers size={18} strokeWidth={1.8} />
      </button>
      {isOpen && (
        <div className="map-style-menu" role="group" aria-label="Map views">
          <div className="map-style-menu-heading">Map view</div>
          {MAP_VIEWS.map((view) => (
            <button
              key={view.id}
              type="button"
              className="map-style-option"
              aria-pressed={activeStyle === view.id}
              onClick={() => {
                onSelectStyle(view.id)
                setIsOpen(false)
              }}
            >
              <span>{view.label}</span>
              {activeStyle === view.id && <Check size={15} aria-hidden="true" />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
