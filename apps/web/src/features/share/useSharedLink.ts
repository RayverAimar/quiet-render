import { useEffect, useState } from "react";
import { cleanLogo } from "../create/style/processLogo";
import { decodeShared, type ReadLinkResult } from "./link";

async function readLink(fragment: string): Promise<ReadLinkResult> {
  const result = await decodeShared(fragment);
  if (!result.ok || !result.shared.logo) return result;
  const { logo: sent, ...shared } = result.shared;
  const logo = await cleanLogo(sent);
  return { ok: true, shared: logo ? { ...shared, logo } : shared };
}

/** `undefined` while the link is being read. */
export function useSharedLink(fragment: string | undefined): ReadLinkResult | undefined {
  const [result, setResult] = useState<ReadLinkResult>();
  useEffect(() => {
    let live = true;
    setResult(undefined);
    readLink(fragment ?? "").then((next) => {
      if (live) setResult(next);
    });
    return () => {
      live = false;
    };
  }, [fragment]);
  return result;
}
