import Redis from "ioredis";
import { logger } from "./logger";

const redisHost = process.env.REDIS_HOST || "redis";
const redisPort = Number(process.env.REDIS_PORT) || 6379;

export const redis = new Redis({
  host: redisHost,
  port: redisPort,
});

redis.on("error", (err) => {
  logger.error({ err: err.message }, "[Redis] Connection error");
});

/**
 * BullMQ requires maxRetriesPerRequest: null on connections used by Queue/Worker.
 */
export function createBullMqConnection(): Redis {
  const conn = new Redis({
    host: redisHost,
    port: redisPort,
    maxRetriesPerRequest: null,
  });
  conn.on("error", (err) => {
    logger.error({ err: err.message }, "[Redis BullMQ] Connection error");
  });
  return conn;
}
