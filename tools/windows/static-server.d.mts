import type { Server } from "node:http";
export function readBuildId(root: string): Promise<string | null>;
export function startStaticServer(options: {
  root: string;
  port: number;
  buildId?: string | null;
  onListening?: (url: string) => void;
  onError?: (error: Error) => void;
}): Server;
