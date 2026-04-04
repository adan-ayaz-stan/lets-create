import { useIDEStore } from "@/store/useIDEStore"
import { afterEach } from "vitest"
import "vitest-browser-react"

afterEach(() => {
  // This full reset runs after each test. Per-test beforeEach hooks run after
  // this cleanup, so they can safely override actions with mocks.
  useIDEStore.setState(useIDEStore.getInitialState(), true)
  document.body.innerHTML = ""
})
