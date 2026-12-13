<h1 align="center">Contribution Towers</h1>

<p align="center">
  <strong>Your GitHub year as a 3D calendar.</strong><br>
  One tower for every day: the busier the day, the taller the tower.
</p>

<p align="center">
  <a href="https://dzenziur.github.io/contribution-towers/index.html"><img src="https://dzenziur.github.io/contribution-towers/readme.svg" alt="A 3D calendar of contribution towers with key numbers and language bars, drawn from made-up demo data"></a>
</p>

<p align="center"><sub>Made-up data, so you can see what you get. Click the picture to open the interactive page.</sub></p>

It is a small tool that runs by itself on GitHub. Once a week it reads your contributions, draws this picture and a page you can explore, and publishes both on your own GitHub Pages. There is no server to run, no external service and no tracking.

## What you get

- **A picture for your README.** The calendar, your key numbers and your languages. It plays a short animation (the empty calendar, then the towers rise one by one) and follows the viewer's light or dark theme.
- **A page to explore.** Hover a day, or tap it on a phone, to see its contributions; click it to keep it open. Click a language, your busiest day or a streak to light up those days.
- **Key numbers** for the last 12 months: contributions, busiest day, active days, longest streak and current streak.
- **Languages.** An estimate of what you worked in, as commit counts with bars. Up to nine languages are listed by name; "Other activity" holds the rest, including pull requests, issues, reviews and private work.

## Get it for your profile

You need a GitHub account and a public repository of your own that holds this code. It costs nothing: GitHub Pages is free for public repositories ([GitHub Docs](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)), and so are the standard GitHub Actions runners ([GitHub Docs](https://docs.github.com/en/billing/managing-billing-for-your-products/about-billing-for-github-actions)). The code is under the MIT license, so you are free to copy and change it.

First get your own copy, in one of two ways:

- **Fork.** Use the Fork button at the top of this page. Nothing to install.
- **Clone and push.** Make an empty public repository on GitHub, then point your clone at it. A clone starts with `origin` set to this repository, so replace it:

```sh
git clone https://github.com/dzenziur/contribution-towers.git
cd contribution-towers
git remote set-url origin https://github.com/<your-login>/<repository>.git
git push -u origin main
```

Then:

1. **If you forked, enable the workflows.** A new repository you pushed to needs no such step. Workflows do not run in a fork by default, and a public repository's scheduled workflows are disabled when it is forked ([GitHub Docs](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#workflows-in-forked-repositories)). Open the Actions tab and enable them.
2. **Turn on Pages.** Settings > Pages > Build and deployment > Source: **GitHub Actions**.
3. **Switch to your real data.** Settings > Secrets and variables > Actions > Variables > New repository variable, name `LIVE_DATA`, value `true` ([GitHub Docs](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-variables)). No token is needed: the workflow uses the `GITHUB_TOKEN` that GitHub creates for each run.
4. **Run it once.** Actions > Update > Run workflow. After about a minute your picture is at `https://<your-login>.github.io/<repository>/readme.svg` and your page at `.../index.html`. From then on it refreshes every week.
5. **Put it on your profile.** Your profile README is the `README.md` of a public repository named exactly like your username ([GitHub Docs](https://docs.github.com/en/account-and-profile/how-tos/profile-customization/managing-your-profile-readme)). Paste this there, with your login and repository name:

```md
[![My GitHub year](https://<your-login>.github.io/<repository>/readme.svg)](https://<your-login>.github.io/<repository>/index.html)
```

Without the `LIVE_DATA` variable the same workflow keeps publishing the demo, which is how this repository shows made-up data.

## Try the demo on your computer

You need Node 22.18 or newer and `make`. No account and no token:

```sh
make install
make demo
```

It makes a fictional year of activity (the same date always gives the same year) and builds the page and the picture from it into `dist/`. Open `dist/demo.html` for the interactive page, `dist/demo-image.html` to watch the README picture with a Replay button, and `dist/demo-preview.html` to see the page on phones and tablets.

## Run it on your computer with your own data

You need Node 22.18 or newer and `make`.

```sh
make install
export GITHUB_TOKEN=...            # a token that can read your profile, e.g. from `gh auth token`
make fetch LOGIN=<your-login>      # writes data/data.json
make svg                           # writes dist/readme.svg
make site                          # writes dist/index.html
make preview                       # writes dist/preview.html: the page in phone and tablet frames, light and dark
make image-preview                 # writes dist/image-preview.html: the README picture with a Replay button, light and dark
```

`make check` type-checks the code and `make test` runs the tests. `make help` lists every command.

## How it works

1. Once a week, on a manual run and on every push to `main`, the GitHub Actions workflow `Update` starts.
2. With `LIVE_DATA` set to `true` it asks the GitHub GraphQL API for your contributions. Otherwise it makes the made-up demo year.
3. TypeScript code on Node turns the data into `readme.svg` and `index.html`. The picture is plain SVG with its own isometric projection: no 3D library and no runtime dependencies.
4. Both files are published to GitHub Pages.

## Your data and privacy

- Your real data is read from the GitHub API with the token that GitHub Actions gives each run. That covers your public contributions. Private activity appears only as anonymous per-day counts, and only if you chose to show it on your profile. The demo calls no API at all.
- Names of private repositories never reach the published files.
- Languages are an estimate, not a measurement: the commits of a day in a repository are split by that repository's language shares.
- The published page makes no requests to other sites.

## Troubleshooting

- **I see the demo, not my data.** Check that the variable is named exactly `LIVE_DATA` with the value `true`, then run the `Update` workflow again.
- **Nothing is published.** Check that the workflows are enabled (step 1) and that the Pages source is **GitHub Actions** (step 2), then look at the failed run in the Actions tab.
- **The picture in my README looks old.** GitHub may keep showing the previous picture for several minutes after an update.
- **It stopped updating.** GitHub disables scheduled workflows in a public repository after 60 days without repository activity ([GitHub Docs](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)). Re-enable the workflow in the Actions tab.

## Status

Early. The steps above work for a copy of this repository.

Not built yet: details of private repositories. Today you see your public contributions, plus your private activity as anonymous per-day counts. Showing more would need a personal access token stored as a secret in your repository.

## License

[MIT](LICENSE). Keep the `LICENSE` file when you copy the project.
