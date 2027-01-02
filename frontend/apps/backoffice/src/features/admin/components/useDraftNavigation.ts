import { useCallback, useEffect } from "react";

/** Guard button actions, same-tab router links and document unloads while editing. */
export function useDraftNavigation(dirty: boolean, saving = false) {
  const canLeave = useCallback(
    () => !saving && (!dirty || window.confirm("Bỏ thay đổi chưa lưu?")),
    [dirty, saving],
  );

  useEffect(() => {
    if (!dirty && !saving) return;
    function onLink(event: MouseEvent) {
      if (
        event.defaultPrevented || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey ||
        !(event.target instanceof Element)
      ) return;
      const link = event.target.closest<HTMLAnchorElement>("a[href]");
      if (
        !link || link.hasAttribute("download") ||
        (link.target && link.target !== "_self") ||
        link.origin !== window.location.origin ||
        (link.pathname === window.location.pathname && link.search === window.location.search)
      ) return;
      if (!canLeave()) {
        event.preventDefault();
        event.stopPropagation();
      }
    }
    function onUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    // Check links in the surrounding admin menu before React Router handles them.
    document.addEventListener("click", onLink, true);
    window.addEventListener("beforeunload", onUnload);
    return () => {
      document.removeEventListener("click", onLink, true);
      window.removeEventListener("beforeunload", onUnload);
    };
  }, [canLeave, dirty, saving]);

  return canLeave;
}
