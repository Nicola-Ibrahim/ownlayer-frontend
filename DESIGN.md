# Ownlayer Design System

## Product identity

Ownlayer is a customer owned infrastructure and application delivery platform for developers, freelancers, small teams and startups. Its promise is “Your code. Your infrastructure. Your control.” Organize the product around Connect, Configure, Deploy and Operate. The beta is invitation only.

## Design references

- Approved Ownlayer design: https://www.figma.com/design/5psnkSjJ6UfLGwQgVeET81/?node-id=17-2
- Components and states: https://www.figma.com/design/5psnkSjJ6UfLGwQgVeET81/?node-id=30-2
- Dark prototype: https://www.figma.com/proto/5psnkSjJ6UfLGwQgVeET81/?node-id=41-553&scaling=scale-down
- Light prototype: https://www.figma.com/proto/5psnkSjJ6UfLGwQgVeET81/?node-id=41-898&scaling=scale-down

Figma is the visual source of truth. Backend contracts are the functional source of truth.

## Approved screen inventory

The current Figma file has five pages: Foundations, Shared components, Product screens, Components & states, and Responsive screens. Product screens include paired dark/light variants, onboarding and operational states; the Responsive screens page covers the mobile versions and navigation drawer. Use these current frames when updating routes:

| Experience                          | Figma frames                                                                                                                  | Frontend route                                                                                                       |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Public landing                      | `18:2`, `32:641`; mobile `32:619`, `32:1327`                                                                                  | `/`                                                                                                                  |
| Sign in / invitation acceptance     | `41:553`, `41:583`, `41:898`, `41:928`; mobile `86:32`–`86:145`                                                               | `/login`, `/accept-invitation`                                                                                       |
| Workspace, project and GitHub setup | `41:612`–`41:715`, `41:876`, light `41:957`–`41:1060`; mobile `86:182`–`86:301`, `86:650`–`86:1492`                           | `/setup/workspace`, `/dashboard/projects/new`, source control and repository routes                                  |
| Source control account and archive  | `78:3501`, `78:3727`, `78:4575`, `78:4984`; mobile `86:1252`–`86:1320`, `86:2114`, `86:2201`                                  | project integrations                                                                                                 |
| Connected repositories and inspect  | `78:3953`, `78:4162`, `41:747`, `41:1092`; mobile `86:1596`–`86:1849`                                                         | project repository list and detail                                                                                   |
| Project directory                   | `62:2`, `62:667`; mobile `84:114`, `84:218`                                                                                   | `/dashboard/projects`                                                                                                |
| Project overview                    | `62:173`, `62:838`; mobile `19:193`, `32:1301`                                                                                | project overview                                                                                                     |
| Services / environments             | `32:225`, `32:84`, `32:1090`, `32:302`, `32:1126`; mobile `86:358`–`86:655`                                                   | project services overview and configuration flow, plus environments                                                  |
| VPS registration and operations     | `32:369`, `32:1162`, `41:789`, `41:1134`, `76:3135`–`76:3750`; mobile `86:3294`–`86:3799`                                     | project infrastructure list, registration, verification and verified-server detail                                   |
| AWS Terraform workflow              | `78:1113`–`78:3267`; mobile `86:5664`–`86:6690`                                                                               | project infrastructure, optional Terraform wizard                                                                    |
| Hosting and delivery approval       | `18:146`–`19:134`, `32:762`–`32:903`, `32:139`, `32:178`, `41:844`, `41:1189`, `76:2645`–`78:872`; mobile `86:3874`–`86:5529` | project hosting and delivery; sample mode previews configuration and production approval locally                     |
| Delivery and logs                   | `32:448`, `32:1201`; mobile `86:738`, `86:821`                                                                                | project delivery                                                                                                     |
| Project settings and access         | `62:479`, `63:23`, `32:514`, `32:1237`; mobile `86:904`–`86:1044`                                                             | project settings, general, environments, members and access                                                          |
| Temporary resource lifecycle        | `75:495`–`75:4239`; mobile `84:874`–`84:1106`, `86:2288`–`86:3189`                                                            | project resources; ready, provisioning, cleanup-failed and deleting sample records; accessible deletion confirmation |
| Demo project onboarding             | `32:44`, `32:960`; mobile `86:6798`–`86:7309`                                                                                 | supported project setup; no standalone `/demo` page                                                                  |
| Foundations / components / states   | `0:1`, `3:346`, `30:2`                                                                                                        | design tokens and shared UI states                                                                                   |
| Mobile workspace navigation         | `86:7388`, `86:7492`                                                                                                          | responsive authenticated navigation                                                                                  |

The prototype interactions define the intended journey between screens. Frames use illustrative data and simulated transitions; authenticated pages must use backend responses and must never simulate a successful operation. The development sample workspace includes local-only preview transitions for the configuration and production approval frames, plus read-only resource fixtures for key lifecycle statuses. It rejects mutations before they reach the API proxy. The standalone `/demo` and `/preview` routes are retired. The landing page's Explore demo action opens the read-only sample workspace in development and sign-in in production; the sample uses actual dashboard routes and components.

## Typography and color

Use Geist Sans for interface text and Geist Mono for technical values, logs and identifiers. The Ownlayer brand is mint (#70E1B5 in dark mode, #087952 in light mode) for brand actions and labels. Indigo (#8BA7FA dark, #345DC7 light) is reserved for selected navigation, focus and information. The Foundations page is authoritative for semantic tokens: dark background #20242A, surface #2A3038, subtle surface #252A32, raised surface #303742, hover #353E49, border #3C4652, text #F1F4F7 and muted text #B4BEC9; light theme is defined in `src/styles/tokens.css`. Follow the Figma typography scale, spacing and component variants. Operational status colors stay distinct from brand and navigation colors.

## Layout and components

Favor compact professional layouts, clear hierarchy, consistent spacing, subtle borders and moderate radii. Use Tailwind CSS 4 utilities for layout, spacing, typography, color, responsive behavior and component states. Use the semantic `ownlayer-*` utilities backed by the shared theme tokens. Keep CSS Modules for scoped selectors, pseudo-elements, keyframes and other styling that is clearer outside utility classes. Do not duplicate utility rules in CSS Modules. Prefer shared components when patterns repeat, and keep route-specific logic close to its route. Prefer Server Components unless browser interaction requires a Client Component.

## Responsive and accessible behavior

Design intentional desktop, tablet and mobile layouts. Preserve keyboard access, visible focus, accessible labels, suitable contrast and reduced motion. Do not rely on color alone for status.

## Implementation conventions

Preserve the same-origin API proxy, HTTP-only session cookies, CSRF and existing SSE architecture. Backend authorization and business rules remain authoritative. Do not fabricate operational states or unsupported capabilities. Keep public demo fixtures isolated from authenticated operations.
