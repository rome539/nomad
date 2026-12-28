import { PAGE_HASH } from "../browser-hash.generated";

// Continue public.ts's FNV-1a over the server revision. This yields exactly
// buildId(PAGE + SERVER_REV) without importing the page into ZoneDO.
declare const SERVER_REV: string | undefined;
function serverBuild(): string {
  let h = PAGE_HASH;
  const revision = typeof SERVER_REV === "string" ? SERVER_REV : "";
  for (let i = 0; i < revision.length; i++) {
    h = Math.imul(h ^ revision.charCodeAt(i), 16777619);
  }
  return (h >>> 0).toString(36);
}
export const BUILD_ID = serverBuild();
