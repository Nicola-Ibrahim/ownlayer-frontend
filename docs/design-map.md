# Figma-to-route map

The approved Figma file is the visual source of truth; backend responses remain authoritative for authenticated data and operations. See [DESIGN.md](../DESIGN.md) for the approved screens and Figma references.

| Experience                     | Route                                                                                                         | Route-owned implementation                                          |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Public landing                 | `/`                                                                                                           | Public product page and responsive theme-aware presentation         |
| Sign-in and invitations        | `/login`, `/accept-invitation`                                                                                | Login and invitation forms                                          |
| Project directory and creation | `/dashboard/projects`, `/dashboard/projects/new`                                                              | Project selection, organization selection and create flow           |
| Workspace setup                | `/setup/workspace`                                                                                            | Organization/workspace setup                                        |
| Project overview               | `/dashboard/projects/[projectId]`                                                                             | Project summary and workspace entry points                          |
| Source control                 | `/dashboard/projects/[projectId]/integrations`                                                                | GitHub connector, repository discovery/connection and source import |
| Repositories                   | `/dashboard/projects/[projectId]/repositories`, `/dashboard/projects/[projectId]/repositories/[repositoryId]` | Connected repository and source-preparation views                   |
| Services and environments      | `/dashboard/projects/[projectId]/services`, `/dashboard/projects/[projectId]/environments`                    | Service configuration and environment targets                       |
| Infrastructure                 | `/dashboard/projects/[projectId]/infrastructure` and nested routes                                            | Registered server and optional Terraform workflows                  |
| Hosting                        | `/dashboard/projects/[projectId]/hosting`                                                                     | Guided configuration and delivery setup                             |
| Resources                      | `/dashboard/projects/[projectId]/resources` and nested routes                                                 | Temporary database lifecycle and operation progress                 |
| Delivery                       | `/dashboard/projects/[projectId]/delivery` and nested run/deployment routes                                   | Workflow, build and deployment status and logs                      |
| Project settings and activity  | `/dashboard/projects/[projectId]/settings`, `/dashboard/projects/[projectId]/activity`                        | Membership/configuration and explicit unavailable activity state    |
| Account                        | `/dashboard/account`                                                                                          | Profile, password and session management                            |

Tailwind CSS v4 utilities and semantic tokens are the default styling path. Existing scoped CSS remains for complex navigation, responsive states and presentation where it is clearer. See [architecture](architecture.md) for component ownership and route boundaries.
