# Loading feedback

Use these shared components for every new asynchronous UI state. Avoid visible text such as "Loading..." or "Please wait...".

## Component selection

- **Initial page or section data:** use a layout-matching composition from `LoadingStates.tsx` (or add a new composition there).
- **Small independent request:** use `Spinner` beside the affected control or content.
- **Form submission / mutation:** use `Button loading={pending}` or `LoadingButton loading={pending}`. Keep the original label stable; it remains accessible and preserves the button dimensions while the animated indicator is visible.
- **Standalone asynchronous clicks:** use `onAction={() => request()}` on either button; return the real promise and handle request errors in the action. The component prevents duplicate clicks and resets in `finally`. For competing actions sharing a mutation (e.g. approve/reject), use a shared pending state and show loading only for the selected action.
- **Local navigation, opening dialogs and other synchronous actions:** use regular click handlers; no artificial loading delay.
- **Tables and collections:** preserve the surrounding page layout and use row/card skeletons.
- **Refreshing existing data:** keep the current data visible when practical; indicate activity only in the affected region.

## Accessibility and motion

- Mark loading regions with `aria-busy="true"` and provide an accessible label.
- Keep visual loading feedback free of explanatory text.
- The elastic button transition, three-bar pulse and shimmer respect `prefers-reduced-motion`. Buttons visually contract to 60–70% of their width while keeping their layout footprint; use `loadingSize="compact"` for small/icon controls or `loadingSize="wide"` for full-width actions. The indicator inherits the button foreground; standalone indicators use the theme brand color.
- Keep skeleton dimensions close to the final content to avoid layout shifts.

Add reusable, domain-specific skeleton compositions to `LoadingStates.tsx`; keep the low-level primitives in this folder.
