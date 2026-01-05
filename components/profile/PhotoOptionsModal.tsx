
import { Image as ImageIcon, Trash2, X } from 'lucide-react-native';
import React from 'react';
import {
    Animated,
    Dimensions,
    Modal,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';

const { width, height } = Dimensions.get('window');

interface PhotoOptionsModalProps {
    visible: boolean;
    onClose: () => void;
    onChooseFromLibrary: () => void;
    onRemovePhoto: () => void;
    hasExistingPhoto: boolean;
    colors: any;
}

export const PhotoOptionsModal: React.FC<PhotoOptionsModalProps> = ({
    visible,
    onClose,
    onChooseFromLibrary,
    onRemovePhoto,
    hasExistingPhoto,
    colors,
}) => {
    const [animation] = React.useState(new Animated.Value(0));

    React.useEffect(() => {
        if (visible) {
            Animated.spring(animation, {
                toValue: 1,
                useNativeDriver: true,
                friction: 8,
            }).start();
        } else {
            Animated.timing(animation, {
                toValue: 0,
                duration: 200,
                useNativeDriver: true,
            }).start();
        }
    }, [visible]);

    if (!visible) return null;

    const translateY = animation.interpolate({
        inputRange: [0, 1],
        outputRange: [height, 0],
    });

    return (
        <Modal
            transparent
            visible={visible}
            animationType="none"
            onRequestClose={onClose}
        >
            <View style={styles.overlay}>
                <TouchableOpacity
                    style={styles.backdrop}
                    activeOpacity={1}
                    onPress={onClose}
                />
                <Animated.View
                    style={[
                        styles.container,
                        {
                            backgroundColor: colors.card,
                            transform: [{ translateY }],
                        },
                    ]}
                >
                    <View style={styles.header}>
                        <Text style={[styles.title, { color: colors.text }]}>Profile Photo</Text>
                        <TouchableOpacity onPress={onClose} style={styles.closeButton}>
                            <X size={24} color={colors.textSecondary} />
                        </TouchableOpacity>
                    </View>

                    <View style={styles.content}>
                        <TouchableOpacity
                            style={[styles.option, { borderBottomWidth: 1, borderBottomColor: colors.border }]}
                            onPress={() => {
                                onClose();
                                onChooseFromLibrary();
                            }}
                        >
                            <View style={[styles.iconContainer, { backgroundColor: colors.primary + '15' }]}>
                                <ImageIcon size={22} color={colors.primary} />
                            </View>
                            <View style={styles.optionTextContainer}>
                                <Text style={[styles.optionTitle, { color: colors.text }]}>Choose from Library</Text>
                                <Text style={[styles.optionSubtitle, { color: colors.textSecondary }]}>Select a photo from your gallery</Text>
                            </View>
                        </TouchableOpacity>

                        {hasExistingPhoto && (
                            <TouchableOpacity
                                style={styles.option}
                                onPress={() => {
                                    onClose();
                                    onRemovePhoto();
                                }}
                            >
                                <View style={[styles.iconContainer, { backgroundColor: '#ef444415' }]}>
                                    <Trash2 size={22} color="#ef4444" />
                                </View>
                                <View style={styles.optionTextContainer}>
                                    <Text style={[styles.optionTitle, { color: '#ef4444' }]}>Remove Current Photo</Text>
                                    <Text style={[styles.optionSubtitle, { color: colors.textSecondary }]}>Delete your current profile picture</Text>
                                </View>
                            </TouchableOpacity>
                        )}
                    </View>
                </Animated.View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        justifyContent: 'flex-end',
    },
    backdrop: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(0,0,0,0.5)',
    },
    container: {
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        paddingBottom: 40,
        width: '100%',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 24,
        paddingTop: 24,
        paddingBottom: 16,
    },
    title: {
        fontSize: 20,
        fontWeight: '700',
    },
    closeButton: {
        padding: 4,
    },
    content: {
        paddingHorizontal: 24,
    },
    option: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 18,
    },
    iconContainer: {
        width: 48,
        height: 48,
        borderRadius: 14,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 16,
    },
    optionTextContainer: {
        flex: 1,
    },
    optionTitle: {
        fontSize: 16,
        fontWeight: '600',
        marginBottom: 2,
    },
    optionSubtitle: {
        fontSize: 13,
    },
});
