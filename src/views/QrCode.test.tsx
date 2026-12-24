// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { encode } from 'uqr'
import { describe, expect, it } from 'vitest'
import { QrCode } from './QrCode'

describe('a QR code', () => {
  it('draws each dark square of the code for the text, named for what it opens', () => {
    const text = 'https://example.test/#/buzz/abcdefghijklmnopqrstuv'
    render(<QrCode text={text} label="Scan to join" />)
    const svg = screen.getByRole('img', { name: 'Scan to join' })
    const { size, data } = encode(text, { border: 2 })
    expect(svg.getAttribute('viewBox')).toBe(`0 0 ${size} ${size}`)
    const dark = data.flat().filter(Boolean).length
    const drawn = svg.querySelector('path')?.getAttribute('d') ?? ''
    expect(drawn.match(/M/g)).toHaveLength(dark)
  })
})
