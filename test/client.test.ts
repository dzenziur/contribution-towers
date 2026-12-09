import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createClient, GitHubApiError, type FetchLike } from "../src/github/client.ts";

function fakeFetch(status: number, body: string): { fetch: FetchLike; calls: { url: string; headers: Record<string, string>; body: string }[] } {
  const calls: { url: string; headers: Record<string, string>; body: string }[] = [];
  const fetch: FetchLike = async (url, init) => {
    calls.push({ url, headers: init.headers, body: init.body });
    return { ok: status >= 200 && status < 300, status, text: async () => body };
  };
  return { fetch, calls };
}

describe("createClient", () => {
  it("sends the query with a bearer token and returns data", async () => {
    const { fetch, calls } = fakeFetch(200, JSON.stringify({ data: { answer: 42 } }));
    const graphql = createClient({ token: "test-token", fetch });
    const data = await graphql<{ answer: number }>("query { x }", { login: "someone" });

    assert.deepEqual(data, { answer: 42 });
    assert.equal(calls[0]?.url, "https://api.github.com/graphql");
    assert.equal(calls[0]?.headers["authorization"], "Bearer test-token");
    assert.deepEqual(JSON.parse(calls[0]?.body ?? ""), { query: "query { x }", variables: { login: "someone" } });
  });

  it("throws a readable error with the status on an HTTP failure", async () => {
    const graphql = createClient({ token: "t", fetch: fakeFetch(403, "forbidden").fetch });
    await assert.rejects(
      () => graphql("query { x }", {}),
      (error: unknown) => error instanceof GitHubApiError && error.status === 403 && /HTTP 403/.test(error.message),
    );
  });

  it("throws the GraphQL error messages when the response has errors", async () => {
    const body = JSON.stringify({ errors: [{ message: "bad field" }, { message: "worse field" }] });
    const graphql = createClient({ token: "t", fetch: fakeFetch(200, body).fetch });
    await assert.rejects(() => graphql("query { x }", {}), /bad field; worse field/);
  });

  it("throws when the body is not JSON", async () => {
    const graphql = createClient({ token: "t", fetch: fakeFetch(200, "<html>").fetch });
    await assert.rejects(() => graphql("query { x }", {}), /not JSON/);
  });

  it("never puts the token into an error message", async () => {
    const graphql = createClient({ token: "secret-value", fetch: fakeFetch(401, "Bad credentials").fetch });
    await assert.rejects(
      () => graphql("query { x }", {}),
      (error: unknown) => error instanceof Error && !error.message.includes("secret-value"),
    );
  });
});
