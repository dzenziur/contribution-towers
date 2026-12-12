// The GraphQL documents. Field names and descriptions were checked against GitHub's published schema
// (github/docs, src/graphql/data/fpt/schema.docs.graphql) on 2026-12-10.
//
// Two queries instead of one big one, because:
//  - contributionsCollection covers at most one year per call ("to" defaults to one year after "from"),
//    and the page needs only the last 12 months, so one summary call is enough;
//  - the cost of a call grows with the nodes it asks for, so the cheap calendar query stays cheap and
//    only the repository query is heavy.

/** Totals and the calendar of one period of at most a year. */
export const SUMMARY_QUERY = `
query ($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    login
    contributionsCollection(from: $from, to: $to) {
      restrictedContributionsCount
      totalCommitContributions
      totalIssueContributions
      totalPullRequestContributions
      totalPullRequestReviewContributions
      totalRepositoryContributions
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
          }
        }
      }
    }
  }
}`;

/** The maximum number of repositories one call may return per time window; see MAX_REPOSITORIES. */
export const MAX_REPOSITORIES = 100;

export const REPOSITORY_ACTIVITY_QUERY = `
query ($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    contributionsCollection(from: $from, to: $to) {
      commitContributionsByRepository(maxRepositories: ${MAX_REPOSITORIES}) {
        repository {
          nameWithOwner
          isPrivate
          isFork
          languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
            totalSize
            edges {
              size
              node {
                name
                color
              }
            }
          }
        }
        contributions(first: 100) {
          pageInfo {
            hasNextPage
          }
          nodes {
            occurredAt
            commitCount
          }
        }
      }
    }
  }
}`;
