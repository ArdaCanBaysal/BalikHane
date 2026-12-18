// Araçlar (tools/*.ts) tsx ile Node'da çalışır; projede @types/node yok. tsc için gereken en küçük tanımlar.
declare const process: {
  argv: string[];
  env: Record<string, string | undefined>;
  exit(code?: number): never;
  stdout: { write(s: string): boolean };
};
declare module 'node:fs' {
  export function readFileSync(path: string, enc: 'utf8'): string;
  export function existsSync(path: string): boolean;
}
declare module 'node:path' {
  export function join(...p: string[]): string;
  export function resolve(...p: string[]): string;
}
