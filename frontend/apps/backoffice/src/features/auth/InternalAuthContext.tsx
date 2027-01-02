import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createContext, useCallback, useContext, useEffect, useLayoutEffect,
  useRef, useState, type ReactNode,
} from "react";
import { fetchInternalMe, logoutInternal, type InternalMe } from "./api";
import "./internal-session.css";

const SESSION_SIGNAL = "veloaxis:backoffice:changed";
const newPrivateClient = () => new QueryClient({
  defaultOptions: { queries: {
    retry: false, staleTime: 30_000,
    // Do not refetch private data on focus/reconnect before /internal/me.
    refetchOnWindowFocus: false, refetchOnReconnect: false,
  } },
});

interface InternalAuthContextValue {
  internalUser: InternalMe | null;
  isLoading: boolean;
  setInternalUser: (user: InternalMe | null) => void;
  refreshInternalUser: () => Promise<void>;
  logout: () => Promise<void>;
  sessionDestination: "/admin" | "/staff" | null;
  acknowledgeDestination: () => void;
}

interface SessionState {
  user: InternalMe | null;
  initialized: boolean;
  blocked: boolean;
  generation: number;
  client: QueryClient;
  destination: InternalAuthContextValue["sessionDestination"];
}

const InternalAuthContext = createContext<InternalAuthContextValue | null>(null);

function sameIdentity(previous: InternalMe | null, next: InternalMe | null) {
  if (!previous || !next) return previous === next;
  return previous.id === next.id && previous.username === next.username &&
    previous.role === next.role && previous.status === next.status;
}

function applyGate(element: HTMLDivElement | null, blocked: boolean) {
  if (!element) return;
  element.toggleAttribute("data-session-blocked", blocked);
  element.inert = blocked;
}

export function InternalAuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<SessionState>(() => ({
    user: null, initialized: false, blocked: true, generation: 0,
    client: newPrivateClient(), destination: null,
  }));
  const current = useRef(session);
  const gate = useRef<HTMLDivElement>(null);
  const pending = useRef<AbortController | null>(null);
  const channel = useRef<BroadcastChannel | null>(null);
  const suspended = useRef(false);
  const loggingOut = useRef(false);

  const update = useCallback((patch: Partial<SessionState>) => {
    const next = { ...current.current, ...patch };
    current.current = next;
    setSession(next);
  }, []);

  // Hide synchronously in the browser event, not after an async React render.
  // Keep the mounted tree (including drafts and dialogs) until identity is known.
  const block = useCallback(() => {
    applyGate(gate.current, true);
    if (!current.current.blocked) update({ blocked: true });
  }, [update]);

  useLayoutEffect(() => {
    applyGate(gate.current, session.blocked);
  });

  const notifyTabs = useCallback(() => {
    try {
      if (channel.current) {
        channel.current.postMessage("changed");
        return;
      }
    } catch { /* Fall back to a storage event. */ }
    try {
      // An opaque event marker only; never a token, identity or user data.
      localStorage.setItem(SESSION_SIGNAL, crypto.randomUUID());
    } catch { /* Focus/visibility/pageshow verification still applies. */ }
  }, []);

  const applyIdentity = useCallback((next: InternalMe | null, announce: boolean) => {
    // A non-active account is not an authorized internal session.
    if (next?.status && next.status !== "ACTIVE") next = null;
    const previous = current.current;
    const changed = !sameIdentity(previous.user, next);
    let patch: Partial<SessionState> = {};
    if (changed) {
      // Never let an earlier session's reads or late callbacks write into a
      // new user's cache. Reset mounted drafts/dialogs only on identity change.
      void previous.client.cancelQueries();
      previous.client.clear();
      patch = {
        generation: previous.generation + 1,
        client: newPrivateClient(),
        destination: previous.user && next ? (next.role === "ADMIN" ? "/admin" : "/staff") : null,
      };
    }
    const blocked = suspended.current || document.visibilityState === "hidden";
    update({ ...patch, user: next, initialized: true, blocked });
    if (announce && changed) notifyTabs();
    if (!changed && next && !blocked && !announce) {
      // Resume ordinary stale reads only after a successful foreground check.
      // Do not retry permission errors automatically (that could loop).
      void previous.client.refetchQueries({
        type: "active", stale: true, predicate: query => query.state.status === "success",
      });
    }
  }, [notifyTabs, update]);

  const abortVerification = useCallback(() => {
    pending.current?.abort();
    pending.current = null;
  }, []);

  const verify = useCallback(async (announce = false) => {
    block();
    if (loggingOut.current) return;
    // A newer focus / session-change signal supersedes an earlier read.
    abortVerification();
    const request = new AbortController();
    pending.current = request;
    let next: InternalMe | null = null;
    try {
      next = await fetchInternalMe(request.signal);
    } catch {
      // Fail closed if the server cannot confirm the session.
    }
    if (request.signal.aborted || pending.current !== request) return;
    pending.current = null;
    applyIdentity(next, announce);
  }, [abortVerification, applyIdentity, block]);

  useEffect(() => {
    const onSignal = () => { void verify(); };
    try {
      if (typeof BroadcastChannel !== "undefined") {
        channel.current = new BroadcastChannel(SESSION_SIGNAL);
        channel.current.onmessage = event => {
          if (event.data === "changed") onSignal();
        };
      }
    } catch { /* Fall back to storage + lifecycle events. */ }
    const onStorage = (event: StorageEvent) => {
      if (event.key === SESSION_SIGNAL && event.newValue) onSignal();
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") block();
      else onSignal();
    };
    const onFocus = () => {
      if (document.visibilityState !== "hidden") onSignal();
    };
    const onPageHide = () => { suspended.current = true; block(); };
    const onPageShow = () => { suspended.current = false; onSignal(); };

    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", onFocus);
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("pageshow", onPageShow);
    window.addEventListener("online", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    void verify();
    return () => {
      abortVerification();
      channel.current?.close();
      channel.current = null;
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener("online", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [abortVerification, block, verify]);

  const generation = session.generation;
  const setInternalUser = useCallback((next: InternalMe | null) => {
    // An async mutation from an already destroyed workspace is obsolete.
    if (current.current.generation !== generation || loggingOut.current) return;
    block();
    abortVerification();
    applyIdentity(next, true);
  }, [abortVerification, applyIdentity, block, generation]);

  const refreshInternalUser = useCallback(async () => {
    if (current.current.generation === generation) await verify(true);
  }, [generation, verify]);

  const logout = useCallback(async () => {
    if (current.current.generation !== generation || loggingOut.current) return;
    loggingOut.current = true;
    block();
    abortVerification();
    try {
      await logoutInternal();
    } finally {
      loggingOut.current = false;
      applyIdentity(null, true);
    }
  }, [abortVerification, applyIdentity, block, generation]);

  const acknowledgeDestination = useCallback(() => {
    if (current.current.generation === generation && current.current.destination) update({ destination: null });
  }, [generation, update]);

  return (
    <InternalAuthContext.Provider value={{
      internalUser: session.user, isLoading: !session.initialized,
      setInternalUser, refreshInternalUser, logout,
      sessionDestination: session.destination, acknowledgeDestination,
    }}>
      {session.blocked && <p className="office-loading" role="status">Đang kiểm tra phiên…</p>}
      <div ref={gate} className="internal-session-content" data-session-blocked={session.blocked ? "" : undefined} inert={session.blocked}>
        {session.initialized && <QueryClientProvider key={generation} client={session.client}>
          {children}
        </QueryClientProvider>}
      </div>
    </InternalAuthContext.Provider>
  );
}

export function useInternalAuth(): InternalAuthContextValue {
  const context = useContext(InternalAuthContext);
  if (!context) throw new Error("InternalAuthProvider is missing");
  return context;
}
