import { useLayoutEffect, useRef, useState } from "react";
import { Icons } from "../../icons";
import type { Conversation } from "../types";
import { whenLabel } from "../whenLabel";

type Section = "active" | "archived";

type ConversationListProps = {
  conversations: Conversation[];
  currentId: string | null;
  /** Conversations with an answer coming in, and with one that finished unseen: each row shows a dot. */
  liveIds: ReadonlySet<string>;
  unreadIds: ReadonlySet<string>;
  onOpen: (id: string) => void;
  onArchive: (id: string) => void;
  onRestore: (id: string) => void;
  onDelete: (id: string) => void;
};

/**
 * The conversation history (shown in the header's dropdown). With nothing archived it is one plain list; otherwise two
 * collapsible sections, Active (open to start) and Archived (closed to start),
 * each shown only while it has conversations.
 * Each row opens its conversation and has archive (or restore) and delete;
 * delete is immediate. Focus never drops to <body>: after a row leaves its
 * section, the next row (or the previous, or a section toggle) is focused.
 */
export function ConversationList({ conversations, currentId, liveIds, unreadIds, onOpen, onArchive, onRestore, onDelete }: ConversationListProps) {
  const listRef = useRef<HTMLDivElement>(null);
  // Active starts open, Archived closed, unless the open conversation is archived (so its row can take focus).
  const [expanded, setExpanded] = useState<Record<Section, boolean>>(() => ({
    active: true,
    archived: conversations.some((conversation) => conversation.id === currentId && conversation.archivedAt !== undefined),
  }));
  const pendingFocus = useRef<{ id: string; section: Section; index: number } | null>(null);

  const active = conversations.filter((conversation) => conversation.archivedAt === undefined);
  const archived = conversations.filter((conversation) => conversation.archivedAt !== undefined);

  // On open: land on the conversation that is open now, else the first row, else the first section toggle.
  useLayoutEffect(() => {
    const root = listRef.current;
    const current = root?.querySelector<HTMLElement>('.conversation-open[aria-current="true"]');
    (current ?? root?.querySelector<HTMLElement>(".conversation-open") ?? root?.querySelector<HTMLElement>(".conversation-section-toggle"))?.focus();
  }, []);

  // After a row left its section, focus its neighbour.
  useLayoutEffect(() => {
    const target = pendingFocus.current;
    const root = listRef.current;
    if (!target || !root) return;
    pendingFocus.current = null;
    // Only if the row really left its section (a no-op action leaves focus where it is).
    if (root.querySelector(`[data-section="${target.section}"] [data-row-id="${target.id}"]`)) return;
    const rows = [...root.querySelectorAll<HTMLElement>(`[data-section="${target.section}"] .conversation-open`)];
    const next = rows[Math.min(target.index, rows.length - 1)];
    // Nothing left in that section: the first row left anywhere (the sections may have merged into one list),
    // else a section toggle. With nothing left at all, the parent focuses the input.
    (next ?? root.querySelector<HTMLElement>(".conversation-open") ?? root.querySelector<HTMLElement>(".conversation-section-toggle"))?.focus();
  });

  function leaveSection(id: string, section: Section, index: number, act: () => void) {
    pendingFocus.current = { id, section, index };
    act();
  }

  function renderRows(section: Section, items: Conversation[], rowsId: string, isExpanded: boolean) {
    return (
      <ul className="conversation-rows" id={rowsId} hidden={!isExpanded}>
        {items.map((conversation, index) => {
          const isCurrent = conversation.id === currentId;
          const questions = conversation.turns.length;
          const status = liveIds.has(conversation.id) ? "live" : unreadIds.has(conversation.id) ? "unread" : undefined;
          return (
            <li key={conversation.id} className="conversation-row" data-row-id={conversation.id} data-current={isCurrent || undefined}>
              <button
                className="conversation-open"
                type="button"
                aria-current={isCurrent ? "true" : undefined}
                onClick={() => onOpen(conversation.id)}
              >
                <span className="conversation-title">
                  {status ? <span className="conversation-dot" data-status={status} aria-hidden="true" /> : null}
                  <span className="conversation-title-text">{conversation.title}</span>
                </span>
                <span className="conversation-meta">
                  {status === "live" ? <span className="conversation-status">Answering · </span> : null}
                  {status === "unread" ? <span className="conversation-status">New answer · </span> : null}
                  {isCurrent ? <span className="conversation-now">Open now · </span> : null}
                  {whenLabel(conversation.updatedAt)} · {questions} {questions === 1 ? "question" : "questions"}
                </span>
              </button>
              <span className="conversation-actions">
                {section === "active" ? (
                  <button
                    className="icon-button"
                    type="button"
                    aria-label={`Archive “${conversation.title}”`}
                    data-tooltip="Archive"
                    onClick={() => leaveSection(conversation.id, section, index, () => onArchive(conversation.id))}
                  >
                    <Icons.archive data-icon="inline-only" />
                  </button>
                ) : (
                  <button
                    className="icon-button"
                    type="button"
                    aria-label={`Restore “${conversation.title}” to active`}
                    data-tooltip="Restore"
                    onClick={() => leaveSection(conversation.id, section, index, () => onRestore(conversation.id))}
                  >
                    <Icons.unarchive data-icon="inline-only" />
                  </button>
                )}
                <button
                  className="icon-button"
                  type="button"
                  aria-label={`Delete “${conversation.title}”`}
                  data-tooltip="Delete"
                  onClick={() => leaveSection(conversation.id, section, index, () => onDelete(conversation.id))}
                >
                  <Icons.trash data-icon="inline-only" />
                </button>
              </span>
            </li>
          );
        })}
      </ul>
    );
  }

  function renderSection(section: Section, title: string, items: Conversation[]) {
    if (items.length === 0) return null;
    const rowsId = `conversations-${section}`;
    // Nothing archived: every conversation is active, so no headings at all.
    if (archived.length === 0) {
      return (
        <section data-section={section} aria-label="Conversations">
          {renderRows(section, items, rowsId, true)}
        </section>
      );
    }
    const isExpanded = expanded[section];
    return (
      <section data-section={section} aria-labelledby={`${rowsId}-title`}>
        <h3 className="conversation-section-title" id={`${rowsId}-title`}>
          <button
            className="conversation-section-toggle"
            type="button"
            aria-expanded={isExpanded}
            aria-controls={rowsId}
            onClick={() => setExpanded((current) => ({ ...current, [section]: !current[section] }))}
          >
            <Icons.chevronRight data-icon="inline-start" className="conversation-section-chevron" aria-hidden="true" />
            {title}
            <span className="conversation-section-count">{items.length}</span>
          </button>
        </h3>
        {renderRows(section, items, rowsId, isExpanded)}
      </section>
    );
  }

  return (
    <div ref={listRef} className="conversation-list">
      {renderSection("active", "Active", active)}
      {renderSection("archived", "Archived", archived)}
    </div>
  );
}
