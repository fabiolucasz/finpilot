# Walkthrough - Novos Recursos e Melhorias Implementadas

Resumo das implementações realizadas na branch `dev`:

## 1. Dashboard: Restrição de Navegação de Meses
- Os botões de avançar (`>`) e recuar (`<`) no Dashboard agora verificam dinamicamente se existem lançamentos em meses anteriores ou posteriores.
- Caso não haja transações em meses passados ou futuros, os botões ficam desativados (`opacity: 0.3`).

## 2. Contas e Carteiras: Drill-down de Transações por Conta
- Ao tocar em qualquer cartão de conta na aba **Contas**, abre-se um modal detalhado com as transações daquela conta específica para o mês selecionado.
- Inclui navegação por mês e visualização de receitas/despesas da conta.

## 3. Aba Planejamento & Análise de Dados
- Implementação completa da aba **Planejamento** ([planning.tsx](file:///C:/Users/Fabio/Documents/github/moco-back-end/moco-frontend/app/(tabs)/planning.tsx)):
  - Exibição de contas/reservas (cofrinhos) com seus saldos atuais.
  - **Análise Comparativa**: Compara receitas, despesas e saldo líquido do mês selecionado com o mês anterior, indicando percentuais de crescimento/queda (▲/▼).
  - **Filtros Interativos & Gráficos de Barras**: Gráficos de progresso interativos por categoria com filtragem por tipo (Todos, Receitas, Despesas).

## 4. Remoção de Suporte Web (Foco exclusivo em Android)
- Remoção do pacote `react-native-web`, `react-dom` e script web no `package.json`.
- Restrição de plataforma em `app.json` para focar exclusivamente no Android.
