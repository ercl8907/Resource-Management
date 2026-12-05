"use client";

import { useLayoutEffect, useRef, useState, useTransition } from "react";
import { saveItemData, type SaveItemDataState } from "./actions";

export type ItemField = {
  id: string;
  variable_name: string;
  variable_length: number;
};

const initialState: SaveItemDataState = { status: "idle", message: "" };

export function ItemFieldsForm({
  fields,
  managerItemId,
  initialValues = {},
}: {
  fields: ItemField[];
  managerItemId: string;
  initialValues?: Record<string, string>;
}) {
  const [state, setState] = useState<SaveItemDataState>(initialState);
  const [pending, startTransition] = useTransition();
  const isActive = useRef(true);

  // Cache Components keeps this page mounted when navigating away, so clear the
  // transient success/error message when Activity hides it.
  useLayoutEffect(() => {
    isActive.current = true;
    return () => {
      isActive.current = false;
      setState(initialState);
    };
  }, []);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);

    startTransition(async () => {
      const result = await saveItemData(initialState, formData);
      if (isActive.current) {
        setState(result);
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-md">
      <input type="hidden" name="managerItemId" value={managerItemId} />

      <div className="grid grid-cols-[max-content_minmax(0,1fr)] items-center gap-x-3 gap-y-4">
        {fields.map((field) => (
          <div key={field.id} className="contents">
            <label
              htmlFor={`item-variable-${field.id}`}
              className="text-sm font-medium text-zinc-900 dark:text-zinc-50"
            >
              {field.variable_name}:
            </label>
            <input
              id={`item-variable-${field.id}`}
              name={`item-variable-${field.id}`}
              type="text"
              maxLength={field.variable_length}
              defaultValue={initialValues[String(field.id)] ?? ""}
              className="min-w-0 w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder-zinc-400 outline-none transition focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50 dark:focus:border-zinc-50 dark:focus:ring-zinc-50"
            />
          </div>
        ))}
      </div>

      {state.message && (
        <p
          role={state.status === "error" ? "alert" : "status"}
          className={`mt-3 text-sm ${
            state.status === "error"
              ? "text-red-600 dark:text-red-400"
              : "text-green-600 dark:text-green-400"
          }`}
        >
          {state.message}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="mt-4 w-full cursor-pointer rounded-lg bg-zinc-950 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-zinc-50 dark:text-zinc-950 dark:hover:bg-zinc-200"
      >
        {pending ? "Saving..." : "Submit"}
      </button>
    </form>
  );
}
