import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { StatusLine } from './StatusLine.tsx'

describe('StatusLine', () => {
  it('shows the message in the colour of its kind', () => {
    render(<StatusLine status={{ kind: 'err', text: () => 'refused' }} />)
    expect(screen.getByRole('status')).toHaveTextContent('refused')
    expect(screen.getByRole('status')).toHaveClass('err')
  })

  it('stays in place, empty, with no message', () => {
    render(<StatusLine status={null} />)
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })
})
