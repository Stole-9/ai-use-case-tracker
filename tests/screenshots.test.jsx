import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App.jsx';

const fake = vi.hoisted(() => {
  const state = {};
  const session = { user: { id: 'user-1', email: 'test@example.com' } };
  const departments = [{ id: 'dep-1', name: 'Finance' }];

  function from(table) {
    const query = { table, action: 'select', filters: {} };
    const result = () => {
      if (table === 'departments') return { data: departments, error: null };
      if (table === 'profiles') {
        return {
          data: { id: 'user-1', full_name: 'Test User', role: state.role, department_id: 'dep-1' },
          error: null,
        };
      }
      state.calls.push(query);
      if (query.action !== 'select') return { data: [{ id: 'uc-1' }], error: null };
      return { data: query.one ? state.rows[0] : state.rows, error: null };
    };
    const builder = {
      select: () => builder,
      order: () => builder,
      eq: (column, value) => ((query.filters[column] = value), builder),
      insert: (values) => (Object.assign(query, { action: 'insert', values }), builder),
      update: (values) => (Object.assign(query, { action: 'update', values }), builder),
      delete: () => ((query.action = 'delete'), builder),
      single: () => ((query.one = true), builder),
      maybeSingle: () => ((query.one = true), builder),
      then: (resolve, reject) => Promise.resolve(result()).then(resolve, reject),
    };
    return builder;
  }

  const storage = {
    from: (bucket) => ({
      upload: async (path, file, options) => {
        state.uploads.push({ bucket, path, name: file.name, options });
        return { error: state.uploadError };
      },
      download: async (path) => {
        state.downloads.push(path);
        return state.missing
          ? { data: null, error: { message: 'not found' } }
          : { data: new Blob(['image']), error: null };
      },
      remove: async (paths) => {
        state.removed.push(...paths);
        return { error: null };
      },
    }),
  };

  const supabase = {
    auth: {
      onAuthStateChange: (callback) => {
        callback('INITIAL_SESSION', session);
        return { data: { subscription: { unsubscribe: () => {} } } };
      },
    },
    from,
    storage,
  };
  return { state, supabase };
});

vi.mock('../src/lib/supabase.js', () => ({ supabase: fake.supabase }));

const row = {
  id: 'uc-1',
  title: 'Draft offers',
  problem: 'Writing offers is slow',
  ai_tool: 'Claude',
  department_id: 'dep-1',
  hours_saved_per_week: 2,
  status: 'Idea',
  manager_comment: null,
  image_path: null,
  created_at: '2026-12-01T10:00:00Z',
  departments: { name: 'Finance' },
  author: { full_name: 'Ana' },
};
const withImage = { ...row, image_path: 'user-1/uc-1' };

const png = (name = 'shot.png', size = 10) =>
  new File([new Uint8Array(size)], name, { type: 'image/png' });

const callsFor = (action) => fake.state.calls.filter((call) => call.action === action);

function renderAt(path) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
  return userEvent.setup();
}

async function fillNewForm(user) {
  await screen.findByRole('option', { name: 'Finance' });
  await user.type(screen.getByLabelText('Title'), 'Summaries');
  await user.type(screen.getByLabelText('Problem it solves'), 'Long meetings');
  await user.selectOptions(screen.getByLabelText('AI tool used'), 'Copilot');
  await user.type(screen.getByLabelText('Hours saved per week'), '1');
}

const fileInput = () => screen.getByLabelText('Screenshot (optional)');
const save = (user) => user.click(screen.getByRole('button', { name: 'Save' }));

beforeEach(() => {
  Object.assign(fake.state, {
    role: 'employee',
    rows: [row],
    calls: [],
    uploads: [],
    downloads: [],
    removed: [],
    uploadError: null,
    missing: false,
  });
  // jsdom has no object URLs.
  URL.createObjectURL = vi.fn(() => 'blob:preview');
  URL.revokeObjectURL = vi.fn();
});

afterEach(() => vi.restoreAllMocks());

describe('attaching a screenshot', () => {
  it('uploads to the own folder after creating, then links it', async () => {
    const user = renderAt('/use-cases/new');
    await fillNewForm(user);
    await user.upload(fileInput(), png());
    expect(screen.getByAltText('Chosen screenshot')).toBeInTheDocument();
    await save(user);

    await screen.findByRole('heading', { name: 'My use cases' });
    expect(callsFor('insert')[0].values).not.toHaveProperty('image_path');
    expect(fake.state.uploads).toEqual([
      expect.objectContaining({ bucket: 'screenshots', path: 'user-1/uc-1', name: 'shot.png' }),
    ]);
    expect(callsFor('update')[0].values).toEqual({ image_path: 'user-1/uc-1' });
  });

  it('saves without an image as before', async () => {
    const user = renderAt('/use-cases/new');
    await fillNewForm(user);
    await save(user);

    await screen.findByRole('heading', { name: 'My use cases' });
    expect(fake.state.uploads).toHaveLength(0);
    expect(callsFor('update')).toHaveLength(0);
  });

  it('rejects other file types and files over 2 MB', async () => {
    const user = renderAt('/use-cases/new');
    await fillNewForm(user);

    await user.upload(fileInput(), png('huge.png', 2 * 1024 * 1024 + 1));
    expect(screen.getByText('The image is larger than 2 MB.')).toBeInTheDocument();

    // fireEvent skips the accept filter, like picking "All files" in the dialog.
    // It goes last: it leaves a stand-in file list on the input.
    fireEvent.change(fileInput(), {
      target: { files: [new File(['x'], 'notes.txt', { type: 'text/plain' })] },
    });
    expect(screen.getByText('Choose a PNG or JPG image.')).toBeInTheDocument();

    await save(user);
    await screen.findByRole('heading', { name: 'My use cases' });
    expect(fake.state.uploads).toHaveLength(0);
  });

  it('keeps the saved use case when the upload fails, without creating a copy', async () => {
    fake.state.uploadError = { message: 'boom' };
    const user = renderAt('/use-cases/new');
    await fillNewForm(user);
    await user.upload(fileInput(), png());
    await save(user);

    expect(await screen.findByRole('heading', { name: 'Edit use case' })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('screenshot could not be uploaded');

    fake.state.uploadError = null;
    await user.upload(await screen.findByLabelText('Screenshot (optional)'), png());
    await save(user);

    await screen.findByRole('heading', { name: 'My use cases' });
    expect(callsFor('insert')).toHaveLength(1);
  });
});

describe('an existing screenshot', () => {
  beforeEach(() => {
    fake.state.rows = [withImage];
  });

  it('can be replaced under the same name', async () => {
    const user = renderAt('/use-cases/uc-1/edit');
    expect(await screen.findByAltText('Current screenshot')).toBeInTheDocument();
    await user.upload(fileInput(), png('new.png'));
    await save(user);

    await screen.findByRole('heading', { name: 'My use cases' });
    expect(fake.state.uploads[0]).toMatchObject({ path: 'user-1/uc-1', options: { upsert: true } });
  });

  it('can be removed: unlinked first, then deleted', async () => {
    const user = renderAt('/use-cases/uc-1/edit');
    await user.click(await screen.findByRole('button', { name: 'Remove screenshot' }));
    await save(user);

    await screen.findByRole('heading', { name: 'My use cases' });
    expect(callsFor('update').at(-1).values).toEqual({ image_path: null });
    expect(fake.state.removed).toEqual(['user-1/uc-1']);
  });

  it('is deleted together with its use case', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const user = renderAt('/');
    await user.click(await screen.findByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(fake.state.removed).toEqual(['user-1/uc-1']));
  });

  it('is shown on the card and can be enlarged', async () => {
    const user = renderAt('/');
    await user.click(await screen.findByRole('button', { name: 'Enlarge: Screenshot for Draft offers' }));
    expect(screen.getByRole('button', { name: 'Close', hidden: true })).toBeInTheDocument();
  });

  it('is shown to a manager on the review screen', async () => {
    fake.state.role = 'manager';
    renderAt('/review');
    const card = within(await screen.findByRole('article', { name: 'Draft offers' }));
    expect(await card.findByAltText('Screenshot for Draft offers')).toBeInTheDocument();
    expect(fake.state.downloads).toContain('user-1/uc-1');
  });

  it('says so when the file is missing', async () => {
    fake.state.missing = true;
    renderAt('/');
    expect(await screen.findByText('Screenshot unavailable')).toBeInTheDocument();
  });
});
