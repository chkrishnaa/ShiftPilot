import { PrismaClient } from "@prisma/client";

export const prisma = new PrismaClient();

export function toIsoDate(value) {
  if (!value) return null;
  if (typeof value === "string") return value.slice(0, 10);
  return value.toISOString().slice(0, 10);
}

export function fromIsoDate(value) {
  return new Date(`${String(value).slice(0, 10)}T00:00:00.000Z`);
}
