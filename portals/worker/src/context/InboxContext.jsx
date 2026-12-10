import { createContext, useContext } from "react";

export const WorkerInboxContext = createContext({
  inboxOpen: false,
  unreadCount: 0,
  openInbox: () => {},
  closeInbox: () => {},
  toggleInbox: () => {},
});

export function useWorkerInbox() {
  return useContext(WorkerInboxContext);
}
