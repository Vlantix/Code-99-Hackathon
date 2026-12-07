"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Copy, Download, FileUp, Loader2, Upload, X } from "lucide-react";

type Barangay = {
  id: string;
  name: string;
  city: string | null;
};

type ParsedRow = {
  name: string;
  email: string;
  role: string;
  department: string;
  errors: string[];
};

type ImportResult = {
  email: string;
  name: string;
  status: "created" | "failed";
  error?: string;
  temporaryPassword?: string;
};

const TEMPLATE_CSV = [
  "name,email,role,department",
  "Maria Santos,maria.santos@barangay.gov.ph,barangay_official,Barangay San Antonio",
  "Jose Cruz,jose.cruz@iloilo.gov.ph,admin,City Administrator",
].join("\n");

const MAX_ROWS = 100;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeRole(value: string) {
  const role = value.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (role === "admin" || role === "administrator") return "admin";
  if (
    role === "barangay_official" ||
    role === "official" ||
    role === "barangay_officer" ||
    role === "staff"
  ) {
    return "barangay_official";
  }
  return null;
}

function normalizeDepartment(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/^(barangay|baranggay|brgy\.?|bgy\.?)\s+/i, "")
    .replace(/\s+/g, " ");
}

/** Minimal RFC 4180 reader: quoted fields, escaped quotes, CRLF or LF. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quoted) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        field += char;
      }
      continue;
    }
    if (char === '"') {
      quoted = true;
      continue;
    }
    if (char === ",") {
      row.push(field);
      field = "";
      continue;
    }
    if (char === "\r") continue;
    if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      continue;
    }
    field += char;
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((cells) => cells.some((cell) => cell.trim() !== ""));
}

function validateRows(raw: string[][], barangays: Barangay[]): ParsedRow[] {
  const first = raw[0]?.map((cell) => cell.trim().toLowerCase()) ?? [];
  const hasHeader = first.includes("email") || first.includes("name");
  const header = hasHeader ? first : [];
  const column = (key: string, fallback: number) => {
    const index = header.indexOf(key);
    return index === -1 ? fallback : index;
  };
  const indexes = {
    name: column("name", 0),
    email: column("email", 1),
    role: column("role", 2),
    department: column("department", 3),
  };
  const body = hasHeader ? raw.slice(1) : raw;
  const seen = new Set<string>();

  return body.slice(0, MAX_ROWS).map((cells) => {
    const name = (cells[indexes.name] ?? "").trim();
    const email = (cells[indexes.email] ?? "").trim().toLowerCase();
    const role = normalizeRole(cells[indexes.role] ?? "");
    const department = (cells[indexes.department] ?? "").trim();
    const errors: string[] = [];

    if (name.length < 2 || name.length > 100) {
      errors.push("Name must be 2–100 characters.");
    }
    if (!EMAIL_PATTERN.test(email)) {
      errors.push("Enter a valid email address.");
    } else if (seen.has(email)) {
      errors.push("Duplicate email in this file.");
    } else {
      seen.add(email);
    }
    if (!role) {
      errors.push("Role must be barangay_official or admin.");
    }
    if (role === "barangay_official") {
      if (!department) {
        errors.push("Department (barangay) is required.");
      } else if (
        !barangays.some(
          (option) =>
            normalizeDepartment(option.name) === normalizeDepartment(department),
        )
      ) {
        errors.push("Not an active barangay.");
      }
    }

    return {
      name,
      email,
      role: role ?? (cells[indexes.role] ?? "").trim(),
      department,
      errors,
    };
  });
}

export function StaffImportDialog({
  open,
  barangays,
  onClose,
  onImported,
}: {
  open: boolean;
  barangays: Barangay[];
  onClose: () => void;
  onImported: () => void | Promise<void>;
}) {
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [fileName, setFileName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<ImportResult[] | null>(null);
  const [copied, setCopied] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, busy, onClose]);

  const validRows = useMemo(
    () => rows.filter((row) => row.errors.length === 0),
    [rows],
  );
  const invalidCount = rows.length - validRows.length;

  if (!open) return null;

  const reset = () => {
    setRows([]);
    setFileName(null);
    setError(null);
    setResults(null);
    setCopied(false);
    if (fileRef.current) fileRef.current.value = "";
  };

  const downloadTemplate = () => {
    const blob = new Blob([TEMPLATE_CSV], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "esumbong-staff-template.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const readFile = async (file: File) => {
    setError(null);
    setResults(null);
    setFileName(file.name);
    try {
      const parsed = parseCsv(await file.text());
      if (parsed.length === 0) {
        setRows([]);
        setError("That file has no account rows.");
        return;
      }
      setRows(validateRows(parsed, barangays));
    } catch {
      setRows([]);
      setError("Could not read that file. Export it as CSV and try again.");
    }
  };

  const runImport = async () => {
    if (validRows.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/staff/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rows: validRows.map(({ name, email, role, department }) => ({
            name,
            email,
            role,
            department,
          })),
        }),
      });
      const json = (await response.json()) as {
        results?: ImportResult[];
        error?: string;
      };
      if (!json.results) {
        throw new Error(json.error ?? "Could not import the accounts.");
      }
      setResults(json.results);
      await onImported();
    } catch (importError) {
      setError(
        importError instanceof Error
          ? importError.message
          : "Could not import the accounts.",
      );
    } finally {
      setBusy(false);
    }
  };

  const created = results?.filter((row) => row.status === "created") ?? [];
  const failed = results?.filter((row) => row.status === "failed") ?? [];

  const copyCredentials = () => {
    const text = created
      .map((row) => `${row.email} — ${row.temporaryPassword ?? ""}`)
      .join("\n");
    void navigator.clipboard
      .writeText(text)
      .then(() => setCopied(true))
      .catch(() => setError("Could not copy automatically. Select the text manually."));
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-slate-900/40 p-4 sm:items-center"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="staff-import-title"
        className="w-full max-w-[720px] rounded-xl border border-slate-200 bg-white shadow-xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 py-3">
          <div>
            <h2
              id="staff-import-title"
              className="flex items-center gap-1.5 text-[13px] font-extrabold tracking-tight text-slate-900"
            >
              <FileUp className="h-3.5 w-3.5 text-blue-600" />
              Import staff accounts
            </h2>
            <p className="mt-0.5 text-[10.5px] leading-4 text-slate-500">
              Upload a CSV of up to {MAX_ROWS} people. Every row is checked
              before any account is created.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close import dialog"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={downloadTemplate}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-[10.5px] font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <Download className="h-3 w-3" />
              Download template
            </button>
            <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-[#2563eb] px-2.5 text-[10.5px] font-bold text-white transition hover:bg-blue-700">
              <Upload className="h-3 w-3" />
              Choose CSV
              <input
                ref={fileRef}
                type="file"
                accept=".csv,text/csv"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void readFile(file);
                }}
              />
            </label>
            {fileName && (
              <span className="truncate text-[10px] text-slate-500">
                {fileName} · {rows.length} row{rows.length === 1 ? "" : "s"}
              </span>
            )}
          </div>

          <p className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-[10.5px] leading-4 text-slate-600">
            Columns: <span className="font-semibold">name, email, role, department</span>.
            Role is{" "}
            <span className="font-mono">barangay_official</span> or{" "}
            <span className="font-mono">admin</span>; for officials the
            department must be an existing barangay. Temporary passwords are
            generated for you.
          </p>

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-2 text-[10.5px] text-red-700"
            >
              {error}
            </p>
          )}

          {rows.length > 0 && !results && (
            <div className="overflow-hidden rounded-lg border border-slate-200">
              <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-2.5 py-1.5">
                <span className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-slate-500">
                  Preview
                </span>
                <span className="text-[10.5px] text-slate-500">
                  {validRows.length} ready
                  {invalidCount > 0 ? ` · ${invalidCount} with errors` : ""}
                </span>
              </div>
              <div className="max-h-[260px] overflow-y-auto">
                <table className="w-full border-collapse text-left">
                  <thead className="sticky top-0 bg-white">
                    <tr className="text-[10px] uppercase tracking-wide text-slate-400">
                      <th className="px-2.5 py-1.5 font-semibold">Name</th>
                      <th className="px-2.5 py-1.5 font-semibold">Email</th>
                      <th className="px-2.5 py-1.5 font-semibold">Role</th>
                      <th className="px-2.5 py-1.5 font-semibold">Department</th>
                      <th className="px-2.5 py-1.5 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.map((row, index) => (
                      <tr key={`${row.email}-${index}`} className="align-top">
                        <td className="px-2.5 py-1.5 text-[10.5px] text-slate-800">
                          {row.name || "—"}
                        </td>
                        <td className="px-2.5 py-1.5 text-[10.5px] text-slate-600">
                          {row.email || "—"}
                        </td>
                        <td className="px-2.5 py-1.5 text-[10.5px] text-slate-600">
                          {row.role || "—"}
                        </td>
                        <td className="px-2.5 py-1.5 text-[10.5px] text-slate-600">
                          {row.department || "—"}
                        </td>
                        <td className="px-2.5 py-1.5 text-[10px]">
                          {row.errors.length === 0 ? (
                            <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 font-semibold text-emerald-700">
                              <Check className="h-2.5 w-2.5" />
                              Ready
                            </span>
                          ) : (
                            <span className="text-red-700">
                              {row.errors.join(" ")}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {results && (
            <div className="space-y-2">
              <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-2 text-[10.5px] text-emerald-800">
                {created.length} created
                {failed.length > 0 ? ` · ${failed.length} not created` : ""}.
                Hand each temporary password over in person — it is shown once.
              </p>
              {created.length > 0 && (
                <div className="rounded-lg border border-amber-300 bg-amber-50 p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-amber-800">
                      One-time credentials
                    </span>
                    <button
                      type="button"
                      onClick={copyCredentials}
                      className="inline-flex h-6 items-center gap-1 rounded-md border border-amber-300 bg-white px-1.5 text-[10.5px] font-semibold text-amber-900 hover:bg-amber-100"
                    >
                      {copied ? (
                        <Check className="h-2.5 w-2.5" />
                      ) : (
                        <Copy className="h-2.5 w-2.5" />
                      )}
                      {copied ? "Copied" : "Copy all"}
                    </button>
                  </div>
                  <ul className="mt-1.5 max-h-40 space-y-1 overflow-y-auto font-mono text-[10px] text-amber-950">
                    {created.map((row) => (
                      <li key={row.email} className="flex justify-between gap-2">
                        <span className="truncate">{row.email}</span>
                        <span className="shrink-0">{row.temporaryPassword}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {failed.length > 0 && (
                <ul className="max-h-32 space-y-1 overflow-y-auto text-[10px] text-red-700">
                  {failed.map((row) => (
                    <li key={row.email}>
                      <span className="font-semibold">{row.email}</span>:{" "}
                      {row.error}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-4 py-3">
          {results ? (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-8 items-center rounded-lg bg-[#2563eb] px-3 text-[10.5px] font-bold text-white transition hover:bg-blue-700"
            >
              Done
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={reset}
                disabled={busy || rows.length === 0}
                className="h-8 rounded-lg border border-slate-200 px-3 text-[10.5px] font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => void runImport()}
                disabled={busy || validRows.length === 0}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#2563eb] px-3 text-[10.5px] font-bold text-white transition hover:bg-blue-700 disabled:opacity-50"
              >
                {busy ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Upload className="h-3 w-3" />
                )}
                {busy
                  ? "Creating accounts…"
                  : `Create ${validRows.length} account${validRows.length === 1 ? "" : "s"}`}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
