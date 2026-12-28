import { Tabs } from "expo-router";
import { BookOpen, Home, ShoppingBasket, type LucideIcon } from "lucide-react-native";
import React from "react";
import { Platform, StyleSheet, View } from "react-native";
import * as Haptics from "expo-haptics";

import { Colors, Radius } from "@/constants/theme";
import { useShoppingListStore } from "@/stores/shoppingListStore";

function TabIcon({ Icon, focused }: { Icon: LucideIcon; focused: boolean }) {
  return (
    <View style={[styles.icon, focused && styles.iconActive]}>
      <Icon
        color={focused ? Colors.terracottaFonce : Colors.cacao}
        size={22}
        strokeWidth={focused ? 2.2 : 1.8}
      />
    </View>
  );
}

export default function TabLayout() {
  const coursesCount = useShoppingListStore((s) => s.recipeIds.length);

  const handleTabPress = () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
  };

  return (
    <Tabs
      screenListeners={{
        tabPress: handleTabPress,
      }}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: Colors.terracottaFonce,
        tabBarInactiveTintColor: Colors.cacao,
        tabBarStyle: {
          backgroundColor: Colors.blanc,
          borderTopWidth: 0,
          height: 84,
          paddingTop: 10,
          paddingBottom: Platform.OS === "ios" ? 28 : 16,
          elevation: 0,
        },
        tabBarLabelStyle: {
          fontFamily: "Inter_600SemiBold",
          fontSize: 11,
          marginTop: 4,
          letterSpacing: 0.2,
        },
        tabBarIconStyle: {
          marginTop: 2,
        },
        sceneStyle: { backgroundColor: Colors.creme },
        animation: "fade",
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Accueil",
          tabBarIcon: ({ focused }) => <TabIcon Icon={Home} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="library"
        options={{
          title: "Bibliothèque",
          tabBarIcon: ({ focused }) => <TabIcon Icon={BookOpen} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="shopping"
        options={{
          title: "Courses",
          tabBarBadge: coursesCount > 0 ? coursesCount : undefined,
          tabBarBadgeStyle: {
            backgroundColor: Colors.terracotta,
            color: Colors.creme,
            fontFamily: "Inter_600SemiBold",
            fontSize: 10,
          },
          tabBarIcon: ({ focused }) => <TabIcon Icon={ShoppingBasket} focused={focused} />,
        }}
      />
      {/* Onglets hors MVP — masqués de la tab bar (code conservé, non supprimé) */}
      <Tabs.Screen name="plan" options={{ href: null }} />
      {/* Profil masqué de la tab bar — accessible via le logo en haut de l'accueil */}
      <Tabs.Screen
        name="profile"
        options={{
          href: null,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  icon: {
    width: 56,
    height: 32,
    borderRadius: Radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  iconActive: {
    backgroundColor: Colors.rosePale,
  },
});
