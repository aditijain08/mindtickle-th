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
 * All conversations, in two sections: Active, and Archived (only when something
 * is archived). Each row opens its conversation and has archive (or restore) and
 * delete; delete asks first, inline. Focus never drops to <body>: after a row
 * leaves its section, the next row (or the previous, or the section heading) is focused.
 */
export function ConversationList({ conversations, currentId, onOpen, onArchive, onRestore, onDelete }: ConversationListProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const pendingFocus = useRef<{ id: string; section: Section; index: number } | null>(null);

  const active = conversations.filter((conversation) => conversation.archivedAt === undefined);
  const archived = conversations.filter((conversation) => conversation.archivedAt !== undefined);

  // On open: land on the conversation that is open now, else the first one.
  useLayoutEffect(() => {
    const root = listRef.current;
    const current = root?.querySelector<HTMLElement>('.conversation-open[aria-current="true"]');
    (current ?? root?.querySelector<HTMLElement>(".conversation-open") ?? root?.querySelector<HTMLElement>("h3"))?.focus();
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
    (next ?? root.querySelector<HTMLElement>('[data-section="active"] h3'))?.focus();
  });

  function leaveSection(id: string, section: Section, index: number, act: () => void) {
    pendingFocus.current = { id, section, index };
    setConfirmingId(null);
    act();
  }

  function renderRows(section: Section, items: Conversation[]) {
    return (
      <ul className="conversation-rows">
        {items.map((conversation, index) => {
          const isCurrent = conversation.id === currentId;
          const questions = conversation.turns.length;
          if (confirmingId === conversation.id) {
            return (
              <li key={conversation.id} className="conversation-row" data-row-id={conversation.id} data-confirming="true">
                <DeleteConfirm
                  title={conversation.title}
                  onCancel={() => {
                    setConfirmingId(null);
                    requestAnimationFrame(() =>
                      listRef.current?.querySelector<HTMLElement>(`[data-delete-for="${conversation.id}"]`)?.focus(),
                    );
                  }}
                  onConfirm={() => leaveSection(conversation.id, section, index, () => onDelete(conversation.id))}
                />
              </li>
            );
          }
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
                  data-delete-for={conversation.id}
                  onClick={() => setConfirmingId(conversation.id)}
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

  return (
    <div ref={listRef} className="conversation-list">
      <section data-section="active" aria-labelledby="conversations-active">
        <h3 id="conversations-active" className="conversation-section-title" tabIndex={-1}>
          Active
        </h3>
        {active.length > 0 ? (
          renderRows("active", active)
        ) : (
          <p className="conversation-empty">No active conversations. Ask something to start one.</p>
        )}
      </section>
      {archived.length > 0 ? (
        <section data-section="archived" aria-labelledby="conversations-archived">
          <h3 id="conversations-archived" className="conversation-section-title" tabIndex={-1}>
            Archived
          </h3>
          {renderRows("archived", archived)}
        </section>
      ) : null}
    </div>
  );
}

function DeleteConfirm({ title, onCancel, onConfirm }: { title: string; onCancel: () => void; onConfirm: () => void }) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => cancelRef.current?.focus(), []);
  return (
    <div
      className="conversation-confirm"
      role="group"
      aria-label={`Delete “${title}”?`}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault(); // handled here, so the assistant's Escape rule skips it
        onCancel();
      }}
    >
      <p>
        Delete <strong>“{title}”</strong>? This can’t be undone.
      </p>
      <span className="conversation-confirm-actions">
        <button ref={cancelRef} className="button-quiet" type="button" onClick={onCancel}>
          Cancel
        </button>
        <button className="button-danger" type="button" onClick={onConfirm}>
          Delete
        </button>
      </span>
    </div>
  );
}
