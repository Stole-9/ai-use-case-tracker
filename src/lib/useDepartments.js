import { useEffect, useState } from 'react';
import { supabase } from './supabase.js';

// departments is null while loading.
export function useDepartments() {
  const [departments, setDepartments] = useState(null);
  const [departmentsError, setDepartmentsError] = useState('');

  useEffect(() => {
    let active = true;
    supabase
      .from('departments')
      .select('id, name')
      .order('name')
      .then(({ data, error }) => {
        if (!active) return;
        setDepartments(data ?? []);
        if (error) setDepartmentsError('Could not load departments. Refresh the page to try again.');
        else if (!data.length) setDepartmentsError('No departments are set up yet.');
      });
    return () => {
      active = false;
    };
  }, []);

  return { departments, departmentsError };
}
