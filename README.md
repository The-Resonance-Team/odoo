# Odoo Rewrite

Independent TypeScript/Bun/Prisma/PostgreSQL rewrite of Odoo Server 20.

## Client Migration Skill & Plugin

The [`skills/migrate-to-new-odoo-era/`](./skills/migrate-to-new-odoo-era/SKILL.md)
skill is self-contained for client/operator devices migrating an existing Odoo
installation to the rewrite without cloning this repository.

### Install as a Plugin

- **Claude Code**:
  ```text
  /plugin marketplace add The-Resonance-Team/odoo
  /plugin install odoo-migration@the-resonance-team-odoo
  ```
- **Cursor**: Add `https://github.com/The-Resonance-Team/odoo` as a plugin
  repository under Cursor **Plugins / Customize** (discovered via
  [`.cursor-plugin/marketplace.json`](./.cursor-plugin/marketplace.json) and
  [`.cursor-plugin/plugin.json`](./.cursor-plugin/plugin.json)).
- **Antigravity**:
  ```bash
  agy plugin install https://github.com/The-Resonance-Team/odoo
  ```

### Install for Other Agents (`npx skills`)

For Codex, OpenCode, Windsurf, Copilot, or any agent without native plugin
support:

```bash
npx skills@latest https://github.com/The-Resonance-Team/odoo
```

## Licensing

Personal and community use is licensed under [MIT](./LICENSE). Commercial use is
governed by [COMMERCIAL.md](./COMMERCIAL.md).
