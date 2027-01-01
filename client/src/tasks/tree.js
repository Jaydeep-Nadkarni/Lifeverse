// Changes to a list of tasks that each carry their `subtasks`.
export const replaceTask = (tasks, id, change) =>
  tasks.map((task) =>
    task.id === id
      ? change(task)
      : { ...task, subtasks: replaceTask(task.subtasks, id, change) },
  );

export const removeTask = (tasks, id) =>
  tasks
    .filter((task) => task.id !== id)
    .map((task) => ({ ...task, subtasks: removeTask(task.subtasks, id) }));
