// =============================================================================
// lib/trialReminders.ts — rappels locaux pendant l'essai gratuit Premium
// =============================================================================
// Deux notifications programmées directement sur le téléphone (pas de serveur) :
//   - "début" : peu après le lancement de l'essai
//   - "fin"   : 2 jours avant la fin de l'essai (Apple demande d'annuler
//               au moins 24 h avant), sauf si l'essai est déjà annulé
// Identifiants fixes → reprogrammer est idempotent (on annule puis on recrée).
// Si l'essai n'est plus en cours (annulé, converti en payant, expiré), on
// supprime les rappels encore planifiés. Aucune permission n'est demandée ici :
// sans permission accordée, on ne programme rien.
// =============================================================================

import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import type { CustomerInfo } from "react-native-purchases";

import { ENTITLEMENT_ID } from "@/lib/purchases";

const ID_START = "trial-reminder-start";
const ID_END = "trial-reminder-end";

const TRIAL_DAYS = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

async function cancelAll(): Promise<void> {
  await Promise.all([
    Notifications.cancelScheduledNotificationAsync(ID_START).catch(() => {}),
    Notifications.cancelScheduledNotificationAsync(ID_END).catch(() => {}),
  ]);
}

async function scheduleAt(
  identifier: string,
  date: Date,
  title: string,
  body: string,
): Promise<void> {
  if (date.getTime() <= Date.now()) return;
  await Notifications.scheduleNotificationAsync({
    identifier,
    content: { title, body, sound: true },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date },
  });
}

/**
 * Aligne les rappels locaux sur l'état réel de l'abonnement.
 * À appeler avec le CustomerInfo renvoyé par RevenueCat (achat, restauration,
 * identification au boot). Best-effort, ne lève jamais.
 */
export async function syncTrialReminders(info: CustomerInfo): Promise<void> {
  if (Platform.OS === "web") return;
  try {
    const ent = info.entitlements.active[ENTITLEMENT_ID];
    const inTrial =
      !!ent && ent.periodType === "TRIAL" && !!ent.expirationDate;

    await cancelAll();
    if (!inTrial || !ent?.expirationDate) return;

    const { status } = await Notifications.getPermissionsAsync();
    if (status !== "granted") return;

    const endsAt = new Date(ent.expirationDate).getTime();
    if (Number.isNaN(endsAt)) return;

    const startAt = new Date(endsAt - TRIAL_DAYS * DAY_MS + 10 * 60 * 1000);
    const twoDaysBefore = new Date(endsAt - 2 * DAY_MS);

    await scheduleAt(
      ID_START,
      startAt,
      "Ton essai Premium est lancé 🎉",
      "3 jours pour importer tes recettes préférées. Profite !",
    );
    if (!ent.willRenew) return;
    await scheduleAt(
      ID_END,
      twoDaysBefore,
      "Ton essai se termine dans 2 jours",
      "Pour ne rien payer, annule dans les prochaines 24 h, dans les réglages App Store. Sinon, ton abonnement démarre automatiquement.",
    );
  } catch (e) {
    console.log("[trial] rappels non programmés :", e);
  }
}
