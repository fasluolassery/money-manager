import type { Application } from "express";
import request from "supertest";

/** Requests to `/bills` as a signed-in user, with the Origin header writes need (DESIGN 7.4). */
export function billRequests(app: Application, appUrl: string) {
  const origin = new URL(appUrl).origin;
  const base = "/api/v1/bills";
  const write = (method: "post" | "patch" | "delete", path: string, cookie: string, body: object) =>
    request(app)[method](path).set("Cookie", cookie).set("Origin", origin).send(body);
  return {
    list: (cookie: string) => request(app).get(base).set("Cookie", cookie),
    get: (cookie: string, id: string) => request(app).get(`${base}/${id}`).set("Cookie", cookie),
    create: (cookie: string, body: object) => write("post", base, cookie, body),
    update: (cookie: string, id: string, body: object) =>
      write("patch", `${base}/${id}`, cookie, body),
    remove: (cookie: string, id: string, body: object) =>
      write("delete", `${base}/${id}`, cookie, body),
    /** `POST /bills/:id/{pay,skip,undo,pause,resume}` (DESIGN 6.5). */
    act: (cookie: string, id: string, action: string, body: object) =>
      write("post", `${base}/${id}/${action}`, cookie, body),
  };
}
