import { useIDEStore } from "@/store/useIDEStore"
import { afterEach } from "vitest"
import "vitest-browser-react"

afterEach(() => {
  useIDEStore.setState(useIDEStore.getInitialState(), true)
  document.body.innerHTML = ""
})
