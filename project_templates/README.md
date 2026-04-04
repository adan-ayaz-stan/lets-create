# Project Templates

This folder contains starter projects that can be mounted as initial files in WebContainer.

## How Templates Work

- Template metadata (id, label, runtime commands) lives in `lib/project-templates/registry.ts`.
- The template loader lives in `lib/project-templates/load-template.ts`.
- Runtime command metadata is persisted into each project in `.letscreate/template.json`.
- The dashboard starter selector is powered by registry entries.

## Add A New Starter

1. Add a new folder under `project_templates/<your-template-folder>`.
2. Add a new entry to `PROJECT_TEMPLATES` in `lib/project-templates/registry.ts`.
3. Set:
   - `id`: stable id used in query params and metadata.
   - `name`: shown in the dashboard selector.
   - `source`: `directory`.
   - `directoryName`: folder name under `project_templates`.
   - `runtime`: install/dev commands required to boot that template.
4. Test by creating a new project from the dashboard and selecting the new starter.

## Notes

- The loader skips common binary files and `bun.lockb`.
- Existing projects keep their boot commands through `.letscreate/template.json`.
- If a template load fails, generation falls back to the default React + Vite template.
