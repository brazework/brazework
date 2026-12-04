// Every page in the app rises into place as it opens (BRA-79, globals.css .page-rise). A template,
// not the layout, so it plays again on each navigation; the sidebar and bars stay still.
export default function AppTemplate({ children }: { children: React.ReactNode }) {
  return <div className="page-rise">{children}</div>;
}
