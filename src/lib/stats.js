import { AI_TOOLS, CATEGORIES, STATUSES } from './constants.js';

const sum = (rows) => rows.reduce((total, row) => total + Number(row.hours_saved_per_week), 0);

// Rounded for display only, so that sums of decimals stay exact enough.
export const formatNumber = (value) => String(Math.round(value * 100) / 100);

// Every dashboard figure. Hours count only use cases that are "In use".
export function summarize(useCases, departments) {
  const inUse = useCases.filter((row) => row.status === 'In use');
  const totalHours = sum(inUse);

  return {
    total: useCases.length,
    totalHours,
    inUseCount: inUse.length,
    pipelineCount: useCases.filter((row) => row.status === 'Idea' || row.status === 'Testing').length,
    averageHours: inUse.length ? totalHours / inUse.length : null,
    statusCounts: STATUSES.map((status) => ({
      status,
      count: useCases.filter((row) => row.status === status).length,
    })),
    // All statuses. "Not categorized" appears only when some have no category.
    categoryCounts: [
      ...CATEGORIES.map((category) => ({
        category,
        count: useCases.filter((row) => row.category === category).length,
      })),
      { category: 'Not categorized', count: useCases.filter((row) => !row.category).length },
    ].filter(({ category, count }) => category !== 'Not categorized' || count > 0),
    // All statuses. Ties keep the order of AI_TOOLS.
    toolCounts: AI_TOOLS.map((tool) => ({
      tool,
      count: useCases.filter((row) => row.ai_tool === tool).length,
    }))
      .filter(({ count }) => count > 0)
      .sort((a, b) => b.count - a.count),
    // Same order as the departments given, so each keeps its chart colour.
    departments: departments.map(({ id, name }) => {
      const rows = inUse.filter((row) => row.department_id === id);
      return { id, name, hours: sum(rows), inUseCount: rows.length };
    }),
  };
}
