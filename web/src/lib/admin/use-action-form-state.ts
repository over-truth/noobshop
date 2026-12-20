import { useActionState } from "react";
import type { FormState } from "@/lib/action-state";

// Small wrapper so forms share the same action-state typing.
export function useActionFormState(action: (prev: FormState, formData: FormData) => Promise<FormState>) {
  return useActionState<FormState, FormData>(action, null);
}
