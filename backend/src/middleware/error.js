import { fail } from "../utils/http.js";

export function notFound(_req, res) {
  return fail(res, 404, "Route not found");
}

export function errorHandler(err, _req, res, _next) {
  const status = err.status || 500;
  const message = status === 500 ? "Unexpected server error" : err.message;
  if (status === 500) console.error(err);
  return fail(res, status, message, err.details);
}
