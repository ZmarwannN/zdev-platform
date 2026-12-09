const paths: Record<string, string> = {
  globe: "M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z",
  app: "M4 5h16v14H4zM4 9h16M8 7h.01",
  code: "M8 8l-4 4 4 4M16 8l4 4-4 4M13.5 6l-3 12",
  layers: "M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5",
  chart: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  database: "M12 3c4.4 0 8 1.3 8 3s-3.6 3-8 3-8-1.3-8-3 3.6-3 8-3zM4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3",
  plug: "M9 3v5M15 3v5M6 8h12v3a6 6 0 01-12 0V8zM12 17v4",
  flow: "M5 4h5v5H5zM14 15h5v5h-5zM7.5 9v3.5a2 2 0 002 2h7",
  pen: "M4 20l4-1 11-11-3-3L5 16l-1 4zM14 6l3 3",
  wrench: "M14.7 6.3a4 4 0 00-5.4 5.4L4 17l3 3 5.3-5.3a4 4 0 005.4-5.4l-2.5 2.5-2.4-.6-.6-2.4 2.5-2.5z",
};

export function ServiceIcon({ name, className = "size-6" }: { name?: string | null; className?: string }) {
  const d = paths[name ?? ""] ?? paths.code;
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
