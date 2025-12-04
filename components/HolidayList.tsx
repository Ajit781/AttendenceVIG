import * as Sharing from 'expo-sharing';
import * as Print from 'expo-print'; // Import expo-print
import { LinearGradient } from "expo-linear-gradient";
import { Calendar, CheckCircle, Download, X } from "lucide-react-native";
import React from "react";
import {
    Alert,
    Modal,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
    Platform
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

// 1. Define the Mock Data
const HOLIDAYS = [
    { date: "2025-01-01", name: "New Year's Day" },
    { date: "2025-01-14", name: "Makar Sankranti" },
    { date: "2025-01-26", name: "Republic Day" },
    { date: "2025-03-14", name: "Holi" },
    { date: "2025-03-31", name: "Eid-ul-Fitr" },
    { date: "2025-04-14", name: "Dr. Ambedkar Jayanti" },
    { date: "2025-08-15", name: "Independence Day" },
    { date: "2025-10-02", name: "Gandhi Jayanti" },
    { date: "2025-10-20", name: "Diwali" },
    { date: "2025-12-25", name: "Christmas" },
];

interface HolidayModalProps {
    visible: boolean;
    onClose: () => void;
}

export const HolidayModal: React.FC<HolidayModalProps> = ({ visible, onClose }) => {
    const [isDownloading, setIsDownloading] = React.useState(false);
    const insets = useSafeAreaInsets();

    // 2. HTML Generator Function for Official Look
    const generateHtmlContent = () => {
        const logoPlaceholder = "https://via.placeholder.com/150x50/667eea/ffffff?text=COMPANY+LOGO";
        
        const tableRows = HOLIDAYS.map((holiday, index) => {
            const dateObj = new Date(holiday.date);
            // Format date nicely (e.g., "14 January 2025")
            const formattedDate = dateObj.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
            // Get day name (e.g., "Tuesday")
            const dayName = dateObj.toLocaleDateString('en-GB', { weekday: 'long' });
            
            return `
                <tr class="${index % 2 === 0 ? 'even' : 'odd'}">
                    <td>${formattedDate}</td>
                    <td>${dayName}</td>
                    <td class="occasion">${holiday.name}</td>
                </tr>
            `;
        }).join('');

        return `
        <!DOCTYPE html>
        <html>
        <head>
            <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, minimum-scale=1.0, user-scalable=no" />
            <style>
                @page { margin: 20px; }
                body {
                    font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
                    color: #333;
                    padding: 40px;
                    background-color: #fff;
                }
                .header {
                    text-align: center;
                    margin-bottom: 40px;
                    border-bottom: 2px solid #667eea;
                    padding-bottom: 20px;
                }
                .logo {
                    height: 50px;
                    margin-bottom: 15px;
                }
                h1 {
                    color: #2d3748;
                    font-size: 24px;
                    margin: 0;
                    text-transform: uppercase;
                    letter-spacing: 1px;
                }
                .subtitle {
                    color: #718096;
                    font-size: 14px;
                    margin-top: 5px;
                }
                table {
                    width: 100%;
                    border-collapse: collapse;
                    margin-top: 20px;
                    box-shadow: 0 1px 3px rgba(0,0,0,0.1);
                }
                th {
                    background-color: #667eea;
                    color: white;
                    text-align: left;
                    padding: 15px;
                    font-size: 14px;
                    text-transform: uppercase;
                    letter-spacing: 0.5px;
                }
                td {
                    padding: 15px;
                    border-bottom: 1px solid #e2e8f0;
                    font-size: 14px;
                    color: #4a5568;
                }
                tr.even { background-color: #f8fafc; }
                tr.odd { background-color: #ffffff; }
                td.occasion {
                    font-weight: bold;
                    color: #2d3748;
                }
                .footer {
                    margin-top: 50px;
                    text-align: center;
                    font-size: 10px;
                    color: #a0aec0;
                    border-top: 1px solid #e2e8f0;
                    padding-top: 20px;
                }
                .note-box {
                    margin-top: 30px;
                    background-color: #fffbeb;
                    border: 1px solid #fcd34d;
                    padding: 15px;
                    border-radius: 8px;
                    font-size: 12px;
                    color: #92400e;
                }
            </style>
        </head>
        <body>
            <div class="header">
                <!-- Replace src with your actual company logo URL -->
                <img src="${logoPlaceholder}" class="logo" alt="Logo" />
                <h1>Official Holiday Calendar 2025</h1>
                <div class="subtitle">Effective from January 1st, 2025 to December 31st, 2025</div>
            </div>

            <table>
                <thead>
                    <tr>
                        <th style="width: 35%">Date</th>
                        <th style="width: 25%">Day</th>
                        <th style="width: 40%">Occasion</th>
                    </tr>
                </thead>
                <tbody>
                    ${tableRows}
                </tbody>
            </table>

            <div class="note-box">
                <strong>Important Note:</strong> This list includes mandatory public holidays. Optional holidays and regional festival dates may vary based on company policy and moon sightings (for religious festivals).
            </div>

            <div class="footer">
                <p>Generated on ${new Date().toLocaleDateString()} | Confidential & Proprietary</p>
                <p>Please contact HR for any clarifications regarding the holiday schedule.</p>
            </div>
        </body>
        </html>
        `;
    };

    const handleDownloadPDF = async () => {
        try {
            setIsDownloading(true);

            // 1. Generate HTML
            const html = generateHtmlContent();

            // 2. Generate PDF using expo-print
            const { uri } = await Print.printToFileAsync({
                html: html,
                base64: false, // We usually don't need base64 for sharing, just the file URI
            });

            console.log("PDF generated at:", uri);

            // 3. Share the file
            const isAvailable = await Sharing.isAvailableAsync();
            
            if (isAvailable) {
                // Determine a nice filename for the share dialog
                const filename = Platform.OS === 'android' ? 'Holiday_List_2025.pdf' : 'Holiday_List_2025';
                
                await Sharing.shareAsync(uri, {
                    mimeType: 'application/pdf',
                    dialogTitle: 'Download Holiday List 2025',
                    UTI: 'com.adobe.pdf' 
                });
            } else {
                Alert.alert("Error", "Sharing is not available on this device");
            }

        } catch (error) {
            console.error("Error generating PDF:", error);
            Alert.alert(
                "Error",
                "Failed to generate holiday list. Please try again.",
                [{ text: "OK", style: "default" }]
            );
        } finally {
            setIsDownloading(false);
        }
    };

    const infoPoints = [
        "Complete list of all public holidays for 2025",
        "Includes national holidays, festivals, and optional holidays",
        "Dates and days of the week for easy planning",
        "Download as PDF for offline access and printing",
        "Stay updated with company-specific holiday calendar",
        "Plan your leaves and vacations in advance",
    ];

    const importantNotes = [
        "Sudden holidays may be declared by the government without prior notice",
        "Additional holidays may be announced due to natural calamities or emergencies",
        "Local festivals and regional holidays may vary by state",
        "Company reserves the right to modify the holiday calendar as needed",
        "Please check for updates regularly for any last-minute changes",
    ];

    return (
        <Modal visible={visible} animationType="slide" transparent>
            <View style={styles.overlay}>
                <SafeAreaView style={styles.modalContainer}>
                    {/* Header with Gradient */}
                    <LinearGradient
                        colors={["#667eea", "#764ba2"]}
                        style={styles.headerGradient}
                    >
                        <View style={styles.header}>
                            <View style={styles.headerLeft}>
                                <Calendar size={24} color="#ffffff" />
                                <Text style={styles.headerTitle}>Holiday List 2025</Text>
                            </View>
                            <TouchableOpacity
                                onPress={onClose}
                                style={styles.closeButton}
                                accessibilityLabel="Close holiday list"
                            >
                                <X size={22} color="#ffffff" />
                            </TouchableOpacity>
                        </View>
                    </LinearGradient>

                    {/* Content */}
                    <ScrollView
                        style={styles.contentContainer}
                        showsVerticalScrollIndicator={false}
                    >
                        {/* Info Card */}
                        <View style={styles.infoCard}>
                            <View style={styles.iconContainer}>
                                <Calendar size={48} color="#667eea" />
                            </View>
                            <Text style={styles.infoTitle}>Annual Holiday Calendar</Text>
                            <Text style={styles.infoDescription}>
                                Access the complete holiday list for the year 2025. Download the PDF to view all holidays with dates and plan your time off accordingly.
                            </Text>
                        </View>

                        {/* Key Points */}
                        <View style={styles.pointsContainer}>
                            <Text style={styles.pointsHeader}>What's Included:</Text>
                            {infoPoints.map((point, index) => (
                                <View key={index} style={styles.pointItem}>
                                    <CheckCircle size={18} color="#10b981" style={styles.pointIcon} />
                                    <Text style={styles.pointText}>{point}</Text>
                                </View>
                            ))}
                        </View>

                        {/* Important Notes */}
                        <View style={styles.notesContainer}>
                            <Text style={styles.notesHeader}>Important Notes:</Text>
                            {importantNotes.map((note, index) => (
                                <View key={index} style={styles.noteItem}>
                                    <View style={styles.noteBullet} />
                                    <Text style={styles.noteText}>{note}</Text>
                                </View>
                            ))}
                        </View>

                        <View style={{ height: 100 }} />
                    </ScrollView>

                    {/* Download Button */}
                    <View style={[styles.downloadButtonContainer, { paddingBottom: insets.bottom + 20 }]}>
                        <TouchableOpacity
                            style={styles.downloadButton}
                            onPress={handleDownloadPDF}
                            activeOpacity={0.8}
                            disabled={isDownloading}
                            accessibilityLabel="Download holiday list as PDF"
                        >
                            <LinearGradient
                                colors={["#667eea", "#764ba2"]}
                                style={[styles.downloadButtonGradient, { opacity: isDownloading ? 0.7 : 1 }]}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 0 }}
                            >
                                <Download size={20} color="#ffffff" />
                                <Text style={styles.downloadButtonText}>
                                    {isDownloading ? "Generating..." : "Download PDF"}
                                </Text>
                            </LinearGradient>
                        </TouchableOpacity>
                    </View>
                </SafeAreaView>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: "rgba(30, 41, 59, 0.75)",
        justifyContent: "flex-end",
    },
    modalContainer: {
        backgroundColor: "#ffffff",
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        maxHeight: "85%",
        minHeight: "60%",
        shadowColor: "#000",
        shadowOffset: { width: 0, height: -4 },
        shadowOpacity: 0.1,
        shadowRadius: 12,
        elevation: 8,
    },
    headerGradient: {
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        paddingTop: 20,
        paddingBottom: 16,
        paddingHorizontal: 20,
    },
    header: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    headerLeft: {
        flexDirection: "row",
        alignItems: "center",
        flex: 1,
    },
    headerTitle: {
        marginLeft: 12,
        fontSize: 20,
        fontWeight: "700",
        color: "#ffffff",
    },
    closeButton: {
        padding: 4,
        borderRadius: 20,
        backgroundColor: "rgba(255, 255, 255, 0.2)",
    },
    contentContainer: {
        flex: 1,
        paddingHorizontal: 20,
    },
    infoCard: {
        backgroundColor: "#f8fafc",
        borderRadius: 16,
        padding: 24,
        alignItems: "center",
        marginTop: 20,
        borderWidth: 1,
        borderColor: "#e2e8f0",
    },
    iconContainer: {
        width: 80,
        height: 80,
        borderRadius: 40,
        backgroundColor: "#ede9fe",
        justifyContent: "center",
        alignItems: "center",
        marginBottom: 16,
    },
    infoTitle: {
        fontSize: 20,
        fontWeight: "700",
        color: "#1e293b",
        marginBottom: 8,
        textAlign: "center",
    },
    infoDescription: {
        fontSize: 14,
        color: "#64748b",
        textAlign: "center",
        lineHeight: 20,
    },
    pointsContainer: {
        marginTop: 24,
        backgroundColor: "#ffffff",
        borderRadius: 12,
        padding: 16,
        borderWidth: 1,
        borderColor: "#e2e8f0",
    },
    pointsHeader: {
        fontSize: 16,
        fontWeight: "700",
        color: "#1e293b",
        marginBottom: 16,
    },
    pointItem: {
        flexDirection: "row",
        alignItems: "flex-start",
        marginBottom: 12,
    },
    pointIcon: {
        marginRight: 10,
        marginTop: 2,
    },
    pointText: {
        flex: 1,
        fontSize: 14,
        color: "#475569",
        lineHeight: 20,
    },
    notesContainer: {
        marginTop: 24,
        backgroundColor: "#fffbeb",
        borderRadius: 12,
        padding: 16,
        borderWidth: 1,
        borderColor: "#fbbf24",
        borderLeftWidth: 4,
        borderLeftColor: "#f59e0b",
    },
    notesHeader: {
        fontSize: 16,
        fontWeight: "700",
        color: "#92400e",
        marginBottom: 16,
    },
    noteItem: {
        flexDirection: "row",
        alignItems: "flex-start",
        marginBottom: 12,
    },
    noteBullet: {
        width: 6,
        height: 6,
        borderRadius: 3,
        backgroundColor: "#f59e0b",
        marginRight: 10,
        marginTop: 7,
    },
    noteText: {
        flex: 1,
        fontSize: 13,
        color: "#78350f",
        lineHeight: 20,
        fontWeight: "500",
    },
    downloadButtonContainer: {
        position: "absolute",
        bottom: 0,
        left: 0,
        right: 0,
        backgroundColor: "#ffffff",
        paddingHorizontal: 20,
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: "#e2e8f0",
        shadowColor: "#000",
        shadowOffset: { width: 0, height: -2 },
        shadowOpacity: 0.05,
        shadowRadius: 8,
        elevation: 4,
    },
    downloadButton: {
        borderRadius: 12,
        overflow: "hidden",
        shadowColor: "#667eea",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 6,
    },
    downloadButtonGradient: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 16,
        paddingHorizontal: 24,
        gap: 10,
    },
    downloadButtonText: {
        fontSize: 16,
        fontWeight: "700",
        color: "#ffffff",
        letterSpacing: 0.5,
    },
});