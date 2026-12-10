import axios from 'axios';
import { getApiBase } from '../lib/apiBase';

// baseURL is resolved on every request so a host (e.g. the Tauri desktop
// shell) can swap the backend port at runtime.
const api = axios.create({ withCredentials: true });
api.interceptors.request.use((config) => {
  config.baseURL = getApiBase();
  return config;
});

export interface SketchFile {
  name: string;
  content: string;
}

export interface FileGroup {
  groupId: string;
  files: SketchFile[];
}

// Phase 1 D1.3 — three-level visibility enum mirroring the backend
// projects.visibility column. Keep aligned with pro/backend/app/schemas/
// project.py::Visibility.
export type ProjectVisibility = 'public' | 'unlisted' | 'private';

export interface ProjectResponse {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  is_public: boolean;
  // Phase 1 D1.3 — present on rows after the migration; older serializations
  // (cached pages or rolled-back deploys) might miss it. Treat undefined as
  // 'public' if is_public is true, otherwise 'private', mirroring the
  // backend's _to_response fallback.
  visibility?: ProjectVisibility;
  board_type: string;
  files: SketchFile[]; // active board's files (legacy)
  file_groups: FileGroup[]; // all boards' file groups
  code: string; // legacy fallback
  components_json: string;
  wires_json: string;
  boards_json: string; // serialized BoardInstance[]
  libraries_json?: string; // P2.4 — declared library manifest (compile scope)
  owner_username: string;
  created_at: string;
  updated_at: string;
}

export interface ProjectSaveData {
  name: string;
  description?: string;
  is_public: boolean;
  // Phase 1 D1.3 — optional explicit visibility. When omitted the backend
  // resolves from `is_public` for backward compat with old clients. New
  // clients (ShareModal post-D1.4) always send this.
  visibility?: ProjectVisibility;
  board_type: string;
  files: SketchFile[]; // legacy: active board's files
  file_groups?: FileGroup[]; // multi-board: all groups
  code?: string; // legacy fallback
  components_json: string;
  wires_json: string;
  boards_json?: string; // serialized BoardInstance[]
  libraries_json?: string; // P2.4 — declared library manifest (compile scope)
}

export async function getMyProjects(): Promise<ProjectResponse[]> {
  const { data } = await api.get<ProjectResponse[]>('/projects');
  return data;
}

export async function getPublicProjects(): Promise<ProjectResponse[]> {
  const { data } = await api.get<ProjectResponse[]>('/projects/public');
  return data;
}

export async function getProjectById(id: string): Promise<ProjectResponse> {
  const { data } = await api.get<ProjectResponse>(`/projects/${id}`);
  return data;
}

export async function createProject(data: ProjectSaveData): Promise<ProjectResponse> {
  const { data: result } = await api.post<ProjectResponse>('/projects', data);
  return result;
}

export async function updateProject(
  id: string,
  data: Partial<ProjectSaveData>,
): Promise<ProjectResponse> {
  const { data: result } = await api.put<ProjectResponse>(`/projects/${id}`, data);
  return result;
}

export async function deleteProject(id: string): Promise<void> {
  await api.delete(`/projects/${id}`);
}

/** Optional overrides for a duplicate — the Duplicate dialog supplies name /
 *  description / visibility; omit any field to inherit the source. */
export interface DuplicateOptions {
  name?: string;
  description?: string;
  is_public?: boolean;
  visibility?: ProjectVisibility;
}

/** Clone a project (row + files) into the caller's account. Owners can
 *  duplicate any of their projects; public projects can be duplicated by
 *  anyone. With no options the copy takes the source name + " (copy)" and
 *  its visibility. Returns the freshly created copy. */
export async function duplicateProject(
  id: string,
  options?: DuplicateOptions,
): Promise<ProjectResponse> {
  const { data: result } = await api.post<ProjectResponse>(
    `/projects/${id}/duplicate`,
    options ?? {},
  );
  return result;
}

// Collaborator types
export interface CollaboratorResponse {
  id: string;
  project_id: string;
  user_id: string;
  permission: string;
  invited_by: string | null;
  accepted_at: string | null;
  created_at: string;
}

export interface CollaboratorAdd {
  user_id: string;
  permission: 'read' | 'write' | 'admin';
}

export interface CollaboratorUpdate {
  permission: 'read' | 'write' | 'admin';
}

export async function getCollaborators(projectId: string): Promise<CollaboratorResponse[]> {
  const { data } = await api.get<CollaboratorResponse[]>(`/projects/${projectId}/collaborators`);
  return data;
}

export async function addCollaborator(
  projectId: string,
  data: CollaboratorAdd,
): Promise<CollaboratorResponse> {
  const { data: result } = await api.post<CollaboratorResponse>(
    `/projects/${projectId}/collaborators`,
    data,
  );
  return result;
}

export async function updateCollaborator(
  projectId: string,
  userId: string,
  data: CollaboratorUpdate,
): Promise<CollaboratorResponse> {
  const { data: result } = await api.put<CollaboratorResponse>(
    `/projects/${projectId}/collaborators/${userId}`,
    data,
  );
  return result;
}

export async function removeCollaborator(projectId: string, userId: string): Promise<void> {
  await api.delete(`/projects/${projectId}/collaborators/${userId}`);
}

// Version types
export interface VersionResponse {
  id: string;
  project_id: string;
  author_id: string;
  message: string | null;
  created_at: string;
}

export interface VersionCreate {
  snapshot: Record<string, unknown>;
  message?: string;
}

export async function getVersions(projectId: string): Promise<VersionResponse[]> {
  const { data } = await api.get<VersionResponse[]>(`/projects/${projectId}/versions`);
  return data;
}

export async function createVersion(
  projectId: string,
  data: VersionCreate,
): Promise<VersionResponse> {
  const { data: result } = await api.post<VersionResponse>(
    `/projects/${projectId}/versions`,
    data,
  );
  return result;
}

export async function getVersion(projectId: string, versionId: string): Promise<VersionResponse> {
  const { data } = await api.get<VersionResponse>(`/projects/${projectId}/versions/${versionId}`);
  return data;
}
