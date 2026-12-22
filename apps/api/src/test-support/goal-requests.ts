import type { Application } from "express";
import request from "supertest";

type ContributionPath = { id: string; contributionId: string };

/** Requests to `/goals` as a signed-in user, with the Origin header writes need (DESIGN 7.4). */
export function goalRequests(app: Application, appUrl: string) {
  const origin = new URL(appUrl).origin;
  const base = "/api/v1/goals";
  const write = (method: "post" | "patch" | "delete", path: string, cookie: string, body: object) =>
    request(app)[method](path).set("Cookie", cookie).set("Origin", origin).send(body);
  const contributionPath = (path: ContributionPath) =>
    `${base}/${path.id}/contributions/${path.contributionId}`;
  return {
    list: (cookie: string, query: Record<string, string> = {}) =>
      request(app).get(base).query(query).set("Cookie", cookie),
    get: (cookie: string, id: string) => request(app).get(`${base}/${id}`).set("Cookie", cookie),
    create: (cookie: string, body: object) => write("post", base, cookie, body),
    update: (cookie: string, id: string, body: object) =>
      write("patch", `${base}/${id}`, cookie, body),
    remove: (cookie: string, id: string, body: object) =>
      write("delete", `${base}/${id}`, cookie, body),
    contribute: (cookie: string, id: string, body: object) =>
      write("post", `${base}/${id}/contributions`, cookie, body),
    editContribution: (cookie: string, path: ContributionPath, body: object) =>
      write("patch", contributionPath(path), cookie, body),
    deleteContribution: (cookie: string, path: ContributionPath, body: object) =>
      write("delete", contributionPath(path), cookie, body),
  };
}
