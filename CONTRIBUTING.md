# Contributing

Thank you for helping improve Team Context Kit. Bug reports, documentation fixes and pull requests are welcome.

By submitting a contribution, you agree that it is licensed under the [Apache License, Version 2.0](LICENSE), the same license as the project.

## Report a problem

Open an issue with the kit version (`ctx --version`), your operating system, Node.js and Git versions, the command you ran and what you expected. Use synthetic data only. Never attach real project notes, names, email addresses or tenant details.

Report security problems privately as described in [SECURITY.md](SECURITY.md), not in a public issue.

## Development setup

```sh
git clone https://github.com/yonchul/team-context-kit.git
cd team-context-kit
npm link
node --test
```

Try your change against the synthetic demo with `ctx demo`, or walk through the setup on one computer as described in [docs/setup.md](docs/setup.md#try-everything-on-one-laptop).

## Conventions

- **No dependencies.** The CLI and the checker use Node.js 22 built-ins and Git only. Do not add npm packages.
- **Tests first for fixes.** Every bug fix comes with a test in `test/kit.test.js` that fails without the fix. Run the full suite with `node --test` before opening a pull request. CI runs the same suite on Ubuntu and macOS for every pull request, and the `ci` check must pass before merging.
- **Interactive and scripted.** Every interactive question needs a matching flag, and commands must not wait for input without a terminal.
- **Checker code is shipped into zones.** `lib/files.js`, `lib/model.js`, `lib/records.js` and `lib/check.js` are copied into every personal zone as the standalone checker. Changes to them reach existing zones through `ctx upgrade`.
- **Documentation.** Update the README or the relevant guide in `docs/` and add a line to [CHANGELOG.md](CHANGELOG.md) for any change users can see.

## Project layout

| Path | Contents |
| --- | --- |
| `bin/ctx.js` | Command entry point and interactive prompts. |
| `lib/` | Runtime modules: setup, records, checker, comparison, findings, archive. |
| `assets/` | Agent instructions, rules and skills installed into each zone. |
| `fixtures/` | Example configuration and synthetic demo data. |
| `test/` | The test suite. |
| `docs/` | User guides. |
| `plans/` | Implementation plans for designed but unstarted work. Not part of the npm package. |
