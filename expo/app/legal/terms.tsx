import React from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Stack, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowLeft } from "lucide-react-native";

import { Colors, Spacing } from "@/constants/theme";
import { PressableScale } from "@/components/PressableScale";

const LAST_UPDATED = "17 décembre 2026";

export default function TermsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />

      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        <PressableScale
          onPress={() => router.back()}
          style={styles.iconButton}
          scaleTo={0.92}
        >
          <ArrowLeft size={20} color={Colors.encre} strokeWidth={2} />
        </PressableScale>
        <Text style={styles.topTitle}>Conditions d&apos;utilisation</Text>
        <View style={styles.iconButtonPlaceholder} />
      </View>

      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + 60 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.h1}>Conditions générales d&apos;utilisation</Text>
          <Text style={styles.metaLine}>Dernière mise à jour : {LAST_UPDATED}</Text>
        </View>

        <Section title="1. Préambule">
          <P>
            Les présentes Conditions Générales d&apos;Utilisation («{" "}
            <B>CGU</B> ») régissent l&apos;utilisation de l&apos;application
            mobile <B>RecetteBox</B> (« l&apos;Application »), éditée par{" "}
            <B>POLYNETAI GROWTH CONSULTING LLC</B> (« l&apos;Éditeur »).
          </P>
          <P>
            En téléchargeant, en installant ou en utilisant l&apos;Application,
            vous acceptez les présentes CGU. Si vous ne les acceptez pas, vous
            devez cesser d&apos;utiliser l&apos;Application.
          </P>
          <P>
            Pour les utilisateurs iOS, les présentes CGU complètent le contrat
            de licence standard d&apos;Apple pour les applications (Apple
            Standard EULA).
          </P>
        </Section>

        <Section title="2. Identification de l'éditeur">
          <P>
            <B>Éditeur :</B> POLYNETAI GROWTH CONSULTING LLC, société à
            responsabilité limitée (LLC) enregistrée dans l&apos;État du
            Wyoming (États-Unis).
          </P>
          <P>
            <B>Siège :</B> 1603 Capitol Ave, Suite 413G-1641, Cheyenne, WY
            82001, États-Unis.
          </P>
          <P>
            <B>Contact :</B> contact@recettebox.app
          </P>
        </Section>

        <Section title="3. Hébergement">
          <Bullet>
            <B>Supabase</B> : base de données et stockage des fichiers, dans
            l&apos;Union européenne (Francfort, Allemagne).
          </Bullet>
          <Bullet>
            <B>Railway</B> : serveur qui traite les imports.
          </Bullet>
        </Section>

        <Section title="4. Description du service">
          <P>
            RecetteBox permet d&apos;importer des recettes depuis des
            publications Instagram et TikTok. L&apos;Application utilise
            l&apos;intelligence artificielle pour transcrire l&apos;audio des
            vidéos, analyser les images et reconstituer les ingrédients et les
            étapes sous forme de fiche recette.
          </P>
          <P>
            L&apos;Application génère aussi une liste de courses à partir des
            ingrédients d&apos;une recette, avec ajustement du nombre de
            portions.
          </P>
        </Section>

        <Section title="5. Évolution des CGU">
          <P>
            L&apos;Éditeur peut modifier les présentes CGU. Les utilisateurs
            sont informés de toute modification importante dans
            l&apos;Application ou par email. Continuer à utiliser
            l&apos;Application après la modification vaut acceptation des
            nouvelles conditions.
          </P>
        </Section>

        <Section title="6. Compte utilisateur">
          <P>
            Un compte est nécessaire pour utiliser l&apos;Application. Vous
            vous engagez à fournir des informations exactes et à garder vos
            identifiants confidentiels.
          </P>
          <P>
            L&apos;Application est réservée aux personnes de 13 ans ou plus.
            Les mineurs doivent avoir l&apos;accord de leur représentant légal.
          </P>
          <P>
            Vous pouvez supprimer votre compte à tout moment dans
            l&apos;Application (onglet Profil → Supprimer mon compte). Vos
            données sont alors effacées dans les délais indiqués dans la
            Politique de confidentialité.
          </P>
        </Section>

        <Section title="7. Offre gratuite, abonnements et paiement">
          <P>
            L&apos;Application propose une offre gratuite avec un nombre
            limité d&apos;imports, ainsi qu&apos;une offre payante{" "}
            <B>RecetteBox Premium</B> (abonnement à renouvellement automatique
            ou achat unique, selon les formules proposées). Les formules, prix
            et durées sont affichés dans l&apos;Application et sur l&apos;App
            Store avant tout achat.
          </P>
          <P>
            RecetteBox Premium permet jusqu&apos;à 60 imports par période de
            30 jours glissants. Au-delà de 30 imports sur cette période, un
            délai de 30 minutes s&apos;applique entre deux imports.
          </P>
          <Bullet>
            Le paiement est débité sur votre compte Apple au moment de la
            confirmation de l&apos;achat.
          </Bullet>
          <Bullet>
            L&apos;abonnement se renouvelle automatiquement pour la même durée
            et au même prix, sauf résiliation au moins 24 heures avant la fin
            de la période en cours. Le renouvellement est débité dans les 24
            heures précédant la fin de la période.
          </Bullet>
          <Bullet>
            Vous pouvez gérer ou résilier votre abonnement dans les réglages de
            votre compte Apple (Réglages → votre nom → Abonnements).
          </Bullet>
          <Bullet>
            Les remboursements sont traités par Apple, selon ses propres
            conditions (reportaproblem.apple.com).
          </Bullet>
          <P>
            En demandant l&apos;accès immédiat au contenu numérique Premium,
            vous acceptez que son exécution commence tout de suite et
            reconnaissez perdre votre droit de rétractation, dans les
            conditions prévues par la réglementation applicable.
          </P>
        </Section>

        <Section title="8. Contenu importé depuis Instagram et TikTok">
          <P>
            L&apos;Application vous permet d&apos;enregistrer dans votre carnet
            personnel des recettes issues de publications publiques Instagram
            et TikTok. En partageant un lien avec l&apos;Application, vous vous
            engagez :
          </P>
          <Bullet>
            à utiliser ce contenu uniquement pour votre usage personnel et
            privé ;
          </Bullet>
          <Bullet>
            à respecter les conditions d&apos;utilisation des plateformes
            d&apos;origine ;
          </Bullet>
          <Bullet>
            à ne pas importer de contenu illicite ou portant atteinte aux
            droits d&apos;autrui.
          </Bullet>
          <P>
            RecetteBox est un outil qui vous aide à garder vos recettes pour
            votre usage personnel. L&apos;Éditeur n&apos;est ni l&apos;auteur
            ni le diffuseur du contenu importé, et la source (auteur et lien
            d&apos;origine) est conservée sur chaque fiche. L&apos;Éditeur peut
            retirer tout contenu signalé comme contrefaisant et suspendre les
            comptes en infraction répétée.
          </P>
        </Section>

        <Section title="9. Propriété intellectuelle">
          <P>
            <B>Application :</B> la marque, le logo, l&apos;interface, le code
            et les bases de données de RecetteBox appartiennent à
            l&apos;Éditeur. Toute reproduction ou utilisation non autorisée est
            interdite.
          </P>
          <P>
            <B>Vos recettes :</B> l&apos;Éditeur ne revendique aucun droit sur
            les recettes de votre carnet. Vous lui accordez seulement le droit
            de les stocker et de vous les afficher, pour faire fonctionner le
            service.
          </P>
        </Section>

        <Section title="10. Limitation de responsabilité">
          <P>
            Les recettes sont générées par intelligence artificielle et peuvent
            contenir des erreurs, des oublis ou des imprécisions.
            L&apos;Éditeur ne garantit pas leur exactitude.
          </P>
          <P>
            <B>Allergies et régimes :</B> vérifiez toujours la liste des
            ingrédients avant de cuisiner, en particulier en cas
            d&apos;allergie, d&apos;intolérance ou de régime médical. Les
            alertes affichées par l&apos;Application sont indicatives et ne
            remplacent pas votre propre vérification.
          </P>
          <P>
            L&apos;Application peut être temporairement indisponible
            (maintenance, mise à jour, panne d&apos;un service tiers).
            L&apos;Éditeur fait ses meilleurs efforts pour limiter ces
            interruptions.
          </P>
        </Section>

        <Section title="11. Données personnelles">
          <P>
            Le traitement de vos données est décrit dans la{" "}
            <B>Politique de confidentialité</B>, accessible depuis
            l&apos;Application.
          </P>
        </Section>

        <Section title="12. Suspension et résiliation">
          <P>
            L&apos;Éditeur peut suspendre ou fermer un compte en cas de
            manquement grave ou répété aux présentes CGU, après avoir prévenu
            l&apos;utilisateur, sauf urgence (notamment en cas de contenu
            manifestement illicite).
          </P>
        </Section>

        <Section title="13. Droit applicable et litiges">
          <P>
            Les présentes CGU sont régies par le droit de l&apos;État du
            Wyoming (États-Unis). Si vous êtes un consommateur résidant dans
            l&apos;Union européenne, vous conservez la protection des règles
            impératives de votre pays de résidence et pouvez saisir les
            tribunaux de votre domicile.
          </P>
          <P>
            En cas de désaccord, contactez-nous d&apos;abord à{" "}
            <B>contact@recettebox.app</B> : nous chercherons une solution à
            l&apos;amiable.
          </P>
        </Section>

        <Section title="14. Contact">
          <P>
            Pour toute question sur ces CGU : <B>contact@recettebox.app</B>.
          </P>
        </Section>
      </ScrollView>
    </View>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.section}>
      <Text style={styles.h2}>{title}</Text>
      <View style={{ gap: 12 }}>{children}</View>
    </View>
  );
}

function P({ children }: { children: React.ReactNode }) {
  return <Text style={styles.body}>{children}</Text>;
}

function B({ children }: { children: React.ReactNode }) {
  return <Text style={styles.bold}>{children}</Text>;
}

function Bullet({ children }: { children: React.ReactNode }) {
  return (
    <View style={styles.bulletRow}>
      <Text style={styles.bulletDot}>•</Text>
      <Text style={[styles.body, { flex: 1 }]}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.creme,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingBottom: 8,
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.cremeDeep,
    alignItems: "center",
    justifyContent: "center",
  },
  iconButtonPlaceholder: {
    width: 40,
    height: 40,
  },
  topTitle: {
    fontFamily: "Fraunces_400Regular_Italic",
    fontSize: 18,
    color: Colors.encre,
    flex: 1,
    textAlign: "center",
  },
  header: {
    paddingHorizontal: Spacing.screen,
    paddingTop: 12,
    paddingBottom: 8,
    gap: 8,
  },
  h1: {
    fontFamily: "Fraunces_400Regular_Italic",
    fontSize: 28,
    color: Colors.encre,
    lineHeight: 34,
  },
  metaLine: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    color: Colors.cacao,
    fontStyle: "italic",
  },
  section: {
    paddingHorizontal: Spacing.screen,
    marginTop: 28,
    gap: 12,
  },
  h2: {
    fontFamily: "Fraunces_500Medium",
    fontSize: 18,
    color: Colors.encre,
    lineHeight: 24,
  },
  body: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: Colors.encre,
    lineHeight: 22,
  },
  bold: {
    fontFamily: "Inter_600SemiBold",
    color: Colors.encre,
  },
  bulletRow: {
    flexDirection: "row",
    gap: 8,
    paddingLeft: 4,
  },
  bulletDot: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: Colors.cacao,
    lineHeight: 22,
    width: 12,
  },
});
