# Disposable containers use dockerode, not the Docker CLI

Operator scripts that start throwaway PostgreSQL and Odoo containers talk to
the Engine API through dockerode. `@docker/node-sdk` is Docker's own
TypeScript client, but it is still 0.0.17, so taking it now would mean
building the gate and the capture run on a pre-1.0 API. The scripts refuse a
`DOCKER_HOST` that is not a local unix socket.

## Considered options

- **Keep the Docker CLI.** The scripts already worked, and the CLI is
  versioned with the daemon. It is a vendor call, not a client, and every new
  operation meant another shell-out.
- **`@docker/node-sdk` 0.0.17.** Official, and too unfinished to carry container
  create, exec, build, and volume prune.
- **dockerode 5 (selected).** The maintained Engine API client, pinned as a
  root devDependency and used only from `scripts/`.
