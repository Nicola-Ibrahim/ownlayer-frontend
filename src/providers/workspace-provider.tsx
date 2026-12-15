"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  apiGeneration,
  ApiError,
  advanceApiGeneration,
  beginAuthenticatedMutation,
  beginSessionTransition,
  isApiGenerationCurrent,
  isStaleRequest,
  setActiveProject,
  setAuthenticationExpiryHandler,
  setSession,
} from "@/lib/api/client";
import type { BrowserPrincipal, CreatedOrganization, Organization, Project } from "@/lib/api/contracts";
import {
  bootstrapCsrf,
  getBrowserSession,
  getProfile,
  listOrganizations,
  listProjectMembers,
  logout,
} from "@/lib/api/identity";
import type { ProjectMember } from "@/lib/api/identity";
import { listProjects } from "@/lib/api/projects";
import {
  SAMPLE_MODE_KEY,
  SAMPLE_PROJECT_ID,
  isSampleWorkspaceEnabled,
  sampleOrganization,
  samplePrincipal,
  sampleProject,
  sampleProjects,
} from "@/lib/api/sample-workspace";

type Workspace = {
  principal: BrowserPrincipal | null;
  organizations: Organization[];
  projects: Project[];
  project: Project | null;
  loading: boolean;
  transitioning: boolean;
  error: string;
  refresh: () => Promise<void>;
  rememberOrganization: (organization: CreatedOrganization) => void;
  selectProject: (id: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const Context = createContext<Workspace | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [principal, setPrincipal] = useState<BrowserPrincipal | null>(null);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [transitioning, setTransitioning] = useState(false);
  const transitionLock = useRef(false);
  const mounted = useRef(false);
  const refreshSequence = useRef(0);

  const clear = useCallback((message?: string) => {
    beginSessionTransition();
    setPrincipal(null);
    setOrganizations([]);
    setProjects([]);
    setProject(null);
    setLoading(false);
    if (message) setError(message);
  }, []);

  const refresh = useCallback(async () => {
    if (isSampleWorkspaceEnabled()) {
      setPrincipal(samplePrincipal);
      setOrganizations([sampleOrganization]);
      setProjects(sampleProjects);
      setProject(sampleProject);
      setActiveProject(SAMPLE_PROJECT_ID);
      setError("");
      setLoading(false);
      return;
    }
    const sequence = ++refreshSequence.current;
    const gen = apiGeneration();
    const current = () =>
      mounted.current && sequence === refreshSequence.current && isApiGenerationCurrent(gen);
    setLoading(true);
    setError("");
    try {
      await getBrowserSession();
      if (!current()) return;
      const envelope = await bootstrapCsrf();
      if (!current()) return;
      setSession(envelope);
      const [profile, projectRows, organizationRows] = await Promise.all([
        getProfile(),
        listProjects(),
        listOrganizations(),
      ]);
      if (!current()) return;
      const nextPrincipal: BrowserPrincipal = {
        ...envelope.principal,
        user_name: profile.username,
        display_name: profile.display_name,
        role: null,
        scopes: [],
        memberships: [],
      };
      setPrincipal(nextPrincipal);
      setOrganizations(organizationRows);
      setProjects(projectRows);
      setProject(null);
      setActiveProject(null);
    } catch (cause) {
      if (current()) {
        beginSessionTransition();
        setPrincipal(null);
        setOrganizations([]);
        setProjects([]);
        setProject(null);
        if (!(cause instanceof ApiError && cause.status === 401))
          setError(cause instanceof Error ? cause.message : "Ownlayer is unavailable");
      }
    } finally {
      if (mounted.current && sequence === refreshSequence.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    setAuthenticationExpiryHandler(() => {
      refreshSequence.current += 1;
      beginSessionTransition();
      setPrincipal(null);
      setOrganizations([]);
      setProjects([]);
      setProject(null);
      setLoading(false);
      setError("Your session ended. Sign in again to continue.");
    });
    queueMicrotask(() => {
      if (!mounted.current) return;
      if (process.env.NODE_ENV === "development") {
        if (new URLSearchParams(window.location.search).get("sample") === "1")
          window.sessionStorage.setItem(SAMPLE_MODE_KEY, "enabled");
        if (isSampleWorkspaceEnabled()) {
          void refresh();
          return;
        }
      }
      void refresh();
    });
    return () => {
      mounted.current = false;
      refreshSequence.current += 1;
      setAuthenticationExpiryHandler(null);
    };
  }, [refresh]);

  const selectProject = useCallback(
    async (id: string) => {
      const next = projects.find((item) => item.project_id === id);
      if (transitionLock.current || !next || id === project?.project_id) return;
      if (isSampleWorkspaceEnabled()) {
        setProject(next);
        setActiveProject(id);
        setPrincipal((current) =>
          current
            ? {
                ...current,
                memberships: [{ project_id: id, project_name: next.name, role: "admin" }],
              }
            : current,
        );
        return;
      }
      transitionLock.current = true;
      setTransitioning(true);
      const gen = advanceApiGeneration();
      setActiveProject(id);
      setProject(next);
      setPrincipal((current) => (current ? { ...current, memberships: [] } : current));
      setError("");
      try {
        const members: ProjectMember[] = await listProjectMembers(id);
        if (!isApiGenerationCurrent(gen)) return;
        const membership = members.find(
          (member) => member.user_id === principal?.user_id && member.is_active,
        );
        setPrincipal((current) =>
          current
            ? {
                ...current,
                memberships: membership
                  ? [{ project_id: id, project_name: next.name, role: membership.role }]
                  : [],
              }
            : current,
        );
      } catch (cause) {
        if (!isApiGenerationCurrent(gen) || isStaleRequest(cause)) return;
        // The backend only exposes project member lists to administrators.
        // A forbidden response leaves management controls unavailable.
        if (!(cause instanceof ApiError && cause.status === 403))
          setError(cause instanceof Error ? cause.message : "Project role could not be loaded");
      } finally {
        transitionLock.current = false;
        if (mounted.current) setTransitioning(false);
      }
    },
    [projects, project?.project_id, principal?.user_id],
  );

  const signOut = useCallback(async () => {
    if (transitionLock.current) return;
    if (isSampleWorkspaceEnabled()) {
      window.sessionStorage.removeItem(SAMPLE_MODE_KEY);
      clear();
      return;
    }
    transitionLock.current = true;
    setTransitioning(true);
    const gen = beginAuthenticatedMutation();
    try {
      await logout();
      if (isApiGenerationCurrent(gen)) clear();
    } catch (cause) {
      if (isApiGenerationCurrent(gen)) setError(cause instanceof Error ? cause.message : "Sign out failed");
    } finally {
      transitionLock.current = false;
      if (mounted.current) setTransitioning(false);
    }
  }, [clear]);

  const rememberOrganization = useCallback((created: CreatedOrganization) => {
    setOrganizations((current) => {
      const organization: Organization = {
        ...created,
        max_projects: null,
        max_members: null,
      };
      return current.some((item) => item.organization_id === created.organization_id)
        ? current.map((item) => (item.organization_id === created.organization_id ? organization : item))
        : [...current, organization];
    });
  }, []);

  const value = useMemo(
    () => ({
      principal,
      organizations,
      projects,
      project,
      loading,
      transitioning,
      error,
      refresh,
      rememberOrganization,
      selectProject,
      signOut,
    }),
    [
      principal,
      organizations,
      projects,
      project,
      loading,
      transitioning,
      error,
      refresh,
      rememberOrganization,
      selectProject,
      signOut,
    ],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useWorkspace() {
  const value = useContext(Context);
  if (!value) throw new Error("WorkspaceProvider is missing");
  return value;
}
