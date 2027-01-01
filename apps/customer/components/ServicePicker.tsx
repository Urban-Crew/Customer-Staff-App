import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useToast } from '@ub/ui';
import { useServices } from '../hooks/useServices';
import { ServiceConfigModal } from './ServiceConfigModal';

type Selection =
  { serviceId: string; variantId?: string } | { serviceId?: string; variantId: string };
const PickerContext = createContext<((selection: Selection) => void) | null>(null);

export function useServicePicker() {
  const open = useContext(PickerContext);
  if (!open) throw new Error('ServicePickerProvider is missing');
  return open;
}

export function ServicePickerProvider({ children }: { children: ReactNode }) {
  const [selection, setSelection] = useState<Selection | null>(null);
  const { data, isError, isFetching } = useServices(!!selection);
  const { showError } = useToast();
  const service =
    selection &&
    data?.find((item) =>
      selection.serviceId
        ? item.id === selection.serviceId
        : item.variants?.some((variant) => variant.id === selection.variantId),
    );

  useEffect(() => {
    if (!selection || service || isFetching) return;
    showError(
      isError
        ? 'Could not load packages. Please try again.'
        : 'This service is no longer available.',
    );
    setSelection(null);
  }, [selection, service, isFetching, isError, showError]);

  return (
    <PickerContext.Provider value={setSelection}>
      {children}
      <ServiceConfigModal
        visible={!!selection}
        service={service ?? null}
        initialVariantId={selection?.variantId}
        onClose={() => setSelection(null)}
      />
    </PickerContext.Provider>
  );
}
