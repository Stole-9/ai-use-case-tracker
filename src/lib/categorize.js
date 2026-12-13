import { supabase } from './supabase.js';

// Asks the Edge Function to categorize a saved use case. It never throws: a
// failure leaves the use case "Not categorized", and the next save tries again.
export async function categorizeUseCase(useCaseId, title, problem) {
  try {
    await supabase.functions.invoke('categorize-use-case', {
      body: { useCaseId, title, problem },
    });
  } catch {
    // Saving the use case has already succeeded.
  }
}
