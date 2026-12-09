export type BrowserPrincipal = {
    user_id: string;
    user_name: string;
    session_id: string;
    project_id?: string | null;
    project_name?: string | null;
    role?: string | null;
    scopes: string[];
    csrf_token?: string;
    memberships: {
        project_id: string;
        project_name: string;
        role: string;
    }[];
};
export type BrowserEnvelope = {
    csrf_token?: string;
    principal: BrowserPrincipal;
    absolute_expires_at?: string;
};
