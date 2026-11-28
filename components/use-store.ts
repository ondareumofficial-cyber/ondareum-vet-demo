"use client";

import { useSyncExternalStore } from "react";
import {
  getAuthSnapshot,
  getChatSessionSnapshot,
  getConsultationSnapshot,
  getHospitalSnapshot,
  getServerAuthSnapshot,
  getServerChatSessionSnapshot,
  getServerConsultations,
  getServerHospitalSnapshot,
  subscribeAuth,
  subscribeChatSession,
  subscribeData,
} from "@/lib/storage";

function subscribeNothing() {
  return () => {};
}

export function useClientReady(): boolean {
  return useSyncExternalStore(subscribeNothing, () => true, () => false);
}

export function useConsultations() {
  return useSyncExternalStore(subscribeData, getConsultationSnapshot, getServerConsultations);
}

export function useHospitalSettings() {
  return useSyncExternalStore(subscribeData, getHospitalSnapshot, getServerHospitalSnapshot);
}

export function useAdminAuthed(): boolean {
  return useSyncExternalStore(subscribeAuth, getAuthSnapshot, getServerAuthSnapshot);
}

export function useChatSessionId(): string | null {
  return useSyncExternalStore(subscribeChatSession, getChatSessionSnapshot, getServerChatSessionSnapshot);
}
