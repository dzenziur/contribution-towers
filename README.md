# contribution-towers

A 3D contribution calendar with summary cards for a GitHub profile. A scheduled GitHub Actions workflow builds it in your own repository and publishes it with GitHub Pages: no external service, no tracking.

[![3D contribution calendar with summary cards, and language bars, drawn from a fictional demo year](https://dzenziur.github.io/contribution-towers/readme.svg)](https://dzenziur.github.io/contribution-towers/index.html)

*A demo: this is what the tool makes from a fictional year of activity, rebuilt every week by this repository's workflow. Nothing in it is a real account. Click it to open the interactive page. In your own copy of the repository the same address shows your real contributions: see [Use it for your own profile](#use-it-for-your-own-profile).*

## What it shows

- **The calendar.** Every day of the last 12 months is a tower. Its height and color follow the number of contributions: the busiest days are the tallest and have the strongest color.
- **Key numbers.** Contributions in the last 12 months, the busiest day, active days, the longest streak and the current streak.
- **Languages.** An estimate of the languages you worked in, as commit counts with bars: up to nine languages by name, and "Other activity" for the rest: commits that no listed language accounts for, and the other contributions GitHub counts, such as pull requests, issues, reviews and private work.

## Two outputs

| | README image | Interactive page |
|---|---|---|
| File | `readme.svg` | `index.html` |
| Where | embedded in a README | its own page |
| Does | shows the calendar, the key numbers and the languages, with a looping animation (the empty calendar, then the towers rise one after another; it plays three times and comes to rest) and a light and a dark theme | the same picture with a short intro animation; a day's details appear when you hover it and stay when you click it; a click on a language, on the busiest day or on a streak lights up those days; a help button explains the page |

An image in a README is displayed as a plain picture, so hovering and clicking do nothing there. That is why the image links to the interactive page.

The page fits phones and tablets: below 820 px wide the calendar is drawn from a steeper angle so it fills the screen, and on phones the number groups and the languages fold into tabs in its lower left corner.

## How it works

1. The workflow (weekly, on a manual run, and on every push to `main`) builds the demo year. If the repository variable `LIVE_DATA` is `true`, it asks the GitHub GraphQL API for the contributions of the repository owner instead.
2. TypeScript code on Node turns the data into `readme.svg` and `index.html`. The picture is plain SVG with its own isometric projection: no 3D library, no runtime dependencies.
3. Both files are published to GitHub Pages.

## Data and privacy

- With `LIVE_DATA` set, it uses only what the GitHub API returns for your account. With the token that GitHub Actions provides, that means your public contributions; private activity appears only as anonymous per-day counts, and only if you chose to show it on your profile. The demo calls no API at all.
- Names of private repositories never reach the published files.
- Languages are an estimate, not a measurement: the commits of a day in a repository are split by that repository's language shares.
- The published page makes no requests to other sites.

## Try it in a minute

You need Node 22.18 or newer and `make`. No account and no token:

```sh
make install
make demo
```

It makes a fictional year of activity (the same date always gives the same year) and builds the page and the image from it into `dist/`: open `dist/demo.html` for the interactive page, `dist/demo-image.html` to watch the README image with a Replay button, and `dist/demo-preview.html` to see the page on phones and tablets.

## Use it for your own profile

This repository shows a fictional year. To see your own contributions, use a copy of it (a fork, or a new repository with this code; a license will be added later, until then all rights are reserved):

1. **Enable the workflows.** Workflows do not run in a fork by default, and a public repository's scheduled workflows are disabled when it is forked ([GitHub Docs](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#workflows-in-forked-repositories)). Open the Actions tab and enable them.
2. **Turn on Pages.** Settings > Pages > Build and deployment > Source: **GitHub Actions**.
3. **Switch to your real data.** Settings > Secrets and variables > Actions > Variables > New repository variable, name `LIVE_DATA`, value `true` ([GitHub Docs](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-variables)). No token is needed: the workflow uses the `GITHUB_TOKEN` that GitHub creates for each run.
4. **Run it once.** Actions > Update > Run workflow. After about a minute your picture is at `https://<your-login>.github.io/<repository>/readme.svg` and your page at `.../index.html`. It refreshes every week.

Without the variable the same workflow keeps publishing the demo.

## Run it locally with your own data

You need Node 22.18 or newer and `make`.

```sh
make install
export GITHUB_TOKEN=...            # a token that can read your profile, e.g. from `gh auth token`
make fetch LOGIN=<your-login>      # writes data/data.json
make svg                           # writes dist/readme.svg
make site                          # writes dist/index.html
make preview                       # writes dist/preview.html: the page in phone and tablet frames, light and dark
make image-preview                 # writes dist/image-preview.html: the README image with a Replay button, light and dark
make demo                          # no token needed: a fictional year in data/demo.json and a demo page and image in dist/
```

`make check` type-checks the code and `make test` runs the tests. `make help` lists every command.

## Status

Early. The steps above work for a copy of this repository. There is no license yet, so by default all rights are reserved.

Known limit: GitHub disables scheduled workflows in a public repository after 60 days without repository activity ([GitHub Docs](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)); if that happens, re-enable the workflow in the Actions tab.
