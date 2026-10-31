# @hotshoe/request

## 0.1.0

### Minor Changes

- dfa047a: Renamed to hotshoe and published publicly on npm under the MIT license: packages are
  `@hotshoe/*` (the scaffold is `@hotshoe/create`, run as `pnpm create @hotshoe`; the code
  generator's command is `hotshoe-codegen`), components use the `Hs` prefix (`HsCrudPage`,
  `HsProTable`, ...), the plugin is `createHotshoe` / `useHotshoe` with the `Hotshoe`,
  `HotshoeContext` and `HotshoeOptions` types, CSS classes and variables use `hs-` / `--hs-`, and
  saved table settings use the `hotshoe:table:` storage key.
- 2a3c59f: A sign-out (`unauthorizedCodes` or HTTP 401) no longer calls `onError` when `onUnauthorized` is
  set, so the requests that fail together when a session expires do not each raise an error toast
  over the re-login prompt.

### Patch Changes

- Updated dependencies [1e7aeca]
- Updated dependencies [1e7aeca]
- Updated dependencies [d758dee]
- Updated dependencies [76e1f13]
- Updated dependencies [2a3c59f]
- Updated dependencies [04de7f2]
- Updated dependencies [2a3c59f]
- Updated dependencies [dfa047a]
  - @hotshoe/shared@0.1.0
  - @hotshoe/utils@0.1.0
