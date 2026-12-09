// Shapes of the GraphQL responses, exactly as GitHub sends them. Only the fields our queries ask for.
// These types are written by hand from the schema, not generated, so the tests use fixtures of this shape.

export interface RawYearsResponse {
  user: {
    login: string;
    contributionsCollection: { contributionYears: number[] };
  } | null;
}

export interface RawYearSummaryResponse {
  user: {
    contributionsCollection: {
      restrictedContributionsCount: number;
      totalCommitContributions: number;
      totalIssueContributions: number;
      totalPullRequestContributions: number;
      totalPullRequestReviewContributions: number;
      totalRepositoryContributions: number;
      contributionCalendar: {
        totalContributions: number;
        weeks: { contributionDays: { date: string; contributionCount: number }[] }[];
      };
    };
  } | null;
}

export interface RawRepositoryContribution {
  repository: {
    nameWithOwner: string;
    isPrivate: boolean;
    isFork: boolean;
    languages: {
      totalSize: number;
      edges: { size: number; node: { name: string; color: string | null } }[] | null;
    } | null;
  };
  contributions: {
    pageInfo: { hasNextPage: boolean };
    nodes: { occurredAt: string; commitCount: number }[] | null;
  };
}

export interface RawRepositoryActivityResponse {
  user: {
    contributionsCollection: {
      commitContributionsByRepository: RawRepositoryContribution[];
    };
  } | null;
}
