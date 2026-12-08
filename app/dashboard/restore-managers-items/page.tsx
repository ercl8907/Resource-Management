"use client";

import { useEffect, useState } from "react";

type DeletedManager = {
  id: string;
  manager_name: string;
  parent_manager_name: string;
  template_name: string;
  subcategory_count: number;
  item_count: number;
};

type DeletedItem = {
  id: string;
  item_name: string;
  parent_manager_name: string;
};

export default function RestoreManagersItemsPage() {
  const [managers, setManagers] = useState<DeletedManager[]>([]);
  const [isLoadingManagers, setIsLoadingManagers] = useState(true);
  const [managersError, setManagersError] = useState<string | null>(null);
  const [restoringManagerId, setRestoringManagerId] = useState<string | null>(null);

  const [items, setItems] = useState<DeletedItem[]>([]);
  const [isLoadingItems, setIsLoadingItems] = useState(true);
  const [itemsError, setItemsError] = useState<string | null>(null);
  const [restoringItemId, setRestoringItemId] = useState<string | null>(null);

  useEffect(() => {
    async function loadManagers() {
      setIsLoadingManagers(true);
      setManagersError(null);
      try {
        const res = await fetch("/api/managers/deleted");
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
          managers?: DeletedManager[];
        };

        if (!res.ok) {
          setManagersError(data.error ?? "Could not load deleted managers. Please try again.");
          return;
        }

        setManagers(data.managers ?? []);
      } catch {
        setManagersError("Network error. Please try again.");
      } finally {
        setIsLoadingManagers(false);
      }
    }

    async function loadItems() {
      setIsLoadingItems(true);
      setItemsError(null);
      try {
        const res = await fetch("/api/items/deleted");
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
          items?: DeletedItem[];
        };

        if (!res.ok) {
          setItemsError(data.error ?? "Could not load deleted items. Please try again.");
          return;
        }

        setItems(data.items ?? []);
      } catch {
        setItemsError("Network error. Please try again.");
      } finally {
        setIsLoadingItems(false);
      }
    }

    loadManagers();
    loadItems();
  }, []);

  async function handleRestoreManager(id: string) {
    setRestoringManagerId(id);
    try {
      const res = await fetch(`/api/managers/${encodeURIComponent(id)}/restore`, {
        method: "PATCH",
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };

      if (!res.ok) {
        alert(data.error ?? "Failed to restore manager");
        return;
      }

      setManagers((prev) => prev.filter((manager) => manager.id !== id));
    } catch {
      alert("Network error. Please try again.");
    } finally {
      setRestoringManagerId(null);
    }
  }

  async function handleRestoreItem(id: string) {
    setRestoringItemId(id);
    try {
      const res = await fetch(`/api/items/${encodeURIComponent(id)}/restore`, {
        method: "PATCH",
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };

      if (!res.ok) {
        alert(data.error ?? "Failed to restore item");
        return;
      }

      setItems((prev) => prev.filter((item) => item.id !== id));
    } catch {
      alert("Network error. Please try again.");
    } finally {
      setRestoringItemId(null);
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
          Restore Managers/Items
        </h1>
      </div>

      <div className="grid min-h-0 flex-1 gap-6 xl:grid-cols-2">
        <div className="flex min-h-0 flex-col gap-3">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
            Deleted Managers
          </h2>

          {isLoadingManagers ? (
            <p className="text-sm text-zinc-600 dark:text-zinc-400">Loading...</p>
          ) : managersError ? (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              {managersError}
            </p>
          ) : (
            <div className="min-h-0 flex-1 overflow-auto rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="sticky top-0 z-10 bg-zinc-50 dark:bg-zinc-900">
                  <tr className="border-b border-zinc-200 dark:border-zinc-800">
                    <th className="px-4 py-3 text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                      Manager Name
                    </th>
                    <th className="px-4 py-3 text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                      Parent Manager
                    </th>
                    <th className="px-4 py-3 text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                      Template Name
                    </th>
                    <th className="w-32 px-4 py-3 text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                      Subcategories
                    </th>
                    <th className="w-28 px-4 py-3 text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                      Total Items
                    </th>
                    <th className="w-24 px-4 py-3 text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {managers.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-3 text-sm text-zinc-600 dark:text-zinc-400"
                      >
                        No Managers Found
                      </td>
                    </tr>
                  ) : (
                    managers.map((manager) => (
                      <tr
                        key={manager.id}
                        className="border-b border-zinc-200 transition last:border-b-0 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900"
                      >
                        <td className="px-4 py-3 font-medium text-zinc-900 dark:text-zinc-50">
                          {manager.manager_name}
                        </td>
                        <td className="px-4 py-3 text-zinc-600 dark:text-zinc-400">
                          {manager.parent_manager_name}
                        </td>
                        <td className="px-4 py-3 text-zinc-600 dark:text-zinc-400">
                          {manager.template_name}
                        </td>
                        <td className="px-4 py-3 text-zinc-600 dark:text-zinc-400">
                          {manager.subcategory_count}
                        </td>
                        <td className="px-4 py-3 text-zinc-600 dark:text-zinc-400">
                          {manager.item_count}
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            disabled={restoringManagerId === manager.id}
                            onClick={() => handleRestoreManager(manager.id)}
                            className="rounded bg-zinc-100 px-3 py-1 text-sm font-semibold text-zinc-900 transition hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
                          >
                            {restoringManagerId === manager.id ? "Restoring..." : "Restore"}
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="flex min-h-0 flex-col gap-3">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
            Deleted Items
          </h2>

          {isLoadingItems ? (
            <p className="text-sm text-zinc-600 dark:text-zinc-400">Loading...</p>
          ) : itemsError ? (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              {itemsError}
            </p>
          ) : (
            <div className="min-h-0 flex-1 overflow-auto rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="sticky top-0 z-10 bg-zinc-50 dark:bg-zinc-900">
                  <tr className="border-b border-zinc-200 dark:border-zinc-800">
                    <th className="px-4 py-3 text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                      Item Name
                    </th>
                    <th className="px-4 py-3 text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                      Parent Manager
                    </th>
                    <th className="w-24 px-4 py-3 text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {items.length === 0 ? (
                    <tr>
                      <td
                        colSpan={3}
                        className="px-4 py-3 text-sm text-zinc-600 dark:text-zinc-400"
                      >
                        No Items Found
                      </td>
                    </tr>
                  ) : (
                    items.map((item) => (
                      <tr
                        key={item.id}
                        className="border-b border-zinc-200 transition last:border-b-0 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900"
                      >
                        <td className="px-4 py-3 font-medium text-zinc-900 dark:text-zinc-50">
                          {item.item_name}
                        </td>
                        <td className="px-4 py-3 text-zinc-600 dark:text-zinc-400">
                          {item.parent_manager_name}
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            disabled={restoringItemId === item.id}
                            onClick={() => handleRestoreItem(item.id)}
                            className="rounded bg-zinc-100 px-3 py-1 text-sm font-semibold text-zinc-900 transition hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
                          >
                            {restoringItemId === item.id ? "Restoring..." : "Restore"}
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
