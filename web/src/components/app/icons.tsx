import { cn } from "@/lib/forge";

// Brazework's own icons (2026-12-31): one light line, and one solid part that catches the light. The solid part takes the copper
// where you are, the way a joint shows in a finished piece. Drawn on the same 24 grid with the same weight, so every place in the
// sidebar, the page bars and the menus agrees. Small actions inside a page (close, back, more) stay plain lines.
export type IconProps = { className?: string; strokeWidth?: number };
export type Icon = (p: IconProps) => React.ReactNode;

const icon = (line: React.ReactNode, solid: React.ReactNode, name: string): Icon => {
  const Drawn = ({ className, strokeWidth = 1.7 }: IconProps) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={cn("bz", className)}>
      {line}<g className="bz-lit" fill="currentColor" stroke="none">{solid}</g>
    </svg>
  );
  Drawn.displayName = `${name}Icon`;
  return Drawn;
};

export const HomeIcon = icon(<path d="M4 10.9 10.7 5a2 2 0 0 1 2.6 0L20 10.9v6.6a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5z" />, <path d="M9.4 20v-3.9a2.6 2.6 0 0 1 5.2 0V20z" />, "Home");
// A wall of work, which is what Explore is.
export const ExploreIcon = icon(<><rect x="3.8" y="4" width="8.2" height="10.2" rx="2.2" /><rect x="15.2" y="11.6" width="5" height="8.4" rx="1.9" /><path d="M5.2 18.9h5.4" /></>, <rect x="14.4" y="3.2" width="6.6" height="5.4" rx="1.9" />, "Explore");
export const PortfolioIcon = icon(<path d="M4.8 20c.5-3.6 3.4-5.7 7.2-5.7s6.7 2.1 7.2 5.7" />, <circle cx="12" cy="7.8" r="3.9" />, "Portfolio");
export const ProjectsIcon = icon(<><rect x="3.8" y="9.6" width="16.4" height="10.6" rx="2.6" /><path d="M6.6 6.4h10.8" /></>, <rect x="9" y="13.4" width="6" height="3" rx="1.5" />, "Projects");
export const CardsIcon = icon(<><rect x="3.5" y="5.2" width="17" height="13.6" rx="2.8" /><path d="M14.4 10h2.9M14.4 14h2.9" /></>, <rect x="6.6" y="8.4" width="5" height="7.2" rx="1.5" />, "Cards");
// A marker you reached, not a chart.
export const ProgressIcon = icon(<path d="M6 20.5V4" />, <path d="M7.4 4.6h10.1c.8 0 1.3.9.8 1.6l-1.8 2.6 1.8 2.6c.5.7 0 1.6-.8 1.6H7.4z" />, "Progress");
// A door left open.
export const OpeningsIcon = icon(<path d="M5.4 20V6a2.2 2.2 0 0 1 2.2-2.2h8.8A2.2 2.2 0 0 1 18.6 6v14M3.2 20h17.6" />, <path d="M8 20V6.5l5.1 1.9c.6.2.9.7.9 1.3V20z" />, "Openings");
export const GroupsIcon = icon(<path d="M6.9 19.7c.3-3.2 2.2-5.1 5.1-5.1s4.8 1.9 5.1 5.1M5.8 13.3c-1.7.3-2.8 1.5-3 3.4M18.2 13.3c1.7.3 2.8 1.5 3 3.4M5.1 9.9a1.9 1.9 0 1 1 1.5-3.2M18.9 9.9a1.9 1.9 0 1 0-1.5-3.2" />, <circle cx="12" cy="9" r="3.2" />, "Groups");
export const ChatsIcon = icon(<path d="M7 4.5h10a3.3 3.3 0 0 1 3.3 3.3v5.4a3.3 3.3 0 0 1-3.3 3.3h-4.6L8 20.2v-3.7H7a3.3 3.3 0 0 1-3.3-3.3V7.8A3.3 3.3 0 0 1 7 4.5z" />, <rect x="7.6" y="9.1" width="8.8" height="2.8" rx="1.4" />, "Chats");
export const EventsIcon = icon(<><rect x="4" y="5.6" width="16" height="14.6" rx="2.8" /><path d="M8.2 3.4v3.8M15.8 3.4v3.8" /></>, <rect x="12.2" y="12.4" width="4.6" height="4.6" rx="1.4" />, "Events");
export const BellIcon = icon(<path d="M6.3 16.8V10.7a5.7 5.7 0 0 1 11.4 0v6.1M4.6 16.8h14.8" />, <path d="M9.4 18.7h5.2a2.6 2.6 0 0 1-5.2 0z" />, "Bell");
export const FindIcon = icon(<><circle cx="10.7" cy="10.7" r="6.5" /><path d="m15.5 15.5 4.7 4.7" /></>, <circle cx="10.7" cy="10.7" r="2.3" />, "Find");
export const CompanyIcon = icon(<path d="M4.9 20V6.2a2.3 2.3 0 0 1 2.3-2.3h5.6a2.3 2.3 0 0 1 2.3 2.3V20M15.1 10.2h1.7a2.3 2.3 0 0 1 2.3 2.3V20M3 20h18" />, <><rect x="8.3" y="7.3" width="3.4" height="3.4" rx="1" /><rect x="8.3" y="13" width="3.4" height="3.4" rx="1" /></>, "Company");
export const PanelIcon = icon(<rect x="3.5" y="4.7" width="17" height="14.6" rx="3.2" />, <rect x="6.3" y="7.6" width="4" height="8.8" rx="1.5" />, "Panel");
export const BriefIcon = icon(<path d="M13.6 3.8H7.8a2.4 2.4 0 0 0-2.4 2.4v11.6a2.4 2.4 0 0 0 2.4 2.4h8.4a2.4 2.4 0 0 0 2.4-2.4V8.8zM8.9 16.4h6.2" />, <rect x="8.2" y="10.4" width="7.6" height="2.9" rx="1.45" />, "Brief");
export const ChecksIcon = icon(<path d="m12 3.5 7 2.5v5.4c0 4.3-2.9 7.4-7 9-4.1-1.6-7-4.7-7-9V6z" />, <circle cx="12" cy="11.5" r="3" />, "Checks");
