import { createFileRoute, Outlet } from "@tanstack/react-router";
import { AppShell } from "@/components/vault/AppShell";
import { UploadProvider } from "@/components/vault/UploadProvider";
import { VaultActionsProvider } from "@/components/vault/VaultActions";

export const Route = createFileRoute("/_authenticated/_app")({
  component: AppLayout,
});

function AppLayout() {
  return (
    <VaultActionsProvider>
      <UploadProvider>
        <AppShell>
          <Outlet />
        </AppShell>
      </UploadProvider>
    </VaultActionsProvider>
  );
}
