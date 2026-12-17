"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  apiGeneration,
  ApiError,
  advanceApiGeneration,
  beginAuthenticatedMutation,
  beginSessionTransition,
  isApiGenerationCurrent,
  setActiveProject,
  setAuthenticationExpiryHandler,
  setSession,
} from "@/lib/api/client";
import type { BrowserPrincipal, CreatedOrganization, Organization, Project } from "@/lib/api/contracts";
import { bootstrapCsrf, getBrowserSession, getProfile, listOrganizations, logout } from "@/lib/api/identity";
import { listProjects } from "@/lib/api/projects";
import {
  SAMPLE_MODE_KEY,
  SAMPLE_PROJECT_ID,
  sampleOrganization,
  samplePrincipal,
  sampleProject,
  sampleProjects,
} from "@/lib/sample/fixtures";
import { isSampleWorkspaceEnabled } from "@/lib/sample/session";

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
  rememberCreatedProject: (project: { project_id: string; name: string }) => void;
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
  const createdProjectAdmins = useRef(new Map<string, string>());

  const clear = useCallback((message?: string) => {
    beginSessionTransition();
    createdProjectAdmins.current.clear();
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
        memberships: [...createdProjectAdmins.current].map(([project_id, project_name]) => ({
          project_id,
          project_name,
          role: "admin",
        })),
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
      createdProjectAdmins.current.clear();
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
      advanceApiGeneration();
      setActiveProject(id);
      setProject(next);
      const createdProjectName = createdProjectAdmins.current.get(id);
      if (createdProjectName) {
        setPrincipal((current) =>
          current
            ? {
                ...current,
                memberships: [
                  ...current.memberships.filter((membership) => membership.project_id !== id),
                  { project_id: id, project_name: createdProjectName, role: "admin" },
                ],
              }
            : current,
        );
      }
      setError("");
      transitionLock.current = false;
      if (mounted.current) setTransitioning(false);
    },
    [projects, project?.project_id],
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

  const rememberCreatedProject = useCallback(
    (created: { project_id: string; name: string }) => {
      createdProjectAdmins.current.set(created.project_id, created.name);
      const createdProject = projects.find((item) => item.project_id === created.project_id);
      if (createdProject) {
        advanceApiGeneration();
        setActiveProject(created.project_id);
        setProject(createdProject);
      }
      setPrincipal((current) =>
        current
          ? {
              ...current,
              memberships: [
                ...current.memberships.filter((membership) => membership.project_id !== created.project_id),
                { project_id: created.project_id, project_name: created.name, role: "admin" },
              ],
            }
          : current,
      );
    },
    [projects],
  );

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
      rememberCreatedProject,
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
      rememberCreatedProject,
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
