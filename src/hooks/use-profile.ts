import { useQuery } from "@tanstack/react-query";
import { fetchProfile, qk, signedUrl } from "@/lib/vault";
import { supabase } from "@/integrations/supabase/client";

export function useProfile() {
  return useQuery({ queryKey: qk.profile, queryFn: fetchProfile });
}

export function useAuthUser() {
  return useQuery({
    queryKey: ["auth-user"],
    queryFn: async () => (await supabase.auth.getUser()).data.user,
  });
}

export function useAvatarUrl(path: string | null | undefined) {
  return useQuery({
    queryKey: ["avatar", path],
    queryFn: () => signedUrl(path!, { expiresIn: 3600 }),
    enabled: !!path,
    staleTime: 30 * 60 * 1000,
  });
}
