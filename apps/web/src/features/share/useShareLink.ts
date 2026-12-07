import { useEffect, useState } from "react";
import type { LogoImage } from "../../engine/protocol";
import { encodeShared, shareUrl } from "./link";
import type { SharedDesign } from "./shared";
import { type SmallLogo, smallLogo } from "./smallLogo";

/** The link for `shared`, `undefined` while it is being compressed. Keep `shared` stable. */
export function useShareLink(shared: SharedDesign): string | undefined {
  const [link, setLink] = useState<string>();
  useEffect(() => {
    let live = true;
    encodeShared(shared).then((encoded) => {
      if (live) setLink(shareUrl(encoded));
    });
    return () => {
      live = false;
    };
  }, [shared]);
  return link;
}

export type SmallLogoState =
  | { readonly status: "none" | "reading" | "too_large" }
  | {
      readonly status: "ready";
      readonly small: SmallLogo;
    };

export function useSmallLogo(logo: LogoImage | undefined): SmallLogoState {
  const [state, setState] = useState<SmallLogoState>({ status: "none" });
  useEffect(() => {
    if (!logo) {
      setState({ status: "none" });
      return;
    }
    let live = true;
    setState({ status: "reading" });
    smallLogo(logo)
      .catch(() => undefined)
      .then((small) => {
        if (live) setState(small ? { status: "ready", small } : { status: "too_large" });
      });
    return () => {
      live = false;
    };
  }, [logo]);
  return state;
}
