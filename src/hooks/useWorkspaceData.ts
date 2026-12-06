import { useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  sanadDb,
  type DiagnosticLog,
  type IncidentReport,
  type SupportTicket,
} from "../db/sanad";
import { buildComplaintText, computeAverageSpeed, isTicketEscalatable } from "../lib/complaint";

const EMPTY_DIAGNOSTICS: DiagnosticLog[] = [];
const EMPTY_INCIDENTS: IncidentReport[] = [];
const EMPTY_TICKETS: SupportTicket[] = [];

export function useWorkspaceData(activeId: string, now: number) {
  const profileQuery = useLiveQuery(
    () =>
      sanadDb.profiles
        .toArray()
        .then((rows) => rows.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0))),
    []
  );
  const profiles = profileQuery ?? [];
  const activeProfile = profiles.find((profile) => profile.id === activeId) ?? profiles[0];
  const lineId = activeProfile?.id;

  const diagnostics =
    useLiveQuery(
      () =>
        lineId
          ? sanadDb.diagnostics
              .where("lineId")
              .equals(lineId)
              .toArray()
              .then((rows) => rows.sort((a, b) => b.timestamp - a.timestamp))
          : EMPTY_DIAGNOSTICS,
      [lineId]
    ) ?? EMPTY_DIAGNOSTICS;

  const incidents =
    useLiveQuery(
      () =>
        lineId
          ? sanadDb.incidents
              .where("lineId")
              .equals(lineId)
              .toArray()
              .then((rows) => rows.sort((a, b) => b.createdAt - a.createdAt))
          : EMPTY_INCIDENTS,
      [lineId]
    ) ?? EMPTY_INCIDENTS;

  const tickets =
    useLiveQuery(
      () =>
        lineId
          ? sanadDb.tickets
              .where("lineId")
              .equals(lineId)
              .toArray()
              .then((rows) => rows.sort((a, b) => b.openedAt - a.openedAt))
          : EMPTY_TICKETS,
      [lineId]
    ) ?? EMPTY_TICKETS;

  const averageSpeed = useMemo(() => computeAverageSpeed(diagnostics), [diagnostics]);
  const escalationCount = tickets.filter((ticket) => isTicketEscalatable(ticket, now)).length;
  const complaintText = useMemo(
    () => buildComplaintText({ profile: activeProfile, diagnostics, incidents, tickets, now }),
    [activeProfile, diagnostics, incidents, tickets, now]
  );

  return {
    profileQuery,
    profiles,
    activeProfile,
    lineId,
    diagnostics,
    incidents,
    tickets,
    now,
    averageSpeed,
    escalationCount,
    complaintText,
  };
}
