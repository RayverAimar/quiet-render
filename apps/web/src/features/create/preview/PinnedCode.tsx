import { type RefObject, useEffect, useState } from "react";
import { useSvgUrl } from "../../../engine/renderCache";
import { CodeImage } from "../../../ui";
import { useSession } from "../editor/session";
import { useEditor } from "../editor/useEditor";
import "./preview.css";

function useScrolledPast(target: RefObject<HTMLElement | null>): boolean {
  const [past, setPast] = useState(false);
  useEffect(() => {
    const element = target.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) =>
        setPast(entry !== undefined && !entry.isIntersecting && entry.boundingClientRect.top < 0),
      { rootMargin: "-25% 0px 0px 0px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [target]);
  return past;
}

/** Phones: a thumbnail of the live code while the stage is scrolled away above a long form. */
export function PinnedCode({ stage }: { readonly stage: RefObject<HTMLElement | null> }) {
  const { qr } = useSession();
  const { design } = useEditor();
  const past = useScrolledPast(stage);
  const url = useSvgUrl(past ? qr.svg : undefined);
  if (!url) return null;
  return (
    <div className="create-pinned" aria-hidden="true">
      <CodeImage design={design} src={url} alt="" className="create-pinned__code" />
    </div>
  );
}
