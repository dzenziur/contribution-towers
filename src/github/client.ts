// A minimal GraphQL client. It does one thing: POST a query and return `data`, or throw a readable error.
// `fetch` is a parameter so tests can pass a fake and never touch the network.
// Endpoint and header format: https://docs.github.com/en/graphql/guides/forming-calls-with-graphql

export const GITHUB_GRAPHQL_URL = "https://api.github.com/graphql";

export type FetchLike = (url: string, init: { method: string; headers: Record<string, string>; body: string }) => Promise<{
  ok: boolean;
  status: number;
  text(): Promise<string>;
}>;

export class GitHubApiError extends Error {
  readonly status: number | null;

  constructor(message: string, status: number | null = null) {
    super(message);
    this.name = "GitHubApiError";
    this.status = status;
  }
}

export interface GraphqlClient {
  <T>(query: string, variables: Record<string, string>): Promise<T>;
}

export interface ClientOptions {
  token: string;
  fetch?: FetchLike;
  url?: string;
}

export function createClient(options: ClientOptions): GraphqlClient {
  const doFetch: FetchLike = options.fetch ?? ((url, init) => fetch(url, init));
  const url = options.url ?? GITHUB_GRAPHQL_URL;

  return async function graphql<T>(query: string, variables: Record<string, string>): Promise<T> {
    const response = await doFetch(url, {
      method: "POST",
      headers: {
        authorization: `Bearer ${options.token}`,
        "content-type": "application/json",
        "user-agent": "contribution-towers",
      },
      body: JSON.stringify({ query, variables }),
    });
    const text = await response.text();

    if (!response.ok) {
      // The body of an error response never contains the token, but keep it short anyway.
      throw new GitHubApiError(`GitHub API answered HTTP ${response.status}: ${text.slice(0, 200)}`, response.status);
    }

    let body: { data?: T; errors?: { message: string }[] };
    try {
      body = JSON.parse(text);
    } catch {
      throw new GitHubApiError("GitHub API returned a body that is not JSON");
    }
    if (body.errors && body.errors.length > 0) {
      throw new GitHubApiError(`GraphQL errors: ${body.errors.map((e) => e.message).join("; ")}`);
    }
    if (body.data === undefined) {
      throw new GitHubApiError("GraphQL response has neither data nor errors");
    }
    return body.data;
  };
}
