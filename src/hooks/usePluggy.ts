// src/hooks/usePluggy.ts
//
// TODO: Descomentar quando a funcionalidade de contas bancárias for implementada.
// As requisições para a API do Pluggy estão temporariamente desativadas.
//
// import { useQuery, useMutation } from '@tanstack/react-query';
// import api from '../api/client';
//
// export interface PluggyConnector {
//   id: string;
//   name: string;
//   country: string;
//   logo: string | null;
//   category: string | null;
// }
//
// export const usePluggyConnectors = () => {
//   return useQuery<PluggyConnector[]>({
//     queryKey: ['pluggy-connectors'],
//     queryFn: async () => {
//       const response = await api.get('/api/v1/accounts/pluggy/connectors');
//       return response.data;
//     },
//     staleTime: 10 * 60 * 1000, // 10 minutes
//   });
// };
//
// export const usePluggyConnectToken = () => {
//   return useMutation({
//     mutationFn: async (connectorId: string) => {
//       const response = await api.post('/api/v1/accounts/pluggy/connect-token', {
//         connector_id: connectorId,
//       });
//       return response.data;
//     },
//   });
// };
