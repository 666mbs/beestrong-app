import { Tabs } from 'expo-router/js-tabs';

import { tabIcon, tabScreenOptions } from '@/components/tab-options';

export default function ClientTabs() {
  return (
    <Tabs screenOptions={tabScreenOptions}>
      <Tabs.Screen name="today" options={{ title: 'Today', tabBarIcon: tabIcon('barbell-outline') }} />
      <Tabs.Screen name="checkin" options={{ title: 'Check-in', tabBarIcon: tabIcon('clipboard-outline') }} />
      <Tabs.Screen name="messages" options={{ title: 'Coach', tabBarIcon: tabIcon('chatbubbles-outline') }} />
      <Tabs.Screen name="account" options={{ title: 'Account', tabBarIcon: tabIcon('person-circle-outline') }} />
    </Tabs>
  );
}
