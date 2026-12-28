import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/**
 * Offre Premium de bienvenue, montrée une seule fois par compte.
 *
 * Le compte est noté dès sa création (même sans session, quand l'e-mail doit
 * d'abord être confirmé), puis retiré de la liste au moment où l'offre s'ouvre.
 * Un compte absent de la liste ne voit donc jamais l'offre.
 */
type WelcomeOfferState = {
  dueUserIds: string[];
  /** L'inscription ouvre la session avant d'avoir noté le compte ci-dessus. */
  signupInProgress: boolean;
  hydrated: boolean;
  markDue: (userId: string) => void;
  consume: (userId: string) => void;
  setSignupInProgress: (value: boolean) => void;
};

export const useWelcomeOfferStore = create<WelcomeOfferState>()(
  persist(
    (set) => ({
      dueUserIds: [],
      signupInProgress: false,
      hydrated: false,
      markDue: (userId) =>
        set((s) =>
          s.dueUserIds.includes(userId)
            ? s
            : { dueUserIds: [...s.dueUserIds, userId] },
        ),
      consume: (userId) =>
        set((s) => ({ dueUserIds: s.dueUserIds.filter((id) => id !== userId) })),
      setSignupInProgress: (value) => set({ signupInProgress: value }),
    }),
    {
      name: "recettebox.welcome-offer.v1",
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ dueUserIds: s.dueUserIds }),
      // Même si la lecture échoue : sinon les notifications ne seraient jamais demandées.
      onRehydrateStorage: () => () => {
        useWelcomeOfferStore.setState({ hydrated: true });
      },
    },
  ),
);

export default useWelcomeOfferStore;
