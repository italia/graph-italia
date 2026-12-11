/// <reference types="vitest/globals" />

import type { AxeMatchers } from "vitest-axe/matchers";
import type { TestingLibraryMatchers } from "@testing-library/jest-dom/matchers";

declare module "vitest" {
  // Merge axe matchers into Vitest's Assertion interface
  // so tests can do `expect(container).toHaveNoViolations()`.
  interface Assertion<T = any> extends AxeMatchers {}
  interface AsymmetricMatchersContaining extends AxeMatchers {}

  // jest-dom matchers (toBeInTheDocument, toHaveAttribute…). setup.ts imports
  // "@testing-library/jest-dom/vitest" for the runtime, but its types augment
  // the vitest copy seen from jest-dom's folder: with more than one vitest in
  // the workspace (webapp and components) that is not always this one, so the
  // augmentation is repeated here, resolved from the webapp.
  interface Assertion<T = any> extends TestingLibraryMatchers<any, T> {}
  interface AsymmetricMatchersContaining extends TestingLibraryMatchers<any, any> {}
}
