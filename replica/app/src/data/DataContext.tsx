import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { DataLayer, Session } from './DataLayer';
import { createFakeData } from './fakeData';
import { createSupabaseData } from './supabaseData';

// EXPO_PUBLIC_* values are public by design (bundled into the app). Only the anon key goes here; never the service-role key.
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const data: DataLayer = url && anonKey ? createSupabaseData(url, anonKey) : createFakeData();

interface Ctx { data: DataLayer; session: Session | null; ready: boolean; version: number; refreshSession: () => Promise<void> }
const DataCtx = createContext<Ctx | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [version, setVersion] = useState(0);
  const refreshSession = useCallback(async () => { setSession(await data.getSession()); setReady(true); }, []);
  useEffect(() => { refreshSession(); return data.subscribe(() => { setVersion((v) => v + 1); refreshSession(); }); }, [refreshSession]);
  const value = useMemo(() => ({ data, session, ready, version, refreshSession }), [session, ready, version, refreshSession]);
  return <DataCtx.Provider value={value}>{children}</DataCtx.Provider>;
}

export function useData(): Ctx {
  const c = useContext(DataCtx);
  if (!c) throw new Error('useData outside DataProvider');
  return c;
}

/** Re-runs `load` whenever data changes. */
export function useQuery<T>(load: () => Promise<T>, deps: unknown[]): { value: T | undefined; loading: boolean; error: Error | null } {
  const { version } = useData();
  const [state, setState] = useState<{ value: T | undefined; loading: boolean; error: Error | null }>({ value: undefined, loading: true, error: null });
  useEffect(() => {
    let live = true;
    load().then((value) => live && setState({ value, loading: false, error: null }), (error) => live && setState((s) => ({ ...s, loading: false, error })));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, ...deps]);
  return state;
}
