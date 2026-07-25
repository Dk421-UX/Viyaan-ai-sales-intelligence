export interface ListResult<T> {
  items: T[];
  total: number;
}

export interface WorkspaceScopedQuery {
  workspaceId: string;
}
