# Design System Document: The Scholarly Lens

## 1. Overview & Creative North Star
This design system is built for the high-density environment of a modern research tool. To move beyond the "SaaS template" aesthetic, we are adopting a Creative North Star called **"The Scholarly Lens."** 

The Scholarly Lens treats data not as a series of boxes, but as an editorial landscape. It prioritizes clarity through extreme intentionality. We break the rigid, generic grid by utilizing high-contrast typography scales and "tonal islands"—grouping information through subtle background shifts rather than heavy lines. The result is a UI that feels like an expensive, well-typeset research journal: authoritative, quiet, and profoundly functional.

## 2. Colors & Surface Logic
The palette is a sophisticated range of cool grays and "slate indigos." We use these not just for decoration, but to build a functional hierarchy of information.

### The "No-Line" Rule
Standard UI relies on 1px borders to separate content. **This design system prohibits 1px solid borders for sectioning.** Boundaries must be defined solely through background color shifts. For instance, a side panel using `surface_container_high` should sit flush against a main content area using `surface`. This creates a cleaner, more premium "magazine" layout.

### Surface Hierarchy & Nesting
Treat the UI as a series of physical layers. We use the `surface_container` tiers to create depth:
- **`surface_bright`**: The global background.
- **`surface_container_low`**: Used for secondary navigation or background grouping.
- **`surface_container_lowest` (#ffffff)**: Used for the highest priority content cards or active work areas to provide a "lifted" paper feel.
- **`surface_container_highest`**: Reserved for inactive or "sunken" utility areas like empty states or footer bars.

### Signature Textures: The "Glass & Gradient" Rule
To elevate the tool from "utilitarian" to "high-end," utilize Glassmorphism for floating elements (e.g., Command Palettes, Popovers). Use `surface_container_lowest` at 85% opacity with a `backdrop-blur` of 12px.
- **Primary CTA Polish:** Instead of flat indigo, main buttons should utilize a subtle linear gradient from `primary` (#4f6073) to `primary_dim` (#435467) to add a gentle, expensive-looking curvature.

## 3. Typography
We utilize a pairing of **Manrope** and **Inter** to balance personality with precision.

- **The Voice (Manrope):** All `display`, `headline`, and `title` tokens use Manrope. Its geometric yet open character provides an authoritative, modern-editorial feel.
- **The Engine (Inter):** All `body` and `label` tokens use Inter. It is the workhorse for high-density research data, offering maximum legibility at small sizes.

**Typography as Hierarchy:**
Use `display-lg` sparingly for high-level dashboard summaries. The jump between `headline-sm` for section titles and `label-sm` for data metadata should be stark, using the `on_surface_variant` (#586064) color for labels to create a clear visual "recession" of secondary info.

## 4. Elevation & Depth
In this system, depth is organic, not artificial.

### The Layering Principle
Hierarchy is achieved by "stacking" tones. Place a `surface_container_lowest` card on a `surface_container_low` section. The contrast in whites and off-whites provides a soft, natural lift that replaces the need for heavy shadows.

### Ambient Shadows
Shadows should only be used for "floating" interactive objects (Modals, Tooltips). 
- **Specifications:** Blur: 24px–48px | Spread: -4px | Opacity: 6% | Color: Derived from `on_surface` (#2b3437).
- **Goal:** To mimic natural, ambient light rather than a harsh digital "drop shadow."

### The "Ghost Border" Fallback
If a border is absolutely required for accessibility (e.g., input fields), use a **Ghost Border**.
- **Rule:** Use `outline_variant` at 20% opacity. Never use 100% opaque, high-contrast borders.

## 5. Components

### Buttons
- **Primary:** Gradient (`primary` to `primary_dim`), `on_primary` text, `sm` (0.125rem) or `md` (0.375rem) corner radius.
- **Secondary:** Transparent background with a "Ghost Border" of `outline_variant`.
- **Tertiary:** No background or border; uses `primary` color for text and shifts to `surface_container_low` on hover.

### Inputs & Fields
Research requires many inputs. Use `surface_container_lowest` for the field background with a `sm` (0.125rem) radius. Labels must use `label-md` in `on_surface_variant`. Error states use `error` (#9f403d) text but should highlight the field container with `error_container` at 30% opacity.

### Cards & Data Lists
**Forbid the use of horizontal divider lines.** 
- To separate list items, use 12px–16px of vertical white space or a subtle `surface` color hover effect.
- For research cards, use the "Tonal Island" approach: a `surface_container_lowest` background with no border and an ambient shadow only on hover.

### Research-Specific: Data Chips
For tagging and metadata, use `secondary_container` with `on_secondary_container` text. Keep corners at `full` (9999px) to distinguish them from the sharper-edged structural containers.

## 6. Do's and Don'ts

### Do:
- **Embrace White Space:** High data density requires *more* breathing room between groups, not less.
- **Use Tonal Shifting:** Always ask "Can I separate these sections with a background color change instead of a line?"
- **Align to the Baseline:** In a research tool, vertical alignment of data points is more important than decorative icons.

### Don't:
- **Don't use pure black:** Use `on_surface` (#2b3437) for text to maintain a softer, more premium contrast.
- **Don't use standard shadows:** Avoid the default 0, 1, 3, 0 shadows. They feel "cheap" and digital.
- **Don't crowd the margins:** Ensure a minimum of 32px padding for main containers to maintain the editorial "magazine" feel.
- **Don't use bright accents for secondary info:** The slate blue/indigo (`primary`) is a reward for the user's eye; use it only for actions and meaningful state changes.