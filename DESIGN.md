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

The Figma file contains the public landing and demo, the authentication and GitHub connection journey, and paired dark/light workspace screens. Use these frames when updating the matching routes:

| Experience                          | Figma frames                                                                                         | Frontend route                                                  |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| Public landing                      | `18:2`, `32:641`                                                                                     | `/`                                                             |
| Sign in / invitation acceptance     | `41:553`, `41:583`, `41:898`, `41:928`                                                               | `/login`, `/accept-invitation`                                  |
| Workspace, project and GitHub setup | `41:612`, `41:639`, `41:668`, `41:691`, `41:715`, `41:876` and light counterparts `41:957`–`41:1221` | project directory, project source-control and repository routes |
| Source inspection                   | `41:747`, `41:1092`                                                                                  | project repository detail                                       |
| VPS registration                    | `41:789`, `41:1134`; workspace infrastructure `32:369`, `32:1162`                                    | project infrastructure                                          |
| Hosting architecture and approval   | `18:146`, `19:29`, `19:80`, `19:134`, `32:762`, `32:806`, `32:851`, `32:903`, `41:844`, `41:1189`    | project hosting setup                                           |
| Project overview                    | `18:53`, `32:690`                                                                                    | project overview                                                |
| Services                            | `32:225`, `32:1090`                                                                                  | project services                                                |
| Environments                        | `32:302`, `32:1126`                                                                                  | project environments                                            |
| Delivery and logs                   | `32:448`, `32:1201`                                                                                  | project delivery                                                |
| Settings and access                 | `32:514`, `32:1237`                                                                                  | project settings                                                |
| Project directory                   | `32:569`, `32:1273`                                                                                  | `/dashboard/projects`                                           |
| Public demo                         | `32:44`, `32:960`                                                                                    | `/demo`                                                         |
| Shared states and components        | `30:2`                                                                                               | shared UI components and tokens                                 |

The prototype interactions define the intended journey between screens. Several frames contain illustrative demo data and simulated actions; authenticated pages must replace those with backend responses and must never simulate a successful operation.

## Typography and color

Use Geist Sans for interface text and Geist Mono for technical values, logs and identifiers. The Ownlayer brand is mint (#70E1B5 in dark mode, #087952 in light mode) for the wordmark, brand labels, links and primary actions. Primary page and card headings use the text color shown in Product Screens. Use indigo for selected navigation and informational states (#8BA7FA dark, #345DC7 light). Follow the Figma component variant for each focus state. Light and dark themes use semantic tokens in `src/styles/tokens.css`, including the approved semantic status surface colors. Operational success, warning and failure colors remain distinct from the brand and navigation colors where the Figma variables distinguish them. Pending states stay neutral, and active work uses the information color.

## Layout and components

Favor compact professional layouts, clear hierarchy, consistent spacing, subtle borders and moderate radii. Prefer shared components and CSS Modules. Keep route-specific logic close to its route. Prefer Server Components unless browser interaction requires a Client Component.

## Responsive and accessible behavior

Design intentional desktop, tablet and mobile layouts. Preserve keyboard access, visible focus, accessible labels, suitable contrast and reduced motion. Do not rely on color alone for status.

## Implementation conventions

Preserve the same-origin API proxy, HTTP-only session cookies, CSRF and existing SSE architecture. Backend authorization and business rules remain authoritative. Do not fabricate operational states or unsupported capabilities. Keep public demo fixtures isolated from authenticated operations.
