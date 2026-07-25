import { TaskRepository } from "./task.repository.js";
import type { TaskCreateInput } from "./task.validators.js";

export class TaskService {
  constructor(private readonly taskRepository = new TaskRepository()) {}

  createTask(workspaceId: string, input: TaskCreateInput) {
    return this.taskRepository.create(workspaceId, input);
  }

  listTasks(workspaceId: string, assignedEmployeeId?: string) {
    return this.taskRepository.list(workspaceId, assignedEmployeeId);
  }

  updateTask(workspaceId: string, id: string, input: any) {
    return this.taskRepository.update(workspaceId, id, input);
  }
}
