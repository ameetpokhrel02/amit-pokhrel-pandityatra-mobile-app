import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { CustomTabBar } from '@/components/ui/CustomTabBar';

export default function PanditTabLayout() {
  return (
    <Tabs
      tabBar={(props) => <CustomTabBar {...props} role="pandit" />}
      screenOptions={{
        tabBarActiveTintColor: '#D95D39',
        tabBarInactiveTintColor: '#8E8E93',
        headerShown: false,
      }}
    >
      <Tabs.Screen
        name="bookings"
        options={{
          title: 'Bookings',
          tabBarLabel: 'Bookings',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'calendar' : 'calendar-outline'} size={22} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="live-rooms"
        options={{
          title: 'Live Rooms',
          tabBarLabel: 'Live Rooms',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'videocam' : 'videocam-outline'} size={22} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="earnings"
        options={{
          title: 'Wallet',
          tabBarLabel: 'Wallet',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'wallet' : 'wallet-outline'} size={22} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarLabel: 'Profile',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'person-circle' : 'person-circle-outline'} size={24} color={color} />
          ),
        }}
      />

      {/* Hidden Screens Moved to Profile or List logic */}
      {[
        'index', 'services/index', 'chat/index', 'calendar', 'feedback', 'reviews', 'help', 'payout-history', 'upload-recording', 'cart'
      ].map((screen) => (
        <Tabs.Screen
          key={screen}
          name={screen}
          options={{
            href: null,
          }}
        />
      ))}
    </Tabs>
  );
}
