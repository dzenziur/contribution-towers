<h1 align="center">Contribution Towers</h1>

<p align="center">
  <strong>Your GitHub year as a 3D calendar.</strong><br>
  One tower for every day: the busier the day, the taller the tower.
</p>

<p align="center">
  <a href="https://dzenziur.github.io/contribution-towers/index.html"><img src="https://dzenziur.github.io/contribution-towers/readme.svg" alt="A 3D calendar of contribution towers with key numbers and language bars, drawn from made-up demo data"></a>
</p>

<p align="center"><sub>Made-up data, so you can see what you get. <a href="https://dzenziur.github.io/contribution-towers/index.html">Open the live demo</a>, or click the picture.</sub></p>

A small tool that runs by itself on GitHub. Once a week it reads your contributions, draws this picture and an interactive page, and publishes both on your own GitHub Pages. No server, no external service, no tracking.

**If you like it, give the repository a star ⭐.** It helps other people find it.

## What you get

- **A picture for your GitHub profile README** (or any README), with a short animation. It follows the viewer's light or dark theme.
- **An interactive page.** Hover a day, or tap it on a phone, to see its details. Click a language, your busiest day or a streak to light up those days.
- **Your last 12 months:** contributions, busiest day, active days, streaks, and an estimate of the languages you used.

## Get it for your profile

It costs nothing in a public repository: GitHub Pages is free there ([GitHub Docs](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)), and so are the standard GitHub Actions runners ([GitHub Docs](https://docs.github.com/en/billing/managing-billing-for-your-products/about-billing-for-github-actions)).

1. **Get a copy.** Click **Fork** at the top of this page, or clone it and push it to a new repository of yours (see "Clone instead of forking" below).
2. **If you forked, enable the workflows.** Workflows do not run in a fork by default, and its scheduled workflows are disabled ([GitHub Docs](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#workflows-in-forked-repositories)). Open the Actions tab and enable them.
3. **Turn on Pages.** Settings > Pages > Build and deployment > Source: **GitHub Actions**.
4. **Show your real data.** Settings > Secrets and variables > Actions > Variables > New repository variable, name `LIVE_DATA`, value `true` ([GitHub Docs](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-variables)). No token is needed.
5. **Run it once.** Actions > Update > Run workflow. After about a minute your picture is at `https://<your-login>.github.io/<repository>/readme.svg` and your page at `.../index.html`. It refreshes every week.
6. **Put it on your profile.** Your profile README is the `README.md` of a public repository named exactly like your username ([GitHub Docs](https://docs.github.com/en/account-and-profile/how-tos/profile-customization/managing-your-profile-readme)). Paste this there, with your login and repository name:

```md
[![My GitHub year](https://<your-login>.github.io/<repository>/readme.svg)](https://<your-login>.github.io/<repository>/index.html)
```

Without the `LIVE_DATA` variable the same workflow keeps publishing the made-up demo, which is what this repository shows.

## Your data and privacy

- Your data is read from the GitHub API with the token GitHub Actions gives each run: your public contributions. Private activity appears only as anonymous per-day counts, and only if you show it on your profile.
- Names of private repositories never reach the published files, and the published page makes no requests to other sites.
- Languages are an estimate: the commits of a day in a repository are split by that repository's language shares.

<details>
<summary><strong>Clone instead of forking</strong></summary>

Make an empty public repository on GitHub, then point your clone at it. A clone starts with `origin` set to this repository, so replace it. A new repository you push to needs no step 2.

```sh
git clone https://github.com/dzenziur/contribution-towers.git
cd contribution-towers
git remote set-url origin https://github.com/<your-login>/<repository>.git
git push -u origin main
```

</details>

<details>
<summary><strong>Try the demo on your computer</strong></summary>

You need Node 22.18 or newer and `make`. No account and no token:

```sh
make install
make demo
```

It makes a fictional year of activity (the same date always gives the same year) and builds the page and the picture from it into `dist/`. Open `dist/demo.html` for the interactive page, `dist/demo-image.html` to watch the picture with a Replay button, and `dist/demo-preview.html` to see the page on phones and tablets.

</details>

<details>
<summary><strong>Run it on your computer with your own data</strong></summary>

You need Node 22.18 or newer and `make`.

```sh
make install
export GITHUB_TOKEN=...            # a token that can read your profile, e.g. from `gh auth token` (PowerShell: $env:GITHUB_TOKEN = "...")
make fetch LOGIN=<your-login>      # writes data/data.json
make svg                           # writes dist/readme.svg
make site                          # writes dist/index.html
make preview                       # writes dist/preview.html: the page in phone and tablet frames, light and dark
make image-preview                 # writes dist/image-preview.html: the picture with a Replay button, light and dark
```

`make check` type-checks the code and `make test` runs the tests. `make help` lists every command.

</details>

<details>
<summary><strong>How it works</strong></summary>

1. Once a week, on a manual run and on every push to `main`, the GitHub Actions workflow `Update` starts.
2. With `LIVE_DATA` set to `true` it asks the GitHub GraphQL API for your contributions. Otherwise it makes the made-up demo year.
3. TypeScript code on Node turns the data into `readme.svg` and `index.html`. The picture is plain SVG with its own isometric projection: no 3D library and no runtime dependencies.
4. Both files are published to GitHub Pages.

</details>

<details>
<summary><strong>Troubleshooting</strong></summary>

- **I see the demo, not my data.** Check that the variable is named exactly `LIVE_DATA` with the value `true`, then run the `Update` workflow again.
- **Nothing is published.** Check that the workflows are enabled (step 2) and that the Pages source is **GitHub Actions** (step 3), then look at the failed run in the Actions tab.
- **The picture in my README looks old.** GitHub may keep showing the previous picture for several minutes after an update.
- **It stopped updating.** GitHub disables scheduled workflows in a public repository after 60 days without repository activity ([GitHub Docs](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)). Re-enable the workflow in the Actions tab.

</details>

## Status

Used so far for one real account and for the made-up demo, and checked in Chromium and on one phone. Known limits:

- **Private repositories** are not shown by name or language. Showing them would need a personal access token stored as a secret in your repository. This is not built yet.
- **Languages** are an estimate (see "Your data and privacy").
- **Scheduled runs** are switched off by GitHub after 60 days without activity in the repository (see "Troubleshooting").

Found a problem or have an idea? [Open an issue](https://github.com/dzenziur/contribution-towers/issues).

## License

[MIT](LICENSE). Keep the `LICENSE` file when you copy the project.
