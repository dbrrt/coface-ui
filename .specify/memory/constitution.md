# Coface Constitution

## Core Principles

### I. Clean-Room Originality

- Components MUST be specified from observed needs and general UI patterns, never from proprietary
  source code. affectUI Pro source MUST NOT be read, copied, ported or given to a coding agent.
- Visual identity, copy, demo data and API design MUST be our own.
- Reused open-source code MUST keep its notice and be recorded in the repository.

Rationale: the reference library's license excludes Pro items from other component libraries.

### II. Accessible by Default

- Every component MUST target WCAG 2.2 AA and follow the matching WAI-ARIA pattern where one exists.
- Every pointer action, including drag, MUST have a keyboard equivalent.
- Status MUST NOT be conveyed by colour alone.
- Charts, graphs and timelines MUST expose equivalent content as text, a list or a table.

### III. Foundations Before Components

- Behaviour needed by two or more components MUST live in one shared foundation.
- A new component MUST state why a variant of an existing one is not enough.
- Agent components MUST use the shared run model for agents, steps, status, cost and approvals.

Rationale: the reference analysis found many views over the same data and few distinct engines.

### IV. Tested Behaviour

- Each acceptance scenario in a spec MUST map to an automated test.
- Interactive components MUST have keyboard and automated accessibility tests.
- Time, streaming and playback MUST be controllable so that tests are deterministic.

### V. Purposeful Motion

- Motion MUST explain a change of state or position and MUST NOT delay input.
- Every animation MUST respect `prefers-reduced-motion` without losing information.

### VI. Small, Consistent APIs

- Shared concepts MUST use the same prop names across components.
- Stateful components MUST support controlled and uncontrolled use.
- Public types MUST be exported, and user-facing strings and formats MUST be overridable.

## Technical Constraints

- Components MUST be written in React 19 and TypeScript strict mode.
- Components MUST be safe to server-render.
- Colours, spacing, radii and timing MUST come from design tokens, with light and dark themes.
- A new runtime dependency MUST be justified in the plan.
- The library MUST stay MIT licensed and usable in any React 19 dashboard, with or without Tailwind.
- It ships as one npm-compatible package: ES modules, type declarations and one stylesheet.
- Behaviour such as focus, dismissal and list navigation MUST build on Base UI where it has a
  matching primitive.
- Styling MUST be plain CSS with `cf-` classes and `--cf-*` variables, so consumers can theme it.
- Every public component MUST have a Storybook story, published to GitHub Pages from `main`.

## Development Workflow

- Work SHOULD follow specify, plan, tasks, implement. Each spec covers one foundation or one small
  family of components. Specs stay local: `specs/` is not tracked by git.
- Specs SHOULD use `docs/analysis/` for scope and priority, not as a design to reproduce.
- A component is done when its tests pass and its docs cover usage, props, keyboard behaviour and
  accessibility.

## Governance

This constitution takes precedence over other project practices. Amendments MUST be made by a
reviewed change that states the reason and any migration needed. Versions follow semantic
versioning: MAJOR for removed or redefined principles, MINOR for additions, PATCH for
clarifications. Every plan MUST pass the Constitution Check, and exceptions MUST be justified in
the plan.

**Version**: 0.2.0 | **Ratified**: TODO(RATIFICATION_DATE): pending owner approval | **Last Amended**: 2026-12-28
