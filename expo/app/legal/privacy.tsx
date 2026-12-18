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

const LAST_UPDATED = "19 décembre 2026";

export default function PrivacyScreen() {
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
        <Text style={styles.topTitle}>Confidentialité</Text>
        <View style={styles.iconButtonPlaceholder} />
      </View>

      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + 60 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.h1}>Politique de confidentialité</Text>
          <Text style={styles.metaLine}>Dernière mise à jour : {LAST_UPDATED}</Text>
        </View>

        <Section title="1. Introduction">
          <P>
            La présente politique décrit comment l&apos;application mobile{" "}
            <B>RecetteBox</B> (« l&apos;Application ») collecte, utilise et
            protège les données personnelles de ses utilisateurs, conformément
            au Règlement (UE) 2016/679 (« RGPD »).
          </P>
          <P>
            En utilisant l&apos;Application, vous reconnaissez avoir pris
            connaissance de la présente politique.
          </P>
        </Section>

        <Section title="2. Responsable du traitement">
          <P>
            Le responsable du traitement est{" "}
            <B>POLYNETAI GROWTH CONSULTING LLC</B>, société à responsabilité
            limitée (LLC) enregistrée dans l&apos;État du Wyoming
            (États-Unis), dont le siège est situé 1603 Capitol Ave, Suite
            413G-1641, Cheyenne, WY 82001, États-Unis (« l&apos;Éditeur »).
          </P>
          <P>
            <B>Contact :</B> contact@recettebox.app
          </P>
          <P>
            <B>Délégué à la protection des données (DPO) :</B> aucun DPO
            n&apos;a été désigné. Pour toute question relative à vos données,
            écrivez à l&apos;adresse ci-dessus.
          </P>
        </Section>

        <Section title="3. Données collectées et finalités">
          <P>
            Nous traitons uniquement les données suivantes, pour les finalités
            indiquées :
          </P>

          <Text style={styles.h3}>Données de compte</Text>
          <P>
            Adresse email et prénom : créer et identifier votre compte, vous
            envoyer les messages de service (confirmation, réinitialisation du
            mot de passe).
          </P>

          <Text style={styles.h3}>Préférences</Text>
          <P>
            Taille du foyer, niveau en cuisine, temps disponible, régimes et
            allergies alimentaires : adapter les portions et vous signaler les
            ingrédients à surveiller. Ces informations sont facultatives.
          </P>

          <Text style={styles.h3}>Données d&apos;import</Text>
          <P>
            Liens des publications partagées (Instagram, TikTok), informations
            publiques associées (auteur, légende, image, audio de la vidéo) et
            recettes générées : fournir le service principal de
            l&apos;Application.
          </P>

          <Text style={styles.h3}>Données techniques</Text>
          <P>
            Jetons de notification, journaux techniques du serveur (adresse
            IP, type d&apos;appareil, date et heure, erreurs) : envoyer les
            notifications, assurer la sécurité et corriger les problèmes.
          </P>

          <Text style={styles.h3}>Données d&apos;abonnement</Text>
          <P>
            Identifiant de transaction et statut d&apos;abonnement transmis par
            l&apos;App Store et RevenueCat : gérer l&apos;accès aux
            fonctionnalités payantes. Nous n&apos;avons jamais accès à vos
            coordonnées bancaires.
          </P>

          <Text style={styles.h3}>
            Données d&apos;usage et rapports d&apos;erreur (avec votre accord)
          </Text>
          <P>
            Étapes de départ affichées et actions clés (compte créé, import
            lancé, réussi ou échoué, liste de courses partagée, offre Premium
            affichée ou achetée), erreurs techniques, modèle d&apos;appareil,
            version du système et de l&apos;Application, identifiant aléatoire
            non relié à votre compte : comprendre l&apos;usage de
            l&apos;Application et corriger les bugs. Votre nom, votre email,
            vos allergies, vos réponses au questionnaire, vos recettes et les
            liens importés n&apos;en font pas partie. Rien n&apos;est envoyé
            sans votre accord.
          </P>

          <P>
            L&apos;Application ne contient aucun traceur publicitaire. Vos
            données ne sont jamais vendues.
          </P>
        </Section>

        <Section title="4. Bases légales">
          <Bullet>
            <B>Exécution du contrat</B> (art. 6.1.b RGPD) : compte, imports,
            liste de courses, abonnement.
          </Bullet>
          <Bullet>
            <B>Consentement</B> (art. 6.1.a et 9.2.a RGPD) : notifications,
            données d&apos;usage et rapports d&apos;erreur, et régimes ou
            allergies que vous choisissez d&apos;indiquer. Vous pouvez retirer
            votre consentement à tout moment.
          </Bullet>
          <Bullet>
            <B>Intérêt légitime</B> (art. 6.1.f RGPD) : sécurité de
            l&apos;Application, prévention des abus, journaux techniques.
          </Bullet>
          <Bullet>
            <B>Obligation légale</B> (art. 6.1.c RGPD) : conservation des
            données comptables.
          </Bullet>
        </Section>

        <Section title="5. Destinataires et sous-traitants">
          <P>
            Vos données ne sont accessibles qu&apos;à l&apos;Éditeur et aux
            prestataires suivants, liés par contrat :
          </P>
          <Bullet>
            <B>Supabase</B> : base de données et stockage des fichiers,
            hébergés dans l&apos;Union européenne (Francfort, Allemagne).
          </Bullet>
          <Bullet>
            <B>Railway</B> : serveur qui traite les imports.
          </Bullet>
          <Bullet>
            <B>ScrapeCreators</B> (États-Unis) : récupération du contenu public
            des publications Instagram et TikTok que vous partagez.
          </Bullet>
          <Bullet>
            <B>OpenAI</B> (États-Unis) : transcription de l&apos;audio des
            vidéos.
          </Bullet>
          <Bullet>
            <B>Anthropic</B> (États-Unis) : analyse des images et mise en forme
            des recettes.
          </Bullet>
          <Bullet>
            <B>Apple</B> (États-Unis) : envoi des notifications et gestion des
            achats intégrés.
          </Bullet>
          <Bullet>
            <B>RevenueCat</B> (États-Unis) : gestion des abonnements.
          </Bullet>
          <Bullet>
            <B>PostHog</B> : statistiques d&apos;usage et rapports
            d&apos;erreur, hébergés dans l&apos;Union européenne, uniquement
            avec votre accord.
          </Bullet>
        </Section>

        <Section title="6. Transferts hors de l'Union européenne">
          <P>
            L&apos;Éditeur et certains prestataires sont établis aux
            États-Unis. Ces transferts sont encadrés par les clauses
            contractuelles types de la Commission européenne et, le cas
            échéant, par le Data Privacy Framework UE–États-Unis.
          </P>
          <P>
            Les contenus envoyés à OpenAI et Anthropic sont traités via leurs
            services professionnels (API) et ne servent pas à entraîner leurs
            modèles.
          </P>
        </Section>

        <Section title="7. Durées de conservation">
          <Bullet>
            <B>Compte et recettes :</B> tant que le compte est actif. Après
            suppression du compte, effacement sous 30 jours, sauf obligation
            légale.
          </Bullet>
          <Bullet>
            <B>Journaux techniques :</B> 12 mois maximum.
          </Bullet>
          <Bullet>
            <B>Données d&apos;usage et rapports d&apos;erreur :</B> 12 mois
            maximum.
          </Bullet>
          <Bullet>
            <B>Données comptables liées aux abonnements :</B> durée imposée par
            les obligations comptables et fiscales applicables.
          </Bullet>
          <Bullet>
            <B>Jetons de notification :</B> jusqu&apos;à leur désactivation ou
            la suppression du compte.
          </Bullet>
        </Section>

        <Section title="8. Sécurité">
          <P>
            Nous protégeons vos données par des connexions chiffrées, un
            chiffrement au repos chez l&apos;hébergeur, un contrôle strict des
            accès et une séparation entre les données de chaque utilisateur.
            En cas de violation de données présentant un risque pour vous,
            vous serez informé dans les conditions prévues par le RGPD.
          </P>
        </Section>

        <Section title="9. Vos droits">
          <P>Vous disposez des droits suivants sur vos données :</P>
          <Bullet>
            <B>Accès</B> : obtenir une copie de vos données.
          </Bullet>
          <Bullet>
            <B>Rectification</B> : corriger des données inexactes.
          </Bullet>
          <Bullet>
            <B>Effacement</B> : faire supprimer vos données.
          </Bullet>
          <Bullet>
            <B>Limitation et opposition</B> au traitement.
          </Bullet>
          <Bullet>
            <B>Portabilité</B> : recevoir vos données dans un format lisible.
          </Bullet>
          <Bullet>
            <B>Retrait du consentement</B> à tout moment. Pour les données
            d&apos;usage : onglet Profil → Données d&apos;usage.
          </Bullet>
          <Bullet>
            <B>Directives</B> sur le sort de vos données après votre décès.
          </Bullet>
          <P>
            Pour exercer ces droits, écrivez à <B>contact@recettebox.app</B>.
            Nous répondons sous un mois. Vous pouvez aussi supprimer votre
            compte et toutes vos données directement dans l&apos;Application :
            onglet Profil → Supprimer mon compte.
          </P>
        </Section>

        <Section title="10. Cookies et traceurs">
          <P>
            L&apos;Application n&apos;utilise aucun cookie publicitaire. Les
            données nécessaires à son fonctionnement sont enregistrées sur
            votre appareil (préférences, session de connexion). L&apos;outil de
            mesure d&apos;usage, PostHog, n&apos;est activé que si vous
            l&apos;acceptez.
          </P>
        </Section>

        <Section title="11. Mineurs">
          <P>
            L&apos;Application est destinée aux personnes de 13 ans ou plus.
            Si nous apprenons qu&apos;un compte a été créé par un enfant de
            moins de 13 ans, nous le supprimons.
          </P>
        </Section>

        <Section title="12. Modifications">
          <P>
            Cette politique peut évoluer. La date de dernière mise à jour
            figure en haut de la page. En cas de changement important, vous
            serez prévenu dans l&apos;Application ou par email.
          </P>
        </Section>

        <Section title="13. Réclamation">
          <P>
            Si vous estimez, après nous avoir contactés, que vos droits ne sont
            pas respectés, vous pouvez saisir l&apos;autorité de protection
            des données de votre pays. En France : la CNIL, 3 place de
            Fontenoy, TSA 80715, 75334 Paris Cedex 07, www.cnil.fr.
          </P>
        </Section>

        <Section title="14. Contact">
          <P>
            Pour toute question sur cette politique :{" "}
            <B>contact@recettebox.app</B>.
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
  h3: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 13,
    letterSpacing: 0.8,
    textTransform: "uppercase",
    color: Colors.sauge,
    marginTop: 6,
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
