import * as Notifications from "expo-notifications";

export const useSystemNotifications = () => {
    const triggerNativeDrawerNotification = async (
        type: "attendance" | "holiday" | "birthday" | "system",
        title: string,
        body: string
    ) => {
        // 1. Get appropriate emoji/prefix for the title
        const getPrefix = () => {
            switch (type) {
                case "attendance": return "⏰ ATTENDANCE:";
                case "holiday": return "🏖️ HOLIDAY:";
                case "birthday": return "🎂 BIRTHDAY:";
                default: return "🔔 UPDATE:";
            }
        };

        // 2. Schedule the notification with Drawer-specific options
        await Notifications.scheduleNotificationAsync({
            content: {
                title: `${getPrefix()} ${title}`,
                body: body,
                subtitle: "VIG ATTENDANCE • PORTAL", // Professional subtitle
                data: { type },
                categoryIdentifier: 'attendance-actions', // This adds the buttons!
                color: "#6366f1", // VIG Brand Color
                sound: true,
                priority: Notifications.AndroidNotificationPriority.MAX,
                // We use 'body' as the main content, but the OS handles the layout
            },
            trigger: null, // show immediately
        });
    };

    return { triggerNativeDrawerNotification };
};
