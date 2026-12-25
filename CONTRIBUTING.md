# Contributing to keyxray

Bug reports, fixes and ideas are welcome.

For a small fix, open a pull request. For a new feature or a larger change, [open an issue](https://github.com/rahulkr-dev/keyxray/issues) first so we can agree on the approach. The [roadmap](docs/product/roadmap.md) shows what is planned.

Report security problems privately, as described in [SECURITY.md](SECURITY.md).

## Set up

You need Node 26, the version pinned in `.nvmrc`.

```sh
git clone https://github.com/rahulkr-dev/keyxray.git
cd keyxray
npm install
npm run dev        # http://localhost:5173
```

The app runs without any configuration or accounts.

## Before you open a pull request

Run the checks that also run on every pull request:

```sh
npm run lint       # npm run format fixes most problems
npm run check
npm test
npm run build
```

If you changed something people see or use, run the end-to-end tests too:

```sh
npx playwright install chromium firefox
npx playwright test --project=chromium --project=firefox
```

With Docker on Linux, `npm run test:e2e:docker` also covers WebKit and mobile Safari.

## Guidelines

- Keep each pull request to one change, and say what it does and why.
- Add or update tests when behaviour changes. Unit tests sit next to the code as `*.spec.ts`, and end-to-end tests are in `tests/e2e/`.
- Keep `src/lib/engine/` free of UI code.
- Keep pages usable with a keyboard and a screen reader. The accessibility tests check for WCAG 2.2 AA problems.
- Never send typed text to analytics or to a server.
- Write commit subjects as short instructions, such as "Add rhythm mode".
- Only add texts, word lists or code that you wrote or that are free to reuse, and name the source in the pull request.

By contributing, you agree that your work is released under the [MIT license](LICENSE).
