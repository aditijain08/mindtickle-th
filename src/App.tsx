/**
 * Coded host shell: a simplified stand-in for the Mindtickle platform, set up
 * as the workspace of Aria, a fictional customer.
 *
 * This responsive shell gives your AI Assistant a realistic product context:
 * a sidebar, a Home page and a Calls area. <AssistantExperience /> owns the
 * entry point at the bottom of the page and everything that happens after it,
 * and it stays mounted across pages. Small shell integration changes are
 * welcome when they help the proposed experience feel coherent.
 */
import { useEffect, useRef, useState } from "react";
import { AssistantExperience } from "./AssistantExperience";
import { PROMPTS } from "../mock/streamAnswer";
import { AskHint } from "./assistant/components/AskHint";
import { useAssistantForm } from "./assistant/AssistantProvider";
import { EntityPreview } from "./EntityPreview";
import { Icons } from "./icons";
import { CallPage } from "./pages/CallPage";
import { CallsPage } from "./pages/CallsPage";
import { href, navigate, useRoute } from "./shell/router";

const TABLET_QUERY = "(min-width: 761px) and (max-width: 1023px)";
const PANEL_NEEDS_ROOM_QUERY = "(max-width: 1279px)";

const overviewSignals = [
  { label: "Calls reviewed", value: "18", context: "this week", note: "Five reps have new moments ready to review." },
  { label: "Coaching follow-ups", value: "4", context: "open", note: "Lena and Didi have check-ins scheduled today." },
  { label: "Deals needing attention", value: "3", context: "active", note: "Brookfield needs attention today; Halden Logistics follows on Monday." },
] as const;

function Home() {
  return (
    <div className="main-inner">
      <div className="greeting-row">
        <h1 className="greeting" id="page-title" tabIndex={-1}>Good to see you, Jordan.</h1>
        <p className="date-eyebrow">Today · Friday, September 4</p>
      </div>

      <div className="content">
        <section className="brief" aria-labelledby="brief-title">
          <h2 id="brief-title" className="sr-only">Today's brief</h2>
          <p className="brief-lead">
            Your morning brief has <strong>three coaching moments</strong> and <strong>two deal follow-ups</strong> across the team.
          </p>
          <ul className="brief-points">
            <li>
              <b>Coaching.</b>{" "}
              <EntityPreview id="marcus-preview" label={<><span className="avatar cool">MB</span>Marcus Bell</>}>
                <span className="hover-card-head">
                  <span className="avatar cool lg">MB</span>
                  <span><strong>Marcus Bell</strong><small>Account executive · Mid-market</small></span>
                </span>
                <span className="preview-grid">
                  <span><small>Calls available</small><strong>6 this quarter</strong></span>
                  <span><small>Coaching moments</small><strong>2 ready</strong></span>
                </span>
                <span className="preview-note"><b>Active deal</b> Brookfield is in evaluation.</span>
              </EntityPreview>{", Lena Ortiz, and Didi Rao each have recent calls ready for review. "}
              <AskHint prompt={PROMPTS.overview} label="Ask about Marcus" />
            </li>
            <li>
              <b>Deals.</b>{" "}
              <EntityPreview id="brookfield-preview" label={<><span className="mark"><Icons.shield data-icon="inline-start" /></span>Brookfield</>}>
                <span className="hover-card-head">
                  <span className="mark large"><Icons.shield data-icon="inline-start" /></span>
                  <span><strong>Brookfield</strong><small>Enterprise opportunity</small></span>
                </span>
                <span className="preview-grid">
                  <span><small>Stage</small><strong>Evaluation</strong></span>
                  <span><small>Next meeting</small><strong>September 9</strong></span>
                </span>
                <span className="preview-note"><b>Latest update</b> Security review starts today.</span>
              </EntityPreview>
              {" "}enters security review today; Halden Logistics has a pricing follow-up on Monday.
            </li>
          </ul>
        </section>

        <section className="section" aria-labelledby="signals-title">
          <div className="section-head">
            <h2 id="signals-title" className="section-title">Team overview</h2>
            <span className="section-meta">Today · 6 reps · 12 active deals</span>
          </div>
          <div className="stat-grid">
            {overviewSignals.map((signal) => (
              <article className="stat" key={signal.label} aria-label={`${signal.label}: ${signal.value} ${signal.context}`}>
                <div className="stat-head"><span className="stat-skill">{signal.label}</span></div>
                <div className="stat-value-row">
                  <span className="stat-value">{signal.value}</span>
                  <span className="stat-context">{signal.context}</span>
                </div>
                <p className="stat-note">{signal.note}</p>
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

export function App() {
  const route = useRoute();
  // The sidebar starts compact at tablet widths (761 to 1023px); the toggle still works there.
  const [sidebarIsCompact, setSidebarIsCompact] = useState(() => window.matchMedia(TABLET_QUERY).matches);

  // The assistant's side panel needs room: below 1280px, compact the sidebar while the panel is open,
  // and give it back afterwards (only if we were the ones who compacted it).
  const assistantForm = useAssistantForm();
  const compactedForPanel = useRef(false);

  useEffect(() => {
    const query = window.matchMedia(TABLET_QUERY);
    // Leaving tablet width must not undo a compaction the panel still needs.
    const sync = (event: MediaQueryListEvent) => setSidebarIsCompact(event.matches || compactedForPanel.current);
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (assistantForm !== "panel") {
      if (compactedForPanel.current) {
        compactedForPanel.current = false;
        setSidebarIsCompact(window.matchMedia(TABLET_QUERY).matches);
      }
      return;
    }
    // While the panel is open, compact whenever the window is (or becomes) too narrow for both.
    const needsRoom = window.matchMedia(PANEL_NEEDS_ROOM_QUERY);
    const apply = () => {
      if (!needsRoom.matches) return;
      setSidebarIsCompact((compact) => {
        if (!compact) compactedForPanel.current = true;
        return true;
      });
    };
    apply();
    needsRoom.addEventListener("change", apply);
    return () => needsRoom.removeEventListener("change", apply);
  }, [assistantForm]);

  // After moving to a different page, start at the top and put focus on its heading.
  const routeKey = route.name === "call" ? `call:${route.id}` : route.name;
  const previousRouteKey = useRef(routeKey);
  useEffect(() => {
    if (previousRouteKey.current === routeKey) return;
    previousRouteKey.current = routeKey;
    if (route.name === "call" && route.t) return; // the call view lands on the requested line itself
    window.scrollTo({ top: 0, behavior: "instant" });
    document.getElementById("page-title")?.focus({ preventScroll: true });
  }, [route, routeKey]);

  const callsCurrent = route.name === "calls" ? "page" : route.name === "call" ? "true" : undefined;

  return (
    <div className={`app-shell${sidebarIsCompact ? " sidebar-compact" : ""}`}>
      <aside className="sidebar" aria-label="Primary">
        <div className="brand-row">
          <a className="brand" href={href({ name: "home" })} aria-label="Aria workspace home">
            <img src="/aria-logo.png" alt="" width={26} height={26} />
            <span className="nav-label">Aria</span>
          </a>
          <button
            className="sidebar-toggle"
            type="button"
            aria-label={sidebarIsCompact ? "Expand sidebar" : "Compact sidebar"}
            aria-expanded={!sidebarIsCompact}
            aria-controls="primary-navigation"
            onClick={() => setSidebarIsCompact((compact) => !compact)}
          >
            {sidebarIsCompact ? <Icons.panelOpen data-icon="inline-only" /> : <Icons.panelClose data-icon="inline-only" />}
          </button>
        </div>

        <div className="sidebar-search shell-context" data-label="Search" aria-hidden="true">
          <Icons.search data-icon="inline-start" />
          <span className="nav-label">Search</span>
          <span className="kbd">⌘K</span>
        </div>

        <nav className="nav-group" id="primary-navigation" aria-label="Main">
          <a className="nav-item" href={href({ name: "home" })} aria-label="Home" aria-current={route.name === "home" ? "page" : undefined} data-label="Home"><Icons.home data-icon="inline-start" /><span className="nav-label">Home</span></a>
          <span className="nav-item shell-context" data-label="Team"><Icons.users data-icon="inline-start" /><span className="nav-label">Team</span></span>
          <span className="nav-item shell-context" data-label="Coaching"><Icons.target data-icon="inline-start" /><span className="nav-label">Coaching</span></span>
          {/* On a single call the link stays highlighted as the parent section, but it is not the current page. */}
          <a className="nav-item" href={href({ name: "calls" })} aria-label="Calls" aria-current={callsCurrent} data-label="Calls"><Icons.phone data-icon="inline-start" /><span className="nav-label">Calls</span></a>
          <span className="nav-item shell-context" data-label="Deals"><Icons.briefcase data-icon="inline-start" /><span className="nav-label">Deals</span></span>
          <span className="nav-item shell-context" data-label="Library"><Icons.library data-icon="inline-start" /><span className="nav-label">Library</span></span>
        </nav>

        <div className="sidebar-foot">
          <span className="nav-item shell-context" data-label="Help"><Icons.help data-icon="inline-start" /><span className="nav-label">Help</span></span>
          <span className="nav-item shell-context" data-label="Settings"><Icons.settings data-icon="inline-start" /><span className="nav-label">Settings</span></span>
          <div className="user-row shell-context" data-label="Jordan Ashby">
            <span className="avatar">JA</span>
            <span className="who">
              <strong>Jordan Ashby</strong>
              <small>Sales manager · North America</small>
            </span>
          </div>
        </div>
      </aside>

      <main className="main">
        {route.name === "calls" ? <CallsPage /> : route.name === "call" ? <CallPage id={route.id} t={route.t} /> : <Home />}
      </main>

      {/* Layout seam: this is the last child of the shell grid, whose third column is auto-width.
          Anything rendered here in normal flow takes that column and pushes <main>; fixed-position elements take no space. */}
      <AssistantExperience route={route} navigate={navigate} />
    </div>
  );
}
