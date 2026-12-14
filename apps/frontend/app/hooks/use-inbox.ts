"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { emailsAPI } from "@/app/lib/api";

export function useInbox(params?: { page?: number; limit?: number }) {
  return useQuery({
    queryKey: ["inbox", params],
    queryFn: () => emailsAPI.inbox(params).then((r) => r.data),
    staleTime: 10000,
  });
}

export function useEmailThread(leadId: string) {
  return useQuery({
    queryKey: ["inbox", "thread", leadId],
    queryFn: () => emailsAPI.getThread(leadId).then((r) => r.data),
    enabled: Boolean(leadId),
    staleTime: 10000,
  });
}

export function useSendInboxEmail() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      to: string;
      subject: string;
      body: string;
      lead_id?: string;
      in_reply_to?: string;
      mode?: "compose" | "reply" | "forward";
    }) => emailsAPI.send(payload).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["inbox"] });
    },
  });
}

export function useUpdateInboxEmail() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: { id: string; read?: boolean; starred?: boolean; folder?: string; archived?: boolean }) =>
      emailsAPI.update(id, data).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["inbox"] });
    },
  });
}

export function useDeleteInboxEmail() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => emailsAPI.delete(id).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["inbox"] });
    },
  });
}
