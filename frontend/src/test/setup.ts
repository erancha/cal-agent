import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach } from 'vitest'
import '../i18n/index.ts'
import { FakeGoogleIdentity } from './fakeGoogle.ts'

afterEach(cleanup)
// The Google sign-in script never loads in tests; its stand-in is in place before any render.
beforeEach(() => {
  FakeGoogleIdentity.install()
})

// jsdom lays nothing out and has no ResizeObserver; the sign-in overlay only needs one to exist.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver

// jsdom has no scrollIntoView; a test that checks a scroll spies on this no-op.
Element.prototype.scrollIntoView = () => {}
