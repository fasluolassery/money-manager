import type { Application } from "express";
import type { Db } from "mongodb";
import request from "supertest";

/** Requests to `/transactions` as a signed-in user, with the Origin header writes need (DESIGN 7.4). */
export function transactionRequests(app: Application, appUrl: string) {
  const origin = new URL(appUrl).origin;
  const base = "/api/v1/transactions";
  return {
    list: (cookie: string, query: Record<string, string> = {}) =>
      request(app).get(base).query(query).set("Cookie", cookie),
    create: (cookie: string, body: object) =>
      request(app).post(base).set("Cookie", cookie).set("Origin", origin).send(body),
    get: (cookie: string, id: string) => request(app).get(`${base}/${id}`).set("Cookie", cookie),
    update: (cookie: string, id: string, body: object) =>
      request(app).patch(`${base}/${id}`).set("Cookie", cookie).set("Origin", origin).send(body),
    payees: (cookie: string, query: Record<string, string>) =>
      request(app).get(`${base}/payees`).query(query).set("Cookie", cookie),
    trash: (cookie: string, query: Record<string, string> = {}) =>
      request(app).get(`${base}/trash`).query(query).set("Cookie", cookie),
    moveToTrash: (cookie: string, id: string, body: object) =>
      request(app).delete(`${base}/${id}`).set("Cookie", cookie).set("Origin", origin).send(body),
    restore: (cookie: string, id: string, body: object) =>
      request(app)
        .post(`${base}/${id}/restore`)
        .set("Cookie", cookie)
        .set("Origin", origin)
        .send(body),
    deletePermanently: (cookie: string, id: string, body: object) =>
      request(app)
        .delete(`${base}/${id}/permanent`)
        .set("Cookie", cookie)
        .set("Origin", origin)
        .send(body),
  };
}

/** The id of one of the user's default categories, e.g. "Food" or "Salary" (FR-5.4). */
export async function defaultCategoryId(db: Db, userId: string, name: string): Promise<string> {
  const category = await db.collection("categories").findOne({ userId, name });
  if (category === null) throw new Error(`No category called ${name} for ${userId}`);
  return category._id.toHexString();
}

/** Requests to `/categories` as a signed-in user, with the Origin header writes need (DESIGN 7.4). */
export function categoryRequests(app: Application, appUrl: string) {
  const origin = new URL(appUrl).origin;
  const base = "/api/v1/categories";
  const write =
    (method: "post" | "patch" | "delete", path: string) => (cookie: string, body: object) =>
      request(app)[method](path).set("Cookie", cookie).set("Origin", origin).send(body);
  return {
    list: (cookie: string) => request(app).get(base).set("Cookie", cookie),
    create: write("post", base),
    update: (cookie: string, id: string, body: object) =>
      write("patch", `${base}/${id}`)(cookie, body),
    remove: (cookie: string, id: string, body: object) =>
      write("delete", `${base}/${id}`)(cookie, body),
  };
}
