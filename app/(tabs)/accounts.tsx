import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
} from 'react-native';
import { useRouter } from 'expo-router';
import { FontAwesome } from '@expo/vector-icons';
import { usePluggyConnectors, usePluggyConnectToken } from '../../src/hooks/usePluggy';
import { colors } from '../../src/constants/theme';
import { Card } from '../../src/components/ui/Card';
import { Button } from '../../src/components/ui/Button';

export default function AccountsScreen() {
  const router = useRouter();
  const [showConnectModal, setShowConnectModal] = useState(false);
  const [selectedConnector, setSelectedConnector] = useState<string | null>(null);

  const { data: connectors, isLoading: connectorsLoading } = usePluggyConnectors();
  const connectTokenMutation = usePluggyConnectToken();

  const handleConnect = async (connectorId: string) => {
    try {
      setSelectedConnector(connectorId);
      const result = await connectTokenMutation.mutateAsync(connectorId);
      // TODO: Open Pluggy widget with the connect token
      console.log('Connect token:', result.connect_token);
      console.log('Widget URL:', result.widget_url);
      alert('Widget integration coming soon!');
    } catch (error) {
      console.error('Error connecting:', error);
      alert('Erro ao conectar conta bancária');
    } finally {
      setSelectedConnector(null);
    }
  };

  const renderConnector = (connector: any) => (
    <TouchableOpacity
      key={connector.id}
      style={styles.connectorCard}
      onPress={() => handleConnect(connector.id)}
      disabled={connectTokenMutation.isPending && selectedConnector === connector.id}
    >
      <View style={styles.connectorHeader}>
        <View style={styles.connectorLogo}>
          <FontAwesome name="university" size={24} color={colors.primary} />
        </View>
        <View style={styles.connectorInfo}>
          <Text style={styles.connectorName}>{connector.name}</Text>
          <Text style={styles.connectorCountry}>{connector.country}</Text>
        </View>
        {connectTokenMutation.isPending && selectedConnector === connector.id ? (
          <ActivityIndicator size="small" color={colors.primary} />
        ) : (
          <FontAwesome name="chevron-right" size={20} color={colors.textMuted} />
        )}
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>Contas Bancárias</Text>
          <Text style={styles.subtitle}>Conecte suas contas via Open Finance</Text>
        </View>

        <Card style={styles.infoCard}>
          <FontAwesome name="info-circle" size={20} color={colors.info} />
          <Text style={styles.infoText}>
            Conecte suas contas bancárias usando Open Finance para importar transações automaticamente.
          </Text>
        </Card>

        <TouchableOpacity
          style={styles.connectButton}
          onPress={() => setShowConnectModal(true)}
        >
          <FontAwesome name="plus-circle" size={20} color={colors.primary} />
          <Text style={styles.connectButtonText}>Conectar nova conta</Text>
        </TouchableOpacity>

        {connectorsLoading ? (
          <View style={styles.centered}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : (
          <View style={styles.connectorsList}>
            <Text style={styles.sectionTitle}>Bancos disponíveis</Text>
            {connectors?.map(renderConnector)}
          </View>
        )}
      </ScrollView>

      <Modal
        visible={showConnectModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowConnectModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Conectar conta</Text>
              <TouchableOpacity onPress={() => setShowConnectModal(false)}>
                <FontAwesome name="times" size={24} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalList}>
              {connectors?.map(renderConnector)}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollView: {
    flex: 1,
  },
  header: {
    padding: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: colors.textMuted,
  },
  infoCard: {
    margin: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  infoText: {
    flex: 1,
    fontSize: 14,
    color: colors.textSecondary,
  },
  connectButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 16,
    marginBottom: 24,
    paddingVertical: 14,
    paddingHorizontal: 24,
    backgroundColor: colors.primarySubtle,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: colors.primary,
    gap: 8,
  },
  connectButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.primary,
  },
  connectorsList: {
    paddingHorizontal: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 16,
  },
  connectorCard: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  connectorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  connectorLogo: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.surfaceElevated,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  connectorInfo: {
    flex: 1,
  },
  connectorName: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  connectorCountry: {
    fontSize: 12,
    color: colors.textMuted,
  },
  centered: {
    paddingVertical: 32,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  modalList: {
    padding: 16,
  },
});
