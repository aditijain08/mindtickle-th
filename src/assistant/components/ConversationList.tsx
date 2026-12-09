import { useLayoutEffect, useRef, useState } from "react";
import { Icons } from "../../icons";
import type { Conversation } from "../types";
import { whenLabel } from "../whenLabel";

type Section = "active" | "archived";

type ConversationListProps = {
  conversations: Conversation[];
  currentId: string | null;
  onOpen: (id: string) => void;
  onArchive: (id: string) => void;
  onRestore: (id: string) => void;
  onDelete: (id: string) => void;
};

/**
 * All conversations, in two collapsible sections: Active (open to start) and
 * Archived (closed to start). A section only exists while it has conversations.
 * Each row opens its conversation and has archive (or restore) and delete;
 * delete is immediate. Focus never drops to <body>: after a row leaves its
 * section, the next row (or the previous, or a section toggle) is focused.
 */
export function ConversationList({ conversations, currentId, onOpen, onArchive, onRestore, onDelete }: ConversationListProps) {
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
    // Nothing left at all: the header's back button.
    (next ?? root.querySelector<HTMLElement>(".conversation-section-toggle") ?? document.querySelector<HTMLElement>(".assistant-back"))?.focus();
  });

  function leaveSection(id: string, section: Section, index: number, act: () => void) {
    pendingFocus.current = { id, section, index };
    act();
  }

  function renderSection(section: Section, title: string, items: Conversation[]) {
    if (items.length === 0) return null;
    const isExpanded = expanded[section];
    const rowsId = `conversations-${section}`;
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
        <ul className="conversation-rows" id={rowsId} hidden={!isExpanded}>
          {items.map((conversation, index) => {
            const isCurrent = conversation.id === currentId;
            const questions = conversation.turns.length;
            return (
              <li key={conversation.id} className="conversation-row" data-row-id={conversation.id} data-current={isCurrent || undefined}>
                <button
                  className="conversation-open"
                  type="button"
                  aria-current={isCurrent ? "true" : undefined}
                  onClick={() => onOpen(conversation.id)}
                >
                  <span className="conversation-title">{conversation.title}</span>
                  <span className="conversation-meta">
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
                      title="Archive"
                      onClick={() => leaveSection(conversation.id, section, index, () => onArchive(conversation.id))}
                    >
                      <Icons.archive data-icon="inline-only" />
                    </button>
                  ) : (
                    <button
                      className="icon-button"
                      type="button"
                      aria-label={`Restore “${conversation.title}” to active`}
                      title="Restore"
                      onClick={() => leaveSection(conversation.id, section, index, () => onRestore(conversation.id))}
                    >
                      <Icons.unarchive data-icon="inline-only" />
                    </button>
                  )}
                  <button
                    className="icon-button"
                    type="button"
                    aria-label={`Delete “${conversation.title}”`}
                    title="Delete"
                    onClick={() => leaveSection(conversation.id, section, index, () => onDelete(conversation.id))}
                  >
                    <Icons.trash data-icon="inline-only" />
                  </button>
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    );
  }

  return (
    <div ref={listRef} className="conversation-list">
      {renderSection("active", "Active", active)}
      {renderSection("archived", "Archived", archived)}
      {conversations.length === 0 ? <p className="conversation-empty">No conversations yet. Ask something to start one.</p> : null}
    </div>
  );
}
