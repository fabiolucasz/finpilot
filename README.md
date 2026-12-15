# FinPilot Mobile (Frontend) 📱💰

O **FinPilot** é um aplicativo mobile nativo (Android) desenvolvido em **React Native** e **Expo**, projetado para auxiliar na **educação financeira**, permitindo que os usuários acompanhem de forma clara todas as suas despesas e receitas ao longo do mês e entendam exatamente para onde o seu dinheiro está indo.

---

## 🎯 Objetivo do Aplicativo
Promover a saúde e consciência financeira através de uma interface intuitiva, rápida e focada em resultados. O FinPilot ajuda a criar hábitos financeiros saudáveis, controlar orçamentos por categoria, prever gastos futuros e analisar a evolução patrimonial mês a mês.

---

## 🚀 Principais Features

### 📊 1. Dashboard Financeiro Inteligente
- **Visão Geral Mensal**: Total acumulado, receitas do mês, despesas e resultado líquido.
- **Navegação Restrita por Meses**: Bloqueio automático de navegação para meses sem lançamentos passados ou futuros.
- **Detalhamento de Transações**: Visualização rápida de lançamentos recentes e distribuição de despesas por categoria.

### 💳 2. Contas e Carteiras (Drill-down)
- **Gestão Multicontas**: Suporte a carteiras físicas de dinheiro, contas correntes, poupança e investimentos.
- **Cálculo de Saldo Mensal Efetivo**: Saldo acumulado considerando lançamentos efetuados até o mês consultado.
- **Detalhamento de Transações por Conta**: Toque em qualquer conta para visualizar os lançamentos exclusivos daquela carteira no mês.

### 📝 3. Gestão de Transações
- **Receitas, Despesas e Transferências**: Cadastro intuitivo com categorias personalizadas, ícones e cores.
- **Transações Recorrentes e Parceladas**: Suporte a compras parceladas e contas fixas recorrentes.
- **Status Pendente para Datas Futuras**: Lançamentos futuros ficam marcados como *pendentes*, sem impactar o saldo atual das contas antes do momento correto.

### 🎯 4. Planejamento & Orçamentos Separados
- **Separação Rigorosa**: Metas de Despesas (Orçamento de Gastos) e Metas de Receitas (Expectativa de Ganhos) totalmente divididas, sem mistura de cálculos.
- **Previsto x Realizado**: Comparativo claro do valor total planejado contra o valor efetivamente gasto ou recebido no mês.
- **Gestão de Metas**: Adição, edição e exclusão de metas de forma simples por categoria.

### ⚠️ 5. Alertas Automáticos de Orçamento
Badges visuais automáticos nos cartões de categoria ao atingir limiares estratégicos:
- 🔵 **50% - Atenção**: Metade do orçamento atingida.
- 🟡 **80% - Alerta**: Gastos aproximando-se da meta.
- 🟠 **90% - Limite**: Limite crítico de consumo.
- 🔴 **100% - Estourado!**: Orçamento excedido no mês.

### 📈 6. Análise Comparativa de Dados
- **Comparação Mês a Mês**: Indicadores de crescimento ou redução percentual (▲/▼) das receitas e despesas em relação ao mês anterior.
- **Gráficos de Progresso Interativos**: Barras de progresso visuais com percentual de impacto de cada categoria no orçamento.

### 📱 7. Experiência Nativa Android
- **Safe Area Margins**: Adaptação perfeita à tela sem sobreposição na barra de status/horas do dispositivo.
- **Formulários Responsivos ao Teclado**: Ajustes dinâmicos para evitar que o teclado cobrir os campos de entrada.

---

## 🛠️ Tecnologias Utilizadas
- **React Native 0.86** & **Expo SDK 57**
- **TypeScript** (Tipagem estática estrita)
- **Google Firebase**: Firestore (Banco de Dados em tempo real) & Firebase Auth (Autenticação)
- **React Query (TanStack Query)**: Gerenciamento de estado e cache de dados
- **Expo Router**: Navegação por arquivos do aplicativo
- **AsyncStorage**: Persistência de orçamentos e preferências locais
- **Jest & React Test Renderer**: Suite de testes automatizados

---

## 🔮 Próximos Passos & Desafios Técnicos

1. **Inteligência Artificial (I.A. Financial Assistant)**:
   - Implementação de um assistente de IA para categorização automática de comprovantes/extratos e insights financeiros personalizados.
2. **Open Finance (Pluggy)**:
   - Conexão e sincronização bancária automática com grandes bancos através de webhooks seguros.
3. **Notificações Push Nativas**:
   - Alertas no dispositivo quando orçamentos atingirem 80%/100% ou quando houver contas a vencer no dia.
4. **Relatórios em PDF/CSV**:
   - Exportação de extratos mensais e relatórios anuais de rendimento.
5. **Cobertura E2E de Testes**:
   - Expansão da suíte de testes com Detox e Jest.

---

## 🧪 Executando os Testes

Para rodar a suíte de testes automatizados do frontend:

```bash
npm test
```

Para verificar os tipos estáticos do TypeScript:

```bash
npm run typecheck
```

---

## 🚀 Como Executar o Projeto

1. Clone o repositório:
   ```bash
   git clone https://github.com/fabiolucasz/moco-frontend.git
   cd moco-frontend
   ```

2. Instale as dependências:
   ```bash
   npm install
   ```

3. Inicie no emulador Android:
   ```bash
   npx expo run:android
   ```
