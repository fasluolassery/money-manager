import type { Application } from "express";
import request from "supertest";

/** Requests to `/lending` as a signed-in user, with the Origin header writes need (DESIGN 7.4). */
export function lendingRequests(app: Application, appUrl: string) {
  const origin = new URL(appUrl).origin;
  const base = "/api/v1/lending";
  const write = (method: "post" | "patch" | "delete", path: string, cookie: string, body: object) =>
    request(app)[method](path).set("Cookie", cookie).set("Origin", origin).send(body);
  return {
    list: (cookie: string, query: Record<string, string> = {}) =>
      request(app).get(base).query(query).set("Cookie", cookie),
    people: (cookie: string, q: string) =>
      request(app).get(`${base}/people`).query({ q }).set("Cookie", cookie),
    get: (cookie: string, id: string) => request(app).get(`${base}/${id}`).set("Cookie", cookie),
    create: (cookie: string, body: object) => write("post", base, cookie, body),
    update: (cookie: string, id: string, body: object) =>
      write("patch", `${base}/${id}`, cookie, body),
    remove: (cookie: string, id: string, body: object) =>
      write("delete", `${base}/${id}`, cookie, body),
    repay: (cookie: string, id: string, body: object) =>
      write("post", `${base}/${id}/repayments`, cookie, body),
    editRepayment: (cookie: string, path: { id: string; repaymentId: string }, body: object) =>
      write("patch", `${base}/${path.id}/repayments/${path.repaymentId}`, cookie, body),
    deleteRepayment: (cookie: string, path: { id: string; repaymentId: string }, body: object) =>
      write("delete", `${base}/${path.id}/repayments/${path.repaymentId}`, cookie, body),
  };
}
