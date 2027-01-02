import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createContext, useCallback, useContext, useEffect, useLayoutEffect,
  useRef, useState, type ReactNode,
} from "react";
import { fetchInternalMe, logoutInternal, type InternalMe } from "./api";
import "./internal-session.css";

const SESSION_SIGNAL = "veloaxis:backoffice:changed";
const LOGOUT_PENDING = "veloaxis:backoffice:signout-pending";

// Only a flag. A reload must not reopen an unconfirmed sign-out.
function markSignOut(pending: boolean) {
  try {
    if (pending) localStorage.setItem(LOGOUT_PENDING, "1");
    else localStorage.removeItem(LOGOUT_PENDING);
  } catch { /* The in-memory guard and BroadcastChannel still work. */ }
}

function signOutPending() {
  try { return localStorage.getItem(LOGOUT_PENDING) === "1"; }
  catch { return false; }
}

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
  sessionDestination: "/admin" | "/staff" | "/login" | null;
  acknowledgeDestination: () => void;
}

interface SessionState {
  user: InternalMe | null;
  initialized: boolean;
  blocked: boolean;
  problem: "verify" | "logout" | null;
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

// A second native modal stays accessible even while an unfinished confirmation
// dialog in the hidden workspace still owns the browser's top layer.
function SessionRetry({ signingOut, retry }: { signingOut: boolean; retry: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return <dialog className="office-session-retry" ref={ref} aria-labelledby="session-problem"
    onCancel={event => event.preventDefault()}>
    <h2 id="session-problem">{signingOut ? "Chưa thể đăng xuất" : "Chưa thể xác minh phiên"}</h2>
    <p>{signingOut ? "Phiên có thể vẫn còn hiệu lực. Kiểm tra kết nối và thử đăng xuất lại."
      : "Nội dung đang được ẩn. Kiểm tra kết nối và thử lại để tiếp tục."}</p>
    <button className="button primary" type="button" onClick={retry}>
      {signingOut ? "Thử đăng xuất lại" : "Thử lại"}
    </button>
  </dialog>;
}

export function InternalAuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<SessionState>(() => ({
    user: null, initialized: false, blocked: true, problem: null, generation: 0,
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

  const notifyTabs = useCallback((event: "changed" | "logout" = "changed") => {
    try {
      if (channel.current) {
        channel.current.postMessage(event);
        return;
      }
    } catch { /* Fall back to a storage event. */ }
    try {
      // An opaque event marker only; never a token, identity or user data.
      localStorage.setItem(SESSION_SIGNAL, crypto.randomUUID());
    } catch { /* Focus/visibility/pageshow verification still applies. */ }
  }, []);

  const applyIdentity = useCallback((next: InternalMe | null, announce: boolean, signedOut = false) => {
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
    if (signedOut) patch.destination = "/login";
    update({ ...patch, user: next, initialized: true, blocked, problem: null });
    if (announce && (changed || signedOut)) notifyTabs();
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

  const verify = useCallback(async (announce = false, changedElsewhere = false) => {
    block();
    if (loggingOut.current) return;
    // A newer focus / session-change signal supersedes an earlier read.
    abortVerification();
    if (signOutPending() || (current.current.problem === "logout" && !changedElsewhere)) {
      update({ problem: "logout" });
      return;
    }
    if (current.current.problem) update({ problem: null });
    const request = new AbortController();
    pending.current = request;
    try {
      const next = await fetchInternalMe(request.signal);
      if (pending.current !== request) return;
      applyIdentity(next, announce);
    } catch {
      // A failed read is not proof of logout. Keep drafts mounted, hidden and inert.
      if (pending.current === request) update({ problem: "verify" });
    } finally {
      if (pending.current === request) pending.current = null;
    }
  }, [abortVerification, applyIdentity, block, update]);

  useEffect(() => {
    const onSignal = () => { void verify(); };
    try {
      if (typeof BroadcastChannel !== "undefined") {
        channel.current = new BroadcastChannel(SESSION_SIGNAL);
        channel.current.onmessage = event => {
          if (event.data === "changed") void verify(false, true);
          if (event.data === "logout") {
            block();
            abortVerification();
            update({ problem: "logout" });
          }
        };
      }
    } catch { /* Fall back to storage + lifecycle events. */ }
    const onStorage = (event: StorageEvent) => {
      if (event.key === SESSION_SIGNAL && event.newValue) void verify(false, true);
      // BroadcastChannel can announce completion before this tab sees the
      // cleared marker. Recheck with the server before removing the gate.
      if (event.key === LOGOUT_PENDING && event.newValue === null &&
          current.current.problem === "logout") void verify(false, true);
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
  }, [abortVerification, block, update, verify]);

  const generation = session.generation;
  const setInternalUser = useCallback((next: InternalMe | null) => {
    // An async mutation from an already destroyed workspace is obsolete.
    if (current.current.generation !== generation || loggingOut.current || current.current.problem === "logout") return;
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
    const retry = current.current.problem === "logout";
    const previous = current.current.user;
    update({ problem: null });
    markSignOut(true);
    try {
      // A lost response can mean the server already closed the session.
      // Recheck on explicit retry, without logging out a different user.
      const active = retry ? await fetchInternalMe() : previous;
      if (active && previous && !sameIdentity(previous, active)) {
        markSignOut(false);
        applyIdentity(active, true);
        return;
      }
      if (active) await logoutInternal();
      markSignOut(false);
      applyIdentity(null, true, true);
    } catch {
      update({ problem: "logout" });
      notifyTabs("logout");
    } finally {
      loggingOut.current = false;
    }
  }, [abortVerification, applyIdentity, block, generation, notifyTabs, update]);

  const acknowledgeDestination = useCallback(() => {
    if (current.current.generation === generation && current.current.destination) update({ destination: null });
  }, [generation, update]);

  return (
    <InternalAuthContext.Provider value={{
      internalUser: session.user, isLoading: !session.initialized,
      setInternalUser, refreshInternalUser, logout,
      sessionDestination: session.destination, acknowledgeDestination,
    }}>
      {session.problem ? <SessionRetry signingOut={session.problem === "logout"}
        retry={() => void (session.problem === "logout" ? logout() : verify())} />
        : session.blocked && <p className="office-loading" role="status">Đang kiểm tra phiên…</p>}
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
