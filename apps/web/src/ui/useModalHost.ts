import { useEffect, useState } from "react";

/** A modal dialog makes the rest of the page inert, so what must be heard or seen lives inside the one on top. */
export function useModalHost(): HTMLElement {
  const [host, setHost] = useState<HTMLElement>(() => document.body);
  useEffect(() => {
    let opened: HTMLElement[] = [];
    const update = () => {
      const modals = [...document.querySelectorAll<HTMLElement>("dialog:modal")];
      opened = [...opened.filter((dialog) => modals.includes(dialog))];
      for (const dialog of modals) if (!opened.includes(dialog)) opened.push(dialog);
      setHost(opened.at(-1) ?? document.body);
    };
    update();
    const observer = new MutationObserver(update);
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["open"],
    });
    return () => observer.disconnect();
  }, []);
  return host;
}
