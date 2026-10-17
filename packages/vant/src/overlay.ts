import type { OverlayProps } from 'vant'

/**
 * Props for a popup's click-to-close overlay, which Vant renders as an unnamed
 * role="button". Vant forwards extra attrs to the overlay but types `overlayProps` as the
 * overlay's own props only, hence the cast.
 */
export const namedOverlay = (name: string) =>
  ({ 'aria-label': name }) as unknown as Partial<OverlayProps>
