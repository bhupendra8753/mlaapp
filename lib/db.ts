import { lookup, resolve4, resolve6, type LookupAddress, type LookupOptions } from "node:dns";
import { Socket, type SocketConnectOpts } from "node:net";
import { Pool } from "pg";

const globalForDb = globalThis as unknown as { pool?: Pool };

type LookupCallback = (
  error: NodeJS.ErrnoException | null,
  address: string | LookupAddress[],
  family?: number,
) => void;

function lookupWithDnsFallback(hostname: string, options: LookupOptions, callback: LookupCallback) {
  lookup(hostname, options, (error, address, family) => {
    if (!error) {
      callback(null, address, family);
      return;
    }

    if (!["ENOTFOUND", "EAI_AGAIN", "EAI_FAIL", "EAI_NONAME"].includes(error.code ?? "")) {
      callback(error, "", 0);
      return;
    }

    const finish = (addresses: string[], addressFamily: number) => {
      if (addresses.length === 0) {
        callback(error, "", 0);
        return;
      }

      if (options.all) {
        callback(null, addresses.map((resolvedAddress) => ({ address: resolvedAddress, family: addressFamily })));
      } else {
        callback(null, addresses[0], addressFamily);
      }
    };

    if (options.family === 6) {
      resolve6(hostname, (resolveError, addresses) => {
        if (resolveError) callback(error, "", 0);
        else finish(addresses, 6);
      });
      return;
    }

    resolve4(hostname, (resolveError, addresses) => {
      if (!resolveError && addresses.length > 0) {
        finish(addresses, 4);
        return;
      }

      if (options.family === 4) {
        callback(error, "", 0);
        return;
      }

      resolve6(hostname, (ipv6Error, ipv6Addresses) => {
        if (ipv6Error) callback(error, "", 0);
        else finish(ipv6Addresses, 6);
      });
    });
  });
}

class DnsFallbackSocket extends Socket {
  override connect(options: SocketConnectOpts, connectionListener?: () => void): this;
  override connect(port: number, host: string, connectionListener?: () => void): this;
  override connect(port: number, connectionListener?: () => void): this;
  override connect(path: string, connectionListener?: () => void): this;
  override connect(
    optionsOrPortOrPath: SocketConnectOpts | number | string,
    hostOrListener?: string | (() => void),
    connectionListener?: () => void,
  ): this {
    if (typeof optionsOrPortOrPath === "number") {
      if (typeof hostOrListener === "string") {
        return super.connect(
          { port: optionsOrPortOrPath, host: hostOrListener, lookup: lookupWithDnsFallback },
          connectionListener,
        );
      }
      return super.connect(optionsOrPortOrPath, hostOrListener);
    }

    if (typeof optionsOrPortOrPath === "string") {
      return super.connect(
        optionsOrPortOrPath,
        typeof hostOrListener === "function" ? hostOrListener : undefined,
      );
    }

    const listener = typeof hostOrListener === "function" ? hostOrListener : connectionListener;
    if ("host" in optionsOrPortOrPath && typeof optionsOrPortOrPath.host === "string") {
      return super.connect({ ...optionsOrPortOrPath, lookup: lookupWithDnsFallback }, listener);
    }
    return super.connect(optionsOrPortOrPath, listener);
  }
}

function getConnectionString() {
  const configuredConnectionString =
    process.env.NODE_ENV === "development"
      ? process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL
      : process.env.DATABASE_URL;
  if (!configuredConnectionString) return undefined;

  const connectionUrl = new URL(configuredConnectionString);
  if (connectionUrl.searchParams.get("sslmode") === "require") {
    connectionUrl.searchParams.set("sslmode", "verify-full");
  }
  return connectionUrl.toString();
}

export const db =
  globalForDb.pool ??
  new Pool({
    connectionString: getConnectionString(),
    stream: () => new DnsFallbackSocket(),
  });

if (process.env.NODE_ENV !== "production") globalForDb.pool = db;
