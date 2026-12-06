"use client";

import { useState } from "react";
import { TaskForm } from "./TaskForm";
import { TaskList } from "./TaskList";

interface TaskCenterProps {
  projects: { id: string; type: string }[];
  departments: { id: string; name: string }[];
}

export function TaskCenter({ projects, departments }: TaskCenterProps) {
  const [refresh, setRefresh] = useState(0);

  return (
    <>
      <section>
        <h2 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">建立新任務</h2>
        <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5">
          <TaskForm
            projects={projects}
            departments={departments}
            onSuccess={() => setRefresh((n) => n + 1)}
          />
        </div>
      </section>

      <section>
        <h2 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">任務佇列</h2>
        <TaskList refresh={refresh} />
      </section>
    </>
  );
}
