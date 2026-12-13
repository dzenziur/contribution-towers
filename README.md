# contribution-towers

A 3D contribution calendar with summary cards for a GitHub profile. A scheduled GitHub Actions workflow builds it in your own repository and publishes it with GitHub Pages: no external service, no tracking.

[![3D contribution calendar with summary cards, and language bars, drawn from a fictional demo year](https://dzenziur.github.io/contribution-towers/demo.svg)](https://dzenziur.github.io/contribution-towers/demo.html)

*A demo: this is what the tool makes from a fictional year of activity (`make demo`, no account or token needed), rebuilt every week by this repository's workflow. Click it to open the interactive page. The repository owner's own calendar, from real data, is [on its own page](https://dzenziur.github.io/contribution-towers/index.html).*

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

1. The workflow (weekly, on a manual run, and on every push to `main`) asks the GitHub GraphQL API for your contributions.
2. TypeScript code on Node turns the answer into `readme.svg` and `index.html`. The picture is plain SVG with its own isometric projection: no 3D library, no runtime dependencies.
3. Both files are published to GitHub Pages.

## Data and privacy

- It uses only what the GitHub API returns for your account. With the token that GitHub Actions provides, that means your public contributions; private activity appears only as anonymous per-day counts, and only if you chose to show it on your profile.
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

Early. It is used for the author's own profile and is not yet a drop-in tool for other accounts; setup instructions will come. There is no license yet, so by default all rights are reserved.

Known limit: GitHub disables scheduled workflows in a public repository after 60 days without repository activity ([GitHub Docs](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)); if that happens, re-enable the workflow in the Actions tab.
