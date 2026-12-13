import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import BarChart from '../components/charts/BarChart.jsx';
import DonutChart from '../components/charts/DonutChart.jsx';
import Loading from '../components/Loading.jsx';
import { dataErrorMessage } from '../lib/errors.js';
import { formatNumber, summarize } from '../lib/stats.js';
import { supabase } from '../lib/supabase.js';
import { useDepartments } from '../lib/useDepartments.js';
import { alertBox, card, muted, textLink } from '../lib/ui.js';

// Checked to stay distinct for colour-blind readers. Assigned in department name order.
const DEPARTMENT_COLORS = ['#4f46e5', '#0ea5e9', '#d97706', '#7c3aed', '#059669'];
const OTHER_COLOR = '#71717a';
const STATUS_COLORS = {
  Idea: '#0ea5e9',
  Testing: '#f59e0b',
  'In use': '#10b981',
  Rejected: '#f43f5e',
};

const cardClass = `${card} p-5`;

function Card({ title, note, className = '', children }) {
  return (
    <section aria-label={title} className={`${cardClass} ${className}`}>
      <h2 className="font-semibold">{title}</h2>
      <p className={`mb-4 text-xs ${muted}`}>{note}</p>
      {children}
    </section>
  );
}

function Tile({ title, value, note, hero }) {
  const style = hero
    ? 'rounded-2xl bg-linear-to-br from-brand-600 to-accent-600 p-5 text-white shadow-sm sm:col-span-2'
    : cardClass;
  return (
    <div role="group" aria-label={title} className={style}>
      <p className={`text-sm ${hero ? 'text-indigo-100' : muted}`}>{title}</p>
      <p className={`font-semibold tabular-nums ${hero ? 'text-5xl' : 'text-3xl'}`}>{value}</p>
      <p className={`text-xs ${hero ? 'text-indigo-100' : muted}`}>{note}</p>
    </div>
  );
}

const Empty = ({ children }) => <p className={`py-6 text-center text-sm ${muted}`}>{children}</p>;

export default function Dashboard() {
  const [useCases, setUseCases] = useState(null); // null = loading
  const [message, setMessage] = useState('');
  const { departments, departmentsError } = useDepartments();

  useEffect(() => {
    let active = true;
    // The database returns every row to managers only.
    supabase
      .from('use_cases')
      .select('ai_tool, status, hours_saved_per_week, department_id, category')
      .then(({ data, error }) => {
        if (!active) return;
        setUseCases(data ?? []);
        if (error) setMessage(dataErrorMessage(error, 'Could not load the dashboard. Refresh the page.'));
      });
    return () => {
      active = false;
    };
  }, []);

  const heading = <h1 className="mb-6 text-2xl font-semibold">Dashboard</h1>;

  // No figures on an error: zeros would look like real numbers.
  if (message || departmentsError) {
    return (
      <>
        {heading}
        <p role="alert" className={alertBox}>
          {message || departmentsError}
        </p>
      </>
    );
  }
  if (useCases === null || departments === null) {
    return (
      <>
        {heading}
        <Loading shape="dashboard" />
      </>
    );
  }

  const stats = summarize(useCases, departments);
  const byDepartment = stats.departments.map((department, index) => ({
    ...department,
    color: DEPARTMENT_COLORS[index] ?? OTHER_COLOR,
  }));
  const slices = byDepartment
    .filter((d) => d.hours > 0)
    .map((d) => ({ label: d.name, value: d.hours, color: d.color }));
  const ranked = [...byDepartment].sort((a, b) => b.hours - a.hours);
  const maxHours = Math.max(...ranked.map((d) => d.hours), 1);
  const noHours = (
    <Empty>
      No hours yet. Mark a use case <b>In use</b> on the{' '}
      <Link to="/review" className={textLink}>
        Review page
      </Link>
      .
    </Empty>
  );

  return (
    <>
      {heading}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Tile
          hero
          title="Hours saved per week"
          value={formatNumber(stats.totalHours)}
          note="Only use cases that are In use"
        />
        <Tile title="In use" value={stats.inUseCount} note={`of ${stats.total} use cases`} />
        <Tile title="In pipeline" value={stats.pipelineCount} note="Idea and Testing" />
        <Tile
          title="Average hours"
          value={stats.averageHours === null ? '–' : formatNumber(stats.averageHours)}
          note="Per use case In use, per week"
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card title="Most used AI tools" note="Use cases per tool, all statuses" className="lg:col-span-2">
          {stats.toolCounts.length ? (
            <BarChart
              label="Use cases per AI tool"
              items={stats.toolCounts.map(({ tool, count }) => ({
                label: tool,
                value: count,
                color: DEPARTMENT_COLORS[0],
                tooltip: `${tool}: ${count} of ${stats.total} use cases`,
              }))}
            />
          ) : (
            <Empty>No use cases yet.</Empty>
          )}
        </Card>

        <Card title="Hours saved by department" note="Per week, only use cases In use">
          {slices.length ? (
            <DonutChart label="Share of saved hours by department" unit="h / week" items={slices} />
          ) : (
            noHours
          )}
        </Card>

        <Card title="Use cases per status" note="All use cases">
          <BarChart
            label="Use cases per status"
            items={stats.statusCounts.map(({ status, count }) => ({
              label: status,
              value: count,
              color: STATUS_COLORS[status],
              tooltip: `${status}: ${count} of ${stats.total} use cases`,
            }))}
          />
        </Card>

        <Card title="Use cases per category" note="Chosen by AI, all use cases" className="lg:col-span-3">
          <BarChart
            label="Use cases per category"
            wideLabels
            items={stats.categoryCounts.map(({ category, count }) => ({
              label: category,
              value: count,
              color: category === 'Not categorized' ? OTHER_COLOR : DEPARTMENT_COLORS[0],
              tooltip: `${category}: ${count} of ${stats.total} use cases`,
            }))}
          />
        </Card>

        <Card title="Departments" note="Hours per week, only use cases In use" className="lg:col-span-2">
          <table className="w-full text-sm">
            <thead className={`text-left text-xs ${muted}`}>
              <tr>
                <th scope="col" className="pb-2 font-medium">Department</th>
                <th scope="col" className="w-1/3 pb-2">
                  <span className="sr-only">Share</span>
                </th>
                <th scope="col" className="pb-2 text-right font-medium">Hours / week</th>
                <th scope="col" className="pb-2 text-right font-medium">In use</th>
              </tr>
            </thead>
            <tbody>
              {ranked.map((d) => (
                <tr key={d.id} className="border-t border-zinc-100 hover:bg-zinc-50 dark:border-white/10 dark:hover:bg-white/5">
                  <th scope="row" className="py-2 text-left font-normal">{d.name}</th>
                  <td aria-hidden="true" className="px-3">
                    <span
                      className="block h-1.5 rounded-full"
                      style={{ width: `${(d.hours / maxHours) * 100}%`, backgroundColor: d.color }}
                    />
                  </td>
                  <td className="text-right font-medium tabular-nums">{formatNumber(d.hours)}</td>
                  <td className="text-right tabular-nums">{d.inUseCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>
    </>
  );
}
