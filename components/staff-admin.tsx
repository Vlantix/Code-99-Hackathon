"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Building2,
  Check,
  Copy,
  FileUp,
  KeyRound,
  Loader2,
  LocateFixed,
  UserPlus,
} from "lucide-react";
import { useLocationPrompt } from "@/components/location-dialog";
import { StaffImportDialog } from "@/components/staff-import-dialog";

type StaffMember = {
  id: string;
  email: string | null;
  full_name: string;
  role: "admin" | "barangay_official";
  barangay_id: string | null;
  barangay_name: string | null;
  created_at: string;
};

type Barangay = {
  id: string;
  name: string;
  city: string | null;
  latitude: number | null;
  longitude: number | null;
};

/**
 * A cursor-friendly replacement for the native barangay <select>. Native option
 * rows ignore CSS cursors in most browsers, so this renders real buttons.
 */
function BarangaySelect({
  value,
  onChange,
  options,
  placeholder,
  disabled = false,
}: {
  value: string;
  onChange: (value: string) => void;
  options: Barangay[];
  placeholder: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [open]);

  const selected = options.find((option) => option.id === value);
  const label = selected
    ? selected.city
      ? `${selected.name}, ${selected.city}`
      : selected.name
    : placeholder;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
        className="flex h-8 w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2 text-left text-[11px] text-slate-700 outline-none transition focus:border-teal-400 focus:ring-2 focus:ring-teal-100 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span className="truncate">{label}</span>
        <span className="shrink-0 text-slate-400">▾</span>
      </button>
      {open && (
        <div className="absolute z-30 mt-1 max-h-56 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
          <button
            type="button"
            onClick={() => {
              onChange("");
              setOpen(false);
            }}
            className="block w-full cursor-pointer px-2 py-1.5 text-left text-[11px] text-slate-400 hover:bg-slate-50"
          >
            {placeholder}
          </button>
          {options.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => {
                onChange(option.id);
                setOpen(false);
              }}
              className={`block w-full cursor-pointer px-2 py-1.5 text-left text-[11px] hover:bg-slate-50 ${
                option.id === value ? "bg-teal-50 font-semibold text-teal-700" : "text-slate-700"
              }`}
            >
              {option.city ? `${option.name}, ${option.city}` : option.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** "lat, lng" as typed or captured from the device; null when left blank. */
function parseCoordinates(
  value: string,
): { latitude: number; longitude: number } | null | "invalid" {
  const trimmed = value.trim();
  if (!trimmed) return null;

  const parts = trimmed.split(/[,\s]+/).filter(Boolean);
  if (parts.length !== 2) return "invalid";

  const latitude = Number(parts[0]);
  const longitude = Number(parts[1]);
  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    return "invalid";
  }

  return { latitude, longitude };
}

export function StaffAdmin() {
  const [staff, setStaff] = useState<StaffMember[] | null>(null);
  const [barangays, setBarangays] = useState<Barangay[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [credentials, setCredentials] = useState<{
    email: string;
    password: string;
  } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const location = useLocationPrompt();

  const [official, setOfficial] = useState({
    fullName: "",
    email: "",
    barangayId: "",
  });
  const [barangay, setBarangay] = useState({ name: "", city: "" });
  const [coordsText, setCoordsText] = useState("");

  // Pure fetch: returns data so callers own the state updates.
  const fetchDirectory = useCallback(async () => {
    const [staffResponse, barangayResponse] = await Promise.all([
      fetch("/api/admin/staff", { cache: "no-store" }),
      fetch("/api/barangays", { cache: "no-store" }),
    ]);
    const staffJson = (await staffResponse.json()) as {
      staff?: StaffMember[];
      error?: string;
    };
    const barangayJson = (await barangayResponse.json()) as {
      barangays?: Barangay[];
      error?: string;
    };

    if (staffResponse.status === 401 || barangayResponse.status === 401) {
      throw new Error(
        "Your session has expired. Sign in again, then reload this page.",
      );
    }
    if (!staffResponse.ok) {
      throw new Error(staffJson.error ?? "Could not load staff accounts.");
    }
    if (!barangayResponse.ok) {
      throw new Error(barangayJson.error ?? "Could not load barangays.");
    }

    return {
      staff: staffJson.staff ?? [],
      barangays: barangayJson.barangays ?? [],
    };
  }, []);

  useEffect(() => {
    let active = true;

    const run = async () => {
      try {
        const directory = await fetchDirectory();
        if (!active) return;
        setStaff(directory.staff);
        setBarangays(directory.barangays);
        setError(null);
      } catch (loadError) {
        if (!active) return;
        setStaff([]);
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Could not load staff accounts.",
        );
      }
    };

    void run();
    return () => {
      active = false;
    };
  }, [fetchDirectory]);

  const refresh = async () => {
    const directory = await fetchDirectory();
    setStaff(directory.staff);
    setBarangays(directory.barangays);
  };

  const reset = () => {
    setError(null);
    setNotice(null);
    setCredentials(null);
  };

  const createBarangay = async (event: React.FormEvent) => {
    event.preventDefault();
    reset();

    const coords = parseCoordinates(coordsText);
    if (coords === "invalid") {
      setError(
        "Enter coordinates as latitude, longitude — for example 10.72020, 122.56210.",
      );
      return;
    }

    setBusy("barangay");
    try {
      const response = await fetch("/api/admin/barangays", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...barangay,
          latitude: coords?.latitude ?? null,
          longitude: coords?.longitude ?? null,
        }),
      });
      const json = (await response.json()) as { message?: string; error?: string };
      if (!response.ok) throw new Error(json.error ?? "Could not add the barangay.");
      setBarangay({ name: "", city: "" });
      setCoordsText("");
      setNotice(json.message ?? "Barangay added.");
      await refresh();
    } catch (createError) {
      setError(
        createError instanceof Error
          ? createError.message
          : "Could not add the barangay.",
      );
    } finally {
      setBusy(null);
    }
  };

  const createOfficial = async (event: React.FormEvent) => {
    event.preventDefault();
    reset();
    setBusy("official");
    try {
      const response = await fetch("/api/admin/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(official),
      });
      const json = (await response.json()) as {
        message?: string;
        temporaryPassword?: string;
        error?: string;
      };
      if (!response.ok) throw new Error(json.error ?? "Could not create the account.");

      if (json.temporaryPassword) {
        setCredentials({
          email: official.email.trim().toLowerCase(),
          password: json.temporaryPassword,
        });
      }
      setOfficial({ fullName: "", email: "", barangayId: "" });
      setNotice(json.message ?? "Account created.");
      await refresh();
    } catch (createError) {
      setError(
        createError instanceof Error
          ? createError.message
          : "Could not create the account.",
      );
    } finally {
      setBusy(null);
    }
  };

  const resetPassword = async (member: StaffMember) => {
    reset();
    setBusy(member.id);
    try {
      const response = await fetch("/api/admin/staff", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: member.id, resetPassword: true }),
      });
      const json = (await response.json()) as {
        message?: string;
        temporaryPassword?: string;
        error?: string;
      };
      if (!response.ok) throw new Error(json.error ?? "Could not reset the password.");
      if (json.temporaryPassword) {
        setCredentials({
          email: member.email ?? "",
          password: json.temporaryPassword,
        });
      }
      setNotice(json.message ?? "Temporary password generated.");
    } catch (resetError) {
      setError(
        resetError instanceof Error
          ? resetError.message
          : "Could not reset the password.",
      );
    } finally {
      setBusy(null);
    }
  };

  const demote = async (member: StaffMember) => {
    reset();
    setBusy(member.id);
    try {
      const response = await fetch("/api/admin/staff", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: member.id, role: "citizen" }),
      });
      const json = (await response.json()) as { message?: string; error?: string };
      if (!response.ok) throw new Error(json.error ?? "Could not update the account.");
      setNotice(json.message ?? "Account updated.");
      await refresh();
    } catch (demoteError) {
      setError(
        demoteError instanceof Error
          ? demoteError.message
          : "Could not update the account.",
      );
    } finally {
      setBusy(null);
    }
  };

  const assignBarangay = async (member: StaffMember, barangayId: string) => {
    if (!barangayId) return;
    reset();
    setBusy(member.id);
    try {
      const response = await fetch("/api/admin/staff", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: member.id, barangayId }),
      });
      const json = (await response.json()) as { message?: string; error?: string };
      if (!response.ok) {
        throw new Error(json.error ?? "Could not assign the barangay.");
      }
      setNotice(json.message ?? "Barangay assigned.");
      await refresh();
    } catch (assignError) {
      setError(
        assignError instanceof Error
          ? assignError.message
          : "Could not assign the barangay.",
      );
    } finally {
      setBusy(null);
    }
  };

  const captureNewBarangayLocation = async () => {
    reset();
    setBusy("location");
    try {
      const position = await location.requestLocation();
      if (
        !position ||
        position.latitude === null ||
        position.longitude === null
      ) {
        return;
      }

      const formatted = `${position.latitude.toFixed(5)}, ${position.longitude.toFixed(5)}`;
      setCoordsText(formatted);

      // Ask the server what barangay this position is in, so the form is ready
      // to submit without typing the name and city by hand.
      let place: { name: string | null; city: string | null } | null = null;
      try {
        const response = await fetch("/api/admin/barangays/reverse", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            latitude: position.latitude,
            longitude: position.longitude,
          }),
        });
        if (response.ok) {
          const json = (await response.json()) as {
            place?: { name: string | null; city: string | null } | null;
          };
          place = json.place ?? null;
        }
      } catch {
        // The coordinates are still usable; the name just has to be typed.
      }

      const detectedName = place?.name
        ? /^(barangay|baranggay|brgy\.?|bgy\.?)\s/i.test(place.name)
          ? place.name
          : `Barangay ${place.name}`
        : null;

      if (detectedName || place?.city) {
        // Keep anything already typed; only fill what is empty.
        setBarangay((current) => ({
          name: current.name.trim() ? current.name : (detectedName ?? current.name),
          city: current.city.trim() ? current.city : (place?.city ?? current.city),
        }));
      }

      setNotice(
        detectedName
          ? `Detected ${detectedName}${place?.city ? `, ${place.city}` : ""} at these coordinates. Check the name, then press Add barangay.`
          : `Coordinates captured: ${formatted}, but the barangay name could not be detected. Type it, then press Add barangay.`,
      );
    } catch (locationError) {
      setError(
        locationError instanceof Error
          ? locationError.message
          : "Could not read your location.",
      );
    } finally {
      setBusy(null);
    }
  };

  const detectMissingLocations = async () => {
    reset();
    setBusy("geocode");
    let updatedTotal = 0;
    let remaining = 0;

    try {
      // Each call geocodes a small batch (Nominatim allows ~1 request/second).
      for (let pass = 0; pass < 20; pass += 1) {
        const response = await fetch("/api/admin/barangays/geocode", {
          method: "POST",
        });
        const json = (await response.json()) as {
          updated?: number;
          failed?: number;
          remaining?: number;
          error?: string;
        };
        if (!response.ok) {
          throw new Error(json.error ?? "Could not detect barangay locations.");
        }

        updatedTotal += json.updated ?? 0;
        remaining = json.remaining ?? 0;

        if (remaining === 0) break;
        if ((json.updated ?? 0) === 0) break;
        setNotice(`Detecting locations... ${remaining} left`);
      }

      setNotice(
        `Detected locations for ${updatedTotal} barangay${
          updatedTotal === 1 ? "" : "s"
        }.${remaining > 0 ? ` ${remaining} still need a manual pin.` : ""}`,
      );
      await refresh();
    } catch (detectError) {
      setError(
        detectError instanceof Error
          ? detectError.message
          : "Could not detect barangay locations.",
      );
    } finally {
      setBusy(null);
    }
  };

  const setBarangayLocation = async (option: Barangay) => {
    reset();
    setBusy(option.id);
    try {
      const position = await location.requestLocation();
      if (
        !position ||
        position.latitude === null ||
        position.longitude === null
      ) {
        return;
      }
      const response = await fetch("/api/admin/barangays", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: option.id,
          latitude: position.latitude,
          longitude: position.longitude,
        }),
      });
      const json = (await response.json()) as { message?: string; error?: string };
      if (!response.ok) {
        throw new Error(json.error ?? "Could not save the barangay location.");
      }
      setNotice(json.message ?? "Barangay location saved.");
      await refresh();
    } catch (locationError) {
      setError(
        locationError instanceof Error
          ? locationError.message
          : "Could not save the barangay location.",
      );
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1080px] px-4 py-5 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[19px] font-extrabold tracking-tight text-slate-900">
            Staff &amp; Barangay Accounts
          </h1>
          <p className="mt-0.5 text-[11.5px] text-slate-500">
            Create barangay officials, add barangays, and issue temporary
            passwords. Officials only see reports for the barangay you assign.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setImportOpen(true)}
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-[10.5px] font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          <FileUp className="h-3 w-3" />
          Import CSV
        </button>
      </header>

      {error && (
        <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-700">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] text-emerald-800">
          {notice}
        </p>
      )}

      {credentials && (
        <div className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3.5">
          <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-amber-800">
            One-time credentials — hand over in person
          </p>
          <dl className="mt-2 space-y-1 font-mono text-[11px] text-amber-950">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-amber-800">Email</dt>
              <dd className="truncate">{credentials.email}</dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-amber-800">Password</dt>
              <dd className="truncate">{credentials.password}</dd>
            </div>
          </dl>
          <div className="mt-2 flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard
                  .writeText(
                    `Email: ${credentials.email}\nTemporary password: ${credentials.password}`,
                  )
                  .then(() => setNotice("Credentials copied to clipboard."))
                  .catch(() =>
                    setError(
                      "Could not copy automatically. Select and copy the text manually.",
                    ),
                  );
              }}
              className="inline-flex h-7 items-center gap-1.5 rounded-md border border-amber-300 bg-white px-2 text-[10px] font-semibold text-amber-900 hover:bg-amber-100"
            >
              <Copy className="h-3 w-3" />
              Copy
            </button>
            <button
              type="button"
              onClick={() => setCredentials(null)}
              className="h-7 rounded-md px-2 text-[10px] font-semibold text-amber-800 hover:bg-amber-100"
            >
              Done
            </button>
          </div>
        </div>
      )}

      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="flex items-center gap-1.5 text-[11px] font-bold text-slate-900">
            <UserPlus className="h-3.5 w-3.5 text-teal-600" />
            New barangay official
          </p>
          <form onSubmit={createOfficial} className="mt-3 space-y-2">
            <label className="block">
              <span className="mb-1 block text-[10.5px] font-semibold text-slate-600">
                Full name
              </span>
              <input
                value={official.fullName}
                onChange={(event) =>
                  setOfficial((current) => ({
                    ...current,
                    fullName: event.target.value,
                  }))
                }
                required
                minLength={2}
                maxLength={100}
                placeholder="Maria Santos"
                className="h-8 w-full rounded-lg border border-slate-200 px-2.5 text-[11px] outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-100"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[10.5px] font-semibold text-slate-600">
                Email address
              </span>
              <input
                type="email"
                value={official.email}
                onChange={(event) =>
                  setOfficial((current) => ({
                    ...current,
                    email: event.target.value,
                  }))
                }
                required
                placeholder="official@barangay.gov.ph"
                className="h-8 w-full rounded-lg border border-slate-200 px-2.5 text-[11px] outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-100"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[10.5px] font-semibold text-slate-600">
                Assigned barangay
              </span>
              <BarangaySelect
                value={official.barangayId}
                onChange={(value) =>
                  setOfficial((current) => ({ ...current, barangayId: value }))
                }
                options={barangays}
                placeholder="Select barangay..."
                disabled={barangays.length === 0}
              />
            </label>
            <button
              type="submit"
              disabled={busy === "official" || barangays.length === 0 || !official.barangayId}
              className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg bg-[#168a83] text-[10.5px] font-bold text-white transition hover:bg-teal-700 disabled:opacity-50"
            >
              {busy === "official" ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <UserPlus className="h-3 w-3" />
              )}
              Create official account
            </button>
            {barangays.length === 0 && (
              <p className="text-[10.5px] text-amber-700">
                Add a barangay first — officials must be scoped to one.
              </p>
            )}
          </form>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="flex items-center gap-1.5 text-[11px] font-bold text-slate-900">
            <Building2 className="h-3.5 w-3.5 text-teal-600" />
            Add a barangay
          </p>
          <form onSubmit={createBarangay} className="mt-3 space-y-2">
            <label className="block">
              <span className="mb-1 block text-[10.5px] font-semibold text-slate-600">
                Barangay name
              </span>
              <input
                value={barangay.name}
                onChange={(event) =>
                  setBarangay((current) => ({ ...current, name: event.target.value }))
                }
                required
                minLength={2}
                maxLength={120}
                placeholder="Barangay San Antonio"
                className="h-8 w-full rounded-lg border border-slate-200 px-2.5 text-[11px] outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-100"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[10.5px] font-semibold text-slate-600">
                City (optional)
              </span>
              <input
                value={barangay.city}
                onChange={(event) =>
                  setBarangay((current) => ({ ...current, city: event.target.value }))
                }
                maxLength={120}
                placeholder="Iloilo City"
                className="h-8 w-full rounded-lg border border-slate-200 px-2.5 text-[11px] outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-100"
              />
            </label>
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] font-semibold text-slate-600">
                  Coordinates
                </span>
                <button
                  type="button"
                  onClick={() => void captureNewBarangayLocation()}
                  disabled={busy === "location"}
                  className="inline-flex h-6 shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-white px-1.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60"
                >
                  {busy === "location" ? (
                    <Loader2 className="h-2.5 w-2.5 animate-spin" />
                  ) : (
                    <LocateFixed className="h-2.5 w-2.5" />
                  )}
                  {busy === "location" ? "Detecting…" : "Use my location"}
                </button>
              </div>
              <input
                value={coordsText}
                onChange={(event) => setCoordsText(event.target.value)}
                placeholder="Not pinned — detected from the name and city"
                aria-label="Barangay coordinates"
                className="mt-1.5 h-7 w-full rounded-md border border-slate-200 bg-white px-2 font-mono text-[10px] text-slate-700 outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-100"
              />
              <p className="mt-1 text-[10px] leading-3 text-slate-500">
                Latitude, longitude. Leave blank to let the server geocode the
                name.
              </p>
            </div>
            <button
              type="submit"
              disabled={busy === "barangay"}
              className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 text-[10.5px] font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              {busy === "barangay" ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Check className="h-3 w-3" />
              )}
              Add barangay
            </button>
            {barangays.some((option) => option.latitude === null) && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2">
                <p className="text-[10px] leading-3 text-amber-900">
                  {
                    barangays.filter((option) => option.latitude === null)
                      .length
                  }{" "}
                  barangay(s) have no location yet, so GPS matching skips them.
                </p>
                <button
                  type="button"
                  onClick={() => void detectMissingLocations()}
                  disabled={busy === "geocode"}
                  className="mt-1.5 inline-flex h-7 items-center gap-1 rounded-md bg-amber-700 px-2 text-[10.5px] font-bold text-white transition hover:bg-amber-800 disabled:opacity-50"
                >
                  {busy === "geocode" ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <LocateFixed className="h-3 w-3" />
                  )}
                  Detect missing locations
                </button>
              </div>
            )}

            {barangays.length > 0 && (
              <ul className="mt-1 max-h-56 space-y-1 overflow-y-auto pr-1">
                {barangays.map((option) => (
                  <li
                    key={option.id}
                    className="flex items-center justify-between gap-2 rounded border border-slate-200 bg-slate-50 px-2 py-1"
                  >
                    <span className="truncate text-[10.5px] text-slate-600">
                      {option.name}
                    </span>
                    {option.latitude === null ? (
                      <button
                        type="button"
                        onClick={() => void setBarangayLocation(option)}
                        disabled={busy === option.id}
                        className="inline-flex h-6 shrink-0 items-center gap-1 rounded border border-amber-200 bg-amber-50 px-1.5 text-[10px] font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                      >
                        <LocateFixed className="h-2.5 w-2.5" />
                        Set location
                      </button>
                    ) : (
                      <span className="shrink-0 text-[10px] font-semibold text-emerald-600">
                        GPS ready
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </form>
        </section>
      </div>

      <section className="mt-3 rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <div>
            <h2 className="text-[12px] font-bold text-slate-900">
              Staff accounts
            </h2>
            <p className="mt-0.5 text-[10px] text-slate-500">
              Barangay officials and administrators with portal access
            </p>
          </div>
          <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10.5px] font-semibold text-slate-600">
            {staff?.length ?? 0} accounts
          </span>
        </div>

        {staff === null ? (
          <div className="space-y-3 px-4 py-4">
            {[0, 1, 2].map((row) => (
              <div
                key={row}
                className="flex items-center justify-between gap-3 animate-pulse"
              >
                <div className="min-w-0 flex-1">
                  <div className="h-3 w-40 rounded bg-slate-200/70" />
                  <div className="mt-2 h-2.5 w-56 rounded bg-slate-200/70" />
                </div>
                <div className="h-7 w-28 shrink-0 rounded-md bg-slate-200/70" />
              </div>
            ))}
          </div>
        ) : staff.length === 0 ? (
          <p className="px-4 py-6 text-[11px] text-slate-500">
            No staff accounts yet. Create a barangay official above.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {staff.map((member) => (
              <li
                key={member.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-[11.5px] font-semibold text-slate-900">
                    {member.full_name}
                  </p>
                  <p className="truncate text-[10.5px] text-slate-400">
                    {member.email ?? "No email on file"} ·{" "}
                    {member.role === "admin"
                      ? "Administrator"
                      : (member.barangay_name ?? "Unassigned barangay")}
                  </p>
                </div>
                {member.role === "barangay_official" && (
                  <div className="w-[180px] shrink-0">
                    <BarangaySelect
                      value={member.barangay_id ?? ""}
                      onChange={(value) => void assignBarangay(member, value)}
                      options={barangays}
                      placeholder="Select barangay..."
                      disabled={busy === member.id || barangays.length === 0}
                    />
                  </div>
                )}
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void resetPassword(member)}
                    disabled={busy === member.id}
                    className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 px-2 text-[10.5px] font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                  >
                    <KeyRound className="h-3 w-3" />
                    Reset password
                  </button>
                  {member.role !== "admin" && (
                    <button
                      type="button"
                      onClick={() => void demote(member)}
                      disabled={busy === member.id}
                      className="h-7 rounded-md border border-slate-200 px-2 text-[10.5px] font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                    >
                      Make resident
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="mt-3 text-[10.5px] leading-4 text-slate-400">
        Temporary passwords are shown once and must be changed on first sign-in.
        Administrators cannot be demoted from this panel.
      </p>

      {location.locationDialog}

      <StaffImportDialog
        open={importOpen}
        barangays={barangays}
        onClose={() => setImportOpen(false)}
        onImported={refresh}
      />
    </div>
  );
}
