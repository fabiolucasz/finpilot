# Plano de Implementação - Ajustes de UI (Status Bar, Teclado) e Metas de Planejamento com Alertas

## Objetivo
1. Evitar que o conteúdo do app passe por trás da barra de horas (Status Bar) utilizando Safe Area insets.
2. Ajustar os formulários e telas com `KeyboardAvoidingView` para que o teclado não cubra os campos de texto.
3. Permitir definir orçamentos por categoria na aba Planejamento com alertas dinâmicos (50%, 80%, 90%, 100%).

## Proposed Changes

### [UI & Layout / Safe Area]
- **[MODIFY]** Telas principais e modais para incluir padding superior seguro contra sobreposição da Status Bar.

### [Keyboard Avoiding]
- **[MODIFY]** Telas de autenticação e modais de formulário para garantir que o teclado não cubra os inputs.

### [Planning - Orçamentos por Categoria com Alertas]
- **[MODIFY] [planning.tsx](file:///C:/Users/Fabio/Documents/github/moco-back-end/moco-frontend/app/(tabs)/planning.tsx)**
  - Adicionar capacidade de definir orçamento por categoria com persistência em `AsyncStorage`.
  - Exibir alertas visuais automáticos nos limiares de **50%, 80%, 90% e 100%**.

## Verification Plan
- Executar `npm run typecheck`.
- Validar visualmente via emulador Android.
