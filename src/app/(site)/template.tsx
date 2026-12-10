// Templates remount on every navigation, so the page content eases in each time
// (header, sidebar and other layout parts stay put). See .animate-page-in in globals.css.
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="animate-page-in">{children}</div>;
}
