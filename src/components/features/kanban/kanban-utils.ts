import { StandardTaskMetadata, Task } from "src/types/task";

export interface KanbanViewTask extends Task {
	parentTask: KanbanViewTask | null;
	subTasks: KanbanViewTask[];
	level: number; // Nesting level for indentation
	isInColumn: boolean; // Whether the task is in the current column
}

/**
 * Find the earliest date in a task's hierarchy (ancestors and childrens). It is used to assign a date to a task
 * that has not a date
 * @param task 
 * @param dateField 
 * @returns 
 */
export function findDateInTaskHierarchy(task: Task, dateField: string, allTasks: Task[]): number | undefined {

    // Helper function to process a task date
    const processTask = (metadata: StandardTaskMetadata) => {
        let taskDate: number | undefined;
        switch (dateField) {
            case "dueDate":
                taskDate = metadata.dueDate;
                break;
            case "scheduledDate":
                taskDate = metadata.scheduledDate;
                break;
            case "startDate":
                taskDate = metadata.startDate;
                break;
        }
        if (taskDate) {
            if (minDate === undefined || taskDate < minDate) {
                minDate = taskDate;
            }
        }
    }

    // Helper function to traverse task children recursively
    const traverse = (t: Task) => {
        const metadata = t.metadata || {};
        processTask(metadata);
        // Traverse children
        metadata.children.forEach((childId: string) => {
            const childTask = allTasks.find(task => task.id === childId);
            if (childTask) {
                traverse(childTask);
            }
        });
    };

    // 1. First find the minimal date in the ancestors
    let minDate: number | undefined = undefined;

    let parentTaskId: string | undefined = task.metadata?.parent;
    while(parentTaskId) {
        const parentTask = allTasks.find(task => task.id === parentTaskId);
        const metadata: StandardTaskMetadata | undefined = parentTask?.metadata
        if (metadata) {
            processTask(metadata);
            parentTaskId = metadata.parent;
        }
    }

    // 2. if found a date in ancestors, return it
    if(minDate !== undefined) {
        return minDate;
    }

    // 3. If not found, traverse the children to find the minimal date


    traverse(task);
    return minDate;
}


export function createTreeViewTasks(tasksInColumn: Task[], allTasks: Task[]): KanbanViewTask[] {
    var tasksMap: Map<string, KanbanViewTask> = new Map();

    // 1. First pass: Add all tasks in the column and their parents to the map
    for (const task of tasksInColumn) {
        const treeTask: KanbanViewTask = {
            ...task,
            parentTask: null,
            level: 0,
            isInColumn: true,
            subTasks: [],
        };
        tasksMap.set(task.id, treeTask);
    }

    // 2. Second pass: Add all parent tasks
    for (const task of tasksInColumn) {
        var tt = tasksMap.get(task.id);
        while(tt?.metadata.parent) {
            if(tasksMap.has(tt.metadata.parent)) break; // Parent already added
            const t = allTasks.find(task => task.id === tt!.metadata.parent);
            if (!t) break;
            tt = {
                ...t,
                parentTask: null,
                level: 0,
                isInColumn: false,
                subTasks: [],
            };
            tasksMap.set(tt.id, tt);
        }
    }

    // 3. Third pass: Set parentTask and level for each task
    tasksMap.forEach((treeTask) => {
        if (treeTask.metadata.parent) {
            const parentTask = tasksMap.get(treeTask.metadata.parent);
            if (parentTask) {
                treeTask.parentTask = parentTask;
                parentTask.subTasks.push(treeTask);
            }
        }
    });

    var rootTasks: KanbanViewTask[] = [];

    // 3. Collect root tasks (those without a parent in the map)
    tasksMap.forEach((treeTask) => {
        if (!treeTask.parentTask) {
            rootTasks.push(treeTask);
        }
    });

    return rootTasks;
}